import { randomUUID } from "node:crypto";
import { Router, type IRouter, type Response } from "express";
import {
  CreateMemberCorrectionRequestBody,
  CreateMemberCorrectionRequestResponse,
  CreateMemberJoinRequestBody,
  CreateMemberJoinRequestResponse,
  GetMemberCatalogResponse,
  GetMemberGroupRecordsResponse,
  GetMemberSessionResponse,
  LoginMemberAccountBody,
  LoginMemberAccountResponse,
  LogoutMemberAccountResponse,
  LookupMemberPhoneBody,
  LookupMemberPhoneResponse,
  RegisterMemberAccountBody,
  RegisterMemberAccountResponse,
  ResetMemberPinBody,
  ResetMemberPinResponse,
} from "@workspace/api-zod";
import { pool } from "@workspace/db";
import { countAuthAttempt, accountMemberships, createMemberSession, hashMemberPin, memberAccountDto, memberDigestMatches, memberSessionLocals, normalizeMemberPhone, requireMemberCsrf, requireMemberSession, resolveOptionalMemberSession, setMemberSessionCookies, clearMemberSessionCookies, verifyMemberPin } from "../lib/ajo/member-auth";
import { ensure, one, rows, type Row } from "../lib/ajo/types";
import { transaction } from "../lib/ajo/engine";

const router: IRouter = Router();

router.use("/member", (req, _res, next) => {
  _res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method !== "GET") {
      ensure(req.get("sec-fetch-site") !== "cross-site", "Cross-site member requests are not allowed.", 403);
      const origin = req.get("origin");
      const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
      const host = forwardedHost || req.get("host") || "";
      if (origin) {
        let originHost = "";
        try { originHost = new URL(origin).host; } catch { ensure(false, "Invalid request origin.", 403); }
        ensure(originHost === host, "Cross-site member requests are not allowed.", 403);
      }
      if (!req.path.endsWith("/auth/logout")) ensure(req.is("application/json"), "Member requests require application/json.", 415);
    }
    next();
  } catch (error) {
    next(error);
  }
});

function tooManyAttempts(res: Response) {
  res.status(429).json({ error: "Too many attempts. Wait 15 minutes before trying again." });
}

