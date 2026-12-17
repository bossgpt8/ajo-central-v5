import { useMemo } from 'react';
import { Link } from 'wouter';
import { AlertTriangle, Banknote, CalendarDays, Coins, HandCoins, PiggyBank, WalletCards } from 'lucide-react';
import { useLookups, useWs } from '@/lib/ws';
import { big, formatDate, formatKobo } from '@/lib/money';
import { can } from '@/lib/access';
import { Empty, PageHead, SectionHead, Stat, Status, entitlementStatus, obligationStatus } from '@/components/ajo';

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function LegacyDashboard() {
  const ws = useWs();
  const L = useLookups();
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
  const coverage = Number(s.coverage);

  return (
    <>
      <PageHead title={`Good day${ws.user.name ? ', ' + ws.user.name.split(' ')[0] : ''}`} subtitle={`What needs your attention on ${formatDate(today)}. Figures cover only the groups you can see.`}
        actions={can(ws.user, 'approve_receipts') ? <Link href="/payments" className="ajo-btn" data-testid="link-record-payment"><Banknote size={17} />Record a payment</Link> : undefined} />

      <div className="ajo-grid three">
        <Stat label="Expected so far" value={formatKobo(s.expected)} foot="Contributions due up to today" icon={<PiggyBank size={19} />} testId="stat-expected" />
        <Stat label="Received" value={formatKobo(s.received)} foot={s.coverage !== '' && Number.isFinite(coverage) ? `${s.coverage}% of expected covered` : undefined} icon={<Coins size={19} />} testId="stat-received" />
        <Stat label="Overdue" value={formatKobo(s.overdue)} foot={`${overdue.length} contribution date${overdue.length === 1 ? '' : 's'} not covered`} icon={<AlertTriangle size={19} />} testId="stat-overdue" />
        <Stat label="Unused member credit" value={formatKobo(s.credit)} foot="Money held, not yet applied" icon={<HandCoins size={19} />} testId="stat-credit" />
        <Stat label="Paid out" value={formatKobo(s.payouts)} foot={`${formatKobo(s.pendingPayouts)} still to pay out`} icon={<WalletCards size={19} />} testId="stat-payouts" />
        <Stat label="Organiser fees received" value={formatKobo(s.feesReceived)} foot="Kept separate from savings" icon={<CalendarDays size={19} />} testId="stat-fees" />
      </div>
      {s.coverage !== '' && Number.isFinite(coverage) && (
        <div className="ajo-card tight ajo-section"><div className="ajo-stat-label" style={{ marginBottom: 8 }}>Coverage of expected contributions</div><div className="ajo-progress" role="progressbar" aria-valuenow={Math.min(100, coverage)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.min(100, Math.max(0, coverage))}%` }} /></div></div>
      )}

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
        <section className="ajo-card ajo-section"><Empty title="No groups yet" detail={ws.user.role === 'owner' ? 'Start with a group name and contribution amount. You can add people and review the schedule next.' : 'No groups have been assigned to you yet. Ask the owner.'} action={ws.user.role === 'owner' ? <Link href="/groups" className="ajo-btn">Set up a group</Link> : undefined} /></section>
      )}
    </>
  );
}
