import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;
// A business DATE is not an instant. Keep raw SQL and Drizzle date-only
// values identical, including around host-timezone and DST boundaries.
pg.types.setTypeParser(1082, (value: string) => value);

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: process.env.VERCEL === "1" ? 1 : 10,
});
export const db = drizzle(pool, { schema });

export * from "./schema";
