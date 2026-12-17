import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { Banknote, Users, Receipt, Wallet } from 'lucide-react';
import type { AjoMember } from '@workspace/api-client-react';
import { useLookups, useWs } from '@/lib/ws';
import { can } from '@/lib/access';
import { big, formatDate, formatKobo, humanize, nairaToKobo } from '@/lib/money';
import { useCommand, type Draft } from '@/components/command';
import { ActionForm, Empty, Field, PageHead, SectionHead, Segmented, Status, obligationStatus } from '@/components/ajo';

type PaymentTab = 'one' | 'many' | 'fee';

function useReceiptGroups(perm: 'approve_receipts') {
  const ws = useWs();
  return ws.groups.filter((g) => (g.status === 'active' || g.status === 'paused') && can(ws.user, perm, g.id));
}

/** A page-level form that runs preview and confirm, and clears only after the server confirms. */
function InlineForm({ title, build, onSaved, submitLabel = 'Check before saving', children }: { title: string; build: () => Draft | string; onSaved: () => void; submitLabel?: string; children: ReactNode }) {
  const run = useCommand();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const d = build();
    if (typeof d === 'string') { setError(d); return; }
    setError(''); setBusy(true);
    const r = await run(d, { title });
    setBusy(false);
    if (r) onSaved();
  };
  return (
    <form className="ajo-form ajo-card" onSubmit={submit} noValidate>
      {children}
      {error && <div className="ajo-notice error" role="alert" data-testid="text-form-error">{error}</div>}
      <div className="ajo-actions"><button type="submit" className="ajo-btn" disabled={busy} data-testid="button-submit-inline">{busy ? 'Checking...' : submitLabel}</button></div>
    </form>
  );
}

function MemberPicker({ groupId, value, onChange, id = 'pick-member' }: { groupId: string; value: string; onChange: (v: string) => void; id?: string }) {
  const ws = useWs();
  const list = ws.members.filter((m) => m.groupId === groupId && m.status !== 'exited').sort((a, b) => a.slot - b.slot || a.name.localeCompare(b.name));
  return <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={!groupId} data-testid="select-member"><option value="">{groupId ? 'Choose member...' : 'Choose a group first'}</option>{list.map((m) => <option key={m.id} value={m.id}>No. {m.slot} · {m.name}{m.status === 'suspended' ? ' (suspended)' : ''}</option>)}</select>;
}

function SingleReceipt() {
  const ws = useWs();
  const L = useLookups();
  const groups = useReceiptGroups('approve_receipts');
  const [groupId, setGroupId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(ws.today);
  const [note, setNote] = useState('');
  const group = L.group(groupId);
  const open = ws.obligations.filter((o) => o.memberId === memberId && (o.status === 'unpaid' || o.status === 'held')).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const kobo = nairaToKobo(amount);
  const nextNeed = open[0] ? big(open[0].amount) - big(open[0].covered) : null;
  return (
    <InlineForm title="Record money received"
      onSaved={() => { setAmount(''); setNote(''); setMemberId(''); }}
      build={() => {
        if (!groupId) return 'Choose the group.';
        if (!memberId) return 'Choose who paid.';
        if (!kobo || kobo === '0') return 'Enter the amount received in naira.';
        if (!date) return 'Enter the date the money arrived.';
        return { action: 'record_receipt', groupId, memberId, amount: kobo, date, reason: note.trim() || undefined };
      }}>
      <div className="ajo-notice"><Banknote size={18} style={{ flexShrink: 0 }} /><span>Record only money you have checked has arrived. Extra money becomes visible credit. Less than a full contribution is kept as credit, and the date stays unpaid until fully covered.</span></div>
      <div className="ajo-form-row">
        <Field id="r-group" label="Group"><select id="r-group" value={groupId} onChange={(e) => { setGroupId(e.target.value); setMemberId(''); }} data-testid="select-receipt-group"><option value="">Choose...</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}{g.status === 'paused' ? ' (paused)' : ''}</option>)}</select></Field>
        <Field id="pick-member" label="Paid by"><MemberPicker groupId={groupId} value={memberId} onChange={setMemberId} /></Field>
      </div>
      <div className="ajo-form-row">
        <Field id="r-amount" label="Amount received (naira)" help={group ? `Contribution is ${formatKobo(group.amount)} per date.` : undefined}><input id="r-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5000" data-testid="input-receipt-amount" /></Field>
        <Field id="r-date" label="Date received"><input id="r-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-receipt-date" /></Field>
      </div>
      {memberId && kobo && nextNeed !== null && big(kobo) < nextNeed && <div className="ajo-notice warn">This is less than the {formatKobo(nextNeed)} needed for {formatDate(open[0].dueDate)}. It will be kept as credit and that date will stay unpaid.</div>}
      {memberId && open.length === 0 && <div className="ajo-notice">No unpaid dates for this member. Money received will be held as credit.</div>}
      <Field id="r-note" label="Reference or note (optional)" help="For example the bank transfer reference."><input id="r-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} data-testid="input-receipt-note" /></Field>
    </InlineForm>
  );
}

