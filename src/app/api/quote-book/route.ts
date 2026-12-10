import { NextRequest, NextResponse } from "next/server";
import { database } from "@/lib/db";
import { dayKey } from "@/lib/game";
import { identity, HttpError } from "@/lib/identity";
import { errorResponse } from "@/lib/service";
import { readQuoteBook } from "@/lib/quote-book";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const who = await identity(request);
    const before = request.nextUrl.searchParams.get("before");
    if (
      before &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(before) ||
        !Number.isFinite(Date.parse(before)) ||
        new Date(before).toISOString().slice(0, 10) !== before)
    )
      throw new HttpError(400, "Invalid archive date.");
    const data = await readQuoteBook(
      await database(),
      who.id,
      dayKey(),
      before,
    );
    const response = NextResponse.json(
      {
        ...data,
        registered: who.registered,
        local: !process.env.TURSO_DATABASE_URL,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
          Vary: "Cookie, Authorization",
        },
      },
    );
    if (who.cookie)
      response.cookies.set("verbatim_guest", who.cookie, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 31536000,
        path: "/",
      });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
