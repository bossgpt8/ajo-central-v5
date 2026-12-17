import { pgTable, text, integer, boolean, timestamp, index, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { ajoPeople } from "./ajo-people";
import { ajoGroups } from "./ajo-groups";
export const ajoMembers = pgTable("ajo_members", {
  id: text("id").primaryKey(),
  personId: text("person_id").notNull().references(() => ajoPeople.id, { onDelete: "restrict" }),
  groupId: text("group_id").notNull().references(() => ajoGroups.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  notes: text("notes").notNull(),
  slot: integer("slot").notNull(),
  status: text("status").notNull().default("active"),
  requiresClearance: boolean("requires_clearance").notNull().default(false),
  contributionStart: text("contribution_start"),
  feeOverride: text("fee_override"),
  feePeriods: jsonb("fee_periods"),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [index("ajo_members_group_idx").on(t.groupId)]);
export const insertAjoMemberSchema = createInsertSchema(ajoMembers);
