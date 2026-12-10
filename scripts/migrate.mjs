import { readFile, readdir } from "node:fs/promises";
const { createClient } = await import(
  process.env.TURSO_DATABASE_URL ? "@libsql/client/web" : "@libsql/client"
);
if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL)
  throw new Error("Set TURSO_DATABASE_URL before deploying.");
const client = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:verbatim.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});
try {
  const directory = new URL("../migrations/", import.meta.url);
  for (const name of (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    await client.executeMultiple(
      await readFile(new URL(name, directory), "utf8"),
    );
  }
} finally {
  client.close();
}
console.log("Verbatim database migration complete.");
