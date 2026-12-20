import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { pool } from "@workspace/db";
import { rows, ensure, type Client, type User } from "./types";
import { initialise } from "./workspace";
import { transaction } from "./engine";
import type { DecodedIdToken } from "firebase-admin/auth";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
} from "../firebase-admin";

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
export async function resolveFirebaseAccount(client: Client, identityId: string, email: string): Promise<
  { kind: "active"; user: User } | { kind: "pending" }
> {
  const linked = (await rows(client, "SELECT * FROM ajo_users WHERE identity_id=$1", [identityId]))[0];
  if (linked) {
    ensure(linked.email === email, "Your verified email does not match the AJO account. Ask the owner to review your access.", 403);
    ensure(linked.status === "active", "Your access is suspended or inactive. Contact the owner.", 403);
    return {
      kind: "active",
      user: { id: linked.id, name: linked.name, email: linked.email, role: linked.role, status: linked.status, permissions: linked.permissions, groupIds: linked.group_ids } as User,
    };
  }

  const pending = (await rows(client, "SELECT * FROM ajo_users WHERE pending_identity_id=$1 FOR UPDATE", [identityId]))[0];
  if (pending) {
    ensure(pending.email === email, "Your verified email changed while approval was pending. Ask the owner to review your access.", 403);
    ensure(pending.status !== "suspended", "Your access is suspended. Contact the owner.", 403);
    return { kind: "pending" };
  }

  const account = (await rows(client, "SELECT * FROM ajo_users WHERE email=$1 FOR UPDATE", [email]))[0];
  ensure(account, "This verified email has not been invited. Ask the owner for access.", 403);
  ensure(account.status !== "suspended", "Your access is suspended. Contact the owner.", 403);

  if (account.identity_id === identityId) {
    ensure(account.status === "active", "Your access is not active. Contact the owner.", 403);
    return {
      kind: "active",
      user: { id: account.id, name: account.name, email: account.email, role: account.role, status: account.status, permissions: account.permissions, groupIds: account.group_ids } as User,
    };
  }

  const designatedOwnerEmail = process.env.AJO_OWNER_EMAIL?.trim().toLowerCase();
  if (account.role === "owner" && designatedOwnerEmail === email) {
    const state = (await rows(client, "SELECT owner_bootstrapped FROM ajo_settings WHERE id='business' FOR UPDATE"))[0];
    if (state?.owner_bootstrapped === account.id) {
      const claimed = (await rows(
        client,
        "UPDATE ajo_users SET identity_id=$2,status='active',pending_identity_id=NULL,identity_link_requested_at=NULL WHERE id=$1 RETURNING *",
        [account.id, identityId],
      ))[0];
      ensure(claimed, "The nominated owner account could not be linked.", 409);
      return {
        kind: "active",
        user: { id: claimed.id, name: claimed.name, email: claimed.email, role: claimed.role, status: claimed.status, permissions: claimed.permissions, groupIds: claimed.group_ids } as User,
      };
    }
  }

  if (account.pending_identity_id) {
    ensure(account.pending_identity_id === identityId, "Another sign-in request for this account is already waiting for owner approval.", 409);
    return { kind: "pending" };
  }

  await client.query(
    "UPDATE ajo_users SET pending_identity_id=$2,identity_link_requested_at=COALESCE(identity_link_requested_at,NOW()) WHERE id=$1",
    [account.id, identityId],
  );
  return { kind: "pending" };
}

export const requireAjoUser: RequestHandler = async (req, res, next): Promise<void> => {
  const match = /^Bearer\s+(.+)$/i.exec(req.get("authorization") ?? "");
  if (!match) {
    res.status(401).json({ error: "Sign in with your verified email and password." });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await getFirebaseAdminAuth().verifyIdToken(match[1]!);
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      req.log.error({ err: error }, "Firebase Authentication is not configured");
      res.status(503).json({ error: "Sign-in is not configured for this deployment." });
      return;
    }
    const code = (error as { code?: string } | null)?.code;
    if (code === "auth/argument-error" || code === "auth/id-token-expired" || code === "auth/invalid-id-token") {
      res.status(401).json({ error: "Your sign-in has ended. Sign in again." });
      return;
    }
    req.log.error({ err: error }, "Firebase token verification failed");
    res.status(503).json({ error: "Sign-in could not be checked. Try again shortly." });
    return;
  }

  const identityId = decoded.uid;
  const email = decoded.email?.trim().toLowerCase();
  if (!email || decoded.email_verified !== true) {
    res.status(403).json({
      error: "Verify your email address before using AJO CENTRAL.",
      code: "EMAIL_VERIFICATION_REQUIRED",
    });
    return;
  }

  const result = await transaction((client) => resolveFirebaseAccount(client, identityId, email));

  if (result.kind === "pending") {
    res.status(403).json({
      error: "Your Firebase sign-in is waiting for owner approval. No AJO records are available yet.",
      code: "OWNER_APPROVAL_REQUIRED",
    });
    return;
  }

  res.locals.ajoUser = result.user;
  res.setHeader("Cache-Control", "private, no-store");
  next();
};
