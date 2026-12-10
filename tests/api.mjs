// Run against a local development server only: node tests/api.mjs
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
const base = "http://127.0.0.1:3000";
const players = [];
async function guest() {
  const response = await fetch(base + "/api/game");
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie").split(";")[0];
  players.push(decodeURIComponent(cookie.split("=")[1]).split(".")[0]);
  return { cookie, game: await response.json() };
}
async function action(player, type, used, words, origin = base) {
  return fetch(base + "/api/game", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: player.cookie,
      Origin: origin,
    },
    body: JSON.stringify({
      type,
      day: player.game.day,
      expectedUsed: used,
      words,
    }),
  });
}
const db = createClient({ url: "file:verbatim.db" });
try {
  const player = await guest();
  assert.equal(player.game.answer, null);
  assert.ok(player.game.wordBank.length > player.game.wordCount);
  assert.ok(
    player.game.wordBank.every(
      (tile) => typeof tile.id === "string" && typeof tile.word === "string",
    ),
  );
  assert.equal(player.game.hint, null);
  const before = await action(player, "submit", 0, []);
  assert.equal(before.status, 400);
  const hint = await action(player, "hint", 0);
  const hinted = await hint.json();
  assert.equal(hinted.progress.used, 1);
  assert.ok(hinted.hint);
  assert.equal(hinted.answer, null);
  assert.equal((await action(player, "hint", 1)).status, 400);
  assert.equal(
    (
      await action(
        player,
        "submit",
        1,
        Array(player.game.wordCount).fill("wrong"),
        "https://example.com",
      )
    ).status,
    403,
  );
  const quoteRow = await db.execute({
    sql: "SELECT data FROM puzzles WHERE day=?",
    args: [player.game.day],
  });
  const answer = JSON.parse(quoteRow.rows[0].data).text.split(" ");
  const concurrent = await Promise.all([
    action(player, "submit", 1, answer),
    action(player, "submit", 1, answer),
  ]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
  const won = await concurrent.find((r) => r.status === 200).json();
  assert.equal(won.progress.status, "won");
  assert.equal(won.progress.points, 2);
  assert.ok(won.answer);
  const reload = await fetch(base + "/api/game", {
    headers: { Cookie: player.cookie },
  }).then((r) => r.json());
  assert.equal(reload.progress.points, 2);
  const loser = await guest();
  for (let i = 0; i < 5; i++) {
    const response = await action(
      loser,
      "submit",
      i,
      Array(loser.game.wordCount).fill("wrong"),
    );
    assert.equal(response.status, 200);
    const data = await response.json();
    if (i === 4) {
      assert.equal(data.progress.status, "lost");
      assert.equal(data.progress.points, 6);
    }
  }
  assert.equal((await action(loser, "submit", 5, answer)).status, 400);
  const board = await fetch(base + "/api/leaderboard").then((r) => r.json());
  assert.ok(board.distribution[1] >= 1);
  assert.ok(board.distribution[5] >= 1);
  assert.ok(board.rows.every((row) => row.name !== "Guest"));
  const invalid = await fetch(base + "/api/game", {
    headers: { Authorization: "Bearer invalid" },
  });
  assert.equal(invalid.status, 401);
  console.log(
    "API checks passed: answer secrecy, validation, hint cost, origin protection, concurrent submissions, persistence, exhaustion, statistics, guest exclusion, and invalid authentication.",
  );
} finally {
  // Remove only the test guest records created by this script; preserve user progress.
  for (const id of players) {
    await db.execute({
      sql: "DELETE FROM progress WHERE player_id=?",
      args: [id],
    });
    await db.execute({
      sql: "DELETE FROM rate_limits WHERE key LIKE ?",
      args: [id + ":%"],
    });
    await db.execute({ sql: "DELETE FROM players WHERE id=?", args: [id] });
  }
  db.close();
}
