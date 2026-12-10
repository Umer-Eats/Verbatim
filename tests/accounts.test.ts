import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";
import {
  accountSession,
  authenticateAccount,
  revokeSession,
} from "../src/lib/accounts";

async function fixture() {
  const db = createClient({ url: "file::memory:" });
  for (const name of ["001_initial.sql", "002_accounts.sql"])
    await db.executeMultiple(await readFile("migrations/" + name, "utf8"));
  return db;
}
const signup = {
  action: "signup",
  email: "Player@Example.com",
  name: "Word lover",
  password: "a long test password",
};
test("accounts persist hashed credentials, normalize email, and issue private revocable sessions", async () => {
  const db = await fixture();
  try {
    const first = await authenticateAccount(db, signup, "test");
    const row = (await db.execute("SELECT * FROM accounts")).rows[0];
    assert.equal(row.email, "player@example.com");
    assert.match(String(row.password_hash), /^scrypt:/);
    assert.ok(!String(row.password_hash).includes(signup.password));
    const stored = (await db.execute("SELECT token_hash FROM account_sessions"))
      .rows[0];
    assert.notEqual(stored.token_hash, first.token);
    assert.deepEqual(await accountSession(db, first.token), first.user);
    assert.equal(await accountSession(db, "a".repeat(64)), null);
    await assert.rejects(
      authenticateAccount(
        db,
        { ...signup, action: "login", password: "wrong" },
        "test",
      ),
      /email or password is incorrect/,
    );
    await assert.rejects(
      authenticateAccount(
        db,
        { ...signup, action: "login", email: "unknown@example.com" },
        "test",
      ),
      /email or password is incorrect/,
    );
    const second = await authenticateAccount(
      db,
      { ...signup, action: "login", email: " PLAYER@example.com " },
      "test",
    );
    assert.deepEqual(second.user, first.user);
    assert.notEqual(second.token, first.token);
    await revokeSession(db, first.token);
    assert.equal(await accountSession(db, first.token), null);
    assert.deepEqual(await accountSession(db, second.token), first.user);
    await db.execute("UPDATE account_sessions SET expires_at=0");
    assert.equal(await accountSession(db, second.token), null);
  } finally {
    db.close();
  }
});
test("duplicate registration is atomic and weak passwords are rejected", async () => {
  const db = await fixture();
  try {
    await assert.rejects(
      authenticateAccount(db, { ...signup, password: "short" }, "test"),
      /12 and 256/,
    );
    await authenticateAccount(db, signup, "test");
    await assert.rejects(
      authenticateAccount(db, signup, "test"),
      /Try logging in/,
    );
    assert.equal(
      (await db.execute("SELECT COUNT(*) AS count FROM players")).rows[0].count,
      1,
    );
  } finally {
    db.close();
  }
});
test("authentication limits repeated attempts across requests", async () => {
  const db = await fixture();
  try {
    const { createHash } = await import("node:crypto");
    const key =
      "auth:" +
      createHash("sha256").update("email:player@example.com").digest("hex") +
      ":" +
      Math.floor(Date.now() / 900000);
    await db.execute({
      sql: "INSERT INTO rate_limits(key,count,expires_at) VALUES(?,10,?)",
      args: [key, Date.now() + 900000],
    });
    await assert.rejects(
      authenticateAccount(db, signup, "test"),
      (error: unknown) =>
        error instanceof Error && "status" in error && error.status === 429,
    );
    assert.equal(
      (await db.execute("SELECT COUNT(*) AS count FROM accounts")).rows[0]
        .count,
      0,
    );
  } finally {
    db.close();
  }
});