function BulkReceipts() {
  const ws = useWs();
  const groups = useReceiptGroups('approve_receipts');
  const [groupId, setGroupId] = useState('');
  const [choice, setChoice] = useState('');
  const [total, setTotal] = useState('');
  const [date, setDate] = useState(ws.today);
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<Record<string, string>>({});
  const members = ws.members.filter((m) => m.groupId === groupId && m.status !== 'exited').sort((a, b) => a.slot - b.slot);
  const entered = Object.entries(rows).filter(([, v]) => v.trim() !== '');
  const parsed = entered.map(([id, v]) => [id, nairaToKobo(v)] as const);
  const sum = parsed.reduce((a, [, k]) => a + big(k ?? '0'), big('0'));
  const group = ws.groups.find((g) => g.id === groupId);
  return (
    <InlineForm title="Record several payments together" onSaved={() => { setRows({}); setTotal(''); setNote(''); }}
      build={() => {
        if (!groupId) return 'Choose the group.';
        if (!choice) return 'Say whether these were separate payments or one combined transfer.';
        if (!entered.length) return 'Enter an amount for at least one member.';
        const bad = parsed.find(([, k]) => !k || k === '0');
        if (bad) return `Check the amount for ${ws.members.find((m) => m.id === bad[0])?.name}.`;
        let amount: string | undefined;
        if (choice === 'combined') {
          const t = nairaToKobo(total);
          if (!t || t === '0') return 'Enter the total of the combined transfer.';
          if (big(t) !== sum) return `The member amounts add up to ${formatKobo(sum)}, but the transfer was ${formatKobo(t)}. They must match exactly.`;
          amount = t;
        }
        return { action: 'bulk_receipts', groupId, choice, date, amount, memberAmounts: parsed.map(([memberId, k]) => ({ memberId, amount: k! })), reason: note.trim() || undefined };
      }}>
      <div className="ajo-notice"><Users size={18} style={{ flexShrink: 0 }} /><span>All entries are saved together or none are. Check each member amount before continuing.</span></div>
      <div className="ajo-form-row">
        <Field id="b-group" label="Group"><select id="b-group" value={groupId} onChange={(e) => { setGroupId(e.target.value); setRows({}); }} data-testid="select-bulk-group"><option value="">Choose...</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
        <Field id="b-choice" label="How did the money arrive?"><select id="b-choice" value={choice} onChange={(e) => setChoice(e.target.value)} data-testid="select-bulk-choice"><option value="">Choose...</option><option value="separate">Separate payments from each member</option><option value="combined">One combined transfer</option></select></Field>
      </div>
      <div className="ajo-form-row">
        <Field id="b-date" label="Date received"><input id="b-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-bulk-date" /></Field>
        {choice === 'combined' && <Field id="b-total" label="Total of the transfer (naira)"><input id="b-total" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} data-testid="input-bulk-total" /></Field>}
      </div>
      {groupId && (members.length === 0 ? <p className="ajo-help">No members in this group.</p> : (
        <div className="ajo-table-wrap"><table className="ajo-table" style={{ minWidth: 0 }}>
          <thead><tr><th>Member</th><th>Amount (naira)</th></tr></thead>
          <tbody>{members.map((m) => (
            <tr key={m.id}><td>No. {m.slot} · {m.name}</td><td><input className="ajo-search" style={{ minHeight: 44 }} inputMode="decimal" aria-label={`Amount from ${m.name}`} placeholder={group ? String(Number(group.amount) / 100) : ''} value={rows[m.id] ?? ''} onChange={(e) => setRows((r) => ({ ...r, [m.id]: e.target.value }))} data-testid={`input-bulk-amount-${m.id}`} /></td></tr>
          ))}</tbody>
        </table></div>
      ))}
      {entered.length > 0 && <div className="ajo-form-card" data-testid="text-bulk-sum"><b>{entered.length} member{entered.length === 1 ? '' : 's'}</b>, adding up to <b>{formatKobo(sum)}</b></div>}
      <Field id="b-note" label="Reference or note (optional)"><input id="b-note" value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-bulk-note" /></Field>
    </InlineForm>
  );
}

