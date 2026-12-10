import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { accountSession, sessionCookie } from "./accounts";
import { database } from "./db";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function secret() {
  if (process.env.VERCEL && !process.env.SESSION_SECRET)
    throw new Error("Set SESSION_SECRET before deploying.");
  return process.env.SESSION_SECRET || "verbatim-local-development-only";
}
function sign(id: string) {
  return createHmac("sha256", secret()).update(id).digest("hex");
}
export function guestId(request: NextRequest) {
  const cookie = request.cookies.get("verbatim_guest")?.value;
  if (!cookie) return null;
  const [id, signature] = cookie.split(".");
  if (!id || !signature || !/^[a-f0-9]{64}$/.test(signature)) return null;
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id)))
    ? id
    : null;
}
export async function identity(request: NextRequest) {
  const guest = guestId(request);
  const token = request.cookies.get(sessionCookie)?.value;
  const account = token ? await accountSession(await database(), token) : null;
  if (account)
    return {
      id: account.uid,
      name: account.displayName,
      registered: true,
      guest,
      cookie: null,
    };
  const authorization = request.headers.get("authorization");
  if (authorization) {
    if (!authorization.startsWith("Bearer "))
      throw new HttpError(401, "Please sign in again.");
    try {
      const [{ cert, getApps, initializeApp }, { getAuth }] = await Promise.all(
        [import("firebase-admin/app"), import("firebase-admin/auth")],
      );
      if (!getApps().length)
        initializeApp({
          credential: cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
          }),
        });
      const token = await getAuth().verifyIdToken(authorization.slice(7), true);
      // Public names never fall back to the private email address.
      return {
        id: "user:" + token.uid,
        name: String(token.name || "Word lover").slice(0, 40),
        registered: true,
        guest,
        cookie: null,
      };
    } catch {
      throw new HttpError(
        401,
        "Your session could not be verified. Please sign in again.",
      );
    }
  }
  const id = guest || "guest:" + randomUUID();
  return {
    id,
    name: "Guest",
    registered: false,
    guest: null,
    cookie: guest ? null : id + "." + sign(id),
  };
}
