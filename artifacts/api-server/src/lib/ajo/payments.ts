import { randomUUID } from "node:crypto";
import { rows, one, ensure, requireOwner, requirePermission, type Client, type User, type Row, type Command, type Policy } from "./types";
import { money, sum, formatMoney, instalmentFee } from "./money";
import { date, today } from "./dates";
import { event, availableCredit, allocateCredit, obligationsFor, requiredReason, releaseAllocations, memberRecord } from "./records";
import { completeCycles } from "./cycles";

export async function receipt(c: Client, user: User, group: Row, member: Row, cmd: Command, batchId?: string) {
  requirePermission(user, "approve_receipts", group.id);
  ensure(group.status !== "archived" && group.status !== "closed", "Reopen the group before recording new contributions.");
  const amount = money(cmd.amount);
  const before = await availableCredit(c, member.id);
  const current = (await rows(c, "SELECT id FROM ajo_cycles WHERE group_id=$1 AND status='active'", [group.id]))[0];
  if (cmd.cycleId) await one(c, "SELECT id FROM ajo_cycles WHERE id=$1 AND group_id=$2", [cmd.cycleId, group.id]);
  const id = await event(c, user, member, "receipt", amount, { date: date(cmd.date), reason: cmd.reason, cycleId: cmd.cycleId ?? current?.id, batchId });
  const selected = group.policy.allocation === "selected" ? cmd.selectedIds ?? [] : undefined;
  if (group.policy.allocation === "oldest" && cmd.selectedIds?.length) {
    const eligible = await obligationsFor(c, member.id);
    const expected = eligible.slice(0, cmd.selectedIds.length).map(o => o.id);
    ensure(expected.every(id => cmd.selectedIds!.includes(id)), "This group requires oldest-unpaid-first allocation.");
  }
  const obligations = await obligationsFor(c, member.id, group.policy.allocation === "selected" ? cmd.cycleId : undefined, selected);
  if (selected?.length) {
    const needed = sum(obligations.map(o => BigInt(o.amount) - BigInt(o.covered)));
    ensure(needed <= before + amount, "The selected full contributions exceed the available receipt and credit.");
  }
  await allocateCredit(c, user, member, obligations, id);
  const after = await availableCredit(c, member.id);
  return { id, effects: [`Record one actual receipt of ${formatMoney(amount)} for ${member.name}.`, `Apply ${formatMoney(before + amount - after)} to reviewed whole contributions.`, `Unused credit after this receipt: ${formatMoney(after)}. No partial contribution is marked paid.`] };
}
export async function paymentCommand(c: Client, user: User, group: Row, cmd: Command) {
  const member = cmd.action === "bulk_receipts" ? null : await memberRecord(c, group.id, cmd.memberId);
  if (cmd.action === "record_receipt") return receipt(c, user, group, member!, cmd);
  if (cmd.action === "bulk_receipts") {
    requirePermission(user, "approve_receipts", group.id);
    ensure(cmd.choice === "separate" || cmd.choice === "combined", "Choose separate actual receipts or one combined transfer.");
    ensure(cmd.memberAmounts?.length && cmd.memberAmounts.length <= 100, "Review 1–100 member receipt amounts.");
    ensure(new Set(cmd.memberAmounts.map(p => p.memberId)).size === cmd.memberAmounts.length, "A member is selected more than once.");
    const total = sum(cmd.memberAmounts.map(p => money(p.amount)));
    ensure(cmd.choice === "separate" && cmd.amount == null || total === money(cmd.amount), "Member amounts must sum exactly to the actual money received.");
    const batchId = randomUUID(), effects = [`${cmd.choice === "combined" ? "One actual combined transfer" : "Separate actual receipts"}; reviewed total ${formatMoney(total)}. Save the entire batch or nothing.`];
    await c.query("INSERT INTO ajo_receipt_batches (id,group_id,actor_id,choice,total,date,reason) VALUES ($1,$2,$3,$4,$5,$6,$7)", [batchId, group.id, user.id, cmd.choice, total.toString(), date(cmd.date), cmd.reason ?? ""]);
    for (const entry of cmd.memberAmounts) {
      const m = await memberRecord(c, group.id, entry.memberId);
        const result = await receipt(c, user, group, m, { ...cmd, action: "record_receipt", memberId: m.id, amount: entry.amount, selectedIds: entry.selectedIds ?? cmd.selectedIds, reason: cmd.reason }, batchId);
      effects.push(...result.effects);
    }
    return { id: batchId, effects };
  }
  const m = member!;
  if (cmd.action === "apply_credit") {
    requirePermission(user, "approve_receipts", group.id);
    const before = await availableCredit(c, m.id);
    const selected = group.policy.allocation === "selected" ? cmd.selectedIds ?? [] : undefined;
    const obligations = await obligationsFor(c, m.id, group.policy.allocation === "selected" ? cmd.cycleId : undefined, selected);
    if (selected) ensure(sum(obligations.map(o => BigInt(o.amount) - BigInt(o.covered))) <= before, "Credit cannot fully cover the selected dates.");
    const id = await event(c, user, m, "credit_applied", 0n, { reason: cmd.reason, cycleId: cmd.cycleId });
    await allocateCredit(c, user, m, obligations, id);
    const after = await availableCredit(c, m.id);
    ensure(after < before, "There is not enough unused credit to cover a full eligible contribution.");
    return { id, effects: [`Apply ${formatMoney(before - after)} existing credit; record no new incoming money.`, `Remaining credit ${formatMoney(after)}.`] };
  }
  if (cmd.action === "correct_allocation") {
    requirePermission(user, "reverse_receipts", group.id);
    const reason = requiredReason(cmd.reason);
    ensure(cmd.selectedIds?.length, "Select the original allocations to release.");
    const allocations = await rows(c, `SELECT a.* FROM ajo_allocations a JOIN ajo_obligations o ON o.id=a.obligation_id WHERE a.id=ANY($1) AND o.member_id=$2 AND o.group_id=$3`, [cmd.selectedIds, m.id, group.id]);
    ensure(allocations.length === cmd.selectedIds.length, "An allocation is missing or outside this membership.");
    const id = await event(c, user, m, "allocation_correction", 0n, { reason });
    await releaseAllocations(c, allocations, id);
    return { id, effects: [`Release ${formatMoney(sum(allocations.map(a => a.amount)))} to visible credit.`, "The real receipt remains recorded; choose eligible dates and confirm any later reuse separately."] };
  }
  if (cmd.action === "cancel_receipt") {
    requirePermission(user, "reverse_receipts", group.id);
    const reason = requiredReason(cmd.reason);
    const original = await one(c, "SELECT * FROM ajo_events WHERE id=$1 AND member_id=$2 AND group_id=$3 AND kind='receipt'", [cmd.relatedId, m.id, group.id]);
    ensure(!(await rows(c, "SELECT id FROM ajo_events WHERE reversal_of=$1", [original.id])).length, "This receipt was already cancelled.", 409);
    const dependent = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_allocations WHERE receipt_id=$1", [original.id]);
    ensure(BigInt(dependent.amount) === 0n, "Correct this receipt's covered dates before cancelling it. Dependent uses cannot be silently erased.");
    const refunds = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE related_id=$1 AND kind='refund'", [original.id]);
    const amount = BigInt(original.amount) - BigInt(refunds.amount);
    const carried = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE kind='credit_carry' AND related_id=$1", [original.id]);
    ensure(BigInt(carried.amount) === 0n, "Resolve approved credit carry first; an earmarked receipt cannot be cancelled.");
    const approved = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE kind='refund_approved' AND related_id=$1", [original.id]);
    ensure(BigInt(approved.amount) <= BigInt(refunds.amount), "Resolve the approved external refund before cancelling its receipt.");
    ensure(amount > 0n, "This receipt has no remaining effect to cancel.");
    const id = await event(c, user, m, "receipt_cancel", amount, { reason, relatedId: original.id, reversalOf: original.id, cycleId: original.cycle_id });
    return { id, effects: [`Correct an erroneous receipt by ${formatMoney(amount)}. Preserve the original and linked reason.`, "This is not an actual cash refund."] };
  }
  if (cmd.action === "record_refund") {
    requireOwner(user);
    const reason = requiredReason(cmd.reason), amount = money(cmd.amount);
    const receipt = await one(c, `SELECT e.*,e.amount
      -COALESCE((SELECT SUM(a.amount) FROM ajo_allocations a WHERE a.receipt_id=e.id),0)
      -COALESCE((SELECT SUM(r.amount) FROM ajo_events r WHERE r.related_id=e.id AND r.kind IN ('receipt_cancel','refund','credit_carry')),0) AS available
      FROM ajo_events e WHERE e.id=$1 AND e.kind='receipt' AND e.member_id=$2 AND e.group_id=$3`, [cmd.relatedId, m.id, group.id]);
    const approvals = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE related_id=$1 AND kind='refund_approved'", [receipt.id]);
    const refunds = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE related_id=$1 AND kind='refund'", [receipt.id]);
    ensure(amount <= BigInt(approvals.amount) - BigInt(refunds.amount), "Record an owner-approved refund for this receipt before recording money returned.");
    ensure(amount <= BigInt(receipt.available), "The selected original receipt has insufficient unused credit for this refund.");
    const id = await event(c, user, m, "refund", amount, { date: date(cmd.date), reason, relatedId: receipt.id, cycleId: receipt.cycle_id });
    return { id, effects: [`Record ${formatMoney(amount)} actually refunded outside the app; reduce unused credit by that amount.`, "No bank transfer is performed."] };
  }
  if (cmd.action === "record_fee") {
    requirePermission(user, "approve_receipts", group.id);
    ensure(group.status !== "paused", "Separate organiser fees cannot be recorded while the group is paused.");
    const fee = await one(c, "SELECT * FROM ajo_fees WHERE id=$1 AND member_id=$2 AND group_id=$3", [cmd.relatedId, m.id, group.id]);
    const paid = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE related_id=$1 AND kind='fee_receipt'", [fee.id]);
    const amount = money(cmd.amount);
    ensure(amount === BigInt(fee.amount) - BigInt(paid.amount), "Record exactly the outstanding separate fee; do not mix it with savings contributions.");
    const id = await event(c, user, m, "fee_receipt", amount, { date: date(cmd.date), relatedId: fee.id, cycleId: fee.cycle_id, reason: cmd.reason });
    return { id, effects: [`Record ${formatMoney(amount)} organiser income, not contribution savings.`] };
  }
  if (cmd.action === "record_payout") {
    requirePermission(user, "confirm_payouts", group.id);
    ensure(group.status === "active", "New payouts are blocked while the group is paused, closed or archived.");
    ensure(m.status !== "suspended", "This membership is suspended; payout is blocked.");
    const entitlement = await one(c, "SELECT * FROM ajo_entitlements WHERE id=$1 AND member_id=$2 AND group_id=$3", [cmd.relatedId, m.id, group.id]);
    ensure(!entitlement.exited_settled, "This entitlement was settled on departure.");
    const policy = entitlement.policy as Policy;
    const unpaid = await obligationsFor(c, m.id);
    const overdue = unpaid.filter(o => o.due_date < today());
    ensure(!m.requires_clearance || !overdue.length, "The owner requires this late joiner to clear overdue contributions before collecting.");
    const groupFunding = await rows(c, `SELECT o.amount,
      COALESCE((SELECT SUM(a.amount) FROM ajo_allocations a WHERE a.obligation_id=o.id),0) AS covered
      FROM ajo_obligations o WHERE o.cycle_id=$1 AND NOT o.waived AND o.due_date <=$2`, [entitlement.cycle_id, entitlement.collection_date]);
    const outstanding = sum(groupFunding.map(o => BigInt(o.amount) - BigInt(o.covered)));
    if (outstanding > 0n) {
      ensure(user.role === "owner" || (user.role === "admin" && user.permissions.includes("shortfall_payouts")), "Only the owner or an explicitly authorised administrator may acknowledge a contribution shortfall.", 403);
      ensure(cmd.acknowledgement, `Acknowledge outstanding contributions of ${formatMoney(outstanding)} before confirming.`);
    }
    if (policy.blockOverdueFees) {
      const lateFees = await rows(c, `SELECT f.id FROM ajo_fees f WHERE f.member_id=$1 AND f.due_date < $2 AND f.amount>COALESCE((SELECT SUM(e.amount) FROM ajo_events e WHERE e.related_id=f.id AND e.kind='fee_receipt'),0)`, [m.id, today()]);
      ensure(!lateFees.length, "This group's policy blocks payouts until overdue organiser fees are cleared.");
    }
    const paidRow = await one(c, `SELECT COALESCE(SUM(CASE WHEN kind='payout' THEN amount ELSE -amount END),0) AS paid,
      COALESCE(SUM(CASE WHEN kind='payout' THEN fee ELSE -fee END),0) AS fees FROM ajo_events WHERE related_id=$1 AND kind IN ('payout','payout_reverse','payout_return')`, [entitlement.id]);
    const paid = BigInt(paidRow.paid), fees = BigInt(paidRow.fees);
    const grossAlready = paid + fees, gross = BigInt(entitlement.gross);
    const portion = money(cmd.amount);
    if (!policy.instalments) ensure(portion === gross - grossAlready, "This group requires the entire remaining payout, not an instalment.");
    const fee = instalmentFee(gross, BigInt(entitlement.fee), grossAlready, fees, portion, policy);
    const actual = portion - fee;
    const id = await event(c, user, m, "payout", actual, { fee, date: date(cmd.date), relatedId: entitlement.id, reason: cmd.reason, cycleId: entitlement.cycle_id });
    // owner_locked tracks a retained lock after reversal, not the current payment threshold.
    await c.query("UPDATE ajo_entitlements SET owner_locked=false WHERE id=$1", [entitlement.id]);
    await completeCycles(c, group.id);
    return { id, effects: [`Gross portion ${formatMoney(portion)}; fee deduction ${formatMoney(fee)}; actual cash paid ${formatMoney(actual)}.`, `Remaining gross entitlement ${formatMoney(gross - grossAlready - portion)}.`, ...(outstanding ? [`Outstanding contributions ${formatMoney(outstanding)} remain owed. This does not verify bank cash availability.`] : [])] };
  }
  if (cmd.action === "reverse_payout" || cmd.action === "return_payout") {
    requirePermission(user, "reverse_payouts", group.id);
    const reason = requiredReason(cmd.reason);
    const original = await one(c, "SELECT * FROM ajo_events WHERE id=$1 AND member_id=$2 AND group_id=$3 AND kind='payout'", [cmd.relatedId, m.id, group.id]);
    const previousReturns = await rows(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE reversal_of=$1 AND kind='payout_return'", [original.id]);
    const previousReverse = (await rows(c, "SELECT id FROM ajo_events WHERE reversal_of=$1 AND kind='payout_reverse'", [original.id])).length > 0;
    ensure(!previousReverse, "This payout was already corrected as an erroneous record.", 409);
    const entitlement = await one(c, "SELECT * FROM ajo_entitlements WHERE id=$1", [original.related_id]);
    const returned = BigInt(previousReturns[0]!.amount);
    if (cmd.action === "reverse_payout") ensure(returned === 0n, "A payout with an actual return cannot be reversed as an error.");
    const returnedNow = cmd.action === "return_payout" ? money(cmd.amount) : BigInt(original.amount);
    ensure(returnedNow > 0n && returned + returnedNow <= BigInt(original.amount), "The recorded actual return exceeds the cash still outstanding for this payout.");
    const laterCycle = await rows(c, "SELECT id FROM ajo_cycles WHERE group_id=$1 AND created_at>(SELECT created_at FROM ajo_cycles WHERE id=$2)", [group.id, entitlement.cycle_id]);
    ensure(!laterCycle.length, "A later cycle exists. Resolve the cross-cycle effects before reopening this payout.");
    const id = await event(c, user, m, cmd.action === "reverse_payout" ? "payout_reverse" : "payout_return", returnedNow, { fee: cmd.action === "reverse_payout" ? BigInt(original.fee) : 0n, reason, relatedId: entitlement.id, reversalOf: original.id, date: date(cmd.date ?? today()), cycleId: original.cycle_id });
    await c.query("UPDATE ajo_entitlements SET owner_locked=$2 WHERE id=$1", [entitlement.id, entitlement.policy.reversalUnlock === "owner"]);
    await c.query("UPDATE ajo_cycles SET status='active' WHERE id=$1", [entitlement.cycle_id]);
    return { id, effects: [`${cmd.action === "return_payout" ? "Record the actual return of" : "Correct a payout recorded in error for"} ${formatMoney(returnedNow)}; preserve the original event.`, cmd.action === "reverse_payout" ? "This correction does not claim that real money was returned." : "Only confirm if the money was actually returned outside the app. Previously deducted organiser fees remain held; no fee refund is invented."] };
  }
  ensure(false, "Unsupported financial command.");
}
