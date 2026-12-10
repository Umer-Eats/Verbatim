import "server-only";
import { createClient } from "@libsql/client";
import { readFile } from "node:fs/promises";
let client: ReturnType<typeof createClient> | undefined;
let ready: Promise<void> | undefined;
export async function database() {
  if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL)
    throw new Error("Database is not configured. Set TURSO_DATABASE_URL.");
  client ??= createClient({
    url: process.env.TURSO_DATABASE_URL || "file:verbatim.db",
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  });
  if (!process.env.TURSO_DATABASE_URL) {
    ready ??= readFile(
      process.cwd() + "/migrations/001_initial.sql",
      "utf8",
    ).then((sql) => client!.executeMultiple(sql));
    await ready;
  }
  return client;
}
