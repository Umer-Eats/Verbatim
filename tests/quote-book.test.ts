import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient, type Client } from "@libsql/client";
import { readFile } from "node:fs/promises";
import { readQuoteBook } from "../src/lib/quote-book";
import { emptyProgress, type Progress } from "../src/lib/game";

async function fixture() {
  const db = createClient({ url: "file::memory:" });
  await db.executeMultiple(
    await readFile("migrations/001_initial.sql", "utf8"),
  );
  await db.batch(
    [
      "INSERT INTO players(id,name) VALUES('me','Me')",
      "INSERT INTO players(id,name) VALUES('other','Other')",
    ],
    "write",
  );
  return db;
}
async function insert(
  db: Client,
  who: string,
  day: string,
  progress: Progress,
) {
  const quote = {
    text: "A private quote",
    author: "Example",
    date: "1900",
    source: "https://example.com",
    hint: "A clue",
  };
  await db.batch(
    [
      {
        sql: "INSERT OR IGNORE INTO puzzles(day,data) VALUES(?,?)",
        args: [day, JSON.stringify(quote)],
      },
      {
        sql: "INSERT INTO progress(player_id,day,data,used,points,status) VALUES(?,?,?,?,?,?)",
        args: [
          who,
          day,
          JSON.stringify(progress),
          progress.used,
          progress.points,
          progress.status,
        ],
      },
    ],
    "write",
  );
}
test("quote book is private and never reveals an active answer or a future puzzle", async () => {
  const db = await fixture();
  try {
    await insert(db, "me", "2026-12-10", { ...emptyProgress(), used: 1 });
    await insert(db, "other", "2026-12-09", {
      ...emptyProgress(),
      status: "won",
      used: 1,
      points: 1,
    });
    await insert(db, "me", "2026-12-11", {
      ...emptyProgress(),
      status: "won",
      used: 1,
      points: 1,
    });
    const book = await readQuoteBook(db, "me", "2026-12-10");
    assert.equal(book.entries.length, 30);
    assert.equal(book.entries[0].day, "2026-12-10");
    assert.equal(book.entries[0].quote, null);
    assert.equal(book.entries[0].source, null);
    assert.equal(book.summary.played, 1);
    assert.equal(book.summary.points, 0);
    const otherDay = book.entries.find((entry) => entry.day === "2026-12-09")!;
    assert.equal(otherDay.status, "unplayed");
    assert.equal(otherDay.points, null);
    assert.deepEqual(otherDay.attempts, []);
    assert.ok(book.entries.every((entry) => entry.day <= "2026-12-10"));
  } finally {
    db.close();
  }
});

test("released unplayed quotes appear from November 1 without creating player results", async () => {
  const db = await fixture();
  try {
    const beforeLaunch = await readQuoteBook(db, "me", "2026-10-31");
    assert.equal(beforeLaunch.entries.length, 0);
    const first = await readQuoteBook(db, "me", "2026-11-01");
    assert.equal(first.entries.length, 1);
    assert.equal(first.entries[0].quote, null);
    assert.equal(first.entries[0].status, "unplayed");
    const next = await readQuoteBook(db, "me", "2026-11-02");
    assert.equal(next.entries[1].quote, null);
    assert.equal(next.entries[1].source, null);
    assert.equal(next.entries[1].day, "2026-11-01");
    assert.deepEqual(next.summary, { played: 0, solved: 0, points: 0 });
    assert.equal(
      (await db.execute("SELECT COUNT(*) AS total FROM progress")).rows[0]
        .total,
      0,
    );
    assert.equal(
      (await db.execute("SELECT MAX(day) AS last FROM puzzles")).rows[0].last,
      "2026-11-02",
    );
  } finally {
    db.close();
  }
});

test("direct day lookups and future cursors cannot reveal future quotes", async () => {
  const db = await fixture();
  try {
    await insert(db, "me", "2027-01-01", {
      ...emptyProgress(),
      status: "won",
      used: 1,
      points: 1,
    });
    const future = await readQuoteBook(
      db,
      "me",
      "2026-12-31",
      null,
      "2027-01-01",
    );
    assert.deepEqual(future.entries, []);
    assert.equal(future.summary.played, 0);
    const cursor = await readQuoteBook(db, "me", "2026-12-31", "2028-01-01");
    assert.ok(cursor.entries.every((entry) => entry.day <= "2026-12-31"));
    const release = await readQuoteBook(
      db,
      "other",
      "2027-01-01",
      null,
      "2027-01-01",
    );
    assert.equal(release.entries.length, 1);
    assert.equal(release.entries[0].status, "unplayed");
    assert.equal(release.entries[0].quote, null);
    const past = await readQuoteBook(
      db,
      "other",
      "2027-01-02",
      null,
      "2027-01-01",
    );
    assert.equal(past.entries[0].quote, null);
    assert.deepEqual(past.entries[0].attempts, []);
  } finally {
    db.close();
  }
});
test("past games can resume without revealing answers and completed results retain scores", async () => {
  const db = await fixture();
  try {
    const attempt = { words: ["a", "guess"], scores: [1, 0] };
    await insert(db, "me", "2026-12-09", {
      ...emptyProgress(),
      used: 2,
      hinted: true,
      attempts: [attempt],
    });
    await insert(db, "me", "2026-12-10", {
      ...emptyProgress(),
      used: 3,
      status: "won",
      points: 3,
      attempts: [attempt],
    });
    const book = await readQuoteBook(db, "me", "2026-12-10");
    assert.deepEqual(
      book.entries.slice(0, 2).map((e) => e.day),
      ["2026-12-10", "2026-12-09"],
    );
    assert.equal(book.entries[0].quote, "A private quote");
    assert.equal(book.entries[1].status, "playing");
    assert.equal(book.entries[1].quote, null);
    assert.equal(book.entries[1].source, null);
    assert.equal(book.entries[1].points, null);
    assert.equal(book.entries[1].hint, "A clue");
    assert.deepEqual(book.entries[1].attempts, [attempt]);
    assert.deepEqual(book.summary, { played: 2, solved: 1, points: 3 });
  } finally {
    db.close();
  }
});
test("older pages contain no duplicates and totals cover the entire archive", async () => {
  const db = await fixture();
  try {
    for (let i = 0; i < 35; i++) {
      const day = new Date(Date.UTC(2026, 11, 9 - i))
        .toISOString()
        .slice(0, 10);
      await insert(db, "me", day, {
        ...emptyProgress(),
        used: 2,
        status: "won",
        points: 2,
      });
    }
    const first = await readQuoteBook(db, "me", "2026-12-10");
    assert.equal(first.entries.length, 30);
    assert.ok(first.nextCursor);
    const second = await readQuoteBook(
      db,
      "me",
      "2026-12-10",
      first.nextCursor,
    );
    assert.equal(second.entries.length, 10);
    assert.equal(second.nextCursor, null);
    assert.equal(
      new Set([...first.entries, ...second.entries].map((e) => e.day)).size,
      40,
    );
    assert.deepEqual(second.summary, { played: 35, solved: 35, points: 70 });
  } finally {
    db.close();
  }
});
