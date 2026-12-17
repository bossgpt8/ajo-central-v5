import { randomUUID } from "node:crypto";
import { rows, one, ensure, type Client, type Row, type Group, type Policy } from "./types";
import { uniqueDates, scheduleDates, today } from "./dates";
import { money, sum, totalFee, formatMoney } from "./money";

export function validateGroup(input: Omit<Group, "id" | "status" | "revision" | "createdAt">) {
  ensure(input.name.trim(), "Enter a group name.");
  money(input.amount);
  const contributions = scheduleDates(input.schedule);
  const collections = input.collectionDates.length ? uniqueDates(input.collectionDates) : contributions;
  ensure(contributions[0]! <= collections[0]! && contributions.at(-1)! <= collections.at(-1)!, "Collection dates must cover every contribution period.");
  const policy = input.policy;
  ensure(policy.rounding && policy.equality && policy.allocation && policy.lockAt && policy.reversalUnlock, "The owner must explicitly choose all group policies.");
  money(policy.feeValue, true);
  if (policy.feeKind !== "none" && policy.feeDueRule === "custom") uniqueDates([policy.feeDueDate]);
  return { contributions, collections };
}
export async function refreshCycle(c: Client, group: Row, cycle: Row) {
  const obligations = await rows(c, "SELECT * FROM ajo_obligations WHERE cycle_id=$1 ORDER BY due_date", [cycle.id]);
  const existing = await rows(c, "SELECT * FROM ajo_entitlements WHERE cycle_id=$1", [cycle.id]);
  const memberIds = [...new Set(obligations.map(o => o.member_id))];
  const members = await rows(c, "SELECT *,to_char(joined_at AT TIME ZONE 'Africa/Lagos','YYYY-MM-DD') AS joined_date FROM ajo_members WHERE id=ANY($1) ORDER BY slot,id", [memberIds]);
  const recipients = members.filter(m => m.status !== "exited" || existing.some(t => t.member_id === m.id && !t.exited_settled));
  const collections: string[] = cycle.collection_dates;
  ensure(recipients.length > 0, "A cycle needs at least one recipient.");
  ensure(recipients.every(m => m.slot >= 1 && m.slot <= collections.length), "Every member needs a collection number within the planned dates.");
  const plan: { member: Row; gross: bigint; fee: bigint; dates: string[]; existing?: Row }[] = [];
  let previous = "";
  for (let index = 0; index < collections.length; index++) {
    const day = collections[index]!;
    const periods = (cycle.contribution_dates as string[]).filter(d => d > previous && d <= day);
    ensure(periods.length > 0, "Each collection turn must map to contribution periods exactly once. Review the dates.");
    const slotMembers = recipients.filter(m => m.slot === index + 1);
    ensure(slotMembers.length > 0, `Collection number ${index + 1} has no recipient. Adjust the plan.`);
    const pot = sum(obligations.filter(o => !o.waived && o.due_date > previous && o.due_date <= day).map(o => o.amount));
    ensure(pot > 0n && pot % BigInt(slotMembers.length) === 0n, `Expected pot for collection ${index + 1} cannot split exactly equally. Adjust the plan.`);
    const gross = pot / BigInt(slotMembers.length);
    for (const member of slotMembers) {
      const feePeriods: string[] = member.fee_periods ?? cycle.contribution_dates;
      ensure(feePeriods.every(d => (cycle.contribution_dates as string[]).includes(d)), "Fee periods must belong to this cycle.");
      const fee = totalFee(gross, group.policy as Policy, feePeriods.length, member.fee_override);
      const before = existing.find(t => t.member_id === member.id);
      if (before) {
        const payments = await rows(c, "SELECT id FROM ajo_events WHERE related_id=$1 AND kind='payout'", [before.id]);
        if (payments.length) {
          ensure(BigInt(before.gross) === gross && BigInt(before.fee) === fee, "This change alters an already paid or partly paid entitlement. Review a different plan.");
          const effective = await one(c, "SELECT COALESCE(SUM(CASE WHEN kind='payout' THEN amount ELSE -amount END),0) AS paid FROM ajo_events WHERE related_id=$1 AND kind IN ('payout','payout_reverse','payout_return')", [before.id]);
          const net = BigInt(before.gross) - (before.policy.feeCollection === "deduct" ? BigInt(before.fee) : 0n);
          const locked = before.owner_locked || (before.policy.lockAt === "first" ? BigInt(effective.paid) > 0n : BigInt(effective.paid) >= net);
          if (locked) ensure(before.collection_date === day && before.slot === member.slot, "This recipient's collection number is locked by recorded payouts.");
        }
      }
      plan.push({ member, gross, fee, dates: feePeriods, existing: before });
    }
    previous = day;
  }
  ensure((cycle.contribution_dates as string[]).every(d => d <= previous), "The final funding window is incomplete.");
  const compare = (p: typeof plan[number]) => group.policy.equality === "after_fees" ? p.gross - p.fee : p.gross;
  ensure(plan.every(p => compare(p) === compare(plan[0]!)), "This plan would give members unequal payouts. Adjust the contribution amounts, fee exceptions, sharing arrangement or dates.");
  for (const p of plan) {
    const id = p.existing?.id ?? randomUUID();
    if (p.existing) {
      await c.query("UPDATE ajo_entitlements SET slot=$2,collection_date=$3,gross=$4,fee=$5,policy=$6 WHERE id=$1", [id, p.member.slot, collections[p.member.slot - 1], p.gross.toString(), p.fee.toString(), group.policy]);
    } else {
      await c.query("INSERT INTO ajo_entitlements (id,group_id,cycle_id,member_id,slot,collection_date,gross,fee,policy) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [id, group.id, cycle.id, p.member.id, p.member.slot, collections[p.member.slot - 1], p.gross.toString(), p.fee.toString(), group.policy]);
    }
    const oldFees = await rows(c, "SELECT * FROM ajo_fees WHERE cycle_id=$1 AND member_id=$2 ORDER BY due_date,id", [cycle.id, p.member.id]);
    const paidFees = await rows(c, "SELECT e.id FROM ajo_events e JOIN ajo_fees f ON f.id=e.related_id WHERE f.cycle_id=$1 AND f.member_id=$2", [cycle.id, p.member.id]);
    if (paidFees.length) {
      ensure(sum(oldFees.map(f => f.amount)) === (group.policy.feeCollection === "separate" ? p.fee : 0n), "This change would reinterpret already collected fees.");
      continue;
    }
    // Unpaid fee rows have no financial history and may be regenerated during the reviewed plan.
    await c.query("DELETE FROM ajo_fees WHERE cycle_id=$1 AND member_id=$2", [cycle.id, p.member.id]);
    if (group.policy.feeCollection === "separate" && p.fee > 0n) {
      const chargeDates = group.policy.feeRecurrence === "period" ? p.dates : [p.dates[0] ?? cycle.contribution_dates[0]];
      ensure(chargeDates.length > 0, "Choose the late joiner's fee periods or a zero-fee exception.");
      let left = p.fee;
      for (let i = 0; i < chargeDates.length; i++) {
        const portion = i === chargeDates.length - 1 ? left : p.fee / BigInt(chargeDates.length);
        left -= portion;
        const due = group.policy.feeDueRule === "custom" ? group.policy.feeDueDate : group.policy.feeDueRule === "collection" ? collections[p.member.slot - 1] : group.policy.feeDueRule === "joining" ? p.member.joined_date : chargeDates[i];
        await c.query("INSERT INTO ajo_fees (id,group_id,cycle_id,member_id,due_date,amount) VALUES ($1,$2,$3,$4,$5,$6)", [randomUUID(), group.id, cycle.id, p.member.id, due, portion.toString()]);
      }
    }
  }
  return plan.map(p => `${p.member.name}: expected ${formatMoney(p.gross)}, total fees ${formatMoney(p.fee)}, after all fees ${formatMoney(p.gross - p.fee)}.`);
}
export async function startCycle(c: Client, group: Row) {
  ensure(group.status === "draft" || group.status === "active", "Only a draft or active group can start a reviewed cycle.");
  const active = await rows(c, "SELECT id FROM ajo_cycles WHERE group_id=$1 AND status='active'", [group.id]);
  ensure(!active.length, "Finish the current cycle before starting another.");
  const dates = validateGroup({ ...group, collectionDates: group.collection_dates } as Group);
  const members = await rows(c, "SELECT * FROM ajo_members WHERE group_id=$1 AND status='active'", [group.id]);
  ensure(members.length, "Add the cycle's members before starting.");
  const [numberRow] = await rows(c, "SELECT COALESCE(MAX(number),0)+1 AS number FROM ajo_cycles WHERE group_id=$1", [group.id]);
  const cycle = { id: randomUUID(), group_id: group.id, number: numberRow!.number, contribution_dates: dates.contributions, collection_dates: dates.collections, policy: group.policy };
  await c.query("INSERT INTO ajo_cycles (id,group_id,number,contribution_dates,collection_dates,policy) VALUES ($1,$2,$3,$4,$5,$6)", [cycle.id, group.id, cycle.number, JSON.stringify(dates.contributions), JSON.stringify(dates.collections), group.policy]);
  for (const member of members) {
    for (const d of dates.contributions) await c.query("INSERT INTO ajo_obligations (id,group_id,cycle_id,member_id,due_date,original_date,amount,original_amount) VALUES ($1,$2,$3,$4,$5,$5,$6,$6)", [randomUUID(), group.id, cycle.id, member.id, d, group.amount]);
  }
  const effects = await refreshCycle(c, group, cycle);
  await c.query("UPDATE ajo_groups SET status='active' WHERE id=$1", [group.id]);
  return [`Start cycle ${cycle.number}; ${dates.contributions.length} contribution periods and ${dates.collections.length} collection turns.`, ...effects, "Old debts and unused credit remain unchanged."];
}
export async function completeCycles(c: Client, groupId: string) {
  const cycles = await rows(c, "SELECT id FROM ajo_cycles WHERE group_id=$1 AND status='active'", [groupId]);
  for (const cycle of cycles) {
    const pending = await rows(c, `SELECT t.id FROM ajo_entitlements t WHERE t.cycle_id=$1 AND NOT t.exited_settled AND
      COALESCE((SELECT SUM(CASE WHEN kind='payout' THEN amount WHEN kind IN ('payout_reverse','payout_return') THEN -amount ELSE 0 END) FROM ajo_events e WHERE e.related_id=t.id),0)
      < t.gross - CASE WHEN t.policy->>'feeCollection'='deduct' THEN t.fee ELSE 0 END`, [cycle.id]);
    if (!pending.length) await c.query("UPDATE ajo_cycles SET status='completed' WHERE id=$1", [cycle.id]);
  }
}
export async function currentCycleOrNull(c: Client, groupId: string) {
  return (await rows(c, "SELECT * FROM ajo_cycles WHERE group_id=$1 AND status='active'", [groupId]))[0];
}
