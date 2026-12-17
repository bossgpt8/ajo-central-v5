import { pgTable, text, integer, date, bigint, boolean, uniqueIndex, check, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { ajoGroups } from "./ajo-groups";
import { ajoCycles } from "./ajo-cycles";
import { ajoMembers } from "./ajo-members";
export const ajoEntitlements = pgTable("ajo_entitlements", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().references(() => ajoGroups.id, { onDelete: "restrict" }),
  cycleId: text("cycle_id").notNull().references(() => ajoCycles.id, { onDelete: "restrict" }),
  memberId: text("member_id").notNull().references(() => ajoMembers.id, { onDelete: "restrict" }),
  slot: integer("slot").notNull(),
  collectionDate: date("collection_date", { mode: "string" }).notNull(),
  gross: bigint("gross", { mode: "bigint" }).notNull(),
  fee: bigint("fee", { mode: "bigint" }).notNull(),
  policy: jsonb("policy").notNull(),
  exitedSettled: boolean("exited_settled").notNull().default(false),
  ownerLocked: boolean("owner_locked").notNull().default(false),
}, t => [uniqueIndex("ajo_entitlement_member_unique").on(t.cycleId, t.memberId), check("ajo_entitlement_amounts_valid", sql`${t.gross} > 0 AND ${t.fee} >= 0 AND ${t.fee} < ${t.gross}`)]);
export const insertAjoEntitlementSchema = createInsertSchema(ajoEntitlements);