function FeeReceipt() {
  const ws = useWs();
  const groups = useReceiptGroups('approve_receipts').filter((g) => g.policy.feeKind !== 'none' && g.policy.feeCollection === 'separate');
  const [groupId, setGroupId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(ws.today);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const dues = ws.fees.filter((f) => f.memberId === memberId && big(f.paid) < big(f.amount)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return (
    <InlineForm title="Record an organiser fee received" onSaved={() => { setAmount(''); setSelected([]); setNote(''); }}
      build={() => {
        if (!groupId || !memberId) return 'Choose the group and member.';
        const k = nairaToKobo(amount); if (!k || k === '0') return 'Enter the fee amount received.';
        if (selected.length !== 1) return 'Tick the one fee this payment is for. Record each fee on its own receipt.';
        return { action: 'record_fee', groupId, memberId, relatedId: selected[0], amount: k, date, reason: note.trim() || undefined };
      }}>
      <div className="ajo-notice"><Receipt size={18} style={{ flexShrink: 0 }} /><span>Organiser fees are recorded on their own receipt, separate from savings contributions.</span></div>
      {groups.length === 0 && <div className="ajo-notice warn">None of your groups collect organiser fees separately.</div>}
      <div className="ajo-form-row">
        <Field id="f-group" label="Group"><select id="f-group" value={groupId} onChange={(e) => { setGroupId(e.target.value); setMemberId(''); setSelected([]); }} data-testid="select-fee-group"><option value="">Choose...</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
        <Field id="pick-fee-member" label="Paid by"><MemberPicker id="pick-fee-member" groupId={groupId} value={memberId} onChange={(v) => { setMemberId(v); setSelected([]); }} /></Field>
      </div>
      {memberId && (
        <div className="ajo-field"><label>Fee this pays for (one per receipt)</label>
          {dues.length === 0 ? <p className="ajo-help">No unpaid organiser fees for this member.</p> : dues.map((d) => (
            <label key={d.id} className="ajo-list-row ajo-permission" style={{ justifyContent: 'flex-start', padding: '8px 0' }}>
              <input type="checkbox" checked={selected.includes(d.id)} onChange={(e) => setSelected(e.target.checked ? [d.id] : [])} data-testid={`checkbox-fee-${d.id}`} />
              <span>{formatDate(d.dueDate)} · {formatKobo(big(d.amount) - big(d.paid))} outstanding {d.dueDate < ws.today && <Status kind="bad">Overdue</Status>}</span>
            </label>))}
        </div>
      )}
      <div className="ajo-form-row">
        <Field id="f-amount" label="Amount received (naira)"><input id="f-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-fee-amount" /></Field>
        <Field id="f-date" label="Date received"><input id="f-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-fee-date" /></Field>
      </div>
      <Field id="f-note" label="Reference or note (optional)"><input id="f-note" value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-fee-note" /></Field>
    </InlineForm>
  );
}

function RecentReceipts() {
  const ws = useWs();
  const L = useLookups();
  const list = ws.events.filter((e) => /receipt|fee|refund|credit/i.test(e.kind)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
  return (
    <section className="ajo-card ajo-section">
      <SectionHead title="Latest money records" actions={<Link href="/history" className="ajo-btn small secondary">Full history</Link>} />
      {list.length === 0 ? <Empty title="No receipts yet" detail="Payments you record will appear here." /> : (
        <div className="ajo-list">{list.map((e) => (
          <div key={e.id} className="ajo-list-row"><div><div className="ajo-row-title">{L.memberName(e.memberId) || L.groupName(e.groupId)} · {formatKobo(e.amount)}</div><div className="ajo-row-detail">{humanize(e.kind)} · {formatDate(e.date)} · {L.groupName(e.groupId)}</div></div>{e.reversed ? <Status kind="warn">Cancelled</Status> : <Status kind="good">Recorded</Status>}</div>
        ))}</div>
      )}
    </section>
  );
}

export function PaymentsPage() {
  const ws = useWs();
  const [tab, setTab] = useState<PaymentTab>('one');
  const allowed = ws.groups.some((g) => can(ws.user, 'approve_receipts', g.id));
  return (
    <>
      <PageHead title="Payments" subtitle="Confirm money only after checking that it reached you. Nothing here moves money." />
      {!allowed ? <div className="ajo-card"><Empty title="You cannot record payments" detail="Receipt approval has not been granted to you for any group. Ask the owner." /></div> : (
        <>
          <Segmented label="Kind of payment" value={tab} onChange={(v) => setTab(v as PaymentTab)} options={[{ value: 'one', label: 'One member' }, { value: 'many', label: 'Several members' }, { value: 'fee', label: 'Organiser fee' }]} />
          {tab === 'one' && <SingleReceipt />}
          {tab === 'many' && <BulkReceipts />}
          {tab === 'fee' && <FeeReceipt />}
        </>
      )}
      <RecentReceipts />
    </>
  );
}

function ApplyCreditForm({ member, onClose }: { member: AjoMember; onClose: () => void }) {
  const ws = useWs();
  const open = ws.obligations.filter((o) => o.memberId === member.id && (o.status === 'unpaid' || o.status === 'held')).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <ActionForm title={`Use ${member.name}'s credit`} onClose={onClose} intro={`Available ${formatKobo(member.credit)}. This is not new money received. Only fully covered dates become paid; any remainder stays as credit.`}
      build={() => (!selected.length ? 'Tick at least one date.' : { action: 'apply_credit', groupId: member.groupId, memberId: member.id, selectedIds: selected })}>
      {open.length === 0 ? <p className="ajo-help">No unpaid dates.</p> : open.map((o) => (
        <label key={o.id} className="ajo-list-row ajo-permission" style={{ justifyContent: 'flex-start', padding: '8px 0' }}>
          <input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => setSelected((s) => e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id))} data-testid={`checkbox-credit-${o.id}`} />
          <span>{formatDate(o.dueDate)} · needs {formatKobo(big(o.amount) - big(o.covered))} <Status kind={obligationStatus(o, ws.today).kind}>{obligationStatus(o, ws.today).label}</Status></span>
        </label>))}
    </ActionForm>
  );
}

