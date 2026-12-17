import { pgTable, text, bigint, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { ajoGroups } from "./ajo-groups";
import { ajoUsers } from "./ajo-users";

export const ajoReceiptBatches = pgTable("ajo_receipt_batches", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().references(() => ajoGroups.id, { onDelete: "restrict" }),
  actorId: text("actor_id").notNull().references(() => ajoUsers.id, { onDelete: "restrict" }),
  choice: text("choice").notNull(),
  total: bigint("total", { mode: "bigint" }).notNull(),
  date: date("date", { mode: "string" }).notNull(),
  reason: text("reason").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
export const insertAjoReceiptBatchSchema = createInsertSchema(ajoReceiptBatches);
