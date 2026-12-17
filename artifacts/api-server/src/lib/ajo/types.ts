import { pool } from "@workspace/db";
import { GetAjoWorkspaceResponse, ExecuteAjoCommandBody } from "@workspace/api-zod";
import type { z } from "zod/v4";
export type Workspace = z.infer<typeof GetAjoWorkspaceResponse>;
export type Command = z.infer<typeof ExecuteAjoCommandBody>;
export type User = Workspace["user"];
export type Group = Workspace["groups"][number];
export type Policy = Group["policy"];
export type Schedule = Group["schedule"];
async function acquireClient() { return pool.connect(); }
export type Client = Awaited<ReturnType<typeof acquireClient>>;
// PostgreSQL rows are validated at API response boundaries by the generated schemas.
export type Row = Record<string, any>;
export class AjoError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function ensure(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new AjoError(message, status);
}
export async function rows(c: Client, text: string, values: unknown[] = []): Promise<Row[]> {
  return (await c.query(text, values)).rows;
}
export async function one(c: Client, text: string, values: unknown[] = []): Promise<Row> {
  const result = await rows(c, text, values);
  ensure(result[0], "Record not found or not accessible.", 404);
  return result[0];
}
export const permissions = ["view", "manage_groups", "manage_members", "arrange_numbers", "approve_receipts", "reverse_receipts", "confirm_payouts", "reverse_payouts", "shortfall_payouts", "view_reports", "export", "view_activity", "manage_staff"] as const;
export function can(user: User, permission: string, groupId?: string) {
  return user.role === "owner" || (user.permissions.includes(permission) && (!groupId || user.groupIds.includes(groupId)));
}
export function requirePermission(user: User, permission: string, groupId?: string) {
  ensure(can(user, permission, groupId), "You do not have permission for this action.", 403);
}
export function requireOwner(user: User) {
  ensure(user.role === "owner", "This decision requires the owner.", 403);
}