export function AdvancesPage() {
  const ws = useWs();
  const L = useLookups();
  const groups = useReceiptGroups('approve_receipts');
  const [groupId, setGroupId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(ws.today);
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [creditFor, setCreditFor] = useState<AjoMember | null>(null);
  const group = L.group(groupId);
  const open = useMemo(() => ws.obligations.filter((o) => o.memberId === memberId && (o.status === 'unpaid' || o.status === 'held')).sort((a, b) => a.dueDate.localeCompare(b.dueDate)), [ws.obligations, memberId]);
  const kobo = nairaToKobo(amount);
  const member = L.member(memberId);
  const selectedMode = group?.policy.allocation === 'selected';
  // Rough count shown for guidance only; the server preview gives the exact allocation.
  const estimate = useMemo(() => {
    if (!kobo || !member) return null;
    let left = big(kobo) + big(member.credit);
    let n = 0;
    const targets = selectedMode ? open.filter((o) => selected.includes(o.id)) : open;
    for (const o of targets) { const need = big(o.amount) - big(o.covered); if (left >= need) { left -= need; n++; } else break; }
    return { n, left };
  }, [kobo, member, open, selected, selectedMode]);
  const withCredit = ws.members.filter((m) => big(m.credit) > big('0') && can(ws.user, 'approve_receipts', m.groupId));
  const allowed = groups.length > 0;

  return (
    <>
      <PageHead title="Advances and credit" subtitle="One actual receipt can cover several whole contribution dates. Leftover money stays as visible credit." />
      {!allowed ? <div className="ajo-card"><Empty title="You cannot record advances" detail="Receipt approval has not been granted to you for any group." /></div> : (
        <InlineForm title="Record an advance payment" onSaved={() => { setAmount(''); setSelected([]); setNote(''); }}
          build={() => {
            if (!groupId || !memberId) return 'Choose the group and member.';
            if (!kobo || kobo === '0') return 'Enter the amount received.';
            if (selectedMode && !selected.length) return 'This group covers chosen dates. Tick the dates this advance is for.';
            return { action: 'record_receipt', groupId, memberId, amount: kobo, date, choice: 'advance', selectedIds: selectedMode ? selected : undefined, reason: note.trim() || undefined };
          }}>
          <div className="ajo-form-row">
            <Field id="a-group" label="Group" help={group ? (selectedMode ? 'This group: you choose which unpaid dates are covered.' : 'This group: oldest unpaid dates are covered first.') : undefined}><select id="a-group" value={groupId} onChange={(e) => { setGroupId(e.target.value); setMemberId(''); setSelected([]); }} data-testid="select-advance-group"><option value="">Choose...</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
            <Field id="pick-adv-member" label="Paid by"><MemberPicker id="pick-adv-member" groupId={groupId} value={memberId} onChange={(v) => { setMemberId(v); setSelected([]); }} /></Field>
          </div>
          <div className="ajo-form-row">
            <Field id="a-amount" label="Amount received (naira)"><input id="a-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-advance-amount" /></Field>
            <Field id="a-date" label="Date received"><input id="a-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-advance-date" /></Field>
          </div>
          {memberId && (
            <div className="ajo-field"><label>{selectedMode ? 'Dates to cover' : 'Unpaid dates, oldest first'}</label>
              {open.length === 0 ? <p className="ajo-help">No unpaid dates. The whole amount will be held as credit.</p> : (
                <div className="ajo-list" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '0 12px', maxHeight: 280, overflowY: 'auto' }}>
                  {open.map((o) => (
                    <label key={o.id} className="ajo-list-row ajo-permission" style={{ justifyContent: 'flex-start', padding: '9px 0' }}>
                      {selectedMode && <input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => setSelected((s) => e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id))} data-testid={`checkbox-advance-${o.id}`} />}
                      <span>{formatDate(o.dueDate)} · needs {formatKobo(big(o.amount) - big(o.covered))}</span>
                    </label>))}
                </div>
              )}
            </div>
          )}
          {estimate && <div className="ajo-form-card" data-testid="text-advance-estimate">Guide: about <b>{estimate.n}</b> whole date{estimate.n === 1 ? '' : 's'} covered, <b>{formatKobo(estimate.left)}</b> left as credit (including existing credit). The next screen gives the exact result.</div>}
          <Field id="a-note" label="Reference or note (optional)"><input id="a-note" value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-advance-note" /></Field>
        </InlineForm>
      )}

      <section className="ajo-card ajo-section">
        <SectionHead title="Members holding credit" detail="Use credit only with confirmation. It is never counted as new money." />
        {withCredit.length === 0 ? <Empty title="No unused credit" detail="Extra money from receipts will appear here." /> : (
          <div className="ajo-list">{withCredit.map((m) => (
            <div key={m.id} className="ajo-list-row"><div><Link href={`/members/${m.id}`} className="ajo-row-title">{m.name}</Link><div className="ajo-row-detail">{L.groupName(m.groupId)} · No. {m.slot}</div></div>
              <div className="ajo-actions" style={{ flexWrap: 'nowrap', alignItems: 'center' }}><b>{formatKobo(m.credit)}</b><button className="ajo-btn small soft" onClick={() => setCreditFor(m)} data-testid={`button-use-credit-${m.id}`}><Wallet size={15} />Use credit</button></div></div>
          ))}</div>
        )}
      </section>
      {creditFor && <ApplyCreditForm member={creditFor} onClose={() => setCreditFor(null)} />}
    </>
  );
}
