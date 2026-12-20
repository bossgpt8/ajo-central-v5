import { pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const ajoUsers = pgTable("ajo_users", {
  id: text("id").primaryKey(),
  identityId: text("identity_id"),
  pendingIdentityId: text("pending_identity_id"),
  identityLinkRequestedAt: timestamp("identity_link_requested_at", { withTimezone: true }),
  email: text("email").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  status: text("status").notNull(),
  permissions: text("permissions").array().notNull().default([]),
  groupIds: text("group_ids").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [
  uniqueIndex("ajo_users_email_unique").on(t.email),
  uniqueIndex("ajo_users_identity_unique").on(t.identityId),
  uniqueIndex("ajo_users_pending_identity_unique").on(t.pendingIdentityId),
]);
export const insertAjoUserSchema = createInsertSchema(ajoUsers);
export type AjoUserRow = typeof ajoUsers.$inferSelect;
