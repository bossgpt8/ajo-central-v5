import { useState, type FormEvent } from 'react';
import {
  AlertTriangle, Check, CheckCheck, Clock3, Copy, KeyRound,
  RefreshCw, ShieldCheck, Users, X,
} from 'lucide-react';
import {
  getGetAjoMemberReviewQueryKey, useGetAjoMemberReview, useIssueAjoMemberPinReset,
} from '@workspace/api-client-react';
import type { AjoMemberReviewApplication, AjoMemberReviewCorrection } from '@workspace/api-client-react';
import { useCommand } from '@/components/command';
import { Link } from 'wouter';
import './member-portal.css';

function errorText(error: unknown) {
  const value = error as { data?: { message?: string; error?: string }; message?: string } | null;
  return value?.data?.message || value?.data?.error || value?.message || 'We could not complete that request. Please try again.';
}

function when(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function QueueEmpty({ title, detail }: { title: string; detail: string }) {
  return <div className="mp-empty"><span className="mp-empty-icon"><CheckCheck size={21} /></span><div><h3>{title}</h3><p>{detail}</p></div></div>;
}

function JoinRequestCard({ item }: { item: AjoMemberReviewApplication }) {
  const command = useCommand();
  const [matchedMemberId, setMatchedMemberId] = useState(item.matchingMembers[0]?.memberId ?? 'new');
  const [newSlot, setNewSlot] = useState('1');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [done, setDone] = useState('');
  const selected = item.matchingMembers.find(person => person.memberId === matchedMemberId);
  const creatingNew = matchedMemberId === 'new';
  const run = async (action: 'approve_member_join_request' | 'reject_member_join_request') => {
    setError(''); setBusyAction(action); setDone('');
    const validNewSlot = /^\d+$/.test(newSlot) && Number(newSlot) >= 1 && Number(newSlot) <= 366;
    if (action === 'approve_member_join_request' && ((!selected && !creatingNew) || (creatingNew && !validNewSlot))) {
      setError('Choose a matching member or assign a collection number from 1 to 366.'); setBusyAction(''); return;
    }
    if (reason.trim().length < 3) {
      setError('Add a review note of at least three characters.'); setBusyAction(''); return;
    }
    try {
      const result = await command({
        action,
        groupId: item.groupId,
        memberApplicationId: item.id,
        ...(action === 'approve_member_join_request'
          ? creatingNew ? { slot: Number(newSlot) } : selected ? { matchedMemberId: selected.memberId, slot: selected.slot } : {}
          : {}),
        reason: reason.trim(),
      }, { title: action === 'approve_member_join_request' ? 'Approve member group request' : 'Reject member group request', danger: action === 'reject_member_join_request' });
      if (result) setDone(action === 'approve_member_join_request' ? 'Approval saved. The member request is now in the approved flow.' : 'Rejection saved. The member request has been reviewed.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusyAction(''); }
  };
  return <article className="mrv-queue-card" data-testid={`card-join-request-${item.id}`}>
    <div className="mrv-card-heading"><span className="mrv-card-icon"><Users size={18} /></span><div className="mrv-person"><b data-testid={`text-join-account-name-${item.id}`}>{item.accountName}</b><small>{item.phone}{item.email ? ` · ${item.email}` : ''}</small></div><span className="mrv-pending"><Clock3 size={13} /> Pending</span></div>
    <div className="mrv-request-context"><span>Group request</span><b>{item.groupName}</b><small>Sent {when(item.requestedAt)}</small></div>
    <div className="mrv-match-area">
      <label className="mp-field"><span>Match to a current member <small>Choose the correct name and number</small></span>
        <select data-testid={`select-match-member-${item.id}`} value={matchedMemberId} onChange={e => setMatchedMemberId(e.target.value)}>
          <option value="new">Create a new group membership</option>
          {item.matchingMembers.map(person => <option key={person.memberId} value={person.memberId}>{person.name} · collection no. {person.slot} · {person.phone}</option>)}
        </select>
      </label>
      {creatingNew && <label className="mp-field"><span>Assign collection number</span><input data-testid={`input-new-member-slot-${item.id}`} type="number" inputMode="numeric" min={1} max={366} value={newSlot} onChange={e => setNewSlot(e.target.value)} required /></label>}
      <label className="mp-field"><span>Review note</span><input data-testid={`input-join-review-reason-${item.id}`} value={reason} onChange={e => setReason(e.target.value)} placeholder="Record why you approved or rejected this request" minLength={3} maxLength={2000} required /></label>
    </div>
    {error && <div className="mp-notice mp-notice-error" role="alert" data-testid={`text-join-review-error-${item.id}`}>{error}</div>}
    {done && <div className="mp-notice mp-notice-success" role="status" data-testid={`text-join-review-success-${item.id}`}>{done}</div>}
    <div className="mrv-actions"><button className="mp-button mp-button-outline mrv-reject" onClick={() => void run('reject_member_join_request')} disabled={!!busyAction} data-testid={`button-reject-join-${item.id}`}><X size={16} />{busyAction === 'reject_member_join_request' ? 'Preparing…' : 'Reject request'}</button>
      <button className="mp-button mp-button-primary" onClick={() => void run('approve_member_join_request')} disabled={!!busyAction} data-testid={`button-approve-join-${item.id}`}><Check size={16} />{busyAction === 'approve_member_join_request' ? 'Preparing…' : 'Review & approve'}</button></div>
    <div className="mrv-audit-note"><ShieldCheck size={14} />Preview and confirm are required before any decision is saved.</div>
  </article>;
}

function CorrectionRequestCard({ item }: { item: AjoMemberReviewCorrection }) {
  const command = useCommand();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busyChoice, setBusyChoice] = useState('');
  const [done, setDone] = useState('');
  const review = async (choice: 'acknowledged' | 'declined') => {
    setError(''); setBusyChoice(choice); setDone('');
    if (reason.trim().length < 3) { setError('Add a review note of at least three characters.'); setBusyChoice(''); return; }
    try {
      const result = await command({
        action: 'review_member_correction',
        groupId: item.groupId,
        memberCorrectionId: item.id,
        choice,
        reason: reason.trim(),
      }, { title: choice === 'acknowledged' ? 'Acknowledge member record review' : 'Decline member record review', danger: choice === 'declined' });
      if (result) setDone(choice === 'acknowledged' ? 'Review acknowledged. The member’s financial record remains unchanged.' : 'Review declined. The member’s financial record remains unchanged.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusyChoice(''); }
  };
  return <article className="mrv-queue-card" data-testid={`card-correction-request-${item.id}`}>
    <div className="mrv-card-heading"><span className="mrv-card-icon mrv-card-icon-correction"><AlertTriangle size={18} /></span><div className="mrv-person"><b>{item.accountName}</b><small>{item.phone}</small></div><span className="mrv-pending"><Clock3 size={13} /> Pending</span></div>
    <div className="mrv-request-context"><span>{item.recordType === 'contribution' ? 'Contribution record' : 'Receipt record'} · {item.groupName}</span><b>Record reference <code>{item.recordId}</code></b><small>Submitted {when(item.createdAt)}</small></div>
    <blockquote className="mrv-member-note" data-testid={`text-correction-details-${item.id}`}>{item.details}</blockquote>
    <label className="mp-field"><span>Review note</span><input data-testid={`input-correction-review-reason-${item.id}`} value={reason} onChange={e => setReason(e.target.value)} placeholder="Record why you acknowledged or declined this request" minLength={3} maxLength={2000} required /></label>
    {error && <div className="mp-notice mp-notice-error" role="alert" data-testid={`text-correction-review-error-${item.id}`}>{error}</div>}
    {done && <div className="mp-notice mp-notice-success" role="status" data-testid={`text-correction-review-success-${item.id}`}>{done}</div>}
    <div className="mrv-actions"><button className="mp-button mp-button-outline mrv-reject" onClick={() => void review('declined')} disabled={!!busyChoice} data-testid={`button-decline-correction-${item.id}`}><X size={16} />{busyChoice === 'declined' ? 'Preparing…' : 'Decline review'}</button>
      <button className="mp-button mp-button-primary" onClick={() => void review('acknowledged')} disabled={!!busyChoice} data-testid={`button-acknowledge-correction-${item.id}`}><Check size={16} />{busyChoice === 'acknowledged' ? 'Preparing…' : 'Acknowledge review'}</button></div>
    <div className="mrv-audit-note"><ShieldCheck size={14} />This records a review decision only. It cannot edit contributions or receipts.</div>
  </article>;
}

function ResetCodeCard({ accountId, accountName, phone }: { accountId: string; accountName: string; phone: string }) {
  const issue = useIssueAjoMemberPinReset();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [copied, setCopied] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setResetCode(''); setCopied(false);
    if (reason.trim().length < 4) { setError('Enter a reason of at least four characters.'); return; }
    try {
      const result = await issue.mutateAsync({ accountId, data: { reason: reason.trim() } });
      setResetCode(result.resetCode); setExpiresAt(result.expiresAt);
    } catch (e) { setError(errorText(e)); }
  };
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(resetCode); setCopied(true); }
    catch { setError('Could not copy automatically. Select and copy the reset code.'); }
  };
  return <article className="mrv-reset-row" data-testid={`card-member-reset-${accountId}`}>
    <div className="mrv-reset-person"><span className="mrv-card-icon mrv-key-icon"><KeyRound size={17} /></span><span><b>{accountName}</b><small>{phone}</small></span></div>
    <form className="mrv-reset-form" onSubmit={submit}>
      <label className="mp-field"><span>Reason for one-time code</span><input data-testid={`input-reset-reason-${accountId}`} value={reason} onChange={e => setReason(e.target.value)} placeholder="For example, member forgot PIN" required minLength={4} maxLength={500} /></label>
      <button className="mp-button mp-button-outline" type="submit" disabled={issue.isPending} data-testid={`button-issue-reset-code-${accountId}`}><KeyRound size={15} />{issue.isPending ? 'Issuing…' : 'Issue reset code'}</button>
    </form>
    {error && <div className="mp-notice mp-notice-error" role="alert" data-testid={`text-reset-error-${accountId}`}>{error}</div>}
    {resetCode && <div className="mrv-code-result" role="status" data-testid={`panel-reset-code-${accountId}`}><div><span>ONE-TIME CODE · SHARE SECURELY</span><code>{resetCode}</code><small>Expires {when(expiresAt)}</small></div><button className="mp-button mp-button-outline" type="button" onClick={() => void copyCode()} data-testid={`button-copy-reset-code-${accountId}`}><Copy size={15} />{copied ? 'Copied' : 'Copy code'}</button></div>}
  </article>;
}

export function MemberReviewPage() {
  const review = useGetAjoMemberReview({ query: { queryKey: getGetAjoMemberReviewQueryKey(), refetchInterval: 5000, refetchOnWindowFocus: true } });
  const joinRequests = review.data?.joinRequests ?? [];
  const correctionRequests = review.data?.correctionRequests ?? [];
  const accounts = review.data?.accounts ?? [];
  const pendingCount = joinRequests.length + correctionRequests.length;
  return <div className="mp-page mrv-page">
    <header className="mp-topbar"><Link href="/dashboard" className="mp-brand" data-testid="link-review-dashboard"><span className="mp-brand-mark"><ShieldCheck size={20} /></span><span><b>AJO CENTRAL</b><small>Owner review desk</small></span></Link><span className="mrv-secure-label"><ShieldCheck size={15} /> STAFF VIEW</span></header>
    <main className="mp-content mrv-content">
      <div className="mp-page-heading"><div><div className="mp-overline">MEMBER ACCESS · OWNER DESK <span className="mp-heading-rule" /></div><h1>Review queue</h1><p>Member requests stay separate from operator access and financial records.</p></div><div className="mrv-queue-count"><span>WAITING</span><b data-testid="text-pending-review-count">{pendingCount.toString().padStart(2, '0')}</b></div></div>
      {review.isError && <div className="mp-notice mp-notice-error mrv-load-error" role="alert" data-testid="text-member-review-error"><AlertTriangle size={17} />Could not load the member review queue. <button className="mp-inline-retry" onClick={() => void review.refetch()} data-testid="button-retry-member-review">Retry</button></div>}
      {review.isLoading ? <div className="mrv-loading-list" aria-label="Loading member review queue" aria-busy="true"><div className="mp-skeleton mp-skeleton-card" /><div className="mp-skeleton mp-skeleton-card" /></div> :
        <>
          <section className="mp-section mrv-section">
            <div className="mp-section-heading"><div><span className="mp-section-kicker">ACCESS REQUESTS</span><h2>Group applications</h2></div><span className="mp-count-chip">{joinRequests.length} pending</span></div>
            {joinRequests.length === 0 ? <QueueEmpty title="No group applications waiting" detail="New member applications appear here for an explicit owner decision." /> :
              <div className="mrv-card-list">{joinRequests.map(item => <JoinRequestCard key={item.id} item={item} />)}</div>}
          </section>
          <section className="mp-section mrv-section">
            <div className="mp-section-heading"><div><span className="mp-section-kicker">MEMBER RECORDS</span><h2>Correction requests</h2></div><span className="mp-count-chip">{correctionRequests.length} pending</span></div>
            {correctionRequests.length === 0 ? <QueueEmpty title="No record reviews waiting" detail="Members can ask for a review without changing contribution or receipt history." /> :
              <div className="mrv-card-list">{correctionRequests.map(item => <CorrectionRequestCard key={item.id} item={item} />)}</div>}
          </section>
          <section className="mp-section mrv-section mrv-reset-section">
            <div className="mp-section-heading"><div><span className="mp-section-kicker">MEMBER ACCOUNT SUPPORT</span><h2>One-time PIN reset codes</h2></div><span className="mrv-private-label"><KeyRound size={13} /> Owner issued</span></div>
            <div className="mrv-reset-explainer"><ShieldCheck size={17} /><p>Issue a single-use code only after confirming the member. Share it with that member privately; it is not an administrator sign-in code.</p></div>
            {accounts.length === 0 ? <QueueEmpty title="No member accounts available" detail="Accounts with member access appear here when they are available to the owner." /> :
              <div className="mrv-reset-list">{accounts.map(account => <ResetCodeCard key={account.id} accountId={account.id} accountName={account.name} phone={account.phone} />)}</div>}
          </section>
        </>}
      <div className="mrv-bottom-note"><ShieldCheck size={16} /><span>Approvals and review decisions always require a server preview and your confirmation.</span><button onClick={() => void review.refetch()} className="mrv-refresh" data-testid="button-refresh-member-review" aria-label="Refresh review queue"><RefreshCw size={14} /> Refresh</button></div>
    </main>
  </div>;
}
