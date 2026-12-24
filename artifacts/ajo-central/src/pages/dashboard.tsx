import { useMemo } from 'react';
import { Link } from 'wouter';
import { useGetAjoIdentityLinks, getGetAjoIdentityLinksQueryKey, getGetAjoMemberReviewQueryKey, useGetAjoMemberReview } from '@workspace/api-client-react';
import { AlertTriangle, ArrowRight, Banknote, Clock3, Coins, FileText, LayoutGrid, Plus, ShieldCheck, Users } from 'lucide-react';
import { useLookups, useWs } from '@/lib/ws';
import { big, formatDate, formatDateTime, formatKobo, humanize } from '@/lib/money';
import { can, isOwner } from '@/lib/access';
import { Empty, PageHead, SectionHead, Stat, Status, entitlementStatus, obligationStatus } from '@/components/ajo';

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function Dashboard() {
  const ws = useWs();
  const L = useLookups();
  const owner = isOwner(ws.user);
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
  const s = ws.summary;
  const today = ws.today;
  const weekAhead = addDays(today, 7);

  const overdue = useMemo(() => ws.obligations.filter((o) => (o.status === 'unpaid' || o.status === 'held') && o.dueDate < today).sort((a, b) => a.dueDate.localeCompare(b.dueDate)), [ws.obligations, today]);
  const dueToday = useMemo(() => ws.obligations.filter((o) => o.status !== 'paid' && o.status !== 'waived' && o.dueDate === today), [ws.obligations, today]);
  const collections = useMemo(() => ws.entitlements.filter((e) => (e.status === 'pending' || e.status === 'partly_paid') && e.collectionDate <= weekAhead).sort((a, b) => a.collectionDate.localeCompare(b.collectionDate)), [ws.entitlements, weekAhead]);
  const feesOverdue = useMemo(() => ws.fees.filter((f) => big(f.paid) < big(f.amount) && f.dueDate < today), [ws.fees, today]);
  const suspended = ws.members.filter((m) => m.status === 'suspended');
  const draftGroups = ws.groups.filter((g) => g.status === 'draft');
  const pausedGroups = ws.groups.filter((g) => g.status === 'paused');
  const dueToDate = useMemo(() => ws.obligations.filter((o) => o.dueDate <= today && o.status !== 'waived'), [ws.obligations, today]);
  const expectedToDate = dueToDate.reduce((total, o) => total + big(o.amount), 0n);
  const coveredToDate = dueToDate.reduce((total, o) => total + big(o.covered), 0n);
  const overdueAmount = overdue.reduce((total, o) => {
    const remaining = big(o.amount) - big(o.covered);
    return total + (remaining > 0n ? remaining : 0n);
  }, 0n);
  const coverage = expectedToDate > 0n ? Number((coveredToDate * 100n) / expectedToDate) : 0;
  const activeGroups = ws.groups.filter((g) => g.status === 'active').length;
  const currentMembers = ws.members.filter((m) => m.status === 'active').length;
  const recentActivity = useMemo(
    () => [...ws.activity].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [ws.activity],
  );

  return (
    <>
      <section className="ajo-home-hero">
        <div className="ajo-home-hero-copy">
          <span className="ajo-home-eyebrow">Your savings book · {formatDate(today)}</span>
          <h1>{ws.user.name ? `Hello, ${ws.user.name.split(' ')[0]}` : 'Welcome back'}</h1>
          <p>Here is the latest from the groups you can see.</p>
        </div>
        <div className="ajo-home-actions">
          {isOwner(ws.user) && <Link href="/groups" className="ajo-btn" data-testid="link-create-group"><Plus size={17} />Create Ajo Group</Link>}
          {can(ws.user, 'approve_receipts') && <Link href="/payments" className="ajo-btn secondary" data-testid="link-record-payment"><Banknote size={17} />Record contribution</Link>}
        </div>
      </section>

      <section className="ajo-home-summary" aria-labelledby="home-contribution-summary-title" data-testid="panel-contribution-overview">
        <div className="ajo-home-summary-top">
          <div>
            <span className="ajo-home-summary-kicker"><Coins size={16} /> YOUR CONTRIBUTION OVERVIEW</span>
            <h2 id="home-contribution-summary-title">How the group book is doing</h2>
            <p>Contribution dates due up to today, across the groups you can see.</p>
          </div>
          <div className="ajo-home-summary-percent">{coverage}% <span>covered</span></div>
        </div>
        <div className="ajo-home-summary-amounts">
          <div><span>Covered so far</span><strong>{formatKobo(coveredToDate)}</strong></div>
          <span className="ajo-home-summary-of">of</span>
          <div><span>Expected by today</span><strong>{formatKobo(expectedToDate)}</strong></div>
        </div>
        <div
          className="ajo-home-summary-progress"
          role="progressbar"
          aria-label="Contribution coverage"
          aria-valuenow={Math.min(100, coverage)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span style={{ width: `${Math.min(100, Math.max(0, coverage))}%` }} />
        </div>
        <div className="ajo-home-summary-bottom">
          <span>Total money recorded <strong>{formatKobo(s.received)}</strong></span>
          <Link href="/payments" className="ajo-home-summary-link">Review contributions <ArrowRight size={16} /></Link>
        </div>
      </section>

      <div className="ajo-grid three ajo-dashboard-stats ajo-home-stats">
        <Stat label="Active Ajo groups" value={String(activeGroups)} foot={`${ws.groups.length} groups you can see`} icon={<LayoutGrid size={19} />} testId="stat-active-groups" />
        <Stat label="Current members" value={String(currentMembers)} foot="Active memberships" icon={<Users size={19} />} testId="stat-current-members" />
        <Stat label="Overdue amount" value={formatKobo(overdueAmount)} foot={`${overdue.length} contribution dates need follow-up`} icon={<AlertTriangle size={19} />} testId="stat-overdue-amount" />
        {owner && <Stat label="Account requests" value={approvals.isLoading || approvals.error ? '—' : String(approvals.data?.requests.length ?? 0)} foot={approvals.error ? 'Could not check requests' : 'Owner review only'} icon={<ShieldCheck size={19} />} testId="stat-pending-approvals" />}
      </div>

      <div className="ajo-grid two ajo-section ajo-home-overview">
        <section className="ajo-card ajo-home-activity">
          <SectionHead title="Recent activity" detail="Latest saved changes in your book."
            actions={<Link href="/activity" className="ajo-btn small secondary">View all <ArrowRight size={15} /></Link>} />
          {recentActivity.length === 0 ? <Empty title="No activity yet" detail="Saved changes will appear here as your group book is used." /> : (
            <div className="ajo-list">
              {recentActivity.map((item) => (
                <div className="ajo-list-row ajo-activity-item" key={item.id} data-testid={`row-recent-activity-${item.id}`}>
                  <span className="ajo-activity-mark"><Clock3 size={17} /></span>
                  <div className="ajo-row-main">
                    <div className="ajo-row-title">{humanize(item.action)}</div>
                    <div className="ajo-row-detail">{item.actor}{item.groupId ? ` · ${L.groupName(item.groupId)}` : ''} · {formatDateTime(item.createdAt)}</div>
                    {item.reason && <div className="ajo-row-detail">{item.reason}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="ajo-card ajo-home-attention">
          <SectionHead title="Needs attention" detail="Keep the next steps clear." />
          <div className="ajo-list">
            <Link href="/payments" className="ajo-list-row">
              <span className="ajo-activity-mark"><AlertTriangle size={17} /></span>
              <div className="ajo-row-main"><div className="ajo-row-title">Overdue contributions</div><div className="ajo-row-detail">{overdue.length} due dates · {formatKobo(overdueAmount)} still owed</div></div>
              <ArrowRight size={17} />
            </Link>
            {owner && (
              <Link href="/administrators" className="ajo-list-row" data-testid="link-pending-account-approvals">
                <span className="ajo-activity-mark"><ShieldCheck size={17} /></span>
                <div className="ajo-row-main"><div className="ajo-row-title">Sign-in requests</div><div className="ajo-row-detail">{approvals.isLoading ? 'Checking requests…' : approvals.error ? 'Unable to check right now' : `${approvals.data?.requests.length ?? 0} waiting for owner review`}</div></div>
                <ArrowRight size={17} />
              </Link>
            )}
            {owner && (
              <Link href="/member-review" className="ajo-list-row" data-testid="link-pending-member-review">
                <span className="ajo-activity-mark"><Users size={17} /></span>
                <div className="ajo-row-main"><div className="ajo-row-title">Member requests</div><div className="ajo-row-detail">{memberReview.isLoading ? 'Checking requests…' : memberReview.error ? 'Unable to check right now' : `${(memberReview.data?.joinRequests.length ?? 0) + (memberReview.data?.correctionRequests.length ?? 0)} waiting for review`}</div></div>
                <ArrowRight size={17} />
              </Link>
            )}
            <Link href="/reports" className="ajo-list-row">
              <span className="ajo-activity-mark"><FileText size={17} /></span>
              <div className="ajo-row-main"><div className="ajo-row-title">View your report</div><div className="ajo-row-detail">Review collections and payouts from recorded data.</div></div>
              <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </div>

      <div className="ajo-grid two ajo-section">
        <section className="ajo-card">
          <SectionHead title="Overdue contributions" detail="Oldest first. These stay owed until fully covered." actions={<Link href="/payments" className="ajo-btn small secondary">Payments</Link>} />
          {overdue.length === 0 ? <Empty title="Nothing overdue" detail="Every contribution date up to today is covered or waived." /> : (
            <div className="ajo-list">
              {overdue.slice(0, 8).map((o) => { const st = obligationStatus(o, today); return (
                <Link key={o.id} href={`/members/${o.memberId}`} className="ajo-list-row" data-testid={`row-overdue-${o.id}`}>
                  <div className="ajo-row-main"><div className="ajo-row-title">{L.memberName(o.memberId)}</div><div className="ajo-row-detail">{L.groupName(o.groupId)} · due {formatDate(o.dueDate)} · {formatKobo(big(o.amount) - big(o.covered))} still needed</div></div>
                  <Status kind={st.kind}>{st.label}</Status>
                </Link>); })}
              {overdue.length > 8 && <p className="ajo-help" style={{ paddingTop: 10 }}>And {overdue.length - 8} more. See Members for each person.</p>}
            </div>
          )}
        </section>
        <section className="ajo-card">
          <SectionHead title="Collections in the next 7 days" detail="Including any still unpaid from earlier dates." actions={<Link href="/payouts" className="ajo-btn small secondary">Payouts</Link>} />
          {collections.length === 0 ? <Empty title="No collections due this week" detail="Upcoming turns appear here a week before their date." /> : (
            <div className="ajo-list">
              {collections.slice(0, 8).map((e) => { const st = entitlementStatus(e); return (
                <div key={e.id} className="ajo-list-row" data-testid={`row-collection-${e.id}`}>
                  <div className="ajo-row-main"><div className="ajo-row-title">{L.memberName(e.memberId)} · No. {e.slot}</div><div className="ajo-row-detail">{L.groupName(e.groupId)} · {formatDate(e.collectionDate)} · net {formatKobo(e.net)}{big(e.paid) > big('0') ? `, ${formatKobo(e.paid)} already paid` : ''}</div></div>
                  <Status kind={e.collectionDate < today && e.status !== 'paid' ? 'bad' : st.kind}>{e.collectionDate < today ? 'Late payout' : st.label}</Status>
                </div>); })}
            </div>
          )}
        </section>
      </div>

      <section className="ajo-card ajo-section">
        <SectionHead title="Also needs a look" />
        <div className="ajo-list">
          <div className="ajo-list-row"><div><div className="ajo-row-title">Due today</div><div className="ajo-row-detail">Contribution dates falling today</div></div><Status kind={dueToday.length ? 'warn' : 'good'}>{dueToday.length ? `${dueToday.length} due` : 'None due'}</Status></div>
          <div className="ajo-list-row"><div><div className="ajo-row-title">Organiser fees overdue</div><div className="ajo-row-detail">Separate from contributions</div></div><Status kind={feesOverdue.length ? 'bad' : 'good'}>{feesOverdue.length ? `${feesOverdue.length} overdue` : 'All clear'}</Status></div>
          <div className="ajo-list-row"><div><div className="ajo-row-title">Suspended memberships</div><div className="ajo-row-detail">Cannot collect until the owner reactivates</div></div><Status kind={suspended.length ? 'warn' : 'neutral'}>{`${suspended.length} suspended`}</Status></div>
          <Link href="/groups" className="ajo-list-row"><div><div className="ajo-row-title">Groups not running</div><div className="ajo-row-detail">Draft groups need a first cycle; paused groups need owner review to resume</div></div><Status kind={draftGroups.length + pausedGroups.length ? 'warn' : 'neutral'}>{`${draftGroups.length} draft, ${pausedGroups.length} paused`}</Status></Link>
        </div>
      </section>
      {ws.groups.length === 0 && (
        <section className="ajo-card ajo-section"><Empty title="No groups yet" detail={ws.user.role === 'owner' ? 'Set a group name, contribution amount and simple payment schedule. You can add people and review the full plan before anything starts.' : 'No groups have been assigned to you yet. Ask the owner.'} action={ws.user.role === 'owner' ? <Link href="/groups" className="ajo-btn">Set up a group</Link> : undefined} /></section>
      )}
    </>
  );
}
