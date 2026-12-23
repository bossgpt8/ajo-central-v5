import assert from "node:assert/strict";
import { test, after } from "node:test";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { rounded, instalmentFee, totalFee } from "../src/lib/ajo/money";
import { scheduleDates } from "../src/lib/ajo/dates";
import { command } from "../src/lib/ajo/engine";
import { resolveFirebaseAccount } from "../src/lib/ajo/auth";
import { workspace, initialise } from "../src/lib/ajo/workspace";
import { one, type Command, type Policy, type User } from "../src/lib/ajo/types";

const policy: Policy = {
  equality: "before_fees", feeKind: "none", feeValue: "0", feeCollection: "deduct", feeRecurrence: "cycle", rounding: "nearest_half_up",
  feeInstalments: "proportional", feeDueRule: "collection", feeDueDate: "", blockOverdueFees: false, allocation: "oldest", instalments: true, lockAt: "first", reversalUnlock: "zero",
};
test("fee rounding and cumulative allocation conserve every kobo", () => {
  assert.equal(rounded(15015n, 10n, "nearest_half_up"), 1502n);
  assert.equal(rounded(15015n, 10n, "floor"), 1501n);
  assert.equal(rounded(15015n, 10n, "ceil"), 1502n);
  const p = { ...policy, feeKind: "fixed" as const, feeValue: "101" };
  assert.equal(totalFee(10000n, p, 4), 101n);
  let gross = 0n, fees = 0n;
  for (const portion of [3333n, 3333n, 3334n]) {
    const fee = instalmentFee(10000n, 101n, gross, fees, portion, p);
    gross += portion; fees += fee;
  }
  assert.equal(fees, 101n);
  assert.throws(() => instalmentFee(10000n, 500n, 0n, 0n, 500n, { ...p, feeInstalments: "first" }), /positive cash/);
});
test("monthly anchors, explicit dates and calendar validation", () => {
  assert.deepEqual(scheduleDates({ kind: "monthly", startDate: "2028-01-31", interval: 1, count: 3, dates: [] }), ["2028-01-31", "2028-02-29", "2028-03-31"]);
  assert.throws(() => scheduleDates({ kind: "custom", startDate: "", interval: 1, count: 2, dates: ["2028-06-01", "2028-06-01"] }), /Duplicate/);
});
test("database-backed commands preserve money, permissions, previews, corrections and history", async () => {
  const c = await pool.connect();
  const previousOwnerEmail = process.env.AJO_OWNER_EMAIL;
  await c.query("BEGIN");
  try {
    await initialise(c);
    const user: User = { id: randomUUID(), name: "Isolated test owner", email: `${randomUUID()}@example.test`, role: "owner", status: "active", permissions: [], groupIds: [] };
    await c.query("INSERT INTO ajo_users (id,name,email,role,status) VALUES ($1,$2,$3,'owner','active')", [user.id, user.name, user.email]);
    process.env.AJO_OWNER_EMAIL = user.email;
    await c.query("UPDATE ajo_users SET status='invited' WHERE id=$1", [user.id]);
    await c.query("UPDATE ajo_settings SET owner_bootstrapped=$1 WHERE id='business'", [user.id]);
    const ownerIdentity = randomUUID();
    const ownerResolution = await resolveFirebaseAccount(c, ownerIdentity, user.email);
    assert.equal(ownerResolution.kind, "active");
    if (ownerResolution.kind === "active") assert.equal(ownerResolution.user.id, user.id);
    const ownerLink = await one(c, "SELECT identity_id,status FROM ajo_users WHERE id=$1", [user.id]);
    assert.equal(ownerLink.identity_id, ownerIdentity, "only the nominated, bootstrapped owner can claim without approval");
    assert.equal(ownerLink.status, "active");
    await assert.rejects(
      resolveFirebaseAccount(c, randomUUID(), "not-invited@example.test"),
      /not been invited/,
    );
    async function apply(input: Omit<Command, "idempotencyKey">) {
      const cmd: Command = { ...input, idempotencyKey: randomUUID() };
      const preview = await command(c, user, cmd, true);
      const result = await command(c, user, { ...cmd, previewId: preview.previewId, acknowledgement: true }, false);
      return { result, preview, cmd: { ...cmd, previewId: preview.previewId, acknowledgement: true } };
    }
    async function rejected(work: () => Promise<unknown>, expression: RegExp) {
      await c.query("SAVEPOINT rejected_case");
      await assert.rejects(work, expression);
      await c.query("ROLLBACK TO SAVEPOINT rejected_case");
    }
    const invitedEmail = `${randomUUID()}@example.test`;
    const invitedId = (await apply({
      action: "invite_staff",
      staff: {
        id: "", name: "Firebase invite", email: invitedEmail, role: "staff",
        status: "invited", permissions: [], groupIds: [],
      },
    })).result.id;
    const firebaseIdentity = randomUUID();
    assert.equal((await resolveFirebaseAccount(c, firebaseIdentity, invitedEmail)).kind, "pending");
    await assert.rejects(
      resolveFirebaseAccount(c, randomUUID(), invitedEmail),
      /already waiting for owner approval/,
    );
    const pendingAccount = await one(c, "SELECT pending_identity_id FROM ajo_users WHERE id=$1", [invitedId]);
    assert.equal(pendingAccount.pending_identity_id, firebaseIdentity);
    await apply({
      action: "approve_firebase_link",
      targetUserId: invitedId,
      reason: "Verified invited email",
    });
    let linkedAccount = await one(c, "SELECT identity_id,status,pending_identity_id FROM ajo_users WHERE id=$1", [invitedId]);
    assert.equal(linkedAccount.identity_id, firebaseIdentity);
    assert.equal(linkedAccount.status, "active");
    assert.equal(linkedAccount.pending_identity_id, null);

    const rejectedId = (await apply({
      action: "invite_staff",
      staff: {
        id: "", name: "Rejected Firebase invite", email: `${randomUUID()}@example.test`, role: "staff",
        status: "invited", permissions: [], groupIds: [],
      },
    })).result.id;
    await c.query(
      "UPDATE ajo_users SET pending_identity_id=$2,identity_link_requested_at=NOW() WHERE id=$1",
      [rejectedId, randomUUID()],
    );
    const adminId = randomUUID();
    await c.query(
      "INSERT INTO ajo_users (id,name,email,role,status,permissions,group_ids) VALUES ($1,'Limited admin',$2,'admin','active',$3,'{}')",
      [adminId, `${randomUUID()}@example.test`, ["manage_staff"]],
    );
    const nonOwner: User = { ...user, id: adminId, role: "admin", permissions: ["manage_staff"], groupIds: [] };
    await rejected(
      () => command(c, nonOwner, { action: "reject_firebase_link", targetUserId: rejectedId, reason: "Not approved", idempotencyKey: randomUUID() }, true),
      /owner/,
    );
    await apply({ action: "reject_firebase_link", targetUserId: rejectedId, reason: "Not approved" });
    linkedAccount = await one(c, "SELECT identity_id,status,pending_identity_id FROM ajo_users WHERE id=$1", [rejectedId]);
    assert.equal(linkedAccount.identity_id, null);
    assert.equal(linkedAccount.status, "invited");
    assert.equal(linkedAccount.pending_identity_id, null);

    const group = (await apply({ action: "create_group", group: { name: "Isolated integrity test", description: "Rolled back after test", amount: "200000", schedule: { kind: "daily", startDate: "2026-01-01", count: 2, interval: 1, dates: [] }, collectionDates: [], policy } })).result.id;
    const m1 = (await apply({ action: "add_member", groupId: group, member: { name: "Member one", phone: "", notes: "", slot: 1 } })).result.id;
    const m2 = (await apply({ action: "add_member", groupId: group, member: { name: "Member two", phone: "", notes: "", slot: 2 } })).result.id;
    await apply({ action: "start_cycle", groupId: group });
    const portalAccount = randomUUID();
    const portalPhone = `+234${String(Math.floor(Math.random() * 10_000_000_000)).padStart(10, "0")}`;
    await c.query(
      "INSERT INTO ajo_member_accounts (id,phone,name,email,pin_hash) VALUES ($1,$2,$3,'','test-hash')",
      [portalAccount, portalPhone, "Portal applicant"],
    );
    const memberApplicationId = randomUUID();
    await c.query(
      "INSERT INTO ajo_member_join_requests (id,account_id,group_id,status) VALUES ($1,$2,$3,'pending')",
      [memberApplicationId, portalAccount, group],
    );
    const approvedMember = await apply({
      action: "approve_member_join_request",
      groupId: group,
      memberApplicationId,
      slot: 3,
      reason: "Owner reviewed and approved this applicant",
    });
    const approvedMemberId = approvedMember.result.id;
    assert.ok(approvedMember.preview.effects.some(effect => effect.includes("No contribution obligations")));
    assert.equal((await one(c, "SELECT status FROM ajo_member_join_requests WHERE id=$1", [memberApplicationId])).status, "approved");
    assert.equal((await one(c, "SELECT member_id FROM ajo_member_access WHERE account_id=$1 AND group_id=$2", [portalAccount, group])).member_id, approvedMemberId);
    let portalState = await workspace(c, user);
    assert.equal(portalState.obligations.filter(item => item.memberId === approvedMemberId).length, 0, "approving a group request must not create financial obligations");
    assert.equal(portalState.entitlements.filter(item => item.memberId === approvedMemberId).length, 0, "approving a group request must not enroll the applicant in a payout cycle");
    const bulkAdd = await apply({
      action: "bulk_add_members",
      groupId: group,
      members: [
        { name: "Bulk member one", phone: "08030000001", notes: "", slot: 3 },
        { name: "Bulk member two", phone: "08030000002", notes: "", slot: 3 },
      ],
    });
    assert.equal(bulkAdd.preview.summary, "Review: add 2 people to Isolated integrity test");
    assert.ok(bulkAdd.preview.effects.some(effect => effect.includes("Bulk member one — collection number 3")));
    assert.ok(bulkAdd.preview.effects.some(effect => effect.includes("Bulk member two — collection number 3")));
    assert.match(bulkAdd.result.message, /2 people added to Isolated integrity test/);
    const bulkRetry = await command(c, user, bulkAdd.cmd, false);
    assert.equal(bulkRetry.id, bulkAdd.result.id, "retrying the confirmed batch must not create more members");
    let state = await workspace(c, user);
    const bulkMembers = state.members.filter(m => m.name.startsWith("Bulk member"));
    assert.equal(bulkMembers.length, 2);
    assert.notEqual(bulkMembers[0]!.personId, bulkMembers[1]!.personId);
    assert.deepEqual(bulkMembers.map(m => m.slot), [3, 3], "members may share a collection number");
    assert.equal(state.obligations.filter(o => bulkMembers.some(m => m.id === o.memberId)).length, 0);
    assert.equal(state.entitlements.filter(e => bulkMembers.some(m => m.id === e.memberId)).length, 0);
    const memberCountBeforeInvalidBatch = state.members.filter(m => m.groupId === group).length;
    await rejected(() => command(c, user, {
      action: "bulk_add_members",
      groupId: group,
      members: [
        { name: "Would be first", phone: "", notes: "", slot: 4 },
        { name: "Invalid number", phone: "", notes: "", slot: 367 },
      ],
      idempotencyKey: randomUUID(),
    }, true), /collection number/);
    state = await workspace(c, user);
    assert.equal(state.members.filter(m => m.groupId === group).length, memberCountBeforeInvalidBatch, "invalid batches must not leave partial members behind");
    const cycle = state.cycles.find(t => t.groupId === group)!;
    assert.equal(state.entitlements.find(t => t.memberId === m1)!.gross, "400000");
    const firstContribution = state.obligations.filter(o => o.memberId === m1).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id))[0]!;
    const correctionId = randomUUID();
    await c.query(
      `INSERT INTO ajo_member_correction_requests
       (id,account_id,group_id,member_id,record_member_id,record_type,record_id,details,status)
       VALUES ($1,$2,$3,$4,$5,'contribution',$6,'Please review this visible contribution record','pending')`,
      [correctionId, portalAccount, group, approvedMemberId, m1, firstContribution.id],
    );
    const paidBeforeCorrectionReview = state.obligations.find(o => o.id === firstContribution.id)!.paid;
    const activityBeforeCorrectionReview = state.activity.length;
    await apply({
      action: "review_member_correction",
      groupId: group,
      memberCorrectionId: correctionId,
      choice: "acknowledged",
      reason: "Owner checked the original financial entry",
    });
    assert.equal((await one(c, "SELECT status FROM ajo_member_correction_requests WHERE id=$1", [correctionId])).status, "acknowledged");
    portalState = await workspace(c, user);
    assert.equal(portalState.obligations.find(o => o.id === firstContribution.id)!.paid, paidBeforeCorrectionReview, "acknowledging a member request must not alter money records");
    assert.equal(portalState.activity.length, activityBeforeCorrectionReview + 1, "review decisions must be audited");
    const receipt = await apply({ action: "record_receipt", groupId: group, memberId: m1, cycleId: cycle.id, selectedIds: [firstContribution.id], amount: "450000", date: "2026-01-01" });
    state = await workspace(c, user);
    assert.equal(state.members.find(m => m.id === m1)!.credit, "50000");
    assert.equal(state.obligations.filter(o => o.memberId === m1 && o.status === "paid").length, 2);
    const retry = await command(c, user, receipt.cmd, false);
    assert.equal(retry.id, receipt.result.id);
    assert.equal((await workspace(c, user)).events.filter(e => e.id === receipt.result.id).length, 1);
    const entitlement = state.entitlements.find(t => t.memberId === m1)!;
    const staff: User = { ...user, id: randomUUID(), email: `${randomUUID()}@example.test`, role: "staff", groupIds: [group], permissions: ["view", "confirm_payouts"] };
    await c.query("INSERT INTO ajo_users (id,name,email,role,status,permissions,group_ids) VALUES ($1,$2,$3,$4,'active',$5,$6)", [staff.id, staff.name, staff.email, staff.role, staff.permissions, staff.groupIds]);
    await rejected(() => command(c, staff, {
      action: "bulk_add_members",
      groupId: group,
      members: [{ name: "Not allowed", phone: "", notes: "", slot: 4 }],
      idempotencyKey: randomUUID(),
    }, true), /permission/);
    await rejected(() => command(c, staff, { action: "record_payout", groupId: group, memberId: m1, relatedId: entitlement.id, amount: "100000", date: "2026-01-01", idempotencyKey: randomUUID() }, true), /shortfall/);
    const partial = await apply({ action: "record_payout", groupId: group, memberId: m1, relatedId: entitlement.id, amount: "100000", date: "2026-01-01" });
    state = await workspace(c, user);
    assert.equal(state.entitlements.find(t => t.id === entitlement.id)!.status, "partly_paid");
    assert.equal(state.entitlements.find(t => t.id === entitlement.id)!.locked, true);
    assert.equal(state.entitlements.find(t => t.memberId === m2)!.status, "pending");
    await rejected(() => command(c, user, { action: "assign_slot", groupId: group, memberId: m1, slot: 2, idempotencyKey: randomUUID() }, true), /recipient|equal|locked/);
    await apply({ action: "reverse_payout", groupId: group, memberId: m1, relatedId: partial.result.id, reason: "Receipt entered in error", date: "2026-01-01" });
    state = await workspace(c, user);
    assert.equal(state.entitlements.find(t => t.id === entitlement.id)!.paid, "0");
    assert.equal(state.entitlements.find(t => t.id === entitlement.id)!.locked, false);
    assert.equal(state.events.find(e => e.id === partial.result.id)!.reversed, true);
    await rejected(() => command(c, user, { action: "cancel_receipt", groupId: group, memberId: m1, relatedId: receipt.result.id, reason: "Recorded by mistake", idempotencyKey: randomUUID() }, true), /covered dates/);
    const allocations = state.allocations.filter(a => a.receiptId === receipt.result.id && !a.reversed);
    await apply({ action: "correct_allocation", groupId: group, memberId: m1, selectedIds: allocations.map(a => a.id), reason: "Correct allocation dates" });
    state = await workspace(c, user);
    assert.equal(state.members.find(m => m.id === m1)!.credit, "450000");
    await apply({ action: "cancel_receipt", groupId: group, memberId: m1, relatedId: receipt.result.id, reason: "No actual transfer occurred" });
    state = await workspace(c, user);
    assert.equal(state.members.find(m => m.id === m1)!.credit, "0");
    assert.equal(state.obligations.filter(o => o.memberId === m1 && o.status === "unpaid").length, 2);
    const staleCmd: Command = { action: "suspend_member", groupId: group, memberId: m2, reason: "Review access", idempotencyKey: randomUUID() };
    const stalePreview = await command(c, user, staleCmd, true);
    await apply({ action: "update_member", groupId: group, memberId: m2, member: { name: "Member two edited", phone: "", notes: "", slot: 2 } });
    await rejected(() => command(c, user, { ...staleCmd, previewId: stalePreview.previewId, acknowledgement: true }, false), /stale/);
    const incoming = await apply({ action: "record_receipt", groupId: group, memberId: m1, cycleId: cycle.id, amount: "450000", date: "2026-01-01" });
    state = await workspace(c, user);
    assert.equal(state.members.find(m => m.id === m1)!.credit, "50000");
    await apply({ action: "credit_settlement", groupId: group, memberId: m1, relatedId: incoming.result.id, amount: "50000", choice: "refund", reason: "Owner approved a verified refund" });
    state = await workspace(c, user);
    assert.equal(state.members.find(m => m.id === m1)!.credit, "0", "approved but unreturned credit is held, not available to spend");
    await rejected(() => command(c, user, { action: "record_refund", groupId: group, memberId: m1, relatedId: incoming.result.id, amount: "50001", date: "2026-01-01", reason: "Test rejected over-refund", idempotencyKey: randomUUID() }, true), /unused credit|approved refund|insufficient/);
    await apply({ action: "record_refund", groupId: group, memberId: m1, relatedId: incoming.result.id, amount: "50000", date: "2026-01-01", reason: "The approved amount was actually returned" });
    await rejected(() => command(c, user, { action: "record_refund", groupId: group, memberId: m1, relatedId: incoming.result.id, amount: "1", date: "2026-01-01", reason: "No approval remains", idempotencyKey: randomUUID() }, true), /approved refund/);
    const batch = await apply({ action: "bulk_receipts", groupId: group, choice: "combined", date: "2026-01-02", amount: "500000", memberAmounts: [{ memberId: m1, amount: "100000" }, { memberId: m2, amount: "400000" }], reason: "One reviewed combined transfer" });
    state = await workspace(c, user);
    const batchRows = state.events.filter(e => e.batchId === batch.result.id);
    assert.equal(batchRows.length, 2);
    assert.equal(batchRows.reduce((a, e) => a + BigInt(e.amount), 0n), 500000n);
    const batchRecord = await one(c, "SELECT choice,total::text FROM ajo_receipt_batches WHERE id=$1", [batch.result.id]);
    assert.equal(batchRecord.choice, "combined");
    assert.equal(batchRecord.total, "500000");
    const selectedGroup = (await apply({
      action: "create_group",
      group: {
        name: "Selected-date bulk integrity test",
        description: "Rolled back after test",
        amount: "100000",
        schedule: { kind: "daily", startDate: "2026-04-01", count: 2, interval: 1, dates: [] },
        collectionDates: [],
        policy: { ...policy, allocation: "selected" },
      },
    })).result.id;
    const selectedMemberOne = (await apply({ action: "add_member", groupId: selectedGroup, member: { name: "Selected member one", phone: "", notes: "", slot: 1 } })).result.id;
    const selectedMemberTwo = (await apply({ action: "add_member", groupId: selectedGroup, member: { name: "Selected member two", phone: "", notes: "", slot: 2 } })).result.id;
    await apply({ action: "start_cycle", groupId: selectedGroup });
    state = await workspace(c, user);
    const selectedCycle = state.cycles.find(t => t.groupId === selectedGroup)!;
    const selectedObligationOne = state.obligations.find(o => o.memberId === selectedMemberOne && o.dueDate === "2026-04-02")!;
    const selectedObligationTwo = state.obligations.find(o => o.memberId === selectedMemberTwo && o.dueDate === "2026-04-02")!;
    await apply({
      action: "bulk_receipts",
      groupId: selectedGroup,
      cycleId: selectedCycle.id,
      choice: "separate",
      date: "2026-04-02",
      memberAmounts: [
        { memberId: selectedMemberOne, amount: selectedObligationOne.amount, selectedIds: [selectedObligationOne.id] },
        { memberId: selectedMemberTwo, amount: selectedObligationTwo.amount, selectedIds: [selectedObligationTwo.id] },
      ],
      reason: "Each member paid the selected date",
    });
    state = await workspace(c, user);
    assert.equal(state.obligations.find(o => o.id === selectedObligationOne.id)!.status, "paid");
    assert.equal(state.obligations.find(o => o.id === selectedObligationTwo.id)!.status, "paid");
    assert.equal(state.obligations.filter(o => o.cycleId === selectedCycle.id && o.dueDate === "2026-04-01" && o.status === "paid").length, 0, "a selected later date must not pay earlier dates");
    const selectedEventsBeforeInvalidBatch = state.events.length;
    const selectedBatchesBeforeInvalidBatch = Number((await one(c, "SELECT COUNT(*) AS total FROM ajo_receipt_batches WHERE group_id=$1", [selectedGroup])).total);
    await rejected(() => command(c, user, {
      action: "bulk_receipts",
      groupId: selectedGroup,
      cycleId: selectedCycle.id,
      choice: "separate",
      date: "2026-04-03",
      memberAmounts: [
        { memberId: selectedMemberOne, amount: selectedObligationOne.amount, selectedIds: [selectedObligationOne.id] },
        { memberId: selectedMemberTwo, amount: selectedObligationTwo.amount, selectedIds: [selectedObligationOne.id] },
      ],
      idempotencyKey: randomUUID(),
    }, true), /selected date is no longer eligible/i);
    assert.equal((await workspace(c, user)).events.length, selectedEventsBeforeInvalidBatch, "a rejected batch must not leave partial receipts behind");
    const selectedBatchesAfterInvalidBatch = Number((await one(c, "SELECT COUNT(*) AS total FROM ajo_receipt_batches WHERE group_id=$1", [selectedGroup])).total);
    assert.equal(selectedBatchesAfterInvalidBatch, selectedBatchesBeforeInvalidBatch, "a rejected batch must not leave an empty receipt batch behind");
    const newEntitlement = state.entitlements.find(t => t.memberId === m1)!;
    const partialAgain = await apply({ action: "record_payout", groupId: group, memberId: m1, relatedId: newEntitlement.id, amount: "100000", date: "2026-01-02" });
    await apply({ action: "return_payout", groupId: group, memberId: m1, relatedId: partialAgain.result.id, amount: "30000", date: "2026-01-02", reason: "Recipient actually returned part of the cash" });
    state = await workspace(c, user);
    assert.equal(state.entitlements.find(t => t.id === newEntitlement.id)!.paid, "70000");
    assert.equal(state.events.find(e => e.id === partialAgain.result.id)!.reversed, false, "A partial actual return does not erase the original payment.");
    assert.ok(state.events.length > 2);
    assert.ok(state.activity.length > 3);
    const outsider: User = { ...staff, groupIds: [] };
    await c.query("UPDATE ajo_users SET group_ids='{}' WHERE id=$1", [staff.id]);
    assert.equal((await workspace(c, outsider)).groups.length, 0);
  } finally {
    if (previousOwnerEmail === undefined) delete process.env.AJO_OWNER_EMAIL;
    else process.env.AJO_OWNER_EMAIL = previousOwnerEmail;
    await c.query("ROLLBACK");
    c.release();
  }
});
after(async () => { await pool.end(); });
