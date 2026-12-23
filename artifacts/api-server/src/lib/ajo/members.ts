import { randomUUID } from "node:crypto";
import { rows, one, ensure, requireOwner, requirePermission, type Client, type User, type Row, type Command } from "./types";
import { date, today } from "./dates";
import { money, formatMoney } from "./money";
import { event, availableCredit, requiredReason, memberRecord } from "./records";
import { currentCycleOrNull, refreshCycle, completeCycles } from "./cycles";

async function addMember(c: Client, group: Row, cmd: Command) {
  ensure(cmd.member, "Enter the member's details.");
  const input = cmd.member, id = randomUUID(), personId = input.personId || randomUUID();
  ensure(input.name.trim(), "Enter the member's name.");
  if (input.personId) await one(c, "SELECT id FROM ajo_people WHERE id=$1", [input.personId]);
  else await c.query("INSERT INTO ajo_people (id,name,phone) VALUES ($1,$2,$3)", [personId, input.name.trim(), input.phone]);
  await c.query("INSERT INTO ajo_members (id,person_id,group_id,name,phone,notes,slot) VALUES ($1,$2,$3,$4,$5,$6,$7)", [id, personId, group.id, input.name.trim(), input.phone, input.notes, input.slot]);
  return one(c, "SELECT * FROM ajo_members WHERE id=$1", [id]);
}
export async function memberCommand(c: Client, user: User, group: Row, cmd: Command) {
  if (cmd.action === "add_member") {
    requirePermission(user, "manage_members", group.id);
    const m = await addMember(c, group, cmd);
    return { id: m.id, effects: [`Create independent membership for ${m.name}.`, "No contribution, payout or current-cycle enrolment is created. The owner reviews current-cycle joining separately when needed."] };
  }
  if (cmd.action === "bulk_add_members") {
    requirePermission(user, "manage_members", group.id);
    const inputs = cmd.members ?? [];
    ensure(inputs.length > 0 && inputs.length <= 200, "Add between 1 and 200 people.");
    for (const [index, input] of inputs.entries()) {
      ensure(input.name.trim().length > 0 && input.name.trim().length <= 120, `Person ${index + 1}: enter a name of 1 to 120 characters.`);
      ensure(input.phone.length <= 40, `Person ${index + 1}: phone number must be 40 characters or fewer.`);
      ensure(input.notes.length <= 2000, `Person ${index + 1}: note must be 2,000 characters or fewer.`);
      ensure(Number.isInteger(input.slot) && input.slot >= 1 && input.slot <= 366, `Person ${index + 1}: choose a collection number from 1 to 366.`);
    }
    const created = [];
    for (const input of inputs) {
      created.push(await addMember(c, group, {
        ...cmd,
        action: "add_member",
        member: { name: input.name.trim(), phone: input.phone.trim(), notes: input.notes.trim(), slot: input.slot },
      }));
    }
    return {
      id: randomUUID(),
      effects: [
        `Add ${created.length} people to ${group.name}.`,
        ...created.map(member => `${member.name} — collection number ${member.slot}.`),
        "No contributions, payouts or current-cycle enrolment are created. The owner reviews current-cycle joining separately when needed.",
      ],
    };
  }
  const m = await memberRecord(c, group.id, cmd.memberId);
  const cycle = await currentCycleOrNull(c, group.id);
  if (cmd.action === "update_member") {
    requirePermission(user, "manage_members", group.id);
    ensure(cmd.member, "Enter the member details.");
    ensure(cmd.member.personId == null || cmd.member.personId === m.person_id, "A membership's person identity cannot be replaced.");
    if (cmd.feeOverride != null || cmd.feePeriods != null) requireOwner(user);
    ensure(cmd.member.slot === m.slot, "Use the reviewed collection-number workflow to move a member.");
    await c.query("UPDATE ajo_members SET name=$2,phone=$3,notes=$4,fee_override=$5,fee_periods=$6 WHERE id=$1", [m.id, cmd.member.name.trim(), cmd.member.phone, cmd.member.notes, cmd.feeOverride ?? m.fee_override, cmd.feePeriods == null ? m.fee_periods : JSON.stringify(cmd.feePeriods)]);
    if (cmd.feeOverride != null) money(cmd.feeOverride, true);
    const effects = cycle ? await refreshCycle(c, group, cycle) : [];
    return { id: m.id, effects: [`Save ${m.name}'s membership details; preserve independent history.`, ...effects] };
  }
  if (cmd.action === "assign_slot") {
    requirePermission(user, "arrange_numbers", group.id);
    ensure(Number.isInteger(cmd.slot) && cmd.slot! >= 1 && cmd.slot! <= 366, "Choose a valid collection number.");
    await c.query("UPDATE ajo_members SET slot=$2 WHERE id=$1", [m.id, cmd.slot]);
    const effects = cycle ? await refreshCycle(c, group, cycle) : [];
    return { id: m.id, effects: [`Move ${m.name} from number ${m.slot} to ${cmd.slot}. Preserve the same entitlement and existing payments.`, ...effects] };
  }
  if (cmd.action === "suspend_member" || cmd.action === "reactivate_member") {
    if (cmd.action === "reactivate_member") requireOwner(user);
    else requirePermission(user, "manage_members", group.id);
    ensure(m.status !== "exited", "An exited membership cannot be silently reactivated. Review a new participation episode.");
    const reason = requiredReason(cmd.reason), status = cmd.action === "suspend_member" ? "suspended" : "active";
    await c.query("UPDATE ajo_members SET status=$2 WHERE id=$1", [m.id, status]);
    return { id: m.id, effects: [`${status === "suspended" ? "Suspend" : "Reactivate"} ${m.name}: ${reason}.`, "Keep scheduled contributions, debts, credit and history. Suspension blocks new payouts."] };
  }
  if (cmd.action === "join_cycle") {
    requireOwner(user);
    ensure(cycle && group.status === "active", "Choose an active cycle before enrolling a late joiner.");
    ensure(m.status === "active", "Only an active member can join the current cycle.");
    ensure(!(await rows(c, "SELECT id FROM ajo_entitlements WHERE cycle_id=$1 AND member_id=$2", [cycle.id, m.id])).length, "This member already participates in this cycle.");
    ensure(cmd.choice === "cycle_start" || cmd.choice === "joining_date", "Choose whether contributions start with the cycle or the joining date.");
    ensure(typeof cmd.requiresClearance === "boolean", "Choose whether overdue contributions must clear before collection.");
    const joining = date(cmd.date);
    ensure(joining >= cycle.contribution_dates[0] && joining <= cycle.collection_dates.at(-1) && joining <= today(), "Choose a joining date within this cycle, not in the future.");
    if (group.policy.feeKind !== "none" && group.policy.feeRecurrence === "period") ensure(cmd.feePeriods != null, "Explicitly choose this late joiner's recurring fee periods.");
    if (cmd.feeOverride != null) money(cmd.feeOverride, true);
    await c.query("UPDATE ajo_members SET contribution_start=$2,requires_clearance=$3,fee_periods=$4,fee_override=$5 WHERE id=$1", [m.id, cmd.choice === "cycle_start" ? cycle.contribution_dates[0] : joining, cmd.requiresClearance, cmd.feePeriods == null ? null : JSON.stringify(cmd.feePeriods), cmd.feeOverride ?? null]);
    const periods = (cycle.contribution_dates as string[]).filter(d => cmd.choice === "cycle_start" || d >= joining);
    ensure(periods.length, "No contribution periods remain; offer the next cycle.");
    for (const day of periods) await c.query("INSERT INTO ajo_obligations (id,group_id,cycle_id,member_id,due_date,original_date,amount,original_amount) VALUES ($1,$2,$3,$4,$5,$5,$6,$6)", [randomUUID(), group.id, cycle.id, m.id, day, group.amount]);
    const effects = await refreshCycle(c, group, cycle);
    return { id: m.id, effects: [`Owner-enrol ${m.name}: ${periods.length} reviewed contribution dates. Overdue-clearance requirement: ${cmd.requiresClearance ? "yes" : "no"}.`, ...effects] };
  }
  if (cmd.action === "exit_member") {
    requireOwner(user);
    const reason = requiredReason(cmd.reason);
    ensure(m.status !== "exited", "This membership has already exited.");
    ensure(typeof cmd.keepContributions === "boolean", "Explicitly decide whether future contributions remain owed.");
    const unsettledCredit = await availableCredit(c, m.id);
    ensure(unsettledCredit === 0n || cmd.choice === "keep_entitlement", "Settle unused credit before cancelling an unpaid recipient's entitlement. An approved refund alone is not an actual settlement.");
    const ents = await rows(c, "SELECT * FROM ajo_entitlements WHERE member_id=$1 AND NOT exited_settled ORDER BY collection_date DESC", [m.id]);
    const effects: string[] = [];
    for (const entitlement of ents) {
      const payment = await one(c, "SELECT COALESCE(SUM(CASE WHEN kind='payout' THEN amount ELSE -amount END),0) AS paid FROM ajo_events WHERE related_id=$1 AND kind IN ('payout','payout_reverse','payout_return')", [entitlement.id]);
      const paid = BigInt(payment.paid);
      const net = BigInt(entitlement.gross) - (entitlement.policy.feeCollection === "deduct" ? BigInt(entitlement.fee) : 0n);
      if (paid > 0n && paid < net) {
        ensure(cmd.choice === "keep_entitlement", "A partly paid departing member must retain the remaining entitlement.");
        effects.push(`Keep ${formatMoney(net - paid)} remaining entitlement. Departure will not falsely complete the cycle.`);
      } else if (paid === 0n && cmd.choice === "settled_exit") {
        const overdue = await rows(c, `SELECT o.id FROM ajo_obligations o WHERE member_id=$1 AND due_date <=$2 AND NOT waived AND amount>COALESCE((SELECT SUM(amount) FROM ajo_allocations WHERE obligation_id=o.id),0)`, [m.id, today()]);
        ensure(!overdue.length, "Review and settle or explicitly waive existing debt before approving a settled pre-payout exit.");
        const outstandingFees = await rows(c, `SELECT f.id FROM ajo_fees f WHERE member_id=$1 AND amount>COALESCE((SELECT SUM(amount) FROM ajo_events WHERE related_id=f.id AND kind='fee_receipt'),0)`, [m.id]);
        ensure(!outstandingFees.length, "Unpaid organiser fees must be settled before a pre-payout exit is complete.");
        await c.query("UPDATE ajo_entitlements SET exited_settled=true WHERE id=$1", [entitlement.id]);
        effects.push("Mark the approved pre-payout exit as exited and settled, not Collected.");
      } else if (paid === 0n) ensure(cmd.choice === "keep_entitlement", "Choose settled_exit or keep_entitlement explicitly.");
    }
    if (!cmd.keepContributions) {
      const funded = await rows(c, `SELECT o.id FROM ajo_obligations o WHERE member_id=$1 AND due_date>$2 AND EXISTS(SELECT 1 FROM ajo_allocations a WHERE a.obligation_id=o.id AND a.amount>0)`, [m.id, today()]);
      ensure(!funded.length, "Correct and settle already-funded future dates before cancelling future obligations.");
      await c.query("UPDATE ajo_obligations SET waived=true WHERE member_id=$1 AND due_date>$2", [m.id, today()]);
      effects.push("Cancel only reviewed future contributions; do not forgive existing arrears.");
    }
    await c.query("UPDATE ajo_members SET status='exited',notes=notes || $2 WHERE id=$1", [m.id, `\nOwner-approved departure: ${reason}`]);
    if (cycle) {
      const remaining = await rows(c, "SELECT id FROM ajo_entitlements WHERE cycle_id=$1 AND NOT exited_settled", [cycle.id]);
      if (remaining.length) effects.push(...await refreshCycle(c, group, cycle));
      await completeCycles(c, group.id);
    }
    return { id: m.id, effects: [`Approve ${m.name}'s departure with a preserved record and reason.`, ...effects, "No actual refund, transfer or automatic debt waiver is performed."] };
  }
  if (cmd.action === "transfer_member") {
    requireOwner(user);
    ensure(m.status === "exited", "Review and approve departure from the old group first.");
    ensure(cmd.targetGroupId && cmd.targetGroupId !== group.id, "Choose a different destination group.");
    const target = await one(c, "SELECT * FROM ajo_groups WHERE id=$1", [cmd.targetGroupId]);
    const newMember = await addMember(c, target, { ...cmd, member: { name: m.name, phone: m.phone, notes: m.notes, personId: m.person_id, slot: cmd.slot ?? 1 } });
    return { id: newMember.id, effects: [`Create a new independent membership in ${target.name}.`, "Leave all old money, debts, credit, history and remaining payout entitlement in the original group. Current-cycle enrolment requires a separate review."] };
  }
  if (cmd.action === "unlock_slot") {
    requireOwner(user);
    const reason = requiredReason(cmd.reason);
    const entitlement = await one(c, "SELECT * FROM ajo_entitlements WHERE id=$1 AND member_id=$2 AND group_id=$3", [cmd.relatedId, m.id, group.id]);
    const paid = await one(c, "SELECT COALESCE(SUM(CASE WHEN kind='payout' THEN amount ELSE -amount END),0) AS amount FROM ajo_events WHERE related_id=$1 AND kind IN ('payout','payout_reverse','payout_return')", [entitlement.id]);
    ensure(BigInt(paid.amount) === 0n, "The number cannot unlock while an unreversed payout remains.");
    await c.query("UPDATE ajo_entitlements SET owner_locked=false WHERE id=$1", [entitlement.id]);
    return { id: entitlement.id, effects: [`Owner unlocks the number after reviewing the reversals: ${reason}.`, "Original payout and correction records remain."] };
  }
  if (cmd.action === "credit_settlement") {
    requireOwner(user);
    const reason = requiredReason(cmd.reason), amount = money(cmd.amount), credit = await availableCredit(c, m.id);
    ensure(amount <= credit, "The decision exceeds unused credit.");
    ensure(cmd.choice === "carry" || cmd.choice === "refund", "Choose same-group carry-forward or external refund approval.");
    if (cmd.choice === "refund") {
      const source = await one(c, `SELECT e.id,e.amount
        -COALESCE((SELECT SUM(a.amount) FROM ajo_allocations a WHERE a.receipt_id=e.id),0)
        -COALESCE((SELECT SUM(r.amount) FROM ajo_events r WHERE r.related_id=e.id AND r.kind IN ('receipt_cancel','credit_carry','refund_approved')),0) AS free
        FROM ajo_events e WHERE e.id=$1 AND e.kind='receipt' AND e.member_id=$2 AND e.group_id=$3`, [cmd.relatedId, m.id, group.id]);
      ensure(amount <= BigInt(source.free), "The selected receipt does not have enough unused credit for a refund approval.");
      const id = await event(c, user, m, "refund_approved", amount, { reason, relatedId: cmd.relatedId, cycleId: cmd.cycleId });
      return { id, effects: [`Approve a proposed external refund of ${formatMoney(amount)}.`, "This is an approval, not money returned and not an external transfer. Record an actual refund separately after the return occurs."] };
    }
    const target = await one(c, "SELECT * FROM ajo_cycles WHERE id=$1 AND group_id=$2 AND status='active'", [cmd.cycleId, group.id]);
    const source = await one(c, "SELECT * FROM ajo_events WHERE id=$1 AND member_id=$2 AND group_id=$3 AND kind='receipt'", [cmd.relatedId, m.id, group.id]);
    ensure(source.cycle_id && source.cycle_id !== target.id, "Select a receipt from a previous cycle in the same group.");
    const previous = await one(c, "SELECT * FROM ajo_cycles WHERE id=$1", [source.cycle_id]);
    ensure(previous.status === "completed" && previous.number < target.number, "Carry-forward requires a completed earlier cycle and an existing next cycle.");
    const already = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE kind='credit_carry' AND related_id=$1 AND cycle_id=$2", [source.id, target.id]);
    const sourceFree = await one(c, `SELECT $2::bigint
      -COALESCE((SELECT SUM(amount) FROM ajo_allocations WHERE receipt_id=$1),0)
      -COALESCE((SELECT SUM(amount) FROM ajo_events WHERE related_id=$1 AND kind IN ('receipt_cancel','credit_carry','refund_approved')),0) AS amount`, [source.id, source.amount]);
    ensure(amount <= BigInt(sourceFree.amount), "The selected receipt does not have enough uncommitted credit for this carry decision.");
    const id = await event(c, user, m, "credit_carry", amount, { reason, relatedId: source.id, cycleId: target.id });
    return { id, effects: [`Authorise ${formatMoney(amount)} of existing credit for cycle ${target.number} in the same group.`, "No fresh income is recorded. Review and confirm its application to full contributions separately."] };
  }
  ensure(false, "Unsupported membership command.");
}
