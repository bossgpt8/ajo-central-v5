import { pgTable, text, bigint, check, type AnyPgColumn } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { ajoEvents } from "./ajo-events";
import { ajoObligations } from "./ajo-obligations";
export const ajoAllocations = pgTable("ajo_allocations", {
  id: text("id").primaryKey(),
  receiptId: text("receipt_id").notNull().references(() => ajoEvents.id, { onDelete: "restrict" }),
  obligationId: text("obligation_id").notNull().references(() => ajoObligations.id, { onDelete: "restrict" }),
  amount: bigint("amount", { mode: "bigint" }).notNull(),
  reversalOf: text("reversal_of").references((): AnyPgColumn => ajoAllocations.id, { onDelete: "restrict" }),
  actorEventId: text("actor_event_id").notNull().references(() => ajoEvents.id, { onDelete: "restrict" }),
}, t => [check("ajo_allocation_nonzero", sql`${t.amount} <> 0`)]);
export const insertAjoAllocationSchema = createInsertSchema(ajoAllocations);