function validEmail(email: string | undefined): string {
  const value = email?.trim().toLowerCase() ?? "";
  ensure(!value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email address or leave it blank.");
  return value;
}

router.post("/member/auth/lookup", async (req, res): Promise<void> => {
  const input = LookupMemberPhoneBody.parse(req.body);
  const phone = normalizeMemberPhone(input.phone);
  const blocked = await transaction((c) => countAuthAttempt(c, phone, req.ip ?? "", "lookup"));
  if (blocked) { tooManyAttempts(res); return; }
  const account = await pool.query("SELECT id FROM ajo_member_accounts WHERE phone=$1", [phone]);
  res.json(LookupMemberPhoneResponse.parse({
    hasAccount: account.rows.length > 0,
    message: account.rows.length > 0 ? "Enter your four-digit PIN to sign in." : "No member account was found for this number.",
  }));
});

router.post("/member/auth/register", async (req, res): Promise<void> => {
  const input = RegisterMemberAccountBody.parse(req.body);
  const phone = normalizeMemberPhone(input.phone);
  const name = input.name.trim();
  ensure(name.length > 0, "Enter your name.");
  ensure(input.pin === input.pinConfirmation, "The PINs do not match.");
  const email = validEmail(input.email);
  const throttled = await transaction((c) => countAuthAttempt(c, phone, req.ip ?? "", "register"));
  if (throttled) { tooManyAttempts(res); return; }
  const pinHash = await hashMemberPin(input.pin);
  const inserted = await pool.query(
    `INSERT INTO ajo_member_accounts (id,phone,name,email,pin_hash)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (phone) DO NOTHING
     RETURNING id`,
    [randomUUID(), phone, name, email, pinHash],
  );
  ensure(inserted.rows.length === 1, "An account already exists for this phone number. Sign in with its PIN.", 409);
  res.status(201).json(RegisterMemberAccountResponse.parse({
    message: "Account created. Sign in with your phone number and four-digit PIN. Group records remain private until an owner approves your request.",
  }));
});

router.post("/member/auth/login", async (req, res): Promise<void> => {
  const input = LoginMemberAccountBody.parse(req.body);
  const phone = normalizeMemberPhone(input.phone);
  const result = await transaction(async (c) => {
    if (await countAuthAttempt(c, phone, req.ip ?? "", "login")) return { kind: "throttled" as const };
    const account = (await rows(c, "SELECT * FROM ajo_member_accounts WHERE phone=$1 FOR UPDATE", [phone]))[0];
    if (!account) return { kind: "invalid" as const };
    if (account.locked_until && new Date(account.locked_until) > new Date()) return { kind: "locked" as const };
    if (!(await verifyMemberPin(input.pin, account.pin_hash))) {
      const failed = Number(account.failed_pin_attempts) + 1;
      const lockedUntil = failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null;
      await c.query(
        "UPDATE ajo_member_accounts SET failed_pin_attempts=$2,locked_until=$3 WHERE id=$1",
        [account.id, failed >= 5 ? 0 : failed, lockedUntil],
      );
      return { kind: lockedUntil ? "locked" as const : "invalid" as const };
    }
    await c.query("UPDATE ajo_member_accounts SET failed_pin_attempts=0,locked_until=NULL WHERE id=$1", [account.id]);
    const session = await createMemberSession(c, account.id);
    const memberships = await accountMemberships(c, account.id);
    return { kind: "ok" as const, account: memberAccountDto(account), memberships, session };
  });

  if (result.kind === "throttled" || result.kind === "locked") { tooManyAttempts(res); return; }
  ensure(result.kind === "ok", "The phone number or PIN is incorrect.", 401);
  setMemberSessionCookies(res, result.session.token, result.session.csrf);
  res.json(LoginMemberAccountResponse.parse({ account: result.account, memberships: result.memberships }));
});

router.post("/member/auth/pin-reset", async (req, res): Promise<void> => {
  const input = ResetMemberPinBody.parse(req.body);
  const phone = normalizeMemberPhone(input.phone);
  ensure(input.pin === input.pinConfirmation, "The PINs do not match.");
  const throttled = await transaction((c) => countAuthAttempt(c, phone, req.ip ?? "", "reset"));
  if (throttled) { tooManyAttempts(res); return; }
  const pinHash = await hashMemberPin(input.pin);
  const outcome = await transaction(async (c) => {
    const account = (await rows(c, "SELECT * FROM ajo_member_accounts WHERE phone=$1 FOR UPDATE", [phone]))[0];
    if (!account?.reset_token_hash || !account.reset_expires_at || new Date(account.reset_expires_at) <= new Date()) return false;
    if (!memberDigestMatches(`pin-reset:${input.resetCode}`, account.reset_token_hash)) return false;
    await c.query(
      `UPDATE ajo_member_accounts
       SET pin_hash=$2,failed_pin_attempts=0,locked_until=NULL,reset_token_hash=NULL,reset_expires_at=NULL
       WHERE id=$1`,
      [account.id, pinHash],
    );
    await c.query("UPDATE ajo_member_sessions SET revoked_at=NOW() WHERE account_id=$1 AND revoked_at IS NULL", [account.id]);
    return true;
  });
  ensure(outcome, "The reset code is invalid or expired.", 400);
  res.json(ResetMemberPinResponse.parse({ message: "PIN changed. Sign in with your phone number and new four-digit PIN." }));
});

router.get("/member/auth/session", resolveOptionalMemberSession, async (_req, res): Promise<void> => {
  const account = res.locals.memberAccount as Row | null;
  const memberships = account ? await transaction((c) => accountMemberships(c, account.id)) : [];
  res.json(GetMemberSessionResponse.parse({ account: account ? memberAccountDto(account) : null, memberships }));
});

router.use("/member", requireMemberSession);

router.post("/member/auth/logout", requireMemberCsrf, async (_req, res): Promise<void> => {
  const { session } = memberSessionLocals(res);
  await pool.query("UPDATE ajo_member_sessions SET revoked_at=NOW() WHERE id=$1 AND revoked_at IS NULL", [session.id]);
  clearMemberSessionCookies(res);
  res.json(LogoutMemberAccountResponse.parse({ message: "You have signed out." }));
});

router.get("/member/catalog", async (_req, res): Promise<void> => {
  const { account } = memberSessionLocals(res);
  const groups = await transaction(async (c) => rows(c, `
    SELECT g.id,g.name,g.description,
      COUNT(m.id)::int AS "memberCount",
      COALESCE(
        json_agg(json_build_object('name',m.name,'slot',m.slot) ORDER BY m.slot,m.name)
          FILTER (WHERE m.id IS NOT NULL),
        '[]'::json
      ) AS members,
      CASE
        WHEN EXISTS (SELECT 1 FROM ajo_member_access a WHERE a.account_id=$1 AND a.group_id=g.id) THEN 'approved'
        WHEN EXISTS (SELECT 1 FROM ajo_member_join_requests r WHERE r.account_id=$1 AND r.group_id=g.id AND r.status='pending') THEN 'pending'
        WHEN (SELECT r.status FROM ajo_member_join_requests r WHERE r.account_id=$1 AND r.group_id=g.id ORDER BY r.requested_at DESC LIMIT 1) = 'rejected' THEN 'rejected'
        ELSE 'none'
      END AS "requestStatus"
    FROM ajo_groups g
    LEFT JOIN ajo_members m ON m.group_id=g.id AND m.status='active'
    WHERE g.status='active'
    GROUP BY g.id,g.name,g.description
    ORDER BY g.name,g.id
  `, [account.id]));
  res.json(GetMemberCatalogResponse.parse({ groups }));
});

router.post("/member/join-requests", requireMemberCsrf, async (req, res): Promise<void> => {
  const input = CreateMemberJoinRequestBody.parse(req.body);
  const { account } = memberSessionLocals(res);
  const result = await transaction(async (c) => {
    const group = (await rows(c, "SELECT id,status FROM ajo_groups WHERE id=$1", [input.groupId]))[0];
    ensure(group?.status === "active", "This group is not accepting new requests.", 404);
    const access = await rows(c, "SELECT id FROM ajo_member_access WHERE account_id=$1 AND group_id=$2", [account.id, input.groupId]);
    ensure(access.length === 0, "You already have access to this group.", 409);
    const existing = await rows(c, "SELECT id FROM ajo_member_join_requests WHERE account_id=$1 AND group_id=$2 AND status='pending'", [account.id, input.groupId]);
    ensure(existing.length === 0, "Your request is already waiting for owner review.", 409);
    const id = randomUUID();
    await c.query(
      "INSERT INTO ajo_member_join_requests (id,account_id,group_id,status) VALUES ($1,$2,$3,'pending')",
      [id, account.id, input.groupId],
    );
    return id;
  });
  res.status(201).json(CreateMemberJoinRequestResponse.parse({
    requestId: result,
    status: "pending",
    message: "Request sent. The owner must review it before any group records become visible.",
  }));
});

router.get("/member/groups/:groupId", async (req, res): Promise<void> => {
  const { account } = memberSessionLocals(res);
  const data = await transaction(async (c) => {
    const access = (await rows(c, "SELECT member_id FROM ajo_member_access WHERE account_id=$1 AND group_id=$2", [account.id, req.params.groupId]))[0];
    ensure(access, "Group not found or not approved for this account.", 404);
    const group = await one(c, "SELECT id,name,description,amount::text AS \"contributionAmount\" FROM ajo_groups WHERE id=$1", [req.params.groupId]);
    const members = await rows(c, `SELECT id AS "memberId",name,phone,slot,status
      FROM ajo_members WHERE group_id=$1 ORDER BY slot,name,id`, [req.params.groupId]);
    const contributions = await rows(c, `SELECT o.id,o.member_id AS "memberId",m.name AS "memberName",o.due_date AS "dueDate",
      o.amount::text AS amount,COALESCE(SUM(a.amount),0)::text AS paid
      FROM ajo_obligations o
      JOIN ajo_members m ON m.id=o.member_id AND m.group_id=o.group_id
      LEFT JOIN ajo_allocations a ON a.obligation_id=o.id
      WHERE o.group_id=$1 AND NOT o.waived
       GROUP BY o.id,m.name,m.slot
      ORDER BY o.due_date DESC,m.slot,m.name`, [req.params.groupId]);
    const receipts = await rows(c, `SELECT e.id,e.member_id AS "memberId",m.name AS "memberName",e.date,e.amount::text AS amount,e.kind
      FROM ajo_events e
      JOIN ajo_members m ON m.id=e.member_id AND m.group_id=e.group_id
      WHERE e.group_id=$1 AND e.kind IN ('receipt','receipt_cancel','refund','refund_approved','credit_carry')
      ORDER BY e.date DESC,e.created_at DESC,e.id`, [req.params.groupId]);
    const correctionRequests = await rows(c, `SELECT r.id,r.record_type AS "recordType",r.record_id AS "recordId",
      target.name AS "recordMemberName",r.details,r.status,r.created_at AS "createdAt"
      FROM ajo_member_correction_requests r
      JOIN ajo_members target ON target.id=r.record_member_id
      WHERE r.account_id=$1 AND r.group_id=$2
      ORDER BY r.created_at DESC`, [account.id, req.params.groupId]);
    return {
      group,
      members,
      contributions: contributions.map((item) => ({
        ...item,
        status: BigInt(item.paid) >= BigInt(item.amount) ? "paid" : "unpaid",
      })),
      receipts,
      correctionRequests,
    };
  });
  res.json(GetMemberGroupRecordsResponse.parse(data));
});

router.post("/member/correction-requests", requireMemberCsrf, async (req, res): Promise<void> => {
  const input = CreateMemberCorrectionRequestBody.parse(req.body);
  const { account } = memberSessionLocals(res);
  const result = await transaction(async (c) => {
    const access = (await rows(c, "SELECT member_id FROM ajo_member_access WHERE account_id=$1 AND group_id=$2", [account.id, input.groupId]))[0];
    ensure(access, "Group not found or not approved for this account.", 404);
    const details = input.details.trim();
    ensure(details.length >= 5, "Please add a little more detail so the owner can review it.");
    let recordMemberId = "";
    if (input.recordType === "contribution") {
      const record = (await rows(c, "SELECT member_id AS id FROM ajo_obligations WHERE id=$1 AND group_id=$2 AND NOT waived", [input.recordId, input.groupId]))[0];
      ensure(record, "That contribution is not in this group.", 404);
      recordMemberId = record.id;
    } else {
      const record = (await rows(c, `SELECT member_id AS id FROM ajo_events
        WHERE id=$1 AND group_id=$2 AND kind IN ('receipt','receipt_cancel','refund','refund_approved','credit_carry')`, [input.recordId, input.groupId]))[0];
      ensure(record, "That receipt is not in this group.", 404);
      recordMemberId = record.id;
    }
    const duplicate = await rows(c, `SELECT id FROM ajo_member_correction_requests
      WHERE account_id=$1 AND group_id=$2 AND record_type=$3 AND record_id=$4 AND status='pending'`,
    [account.id, input.groupId, input.recordType, input.recordId]);
    ensure(duplicate.length === 0, "A request for this record is already waiting for review.", 409);
    const id = randomUUID();
    await c.query(
      `INSERT INTO ajo_member_correction_requests
       (id,account_id,group_id,member_id,record_member_id,record_type,record_id,details,status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending')`,
      [id, account.id, input.groupId, access.member_id, recordMemberId, input.recordType, input.recordId, details],
    );
    return id;
  });
  res.status(201).json(CreateMemberCorrectionRequestResponse.parse({
    requestId: result,
    status: "pending",
    message: "Your request was sent to the owner. It does not change the financial record.",
  }));
});

export default router;
