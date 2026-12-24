import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { signOut } from 'firebase/auth';
import {
  Activity, ArrowDownToLine, Banknote, CalendarDays, ChevronRight, ClipboardList, Clock3, FileText, Home,
  LayoutGrid, LogOut, MoreHorizontal, RefreshCw, Settings, ShieldCheck, Users, WalletCards, LockKeyhole,
} from 'lucide-react';
import { WsContext, useWorkspaceQuery } from '@/lib/ws';
import { can, roleLabel } from '@/lib/access';
import { CommandProvider, errorText } from '@/components/command';
import { Modal } from '@/components/ajo';
import {
  getGetAjoIdentityLinksQueryKey, getGetAjoMemberReviewQueryKey,
  useGetAjoIdentityLinks, useGetAjoMemberReview, type AjoUser,
} from '@workspace/api-client-react';
import { firebaseAuth, useFirebaseAuth } from '@/lib/firebase-auth';
import { VerificationNotice } from '@/components/auth-pages';
import { playSoundEffect, SoundEffectsToggle } from '@/components/sound-effects';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

type NavItem = { href: string; label: string; icon: typeof Home; show?: (u: AjoUser) => boolean };
const NAV: { section: string; items: NavItem[] }[] = [
  { section: 'Daily work', items: [
    { href: '/dashboard', label: 'Home', icon: Home },
    { href: '/payments', label: 'Contributions', icon: Banknote },
    { href: '/advances', label: 'Pay ahead', icon: ArrowDownToLine },
    { href: '/payouts', label: 'Payouts', icon: WalletCards },
    { href: '/calendar', label: 'Dates', icon: CalendarDays },
  ] },
  { section: 'Groups and members', items: [
    { href: '/groups', label: 'Groups', icon: LayoutGrid },
    { href: '/members', label: 'Members', icon: Users },
    { href: '/collection-numbers', label: 'Collection order', icon: ClipboardList },
    { href: '/history', label: 'Money history', icon: Clock3 },
  ] },
  { section: 'People and records', items: [
    { href: '/reports', label: 'Reports', icon: FileText, show: (u) => can(u, 'view_reports') || can(u, 'export') },
    { href: '/activity', label: 'Change history', icon: Activity, show: (u) => can(u, 'view_activity') },
    { href: '/administrators', label: 'People and approvals', icon: ShieldCheck, show: (u) => u.role === 'owner' || can(u, 'manage_staff') },
    { href: '/member-review', label: 'Member requests', icon: Users, show: (u) => u.role === 'owner' },
    { href: '/member/sign-in', label: 'Member portal', icon: Users },
    { href: '/settings', label: 'Settings', icon: Settings },
    { href: '/design-comparison', label: 'Design comparison', icon: LayoutGrid, show: (u) => import.meta.env.DEV && u.role === 'owner' },
  ] },
];
const MOBILE = ['/dashboard', '/payments', '/members', '/payouts'];
const MOBILE_V5 = ['/dashboard', '/groups', '/reports', '/settings'];
const MOBILE_LABELS: Record<string, string> = {
  '/dashboard': 'Home',
  '/groups': 'Groups',
  '/reports': 'Reports',
  '/settings': 'Settings',
};

function Brand() {
  return (
    <Link href="/dashboard" className="ajo-brand" data-testid="link-brand">
      <img src={`${basePath}/logo.svg`} alt="" width={40} height={40} style={{ borderRadius: 13 }} />
      <span><span className="ajo-brand-name" style={{ display: 'block' }}>AJO CENTRAL</span><span className="ajo-brand-tag" style={{ display: 'block' }}>Save together · grow together</span></span>
    </Link>
  );
}

export function SignOutButton({ small }: { small?: boolean }) {
  const [, setLocation] = useLocation();
  return (
    <button type="button" className={`ajo-btn secondary ${small ? 'small' : ''}`} onClick={() => {
      if (firebaseAuth) void signOut(firebaseAuth).then(() => setLocation('/sign-in'));
    }} data-testid="button-sign-out">
      <LogOut size={16} />Sign out
    </button>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="ajo-app" style={{ display: 'grid', placeItems: 'center', padding: 20, background: '#f3f7ff' }}>
      <div className="ajo-login-card" style={{ width: 'min(100%, 560px)' }}>
        <div style={{ marginBottom: 22 }}><Brand /></div>
        {children}
      </div>
    </div>
  );
}

