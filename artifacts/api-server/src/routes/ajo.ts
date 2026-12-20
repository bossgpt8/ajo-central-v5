import { Router, type IRouter } from "express";
import { PreviewAjoCommandBody, PreviewAjoCommandResponse, ExecuteAjoCommandBody, ExecuteAjoCommandResponse, GetAjoWorkspaceResponse, GetAjoIdentityLinksResponse, ExportAjoReportQueryParams } from "@workspace/api-zod";
import { requireAjoUser } from "../lib/ajo/auth";
import { command, transaction, freshUser } from "../lib/ajo/engine";
import { workspace } from "../lib/ajo/workspace";
import { ensure, requireOwner, requirePermission, rows, type User } from "../lib/ajo/types";
import { date } from "../lib/ajo/dates";
const router: IRouter = Router();
router.use("/ajo", requireAjoUser);
router.use("/ajo", (req, _res, next) => {
  if (req.method !== "GET") {
    const origin = req.get("origin");
    const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || req.get("host") || "";
    ensure(req.get("sec-fetch-site") !== "cross-site" && (!origin || new URL(origin).host === host), "Cross-site financial commands are not allowed.", 403);
    ensure(req.is("application/json"), "Commands require application/json.", 415);
  }
  next();
});
router.get("/ajo/identity-links", async (_req, res): Promise<void> => {
  const user = res.locals.ajoUser as User;
  requireOwner(user);
  const records = await transaction(async (c) => rows(c, `SELECT id AS "userId",name,email,role,status,identity_link_requested_at AS "requestedAt"
    FROM ajo_users WHERE pending_identity_id IS NOT NULL ORDER BY identity_link_requested_at,id`));
  const requests = records.map((record) => {
    const requestedAt = record.requestedAt instanceof Date ? record.requestedAt : new Date(record.requestedAt);
    ensure(Number.isFinite(requestedAt.valueOf()), "A pending account request has an invalid timestamp.", 500);
    return { ...record, requestedAt: requestedAt.toISOString() };
  });
  res.json(GetAjoIdentityLinksResponse.parse({ requests }));
});
router.get("/ajo/workspace", async (_req, res): Promise<void> => {
  const user = res.locals.ajoUser as User;
  const result = await transaction(async c => {
    await c.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const current = await freshUser(c, user.id);
    return workspace(c, current);
  });
  res.json(GetAjoWorkspaceResponse.parse(result));
});
router.post("/ajo/preview", async (req, res): Promise<void> => {
  const input = PreviewAjoCommandBody.parse(req.body);
  const result = await transaction(c => command(c, res.locals.ajoUser, input, true));
  res.json(PreviewAjoCommandResponse.parse(result));
});
router.post("/ajo/commands", async (req, res): Promise<void> => {
  const input = ExecuteAjoCommandBody.parse(req.body);
  const result = await transaction(c => command(c, res.locals.ajoUser, input, false));
  res.json(ExecuteAjoCommandResponse.parse(result));
});
function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
router.get("/ajo/export", async (req, res): Promise<void> => {
  const query = ExportAjoReportQueryParams.parse(req.query);
  if (query.from) date(query.from);
  if (query.to) date(query.to);
  ensure(!query.from || !query.to || query.from <= query.to, "The report end date precedes its start date.");
  const data = await transaction(async c => {
    const user = await freshUser(c, res.locals.ajoUser.id);
    requirePermission(user, "export", query.groupId);
    requirePermission(user, "view_reports", query.groupId);
    const state = await workspace(c, user);
    if (query.groupId) ensure(state.groups.some(g => g.id === query.groupId), "Group not accessible.", 404);
    return state;
  });
  const lines = [["Receipt/event date (Africa/Lagos)", "Group", "Member", "Kind", "Amount kobo", "Deducted fee kobo", "Actor", "Reason", "Event ID", "Linked ID", "Receipt batch ID", "Reversed original"]];
  for (const e of data.events.filter(e => (!query.groupId || e.groupId === query.groupId) && (!query.from || e.date >= query.from) && (!query.to || e.date <= query.to))) {
    lines.push([e.date, data.groups.find(g => g.id === e.groupId)?.name ?? "", data.members.find(m => m.id === e.memberId)?.name ?? "", e.kind, e.amount, e.fee, e.actor, e.reason, e.id, e.relatedId, e.batchId, String(e.reversed)]);
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="ajo-central-source-events.csv"');
  res.send("\uFEFF" + lines.map(line => line.map(csvCell).join(",")).join("\r\n"));
});
export default router;
