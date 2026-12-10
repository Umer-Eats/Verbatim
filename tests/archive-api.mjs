// Run against an isolated local database: npm run test:archive
import assert from "node:assert/strict";
import { mkdtemp, mkdir, copyFile, rm } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { NextRequest } from "next/server.js";
import { GET, POST } from "../src/app/api/game/route.ts";
import { GET as archive } from "../src/app/api/quote-book/route.ts";
import { database } from "../src/lib/db.ts";

const original = process.cwd();
const tempRoot = resolve(tmpdir());
const directory = await mkdtemp(join(tempRoot, "verbatim-archive-"));
await mkdir(join(directory, "migrations"));
for (const name of ["001_initial.sql", "002_accounts.sql"])
  await copyFile(
    join(original, "migrations", name),
    join(directory, "migrations", name),
  );
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
process.chdir(directory);
const base = "https://verbatim.test";
const day = "2026-11-01";
const get = (path, cookie = "") =>
  new NextRequest(base + path, { headers: { cookie } });
const post = (path, data, cookie) =>
  POST(
    new NextRequest(base + path, {
      method: "POST",
      headers: {
        cookie,
        origin: base,
        host: "verbatim.test",
        "content-type": "application/json",
      },
      body: JSON.stringify(data),
    }),
  );
try {
  const response = await GET(get(`/api/game?day=${day}`));
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie").split(";")[0];
  const first = await response.json();
  assert.equal(first.day, day);
  assert.equal(first.number, 1);
  assert.equal(first.answer, null);
  assert.equal(first.source, null);
  assert.equal(first.progress.used, 0);
  const db = await database();
  const answer = JSON.parse(
    String(
      (
        await db.execute({
          sql: "SELECT data FROM puzzles WHERE day=?",
          args: [day],
        })
      ).rows[0].data,
    ),
  ).text;
  const unplayed = await (
    await archive(get(`/api/quote-book?day=${day}`, cookie))
  ).json();
  assert.equal(unplayed.entries[0].quote, null);
  assert.equal(unplayed.entries[0].points, null);

  const hint = await post(
    `/api/game?day=${day}`,
    { type: "hint", day, expectedUsed: 0 },
    cookie,
  );
  assert.equal(hint.status, 200);
  const hinted = await hint.json();
  assert.equal(hinted.progress.used, 1);
  assert.ok(hinted.hint);
  assert.equal(hinted.answer, null);
  const reload = await (await GET(get(`/api/game?day=${day}`, cookie))).json();
  assert.equal(reload.progress.used, 1);
  assert.equal(reload.hint, hinted.hint);
  assert.equal(
    (
      await post(
        `/api/game?day=${day}`,
        { type: "submit", day, expectedUsed: 0, words: answer.split(" ") },
        cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (await post("/api/game", { type: "hint", day, expectedUsed: 1 }, cookie))
      .status,
    409,
  );
  const wonResponse = await post(
    `/api/game?day=${day}`,
    { type: "submit", day, expectedUsed: 1, words: answer.split(" ") },
    cookie,
  );
  assert.equal(wonResponse.status, 200);
  const won = await wonResponse.json();
  assert.equal(won.progress.status, "won");
  assert.equal(won.progress.points, 2);
  assert.equal(won.answer, answer);
  const book = await (
    await archive(get(`/api/quote-book?day=${day}`, cookie))
  ).json();
  assert.equal(book.entries[0].points, 2);
  assert.equal(book.summary.played, 1);
  const otherPlayer = await (await GET(get(`/api/game?day=${day}`))).json();
  assert.equal(otherPlayer.progress.used, 0);
  assert.equal(otherPlayer.answer, null);
  const otherDay = await (
    await GET(get("/api/game?day=2026-11-02", cookie))
  ).json();
  assert.equal(otherDay.progress.used, 0);
  assert.equal(otherDay.answer, null);
  const snapshot = String(
    (
      await db.execute({
        sql: "SELECT data FROM puzzles WHERE day=?",
        args: [day],
      })
    ).rows[0].data,
  );
  await GET(get(`/api/game?day=${day}`, cookie));
  assert.equal(
    String(
      (
        await db.execute({
          sql: "SELECT data FROM puzzles WHERE day=?",
          args: [day],
        })
      ).rows[0].data,
    ),
    snapshot,
  );
  for (const future of ["2027-01-01", "2099-01-01"]) {
    assert.equal(
      (await GET(get(`/api/game?day=${future}`, cookie))).status,
      404,
    );
    assert.equal(
      (
        await post(
          `/api/game?day=${future}`,
          { type: "hint", day: future, expectedUsed: 0 },
          cookie,
        )
      ).status,
      404,
    );
  }
  assert.equal(
    (await GET(get("/api/game?day=2026-10-31", cookie))).status,
    404,
  );
  assert.equal(
    (await GET(get("/api/game?day=2026-11-31", cookie))).status,
    400,
  );
  console.log(
    "Archive API passed: dated play, hidden answers, hints, saved progress, stale submissions, points, player/day isolation, stable snapshots, and future-date rejection.",
  );
} finally {
  (await database()).close();
  process.chdir(original);
  const target = resolve(directory);
  assert.ok(
    target.startsWith(tempRoot + sep) &&
      target.split(sep).at(-1).startsWith("verbatim-archive-"),
  );
  await rm(target, { recursive: true, force: true });
}