function AccessGuidance({ status, code, message, onRetry }: { status?: number; code?: string; message: string; onRetry: () => void }) {
  const { user } = useFirebaseAuth();
  const email = user?.email;
  if (code === 'OWNER_APPROVAL_REQUIRED') {
    return (
      <Centered>
        <h1>Waiting for owner approval</h1>
        <p className="ajo-subtitle">Your verified sign-in{email ? <> for <b data-testid="text-signed-in-email">{email}</b></> : null} matches an AJO account. The owner must approve your access before any savings records appear.</p>
        <div className="ajo-notice">Ask the AJO CENTRAL owner to open People and approvals and review your request.</div>
        <p className="ajo-help">No financial data was loaded.</p>
        <div className="ajo-actions"><button type="button" className="ajo-btn" onClick={onRetry} data-testid="button-retry-access"><RefreshCw size={16} />Check again</button><SignOutButton /></div>
      </Centered>
    );
  }
  if (code === 'EMAIL_VERIFICATION_REQUIRED') {
    return <VerificationNotice />;
  }
  if (status === 403) {
    return (
      <Centered>
        <h1>Your account is not set up for AJO CENTRAL yet</h1>
        <p className="ajo-subtitle">You are signed in{email ? <> as <b data-testid="text-signed-in-email">{email}</b></> : null}, but this book is invite-only. The owner must invite this exact email and approve your access before savings records appear.</p>
        <div className="ajo-form-card">
          <b>What to do next</b>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.7 }}>
            <li>Ask the AJO CENTRAL owner to invite this email address from People and access.</li>
            <li>After the invitation, create a sign-in with this email, verify it and ask the owner to approve your access.</li>
            <li>If you were suspended, ask the owner to reactivate your access.</li>
            <li>If you are the owner and see this, your owner account has not been nominated and verified yet. Contact the person setting up the app. Signing up first does not make anyone the owner.</li>
          </ol>
        </div>
        <p className="ajo-help">Server message: {message}</p>
        <div className="ajo-actions"><button type="button" className="ajo-btn" onClick={onRetry} data-testid="button-retry-access"><RefreshCw size={16} />Check again</button><SignOutButton /></div>
      </Centered>
    );
  }
  if (status === 401) {
    return (
      <Centered>
        <h1>Please sign in again</h1>
        <p className="ajo-subtitle">The server did not recognise your sign-in. Sign out, then sign in with your invited email and password.</p>
        <div className="ajo-actions"><button type="button" className="ajo-btn" onClick={onRetry} data-testid="button-retry-access"><RefreshCw size={16} />Try again</button><SignOutButton /></div>
      </Centered>
    );
  }
  return (
    <Centered>
      <h1>The savings book could not be loaded</h1>
      <div className="ajo-notice error" role="alert">{message}</div>
      <p className="ajo-help" style={{ marginTop: 12 }}>No figures are shown because they could not be confirmed with the server.</p>
      <div className="ajo-actions"><button type="button" className="ajo-btn" onClick={onRetry} data-testid="button-retry-load"><RefreshCw size={16} />Try again</button><SignOutButton /></div>
    </Centered>
  );
}

function LoadingShell() {
  return (
    <div className="ajo-app"><div className="ajo-layout">
      <aside className="ajo-sidebar"><Brand /></aside>
      <main className="ajo-main" aria-busy="true" aria-label="Loading your savings book">
        <div className="ajo-skeleton" style={{ width: 260, height: 30 }} />
        <div className="ajo-grid three ajo-section">{[0, 1, 2].map((i) => <div key={i} className="ajo-card"><div className="ajo-skeleton short" /><div className="ajo-skeleton" style={{ marginTop: 14, height: 26 }} /></div>)}</div>
        <div className="ajo-card ajo-section">{[0, 1, 2, 3].map((i) => <div key={i} className="ajo-list-row"><div style={{ flex: 1 }}><div className="ajo-skeleton" /><div className="ajo-skeleton short" /></div></div>)}</div>
      </main>
    </div></div>
  );
}

function addTableLabels(root: ParentNode) {
  root.querySelectorAll<HTMLTableElement>('.ajo-table').forEach((table) => {
    const labels = Array.from(table.querySelectorAll('thead th')).map((header) => (header.textContent ?? '').replace(/\s+/g, ' ').trim());
    table.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach((row) => {
      Array.from(row.cells).forEach((cell, index) => {
        if (!cell.hasAttribute('data-label')) cell.setAttribute('data-label', labels[index] || 'Action');
      });
    });
  });
}

function RequestSoundMonitor({ owner }: { owner: boolean }) {
  const approvals = useGetAjoIdentityLinks({
    query: {
      enabled: owner,
      queryKey: getGetAjoIdentityLinksQueryKey(),
      refetchInterval: owner ? 30_000 : false,
      refetchOnWindowFocus: true,
    },
  });
  const memberReview = useGetAjoMemberReview({
    query: {
      enabled: owner,
      queryKey: getGetAjoMemberReviewQueryKey(),
      refetchInterval: owner ? 5_000 : false,
      refetchOnWindowFocus: true,
    },
  });
  const previousIds = useRef<string[] | null>(null);

  useEffect(() => {
    if (!owner) {
      previousIds.current = null;
      return;
    }
    if (!approvals.data || !memberReview.data) return;
    const currentIds = [
      ...approvals.data.requests.map((request) => `identity:${request.userId}`),
      ...memberReview.data.joinRequests.map((request) => `join:${request.id}`),
      ...memberReview.data.correctionRequests.map((request) => `correction:${request.id}`),
    ].sort();
    const previous = previousIds.current;
    if (previous && currentIds.some((id) => !previous.includes(id))) playSoundEffect('notification');
    previousIds.current = currentIds;
  }, [owner, approvals.data, memberReview.data]);

  return null;
}

