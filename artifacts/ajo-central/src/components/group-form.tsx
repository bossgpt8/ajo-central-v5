import { useState } from 'react';
import type { AjoGroup, AjoPolicy, AjoScheduleKind } from '@workspace/api-client-react';
import { ActionForm, Field } from '@/components/ajo';
import { basisPointsToPercent, koboToNairaInput, nairaToKobo, parseDateList, percentToBasisPoints } from '@/lib/money';
import { useWs } from '@/lib/ws';
import { isOwner } from '@/lib/access';

type PolicyDraft = { [K in keyof AjoPolicy]: string };

const DEFAULT_POLICY: PolicyDraft = {
  equality: 'after_fees',
  feeKind: 'none',
  feeValue: '',
  feeCollection: 'separate',
  feeRecurrence: 'cycle',
  rounding: 'nearest_half_up',
  feeInstalments: 'first',
  feeDueRule: 'joining',
  feeDueDate: '',
  blockOverdueFees: 'true',
  allocation: 'oldest',
  instalments: 'false',
  lockAt: 'first',
  reversalUnlock: 'owner',
};

const POLICY_FIELDS: { key: keyof AjoPolicy; label: string; help: string; options: [string, string][]; feeOnly?: boolean; percentOnly?: boolean }[] = [
  { key: 'equality', label: 'Equal payouts are measured', help: 'Everyone must receive equally. Choose whether to compare before or after organiser fees.', options: [['before_fees', 'Before organiser fees (gross)'], ['after_fees', 'After all organiser fees (net)']] },
  { key: 'feeKind', label: 'Organiser fee', help: 'Fixed naira amount or a percentage of each member\u2019s scheduled payout.', options: [['none', 'No organiser fee'], ['fixed', 'Fixed amount'], ['percentage', 'Percentage of payout']] },
  { key: 'feeCollection', label: 'How the fee is collected', help: 'Collected separately, or taken from the payout.', options: [['separate', 'Collected separately'], ['deduct', 'Taken from the payout']], feeOnly: true },
  { key: 'feeRecurrence', label: 'How often the fee is charged', help: 'Counted by cycle or by contribution period, never by number of receipts.', options: [['cycle', 'Once per member per cycle'], ['period', 'Every contribution period']], feeOnly: true },
  { key: 'rounding', label: 'Rounding for percentage fees', help: 'Example: a calculated fee of \u20a615.015 becomes \u20a615.02, \u20a615.01 or \u20a615.02.', options: [['nearest_half_up', 'Nearest kobo, halves up'], ['floor', 'Always down'], ['ceil', 'Always up']], percentOnly: true },
  { key: 'feeInstalments', label: 'Fee across payout instalments', help: 'Taken from the first instalment, or spread in proportion.', options: [['first', 'From the first instalment'], ['proportional', 'Spread proportionally']], feeOnly: true },
  { key: 'feeDueRule', label: 'When a separate fee is due', help: 'Due-date rule for separately collected fees.', options: [['joining', 'On joining'], ['contribution', 'With each contribution date'], ['collection', 'On the collection date'], ['custom', 'On a set date']], feeOnly: true },
  { key: 'blockOverdueFees', label: 'Overdue organiser fees', help: 'Whether an overdue fee stops the member collecting.', options: [['true', 'Block payout until fees are cleared'], ['false', 'Allow payout; the fee stays owed']], feeOnly: true },
  { key: 'allocation', label: 'Advance payments cover', help: 'Which unpaid dates an advance payment settles first.', options: [['oldest', 'Oldest unpaid dates first'], ['selected', 'Dates chosen by the person recording']] },
  { key: 'instalments', label: 'Payouts', help: 'Pay the whole amount at once, or allow instalments.', options: [['false', 'Full payout only'], ['true', 'Instalments allowed']] },
  { key: 'lockAt', label: 'Collection number locks', help: 'After this point the member\u2019s number cannot be moved.', options: [['first', 'After the first payout payment'], ['full', 'Only after full payment']] },
  { key: 'reversalUnlock', label: 'After a payout is reversed', help: 'Whether the number unlocks by itself.', options: [['owner', 'Stay locked until the owner approves'], ['zero', 'Unlock when no recorded payout remains']] },
];

