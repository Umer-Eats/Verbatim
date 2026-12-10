import "server-only";
import { database } from "./db";
import { dailyQuote } from "./quotes";
import { advance, dayKey, emptyProgress, type Progress } from "./game";
import { HttpError, identity } from "./identity";
import { NextRequest, NextResponse } from "next/server";
import { createWordBank } from "./word-bank";
import { collectionStart } from "./quote-collection";
type Quote = ReturnType<typeof dailyQuote>;
export async function gameRequest(
  request: NextRequest,
  action?: {
    type: "hint" | "submit";
    words?: string[];
    day: string;
    expectedUsed: number;
  },
) {
  const today = dayKey();
  const requestedDay = request.nextUrl.searchParams.get("day");
  const day = requestedDay ?? today;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    throw new HttpError(400, "Invalid puzzle date.");
  if (day < collectionStart || day > today)
    throw new HttpError(404, "This quote is not available yet.");
  const who = await identity(request);
  const db = await database();
  const tx = await db.transaction("write");
  try {
    await tx.execute({
      sql: "INSERT INTO players(id,name,registered) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name",
      args: [who.id, who.name, Number(who.registered)],
    });
    await tx.execute({
      sql: "INSERT OR IGNORE INTO puzzles(day,data) VALUES(?,?)",
      args: [day, JSON.stringify(dailyQuote(day))],
    });
    // Move authoritative guest records at login; never import client-provided scores.
    if (who.registered && who.guest) {
      await tx.execute({
        sql: "INSERT OR IGNORE INTO progress(player_id,day,data,used,points,status,updated_at) SELECT ?,day,data,used,points,status,updated_at FROM progress WHERE player_id=?",
        args: [who.id, who.guest],
      });
      await tx.execute({
        sql: "DELETE FROM progress WHERE player_id=?",
        args: [who.guest],
      });
    }
    const quote = JSON.parse(
      String(
        (
          await tx.execute({
            sql: "SELECT data FROM puzzles WHERE day=?",
            args: [day],
          })
        ).rows[0].data,
      ),
    ) as Quote;
    const row = (
      await tx.execute({
        sql: "SELECT data FROM progress WHERE player_id=? AND day=?",
        args: [who.id, day],
      })
    ).rows[0];
    let progress: Progress = row
      ? JSON.parse(String(row.data))
      : emptyProgress();
    if (action) {
      if (action.day !== day)
        throw new HttpError(
          409,
          "A new daily quote is ready. Refresh to play.",
        );
      if (action.expectedUsed !== progress.used)
        throw new HttpError(
          409,
          "Your progress changed in another tab. Refresh to continue.",
        );
      const window = Math.floor(Date.now() / 60000);
      const key = who.id + ":" + window;
      await tx.execute({
        sql: "INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1",
        args: [key, (window + 2) * 60000],
      });
      const count = Number(
        (
          await tx.execute({
            sql: "SELECT count FROM rate_limits WHERE key=?",
            args: [key],
          })
        ).rows[0].count,
      );
      if (count > 12)
        throw new HttpError(429, "Take a moment before trying again.");
      progress = advance(
        progress,
        action.type,
        quote.text.split(" "),
        action.words,
      );
      await tx.execute({
        sql: "INSERT INTO progress(player_id,day,data,used,points,status) VALUES(?,?,?,?,?,?) ON CONFLICT(player_id,day) DO UPDATE SET data=excluded.data,used=excluded.used,points=excluded.points,status=excluded.status,updated_at=CURRENT_TIMESTAMP",
        args: [
          who.id,
          day,
          JSON.stringify(progress),
          progress.used,
          progress.points,
          progress.status,
        ],
      });
      await tx.execute({
        sql: "DELETE FROM rate_limits WHERE expires_at < ?",
        args: [Date.now()],
      });
    }
    await tx.commit();
    const response = NextResponse.json({
      day,
      number:
        Math.floor(Date.parse(day) / 86400000) -
        Math.floor(Date.parse("2026-11-01") / 86400000) +
        1,
      author: quote.author,
      date: quote.date,
      wordCount: quote.text.split(" ").length,
      wordBank: createWordBank(quote.text.split(" "), day),
      hint: progress.hinted ? quote.hint : null,
      answer: progress.status !== "playing" ? quote.text : null,
      source: progress.status !== "playing" ? quote.source : null,
      progress,
      local: !process.env.TURSO_DATABASE_URL,
    });
    if (who.cookie)
      response.cookies.set("verbatim_guest", who.cookie, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 31536000,
        path: "/",
      });
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Vary", "Cookie, Authorization");
    return response;
  } finally {
    if (!tx.closed) await tx.rollback();
  }
}
export function errorResponse(error: unknown) {
  if (error instanceof HttpError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  if (error instanceof Error && /already|every space/.test(error.message))
    return NextResponse.json({ error: error.message }, { status: 400 });
  console.error(
    "Verbatim request failed:",
    error instanceof Error ? error.message : "Unknown error",
  );
  return NextResponse.json(
    {
      error:
        "Could not load Verbatim. Check the server configuration or try again.",
    },
    { status: 503 },
  );
}
