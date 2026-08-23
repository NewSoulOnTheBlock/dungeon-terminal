import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Releases idle pool clients before Fluid Compute suspends the function
// instance between requests — a no-op outside the Vercel Functions runtime.
attachDatabasePool(pool);

export const db = drizzle(pool, { schema });
