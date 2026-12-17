import { randomUUID } from "node:crypto";
import { rows, one, ensure, type Client, type User, type Row } from "./types";
import { date, today } from "./dates";
import { money } from "./money";
export async function event(c: Client, user: User, member: Row, kind: string, amount: bigint, opts: { fee?: bigint; date?: string; reason?: string; relatedId?: string; reversalOf?: string; cycleId?: string | null; batchId?: string | null } = {}) {
  const id = randomUUID();
  const eventDate = date(opts.date ?? today());
  ensure(eventDate <= today(), "An actual money event cannot be dated in the future.");
  await c.query(`INSERT INTO ajo_events (id,group_id,member_id,cycle_id,kind,amount,fee,date,actor_id,reason,related_id,reversal_of,batch_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [id, member.group_id, member.id, opts.cycleId ?? null, kind, amount.toString(), (opts.fee ?? 0n).toString(), eventDate, user.id, opts.reason ?? "", opts.relatedId ?? "", opts.reversalOf ?? null, opts.batchId ?? null]);
  return id;
}
export async function availableCredit(c: Client, memberId: string) {
  const r = await one(c, `SELECT
    (SELECT COALESCE(SUM(CASE WHEN kind='receipt' THEN amount WHEN kind IN ('receipt_cancel','refund_approved') THEN -amount ELSE 0 END),0) FROM ajo_events WHERE member_id=$1)
    -(SELECT COALESCE(SUM(a.amount),0) FROM ajo_allocations a JOIN ajo_events e ON e.id=a.receipt_id WHERE e.member_id=$1)
    AS amount`, [memberId]);
  return BigInt(r.amount);
}
export async function allocateCredit(c: Client, user: User, member: Row, obligations: Row[], controlEvent: string) {
  const receipts = await rows(c, `SELECT e.id,e.cycle_id,e.amount
    -COALESCE((SELECT SUM(a.amount) FROM ajo_allocations a WHERE a.receipt_id=e.id),0)
    -COALESCE((SELECT SUM(r.amount) FROM ajo_events r WHERE r.related_id=e.id AND r.kind IN ('receipt_cancel','refund')),0)
    -COALESCE((SELECT SUM(a.amount-COALESCE((SELECT SUM(r.amount) FROM ajo_events r WHERE r.related_id=a.related_id AND r.kind='refund'),0))
      FROM ajo_events a WHERE a.related_id=e.id AND a.kind='refund_approved'),0) AS available
    FROM ajo_events e WHERE e.member_id=$1 AND e.kind='receipt' ORDER BY e.created_at,e.id`, [member.id]);
  let available = await availableCredit(c, member.id);
  for (const obligation of obligations) {
    const [coverage] = await rows(c, "SELECT COALESCE(SUM(amount),0) AS total FROM ajo_allocations WHERE obligation_id=$1", [obligation.id]);
    let required = BigInt(obligation.amount) - BigInt(coverage!.total);
    if (required <= 0n || obligation.waived) continue;
    if (required > available) break;
    let eligibleTotal = 0n;
    const usable: { receipt: Row; free: bigint }[] = [];
    for (const receipt of receipts) {
      let free = BigInt(receipt.available);
      const carried = await one(c, "SELECT COALESCE(SUM(amount),0) AS amount FROM ajo_events WHERE kind='credit_carry' AND related_id=$1", [receipt.id]);
      const carriedAmount = BigInt(carried.amount);
      if (receipt.cycle_id === obligation.cycle_id) {
        free = free > carriedAmount ? free - carriedAmount : 0n;
      } else {
        const carry = await one(c, `SELECT
          COALESCE((SELECT SUM(amount) FROM ajo_events WHERE kind='credit_carry' AND related_id=$1 AND cycle_id=$2),0)
          -COALESCE((SELECT SUM(a.amount) FROM ajo_allocations a JOIN ajo_obligations o ON o.id=a.obligation_id WHERE a.receipt_id=$1 AND o.cycle_id=$2),0) AS remaining`, [receipt.id, obligation.cycle_id]);
        const quota = BigInt(carry.remaining);
        free = free < quota ? free : quota;
      }
      if (free > 0n) { usable.push({ receipt, free }); eligibleTotal += free; }
    }
    if (eligibleTotal < required) break;
    for (const { receipt, free } of usable) {
      const take = free < required ? free : required;
      if (take <= 0n) continue;
      await c.query("INSERT INTO ajo_allocations (id,receipt_id,obligation_id,amount,actor_event_id) VALUES ($1,$2,$3,$4,$5)", [randomUUID(), receipt.id, obligation.id, take.toString(), controlEvent]);
      receipt.available = BigInt(receipt.available) - take;
      required -= take;
      available -= take;
      if (required === 0n) break;
    }
    ensure(required === 0n, "Credit changed; review the allocation again.", 409);
  }
}
export async function releaseAllocations(c: Client, allocationRows: Row[], controlEvent: string) {
  for (const allocation of allocationRows) {
    const previous = await rows(c, "SELECT id FROM ajo_allocations WHERE reversal_of=$1", [allocation.id]);
    ensure(!previous.length && BigInt(allocation.amount) > 0n, "Allocation has already been corrected.", 409);
    await c.query("INSERT INTO ajo_allocations (id,receipt_id,obligation_id,amount,reversal_of,actor_event_id) VALUES ($1,$2,$3,$4,$5,$6)",
      [randomUUID(), allocation.receipt_id, allocation.obligation_id, (-BigInt(allocation.amount)).toString(), allocation.id, controlEvent]);
  }
}
export async function memberRecord(c: Client, groupId: string, memberId?: string) {
  ensure(memberId, "Choose a member.");
  return one(c, "SELECT * FROM ajo_members WHERE id=$1 AND group_id=$2", [memberId, groupId]);
}
export async function activeCycle(c: Client, groupId: string) {
  return one(c, "SELECT * FROM ajo_cycles WHERE group_id=$1 AND status='active'", [groupId]);
}
export async function obligationsFor(c: Client, memberId: string, cycleId?: string, selected?: string[]) {
  const all = await rows(c, `SELECT o.*, COALESCE((SELECT SUM(a.amount) FROM ajo_allocations a WHERE a.obligation_id=o.id),0) AS covered FROM ajo_obligations o WHERE o.member_id=$1 AND ($2::text IS NULL OR o.cycle_id=$2) AND NOT o.waived ORDER BY o.due_date,o.id`, [memberId, cycleId ?? null]);
  const unpaid = all.filter(o => BigInt(o.covered) < BigInt(o.amount));
  if (selected) {
    ensure(new Set(selected).size === selected.length, "Do not select a date twice.");
    ensure(selected.every(id => unpaid.some(o => o.id === id)), "A selected date is no longer eligible. Review again.", 409);
    return unpaid.filter(o => selected.includes(o.id));
  }
  return unpaid;
}
export function requiredReason(value?: string) {
  ensure(typeof value === "string" && value.trim().length >= 3, "Enter a reason of at least three characters.");
  return value.trim();
}
export function positive(value?: string) { return money(value); }
