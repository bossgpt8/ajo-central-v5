import { pgTable, text, date, bigint, boolean, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { ajoGroups } from "./ajo-groups";
import { ajoCycles } from "./ajo-cycles";
import { ajoMembers } from "./ajo-members";
export const ajoObligations = pgTable("ajo_obligations", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().references(() => ajoGroups.id, { onDelete: "restrict" }),
  cycleId: text("cycle_id").notNull().references(() => ajoCycles.id, { onDelete: "restrict" }),
  memberId: text("member_id").notNull().references(() => ajoMembers.id, { onDelete: "restrict" }),
  dueDate: date("due_date", { mode: "string" }).notNull(),
  originalDate: date("original_date", { mode: "string" }).notNull(),
  amount: bigint("amount", { mode: "bigint" }).notNull(),
  originalAmount: bigint("original_amount", { mode: "bigint" }).notNull(),
  waived: boolean("waived").notNull().default(false),
}, t => [uniqueIndex("ajo_obligation_member_date_unique").on(t.cycleId, t.memberId, t.dueDate), check("ajo_obligation_positive", sql`${t.amount} > 0`)]);
export const insertAjoObligationSchema = createInsertSchema(ajoObligations);
