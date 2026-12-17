import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { HandCoins, RotateCcw, Undo2 } from 'lucide-react';
import type { AjoEntitlement, AjoEvent } from '@workspace/api-client-react';
import { useLookups, useWs } from '@/lib/ws';
import { can } from '@/lib/access';
import { big, formatDate, formatKobo, humanize, koboToNairaInput, nairaToKobo } from '@/lib/money';
import { ActionForm, Empty, Field, PageHead, ReasonField, SectionHead, Status, entitlementStatus, requireReason } from '@/components/ajo';

function PayoutForm({ ent, onClose }: { ent: AjoEntitlement; onClose: () => void }) {
  const ws = useWs();
  const L = useLookups();
  const group = L.group(ent.groupId)!;
  const member = L.member(ent.memberId);
  const remaining = big(ent.gross) - big(ent.paid) - big(ent.feeDeducted);
  const full = !group.policy.instalments;
  const [amount, setAmount] = useState(koboToNairaInput(remaining.toString()));
  const [date, setDate] = useState(ws.today);
  const [note, setNote] = useState('');
  const overdue = ws.obligations.filter((o) => o.memberId === ent.memberId && (o.status === 'unpaid' || o.status === 'held') && o.dueDate < ws.today);
  const owed = overdue.reduce((a, o) => a + big(o.amount) - big(o.covered), big('0'));
  const shortfallAllowed = can(ws.user, 'shortfall_payouts', ent.groupId);
  return (
    <ActionForm title={`Pay ${member?.name ?? 'member'}`} onClose={onClose}
      intro={`Record money you have actually handed over or sent. Gross ${formatKobo(ent.gross)}, organiser fee ${formatKobo(ent.fee)}, net ${formatKobo(ent.net)}. Already paid ${formatKobo(ent.paid)}.`}
      build={() => {
        const k = nairaToKobo(amount); if (!k || k === '0') return 'Enter the gross portion for this payment.';
        if (big(k) > remaining) return `That is more than the ${formatKobo(remaining)} gross still to pay.`;
        if (full && big(k) !== remaining) return 'This group pays out in full only. Pay the whole remaining amount.';
        return { action: 'record_payout', groupId: ent.groupId, memberId: ent.memberId, cycleId: ent.cycleId, relatedId: ent.id, amount: k, date, reason: note.trim() || undefined };
      }}>
      {group.status === 'paused' && <div className="ajo-notice error">This group is paused. New payouts are blocked until the owner resumes it.</div>}
      {member?.status === 'suspended' && <div className="ajo-notice error">This membership is suspended. Payouts are blocked until the owner reactivates it.</div>}
      {owed > big('0') && <div className="ajo-notice warn">Contribution shortfall: {formatKobo(owed)} overdue across {overdue.length} date{overdue.length === 1 ? '' : 's'}. {shortfallAllowed ? 'You will be asked to acknowledge this. It stays owed after the payout.' : 'Only the owner or a specifically authorised administrator can pay out with a shortfall.'}{member?.requiresClearance ? ' The owner set this member to clear overdue contributions before collecting.' : ''}</div>}
      <div className="ajo-form-row">
        <Field id="po-amount" label={full ? 'Gross amount (full payout)' : 'Gross portion for this payment (naira)'} help="The fee for this portion and the cash to hand over are shown on the next screen."><input id="po-amount" inputMode="decimal" value={amount} disabled={full} onChange={(e) => setAmount(e.target.value)} data-testid="input-payout-amount" /></Field>
        <Field id="po-date" label="Date paid"><input id="po-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-payout-date" /></Field>
      </div>
      <Field id="po-note" label="Reference or note (optional)"><input id="po-note" value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-payout-note" /></Field>
    </ActionForm>
  );
}

