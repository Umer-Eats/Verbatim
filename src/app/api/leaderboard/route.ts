import { NextRequest, NextResponse } from "next/server";
import { database } from "@/lib/db";
import { dayKey } from "@/lib/game";
import { errorResponse } from "@/lib/service";
import { identity } from "@/lib/identity";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const db = await database();
    const who = await identity(request);
    const daily = request.nextUrl.searchParams.get("period") === "daily";
    const [counts, ranking, total] = await Promise.all([
      db.execute({
        sql: "SELECT points, COUNT(*) AS count FROM progress WHERE day=? AND points IS NOT NULL GROUP BY points",
        args: [dayKey()],
      }),
      db.execute({
        sql: `WITH scores AS (SELECT p.id,p.name,SUM(g.points) AS points,COUNT(*) AS played,SUM(CASE WHEN g.status='won' THEN 1 ELSE 0 END) AS solved FROM players p JOIN progress g ON g.player_id=p.id WHERE p.registered=1 AND g.points IS NOT NULL ${daily ? "AND g.day=?" : ""} GROUP BY p.id), ranked AS (SELECT *,RANK() OVER(ORDER BY points ASC) AS rank FROM scores) SELECT * FROM ranked ORDER BY points ASC,name ASC`,
        args: daily ? [dayKey()] : [],
      }),
      db.execute({
        sql: "SELECT COUNT(*) AS count FROM progress WHERE day=? AND points IS NOT NULL",
        args: [dayKey()],
      }),
    ]);
    const distribution = Array(6).fill(0);
    for (const row of counts.rows)
      distribution[Number(row.points) - 1] = Number(row.count);
    return NextResponse.json(
      {
        distribution,
        total: Number(total.rows[0].count),
        rows: ranking.rows.map((row) => ({
          rank: Number(row.rank),
          name: row.name,
          points: Number(row.points),
          played: Number(row.played),
          solved: Number(row.solved),
          you: row.id === who.id,
        })),
        local: !process.env.TURSO_DATABASE_URL,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
