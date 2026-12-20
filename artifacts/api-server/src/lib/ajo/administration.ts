import { randomUUID } from "node:crypto";
import { rows, one, ensure, requireOwner, requirePermission, permissions, type Client, type User, type Command } from "./types";
import { requiredReason } from "./records";
export async function administrationCommand(c: Client, user: User, cmd: Command) {
  if (cmd.action === "approve_firebase_link" || cmd.action === "reject_firebase_link") {
    requireOwner(user);
    const targetUserId = cmd.targetUserId;
    ensure(targetUserId, "Choose the account request to review.");
    const reason = requiredReason(cmd.reason);
    const target = await one(
      c,
      "SELECT id,name,email,role,status,pending_identity_id FROM ajo_users WHERE id=$1 FOR UPDATE",
      [targetUserId],
    );
    ensure(target.pending_identity_id, "This Firebase account request is no longer waiting for approval.", 409);
    ensure(target.status !== "suspended", "Reactivate the account before approving a Firebase sign-in.");

    if (cmd.action === "approve_firebase_link") {
      const approved = await rows(
        c,
        `UPDATE ajo_users
         SET identity_id=pending_identity_id,
             status=CASE WHEN status='invited' THEN 'active' ELSE status END,
             pending_identity_id=NULL,
             identity_link_requested_at=NULL
         WHERE id=$1 AND pending_identity_id IS NOT NULL AND status <> 'suspended'
         RETURNING id`,
        [targetUserId],
      );
      ensure(approved.length === 1, "This Firebase account request is no longer available.", 409);
      return {
        id: targetUserId,
        effects: [`Approve the verified Firebase account for ${target.name} (${target.email}).`, `Reason: ${reason}`],
      };
    }

    await c.query(
      "UPDATE ajo_users SET pending_identity_id=NULL,identity_link_requested_at=NULL WHERE id=$1 AND pending_identity_id IS NOT NULL",
      [targetUserId],
    );
    return {
      id: targetUserId,
      effects: [`Reject the Firebase sign-in request for ${target.name} (${target.email}); AJO access remains unavailable.`, `Reason: ${reason}`],
    };
  }

  if (cmd.action === "save_settings") {
    requireOwner(user);
    ensure(cmd.settings, "Enter the business settings.");
    ensure(cmd.settings.businessName.trim(), "Enter the business name.");
    ensure(cmd.settings.contributionMessage.length <= 4000 && cmd.settings.payoutMessage.length <= 4000, "Message templates must be under 4000 characters.");
    await c.query("UPDATE ajo_settings SET settings=$1 WHERE id='business'", [cmd.settings]);
    return { id: "business", effects: ["Save business preferences and copy-only message templates.", "No messages are sent. Currency remains NGN and timezone Africa/Lagos; history is not reinterpreted.", "Backup restoration is not an ordinary app write. Use the documented owner-authorised platform recovery process."] };
  }
  requirePermission(user, "manage_staff");
  ensure(cmd.staff, "Enter the staff details, actions and group scope.");
  const s = cmd.staff;
  ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email), "Enter a valid staff email.");
  ensure(s.name.trim(), "Enter the staff name.");
  ensure(s.permissions.every(p => permissions.includes(p as typeof permissions[number])), "An unknown permission was selected.");
  ensure(s.role !== "staff" || !s.permissions.includes("shortfall_payouts"), "Restricted staff cannot receive contribution-shortfall authority.");
  const groups = await rows(c, "SELECT id FROM ajo_groups WHERE id=ANY($1)", [s.groupIds]);
  ensure(groups.length === new Set(s.groupIds).size, "An assigned group does not exist.");
  if (user.role !== "owner") {
    ensure(s.role !== "owner" && s.id !== user.id, "Delegates cannot change ownership or their own authority.", 403);
    ensure(s.groupIds.every(id => user.groupIds.includes(id)) && s.permissions.every(p => user.permissions.includes(p)), "You cannot grant access beyond your own scope or powers.", 403);
  }
  if (cmd.action === "invite_staff") {
    ensure(s.role !== "owner", "Ownership transfer requires updating an existing verified active account, not an ordinary invitation.");
    const email = s.email.trim().toLowerCase(), id = randomUUID();
    ensure(!(await rows(c, "SELECT id FROM ajo_users WHERE email=$1", [email])).length, "This email already has an app invitation or account.");
    await c.query("INSERT INTO ajo_users (id,email,name,role,status,permissions,group_ids) VALUES ($1,$2,$3,$4,'invited',$5,$6)", [id, email, s.name.trim(), s.role, s.permissions, [...new Set(s.groupIds)]]);
    return { id, effects: [`Grant an invitation to ${s.name}: role ${s.role}, ${s.groupIds.length} groups and ${s.permissions.length} explicit actions.`, "No automatic invitation email is sent. Share the app link yourself; the person must register and verify this exact email."] };
  }
  ensure(cmd.action === "update_staff", "Unsupported administration command.");
  const target = await one(c, "SELECT * FROM ajo_users WHERE id=$1", [s.id]);
  if (user.role !== "owner") {
    ensure(target.role !== "owner" && target.group_ids.every((id: string) => user.groupIds.includes(id)) && target.permissions.every((p: string) => user.permissions.includes(p)), "This account is outside your management scope.", 403);
  }
  ensure(s.email.trim().toLowerCase() === target.email, "Account email changes require re-verification, not an access-grant edit.");
  if (s.role === "owner") {
    requireOwner(user);
    ensure(target.identity_id && target.status === "active" && s.status === "active", "Ownership may be granted only to an existing verified active account.");
    requiredReason(cmd.reason);
  }
  if (target.role === "owner" && (s.role !== "owner" || s.status !== "active")) {
    requireOwner(user);
    const owners = await rows(c, "SELECT id FROM ajo_users WHERE role='owner' AND status='active' AND id<>$1", [target.id]);
    ensure(owners.length, "The last active owner cannot be suspended or removed.");
  }
  ensure(s.status !== "invited" || target.status === "invited", "An active identity cannot be reset to an invitation.");
  await c.query("UPDATE ajo_users SET name=$2,role=$3,status=$4,permissions=$5,group_ids=$6 WHERE id=$1", [target.id, s.name.trim(), s.role, s.status, s.permissions, [...new Set(s.groupIds)]]);
  return { id: target.id, effects: [`Save reviewed access for ${s.name}.`, "All subsequent requests and exports recheck current access; a stale browser cannot retain revoked powers."] };
}