export function Shell({ children, variant = 'v5' }: { children: ReactNode; variant?: 'v5' | 'legacy' }) {
  const q = useWorkspaceQuery();
  const [location] = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    if (variant !== 'v5') return;
    const content = document.querySelector('.ajo-app-v5 .ajo-content');
    if (!content) return;
    addTableLabels(content);
    const observer = new MutationObserver(() => addTableLabels(content));
    observer.observe(content, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [location, variant, q.data, q.isLoading]);

  if (q.isLoading) return <LoadingShell />;
  if (q.error || !q.data) {
    const error = q.error as { status?: number; data?: { code?: string } } | null;
    return <AccessGuidance status={error?.status} code={error?.data?.code} message={q.error ? errorText(q.error) : 'No data returned.'} onRetry={() => void q.refetch()} />;
  }
  const ws = q.data;
  const user = ws.user;
  const visible = NAV.map((s) => ({ ...s, items: s.items.filter((i) => !i.show || i.show(user)) }));
  const flat = visible.flatMap((s) => s.items);
  const current = flat.find((i) => location === i.href || location.startsWith(i.href + '/'));
  const mobileItems = variant === 'v5' ? MOBILE_V5 : MOBILE;

  return (
    <WsContext.Provider value={ws}>
      <RequestSoundMonitor owner={user.role === 'owner'} />
      <CommandProvider>
        <div className={`ajo-app ${variant === 'v5' ? 'ajo-app-v5' : 'ajo-app-legacy'}`}>
          <div className="ajo-layout">
            <aside className="ajo-sidebar">
              <Brand />
              {visible.map((s) => (
                <nav className="ajo-nav" aria-label={s.section} key={s.section}>
                  <div className="ajo-nav-label">{s.section}</div>
                  {s.items.map((i) => (
                    <Link key={i.href} href={i.href} className={current?.href === i.href ? 'active' : ''} data-testid={`link-nav-${i.href.slice(1)}`}><i.icon size={18} />{i.label}</Link>
                  ))}
                </nav>
              ))}
              <div className="ajo-preview-note">
                <b>{ws.settings.businessName || 'Your ajo business'}</b><br />
                Signed in as {user.name || user.email}<br />{roleLabel(user.role)}{user.role !== 'owner' ? ` for ${user.groupIds.length} group${user.groupIds.length === 1 ? '' : 's'}` : ''}
              </div>
            </aside>
            <main className="ajo-main">
              <header className="ajo-mobile-brand">
                <Brand />
                <span className="ajo-mobile-page">{current?.label ?? 'Savings book'}</span>
              </header>
              <header className="ajo-topbar">
                <div className="ajo-breadcrumb">AJO CENTRAL <ChevronRight size={13} style={{ verticalAlign: 'middle' }} /> {location === '/dashboard-original' ? 'Today' : current?.label ?? 'Page'}</div>
                <div className="ajo-top-actions">
                  <span className="ajo-role" data-testid="text-role">{roleLabel(user.role)}</span>
                  {q.isFetching && <span className="ajo-help" aria-live="polite">Updating</span>}
                  <SoundEffectsToggle />
                  <SignOutButton small />
                </div>
              </header>
              {user.status !== 'active' && <div className="ajo-notice warn" style={{ marginBottom: 16 }}><LockKeyhole size={18} />Your access is {user.status}. You can read what is shown but cannot make changes.</div>}
              <div className="ajo-content">{children}</div>
            </main>
            <nav className="ajo-mobile-nav" aria-label="Quick navigation">
              {mobileItems.map((href) => { const i = flat.find((n) => n.href === href); if (!i) return null; return <Link key={href} href={href} className={current?.href === href ? 'active' : ''} aria-current={current?.href === href ? 'page' : undefined}><i.icon /><span>{variant === 'v5' ? MOBILE_LABELS[href] : i.label.split(' ')[0]}</span></Link>; })}
              <button type="button" className={current && !mobileItems.includes(current.href) ? 'active' : ''} aria-expanded={moreOpen} onClick={() => setMoreOpen(true)} data-testid="button-mobile-more"><MoreHorizontal /><span>More</span></button>
            </nav>
          </div>
          {moreOpen && (
            <Modal title="All pages" onClose={() => setMoreOpen(false)}>
              {visible.map((s) => (
                <div key={s.section} style={{ marginBottom: 14 }}>
                  <div className="ajo-small-caps" style={{ marginBottom: 8 }}>{s.section}</div>
                  <div className="ajo-index-list" style={{ gridTemplateColumns: '1fr 1fr' }}>
                    {s.items.map((i) => <Link key={i.href} href={i.href} className="ajo-btn secondary" onClick={() => setMoreOpen(false)}>{i.label}</Link>)}
                  </div>
                </div>
              ))}
              <div className="ajo-actions" style={{ justifyContent: 'flex-start', marginTop: 18 }}><SignOutButton /></div>
            </Modal>
          )}
        </div>
      </CommandProvider>
    </WsContext.Provider>
  );
}
