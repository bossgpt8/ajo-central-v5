import { pgTable, text, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
export const ajoSettings = pgTable("ajo_settings", {
  id: text("id").primaryKey(),
  revision: integer("revision").notNull().default(0),
  settings: jsonb("settings").notNull(),
  ownerBootstrapped: text("owner_bootstrapped").notNull().default(""),
});
export const insertAjoSettingsSchema = createInsertSchema(ajoSettings);
