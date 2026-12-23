import { useMemo, useState } from 'react';
import { Check, Users } from 'lucide-react';
import { Link } from 'wouter';
import type { AjoMember, AjoObligation } from '@workspace/api-client-react';
import { useWs } from '@/lib/ws';
import { can } from '@/lib/access';
import { big, formatDate, formatKobo, nairaToKobo } from '@/lib/money';
import { useCommand } from '@/components/command';
import { Empty, Field, SectionHead, Status, obligationStatus } from '@/components/ajo';

function isOutstanding(obligation: AjoObligation): boolean {
  return obligation.status !== 'paid'
    && obligation.status !== 'waived'
    && big(obligation.covered) < big(obligation.amount);
}

function compareObligations(a: AjoObligation, b: AjoObligation): number {
  return a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id);
}

function firstUnpaidByMember(obligations: AjoObligation[], groupId: string): Map<string, string> {
  const first = new Map<string, string>();
  obligations
    .filter((obligation) => obligation.groupId === groupId && isOutstanding(obligation))
    .sort(compareObligations)
    .forEach((obligation) => {
      if (!first.has(obligation.memberId)) first.set(obligation.memberId, obligation.id);
    });
  return first;
}

function canTargetDate(
  obligation: AjoObligation,
  allocation: string,
  firstByMember: Map<string, string>,
): boolean {
  return allocation === 'selected' || firstByMember.get(obligation.memberId) === obligation.id;
}

