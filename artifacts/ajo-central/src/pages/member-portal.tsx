import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Redirect, useLocation, useParams } from 'wouter';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleHelp, Clock3,
  LockKeyhole, LogOut, ReceiptText, ShieldCheck, Users, WalletCards,
} from 'lucide-react';
import {
  getGetMemberCatalogQueryKey, getGetMemberGroupRecordsQueryKey, getGetMemberSessionQueryKey,
  useCreateMemberCorrectionRequest, useCreateMemberJoinRequest, useGetMemberCatalog,
  useGetMemberGroupRecords, useGetMemberSession, useLoginMemberAccount,
  useLogoutMemberAccount, useLookupMemberPhone, useRegisterMemberAccount, useResetMemberPin,
} from '@workspace/api-client-react';
import type { MemberCatalogGroup, MemberContribution, MemberReceipt } from '@workspace/api-client-react';
import { formatDate } from '@/lib/money';
import { playFailureSound, playSoundEffect, SoundEffectsToggle } from '@/components/sound-effects';
import './member-portal.css';

function messageOf(error: unknown, fallback = 'We could not complete that request. Please try again.') {
  const e = error as { data?: { message?: string; error?: string }; message?: string } | null;
  return e?.data?.message || e?.data?.error || e?.message || fallback;
}

function statusOf(error: unknown) {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' ? status : 0;
}

function currency(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(amount)
    : `₦${value}`;
}

function dateLabel(value: string) {
  try { return formatDate(value); } catch { return value; }
}

function MemberMasthead({ name, onLogout }: { name?: string; onLogout?: () => void }) {
  return (
    <header className="mp-topbar">
      <Link href="/member/groups" className="mp-brand" data-testid="link-member-home">
        <span className="mp-brand-mark"><BookOpen size={20} /></span>
        <span><b>AJO CENTRAL</b><small>Member savings book</small></span>
      </Link>
      <div className="mp-account">
        <SoundEffectsToggle compact />
        {name && <><span className="mp-account-name">{name}</span>
          {onLogout && <button className="mp-icon-button" onClick={onLogout} aria-label="Sign out" data-testid="button-member-logout"><LogOut size={18} /></button>}
        </>}
      </div>
    </header>
  );
}

function MemberFrame({ children, name, onLogout, compact = false }: { children: ReactNode; name?: string; onLogout?: () => void; compact?: boolean }) {
  return <div className={`mp-page${compact ? ' mp-page-compact' : ''}`}><MemberMasthead name={name} onLogout={onLogout} />{children}
    <footer className="mp-footer"><ShieldCheck size={15} /> Your member record is private to your approved groups.</footer>
  </div>;
}

