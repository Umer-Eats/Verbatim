import "server-only";
import { createClient, type Client } from "@libsql/client/web";
import { readFile } from "node:fs/promises";
let client: Promise<Client> | undefined;
let ready: Promise<void> | undefined;
export async function database() {
  if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL)
    throw new Error("Database is not configured. Set TURSO_DATABASE_URL.");
  // Remote Turso does not need the native SQLite binary. Load that driver only
  // for local files, inside the request's error boundary rather than at startup.
  client ??= (
    process.env.TURSO_DATABASE_URL
      ? Promise.resolve(
          createClient({
            url: process.env.TURSO_DATABASE_URL,
            authToken: process.env.TURSO_AUTH_TOKEN || undefined,
          }),
        )
      : import("@libsql/client").then(({ createClient }) =>
          createClient({ url: "file:verbatim.db" }),
        )
  ).catch((error) => {
    client = undefined;
    throw error;
  });
  const db = await client;
  if (!process.env.TURSO_DATABASE_URL) {
    ready ??= readFile(
      process.cwd() + "/migrations/001_initial.sql",
      "utf8",
    ).then(async (sql) => {
      await db.executeMultiple(sql);
      await db.executeMultiple(
        await readFile(process.cwd() + "/migrations/002_accounts.sql", "utf8"),
      );
    });
    await ready;
  }
  return db;
}
