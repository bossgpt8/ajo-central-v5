import { pgTable, text, bigint, date, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { ajoGroups } from "./ajo-groups";
import { ajoMembers } from "./ajo-members";
import { ajoCycles } from "./ajo-cycles";
export const ajoFees = pgTable("ajo_fees", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().references(() => ajoGroups.id, { onDelete: "restrict" }),
  cycleId: text("cycle_id").notNull().references(() => ajoCycles.id, { onDelete: "restrict" }),
  memberId: text("member_id").notNull().references(() => ajoMembers.id, { onDelete: "restrict" }),
  dueDate: date("due_date", { mode: "string" }).notNull(),
  amount: bigint("amount", { mode: "bigint" }).notNull(),
}, t => [check("ajo_fee_nonnegative", sql`${t.amount} >= 0`)]);
export const insertAjoFeeSchema = createInsertSchema(ajoFees);
