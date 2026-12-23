import {
  createHmac,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";
import type { RequestHandler } from "express";
import { pool } from "@workspace/db";
import { ensure, one, type Client, type Row } from "./types";

export const MEMBER_SESSION_COOKIE = "ajo_member_session";
export const MEMBER_CSRF_COOKIE = "ajo_member_csrf";
export const MEMBER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_LOCK_MS = 15 * 60 * 1000;
const scryptAsync = promisify(scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options?: ScryptOptions,
) => Promise<Buffer>;

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  ensure(secret && secret.length >= 32, "Member sign-in is temporarily unavailable.", 503);
  return secret;
}

export function memberDigest(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("hex");
}

export function memberDigestMatches(value: string, expectedHex: string): boolean {
  const actual = Buffer.from(memberDigest(value), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}

function constantTimeTextEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

export function normalizeMemberPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) return `+234${digits.slice(1)}`;
  if (digits.length === 10) return `+234${digits}`;
  if (digits.length === 13 && digits.startsWith("234")) return `+${digits}`;
  ensure(false, "Enter a valid Nigerian mobile number.");
}

export async function hashMemberPin(pin: string): Promise<string> {
  ensure(/^\d{4}$/.test(pin), "PIN must contain exactly four digits.");
  const salt = randomBytes(16);
  const derived = await scryptAsync(`${pin}:${sessionSecret()}`, salt, 64, {
    N: 16_384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$16384$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyMemberPin(pin: string, stored: string): Promise<boolean> {
  const [algorithm, n, saltHex, expectedHex] = stored.split("$");
  if (algorithm !== "scrypt" || n !== "16384" || !saltHex || !expectedHex || !/^\d{4}$/.test(pin)) return false;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== 64) return false;
  const actual = await scryptAsync(`${pin}:${sessionSecret()}`, Buffer.from(saltHex, "hex"), 64, {
    N: 16_384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return timingSafeEqual(actual, expected);
}

function cookieValue(req: Parameters<RequestHandler>[0], name: string): string | null {
  const match = (req.headers.cookie ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return null;
  }
}

function appendCookie(res: Parameters<RequestHandler>[1], name: string, value: string, path: string, options: { httpOnly?: boolean; maxAge?: number } = {}) {
  const secure = process.env.NODE_ENV === "production";
  const bits = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    "SameSite=Lax",
    ...(options.maxAge == null ? [] : [`Max-Age=${Math.floor(options.maxAge / 1000)}`]),
    ...(options.httpOnly ? ["HttpOnly"] : []),
    ...(secure ? ["Secure"] : []),
  ];
  res.append("Set-Cookie", bits.join("; "));
}

export function setMemberSessionCookies(res: Parameters<RequestHandler>[1], token: string, csrf: string) {
  appendCookie(res, MEMBER_SESSION_COOKIE, token, "/api/member", { httpOnly: true, maxAge: MEMBER_SESSION_TTL_MS });
  appendCookie(res, MEMBER_CSRF_COOKIE, csrf, "/", { maxAge: MEMBER_SESSION_TTL_MS });
}

export function clearMemberSessionCookies(res: Parameters<RequestHandler>[1]) {
  appendCookie(res, MEMBER_SESSION_COOKIE, "", "/api/member", { httpOnly: true, maxAge: 0 });
  appendCookie(res, MEMBER_CSRF_COOKIE, "", "/", { maxAge: 0 });
}

export async function createMemberSession(c: Client, accountId: string) {
  await c.query("DELETE FROM ajo_member_sessions WHERE expires_at<NOW() OR revoked_at<NOW()-INTERVAL '30 days'");
  const token = randomBytes(32).toString("base64url");
  const csrf = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + MEMBER_SESSION_TTL_MS);
  await c.query(
    "INSERT INTO ajo_member_sessions (id,account_id,token_hash,csrf_hash,expires_at) VALUES ($1,$2,$3,$4,$5)",
    [randomUUID(), accountId, memberDigest(`session:${token}`), memberDigest(`csrf:${csrf}`), expiresAt],
  );
  return { token, csrf, expiresAt };
}

export async function accountMemberships(c: Client, accountId: string) {
  return (
    await c.query(
      `SELECT a.group_id AS "groupId",g.name AS "groupName",a.member_id AS "memberId",m.slot
       FROM ajo_member_access a
       JOIN ajo_groups g ON g.id=a.group_id
       JOIN ajo_members m ON m.id=a.member_id AND m.group_id=a.group_id
       WHERE a.account_id=$1
       ORDER BY g.name,a.group_id`,
      [accountId],
    )
  ).rows;
}

export function memberAccountDto(account: Row) {
  return {
    id: account.id,
    name: account.name,
    phone: account.phone,
    email: account.email ?? "",
  };
}

export async function countAuthAttempt(
  c: Client,
  phone: string,
  ip: string,
  scope: "lookup" | "register" | "login" | "reset",
): Promise<boolean> {
  const now = new Date();
  await c.query("DELETE FROM ajo_member_auth_limits WHERE updated_at<NOW()-INTERVAL '7 days'");
  const subjects = [
    { key: `${scope}:phone:${phone}`, limit: scope === "lookup" ? 12 : 5 },
    { key: `${scope}:ip:${ip || "unknown"}`, limit: scope === "lookup" ? 30 : 20 },
  ];
  let blocked = false;
  for (const subject of subjects) {
    const subjectHash = memberDigest(`throttle:${subject.key}`);
    await c.query(
      `INSERT INTO ajo_member_auth_limits (subject_hash,attempts,window_started_at)
       VALUES ($1,0,$2) ON CONFLICT (subject_hash) DO NOTHING`,
      [subjectHash, now],
    );
    const limit = await one(c, "SELECT * FROM ajo_member_auth_limits WHERE subject_hash=$1 FOR UPDATE", [subjectHash]);
    const lockedUntil = limit.locked_until ? new Date(limit.locked_until) : null;
    if (lockedUntil && lockedUntil > now) {
      blocked = true;
      continue;
    }
    const windowStartedAt = new Date(limit.window_started_at);
    const freshWindow = now.getTime() - windowStartedAt.getTime() >= AUTH_WINDOW_MS;
    const attempts = freshWindow ? 1 : Number(limit.attempts) + 1;
    const nextLock = attempts >= subject.limit ? new Date(now.getTime() + AUTH_LOCK_MS) : null;
    await c.query(
      `UPDATE ajo_member_auth_limits
       SET attempts=$2,window_started_at=$3,locked_until=$4,updated_at=$5
       WHERE subject_hash=$1`,
      [subjectHash, attempts, freshWindow ? now : windowStartedAt, nextLock, now],
    );
    if (nextLock) blocked = true;
  }
  return blocked;
}

export function memberSessionLocals(res: Parameters<RequestHandler>[1]) {
  return {
    session: res.locals.memberSession as { id: string; accountId: string; csrfHash: string },
    account: res.locals.memberAccount as Row,
  };
}

async function attachMemberSession(req: Parameters<RequestHandler>[0], res: Parameters<RequestHandler>[1]) {
  const token = cookieValue(req, MEMBER_SESSION_COOKIE);
  if (!token) return false;
  const result = await pool.query(
    `SELECT s.id AS "sessionId",s.account_id AS "accountId",s.csrf_hash AS "csrfHash",a.name,a.phone,a.email
     FROM ajo_member_sessions s
     JOIN ajo_member_accounts a ON a.id=s.account_id
     WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>NOW()`,
    [memberDigest(`session:${token}`)],
  );
  const row = result.rows[0];
  if (!row) return false;
  res.locals.memberSession = { id: row.sessionId, accountId: row.accountId, csrfHash: row.csrfHash };
  res.locals.memberAccount = { id: row.accountId, name: row.name, phone: row.phone, email: row.email };
  return true;
}

export const resolveOptionalMemberSession: RequestHandler = async (req, res, next) => {
  try {
    const token = cookieValue(req, MEMBER_SESSION_COOKIE);
    if (await attachMemberSession(req, res)) { next(); return; }
    res.locals.memberSession = null;
    res.locals.memberAccount = null;
    if (token) clearMemberSessionCookies(res);
    next();
  } catch (error) {
    next(error);
  }
};

export const requireMemberSession: RequestHandler = async (req, res, next) => {
  try {
    ensure(await attachMemberSession(req, res), "Please sign in with your phone number and PIN.", 401);
    next();
  } catch (error) {
    next(error);
  }
};

export const requireMemberCsrf: RequestHandler = (req, res, next) => {
  try {
    const { session } = memberSessionLocals(res);
    const cookie = cookieValue(req, MEMBER_CSRF_COOKIE);
    const header = req.get("x-ajo-member-csrf");
    ensure(cookie && header && constantTimeTextEqual(cookie, header), "Refresh the page and try again.", 403);
    ensure(memberDigestMatches(`csrf:${cookie}`, session.csrfHash), "Refresh the page and try again.", 403);
    next();
  } catch (error) {
    next(error);
  }
};
