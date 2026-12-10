import { createClient } from "@libsql/client";
import { readFile } from "node:fs/promises";
if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL)
  throw new Error("Set TURSO_DATABASE_URL before deploying.");
const client = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:verbatim.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});
await client.executeMultiple(
  await readFile(
    new URL("../migrations/001_initial.sql", import.meta.url),
    "utf8",
  ),
);
client.close();
console.log("Verbatim database migration complete.");