function PayoutFix({ kind, event, onClose }: { kind: 'reverse' | 'return'; event: AjoEvent; onClose: () => void }) {
  const ws = useWs();
  const [reason, setReason] = useState('');
  const returnedAlready = kind === 'return'
    ? ws.events.filter((e) => e.reversalOf === event.id && e.kind === 'payout_return').reduce((sum, e) => sum + big(e.amount), big('0'))
    : big('0');
  const returnRemaining = big(event.amount) - returnedAlready;
  const [amount, setAmount] = useState(koboToNairaInput(returnRemaining.toString()));
  const [date, setDate] = useState(ws.today);
  const base = { groupId: event.groupId, memberId: event.memberId, cycleId: event.cycleId, relatedId: event.id };
  if (kind === 'reverse') return (
    <ActionForm title="Reverse a payout recorded in error" danger onClose={onClose}
      intro="Use this when the payout was never made or was entered wrongly. This does not mean money came back. The collection number stays locked or unlocks according to the group rule."
      build={() => requireReason(reason) ?? { action: 'reverse_payout', ...base, reason: reason.trim() }}>
      <div className="ajo-form-card">{formatKobo(event.amount)} paid {formatDate(event.date)}</div>
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
  return (
    <ActionForm title="Record money returned by the recipient" onClose={onClose}
      intro="Use this when the payout really happened and the member has actually given money back."
      build={() => {
        const k = nairaToKobo(amount); if (!k || k === '0') return 'Enter the amount returned.';
        if (big(k) > returnRemaining) return `That is more than the ${formatKobo(returnRemaining)} still outstanding on this payment.`;
        return requireReason(reason) ?? { action: 'return_payout', ...base, amount: k, date, reason: reason.trim() };
      }}>
      <div className="ajo-form-row">
        <Field id="ret-amount" label="Amount returned (naira)" help={`${formatKobo(returnRemaining)} cash remains eligible for an actual return.`}><input id="ret-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-return-amount" /></Field>
        <Field id="ret-date" label="Date returned"><input id="ret-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-return-date" /></Field>
      </div>
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
}

export default function PayoutsPage() {
  const ws = useWs();
  const L = useLookups();
  const [groupId, setGroupId] = useState('');
  const [show, setShow] = useState('open');
  const [pay, setPay] = useState<AjoEntitlement | null>(null);
  const [fix, setFix] = useState<{ kind: 'reverse' | 'return'; event: AjoEvent } | null>(null);
  const ents = useMemo(() => ws.entitlements
    .filter((e) => !groupId || e.groupId === groupId)
    .filter((e) => show === 'all' || (show === 'open' ? e.status === 'pending' || e.status === 'partly_paid' : e.status === 'paid' || e.status === 'exited_settled'))
    .sort((a, b) => a.collectionDate.localeCompare(b.collectionDate) || a.slot - b.slot), [ws.entitlements, groupId, show]);
  const payments = useMemo(() => ws.events.filter((e) => /payout/i.test(e.kind) && (!groupId || e.groupId === groupId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [ws.events, groupId]);

  return (
    <>
      <PageHead title="Payouts" subtitle="Money paid out is tracked separately from contributions. Each person on a shared number is paid on their own." />
      <div className="ajo-toolbar">
        <select className="ajo-search" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group" data-testid="select-payout-group"><option value="">All groups</option>{ws.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <select className="ajo-search" style={{ flex: '0 0 200px' }} value={show} onChange={(e) => setShow(e.target.value)} aria-label="Show" data-testid="select-payout-filter"><option value="open">Still to pay</option><option value="done">Paid or settled</option><option value="all">All</option></select>
      </div>
      {ents.length === 0 ? <div className="ajo-card"><Empty title={show === 'open' ? 'Nobody waiting to be paid' : 'No payouts here'} detail="Expected payouts appear once the owner starts a cycle." /></div> : (
        <div className="ajo-table-wrap"><table className="ajo-table">
          <thead><tr><th>Recipient</th><th>Date</th><th>Gross</th><th>Fee</th><th>Net</th><th>Paid so far</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
          <tbody>{ents.map((e) => { const s = entitlementStatus(e); const late = e.collectionDate < ws.today && (e.status === 'pending' || e.status === 'partly_paid'); return (
            <tr key={e.id} data-testid={`row-entitlement-${e.id}`}>
              <td><Link href={`/members/${e.memberId}`} className="ajo-row-title">{L.memberName(e.memberId)}</Link><div className="ajo-row-detail">{L.groupName(e.groupId)} · No. {e.slot}{e.locked ? ' · locked' : ''}</div></td>
              <td>{formatDate(e.collectionDate)}</td>
              <td className="money">{formatKobo(e.gross)}</td><td className="money">{formatKobo(e.fee)}</td><td className="money">{formatKobo(e.net)}</td><td className="money">{formatKobo(e.paid)}</td>
              <td><Status kind={late ? 'bad' : s.kind}>{late ? (e.status === 'partly_paid' ? 'Part paid, late' : 'Late') : s.label}</Status></td>
              <td>{(e.status === 'pending' || e.status === 'partly_paid') && can(ws.user, 'confirm_payouts', e.groupId) && <button className="ajo-btn small" onClick={() => setPay(e)} data-testid={`button-pay-${e.id}`}><HandCoins size={15} />{e.status === 'partly_paid' ? 'Pay next part' : 'Record payout'}</button>}</td>
            </tr>); })}</tbody>
        </table></div>
      )}
      <section className="ajo-card ajo-section">
        <SectionHead title="Payout payments recorded" detail="Reversing a record is not the same as money returned. Choose the one that matches what happened." />
        {payments.length === 0 ? <Empty title="No payout payments yet" /> : (
          <div className="ajo-list">{payments.map((e) => (
            <div key={e.id} className="ajo-list-row" data-testid={`row-payout-${e.id}`}>
              <div><div className="ajo-row-title">{L.memberName(e.memberId)} · {formatKobo(e.amount)} cash{e.fee !== '0' ? `, fee ${formatKobo(e.fee)}` : ''}</div><div className="ajo-row-detail">{humanize(e.kind)} · {formatDate(e.date)} · {L.groupName(e.groupId)} · {e.actor}{e.reason ? ` · ${e.reason}` : ''}</div></div>
              <div className="ajo-actions" style={{ flexWrap: 'nowrap' }}>
                {e.reversed ? <Status kind="warn">Reversed</Status> : <Status kind="good">Paid</Status>}
                {!e.reversed && e.kind === 'payout' && can(ws.user, 'reverse_payouts', e.groupId) && <>
                  <button className="ajo-btn small secondary" onClick={() => setFix({ kind: 'return', event: e })} data-testid={`button-return-${e.id}`}><Undo2 size={15} />Money returned</button>
                  <button className="ajo-btn small danger" onClick={() => setFix({ kind: 'reverse', event: e })} data-testid={`button-reverse-${e.id}`}><RotateCcw size={15} />Reverse error</button>
                </>}
              </div>
            </div>))}</div>
        )}
      </section>
      {pay && <PayoutForm ent={pay} onClose={() => setPay(null)} />}
      {fix && <PayoutFix kind={fix.kind} event={fix.event} onClose={() => setFix(null)} />}
    </>
  );
}
