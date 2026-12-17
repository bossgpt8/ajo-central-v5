import { randomUUID } from "node:crypto";
import { rows, one, ensure, requireOwner, requirePermission, type Client, type User, type Row, type Command, type Group } from "./types";
import { validateGroup, refreshCycle, startCycle, currentCycleOrNull } from "./cycles";
import { date, today, shift, scheduleDates } from "./dates";
import { money, formatMoney } from "./money";
import { event, requiredReason, releaseAllocations, memberRecord } from "./records";

export async function groupCommand(c: Client, user: User, group: Row | null, cmd: Command) {
  if (cmd.action === "create_group") {
    requireOwner(user);
    ensure(cmd.group, "Enter the group details and explicit owner policies.");
    validateGroup(cmd.group);
    const id = randomUUID(), g = cmd.group;
    await c.query("INSERT INTO ajo_groups (id,name,description,amount,schedule,collection_dates,policy) VALUES ($1,$2,$3,$4,$5,$6,$7)", [id, g.name.trim(), g.description, g.amount, g.schedule, JSON.stringify(g.collectionDates), g.policy]);
    return { id, effects: [`Create draft group ${g.name}; contributions ${formatMoney(g.amount)}.`, "No cycle is activated and no money is received. Add members and review the entire cycle before starting."] };
  }
  ensure(group, "Choose a group.");
  const g = group, cycle = await currentCycleOrNull(c, g.id);
  if (cmd.action === "update_group") {
    requireOwner(user);
    ensure(cmd.group, "Enter the updated group details.");
    validateGroup(cmd.group);
    if (cycle) {
      ensure(cmd.group.amount === g.amount && JSON.stringify(cmd.group.schedule) === JSON.stringify(g.schedule) && JSON.stringify(cmd.group.collectionDates) === JSON.stringify(g.collection_dates), "Use the dated amount-change or pause workflow for an active cycle. Schedule edits are for the next cycle after completion.");
      const payments = await rows(c, "SELECT id FROM ajo_events WHERE cycle_id=$1 AND kind='payout'", [cycle.id]);
      if (payments.length) ensure(cmd.group.policy.lockAt === g.policy.lockAt && cmd.group.policy.reversalUnlock === g.policy.reversalUnlock, "Changing lock policy after payouts begin must not unlock existing recorded payouts. Keep the current lock settings for this cycle.");
    }
    const input = cmd.group;
    await c.query("UPDATE ajo_groups SET name=$2,description=$3,amount=$4,schedule=$5,collection_dates=$6,policy=$7 WHERE id=$1", [g.id, input.name.trim(), input.description, input.amount, input.schedule, JSON.stringify(input.collectionDates), input.policy]);
    const updated = await one(c, "SELECT * FROM ajo_groups WHERE id=$1", [g.id]);
    const effects = cycle ? await refreshCycle(c, updated, cycle) : [];
    return { id: g.id, effects: [`Save owner-reviewed settings for ${input.name}.`, ...effects] };
  }
  if (cmd.action === "delete_group") {
    requireOwner(user);
    ensure(g.status === "draft" && !(await rows(c, "SELECT id FROM ajo_members WHERE group_id=$1", [g.id])).length && !cycle, "Only an empty unused draft can be deleted. Archive groups with history.");
    await c.query("DELETE FROM ajo_groups WHERE id=$1", [g.id]);
    return { id: g.id, effects: [`Delete the empty draft ${g.name}. Financial or member history is never deleted.`] };
  }
  if (cmd.action === "close_group" || cmd.action === "archive_group") {
    requireOwner(user);
    ensure(!cycle, "Complete or properly settle the active cycle before closing or archiving.");
    await c.query("UPDATE ajo_groups SET status=$2 WHERE id=$1", [g.id, cmd.action === "close_group" ? "closed" : "archived"]);
    return { id: g.id, effects: ["Preserve all histories, outstanding contributions and unused credit. New payouts and contributions are blocked until a reviewed reopening."] };
  }
  if (cmd.action === "reopen_group") {
    requireOwner(user);
    ensure(g.status === "closed" && !cycle, "Only a closed, settled group can be reopened; archived groups require a separate owner review.");
    const reason = requiredReason(cmd.reason);
    await c.query("UPDATE ajo_groups SET status='active' WHERE id=$1", [g.id]);
    return { id: g.id, effects: [`Reopen ${g.name}: ${reason}.`, "No old contribution or payout record is changed. The owner must review and start the next cycle separately."] };
  }
  if (cmd.action === "start_cycle") {
    requireOwner(user);
    return { id: g.id, effects: await startCycle(c, g) };
  }
  if (cmd.action === "pause_group") {
    requireOwner(user);
    ensure(g.status === "active" && cycle, "Only an active group can be paused.");
    ensure(cmd.choice === "keep" || cmd.choice === "shift", "Choose whether dates stay or shift forward.");
    await c.query("UPDATE ajo_groups SET status='paused',pause_date=$2,pause_choice=$3 WHERE id=$1", [g.id, today(), cmd.choice]);
    return { id: g.id, effects: [cmd.choice === "keep" ? "Pause with dates unchanged: scheduled contributions continue becoming due." : "Pause with future dates to shift: review the exact forward shift before resuming.", "Actual incoming contributions, error corrections and approved actual refunds remain recordable. Block new payouts and cycle renewal."] };
  }
  if (cmd.action === "resume_group") {
    requireOwner(user);
    ensure(g.status === "paused" && cycle, "This group is not paused.");
    const effects: string[] = [];
    if (g.pause_choice === "shift") {
      ensure(Number.isInteger(cmd.shiftDays) && cmd.shiftDays! > 0, "Enter the positive number of days to shift future dates.");
      const boundary = g.pause_date;
       const contributions = (cycle.contribution_dates as string[]).map(d => d > boundary ? shift(d, cmd.shiftDays!) : d);
       const collections = (cycle.collection_dates as string[]).map(d => d > boundary ? shift(d, cmd.shiftDays!) : d);
      // Update in descending date order so the per-member date constraint remains valid.
       const obligations = await rows(c, "SELECT id,due_date FROM ajo_obligations WHERE cycle_id=$1 AND due_date >$2 ORDER BY due_date DESC", [cycle.id, boundary]);
      for (const o of obligations) {
        const next = shift(o.due_date, cmd.shiftDays!);
        await c.query("UPDATE ajo_obligations SET due_date=$2 WHERE id=$1", [o.id, next]);
        effects.push(`Contribution ${o.due_date} moves to ${next}; existing coverage stays attached.`);
      }
      await c.query("UPDATE ajo_cycles SET contribution_dates=$2,collection_dates=$3 WHERE id=$1", [cycle.id, JSON.stringify(contributions), JSON.stringify(collections)]);
       const ents = await rows(c, "SELECT * FROM ajo_entitlements WHERE cycle_id=$1 AND collection_date >$2", [cycle.id, boundary]);
      for (const e of ents) {
        const paid = await rows(c, "SELECT id FROM ajo_events WHERE related_id=$1 AND kind='payout'", [e.id]);
        ensure(!paid.length, "A paid collection date cannot be shifted. Choose a plan preserving paid recipients.");
        await c.query("UPDATE ajo_entitlements SET collection_date=$2 WHERE id=$1", [e.id, shift(e.collection_date, cmd.shiftDays!)]);
      }
      // Fees keep their original reviewed due dates; shifting them requires a separate policy review.
      effects.push("Existing debts and organiser-fee due dates stay unchanged; no extra contributions are created.");
    }
    await c.query("UPDATE ajo_groups SET status='active',pause_date=NULL,pause_choice=NULL WHERE id=$1", [g.id]);
    return { id: g.id, effects: ["Resume the group after owner review.", ...effects] };
  }
  if (cmd.action === "change_amount" || cmd.action === "adjust_obligation" || cmd.action === "waive_debt") {
    requireOwner(user);
    const reason = requiredReason(cmd.reason);
    ensure(cycle || cmd.action !== "change_amount", "There is no active cycle.");
    const targets = cmd.action === "change_amount" ? await rows(c, "SELECT * FROM ajo_obligations WHERE cycle_id=$1 AND due_date >=$2 AND NOT waived ORDER BY due_date", [cycle!.id, date(cmd.effectiveDate)]) : await rows(c, "SELECT * FROM ajo_obligations WHERE id=$1 AND group_id=$2", [cmd.relatedId, g.id]);
    ensure(targets.length, "No affected obligations.");
    const effects: string[] = [];
    if (cmd.action === "change_amount") {
      ensure(date(cmd.effectiveDate) > today(), "A prospective amount change must start on a future date.");
      ensure(cmd.choice === "keep" || cmd.choice === "adjust", "Choose whether prepaid future dates keep coverage or are adjusted.");
    }
    for (const o of targets) {
      const member = await memberRecord(c, g.id, o.member_id);
      const coverage = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_allocations WHERE obligation_id=$1", [o.id]);
      const covered = BigInt(coverage.amount);
      if (cmd.action === "change_amount" && covered > 0n && cmd.choice === "keep") continue;
      const expected = cmd.action === "waive_debt" ? 0n : money(cmd.amount);
      const old = BigInt(o.amount);
      const id = await event(c, user, member, cmd.action === "waive_debt" ? "debt_waiver" : "amount_adjustment", expected - old, { reason, relatedId: o.id, cycleId: o.cycle_id });
      if (cmd.action === "waive_debt") {
        ensure(covered === 0n, "Release existing coverage before waiving an obligation.");
        await c.query("UPDATE ajo_obligations SET waived=true WHERE id=$1", [o.id]);
      } else {
        if (covered > expected) {
          const allocations = await rows(c, "SELECT a.* FROM ajo_allocations a WHERE a.obligation_id=$1 AND a.amount>0 AND NOT EXISTS(SELECT 1 FROM ajo_allocations r WHERE r.reversal_of=a.id)", [o.id]);
          await releaseAllocations(c, allocations, id);
          let left = expected;
          for (const a of allocations) {
            const take = BigInt(a.amount) < left ? BigInt(a.amount) : left;
            if (take > 0n) await c.query("INSERT INTO ajo_allocations (id,receipt_id,obligation_id,amount,actor_event_id) VALUES ($1,$2,$3,$4,$5)", [randomUUID(), a.receipt_id, o.id, take.toString(), id]);
            left -= take;
          }
        }
        await c.query("UPDATE ajo_obligations SET amount=$2 WHERE id=$1", [o.id, expected.toString()]);
      }
      effects.push(`${member.name}, ${o.due_date}: ${formatMoney(old)} → ${formatMoney(expected)}. ${covered > expected ? `${formatMoney(covered - expected)} released as credit.` : covered > 0n && covered < expected ? `${formatMoney(expected - covered)} top-up required; not fully paid.` : "Original receipts remain."}`);
    }
    if (cmd.action === "change_amount") await c.query("UPDATE ajo_groups SET amount=$2 WHERE id=$1", [g.id, money(cmd.amount).toString()]);
    const targetCycles = [...new Set(targets.map(o => o.cycle_id))];
    for (const cycleId of targetCycles) {
      const affectedCycle = await one(c, "SELECT * FROM ajo_cycles WHERE id=$1", [cycleId]);
      effects.push(...await refreshCycle(c, await one(c, "SELECT * FROM ajo_groups WHERE id=$1", [g.id]), affectedCycle));
    }
    return { id: targets[0]!.id, effects };
  }
  ensure(false, "Unsupported group command.");
}
