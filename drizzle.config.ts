import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// `generate` only diffs schema.ts against ./drizzle and needs no live connection;
// `migrate`/`push`/`studio` do, and will fail loudly if DATABASE_URL is unset then.
export default defineConfig({
  schema: "./server/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://unset/unset",
  },
});
