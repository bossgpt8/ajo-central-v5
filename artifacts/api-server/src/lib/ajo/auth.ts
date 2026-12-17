import { randomUUID } from "node:crypto";
import { clerkClient, getAuth } from "@clerk/express";
import type { RequestHandler } from "express";
import { pool } from "@workspace/db";
import { rows, ensure, type User } from "./types";
import { initialise } from "./workspace";
import { transaction } from "./engine";

export async function bootstrapOwner() {
  await transaction(async c => {
    await c.query("SELECT pg_advisory_xact_lock(1782330101)");
    await initialise(c);
    const [state] = await rows(c, "SELECT owner_bootstrapped FROM ajo_settings WHERE id='business' FOR UPDATE");
    if (state!.owner_bootstrapped) return;
    const email = process.env.AJO_OWNER_EMAIL?.trim().toLowerCase();
    if (!email) return;
    ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Configured owner email is invalid.");
    const existing = await rows(c, "SELECT id FROM ajo_users WHERE email=$1 OR role='owner'", [email]);
    ensure(!existing.length, "Owner bootstrap needs manual review; an app account already exists.");
    const id = randomUUID();
    await c.query("INSERT INTO ajo_users (id,email,name,role,status,permissions,group_ids) VALUES ($1,$2,'Business owner','owner','invited','{}','{}')", [id, email]);
    await c.query("UPDATE ajo_settings SET owner_bootstrapped=$1 WHERE id='business'", [id]);
  });
}
export const requireAjoUser: RequestHandler = async (req, res, next): Promise<void> => {
  const identityId = getAuth(req).userId;
  ensure(identityId, "Sign in with your verified email and password.", 401);
  const client = await pool.connect();
  try {
    let account = (await rows(client, "SELECT * FROM ajo_users WHERE identity_id=$1", [identityId]))[0];
    if (!account) {
      const identity = await clerkClient.users.getUser(identityId);
      const primary = identity.emailAddresses.find(e => e.id === identity.primaryEmailAddressId && e.verification?.status === "verified");
      ensure(primary, "Verify your primary email before accessing AJO CENTRAL.", 403);
      const email = primary.emailAddress.toLowerCase();
      account = (await rows(client, "SELECT * FROM ajo_users WHERE email=$1", [email]))[0];
      ensure(account && account.status === "invited" && !account.identity_id, "This verified email has not been invited. Ask the owner for access.", 403);
      const accepted = await rows(client, "UPDATE ajo_users SET identity_id=$2,status='active' WHERE id=$1 AND identity_id IS NULL AND status='invited' RETURNING *", [account.id, identityId]);
      account = accepted[0] ?? (await rows(client, "SELECT * FROM ajo_users WHERE identity_id=$1", [identityId]))[0];
    }
    ensure(account && account.status === "active", "Your access is suspended or inactive. Contact the owner.", 403);
    const user = { id: account.id, name: account.name, email: account.email, role: account.role, status: account.status, permissions: account.permissions, groupIds: account.group_ids } as User;
    res.locals.ajoUser = user;
    res.setHeader("Cache-Control", "private, no-store");
    next();
  } finally { client.release(); }
};
