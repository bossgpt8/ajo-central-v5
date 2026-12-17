import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { ajoUsers } from "./ajo-users";
export const ajoAudit = pgTable("ajo_audit", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().default(""),
  actorId: text("actor_id").notNull().references(() => ajoUsers.id, { onDelete: "restrict" }),
  action: text("action").notNull(),
  reason: text("reason").notNull(),
  before: text("before").notNull(),
  after: text("after").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [index("ajo_audit_group_time_idx").on(t.groupId, t.createdAt)]);
export const insertAjoAuditSchema = createInsertSchema(ajoAudit);
