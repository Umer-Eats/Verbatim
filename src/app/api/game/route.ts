import { NextRequest } from "next/server";
import { gameRequest, errorResponse } from "@/lib/service";
import { HttpError } from "@/lib/identity";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    return await gameRequest(request);
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    // Next.js can normalize the internal request URL to localhost. Validate
    // against the actual incoming Host so 127.0.0.1 and deployed domains work.
    let origin: URL | null = null;
    try {
      origin = new URL(request.headers.get("origin") || "");
    } catch {
      /* A missing or malformed origin is rejected below. */
    }
    if (
      !origin ||
      !["http:", "https:"].includes(origin.protocol) ||
      origin.host !== request.headers.get("host")
    )
      throw new HttpError(403, "Request origin is not allowed.");
    if (Number(request.headers.get("content-length") || 0) > 8192)
      throw new HttpError(413, "Submission is too long.");
    const text = await request.text();
    if (text.length > 8192) throw new HttpError(413, "Submission is too long.");
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      throw new HttpError(400, "Invalid submission.");
    }
    if (
      !body ||
      !["hint", "submit"].includes(body.type) ||
      typeof body.day !== "string" ||
      !Number.isInteger(body.expectedUsed) ||
      (body.type === "submit" &&
        (!Array.isArray(body.words) ||
          body.words.some((w: unknown) => typeof w !== "string")))
    )
      throw new HttpError(400, "Invalid submission.");
    return await gameRequest(request, body);
  } catch (error) {
    return errorResponse(error);
  }
}
