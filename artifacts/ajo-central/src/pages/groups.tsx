import { useMemo, useState } from 'react';
import { Link, useParams } from 'wouter';
import { Archive, ArrowRight, CirclePause, CirclePlay, Pencil, Plus, RefreshCw, Scale, Trash2, Users, XCircle } from 'lucide-react';
import type { AjoGroup } from '@workspace/api-client-react';
import { useLookups, useWs } from '@/lib/ws';
import { can, isOwner } from '@/lib/access';
import { basisPointsToPercent, big, formatDate, formatKobo, nairaToKobo } from '@/lib/money';
import { ActionForm, Empty, Field, PageHead, ReasonField, SectionHead, Status, entitlementStatus, requireReason, type Tone } from '@/components/ajo';
import { GroupContributionCollection } from '@/components/contribution-collection';
import { GroupForm } from '@/components/group-form';

export function groupTone(status: string): { kind: Tone; label: string } {
  switch (status) {
    case 'active': return { kind: 'good', label: 'Running' };
    case 'paused': return { kind: 'warn', label: 'Paused' };
    case 'draft': return { kind: 'neutral', label: 'Draft, not started' };
    case 'closed': return { kind: 'neutral', label: 'Closed' };
    default: return { kind: 'neutral', label: 'Archived' };
  }
}

function scheduleText(g: AjoGroup): string {
  const s = g.schedule;
  if (s.kind === 'custom') return `${s.dates.length} listed dates`;
  const unit = s.kind === 'daily' ? 'day' : s.kind === 'weekly' ? 'week' : s.kind === 'monthly' ? 'month' : 'day';
  const every = s.interval === 1 ? `Every ${unit}` : `Every ${s.interval} ${unit}s`;
  return `${every}, ${s.count} dates from ${formatDate(s.startDate)}`;
}

type Lifecycle = 'close_group' | 'archive_group' | 'delete_group' | 'resume_group' | 'reopen_group';
const LIFE: Record<Lifecycle, { title: string; intro: string; danger?: boolean }> = {
  close_group: { title: 'Close this group', intro: 'No new cycles can start. All records, debts and credit stay visible.', danger: true },
  archive_group: { title: 'Archive this group', intro: 'The group is moved out of daily lists. Nothing is deleted.' },
  delete_group: { title: 'Delete this draft group', intro: 'Only a draft group with no money records can be deleted.', danger: true },
  resume_group: { title: 'Resume this group', intro: 'Owner review: check dates and any funding or equal-payout impact shown on the next screen.' },
  reopen_group: { title: 'Reopen this group', intro: 'This allows a new owner-reviewed cycle. Old money, debts, credit and payouts stay unchanged.' },
};

