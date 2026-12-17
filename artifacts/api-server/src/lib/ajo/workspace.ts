import { rows, can, type Client, type User, type Workspace } from "./types";
import { today } from "./dates";
import { sum } from "./money";

export const defaultSettings = {
  businessName: "AJO CENTRAL", currency: "NGN", timezone: "Africa/Lagos",
  contributionMessage: "Hello {name}, your contribution of {amount} for {date} is due. Thank you.",
  payoutMessage: "Hello {name}, your collection of {amount} is scheduled for {date}.",
};
export async function initialise(c: Client) {
  await c.query("INSERT INTO ajo_settings (id,settings) VALUES ('business',$1) ON CONFLICT DO NOTHING", [defaultSettings]);
}
export async function workspace(c: Client, user: User): Promise<Workspace> {
  const scope = user.role === "owner" ? null : user.groupIds;
  const groups = await rows(c, `SELECT id,name,description,amount::text,schedule,collection_dates AS "collectionDates",policy,status,revision,created_at AS "createdAt" FROM ajo_groups WHERE ($1::text[] IS NULL OR id=ANY($1)) ORDER BY created_at DESC`, [scope]);
  const ids = groups.map(g => g.id);
  const members = await rows(c, `SELECT m.id,m.group_id AS "groupId",m.person_id AS "personId",m.name,m.phone,m.notes,m.slot,m.status,m.requires_clearance AS "requiresClearance",m.joined_at AS "joinedAt",
    ((SELECT COALESCE(SUM(CASE WHEN kind='receipt' THEN amount WHEN kind IN ('receipt_cancel','refund_approved') THEN -amount ELSE 0 END),0) FROM ajo_events e WHERE e.member_id=m.id)
      -(SELECT COALESCE(SUM(a.amount),0) FROM ajo_allocations a JOIN ajo_events e ON e.id=a.receipt_id WHERE e.member_id=m.id))::text AS credit
    FROM ajo_members m WHERE m.group_id=ANY($1) ORDER BY m.name`, [ids]);
  const cycles = await rows(c, `SELECT id,group_id AS "groupId",number,status,contribution_dates AS "contributionDates",collection_dates AS "collectionDates",created_at AS "createdAt" FROM ajo_cycles WHERE group_id=ANY($1) ORDER BY number DESC`, [ids]);
  const obligations = await rows(c, `SELECT o.id,o.group_id AS "groupId",o.cycle_id AS "cycleId",o.member_id AS "memberId",o.due_date::text AS "dueDate",o.amount::text,
    COALESCE(SUM(a.amount),0)::text AS covered,
    CASE WHEN o.waived THEN 'waived' WHEN COALESCE(SUM(a.amount),0)>=o.amount THEN 'paid' WHEN COALESCE(SUM(a.amount),0)>0 THEN 'held' ELSE 'unpaid' END AS status
    FROM ajo_obligations o LEFT JOIN ajo_allocations a ON a.obligation_id=o.id WHERE o.group_id=ANY($1) GROUP BY o.id ORDER BY o.due_date,o.id`, [ids]);
  const entitlements = await rows(c, `SELECT t.id,t.group_id AS "groupId",t.cycle_id AS "cycleId",t.member_id AS "memberId",t.slot,t.collection_date::text AS "collectionDate",t.gross::text,t.fee::text,
    (t.gross-CASE WHEN t.policy->>'feeCollection'='deduct' THEN t.fee ELSE 0 END)::text AS net,
    COALESCE(SUM(CASE WHEN e.kind='payout' THEN e.amount WHEN e.kind IN ('payout_reverse','payout_return') THEN -e.amount ELSE 0 END),0)::text AS paid,
    COALESCE(SUM(CASE WHEN e.kind='payout' THEN e.fee WHEN e.kind IN ('payout_reverse','payout_return') THEN -e.fee ELSE 0 END),0)::text AS "feeDeducted",
    t.owner_locked AS locked,
    CASE WHEN t.exited_settled THEN 'exited_settled' ELSE 'pending' END AS status
    FROM ajo_entitlements t LEFT JOIN ajo_events e ON e.related_id=t.id
    WHERE t.group_id=ANY($1) GROUP BY t.id ORDER BY t.collection_date,t.slot`, [ids]);
  for (const t of entitlements) {
    const group = groups.find(g => g.id === t.groupId)!;
    const paid = BigInt(t.paid), net = BigInt(t.net);
    const [raw] = await rows(c, "SELECT policy FROM ajo_entitlements WHERE id=$1", [t.id]);
    const policy = raw?.policy ?? group.policy;
    t.locked = t.locked || (policy.lockAt === "first" ? paid > 0n : paid >= net);
    if (t.status !== "exited_settled") t.status = paid >= net ? "paid" : paid > 0n ? "partly_paid" : "pending";
  }
  const events = await rows(c, `SELECT e.id,e.group_id AS "groupId",e.member_id AS "memberId",COALESCE(e.cycle_id,'') AS "cycleId",e.kind,e.amount::text,e.fee::text,e.date::text,u.name AS actor,e.reason,e.related_id AS "relatedId",
    CASE WHEN e.kind='payout' THEN
      EXISTS(SELECT 1 FROM ajo_events r WHERE r.reversal_of=e.id AND r.kind='payout_reverse') OR
      COALESCE((SELECT SUM(r.amount) FROM ajo_events r WHERE r.reversal_of=e.id AND r.kind='payout_return'),0)>=e.amount
    ELSE EXISTS(SELECT 1 FROM ajo_events r WHERE r.reversal_of=e.id) END AS reversed,
    COALESCE(e.batch_id,'') AS "batchId", COALESCE(e.reversal_of,'') AS "reversalOf", e.created_at AS "createdAt"
    FROM ajo_events e JOIN ajo_users u ON u.id=e.actor_id WHERE e.group_id=ANY($1) ORDER BY e.created_at DESC`, [ids]);
  const allocations = await rows(c, `SELECT a.id,o.group_id AS "groupId",a.receipt_id AS "receiptId",a.obligation_id AS "obligationId",o.member_id AS "memberId",a.amount::text,
    (a.reversal_of IS NOT NULL OR EXISTS(SELECT 1 FROM ajo_allocations r WHERE r.reversal_of=a.id)) AS reversed
    FROM ajo_allocations a JOIN ajo_obligations o ON o.id=a.obligation_id WHERE o.group_id=ANY($1)`, [ids]);
  const fees = await rows(c, `SELECT f.id,f.group_id AS "groupId",f.cycle_id AS "cycleId",f.member_id AS "memberId",f.due_date::text AS "dueDate",f.amount::text,
    COALESCE(SUM(CASE WHEN e.kind='fee_receipt' THEN e.amount ELSE 0 END),0)::text AS paid
    FROM ajo_fees f LEFT JOIN ajo_events e ON e.related_id=f.id WHERE f.group_id=ANY($1) GROUP BY f.id ORDER BY f.due_date`, [ids]);
  const activity = can(user, "view_activity") ? await rows(c, `SELECT a.id,a.group_id AS "groupId",u.name AS actor,a.action,a.reason,a.before,a.after,a.created_at AS "createdAt" FROM ajo_audit a JOIN ajo_users u ON u.id=a.actor_id WHERE (a.group_id=ANY($1) OR ($2 AND a.group_id='')) ORDER BY a.created_at DESC LIMIT 2000`, [ids, user.role === "owner"]) : [];
  const administrators = can(user, "manage_staff") ? await rows(c, `SELECT id,name,email,role,status,permissions,group_ids AS "groupIds" FROM ajo_users ORDER BY name`) : [];
  if (user.role !== "owner") {
    // Delegates can manage only users whose complete scope and grants they hold.
    for (let i = administrators.length - 1; i >= 0; i--) {
      const a = administrators[i]!;
      if (a.role === "owner" || !a.groupIds.every((id: string) => user.groupIds.includes(id)) || !a.permissions.every((p: string) => user.permissions.includes(p))) administrators.splice(i, 1);
    }
  }
  const [setting] = await rows(c, "SELECT settings FROM ajo_settings WHERE id='business'");
  const current = today();
  const netEvents = (positive: string, negative: string[]) => sum(events.filter(e => e.kind === positive).map(e => e.amount)) - sum(events.filter(e => negative.includes(e.kind)).map(e => e.amount));
  const summary = {
    expected: sum(obligations.filter(o => o.status !== "waived").map(o => o.amount)).toString(),
    received: netEvents("receipt", ["receipt_cancel", "refund"]).toString(),
    coverage: sum(obligations.map(o => o.covered)).toString(),
    overdue: sum(obligations.filter(o => o.dueDate < current && o.status !== "waived").map(o => (BigInt(o.amount) - BigInt(o.covered)).toString())).toString(),
    credit: sum(members.map(m => m.credit)).toString(),
    payouts: netEvents("payout", ["payout_reverse", "payout_return"]).toString(),
    pendingPayouts: sum(entitlements.filter(t => t.status !== "exited_settled").map(t => (BigInt(t.net) - BigInt(t.paid)).toString())).toString(),
    feesReceived: (netEvents("fee_receipt", []) + sum(entitlements.map(t => t.feeDeducted))).toString(),
  };
  const result = { user, today: current, summary, groups, members, cycles, obligations, entitlements, events, allocations, fees, activity, administrators, settings: setting?.settings ?? defaultSettings };
  // pg emits timestamps as Date; the wire contract uses ISO strings.
  return JSON.parse(JSON.stringify(result)) as Workspace;
}
