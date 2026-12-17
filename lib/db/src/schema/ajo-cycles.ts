import { pgTable, text, integer, jsonb, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { ajoGroups } from "./ajo-groups";
export const ajoCycles = pgTable("ajo_cycles", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().references(() => ajoGroups.id, { onDelete: "restrict" }),
  number: integer("number").notNull(),
  status: text("status").notNull().default("active"),
  contributionDates: jsonb("contribution_dates").notNull(),
  collectionDates: jsonb("collection_dates").notNull(),
  policy: jsonb("policy").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [uniqueIndex("ajo_cycle_number_unique").on(t.groupId, t.number)]);
export const insertAjoCycleSchema = createInsertSchema(ajoCycles);
