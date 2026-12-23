import { createHash, randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { rows, one, ensure, requirePermission, type Client, type User, type Command, type Row } from "./types";
import { groupCommand } from "./groups";
import { memberCommand } from "./members";
import { paymentCommand } from "./payments";
import { administrationCommand } from "./administration";
import { workspace, initialise } from "./workspace";

const groupActions = new Set(["create_group","update_group","delete_group","close_group","archive_group","reopen_group","pause_group","resume_group","start_cycle","change_amount","waive_debt","adjust_obligation"]);
const memberActions = new Set(["add_member","bulk_add_members","update_member","assign_slot","suspend_member","reactivate_member","join_cycle","exit_member","transfer_member","unlock_slot","credit_settlement","approve_member_join_request","reject_member_join_request","review_member_correction"]);
export function fingerprint(command: Command) {
  const { previewId: _preview, acknowledgement: _ack, ...content } = command;
  // Parsed Zod objects always have a stable schema-defined property order.
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
async function dispatch(c: Client, user: User, cmd: Command) {
  if (["invite_staff","update_staff","save_settings","approve_firebase_link","reject_firebase_link"].includes(cmd.action)) return administrationCommand(c, user, cmd);
  const group = cmd.action === "create_group" ? null : await one(c, "SELECT * FROM ajo_groups WHERE id=$1", [cmd.groupId]);
  if (group) requirePermission(user, "view", group.id);
  if (groupActions.has(cmd.action)) return groupCommand(c, user, group, cmd);
  ensure(group, "Choose a group.");
  if (memberActions.has(cmd.action)) return memberCommand(c, user, group, cmd);
  return paymentCommand(c, user, group, cmd);
}
export async function freshUser(c: Client, userId: string): Promise<User> {
  const row = await one(c, "SELECT id,name,email,role,status,permissions,group_ids AS \"groupIds\" FROM ajo_users WHERE id=$1", [userId]);
  ensure(row.status === "active", "Your account is not active.", 403);
  return row as User;
}
export async function command(c: Client, originalUser: User, cmd: Command, preview: boolean) {
  await c.query("SELECT pg_advisory_xact_lock(1782330101)");
  await initialise(c);
  const user = await freshUser(c, originalUser.id);
  const state = await one(c, "SELECT revision FROM ajo_settings WHERE id='business' FOR UPDATE");
  const digest = fingerprint(cmd), key = `${user.id}:${cmd.idempotencyKey}`;
  if (!preview) {
    const saved = (await rows(c, "SELECT * FROM ajo_commands WHERE id=$1", [key]))[0];
    if (saved) {
      ensure(saved.fingerprint === digest, "This retry key was already used for another command.", 409);
      return saved.result;
    }
    ensure(cmd.acknowledgement === true, "Review the preview and explicitly confirm this action.");
    const review = (await rows(c, "SELECT * FROM ajo_previews WHERE id=$1 AND actor_id=$2", [cmd.previewId, user.id]))[0];
    ensure(review && review.fingerprint === digest && review.revision === state.revision && review.expires_at > new Date(), "The preview is stale, expired or does not match. Review again before confirming.", 409);
  }
  const before = await workspace(c, user);
  const groupName = before.groups.find(group => group.id === cmd.groupId)?.name;
  const summary = cmd.action === "bulk_add_members"
    ? `add ${cmd.members?.length ?? 0} people to ${groupName ?? "the group"}`
    : cmd.action.replaceAll("_", " ");
  await c.query("SAVEPOINT ajo_effect");
  const result = await dispatch(c, user, { ...cmd, acknowledgement: true });
  if (preview) {
    await c.query("ROLLBACK TO SAVEPOINT ajo_effect");
    const id = randomUUID(), expiresAt = new Date(Date.now() + 10 * 60_000);
    await c.query("INSERT INTO ajo_previews (id,actor_id,fingerprint,revision,expires_at) VALUES ($1,$2,$3,$4,$5)", [id, user.id, digest, state.revision, expiresAt]);
    return { previewId: id, summary: `Review: ${summary}`, effects: result.effects, warnings: result.effects.filter((s: string) => /outstanding|shortfall|not an actual|no bank|block|unpaid/i.test(s)), expiresAt: expiresAt.toISOString() };
  }
  const after = await workspace(c, user);
  await c.query("UPDATE ajo_settings SET revision=revision+1 WHERE id='business'");
  if (cmd.groupId && cmd.action !== "delete_group") await c.query("UPDATE ajo_groups SET revision=revision+1 WHERE id=$1", [cmd.groupId]);
  // Audit concise, relevant before/after record summaries; never include identity secrets.
  const relevant = (s: typeof before) => ({
    group: s.groups.find(g => g.id === cmd.groupId),
    member: s.members.find(m => m.id === cmd.memberId),
    account: cmd.targetUserId ? s.administrators.find(a => a.id === cmd.targetUserId) : undefined,
    summary: s.summary,
  });
  await c.query("INSERT INTO ajo_audit (id,group_id,actor_id,action,reason,before,after) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [randomUUID(), cmd.groupId ?? (cmd.action === "create_group" ? result.id : ""), user.id, cmd.action, cmd.reason ?? "", JSON.stringify(relevant(before)), JSON.stringify({ ...relevant(after), effects: result.effects })]);
  const message = cmd.action === "bulk_add_members"
    ? `${cmd.members?.length ?? 0} people added to ${groupName ?? "the group"}.`
    : `${summary[0]!.toUpperCase()}${summary.slice(1)} saved.`;
  const response = { id: result.id, message };
  await c.query("INSERT INTO ajo_commands (id,actor_id,fingerprint,result) VALUES ($1,$2,$3,$4)", [key, user.id, digest, response]);
  return response;
}
export async function transaction<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try { await c.query("BEGIN"); const result = await work(c); await c.query("COMMIT"); return result; }
  catch (error) { await c.query("ROLLBACK"); throw error; }
  finally { c.release(); }
}
