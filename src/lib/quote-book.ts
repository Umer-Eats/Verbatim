import type { Client } from "@libsql/client";
import type { Progress } from "./game";

export type BookEntry = {
  day: string;
  author: string;
  date: string;
  quote: string | null;
  source: string | null;
  hint: string | null;
  status: "won" | "lost" | "unfinished" | "playing";
  used: number;
  points: number | null;
  hinted: boolean;
  attempts: Progress["attempts"];
};
export type BookPage = {
  entries: BookEntry[];
  nextCursor: string | null;
  summary: { played: number; solved: number; points: number };
  registered: boolean;
  local: boolean;
};

// Identity is supplied only by the verified server session, never a URL parameter.
export async function readQuoteBook(
  db: Pick<Client, "execute">,
  playerId: string,
  today: string,
  before: string | null = null,
) {
  const [history, totals] = await Promise.all([
    db.execute({
      sql: `SELECT g.day,g.data AS progress_data,p.data AS quote_data FROM progress g JOIN puzzles p ON p.day=g.day WHERE g.player_id=? AND g.day<=? ${before ? "AND g.day<?" : ""} ORDER BY g.day DESC LIMIT 31`,
      args: before ? [playerId, today, before] : [playerId, today],
    }),
    db.execute({
      sql: "SELECT COUNT(*) AS played,COALESCE(SUM(CASE WHEN status='won' THEN 1 ELSE 0 END),0) AS solved,COALESCE(SUM(points),0) AS points FROM progress WHERE player_id=? AND day<=?",
      args: [playerId, today],
    }),
  ]);
  const entries: BookEntry[] = history.rows.slice(0, 30).map((row) => {
    const progress: Progress = JSON.parse(String(row.progress_data));
    const quote: {
      text: string;
      author: string;
      date: string;
      source: string;
      hint: string;
    } = JSON.parse(String(row.quote_data));
    const day = String(row.day);
    const revealed = day < today || progress.status !== "playing";
    return {
      day,
      author: quote.author,
      date: quote.date,
      quote: revealed ? quote.text : null,
      source: revealed ? quote.source : null,
      hint: progress.hinted ? quote.hint : null,
      status:
        day < today && progress.status === "playing"
          ? "unfinished"
          : progress.status,
      used: progress.used,
      points: progress.points,
      hinted: progress.hinted,
      attempts: progress.attempts,
    };
  });
  const summary = totals.rows[0];
  return {
    entries,
    nextCursor: history.rows.length > 30 ? entries.at(-1)!.day : null,
    summary: {
      played: Number(summary.played),
      solved: Number(summary.solved),
      points: Number(summary.points),
    },
  };
}