function LifecycleForm({ group, action, onClose }: { group: AjoGroup; action: Lifecycle; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(useWs().today);
  const [shift, setShift] = useState('');
  const meta = LIFE[action];
  return (
    <ActionForm title={meta.title} intro={meta.intro} danger={meta.danger} onClose={onClose}
      build={() => {
        let extra = {};
        if (action === 'resume_group') {
          const n = shift.trim() === '' ? 0 : Number(shift);
          if (!Number.isInteger(n) || n < 0) return 'Days to shift must be a whole number (leave empty or 0 to keep dates).';
          extra = { date, ...(n > 0 ? { shiftDays: n } : {}) };
        }
        return requireReason(reason) ?? { action, groupId: group.id, reason: reason.trim(), ...extra };
      }}>
      {action === 'resume_group' && <Field id="resume-date" label="Resume from"><input id="resume-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-resume-date" /></Field>}
      {action === 'resume_group' && <Field id="resume-shift" label="Days to push remaining dates later (only if the pause chose to shift)" help="Leave empty to keep the original dates."><input id="resume-shift" type="number" min={0} value={shift} onChange={(e) => setShift(e.target.value)} data-testid="input-resume-shift" /></Field>}
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
}

export function GroupsPage() {
  const ws = useWs();
  const [filter, setFilter] = useState('current');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<AjoGroup | null | 'new'>(null);
  const list = useMemo(() => ws.groups
    .filter((g) => filter === 'all' || (filter === 'current' ? g.status !== 'archived' && g.status !== 'closed' : g.status === filter))
    .filter((g) => g.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name)), [ws.groups, filter, search]);

  return (
    <>
      <PageHead title="Groups" subtitle="Each savings group keeps its own members, dates and money rules."
        actions={isOwner(ws.user) ? <button className="ajo-btn" onClick={() => setEditing('new')} data-testid="button-new-group"><Plus size={17} />New group</button> : undefined} />
      <div className="ajo-toolbar">
        <input className="ajo-search" type="search" placeholder="Search groups by name" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search groups" data-testid="input-search-groups" />
        <select className="ajo-search" style={{ flex: '0 0 200px' }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Show groups" data-testid="select-group-filter">
          <option value="current">Current groups</option><option value="draft">Drafts</option><option value="active">Running</option><option value="paused">Paused</option><option value="closed">Closed</option><option value="archived">Archived</option><option value="all">All groups</option>
        </select>
      </div>
      {list.length === 0 ? (
        <div className="ajo-card"><Empty title={ws.groups.length ? 'No groups match' : 'No groups yet'} detail={ws.groups.length ? 'Try another search or filter.' : isOwner(ws.user) ? 'Add a group name and contribution amount. You can add people and review the schedule next.' : 'No groups are assigned to you yet.'} action={!ws.groups.length && isOwner(ws.user) ? <button className="ajo-btn" onClick={() => setEditing('new')}>Set up a group</button> : undefined} /></div>
      ) : (
        <div className="ajo-group-list">
          {list.map((g) => {
            const st = groupTone(g.status);
            const count = ws.members.filter((m) => m.groupId === g.id && m.status !== 'exited').length;
            const activeCycle = ws.cycles.find((c) => c.groupId === g.id && c.status === 'active');
            const nextDate = activeCycle?.contributionDates.find((date) => date >= ws.today);
            return (
              <article className="ajo-group-card" key={g.id} data-testid={`row-group-${g.id}`}>
                <div className="ajo-group-card-top">
                  <div className="ajo-group-avatar" aria-hidden="true"><Users size={20} /></div>
                  <div className="ajo-group-card-title">
                    <Link href={`/groups/${g.id}`} className="ajo-row-title">{g.name}</Link>
                    <div className="ajo-row-detail">{count} member{count === 1 ? '' : 's'} · {scheduleText(g)}</div>
                  </div>
                  <Status kind={st.kind}>{st.label}</Status>
                </div>
                <div className="ajo-group-card-money">
                  <div><span>Contribution</span><strong>{formatKobo(g.amount)}</strong></div>
                  <div><span>Next due date</span><strong>{nextDate ? formatDate(nextDate) : 'Not scheduled'}</strong></div>
                </div>
                <div className="ajo-group-card-actions">
                  <Link href={`/groups/${g.id}`} className="ajo-btn small secondary" data-testid={`link-open-group-${g.id}`}>Open group <ArrowRight size={15} /></Link>
                  {can(ws.user, 'manage_groups', g.id) && <button className="ajo-btn small soft" onClick={() => setEditing(g)} data-testid={`button-edit-group-${g.id}`}><Pencil size={15} />Edit</button>}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {editing && <GroupForm group={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function PauseForm({ group, onClose }: { group: AjoGroup; onClose: () => void }) {
  const ws = useWs();
  const [choice, setChoice] = useState('');
  const [shift, setShift] = useState('');
  const [date, setDate] = useState(ws.today);
  const [reason, setReason] = useState('');
  return (
    <ActionForm title={`Pause ${group.name}`} onClose={onClose}
      intro="While paused you can still record money received, correct mistakes and record actual refunds. New payouts and new cycles are blocked."
      build={() => {
        if (!choice) return 'Choose what happens to future dates.';
        const days = Number(shift);
        if (choice === 'shift' && (!Number.isInteger(days) || days < 1)) return 'Enter how many days to move future dates.';
        return requireReason(reason) ?? { action: 'pause_group', groupId: group.id, choice, date, reason: reason.trim(), ...(choice === 'shift' ? { shiftDays: days } : {}) };
      }}>
      <Field id="pause-date" label="Pause from"><input id="pause-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-pause-date" /></Field>
      <Field id="pause-choice" label="Future contribution and collection dates" help="Keeping dates means contributions keep falling due. Moving dates keeps paid coverage with the same date and never adds extra dates. Overdue dates stay overdue.">
        <select id="pause-choice" value={choice} onChange={(e) => setChoice(e.target.value)} data-testid="select-pause-choice"><option value="">Choose...</option><option value="keep">Keep the dates as they are</option><option value="shift">Move future dates forward</option></select>
      </Field>
      {choice === 'shift' && <Field id="pause-shift" label="Move forward by how many days"><input id="pause-shift" type="number" min={1} value={shift} onChange={(e) => setShift(e.target.value)} data-testid="input-pause-shift" /></Field>}
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
}

function StartCycleForm({ group, renewal, onClose }: { group: AjoGroup; renewal: boolean; onClose: () => void }) {
  const ws = useWs();
  const [date, setDate] = useState(ws.today);
  const [reason, setReason] = useState('');
  const members = ws.members.filter((m) => m.groupId === group.id && m.status === 'active');
  return (
    <ActionForm title={renewal ? 'Start the next cycle' : 'Start the first cycle'} onClose={onClose}
      intro="The next screen shows every member, their collection number and date, the amount and fees, and each expected payout. Expected payouts are fixed once the cycle starts. Unpaid balances and unused credit from earlier cycles stay separate."
      build={() => (!date ? 'Choose the start date.' : { action: 'start_cycle', groupId: group.id, date, reason: reason.trim() || undefined })}>
      <div className="ajo-form-card"><b>{members.length} active member{members.length === 1 ? '' : 's'}</b> at {formatKobo(group.amount)} per date. Shares must split exactly in whole kobo; otherwise the plan is refused and must be revised.</div>
      <Field id="cycle-date" label="Cycle start date"><input id="cycle-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-cycle-date" /></Field>
      <ReasonField value={reason} onChange={setReason} label="Note (optional)" placeholder="Anything to remember about this cycle" />
    </ActionForm>
  );
}

function ChangeAmountForm({ group, onClose }: { group: AjoGroup; onClose: () => void }) {
  const ws = useWs();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(ws.today);
  const [choice, setChoice] = useState('');
  const [reason, setReason] = useState('');
  return (
    <ActionForm title="Change the contribution amount" onClose={onClose}
      intro={`Now ${formatKobo(group.amount)} per date. Past dates and original receipts are never changed. The next screen shows the equal-payout impact.`}
      build={() => {
        const k = nairaToKobo(amount);
        if (!k || k === '0') return 'Enter the new amount in naira.';
        if (!choice) return 'Choose what happens to future dates that are already paid.';
        return requireReason(reason) ?? { action: 'change_amount', groupId: group.id, amount: k, effectiveDate: date, choice, reason: reason.trim() };
      }}>
      <div className="ajo-form-row">
        <Field id="amt-new" label="New amount per date (naira)"><input id="amt-new" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-new-amount" /></Field>
        <Field id="amt-date" label="Starting from date"><input id="amt-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-effective-date" /></Field>
      </div>
      <Field id="amt-choice" label="Future dates already paid" help="If raised, an adjusted date shows the old amount held and the extra still needed. If lowered, the difference becomes visible credit, not an automatic refund.">
        <select id="amt-choice" value={choice} onChange={(e) => setChoice(e.target.value)} data-testid="select-amount-choice"><option value="">Choose...</option><option value="keep">Keep them as fully paid at the old amount</option><option value="adjust">Adjust them to the new amount</option></select>
      </Field>
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
}

function policyRows(g: AjoGroup): [string, string][] {
  const p = g.policy;
  const fee = p.feeKind === 'none' ? 'No group manager fee' : p.feeKind === 'fixed' ? `${formatKobo(p.feeValue)} fixed amount` : `${basisPointsToPercent(p.feeValue)}% of each payout`;
  const rows: [string, string][] = [
    ['Everyone receives', p.equality === 'before_fees' ? 'The same amount before fees' : 'The same amount after fees'],
    ['Group manager fee', fee],
  ];
  if (p.feeKind !== 'none') rows.push(
    ['How the fee is paid', p.feeCollection === 'separate' ? 'Paid separately' : 'Taken from the payout'],
    ['How often the fee is charged', p.feeRecurrence === 'cycle' ? 'Once per cycle' : 'On each contribution date'],
    ['Fee during part-payments', p.feeInstalments === 'first' ? 'Taken from the first payment' : 'Spread across payments'],
    ['When a separate fee is due', p.feeDueRule === 'custom' ? formatDate(p.feeDueDate) : p.feeDueRule === 'joining' ? 'When joining' : p.feeDueRule === 'contribution' ? 'On each contribution date' : 'On the collection date'],
    ['If a fee is late', p.blockOverdueFees ? 'Wait to collect until it is paid' : 'May collect; fee remains owed'],
  );
  if (p.feeKind === 'percentage') rows.push(['Rounding percentage fees', p.rounding === 'nearest_half_up' ? 'To the nearest kobo' : p.rounding === 'floor' ? 'Always down' : 'Always up']);
  rows.push(
    ['When someone pays ahead', p.allocation === 'oldest' ? 'Covers the earliest unpaid dates first' : 'The person recording chooses the dates'],
    ['Paying out', p.instalments ? 'Can be paid in parts' : 'Must be paid in full at once'],
    ['When a collection turn locks', p.lockAt === 'first' ? 'After any payout payment' : 'After the full payout'],
    ['If a payout record is cancelled', p.reversalUnlock === 'owner' ? 'Owner checks before the turn unlocks' : 'Turn unlocks if no payout remains'],
  );
  return rows;
}

type Dlg = null | 'edit' | 'pause' | 'start' | 'amount' | Lifecycle;

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ws = useWs();
  const L = useLookups();
  const [dlg, setDlg] = useState<Dlg>(null);
  const group = L.group(id ?? '');
  if (!group) return <div className="ajo-card"><Empty title="Group not found" detail="It may not exist, or it is not assigned to you." action={<Link href="/groups" className="ajo-btn">Back to groups</Link>} /></div>;
  const owner = isOwner(ws.user);
  const st = groupTone(group.status);
  const cycles = ws.cycles.filter((c) => c.groupId === group.id).sort((a, b) => b.number - a.number);
  const active = cycles.find((c) => c.status === 'active');
  const members = ws.members.filter((m) => m.groupId === group.id).sort((a, b) => a.slot - b.slot);
  const ents = active ? ws.entitlements.filter((e) => e.cycleId === active.id) : [];
  const currentMembers = members.filter((m) => m.status !== 'exited').length;
  const nextCollection = ents
    .filter((e) => e.status === 'pending' || e.status === 'partly_paid')
    .sort((a, b) => a.collectionDate.localeCompare(b.collectionDate) || a.slot - b.slot)[0];
  const totalCollected = ws.events
    .filter((event) => event.groupId === group.id)
    .reduce((total, event) => {
      const amount = big(event.amount);
      const absolute = amount < 0n ? -amount : amount;
      if (event.kind === 'receipt') return total + absolute;
      if (event.kind === 'receipt_cancel' || event.kind === 'refund') return total - absolute;
      return total;
    }, 0n);
  const canLife = isOwner(ws.user);

  return (
    <>
      <PageHead title={group.name} subtitle={group.description || scheduleText(group)}
        actions={<><Status kind={st.kind} testId="status-group">{st.label}</Status>{can(ws.user, 'manage_groups', group.id) && <button className="ajo-btn secondary" onClick={() => setDlg('edit')} data-testid="button-edit-group"><Pencil size={16} />Edit</button>}</>} />

      <section className="ajo-group-overview" aria-label="Group at a glance">
        <div className="ajo-group-overview-main">
          <span className="ajo-group-avatar large"><Users size={25} /></span>
          <div><span className="ajo-small-caps">At a glance</span><div className="ajo-group-overview-name">{group.name}</div><div className="ajo-row-detail">{active ? `Cycle ${active.number} is running` : 'No active cycle'} · {st.label}</div></div>
        </div>
        <div className="ajo-group-overview-metrics">
          <div><span>Contribution</span><strong>{formatKobo(group.amount)}</strong></div>
          <div><span>Current members</span><strong>{currentMembers}</strong></div>
          <div><span>Total collected</span><strong>{formatKobo(totalCollected.toString())}</strong></div>
          <div><span>Next collection</span><strong>{nextCollection ? formatDate(nextCollection.collectionDate) : 'Not scheduled'}</strong></div>
          <div><span>Next payout target</span><strong>{nextCollection ? formatKobo(nextCollection.net) : 'Not scheduled'}</strong></div>
        </div>
      </section>

      <section className="ajo-card ajo-section">
        <SectionHead title="Members" detail={`${members.filter((m) => m.status !== 'exited').length} current`} actions={<Link href={`/members?group=${group.id}`} className="ajo-btn small secondary">Manage</Link>} />
        {members.length === 0 ? <Empty title="No members yet" detail="Add members from the Members page." /> : (
          <div className="ajo-list">{members.map((m) => (
            <Link key={m.id} href={`/members/${m.id}`} className="ajo-list-row" data-testid={`row-member-${m.id}`}>
              <div><div className="ajo-row-title">No. {m.slot} · {m.name}</div><div className="ajo-row-detail">{m.phone || 'No phone'}{m.credit !== '0' ? ` · credit ${formatKobo(m.credit)}` : ''}</div></div>
              <Status kind={m.status === 'active' ? 'good' : m.status === 'suspended' ? 'warn' : 'neutral'}>{m.status === 'active' ? 'Active' : m.status === 'suspended' ? 'Suspended' : 'Exited'}</Status>
            </Link>))}</div>
        )}
      </section>

      {active && <GroupContributionCollection groupId={group.id} cycleId={active.id} members={members} />}

      <section className="ajo-card ajo-section">
        <SectionHead title="How this group works" detail={`Each person contributes ${formatKobo(group.amount)} per payment. Payments are ${scheduleText(group).toLowerCase()}.`} />
        <p className="ajo-help">Ajo Central keeps track of who has paid and whose turn is next. The extra settings below only affect fees, paying ahead, or payouts in parts.</p>
        <details className="ajo-policy-details">
          <summary>See the money settings</summary>
          <div className="ajo-list">{policyRows(group).map(([k, v]) => <div className="ajo-list-row" key={k} style={{ padding: '10px 0' }}><span className="ajo-row-detail" style={{ marginTop: 0 }}>{k}</span><b style={{ textAlign: 'right' }}>{v}</b></div>)}</div>
        </details>
      </section>

      {owner && (
        <section className="ajo-card ajo-section">
          <SectionHead title="Owner decisions" detail="Each action shows what will change before it is saved." />
          <div className="ajo-actions">
            {(group.status === 'draft' || group.status === 'active') && !active && <button className="ajo-btn" onClick={() => setDlg('start')} data-testid="button-start-cycle"><RefreshCw size={16} />{cycles.length ? 'Start next cycle' : 'Start first cycle'}</button>}
            {group.status === 'active' && <button className="ajo-btn secondary" onClick={() => setDlg('pause')} data-testid="button-pause-group"><CirclePause size={16} />Pause</button>}
            {group.status === 'paused' && <button className="ajo-btn" onClick={() => setDlg('resume_group')} data-testid="button-resume-group"><CirclePlay size={16} />Resume</button>}
            {(group.status === 'active' || group.status === 'paused') && <button className="ajo-btn secondary" onClick={() => setDlg('amount')} data-testid="button-change-amount"><Scale size={16} />Change amount</button>}
          </div>
          {active && group.status === 'active' && <p className="ajo-help" style={{ marginTop: 12 }}>Cycle {active.number} is running. The next cycle can start once every continuing recipient has been paid in full and approved exits are settled.</p>}
          {group.status === 'paused' && <p className="ajo-help" style={{ marginTop: 12 }}>Payouts and new cycles are blocked while paused.</p>}
        </section>
      )}

      <section className="ajo-card ajo-section">
        <SectionHead title={active ? `Cycle ${active.number} plan` : 'Cycles'} detail="Each contribution date funds exactly one collection." />
        {!active && cycles.length === 0 ? <Empty title="No cycle started" detail="Nothing is owed until the owner starts the first cycle." /> : active ? (
          <div className="ajo-table-wrap"><table className="ajo-table">
            <thead><tr><th>#</th><th>Contribution date</th><th>Collection date</th><th>Recipients</th><th>Gross each</th><th>Status</th></tr></thead>
            <tbody>{active.contributionDates.map((d, i) => { const cd = active.collectionDates[i] ?? d; const recips = ents.filter((e) => e.collectionDate === cd); return (
              <tr key={d + i}><td>{i + 1}</td><td>{formatDate(d)}</td><td>{formatDate(cd)}</td><td>{recips.length ? recips.map((e) => L.memberName(e.memberId)).join(', ') : 'Not assigned'}</td><td className="money">{recips[0] ? formatKobo(recips[0].gross) : ''}</td>
                <td>{recips.map((e) => { const s = entitlementStatus(e); return <div key={e.id}><Status kind={s.kind}>{s.label}</Status></div>; })}</td></tr>); })}</tbody>
          </table></div>
        ) : null}
        {cycles.filter((c) => c.status === 'completed').length > 0 && (
          <div className="ajo-list ajo-section">{cycles.filter((c) => c.status === 'completed').map((c) => (
            <div key={c.id} className="ajo-list-row"><div><div className="ajo-row-title">Cycle {c.number}</div><div className="ajo-row-detail">{formatDate(c.contributionDates[0])} to {formatDate(c.collectionDates[c.collectionDates.length - 1] ?? c.contributionDates[c.contributionDates.length - 1])}</div></div><Status kind="good">Completed</Status></div>))}</div>
        )}
      </section>

      {active && (
        <section className="ajo-card ajo-section">
          <SectionHead title="Collection order" detail="Who is due to collect, in order. Amounts shown are the planned net payout." />
          {ents.length === 0 ? <Empty title="No collections in this cycle" detail="The collection plan will appear when it is available." /> : (
            <div className="ajo-collection-order">
              {[...ents].sort((a, b) => a.slot - b.slot).map((e) => {
                const person = L.member(e.memberId);
                const state = entitlementStatus(e);
                return (
                  <div className="ajo-collection-order-row" key={e.id} data-testid={`row-collection-order-${e.id}`}>
                    <span className="ajo-order-number">{e.slot}</span>
                    <div className="ajo-row-main"><div className="ajo-row-title">{person?.name ?? L.memberName(e.memberId)}</div><div className="ajo-row-detail">{formatDate(e.collectionDate)} · {formatKobo(e.net)} net</div></div>
                    <Status kind={state.kind}>{state.label}</Status>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {canLife && (
        <section className="ajo-card ajo-section">
          <SectionHead title="Close or archive" detail="Records are kept. These do not delete money history." />
          <div className="ajo-actions">
            {group.status === 'draft' && <button className="ajo-btn danger" onClick={() => setDlg('delete_group')} data-testid="button-delete-group"><Trash2 size={16} />Delete draft</button>}
            {(group.status === 'active' || group.status === 'paused') && <button className="ajo-btn danger" onClick={() => setDlg('close_group')} data-testid="button-close-group"><XCircle size={16} />Close group</button>}
            {group.status === 'closed' && <button className="ajo-btn secondary" onClick={() => setDlg('archive_group')} data-testid="button-archive-group"><Archive size={16} />Archive</button>}
            {group.status === 'closed' && <button className="ajo-btn" onClick={() => setDlg('reopen_group')} data-testid="button-reopen-group"><RefreshCw size={16} />Reopen group</button>}
          </div>
        </section>
      )}

      {dlg === 'edit' && <GroupForm group={group} onClose={() => setDlg(null)} />}
      {dlg === 'pause' && <PauseForm group={group} onClose={() => setDlg(null)} />}
      {dlg === 'start' && <StartCycleForm group={group} renewal={cycles.length > 0} onClose={() => setDlg(null)} />}
      {dlg === 'amount' && <ChangeAmountForm group={group} onClose={() => setDlg(null)} />}
      {(dlg === 'close_group' || dlg === 'archive_group' || dlg === 'delete_group' || dlg === 'resume_group' || dlg === 'reopen_group') && <LifecycleForm group={group} action={dlg} onClose={() => setDlg(null)} />}
    </>
  );
}
