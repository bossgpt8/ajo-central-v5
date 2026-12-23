import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams, useSearch } from 'wouter';
import { ArrowRightLeft, Ban, CircleCheck, DoorOpen, HandCoins, Pencil, Plus, Receipt, Scale, UserPlus, Users, Wallet, X } from 'lucide-react';
import type { AjoMember } from '@workspace/api-client-react';
import { useLookups, useWs } from '@/lib/ws';
import { can, isOwner } from '@/lib/access';
import { big, formatDate, formatKobo, humanize, nairaToKobo } from '@/lib/money';
import { useCommand } from '@/components/command';
import { MarkPaidAction } from '@/components/contribution-collection';
import { ActionForm, Empty, Field, Modal, PageHead, ReasonField, SectionHead, Status, entitlementStatus, obligationStatus, requireReason } from '@/components/ajo';

export function memberTone(status: string) {
  return status === 'active' ? { kind: 'good' as const, label: 'Active' } : status === 'suspended' ? { kind: 'warn' as const, label: 'Suspended' } : { kind: 'neutral' as const, label: 'Exited' };
}

function MemberForm({ member, defaultGroup, onClose }: { member?: AjoMember; defaultGroup?: string; onClose: () => void }) {
  const ws = useWs();
  const groups = ws.groups.filter((g) => (g.status !== 'closed' && g.status !== 'archived') && can(ws.user, 'manage_members', g.id));
  const [groupId, setGroupId] = useState(member?.groupId ?? defaultGroup ?? '');
  const [name, setName] = useState(member?.name ?? '');
  const [phone, setPhone] = useState(member?.phone ?? '');
  const [notes, setNotes] = useState(member?.notes ?? '');
  const [slot, setSlot] = useState(member ? String(member.slot) : '');
  const [personId, setPersonId] = useState(member?.personId ?? '');
  const people = useMemo(() => {
    const map = new Map<string, string>();
    ws.members.forEach((m) => { if (!map.has(m.personId)) map.set(m.personId, `${m.name}${m.phone ? ' · ' + m.phone : ''}`); });
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [ws.members]);
  const active = groupId ? ws.cycles.find((c) => c.groupId === groupId && c.status === 'active') : undefined;
  return (
    <ActionForm title={member ? `Edit ${member.name}` : 'Add a member'} onClose={onClose}
      intro={member ? 'Changes to name, phone and notes do not change any money records. To move a collection number use Collection numbers.' : active ? 'This group has a running cycle. After adding, the owner decides on the member page whether and how they join the current cycle, or they wait for the next cycle.' : 'The member will be included when the owner starts the next cycle.'}
      build={() => {
        if (!groupId) return 'Choose the group.';
        if (!name.trim()) return 'Enter the member\u2019s name.';
        const n = Number(slot);
        if (!Number.isInteger(n) || n < 1 || n > 366) return 'Enter a collection number from 1 to 366. More than one member may share a number.';
        const input = { name: name.trim(), phone: phone.trim(), notes: notes.trim(), slot: n, ...(personId ? { personId } : {}) };
        return member ? { action: 'update_member', groupId: member.groupId, memberId: member.id, member: { ...input, slot: member.slot, personId: member.personId } } : { action: 'add_member', groupId, member: input };
      }}>
      <Field id="m-group" label="Group"><select id="m-group" value={groupId} disabled={!!member} onChange={(e) => setGroupId(e.target.value)} data-testid="select-member-group"><option value="">Choose...</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
      {!member && (
        <Field id="m-person" label="Same person as an existing member?" help="Each group membership keeps its own separate history, debts and credit.">
          <select id="m-person" value={personId} onChange={(e) => { setPersonId(e.target.value); const p = ws.members.find((m) => m.personId === e.target.value); if (p) { setName(p.name); setPhone(p.phone); } }} data-testid="select-member-person"><option value="">No, a new person</option>{people.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </Field>
      )}
      <div className="ajo-form-row">
        <Field id="m-name" label="Full name"><input id="m-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} data-testid="input-member-name" /></Field>
        <Field id="m-phone" label="Phone number"><input id="m-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} placeholder="0803 000 0000" data-testid="input-member-phone" /></Field>
      </div>
      <Field id="m-slot" label="Collection number" help={member ? 'Change the number from the Collection numbers page.' : 'Two or more people may share a number and split that pot equally.'}><input id="m-slot" type="number" min={1} max={366} value={slot} disabled={!!member} onChange={(e) => setSlot(e.target.value)} data-testid="input-member-slot" /></Field>
      <Field id="m-notes" label="Notes" help="Keep only what you need to run the group."><textarea id="m-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} data-testid="input-member-notes" /></Field>
    </ActionForm>
  );
}

type BulkMemberRow = { id: number; name: string; phone: string; slot: string };
const MAX_BULK_MEMBERS = 200;

function splitPastedCells(line: string): string[] {
  if (line.includes('\t')) return line.split('\t').map((cell) => cell.trim());
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function parsePastedMembers(text: string): { name: string; phone: string; slot: string }[] {
  const matrix = text.split(/\r?\n/).filter((line) => line.trim()).map(splitPastedCells);
  const firstRow = matrix[0]?.map((cell) => cell.toLowerCase()) ?? [];
  if (firstRow.some((cell) => /^(full )?name$/.test(cell)) && firstRow.some((cell) => /phone|number|collection/.test(cell))) matrix.shift();
  return matrix.map((cells) => ({ name: cells[0] ?? '', phone: cells[1] ?? '', slot: cells[2] ?? '' }));
}

function validateBulkRows(rows: BulkMemberRow[]): Record<number, string> {
  const errors: Record<number, string> = {};
  for (const [index, row] of rows.entries()) {
    const problems: string[] = [];
    const name = row.name.trim();
    const phone = row.phone.trim();
    const slot = Number(row.slot);
    if (!name) problems.push('Enter this person’s name.');
    else if (name.length > 120) problems.push('Name must be 120 characters or fewer.');
    if (phone.length > 40) problems.push('Phone number must be 40 characters or fewer.');
    if (!row.slot.trim() || !Number.isInteger(slot) || slot < 1 || slot > 366) problems.push('Choose a collection number from 1 to 366.');
    if (problems.length) errors[row.id] = `Person ${index + 1}: ${problems.join(' ')}`;
  }
  return errors;
}

function BulkMemberForm({ defaultGroup, onClose }: { defaultGroup?: string; onClose: () => void }) {
  const ws = useWs();
  const run = useCommand();
  const groups = ws.groups.filter((g) => g.status !== 'closed' && g.status !== 'archived' && can(ws.user, 'manage_members', g.id));
  const nextRowId = useRef(2);
  const [groupId, setGroupId] = useState(() => groups.some((group) => group.id === defaultGroup) ? defaultGroup ?? '' : '');
  const [rows, setRows] = useState<BulkMemberRow[]>([{ id: 1, name: '', phone: '', slot: '' }]);
  const [paste, setPaste] = useState('');
  const [pasteError, setPasteError] = useState('');
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [groupError, setGroupError] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  const blankRow = (): BulkMemberRow => ({ id: nextRowId.current++, name: '', phone: '', slot: '' });
  const updateRow = (id: number, key: 'name' | 'phone' | 'slot', value: string) => {
    const updated = rows.map((row) => row.id === id ? { ...row, [key]: value } : row);
    setRows(updated);
    if (showErrors) setRowErrors(validateBulkRows(updated));
  };
  const addPastedRows = () => {
    const parsed = parsePastedMembers(paste);
    if (!parsed.length) { setPasteError('Paste at least one row with a name, phone number and collection number.'); return; }
    const hasEnteredRows = rows.some((row) => row.name.trim() || row.phone.trim() || row.slot.trim());
    const keptRows = hasEnteredRows ? rows : [];
    if (keptRows.length + parsed.length > MAX_BULK_MEMBERS) {
      setPasteError(`You can add up to ${MAX_BULK_MEMBERS} people at a time.`);
      return;
    }
    const pastedRows = parsed.map((row) => ({ id: nextRowId.current++, ...row }));
    setRows([...keptRows, ...pastedRows]);
    setPaste('');
    setPasteError('');
    if (showErrors) setRowErrors(validateBulkRows([...keptRows, ...pastedRows]));
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    const errors = validateBulkRows(rows);
    setRowErrors(errors);
    const hasGroupAccess = groups.some((group) => group.id === groupId);
    setGroupError(hasGroupAccess ? '' : 'Choose a group you are allowed to manage.');
    setPasteError('');
    if (!hasGroupAccess || !rows.length || Object.keys(errors).length || rows.length > MAX_BULK_MEMBERS) {
      if (rows.length > MAX_BULK_MEMBERS) setPasteError(`You can add up to ${MAX_BULK_MEMBERS} people at a time.`);
      return;
    }

    setBusy(true);
    try {
      const result = await run({
        action: 'bulk_add_members',
        groupId,
        members: rows.map((row) => ({ name: row.name.trim(), phone: row.phone.trim(), notes: '', slot: Number(row.slot) })),
      }, { title: `Add ${rows.length} people` });
      if (result) onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Add several people" onClose={onClose} wide>
      <form className="ajo-form" onSubmit={submit} noValidate>
        <div className="ajo-notice">This adds people to a group only. It does not record payments or add anyone to a running cycle.</div>
        <Field id="bulk-member-group" label="Group">
          <select id="bulk-member-group" value={groupId} onChange={(event) => { setGroupId(event.target.value); setGroupError(groups.some((group) => group.id === event.target.value) ? '' : 'Choose a group you are allowed to manage.'); }} data-testid="select-bulk-member-group">
            <option value="">Choose a group</option>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </Field>
        {groupError && <div className="ajo-notice error" role="alert">{groupError}</div>}
        <div className="ajo-form-card">
          <b>Collection numbers</b>
          <p className="ajo-help" style={{ margin: '5px 0 0' }}>People may share a number. Sharing a number does not add them to a running cycle.</p>
        </div>
        <details className="ajo-policy-details">
          <summary>Paste a list from a spreadsheet</summary>
          <p className="ajo-help">Copy three columns in this order: name, phone number, collection number. You can include a heading row.</p>
          <Field id="bulk-member-paste" label="Paste rows here">
            <textarea id="bulk-member-paste" value={paste} onChange={(event) => { setPaste(event.target.value); setPasteError(''); }} rows={5} placeholder={'Amina Yusuf, 08030000000, 1\nChika Eze, 08040000000, 2'} data-testid="textarea-paste-members" />
          </Field>
          {pasteError && <div className="ajo-notice error" role="alert" data-testid="text-paste-members-error">{pasteError}</div>}
          <button type="button" className="ajo-btn secondary" onClick={addPastedRows} data-testid="button-add-pasted-members">Add pasted rows</button>
        </details>
        <div className="ajo-section-head" style={{ margin: '16px 0 8px' }}>
          <h3 style={{ margin: 0 }}>People to add ({rows.length})</h3>
          <button type="button" className="ajo-btn small secondary" onClick={() => setRows((current) => [...current, blankRow()])} disabled={rows.length >= MAX_BULK_MEMBERS} data-testid="button-add-member-row"><Plus size={15} />Add a person</button>
        </div>
        <div className="ajo-grid">
          {rows.map((row, index) => {
            const rowError = rowErrors[row.id] ?? '';
            const normalizedRowError = rowError.toLowerCase();
            return (
            <section key={row.id} className="ajo-card tight" aria-label={`Person ${index + 1}`} data-testid={`card-bulk-member-${row.id}`}>
              <div className="ajo-section-head">
                <h3 style={{ margin: 0 }}>Person {index + 1}</h3>
                <button type="button" className="ajo-icon-btn" onClick={() => {
                  const updated = rows.filter((item) => item.id !== row.id);
                  setRows(updated);
                  if (showErrors) setRowErrors(validateBulkRows(updated));
                }} aria-label={`Remove person ${index + 1}`} data-testid={`button-remove-member-row-${row.id}`}><X size={17} /></button>
              </div>
              <Field id={`bulk-member-name-${row.id}`} label="Full name">
                <input id={`bulk-member-name-${row.id}`} value={row.name} onChange={(event) => updateRow(row.id, 'name', event.target.value)} maxLength={120} aria-invalid={normalizedRowError.includes('name')} data-testid={`input-bulk-member-name-${row.id}`} />
              </Field>
              <div className="ajo-form-row">
                <Field id={`bulk-member-phone-${row.id}`} label="Phone number (optional)">
                  <input id={`bulk-member-phone-${row.id}`} type="tel" inputMode="tel" value={row.phone} onChange={(event) => updateRow(row.id, 'phone', event.target.value)} maxLength={40} placeholder="0803 000 0000" aria-invalid={normalizedRowError.includes('phone number')} data-testid={`input-bulk-member-phone-${row.id}`} />
                </Field>
                <Field id={`bulk-member-slot-${row.id}`} label="Collection number">
                  <input id={`bulk-member-slot-${row.id}`} type="number" inputMode="numeric" min={1} max={366} value={row.slot} onChange={(event) => updateRow(row.id, 'slot', event.target.value)} aria-invalid={normalizedRowError.includes('collection number')} data-testid={`input-bulk-member-slot-${row.id}`} />
                </Field>
              </div>
              {rowError && <div className="ajo-notice error" role="alert" data-testid={`text-bulk-member-error-${row.id}`}>{rowError}</div>}
            </section>
            );
          })}
        </div>
        <div className="ajo-dialog-actions">
          <button type="button" className="ajo-btn secondary" onClick={onClose} disabled={busy} data-testid="button-cancel-bulk-members">Cancel</button>
          <button type="submit" className="ajo-btn" disabled={busy || !rows.length} data-testid="button-review-bulk-members"><Users size={16} />Review {rows.length} people</button>
        </div>
      </form>
    </Modal>
  );
}

export function MembersPage() {
  const ws = useWs();
  const L = useLookups();
  const params = new URLSearchParams(useSearch());
  const [groupId, setGroupId] = useState(params.get('group') ?? '');
  const [status, setStatus] = useState('current');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<AjoMember | 'new' | null>(null);
  const [addingMany, setAddingMany] = useState(false);
  const list = useMemo(() => ws.members
    .filter((m) => !groupId || m.groupId === groupId)
    .filter((m) => status === 'all' || (status === 'current' ? m.status !== 'exited' : m.status === status))
    .filter((m) => `${m.name} ${m.phone}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name)), [ws.members, groupId, status, search]);
  const canAdd = ws.groups.some((g) => can(ws.user, 'manage_members', g.id));
  return (
    <>
      <PageHead title="Members" subtitle="One person can belong to several groups. Each membership keeps its own money history."
        actions={canAdd ? <>
          <button className="ajo-btn" onClick={() => setForm('new')} data-testid="button-add-member"><Plus size={17} />Add member</button>
          <button className="ajo-btn secondary" onClick={() => setAddingMany(true)} data-testid="button-add-many-members"><Users size={17} />Add several</button>
        </> : undefined} />
      <div className="ajo-toolbar">
        <input className="ajo-search" type="search" placeholder="Search by name or phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search members" data-testid="input-search-members" />
        <select className="ajo-search" style={{ flex: '0 0 200px' }} value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group" data-testid="select-members-group"><option value="">All groups</option>{ws.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <select className="ajo-search" style={{ flex: '0 0 170px' }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" data-testid="select-members-status"><option value="current">Current</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="exited">Exited</option><option value="all">Everyone</option></select>
      </div>
      {list.length === 0 ? <div className="ajo-card"><Empty title={ws.members.length ? 'No members match' : 'No members yet'} detail={ws.members.length ? 'Try another search or filter.' : 'Add the first member to a group.'} /></div> : (
        <div className="ajo-table-wrap"><table className="ajo-table">
          <thead><tr><th>Name</th><th>Group</th><th>No.</th><th>Owing</th><th>Credit</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{list.map((m) => {
            const owing = ws.obligations.filter((o) => o.memberId === m.id && (o.status === 'unpaid' || o.status === 'held') && o.dueDate <= ws.today).reduce((a, o) => a + big(o.amount) - big(o.covered), big('0'));
            const st = memberTone(m.status);
            return (
              <tr key={m.id} data-testid={`row-member-${m.id}`}>
                <td><Link href={`/members/${m.id}`} className="ajo-row-title" style={{ color: 'var(--brand-dark)' }}>{m.name}</Link><div className="ajo-row-detail">{m.phone}</div></td>
                <td>{L.groupName(m.groupId)}</td><td>{m.slot}</td>
                <td>{owing > big('0') ? <Status kind="bad">{`${formatKobo(owing)} overdue`}</Status> : <Status kind="good">Up to date</Status>}</td>
                <td className="money">{formatKobo(m.credit)}</td>
                <td><Status kind={st.kind}>{st.label}</Status></td>
                <td><div className="ajo-actions" style={{ flexWrap: 'nowrap' }}><Link href={`/members/${m.id}`} className="ajo-btn small secondary">Open</Link>{can(ws.user, 'manage_members', m.groupId) && <button className="ajo-btn small soft" onClick={() => setForm(m)} data-testid={`button-edit-member-${m.id}`}><Pencil size={15} />Edit</button>}</div></td>
              </tr>);
          })}</tbody>
        </table></div>
      )}
      {form && <MemberForm member={form === 'new' ? undefined : form} defaultGroup={groupId} onClose={() => setForm(null)} />}
      {addingMany && <BulkMemberForm defaultGroup={groupId} onClose={() => setAddingMany(false)} />}
    </>
  );
}

type Dlg = null | 'edit' | 'suspend' | 'reactivate' | 'join' | 'exit' | 'transfer' | 'waive' | 'adjust' | 'fee' | 'settle' | 'apply';

function Checklist({ items, selected, onChange, empty }: { items: { id: string; label: string }[]; selected: string[]; onChange: (v: string[]) => void; empty: string }) {
  if (!items.length) return <p className="ajo-help">{empty}</p>;
  return (
    <div className="ajo-list" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '0 12px', maxHeight: 260, overflowY: 'auto' }}>
      {items.map((i) => (
        <label key={i.id} className="ajo-list-row ajo-permission" style={{ justifyContent: 'flex-start', padding: '10px 0' }}>
          <input type="checkbox" checked={selected.includes(i.id)} onChange={(e) => onChange(e.target.checked ? [...selected, i.id] : selected.filter((x) => x !== i.id))} data-testid={`checkbox-item-${i.id}`} />
          <span>{i.label}</span>
        </label>
      ))}
    </div>
  );
}

function MemberAction({ kind, member, onClose }: { kind: Exclude<Dlg, null | 'edit'>; member: AjoMember; onClose: () => void }) {
  const ws = useWs();
  const L = useLookups();
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(ws.today);
  const [choice, setChoice] = useState('');
  const [amount, setAmount] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [target, setTarget] = useState('');
  const [slot, setSlot] = useState('');
  const [clearance, setClearance] = useState('');
  const [keep, setKeep] = useState(true);
  const [related, setRelated] = useState('');
  const [receipt, setReceipt] = useState('');
  const cycle = L.activeCycle(member.groupId);
  const obligations = ws.obligations.filter((o) => o.memberId === member.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const open = obligations.filter((o) => o.status === 'unpaid' || o.status === 'held');
  const fees = ws.fees.filter((f) => f.memberId === member.id);
  const base = { groupId: member.groupId, memberId: member.id };
  const oLabel = (o: (typeof obligations)[number]) => `${formatDate(o.dueDate)} · ${formatKobo(o.amount)} · ${obligationStatus(o, ws.today).label}${o.covered !== '0' ? ` (${formatKobo(o.covered)} held)` : ''}`;

  switch (kind) {
    case 'suspend':
      return <ActionForm title={`Suspend ${member.name}`} onClose={onClose} danger intro="Suspension blocks new payouts. Scheduled contributions, debts, credit and history all stay. Only the owner can reactivate."
        build={() => requireReason(reason) ?? { action: 'suspend_member', ...base, date, reason: reason.trim() }}>
        <Field id="s-date" label="Suspend from"><input id="s-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field><ReasonField value={reason} onChange={setReason} /></ActionForm>;
    case 'reactivate':
      return <ActionForm title={`Reactivate ${member.name}`} onClose={onClose} intro="Owner approval. The member can collect again, subject to the normal payout rules."
        build={() => requireReason(reason) ?? { action: 'reactivate_member', ...base, date, reason: reason.trim() }}>
        <Field id="r-date" label="Reactivate from"><input id="r-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field><ReasonField value={reason} onChange={setReason} /></ActionForm>;
    case 'join':
      return <ActionForm title={`Join ${member.name} to the current cycle`} onClose={onClose} wide
        intro="Owner decision. The next screen shows every affected contribution, collection date and expected payout. If the plan cannot stay exactly equal, it is refused and the member can join the next cycle instead."
        build={() => {
          if (!cycle) return 'This group has no running cycle. The member will be included when the next cycle starts.';
          if (!choice) return 'Choose when contributions start.';
          if (!clearance) return 'Choose whether overdue contributions must be cleared before collecting.';
          return requireReason(reason) ?? { action: 'join_cycle', ...base, cycleId: cycle.id, date, choice, requiresClearance: clearance === 'yes', feePeriods: selected, reason: reason.trim() };
        }}>
        {!cycle && <div className="ajo-notice warn">No running cycle in {L.groupName(member.groupId)}.</div>}
        <Field id="j-date" label="Joining date"><input id="j-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-join-date" /></Field>
        <Field id="j-choice" label="Contributions are owed from"><select id="j-choice" value={choice} onChange={(e) => setChoice(e.target.value)} data-testid="select-join-choice"><option value="">Choose...</option><option value="cycle_start">The start of the cycle</option><option value="joining_date">The joining date</option></select></Field>
        <Field id="j-clear" label="Before collecting"><select id="j-clear" value={clearance} onChange={(e) => setClearance(e.target.value)} data-testid="select-join-clearance"><option value="">Choose...</option><option value="yes">Must clear overdue contributions first</option><option value="no">May collect; overdue amounts stay owed</option></select></Field>
        {cycle && <div className="ajo-field"><label>Periods that carry an organiser fee for this member</label><Checklist items={cycle.contributionDates.map((d) => ({ id: d, label: formatDate(d) }))} selected={selected} onChange={setSelected} empty="No periods." /><small>Tick only the periods you decide should be charged. None ticked means no recurring fee for these periods.</small></div>}
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>;
    case 'exit':
      return <ActionForm title={`Departure of ${member.name}`} onClose={onClose} danger wide
        intro="Owner review. Leaving never waives debt. A member who has part-collected keeps the rest of their payout until fully paid. A member who has not collected is recorded as exited and settled, never as collected."
        build={() => {
          if (!choice) return 'Choose how this departure is settled.';
          return requireReason(reason) ?? { action: 'exit_member', ...base, date, choice, keepContributions: keep, reason: reason.trim() };
        }}>
        <Field id="x-date" label="Leaving date"><input id="x-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-exit-date" /></Field>
        <Field id="x-choice" label="Settlement"><select id="x-choice" value={choice} onChange={(e) => setChoice(e.target.value)} data-testid="select-exit-choice"><option value="">Choose...</option><option value="settled_exit">Exit and settle now (not collected; recorded as exited and settled)</option><option value="keep_entitlement">Exit but keep the remaining payout owed to them (part paid)</option></select></Field>
        <label className="ajo-list-row ajo-permission" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} data-testid="checkbox-keep-contributions" /><span>Remaining contributions this cycle are still owed. Untick if the owner decides they are not owed. Any refund is recorded separately after it is actually paid.</span></label>
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>;
    case 'transfer':
      return <ActionForm title={`Move ${member.name} to another group`} onClose={onClose}
        intro="This reviews leaving this group and creates a new, separate membership in the other group. Old receipts, debts, payouts and credit stay here and are never moved."
        build={() => {
          if (!target) return 'Choose the new group.';
          const n = Number(slot);
          if (!Number.isInteger(n) || n < 1 || n > 366) return 'Enter the collection number in the new group.';
          return requireReason(reason) ?? { action: 'transfer_member', ...base, targetGroupId: target, slot: n, date, reason: reason.trim() };
        }}>
        <Field id="t-group" label="New group"><select id="t-group" value={target} onChange={(e) => setTarget(e.target.value)} data-testid="select-transfer-group"><option value="">Choose...</option>{ws.groups.filter((g) => g.id !== member.groupId && g.status !== 'closed' && g.status !== 'archived').map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
        <div className="ajo-form-row"><Field id="t-slot" label="Collection number there"><input id="t-slot" type="number" min={1} max={366} value={slot} onChange={(e) => setSlot(e.target.value)} data-testid="input-transfer-slot" /></Field><Field id="t-date" label="Date"><input id="t-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>;
    case 'waive':
      return <ActionForm title="Waive existing debt" onClose={onClose} danger intro="Owner only. A separate adjustment is recorded for each date. The original amounts stay in history."
        build={() => (!selected.length ? 'Tick the dates to waive.' : requireReason(reason) ?? { action: 'waive_debt', ...base, selectedIds: selected, reason: reason.trim() })}>
        <div className="ajo-field"><label>Dates to waive</label><Checklist items={open.map((o) => ({ id: o.id, label: oLabel(o) }))} selected={selected} onChange={setSelected} empty="Nothing is owed." /></div>
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>;
    case 'adjust':
      return <ActionForm title="Correct an expected amount" onClose={onClose} intro="Owner only. Use this for a historical mistake in what was expected. A linked adjustment is recorded; the original is not overwritten and completed payouts are not changed."
        build={() => {
          if (!related) return 'Choose the contribution date.';
          const k = nairaToKobo(amount); if (k === null) return 'Enter the corrected amount in naira.';
          return requireReason(reason) ?? { action: 'adjust_obligation', ...base, relatedId: related, amount: k, reason: reason.trim() };
        }}>
        <Field id="a-ob" label="Contribution date"><select id="a-ob" value={related} onChange={(e) => setRelated(e.target.value)} data-testid="select-adjust-obligation"><option value="">Choose...</option>{obligations.map((o) => <option key={o.id} value={o.id}>{oLabel(o)}</option>)}</select></Field>
        <Field id="a-amt" label="Correct expected amount (naira)"><input id="a-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-adjust-amount" /></Field>
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>;
    case 'fee':
      return <ActionForm title="Organiser fee exception" onClose={onClose} intro="Owner only. Sets this member's total organiser fee for the cycle. Member details are kept exactly as they are. The next screen says if payouts would stop being equal."
        build={() => {
          const k = nairaToKobo(amount); if (k === null) return 'Enter the total organiser fee for this member for the cycle in naira (0 for none).';
          return requireReason(reason) ?? { action: 'update_member', ...base, member: { name: member.name, phone: member.phone, notes: member.notes, slot: member.slot, personId: member.personId }, feeOverride: k, ...(selected.length ? { feePeriods: selected } : {}), reason: reason.trim() };
        }}>
        <Field id="f-amt" label="Total organiser fee for this cycle (naira)" help={fees.length ? `Current fee dues: ${fees.map((f) => formatKobo(f.amount)).join(', ')}` : undefined}><input id="f-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-fee-override" /></Field>
        {cycle && <div className="ajo-field"><label>Fee periods (optional)</label><Checklist items={cycle.contributionDates.map((d) => ({ id: d, label: formatDate(d) }))} selected={selected} onChange={setSelected} empty="No periods." /><small>Leave all unticked to keep the existing fee periods.</small></div>}
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>;
    case 'settle':
      return <ActionForm title="Settle unused credit at cycle end" onClose={onClose} intro={`Owner decision. Unused credit: ${formatKobo(member.credit)}. Carrying forward is not new money received. A refund is only a decision here; record the actual refund once paid.`}
        build={() => {
          if (!choice) return 'Choose carry forward or refund.';
          if (choice === 'carry' && !related) return 'Choose the next cycle the credit carries into.';
          if (!receipt) return 'Choose the original receipt the credit came from.';
          const k = nairaToKobo(amount); if (!k || k === '0') return 'Enter the amount of credit to settle.';
          if (big(k) > big(member.credit)) return 'That is more than the member\u2019s unused credit.';
          return requireReason(reason) ?? { action: 'credit_settlement', ...base, cycleId: choice === 'carry' ? related : undefined, relatedId: receipt, choice, amount: k, date, reason: reason.trim() };
        }}>
        <Field id="c-choice" label="Decision"><select id="c-choice" value={choice} onChange={(e) => setChoice(e.target.value)} data-testid="select-settle-choice"><option value="">Choose...</option><option value="carry">Carry into the next cycle in this group</option><option value="refund">Refund outside the app</option></select></Field>
        <Field id="c-receipt" label="Original receipt the credit came from"><select id="c-receipt" value={receipt} onChange={(e) => setReceipt(e.target.value)} data-testid="select-settle-receipt"><option value="">Choose...</option>{ws.events.filter((e) => e.memberId === member.id && !e.reversed && e.kind === 'receipt').map((e) => <option key={e.id} value={e.id}>{formatDate(e.date)} · {formatKobo(e.amount)}</option>)}</select></Field>
        {choice === 'carry' && <Field id="c-cycle" label="Next cycle (must already be started)"><select id="c-cycle" value={related} onChange={(e) => setRelated(e.target.value)} data-testid="select-settle-cycle"><option value="">Choose...</option>{ws.cycles.filter((c) => c.groupId === member.groupId && c.status === 'active').map((c) => <option key={c.id} value={c.id}>Cycle {c.number}</option>)}</select></Field>}
        <div className="ajo-form-row"><Field id="c-amt" label="Amount (naira)"><input id="c-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-settle-amount" /></Field><Field id="c-date" label="Date"><input id="c-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>;
    case 'apply':
      return <ActionForm title="Use credit for contribution dates" onClose={onClose} intro={`Available credit ${formatKobo(member.credit)}. Using credit is not a new receipt. Only dates the credit fully covers become paid.`}
        build={() => (!selected.length ? 'Tick the dates to cover.' : { action: 'apply_credit', ...base, selectedIds: selected, reason: reason.trim() || undefined })}>
        <div className="ajo-field"><label>Dates to cover</label><Checklist items={open.map((o) => ({ id: o.id, label: oLabel(o) }))} selected={selected} onChange={setSelected} empty="No unpaid dates." /></div>
        <ReasonField value={reason} onChange={setReason} label="Note (optional)" />
      </ActionForm>;
  }
}

export function MemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ws = useWs();
  const L = useLookups();
  const [dlg, setDlg] = useState<Dlg>(null);
  const member = L.member(id ?? '');
  if (!member) return <div className="ajo-card"><Empty title="Member not found" detail="This membership may not exist, or it is in a group not assigned to you." action={<Link href="/members" className="ajo-btn">Back to members</Link>} /></div>;
  const owner = isOwner(ws.user);
  const st = memberTone(member.status);
  const others = ws.members.filter((m) => m.personId === member.personId && m.id !== member.id);
  const obligations = ws.obligations.filter((o) => o.memberId === member.id).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const fees = ws.fees.filter((f) => f.memberId === member.id);
  const ents = ws.entitlements.filter((e) => e.memberId === member.id);
  const events = ws.events.filter((e) => e.memberId === member.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const overdue = obligations.filter((o) => (o.status === 'unpaid' || o.status === 'held') && o.dueDate < ws.today).reduce((a, o) => a + big(o.amount) - big(o.covered), big('0'));
  const g = member.groupId;
  const act = (k: Dlg, label: string, Icon: typeof Pencil, show: boolean, kind = 'secondary') => show ? <button key={label} className={`ajo-btn ${kind}`} onClick={() => setDlg(k)} data-testid={`button-member-${k}`}><Icon size={16} />{label}</button> : null;

  return (
    <>
      <PageHead title={member.name} subtitle={`${L.groupName(g)} · collection number ${member.slot} · joined ${formatDate(member.joinedAt)}`} actions={<Status kind={st.kind} testId="status-member">{st.label}</Status>} />
      <div className="ajo-grid three">
        <div className="ajo-card tight"><div className="ajo-stat-label">Overdue</div><div className="ajo-stat-value" data-testid="text-member-overdue">{formatKobo(overdue)}</div><div className="ajo-stat-foot">{overdue > big('0') ? 'Still owed' : 'Nothing overdue'}</div></div>
        <div className="ajo-card tight"><div className="ajo-stat-label">Unused credit</div><div className="ajo-stat-value" data-testid="text-member-credit">{formatKobo(member.credit)}</div><div className="ajo-stat-foot">Money held, not yet applied</div></div>
        <div className="ajo-card tight"><div className="ajo-stat-label">Phone</div><div className="ajo-stat-value" style={{ fontSize: 20 }}>{member.phone || 'Not recorded'}</div><div className="ajo-stat-foot">{member.requiresClearance ? 'Must clear overdue before collecting' : 'No clearance requirement'}</div></div>
      </div>

      <section className="ajo-card ajo-section">
        <SectionHead title="Actions" detail="Each action shows a review before anything is saved." />
        <div className="ajo-actions">
          {act('edit', 'Edit details', Pencil, can(ws.user, 'manage_members', g))}
          {act('apply', 'Use credit', Wallet, can(ws.user, 'approve_receipts', g) && big(member.credit) > big('0'))}
          {act('suspend', 'Suspend', Ban, member.status === 'active' && can(ws.user, 'manage_members', g))}
          {act('reactivate', 'Reactivate', CircleCheck, owner && member.status === 'suspended', '')}
          {act('join', 'Join current cycle', UserPlus, owner && member.status === 'active')}
          {act('exit', 'Departure', DoorOpen, owner && member.status !== 'exited', 'danger')}
          {act('transfer', 'Move to another group', ArrowRightLeft, owner && member.status !== 'exited')}
          {act('waive', 'Waive debt', HandCoins, owner)}
          {act('adjust', 'Correct expected amount', Scale, owner)}
          {act('fee', 'Fee exception', Receipt, owner && member.status !== 'exited')}
          {act('settle', 'Settle credit at cycle end', Wallet, owner && big(member.credit) > big('0'))}
        </div>
        {member.notes && <p className="ajo-help" style={{ marginTop: 14 }}>Notes: {member.notes}</p>}
      </section>

      {others.length > 0 && (
        <section className="ajo-card ajo-section">
          <SectionHead title="Same person in other groups" detail="Separate memberships. Money is never moved between them automatically." />
          <div className="ajo-list">{others.map((o) => <Link key={o.id} href={`/members/${o.id}`} className="ajo-list-row"><div><div className="ajo-row-title">{L.groupName(o.groupId)}</div><div className="ajo-row-detail">No. {o.slot} · credit {formatKobo(o.credit)}</div></div><Status kind={memberTone(o.status).kind}>{memberTone(o.status).label}</Status></Link>)}</div>
        </section>
      )}

      <section className="ajo-section">
        <SectionHead title="Contributions" detail="Mark paid records actual new money. Use Apply credit when covering a date with existing credit." />
        {obligations.length === 0 ? <div className="ajo-card"><Empty title="No contribution dates yet" detail="Dates appear when the member is part of a running cycle." /></div> : (
          <div className="ajo-table-wrap"><table className="ajo-table"><thead><tr><th>Due date</th><th>Expected</th><th>Covered</th><th>Still needed</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{obligations.map((o) => {
              const s = obligationStatus(o, ws.today);
              const needed = o.status === 'paid' || o.status === 'waived' ? 0n : big(o.amount) - big(o.covered);
              return (
                <tr key={o.id} data-testid={`row-obligation-${o.id}`}>
                  <td data-label="Due date">{formatDate(o.dueDate)}</td>
                  <td data-label="Expected" className="money">{formatKobo(o.amount)}</td>
                  <td data-label="Covered" className="money">{formatKobo(o.covered)}</td>
                  <td data-label="Still needed" className="money">{formatKobo(needed > 0n ? needed : 0n)}</td>
                  <td data-label="Status"><Status kind={s.kind}>{s.label}</Status></td>
                  <td data-label="Action"><MarkPaidAction groupId={member.groupId} memberId={member.id} obligation={o} /></td>
                </tr>
              );
            })}</tbody></table></div>
        )}
      </section>

      <div className="ajo-grid two ajo-section">
        <section className="ajo-card">
          <SectionHead title="Payout" />
          {ents.length === 0 ? <Empty title="No payout scheduled" /> : <div className="ajo-list">{ents.map((e) => { const s = entitlementStatus(e); return <div key={e.id} className="ajo-list-row"><div><div className="ajo-row-title">{formatDate(e.collectionDate)} · No. {e.slot}</div><div className="ajo-row-detail">Gross {formatKobo(e.gross)} · fee {formatKobo(e.fee)} · net {formatKobo(e.net)} · paid {formatKobo(e.paid)}{e.locked ? ' · number locked' : ''}</div></div><Status kind={s.kind}>{s.label}</Status></div>; })}</div>}
        </section>
        <section className="ajo-card">
          <SectionHead title="Organiser fees" detail="Kept separate from contributions." />
          {fees.length === 0 ? <Empty title="No organiser fees" /> : <div className="ajo-list">{fees.map((f) => { const paid = big(f.paid) >= big(f.amount); return <div key={f.id} className="ajo-list-row"><div><div className="ajo-row-title">{formatKobo(f.amount)} due {formatDate(f.dueDate)}</div><div className="ajo-row-detail">{formatKobo(f.paid)} received</div></div><Status kind={paid ? 'good' : f.dueDate < ws.today ? 'bad' : 'neutral'}>{paid ? 'Paid' : f.dueDate < ws.today ? 'Overdue' : 'Not due yet'}</Status></div>; })}</div>}
        </section>
      </div>

      <section className="ajo-card ajo-section">
        <SectionHead title="History for this membership" detail="Original records stay, including corrections and reversals." />
        {events.length === 0 ? <Empty title="No money records yet" /> : <div className="ajo-list">{events.map((e) => <div key={e.id} className="ajo-list-row"><div><div className="ajo-row-title">{humanize(e.kind)} · {formatKobo(e.amount)}</div><div className="ajo-row-detail">{formatDate(e.date)} · by {e.actor}{e.reason ? ` · ${e.reason}` : ''}{e.fee !== '0' ? ` · fee ${formatKobo(e.fee)}` : ''}</div></div>{e.reversed ? <Status kind="warn">Reversed</Status> : <Status kind="good">Recorded</Status>}</div>)}</div>}
      </section>

      {dlg === 'edit' && <MemberForm member={member} onClose={() => setDlg(null)} />}
      {dlg && dlg !== 'edit' && <MemberAction kind={dlg} member={member} onClose={() => setDlg(null)} />}
    </>
  );
}
