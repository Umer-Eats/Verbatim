import { NextRequest, NextResponse } from "next/server";
import { database } from "@/lib/db";
import {
  AccountError,
  accountSession,
  authenticateAccount,
  revokeSession,
  sessionCookie,
  sessionSeconds,
} from "@/lib/accounts";
import { errorResponse } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(sessionCookie)?.value;
    return NextResponse.json(
      { user: token ? await accountSession(await database(), token) : null },
      { headers },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    let origin: URL;
    try {
      origin = new URL(request.headers.get("origin") || "");
    } catch {
      throw new AccountError(403, "Request origin is not allowed.");
    }
    if (
      !["http:", "https:"].includes(origin.protocol) ||
      origin.host !== request.headers.get("host")
    )
      throw new AccountError(403, "Request origin is not allowed.");
    if (Number(request.headers.get("content-length") || 0) > 8192)
      throw new AccountError(413, "Request is too long.");
    // Bound streamed requests too, before parsing or hashing passwords.
    const reader = request.body?.getReader();
    let text = "";
    if (reader) {
      const decoder = new TextDecoder();
      let size = 0;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 8192) {
          await reader.cancel();
          throw new AccountError(413, "Request is too long.");
        }
        text += decoder.decode(chunk.value, { stream: true });
      }
      text += decoder.decode();
    }
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      throw new AccountError(400, "Invalid request.");
    }
    if (!body || !["signup", "login", "logout"].includes(body.action))
      throw new AccountError(400, "Invalid request.");
    const db = await database();
    const previous = request.cookies.get(sessionCookie)?.value;
    if (body.action === "logout") {
      await revokeSession(db, previous);
      const response = NextResponse.json({ user: null }, { headers });
      response.cookies.set(sessionCookie, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return response;
    }
    if (
      typeof body.email !== "string" ||
      typeof body.password !== "string" ||
      (body.name !== undefined && typeof body.name !== "string")
    )
      throw new AccountError(400, "Invalid account details.");
    const result = await authenticateAccount(
      db,
      body,
      request.headers.get("x-real-ip") || "unknown",
    );
    await revokeSession(db, previous);
    const response = NextResponse.json({ user: result.user }, { headers });
    response.cookies.set(sessionCookie, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: sessionSeconds,
    });
    return response;
  } catch (error) {
    if (error instanceof AccountError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers },
      );
    return errorResponse(error);
  }
}