function toDraft(p?: AjoPolicy): PolicyDraft {
  if (!p) return { ...DEFAULT_POLICY };
  return {
    ...DEFAULT_POLICY, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])),
    feeValue: p.feeKind === 'fixed' ? koboToNairaInput(p.feeValue) : p.feeKind === 'percentage' ? basisPointsToPercent(p.feeValue) : '',
  } as PolicyDraft;
}

export function GroupForm({ group, onClose }: { group?: AjoGroup; onClose: () => void }) {
  const ws = useWs();
  const owner = isOwner(ws.user);
  const editing = !!group;
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [amount, setAmount] = useState(group ? koboToNairaInput(group.amount) : '');
  const [kind, setKind] = useState<AjoScheduleKind | ''>(group?.schedule.kind ?? 'monthly');
  const [startDate, setStartDate] = useState(group?.schedule.startDate ?? ws.today);
  const [interval, setInterval] = useState(String(group?.schedule.interval ?? 1));
  const [count, setCount] = useState(String(group?.schedule.count ?? ''));
  const [dates, setDates] = useState(group?.schedule.dates.join('\n') ?? '');
  const [separate, setSeparate] = useState(group ? (group.collectionDates.length > 0 ? 'separate' : 'same') : 'same');
  const [collectionDates, setCollectionDates] = useState(group?.collectionDates.join('\n') ?? '');
  const [policy, setPolicy] = useState<PolicyDraft>(toDraft(group?.policy));
  const policyLocked = !owner;
  const set = (k: keyof AjoPolicy, v: string) => setPolicy((p) => ({ ...p, [k]: v }));
  const hasFee = policy.feeKind === 'fixed' || policy.feeKind === 'percentage';

  const build = () => {
    if (!name.trim()) return 'Please give the group a name.';
    const kobo = nairaToKobo(amount);
    if (!kobo || kobo === '0') return 'Enter the contribution amount in naira, for example 5000.';
    if (!kind) return 'Choose how often members contribute.';
    const n = Number(count); const iv = Number(interval);
    let customDates: string[] = [];
    if (kind === 'custom') {
      const r = parseDateList(dates); if (r.error) return r.error;
      if (r.dates.length === 0) return 'List the contribution dates, one per line.';
      customDates = r.dates;
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return 'Choose the first contribution date.';
      if (!Number.isInteger(n) || n < 1 || n > 366) return 'Enter the number of payment dates in the cycle (1 to 366).';
      if (!Number.isInteger(iv) || iv < 1 || iv > 366) return 'Enter the gap between dates (1 to 366).';
    }
    if (!separate) return 'Choose whether collections use the same dates as contributions.';
    let coll: string[] = [];
    if (separate === 'separate') { const r = parseDateList(collectionDates); if (r.error) return r.error; if (!r.dates.length) return 'List the collection dates, one per line.'; coll = r.dates; }
    const p = policy;
    const required: (keyof AjoPolicy)[] = ['equality', 'feeKind', 'allocation', 'instalments', 'lockAt', 'reversalUnlock'];
    if (hasFee) required.push('feeCollection', 'feeRecurrence', 'feeInstalments', 'feeDueRule', 'blockOverdueFees');
    if (p.feeKind === 'percentage') required.push('rounding');
    for (const k of required) if (!p[k]) return `Choose "${POLICY_FIELDS.find((f) => f.key === k)?.label ?? k}" under More options.`;
    let feeValue = '0';
    if (p.feeKind === 'fixed') { const v = nairaToKobo(p.feeValue); if (!v || v === '0') return 'Enter the fixed organiser fee in naira.'; feeValue = v; }
    if (p.feeKind === 'percentage') { const v = percentToBasisPoints(p.feeValue); if (!v || v === '0') return 'Enter the fee percentage, for example 2.5.'; feeValue = v; }
    if (hasFee && p.feeDueRule === 'custom' && !/^\d{4}-\d{2}-\d{2}$/.test(p.feeDueDate)) return 'Choose the date the separate fee is due.';
    const fullPolicy: AjoPolicy = {
      equality: p.equality as AjoPolicy['equality'],
      feeKind: p.feeKind as AjoPolicy['feeKind'],
      feeValue,
      // When there is no fee, these settings have no effect; they are sent only because the record needs them.
      feeCollection: (hasFee ? p.feeCollection : 'separate') as AjoPolicy['feeCollection'],
      feeRecurrence: (hasFee ? p.feeRecurrence : 'cycle') as AjoPolicy['feeRecurrence'],
      rounding: (p.feeKind === 'percentage' ? p.rounding : 'nearest_half_up') as AjoPolicy['rounding'],
      feeInstalments: (hasFee ? p.feeInstalments : 'first') as AjoPolicy['feeInstalments'],
      feeDueRule: (hasFee ? p.feeDueRule : 'joining') as AjoPolicy['feeDueRule'],
      feeDueDate: hasFee && p.feeDueRule === 'custom' ? p.feeDueDate : '',
      blockOverdueFees: hasFee ? p.blockOverdueFees === 'true' : false,
      allocation: p.allocation as AjoPolicy['allocation'],
      instalments: p.instalments === 'true',
      lockAt: p.lockAt as AjoPolicy['lockAt'],
      reversalUnlock: p.reversalUnlock as AjoPolicy['reversalUnlock'],
    };
    const input = {
      name: name.trim(), description: description.trim(), amount: editing ? group!.amount : kobo,
      schedule: { kind, startDate: kind === 'custom' ? customDates[0] : startDate, interval: kind === 'custom' ? 1 : iv, count: kind === 'custom' ? customDates.length : n, dates: customDates },
      collectionDates: coll,
      policy: policyLocked && group ? group.policy : fullPolicy,
    };
    return editing ? { action: 'update_group' as const, groupId: group!.id, group: input } : { action: 'create_group' as const, group: input };
  };

  const scheduleLocked = editing && !owner;
  return (
    <ActionForm title={editing ? `Edit ${group!.name}` : 'Create a group'} submitLabel={editing ? 'Review changes' : 'Review group setup'} onClose={onClose} build={build} wide
      intro={editing ? 'Changes apply going forward only. Past receipts and payouts are never rewritten. To change the contribution amount, use Change amount on the group page.' : 'Add the group basics below. This saves a draft only; it does not collect or pay out money.'}>
      <div className="ajo-form-row">
        <Field id="g-name" label="Group name"><input id="g-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} data-testid="input-group-name" /></Field>
        <Field id="g-amount" label="Amount each person pays (naira)" help={editing ? 'Use Change amount to change this.' : 'Enter the amount each person contributes on each date.'}><input id="g-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={editing} placeholder="5000" data-testid="input-group-amount" /></Field>
      </div>

      <section className="ajo-policy-details">
        <h3>Contribution schedule</h3>
        {!editing && <p className="ajo-help">Choose when members pay and how many payment dates the cycle will have. This stays a draft until you add members and review the full plan.</p>}
        {scheduleLocked && <p className="ajo-help">Only the owner can change dates.</p>}
        <div className="ajo-form-row">
          <Field id="g-kind" label="How often do members pay?"><select id="g-kind" value={kind} disabled={scheduleLocked} onChange={(e) => setKind(e.target.value as AjoScheduleKind)} data-testid="select-schedule-kind"><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option><option value="interval">Every set number of days</option><option value="custom">On dates I list</option></select></Field>
          {kind !== 'custom' && <Field id="g-start" label="First payment date" help="Monthly dates near the end of a month use that month's last day when needed."><input id="g-start" type="date" value={startDate} disabled={scheduleLocked} onChange={(e) => setStartDate(e.target.value)} data-testid="input-schedule-start" /></Field>}
        </div>
        {kind === 'interval' && (
          <Field id="g-interval" label="Days between payments"><input id="g-interval" type="number" min={1} max={366} value={interval} disabled={scheduleLocked} onChange={(e) => setInterval(e.target.value)} data-testid="input-schedule-interval" /></Field>
        )}
        {kind && kind !== 'custom' && (
          <div className="ajo-form-row">
            <Field id="g-count" label="How many payment dates in one cycle?" help="Usually one date for each person who will collect. You can change this before starting."><input id="g-count" type="number" min={1} max={366} value={count} disabled={scheduleLocked} onChange={(e) => setCount(e.target.value)} data-testid="input-schedule-count" /></Field>
          </div>
        )}
        {kind === 'custom' && <Field id="g-dates" label="Payment dates, one per line" help="Enter dates as YYYY-MM-DD. Each date must be unique."><textarea id="g-dates" value={dates} disabled={scheduleLocked} onChange={(e) => setDates(e.target.value)} data-testid="input-schedule-dates" /></Field>}
      </section>

      <details className="ajo-policy-details" open={editing}>
        <summary>More options (optional)</summary>
        <Field id="g-desc" label="Notes (optional)"><textarea id="g-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} data-testid="input-group-description" /></Field>
        <div className="ajo-form-row">
          {kind !== 'custom' && kind !== 'daily' && kind !== 'interval' && <Field id="g-interval" label={kind === 'weekly' ? 'Weeks between payments' : 'Months between payments'}><input id="g-interval" type="number" min={1} max={366} value={interval} disabled={scheduleLocked} onChange={(e) => setInterval(e.target.value)} data-testid="input-schedule-interval" /></Field>}
          <Field id="g-sep" label="Collection dates"><select id="g-sep" value={separate} disabled={scheduleLocked} onChange={(e) => setSeparate(e.target.value as string)} data-testid="select-collection-mode"><option value="same">Use the payment dates</option><option value="separate">Choose different dates</option></select></Field>
        </div>
        {separate === 'separate' && <Field id="g-coll" label="Collection dates, one per line"><textarea id="g-coll" value={collectionDates} disabled={scheduleLocked} onChange={(e) => setCollectionDates(e.target.value)} data-testid="input-collection-dates" /></Field>}
        <div className="ajo-form-card" style={{ marginTop: 16 }}>
          <b>Starting money rules</b>
          <p className="ajo-help" style={{ margin: '6px 0 0' }}>No organiser fee; payouts are equal. You can review or change the rules below before starting the cycle.</p>
        </div>
        {policyLocked ? <div className="ajo-notice warn">Only the owner can change these rules.</div> : <p className="ajo-help">Changes during a cycle need owner review.</p>}
        <div className="ajo-form-row">
          {POLICY_FIELDS.filter((f) => (!f.feeOnly || hasFee) && (!f.percentOnly || policy.feeKind === 'percentage')).map((f) => (
            <Field key={f.key} id={`p-${f.key}`} label={f.label} help={f.help}>
              <select id={`p-${f.key}`} value={policy[f.key]} disabled={policyLocked} onChange={(e) => set(f.key, e.target.value)} data-testid={`select-policy-${f.key}`}>
                <option value="">Choose...</option>
                {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
          ))}
          {hasFee && <Field id="p-feeValue" label={policy.feeKind === 'fixed' ? 'Fee amount (naira)' : 'Fee percentage (%)'}><input id="p-feeValue" inputMode="decimal" value={policy.feeValue} disabled={policyLocked} onChange={(e) => set('feeValue', e.target.value)} placeholder={policy.feeKind === 'fixed' ? '500' : '2.5'} data-testid="input-policy-feeValue" /></Field>}
          {hasFee && policy.feeDueRule === 'custom' && <Field id="p-feeDueDate" label="Fee due date"><input id="p-feeDueDate" type="date" value={policy.feeDueDate} disabled={policyLocked} onChange={(e) => set('feeDueDate', e.target.value)} data-testid="input-policy-feeDueDate" /></Field>}
        </div>
      </details>
    </ActionForm>
  );
}
