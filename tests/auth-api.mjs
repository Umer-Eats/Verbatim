// Run with: node --conditions=react-server --import tsx tests/auth-api.mjs
import assert from "node:assert/strict";
import { mkdtemp, mkdir, copyFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { NextRequest } from "next/server.js";
import { GET, POST } from "../src/app/api/auth/route.ts";
import { GET as game } from "../src/app/api/game/route.ts";
import { GET as archive } from "../src/app/api/quote-book/route.ts";
import { database } from "../src/lib/db.ts";

const original = process.cwd();
const directory = await mkdtemp(join(tmpdir(), "verbatim-auth-"));
await mkdir(join(directory, "migrations"));
for (const name of ["001_initial.sql", "002_accounts.sql"])
  await copyFile(
    join(original, "migrations", name),
    join(directory, "migrations", name),
  );
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
process.env.NODE_ENV = "production";
process.chdir(directory);
const base = "https://verbatim.test";
const body = {
  action: "signup",
  email: "test@example.com",
  password: "a secure test password",
  name: "Tester",
};
const request = (path, cookie = "") =>
  new NextRequest(base + path, { headers: { cookie } });
const post = (data, cookie = "", origin = base) =>
  POST(
    new NextRequest(base + "/api/auth", {
      method: "POST",
      headers: {
        origin,
        host: "verbatim.test",
        cookie,
        "content-type": "application/json",
      },
      body: JSON.stringify(data),
    }),
  );
try {
  assert.equal((await post(body, "", "https://evil.test")).status, 403);
  assert.equal((await post({ ...body, password: 123 })).status, 400);
  assert.equal((await post({ ...body, name: "x".repeat(9000) })).status, 413);
  const guestResponse = await game(request("/api/game"));
  assert.equal(guestResponse.status, 200);
  const guest = guestResponse.headers.get("set-cookie").split(";")[0];
  const guestGame = await guestResponse.json();
  const db = await database();
  const guestId = decodeURIComponent(guest.split("=")[1]).split(".")[0];
  const progress = { ...guestGame.progress, used: 1, hinted: true };
  await db.execute({
    sql: "INSERT INTO progress(player_id,day,data,used) VALUES(?,?,?,1)",
    args: [guestId, guestGame.day, JSON.stringify(progress)],
  });
  const registered = await post(body, guest);
  assert.equal(registered.status, 200);
  const setCookie = registered.headers.get("set-cookie");
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Secure/);
  assert.match(setCookie, /SameSite=lax/i);
  const cookie = setCookie.split(";")[0];
  const user = (await registered.json()).user;
  assert.equal(user.displayName, "Tester");
  assert.equal("email" in user, false);
  assert.equal(
    (await (await GET(request("/api/auth", cookie))).json()).user.uid,
    user.uid,
  );
  const merged = await game(request("/api/game", cookie + "; " + guest));
  assert.equal(merged.status, 200);
  assert.equal((await merged.json()).progress.used, 1);
  assert.equal(
    (
      await db.execute({
        sql: "SELECT COUNT(*) AS n FROM progress WHERE player_id=?",
        args: [guestId],
      })
    ).rows[0].n,
    0,
  );
  assert.equal(
    (await (await archive(request("/api/quote-book", cookie))).json())
      .registered,
    true,
  );
  assert.equal(
    (await post({ ...body, action: "login", password: "wrong" })).status,
    401,
  );
  assert.equal((await post({ action: "logout" }, cookie)).status, 200);
  assert.equal(
    (await (await GET(request("/api/auth", cookie))).json()).user,
    null,
  );
  const login = await post({ ...body, action: "login" });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.uid, user.uid);
  console.log(
    "Auth API passed: origin and input checks, secure cookies, registration, session reload, guest progress transfer, archive identity, bad password rejection, logout revocation, and login.",
  );
} finally {
  (await database()).close();
  process.chdir(original);
  await rm(directory, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 100,
  });
}
