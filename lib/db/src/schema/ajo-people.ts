import { pgTable, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
export const ajoPeople = pgTable("ajo_people", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
});
export const insertAjoPersonSchema = createInsertSchema(ajoPeople);
