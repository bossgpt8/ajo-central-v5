import { pgTable, text, jsonb, integer, timestamp, bigint, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";

export const ajoGroups = pgTable("ajo_groups", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  amount: bigint("amount", { mode: "bigint" }).notNull(),
  schedule: jsonb("schedule").notNull(),
  collectionDates: jsonb("collection_dates").notNull(),
  policy: jsonb("policy").notNull(),
  status: text("status").notNull().default("draft"),
  revision: integer("revision").notNull().default(1),
  pauseDate: text("pause_date"),
  pauseChoice: text("pause_choice"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [check("ajo_group_positive_amount", sql`${t.amount} > 0`)]);
export const insertAjoGroupSchema = createInsertSchema(ajoGroups);
export type AjoGroupRow = typeof ajoGroups.$inferSelect;