export function MarkPaidAction({
  groupId,
  memberId,
  obligation,
  blockedMessage = true,
}: {
  groupId: string;
  memberId: string;
  obligation: AjoObligation;
  blockedMessage?: boolean;
}) {
  const ws = useWs();
  const run = useCommand();
  const [busy, setBusy] = useState(false);
  const group = ws.groups.find((item) => item.id === groupId);
  const member = ws.members.find((item) => item.id === memberId);
  const remaining = big(obligation.amount) - big(obligation.covered);
  const firstByMember = useMemo(
    () => firstUnpaidByMember(ws.obligations, groupId),
    [ws.obligations, groupId],
  );
  const allowed = !!group
    && !!member
    && can(ws.user, 'approve_receipts', groupId)
    && group.status !== 'closed'
    && group.status !== 'archived'
    && isOutstanding(obligation);
  const eligible = !!group && canTargetDate(obligation, group.policy.allocation, firstByMember);

  if (!allowed) return null;
  if (!eligible) {
    return blockedMessage
      ? <span className="ajo-help" data-testid={`text-mark-paid-blocked-${obligation.id}`}>Record the earlier unpaid date first.</span>
      : null;
  }
  if (!member || remaining <= 0n) return null;

  const markPaid = async () => {
    setBusy(true);
    try {
      await run({
        action: 'record_receipt',
        groupId,
        memberId,
        cycleId: obligation.cycleId,
        selectedIds: [obligation.id],
        amount: remaining.toString(),
        date: ws.today,
      }, {
        title: `Record payment from ${member.name} for ${formatDate(obligation.dueDate)}`,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className="ajo-btn small soft"
      onClick={() => { void markPaid(); }}
      disabled={busy}
      aria-label={`Record actual payment from ${member.name} for ${formatDate(obligation.dueDate)}`}
      data-testid={`button-mark-paid-${obligation.id}`}
    >
      <Check size={15} />{busy ? 'Checking…' : 'Mark paid'}
    </button>
  );
}

export function GroupContributionCollection({
  groupId,
  cycleId,
  members,
}: {
  groupId: string;
  cycleId: string;
  members: AjoMember[];
}) {
  const ws = useWs();
  const run = useCommand();
  const group = ws.groups.find((item) => item.id === groupId);
  const cycle = ws.cycles.find((item) => item.id === cycleId);
  const [pickedDate, setPickedDate] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [choice, setChoice] = useState<'separate' | 'combined'>('separate');
  const [combinedTotal, setCombinedTotal] = useState('');
  const [receivedDate, setReceivedDate] = useState(ws.today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const dates = cycle?.contributionDates ?? [];
  const date = dates.includes(pickedDate)
    ? pickedDate
    : dates.find((candidate) => ws.obligations.some((obligation) =>
      obligation.groupId === groupId
      && obligation.cycleId === cycleId
      && obligation.dueDate === candidate
      && isOutstanding(obligation),
    )) ?? dates[0] ?? '';

  const rows = useMemo(() => {
    if (!date) return [];
    const obligationsByMember = new Map(
      ws.obligations
        .filter((obligation) =>
          obligation.groupId === groupId
          && obligation.cycleId === cycleId
          && obligation.dueDate === date,
        )
        .map((obligation) => [obligation.memberId, obligation]),
    );
    return members
      .filter((member) => member.status !== 'exited')
      .flatMap((member) => {
        const obligation = obligationsByMember.get(member.id);
        return obligation ? [{ member, obligation }] : [];
      })
      .sort((a, b) => a.member.slot - b.member.slot || a.member.name.localeCompare(b.member.name));
  }, [date, groupId, cycleId, members, ws.obligations]);

  const firstByMember = useMemo(
    () => firstUnpaidByMember(ws.obligations, groupId),
    [ws.obligations, groupId],
  );
  const canRecord = !!group
    && can(ws.user, 'approve_receipts', groupId)
    && group.status !== 'closed'
    && group.status !== 'archived';
  const eligibleRows = rows.filter((row) =>
    canRecord
    && isOutstanding(row.obligation)
    && !!group
    && canTargetDate(row.obligation, group.policy.allocation, firstByMember),
  );
  const selectedRows = eligibleRows.filter((row) => selectedMemberIds.includes(row.member.id));
  const selectedTotal = selectedRows.reduce(
    (sum, row) => sum + big(row.obligation.amount) - big(row.obligation.covered),
    0n,
  );
  const combinedTotalKobo = nairaToKobo(combinedTotal);

  const toggleMember = (memberId: string) => {
    setError('');
    setSelectedMemberIds((current) => current.includes(memberId)
      ? current.filter((id) => id !== memberId)
      : [...current, memberId]);
  };

  const recordSelected = async () => {
    if (!group || !cycle || !selectedRows.length) {
      setError('Select at least one eligible member.');
      return;
    }
    if (!receivedDate) {
      setError('Choose the date the money arrived.');
      return;
    }
    if (choice === 'combined') {
      if (!combinedTotalKobo || combinedTotalKobo === '0') {
        setError('Enter the actual combined transfer amount.');
        return;
      }
      if (big(combinedTotalKobo) !== selectedTotal) {
        setError(`The selected contributions total ${formatKobo(selectedTotal)}. The combined transfer must match exactly.`);
        return;
      }
    }

    setError('');
    setBusy(true);
    try {
      const result = await run({
        action: 'bulk_receipts',
        groupId,
        cycleId,
        choice,
        date: receivedDate,
        ...(choice === 'combined' ? { amount: combinedTotalKobo! } : {}),
        memberAmounts: selectedRows.map(({ member, obligation }) => ({
          memberId: member.id,
          amount: (big(obligation.amount) - big(obligation.covered)).toString(),
          selectedIds: [obligation.id],
        })),
      }, {
        title: `Record ${selectedRows.length} payments for ${formatDate(date)}`,
      });
      if (result) {
        setSelectedMemberIds([]);
        setCombinedTotal('');
      }
    } finally {
      setBusy(false);
    }
  };

  if (!cycle) {
    return (
      <section className="ajo-card ajo-section" data-testid="section-group-contributions">
        <SectionHead title="Contributions" detail="Record a real receipt against a specific contribution date." />
        <Empty title="No active cycle" detail="Contribution dates appear after the owner starts a cycle." />
      </section>
    );
  }

  const availableCreditCount = selectedRows.filter(({ member }) => big(member.credit) > 0n).length;

  return (
    <section className="ajo-card ajo-section" data-testid="section-group-contributions">
      <SectionHead
        title="Contributions"
        detail="Choose a contribution date, then record actual money received for each member."
      />
      <div className="ajo-form-row">
        <Field id={`contribution-date-${groupId}`} label="Contribution date">
          <select
            id={`contribution-date-${groupId}`}
            value={date}
            onChange={(event) => {
              setPickedDate(event.target.value);
              setSelectedMemberIds([]);
              setError('');
            }}
            data-testid="select-contribution-date"
          >
            {dates.map((candidate) => <option key={candidate} value={candidate}>{formatDate(candidate)}</option>)}
          </select>
        </Field>
        <Field id={`receipt-date-${groupId}`} label="Actual receipt date">
          <input
            id={`receipt-date-${groupId}`}
            type="date"
            value={receivedDate}
            max={ws.today}
            onChange={(event) => setReceivedDate(event.target.value)}
            data-testid="input-contribution-received-date"
          />
        </Field>
      </div>

      <div className="ajo-notice">
        <Users size={18} style={{ flexShrink: 0 }} />
        <span>Mark paid records a real full receipt for this date after review. For an older unpaid date, the group’s oldest-first rule must be followed. If the member is using existing credit instead of new money, use Apply credit.</span>
      </div>

      {!rows.length ? (
        <Empty title="No members have a contribution on this date" />
      ) : (
        <div className="ajo-table-wrap">
          <table className="ajo-table" data-testid="table-group-contributions">
            <thead><tr><th>Select</th><th>Member</th><th>Still needed</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map(({ member, obligation }) => {
                const status = obligationStatus(obligation, ws.today);
                const outstanding = isOutstanding(obligation);
                const eligible = !!group && canTargetDate(obligation, group.policy.allocation, firstByMember);
                const canSelect = canRecord && outstanding && eligible;
                const remaining = big(obligation.amount) - big(obligation.covered);
                return (
                  <tr key={obligation.id} data-testid={`row-contribution-${obligation.id}`}>
                    <td data-label="Select">
                      {canRecord && outstanding && (
                        <input
                          type="checkbox"
                          checked={selectedMemberIds.includes(member.id)}
                          disabled={!eligible}
                          aria-label={`Select ${member.name} for ${formatDate(date)}`}
                          onChange={() => toggleMember(member.id)}
                          data-testid={`checkbox-contribution-${member.id}`}
                        />
                      )}
                    </td>
                    <td data-label="Member">
                      <div className="ajo-contribution-member">
                        <div>
                          <Link href={`/members/${member.id}`} className="ajo-row-title" style={{ color: 'var(--brand-dark)' }}>
                            No. {member.slot} · {member.name}
                          </Link>
                          {big(member.credit) > 0n && <div className="ajo-row-detail">Existing credit: {formatKobo(member.credit)}</div>}
                        </div>
                        {canSelect
                          ? <MarkPaidAction groupId={groupId} memberId={member.id} obligation={obligation} blockedMessage={false} />
                          : canRecord && outstanding && !eligible
                            ? <span className="ajo-help">Earlier unpaid date first</span>
                            : null}
                      </div>
                    </td>
                    <td data-label="Still needed" className="money">{formatKobo(remaining > 0n ? remaining : 0n)}</td>
                    <td data-label="Status"><Status kind={status.kind}>{status.label}</Status></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!canRecord && rows.length > 0 && (
        <p className="ajo-help">You can view these contributions, but you do not have permission to record receipts.</p>
      )}

      {canRecord && eligibleRows.length > 0 && (
        <div className="ajo-form-card ajo-contribution-bulk" data-testid="panel-bulk-contributions">
          <div className="ajo-contribution-bulk-header">
            <div>
              <div className="ajo-row-title">Record several members together</div>
              <p className="ajo-row-detail">{selectedRows.length} selected · {formatKobo(selectedTotal)} total</p>
            </div>
            <button
              type="button"
              className="ajo-btn"
              onClick={() => { void recordSelected(); }}
              disabled={busy || !selectedRows.length}
              data-testid="button-bulk-mark-paid"
            >
              <Check size={16} />{busy ? 'Checking…' : 'Mark selected paid'}
            </button>
          </div>
          <div className="ajo-form-row">
            <Field id={`bulk-choice-${groupId}`} label="How did the money arrive?">
              <select
                id={`bulk-choice-${groupId}`}
                value={choice}
                onChange={(event) => { setChoice(event.target.value as 'separate' | 'combined'); setError(''); }}
                data-testid="select-contribution-bulk-choice"
              >
                <option value="separate">Separate payments from each member</option>
                <option value="combined">One combined transfer</option>
              </select>
            </Field>
            {choice === 'combined' && (
              <Field id={`bulk-total-${groupId}`} label="Actual combined transfer (naira)">
                <input
                  id={`bulk-total-${groupId}`}
                  inputMode="decimal"
                  value={combinedTotal}
                  onChange={(event) => { setCombinedTotal(event.target.value); setError(''); }}
                  data-testid="input-contribution-bulk-total"
                />
              </Field>
            )}
          </div>
          {availableCreditCount > 0 && (
            <p className="ajo-help" role="note" data-testid="text-contribution-credit-warning">
              {availableCreditCount} selected member{availableCreditCount === 1 ? ' has' : 's have'} unused credit. This action records new money received; use Apply credit when no new money arrived.
            </p>
          )}
          {error && <div className="ajo-notice error" role="alert" data-testid="text-contribution-bulk-error">{error}</div>}
          {!canRecord && <p className="ajo-help">You can view contribution records, but you do not have permission to record receipts.</p>}
        </div>
      )}
      {canRecord && eligibleRows.length === 0 && rows.length > 0 && (
        <p className="ajo-help">No unpaid contribution on this date is currently eligible for receipt recording.</p>
      )}
    </section>
  );
}
