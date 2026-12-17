import { pgTable, text, bigint, timestamp, date, index, type AnyPgColumn } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";
import { ajoGroups } from "./ajo-groups";
import { ajoMembers } from "./ajo-members";
import { ajoCycles } from "./ajo-cycles";
import { ajoUsers } from "./ajo-users";
import { ajoReceiptBatches } from "./ajo-receipt-batches";
export const ajoEvents = pgTable("ajo_events", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().references(() => ajoGroups.id, { onDelete: "restrict" }),
  memberId: text("member_id").notNull().references(() => ajoMembers.id, { onDelete: "restrict" }),
  cycleId: text("cycle_id").references(() => ajoCycles.id, { onDelete: "restrict" }),
  kind: text("kind").notNull(),
  amount: bigint("amount", { mode: "bigint" }).notNull(),
  fee: bigint("fee", { mode: "bigint" }).notNull().default(sql`0`),
  date: date("date", { mode: "string" }).notNull(),
  actorId: text("actor_id").notNull().references(() => ajoUsers.id, { onDelete: "restrict" }),
  reason: text("reason").notNull().default(""),
  relatedId: text("related_id").notNull().default(""),
  reversalOf: text("reversal_of").references((): AnyPgColumn => ajoEvents.id, { onDelete: "restrict" }),
  batchId: text("batch_id").references(() => ajoReceiptBatches.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [index("ajo_events_group_date_idx").on(t.groupId, t.date), index("ajo_events_member_idx").on(t.memberId)]);
export const insertAjoEventSchema = createInsertSchema(ajoEvents);