function Notice({ children, kind = 'info', testId }: { children: ReactNode; kind?: 'info' | 'error' | 'success'; testId: string }) {
  return <div className={`mp-notice mp-notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'} data-testid={testId}>{children}</div>;
}

export function MemberAccessPage() {
  const [, setLocation] = useLocation();
  const session = useGetMemberSession({ query: { queryKey: getGetMemberSessionQueryKey(), retry: false } });
  const lookup = useLookupMemberPhone();
  const register = useRegisterMemberAccount();
  const login = useLoginMemberAccount();
  const reset = useResetMemberPin();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirmation, setPinConfirmation] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [mode, setMode] = useState<'lookup' | 'login' | 'register' | 'register-pin' | 'reset'>('lookup');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const busy = lookup.isPending || register.isPending || login.isPending || reset.isPending;

  if (session.isLoading) return <MemberFrame compact><main className="mp-access-layout"><section className="mp-auth-card mp-session-loading" role="status" aria-live="polite"><span className="mp-session-spinner" /><h2>Restoring your member session</h2><p>Your approved group access will appear shortly.</p></section></main></MemberFrame>;
  if (session.data?.account) return <Redirect to="/member/groups" />;
  const cleanPhone = phone.trim();
  const lookupPhone = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (cleanPhone.length < 7) { setError('Enter a complete phone number, including the country code if needed.'); return; }
    try {
      const result = await lookup.mutateAsync({ data: { phone: cleanPhone } });
      setMode(result.hasAccount ? 'login' : 'register');
    } catch (e) { playFailureSound(); setError(messageOf(e)); }
  };
  const submitLogin = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!/^\d{4}$/.test(pin)) { setError('Your PIN must be four numbers.'); return; }
    try {
      await login.mutateAsync({ data: { phone: cleanPhone, pin } });
      await session.refetch();
      playSoundEffect('signin');
      setLocation('/member/groups');
    } catch (e) { playFailureSound(); setError(messageOf(e)); }
  };
  const continueRegistration = (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (!name.trim()) { setError('Enter your name as it appears in your group.'); return; }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address or leave it blank.'); return; }
    setMode('register-pin');
  };
  const submitRegister = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (!/^\d{4}$/.test(pin)) { setError('Choose a four-number PIN.'); return; }
    if (pin !== pinConfirmation) { setError('The two PINs do not match.'); return; }
    try {
      const result = await register.mutateAsync({ data: { phone: cleanPhone, name: name.trim(), ...(email.trim() ? { email: email.trim() } : {}), pin, pinConfirmation } });
      playSoundEffect('saved');
      setSuccess(`${result.message} Sign in with your phone and PIN.`);
      setMode('login'); setPin(''); setPinConfirmation('');
    } catch (e) { playFailureSound(); setError(messageOf(e)); }
  };
  const submitReset = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (!/^\d{4}$/.test(pin) || pin !== pinConfirmation) { setError('Enter matching four-number PINs.'); return; }
    try {
      const result = await reset.mutateAsync({ data: { phone: cleanPhone, resetCode: resetCode.trim(), pin, pinConfirmation } });
      playSoundEffect('saved');
      setSuccess(`${result.message} Sign in with your phone and new PIN.`);
      setMode('login'); setPin(''); setPinConfirmation(''); setResetCode('');
    } catch (e) { playFailureSound(); setError(messageOf(e)); }
  };

  return (
    <MemberFrame compact>
      <main className="mp-access-layout">
        <section className="mp-access-intro">
          <div className="mp-overline"><span className="mp-live-dot" /> MEMBER ACCESS</div>
          <h1>Your ajo,<br /><em>kept together.</em></h1>
          <p>Open a clear, private view of your approved group records, contributions and receipts.</p>
          <div className="mp-community-art">
            <img src={`${import.meta.env.BASE_URL}images/community-hero.jpg`} alt="A group of Nigerian savers gathered around a naira savings bag" data-testid="img-member-community-hero" />
            <div className="mp-art-caption"><span>ONE GROUP, ONE CLEAR RECORD</span><b>Saving is easier together.</b></div>
          </div>
          <div className="mp-trust-line"><LockKeyhole size={17} /><span>Your phone number and PIN keep your member account private.</span></div>
          <div className="mp-access-index"><span>01</span><i /> <span>Personal</span><i /> <span>Approved</span><i /> <span>Private</span></div>
        </section>
        <section className="mp-auth-card" aria-labelledby="member-access-title">
          <div className="mp-auth-card-top"><span className="mp-card-icon"><WalletCards size={21} /></span><span className="mp-small-label">YOUR MEMBER BOOK</span></div>
          <h2 id="member-access-title">{mode === 'lookup' ? 'Start with your phone' : mode === 'register' ? 'Tell us your name' : mode === 'register-pin' ? 'Create your PIN' : mode === 'reset' ? 'Reset your PIN' : 'Welcome back'}</h2>
          <p className="mp-card-lede">{mode === 'lookup' ? 'We’ll check whether you already have a member account.' : mode === 'register' ? 'Add the name the group owner will recognise. Email is optional.' : mode === 'register-pin' ? 'Choose a four-digit number you can remember. You will use it with your phone number to sign in.' : mode === 'reset' ? 'Enter the one-time code given to you by the group owner.' : 'Sign in with your phone number and four-digit PIN.'}</p>
          {mode === 'lookup' ? (
            <form className="mp-form" onSubmit={lookupPhone}>
              {session.isError && statusOf(session.error) !== 401 && <Notice kind="error" testId="text-member-session-error">We could not check your saved member session. Refresh this page and try again.</Notice>}
              <label className="mp-field"><span>Phone number</span><input data-testid="input-member-phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+234 801 234 5678" value={phone} onChange={e => setPhone(e.target.value)} required /></label>
              {error && <Notice kind="error" testId="text-member-auth-error">{error}</Notice>}
              <button className="mp-button mp-button-primary" type="submit" disabled={busy} data-testid="button-check-member-phone">{busy ? 'Checking…' : 'Continue'}<ArrowRight size={17} /></button>
            </form>
          ) : mode === 'login' ? (
            <form className="mp-form" onSubmit={submitLogin}>
              <label className="mp-field"><span>Phone number</span><input data-testid="input-member-phone-login" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} required /></label>
              <label className="mp-field"><span>Four-digit PIN</span><input data-testid="input-member-pin" type="password" autoComplete="current-password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} required /></label>
              {success && <Notice kind="success" testId="text-member-auth-success">{success}</Notice>}
              {error && <Notice kind="error" testId="text-member-auth-error">{error}</Notice>}
              <button className="mp-button mp-button-primary" type="submit" disabled={busy} data-testid="button-member-sign-in">{busy ? 'Signing in…' : 'Sign in securely'}<ArrowRight size={17} /></button>
              <button className="mp-text-button" type="button" onClick={() => { setMode('reset'); setError(''); setSuccess(''); }} data-testid="button-show-pin-reset">I have a reset code</button>
            </form>
          ) : mode === 'register' ? (
            <form className="mp-form" onSubmit={continueRegistration}>
              <label className="mp-field"><span>Phone number</span><input data-testid="input-member-phone-account" type="tel" autoComplete="tel" value={phone} readOnly /></label>
              <label className="mp-field"><span>Full name</span><input data-testid="input-member-name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} required /></label>
              <label className="mp-field"><span>Email <small>Optional</small></span><input data-testid="input-member-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
              {error && <Notice kind="error" testId="text-member-auth-error">{error}</Notice>}
              <button className="mp-button mp-button-primary" type="submit" data-testid="button-member-registration-continue">Continue<ArrowRight size={17} /></button>
            </form>
          ) : (
            <form className="mp-form" onSubmit={mode === 'register-pin' ? submitRegister : submitReset}>
              <label className="mp-field"><span>Phone number</span><input data-testid="input-member-phone-account" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} readOnly={mode === 'register-pin'} required /></label>
              {mode === 'reset' && <label className="mp-field"><span>One-time reset code</span><input data-testid="input-member-reset-code" autoComplete="one-time-code" value={resetCode} onChange={e => setResetCode(e.target.value)} required /></label>}
              <label className="mp-field"><span>{mode === 'register-pin' ? 'Create a four-digit PIN' : 'New four-digit PIN'}</span><input data-testid="input-member-new-pin" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} required /></label>
              <label className="mp-field"><span>Confirm PIN</span><input data-testid="input-member-pin-confirmation" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} value={pinConfirmation} onChange={e => setPinConfirmation(e.target.value.replace(/\D/g, '').slice(0, 4))} required /></label>
              {success && <Notice kind="success" testId="text-member-auth-success">{success}</Notice>}
              {error && <Notice kind="error" testId="text-member-auth-error">{error}</Notice>}
              <button className="mp-button mp-button-primary" type="submit" disabled={busy} data-testid={mode === 'register-pin' ? 'button-member-register' : 'button-member-reset-pin'}>{busy ? 'Please wait…' : mode === 'register-pin' ? 'Create member account' : 'Set new PIN'}<ArrowRight size={17} /></button>
            </form>
          )}
          {mode !== 'lookup' && <button type="button" className="mp-back-link" onClick={() => { setMode('lookup'); setError(''); setSuccess(''); }} data-testid="button-member-back"><ArrowLeft size={15} /> Use a different phone number</button>}
          <div className="mp-staff-link"><span>Manage a savings group?</span><Link href="/sign-in" data-testid="link-administrator-sign-in">Operator sign-in <ChevronRight size={15} /></Link></div>
        </section>
      </main>
    </MemberFrame>
  );
}

function RequestStatus({ status }: { status: MemberCatalogGroup['requestStatus'] }) {
  const labels = { none: 'Open to apply', pending: 'Request pending', approved: 'Approved', rejected: 'Not approved' };
  return <span className={`mp-status mp-status-${status}`} data-testid={`status-request-${status}`}>{status === 'pending' && <Clock3 size={13} />}{status === 'approved' && <Check size={13} />}{labels[status]}</span>;
}

export function MemberGroupsPage() {
  const [, setLocation] = useLocation();
  const session = useGetMemberSession({ query: { queryKey: getGetMemberSessionQueryKey(), retry: false, refetchInterval: 5000 } });
  const catalog = useGetMemberCatalog({ query: { enabled: !!session.data?.account, queryKey: getGetMemberCatalogQueryKey(), refetchInterval: 5000 } });
  const join = useCreateMemberJoinRequest();
  const logout = useLogoutMemberAccount();
  const [error, setError] = useState('');
  const [appliedGroup, setAppliedGroup] = useState('');
  if (session.isLoading) return <MemberFrame><main className="mp-content"><div className="mp-skeleton mp-skeleton-title" /><div className="mp-skeleton mp-skeleton-card" /></main></MemberFrame>;
  if (!session.data?.account) return <Redirect to="/" />;
  const owned = session.data.memberships;
  const groupIds = new Set(owned.map(m => m.groupId));
  const available = (catalog.data?.groups ?? []).filter(g => !groupIds.has(g.id));
  const apply = async (groupId: string) => {
    setError(''); setAppliedGroup('');
    try { await join.mutateAsync({ data: { groupId } }); playSoundEffect('pending'); setAppliedGroup(groupId); await catalog.refetch(); }
    catch (e) { playFailureSound(); setError(messageOf(e)); }
  };
  const signOut = async () => { await logout.mutateAsync(); await session.refetch(); setLocation('/'); };

  return <MemberFrame name={session.data.account.name} onLogout={() => void signOut()}>
    <main className="mp-content">
      <section className="mp-page-heading">
        <div><div className="mp-overline">MEMBER SPACE <span className="mp-heading-rule" /></div><h1>Your groups</h1><p>Approved memberships and groups you can request to join.</p></div>
        <div className="mp-heading-stamp"><span>MEMBER</span><b>{owned.length.toString().padStart(2, '0')}</b><small>approved</small></div>
      </section>
      {catalog.isError && <Notice kind="error" testId="text-catalog-error">We could not load the group list. <button className="mp-inline-retry" onClick={() => void catalog.refetch()} data-testid="button-retry-catalog">Try again</button></Notice>}
      <section className="mp-section">
        <div className="mp-section-heading"><div><span className="mp-section-kicker">YOUR BOOK</span><h2>Approved memberships</h2></div><span className="mp-count-chip" data-testid="text-approved-group-count">{owned.length} {owned.length === 1 ? 'group' : 'groups'}</span></div>
        {owned.length === 0 ? <div className="mp-empty"><span className="mp-empty-icon"><BookOpen size={22} /></span><div><h3>No approved groups yet</h3><p>When an owner approves your request, your group record will appear here.</p></div></div> :
          <div className="mp-membership-list">{owned.map((membership, index) => <Link key={membership.groupId} href={`/member/groups/${membership.groupId}`} className="mp-membership-row" data-testid={`link-member-group-${membership.groupId}`}>
            <span className="mp-membership-index">{String(index + 1).padStart(2, '0')}</span><span className="mp-membership-icon"><Users size={18} /></span><span className="mp-membership-copy"><b>{membership.groupName}</b><small>Your collection number · <strong>{membership.slot}</strong></small></span><span className="mp-open-label">Open book <ArrowRight size={16} /></span>
          </Link>)}</div>}
      </section>
      <section className="mp-section mp-catalog-section">
        <div className="mp-section-heading"><div><span className="mp-section-kicker">FIND YOUR CIRCLE</span><h2>Available groups</h2></div><span className="mp-refresh-note"><span className="mp-live-dot" /> Updates automatically</span></div>
        {catalog.isLoading ? <div className="mp-catalog-grid"><div className="mp-skeleton mp-skeleton-card" /><div className="mp-skeleton mp-skeleton-card" /></div> :
          available.length === 0 ? <div className="mp-empty"><span className="mp-empty-icon"><CircleHelp size={22} /></span><div><h3>No other groups to show</h3><p>Only groups currently available for members appear in this list.</p></div></div> :
          <div className="mp-catalog-grid">{available.map((group, index) => <article className="mp-catalog-card" key={group.id} data-testid={`card-catalog-group-${group.id}`}>
            <div className="mp-catalog-card-head"><span className="mp-card-number">GROUP / {String(index + 1).padStart(2, '0')}</span><RequestStatus status={group.requestStatus} /></div>
            <h3 data-testid={`text-catalog-group-name-${group.id}`}>{group.name}</h3><p className="mp-catalog-description">{group.description || 'No description provided.'}</p>
            <div className="mp-roster-preview"><div className="mp-roster-title"><span>Current roster</span><b>{group.memberCount}</b></div>
              {group.members.length ? <div className="mp-roster-names">{group.members.map(person => <span key={`${person.name}-${person.slot}`} data-testid={`text-catalog-roster-${group.id}-${person.slot}`}><i>{String(person.slot).padStart(2, '0')}</i>{person.name}</span>)}</div> : <p className="mp-roster-empty">No roster names listed yet.</p>}
            </div>
            {appliedGroup === group.id && <Notice kind="success" testId={`text-join-success-${group.id}`}>Request sent. Its status will update here.</Notice>}
            {error && <Notice kind="error" testId="text-join-error">{error}</Notice>}
            <button className={`mp-button ${group.requestStatus === 'none' ? 'mp-button-outline' : 'mp-button-muted'}`} disabled={group.requestStatus !== 'none' || join.isPending} onClick={() => void apply(group.id)} data-testid={`button-apply-group-${group.id}`}>
              {join.isPending && join.variables?.data.groupId === group.id ? 'Sending request…' : group.requestStatus === 'none' ? 'Request to join' : group.requestStatus === 'pending' ? 'Request pending' : group.requestStatus === 'approved' ? 'Already approved' : 'Request not approved'}
              {group.requestStatus === 'none' && <ArrowRight size={16} />}
            </button>
          </article>)}</div>}
      </section>
    </main>
  </MemberFrame>;
}

function ContributionLine({ item, onReview, requested, isOwn }: { item: MemberContribution; onReview: (recordType: 'contribution' | 'receipt', id: string) => void; requested: boolean; isOwn: boolean }) {
  return <div className="mp-record-row" data-testid={`row-member-contribution-${item.id}`}>
    <span className={`mp-record-icon ${item.status === 'paid' ? 'is-paid' : 'is-unpaid'}`}>{item.status === 'paid' ? <Check size={17} /> : <Clock3 size={17} />}</span>
    <div className="mp-record-main"><b>{dateLabel(item.dueDate)}</b><small>Contribution · {item.memberName}{isOwn ? ' · You' : ''}</small></div>
    <span className="mp-record-amount">{currency(item.amount)}</span>
    <span className={`mp-payment-status ${item.status}`} data-testid={`status-contribution-${item.id}`}>{item.status === 'paid' ? 'Paid' : 'Unpaid'}</span>
    <button className="mp-review-link" onClick={() => onReview('contribution', item.id)} disabled={requested} data-testid={`button-review-contribution-${item.id}`}>{requested ? 'Requested' : 'Request review'}</button>
  </div>;
}

function ReceiptLine({ item, onReview, requested, isOwn }: { item: MemberReceipt; onReview: (recordType: 'contribution' | 'receipt', id: string) => void; requested: boolean; isOwn: boolean }) {
  return <div className="mp-record-row" data-testid={`row-member-receipt-${item.id}`}>
    <span className="mp-record-icon is-receipt"><ReceiptText size={17} /></span>
    <div className="mp-record-main"><b>{dateLabel(item.date)}</b><small>{item.kind} · {item.memberName}{isOwn ? ' · You' : ''}</small></div>
    <span className="mp-record-amount">{currency(item.amount)}</span>
    <span className="mp-receipt-label">Receipt</span>
    <button className="mp-review-link" onClick={() => onReview('receipt', item.id)} disabled={requested} data-testid={`button-review-receipt-${item.id}`}>{requested ? 'Requested' : 'Request review'}</button>
  </div>;
}

export function MemberGroupPage() {
  const params = useParams<{ id?: string }>();
  const groupId = params.id ?? '';
  const session = useGetMemberSession({ query: { queryKey: getGetMemberSessionQueryKey(), retry: false, refetchInterval: 5000 } });
  const currentMembership = session.data?.memberships.find(item => item.groupId === groupId);
  const records = useGetMemberGroupRecords(groupId, { query: { enabled: !!groupId && !!currentMembership, queryKey: getGetMemberGroupRecordsQueryKey(groupId), refetchInterval: 15_000, refetchOnWindowFocus: true } });
  const createCorrection = useCreateMemberCorrectionRequest();
  const [reviewTarget, setReviewTarget] = useState<{ type: 'contribution' | 'receipt'; id: string } | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [successId, setSuccessId] = useState('');
  const [recordScope, setRecordScope] = useState<'all' | 'mine' | 'others'>('all');
  const [recordOrder, setRecordOrder] = useState<'newest' | 'oldest'>('newest');
  const [rosterOrder, setRosterOrder] = useState<'slot' | 'name'>('slot');
  const previousFinancialSnapshot = useRef<{ groupId: string; snapshot: string } | null>(null);
  const logout = useLogoutMemberAccount();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!records.data) return;
    const snapshot = JSON.stringify([
      records.data.contributions
        .map(({ id, amount, paid, status }) => [id, amount, paid, status])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      records.data.receipts
        .map(({ id, amount, date, kind }) => [id, amount, date, kind])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ]);
    const previous = previousFinancialSnapshot.current;
    if (previous?.groupId === groupId && previous.snapshot !== snapshot) {
      playSoundEffect('notification');
    }
    previousFinancialSnapshot.current = { groupId, snapshot };
  }, [groupId, records.data?.contributions, records.data?.receipts]);

  const isOwn = (memberId: string) => memberId === currentMembership?.memberId;
  const groupContributions = useMemo(() => records.data?.contributions ?? [], [records.data?.contributions]);
  const groupReceipts = useMemo(() => records.data?.receipts ?? [], [records.data?.receipts]);
  const myCorrectionRequests = useMemo(() => records.data?.correctionRequests ?? [], [records.data?.correctionRequests]);
  const myContributions = useMemo(
    () => groupContributions.filter((item) => item.memberId === currentMembership?.memberId),
    [groupContributions, currentMembership?.memberId],
  );
  const paidContributionCount = myContributions.filter((item) => item.status === 'paid').length;
  const unpaidContributionCount = myContributions.length - paidContributionCount;
  const ownCoverage = myContributions.length ? Math.round((paidContributionCount / myContributions.length) * 100) : 0;
  const visibleContributions = useMemo(() => groupContributions
    .filter((item) => recordScope === 'all'
      || (recordScope === 'mine' ? item.memberId === currentMembership?.memberId : item.memberId !== currentMembership?.memberId))
    .sort((a, b) => (recordOrder === 'newest' ? -1 : 1) * a.dueDate.localeCompare(b.dueDate)
      || a.memberName.localeCompare(b.memberName)),
  [groupContributions, recordScope, recordOrder, currentMembership?.memberId]);
  const visibleReceipts = useMemo(() => groupReceipts
    .filter((item) => recordScope === 'all'
      || (recordScope === 'mine' ? item.memberId === currentMembership?.memberId : item.memberId !== currentMembership?.memberId))
    .sort((a, b) => (recordOrder === 'newest' ? -1 : 1) * a.date.localeCompare(b.date)
      || a.memberName.localeCompare(b.memberName)),
  [groupReceipts, recordScope, recordOrder, currentMembership?.memberId]);
  const sortedRoster = useMemo(() => [...(records.data?.members ?? [])].sort((a, b) =>
    rosterOrder === 'name'
      ? a.name.localeCompare(b.name) || a.slot - b.slot
      : a.slot - b.slot || a.name.localeCompare(b.name)),
  [records.data?.members, rosterOrder]);
  const correctionExists = (type: 'contribution' | 'receipt', id: string) => records.data?.correctionRequests.some(item => item.recordType === type && item.recordId === id) ?? false;
  if (session.isLoading) return <MemberFrame><main className="mp-content"><div className="mp-skeleton mp-skeleton-title" /><div className="mp-skeleton mp-skeleton-card" /></main></MemberFrame>;
  if (!session.data?.account) return <Redirect to="/" />;
  const signOut = async () => { await logout.mutateAsync(); await session.refetch(); setLocation('/'); };
  const submitCorrection = async (event: FormEvent) => {
    event.preventDefault(); if (!reviewTarget) return;
    setError('');
    if (details.trim().length < 5) { setError('Please add a little more detail so the owner can review it.'); return; }
    try {
      await createCorrection.mutateAsync({ data: { groupId, recordType: reviewTarget.type, recordId: reviewTarget.id, details: details.trim() } });
      playSoundEffect('pending');
      setSuccessId(`${reviewTarget.type}:${reviewTarget.id}`); setReviewTarget(null); setDetails(''); await records.refetch();
    } catch (e) { playFailureSound(); setError(messageOf(e)); }
  };
  const requestReview = (type: 'contribution' | 'receipt', id: string) => {
    setReviewTarget({ type, id }); setDetails(''); setError('');
  };
  const matchingContribution = reviewTarget?.type === 'contribution' ? groupContributions.find(item => item.id === reviewTarget.id) : null;
  const matchingReceipt = reviewTarget?.type === 'receipt' ? groupReceipts.find(item => item.id === reviewTarget.id) : null;
  if (!currentMembership && !session.isLoading) return <MemberFrame name={session.data.account.name} onLogout={() => void signOut()}><main className="mp-content"><Link href="/member/groups" className="mp-back-link"><ArrowLeft size={16} /> Back to groups</Link><div className="mp-empty"><span className="mp-empty-icon"><LockKeyhole size={21} /></span><div><h2>Group record unavailable</h2><p>This member account does not have an approved membership in that group.</p></div></div></main></MemberFrame>;

  return <MemberFrame name={session.data.account.name} onLogout={() => void signOut()}>
    <main className="mp-content mp-detail-content">
      <Link href="/member/groups" className="mp-back-link" data-testid="link-back-member-groups"><ArrowLeft size={15} /> All groups</Link>
      {records.isLoading ? <><div className="mp-skeleton mp-skeleton-title" /><div className="mp-skeleton mp-skeleton-card" /><div className="mp-skeleton mp-skeleton-card" /></> :
        records.isError ? <div className="mp-empty mp-empty-error"><span className="mp-empty-icon"><CircleHelp size={21} /></span><div><h2>Could not open this group book</h2><p>We could not load the approved group record.</p><button className="mp-button mp-button-outline" onClick={() => void records.refetch()} data-testid="button-retry-group-records">Try again</button></div></div> :
        records.data ? <>
          <section className="mp-group-hero" data-testid={`panel-member-group-${groupId}`}>
            <div className="mp-group-hero-meta"><span className="mp-overline">APPROVED GROUP RECORD</span><span className="mp-group-own-slot">COLLECTION NO. <b>{currentMembership?.slot}</b></span></div>
            <h1 data-testid="text-member-group-name">{records.data.group.name}</h1><p>{records.data.group.description || 'Your approved group savings record.'}</p>
            <div className="mp-group-hero-foot"><span><Users size={16} />{records.data.members.length} members</span><span>Contribution amount <b>{currency(records.data.group.contributionAmount)}</b></span></div>
          </section>
          <section className="mp-person-summary" aria-label="Your contribution progress" data-testid="panel-member-contribution-summary">
            <div className="mp-person-summary-copy">
              <span className="mp-section-kicker">YOUR CONTRIBUTIONS</span>
              <h2>{myContributions.length ? `${paidContributionCount} of ${myContributions.length} dates paid` : 'No contributions posted yet'}</h2>
              <p>{unpaidContributionCount ? `${unpaidContributionCount} date${unpaidContributionCount === 1 ? '' : 's'} still unpaid in this group.` : myContributions.length ? 'All your recorded contribution dates are paid.' : 'Your contribution records will appear here when the group starts a cycle.'}</p>
            </div>
            <div className="mp-person-summary-progress">
              <div><span>Payment progress</span><b>{ownCoverage}%</b></div>
              <div className="mp-person-progress" role="progressbar" aria-label="Your contribution payment progress" aria-valuenow={ownCoverage} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${ownCoverage}%` }} />
              </div>
            </div>
            <div className="mp-person-summary-count"><span>Still unpaid</span><b>{unpaidContributionCount}</b></div>
          </section>
          {error && !reviewTarget && <Notice kind="error" testId="text-correction-error">{error}</Notice>}
          {successId && <Notice kind="success" testId="text-correction-success">Review request sent. Your financial record has not been changed.</Notice>}
          <div className="mp-record-controls" data-testid="panel-member-record-controls">
            <div>
              <span className="mp-record-control-label">Show</span>
              <div className="mp-record-filter-buttons" role="group" aria-label="Choose whose group records to show">
                {([
                  ['all', 'Everyone'],
                  ['mine', 'My records'],
                  ['others', 'Other members'],
                ] as const).map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={recordScope === value ? 'active' : ''}
                    aria-pressed={recordScope === value}
                    onClick={() => setRecordScope(value)}
                    data-testid={`button-member-record-filter-${value}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <label className="mp-record-sort"><span>Order by date</span><select value={recordOrder} onChange={(event) => setRecordOrder(event.target.value as 'newest' | 'oldest')} data-testid="select-member-record-order">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select></label>
          </div>
          <section className="mp-section mp-record-section">
            <div className="mp-section-heading"><div><span className="mp-section-kicker">GROUP CONTRIBUTIONS</span><h2>Payment status by date</h2></div><span className="mp-count-chip">{visibleContributions.length} shown</span></div>
            {groupContributions.length === 0 ? <div className="mp-empty"><span className="mp-empty-icon"><WalletCards size={21} /></span><div><h3>No contribution records yet</h3><p>Contribution dates will appear here when the group starts recording them.</p></div></div> :
              visibleContributions.length === 0
                ? <div className="mp-empty"><span className="mp-empty-icon"><CircleHelp size={21} /></span><div><h3>No records in this view</h3><p>Choose Everyone or another filter to see group contribution dates.</p></div></div>
                : <div className="mp-record-list">{visibleContributions.map(item => <ContributionLine key={item.id} item={item} onReview={requestReview} requested={correctionExists('contribution', item.id) || successId === `contribution:${item.id}`} isOwn={isOwn(item.memberId)} />)}</div>}
          </section>
          <section className="mp-section mp-record-section">
            <div className="mp-section-heading"><div><span className="mp-section-kicker">GROUP PAYMENT HISTORY</span><h2>Receipts and updates</h2></div><span className="mp-count-chip">{visibleReceipts.length} shown</span></div>
            {groupReceipts.length === 0 ? <div className="mp-empty"><span className="mp-empty-icon"><ReceiptText size={21} /></span><div><h3>No receipts yet</h3><p>Receipts recorded for the group will be kept in this history.</p></div></div> :
              visibleReceipts.length === 0
                ? <div className="mp-empty"><span className="mp-empty-icon"><CircleHelp size={21} /></span><div><h3>No receipts in this view</h3><p>Choose Everyone or another filter to see group receipts.</p></div></div>
                : <div className="mp-record-list">{visibleReceipts.map(item => <ReceiptLine key={item.id} item={item} onReview={requestReview} requested={correctionExists('receipt', item.id) || successId === `receipt:${item.id}`} isOwn={isOwn(item.memberId)} />)}</div>}
          </section>
          <section className="mp-section mp-record-section">
            <div className="mp-section-heading"><div><span className="mp-section-kicker">VIEW ONLY</span><h2>Record review requests</h2></div><span className="mp-count-chip">{myCorrectionRequests.length} requests</span></div>
            {myCorrectionRequests.length === 0 ? <div className="mp-empty"><span className="mp-empty-icon"><ShieldCheck size={21} /></span><div><h3>No review requests</h3><p>Requests you send about a contribution or receipt will be listed here. This history does not alter the financial record.</p></div></div> :
              <div className="mp-review-history">{myCorrectionRequests.map(request => <div className="mp-review-history-row" key={request.id} data-testid={`row-correction-request-${request.id}`}>
                <span className="mp-review-history-icon"><ShieldCheck size={16} /></span><span className="mp-review-history-copy"><b>{request.recordType === 'contribution' ? 'Contribution' : 'Receipt'} review · {request.status === 'pending' ? 'Waiting for review' : request.status === 'acknowledged' ? 'Acknowledged' : 'Declined'}</b><small>{request.recordMemberName} · {request.details}</small><small>Sent {dateLabel(request.createdAt)}</small></span>
                <span className={`mp-correction-state ${request.status}`} data-testid={`status-correction-request-${request.id}`}>{request.status === 'pending' ? 'Pending' : request.status === 'acknowledged' ? 'Acknowledged' : 'Declined'}</span>
              </div>)}</div>}
          </section>
          <section className="mp-section mp-roster-section">
            <div className="mp-section-heading"><div><span className="mp-section-kicker">GROUP DIRECTORY</span><h2>Member roster</h2></div>
              <div className="mp-roster-tools"><span className="mp-count-chip">{records.data.members.length} members</span><label><span>Sort by</span><select value={rosterOrder} onChange={(event) => setRosterOrder(event.target.value as 'slot' | 'name')} data-testid="select-member-roster-order"><option value="slot">Collection number</option><option value="name">Name A to Z</option></select></label></div>
            </div>
            <div className="mp-roster-table" role="table" aria-label="Approved group roster">
              <div className="mp-roster-table-head" role="row"><span>Member</span><span>Phone number</span><span>Collection no.</span></div>
              {sortedRoster.map(member => <div className={`mp-roster-table-row${isOwn(member.memberId) ? ' is-you' : ''}`} role="row" key={member.memberId} data-testid={`row-group-roster-${member.memberId}`}>
                <span><i>{member.name.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}</i>{member.name}{isOwn(member.memberId) && <small>YOU</small>}</span><span>{member.phone}</span><span>{member.slot}</span>
              </div>)}
            </div>
          </section>
        </> : <div className="mp-empty"><div><h2>Group information unavailable</h2><p>There is no group record to display.</p></div></div>}
    </main>
    {reviewTarget && <div className="mp-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setReviewTarget(null); }}>
      <section className="mp-review-modal" role="dialog" aria-modal="true" aria-labelledby="mp-review-title" data-testid="panel-correction-request">
        <div className="mp-modal-mark"><CircleHelp size={19} /></div><span className="mp-section-kicker">RECORD REVIEW</span>
        <h2 id="mp-review-title">Ask the owner to review</h2>
        <p>This sends a note about the displayed {reviewTarget.type}. It does not change a payment or receipt.</p>
        <div className="mp-review-target"><span>{reviewTarget.type === 'contribution' ? 'Contribution' : 'Receipt'} · {matchingContribution ? dateLabel(matchingContribution.dueDate) : matchingReceipt ? dateLabel(matchingReceipt.date) : ''}</span><b>{matchingContribution ? currency(matchingContribution.amount) : matchingReceipt ? currency(matchingReceipt.amount) : ''}</b></div>
        <form className="mp-form" onSubmit={submitCorrection}>
          <label className="mp-field"><span>What should the owner check?</span><textarea data-testid="input-correction-details" rows={4} maxLength={1000} value={details} onChange={e => setDetails(e.target.value)} placeholder="Describe what looks different in your record." required /></label>
          {error && <Notice kind="error" testId="text-correction-modal-error">{error}</Notice>}
          <div className="mp-modal-actions"><button type="button" className="mp-button mp-button-outline" onClick={() => setReviewTarget(null)} data-testid="button-correction-cancel">Cancel</button><button type="submit" className="mp-button mp-button-primary" disabled={createCorrection.isPending} data-testid="button-submit-correction">{createCorrection.isPending ? 'Sending…' : 'Send review request'}<ArrowRight size={16} /></button></div>
        </form>
      </section>
    </div>}
  </MemberFrame>;
}
