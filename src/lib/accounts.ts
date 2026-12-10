import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import type { Client } from "@libsql/client/web";

export const sessionCookie = "verbatim_session";
export const sessionSeconds = 60 * 60 * 24 * 30;
export class AccountError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${(await derive(password, salt)).toString("hex")}`;
}
async function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, hash] = stored.split(":");
  if (algorithm !== "scrypt" || !salt || !/^[a-f0-9]{128}$/.test(hash || ""))
    return false;
  return timingSafeEqual(
    await derive(password, salt),
    Buffer.from(hash, "hex"),
  );
}
export async function accountSession(db: Client, token: string | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const result = await db.execute({
    sql: "SELECT p.id AS uid,p.name AS displayName FROM account_sessions s JOIN players p ON p.id=s.player_id WHERE s.token_hash=? AND s.expires_at>?",
    args: [digest(token), Date.now()],
  });
  const row = result.rows[0];
  return row
    ? { uid: String(row.uid), displayName: String(row.displayName) }
    : null;
}
export async function revokeSession(db: Client, token: string | undefined) {
  if (token)
    await db.execute({
      sql: "DELETE FROM account_sessions WHERE token_hash=?",
      args: [digest(token)],
    });
}
export async function authenticateAccount(
  db: Client,
  input: { action: string; email: string; password: string; name?: string },
  address: string,
) {
  const email = input.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new AccountError(400, "Enter a valid email address.");
  if (
    input.password.length > 256 ||
    input.password.length < (input.action === "signup" ? 12 : 1)
  )
    throw new AccountError(
      400,
      "Use a password between 12 and 256 characters.",
    );
  const name = input.name?.trim().slice(0, 40);
  if (input.action === "signup" && !name)
    throw new AccountError(400, "Enter a display name.");
  const now = Date.now();
  const window = Math.floor(now / 900000);
  // Database counters work across serverless instances; never store raw emails/IPs here.
  for (const [key, limit] of [
    ["email:" + email, 10],
    ["ip:" + address, 30],
  ] as const) {
    const result = await db.execute({
      sql: "INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count",
      args: ["auth:" + digest(key) + ":" + window, (window + 1) * 900000],
    });
    if (Number(result.rows[0].count) > limit)
      throw new AccountError(
        429,
        "Too many attempts. Please try again in 15 minutes.",
      );
  }
  let user: { uid: string; displayName: string };
  if (input.action === "signup") {
    const passwordHash = await hashPassword(input.password);
    user = { uid: "account:" + randomUUID(), displayName: name! };
    try {
      await db.batch(
        [
          {
            sql: "INSERT INTO players(id,name,registered) VALUES(?,?,1)",
            args: [user.uid, user.displayName],
          },
          {
            sql: "INSERT INTO accounts(player_id,email,password_hash) VALUES(?,?,?)",
            args: [user.uid, email, passwordHash],
          },
        ],
        "write",
      );
    } catch (error) {
      if (String((error as { code?: string }).code).includes("CONSTRAINT"))
        throw new AccountError(
          409,
          "Could not create this account. Try logging in instead.",
        );
      throw error;
    }
  } else {
    const result = await db.execute({
      sql: "SELECT a.password_hash,p.id,p.name FROM accounts a JOIN players p ON p.id=a.player_id WHERE a.email=?",
      args: [email],
    });
    const row = result.rows[0];
    // An unknown email still pays the password derivation cost.
    const valid = await verifyPassword(
      input.password,
      row
        ? String(row.password_hash)
        : `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`,
    );
    if (!row || !valid)
      throw new AccountError(401, "The email or password is incorrect.");
    user = { uid: String(row.id), displayName: String(row.name) };
  }
  const token = randomBytes(32).toString("hex");
  await db.execute({
    sql: "INSERT INTO account_sessions(token_hash,player_id,expires_at) VALUES(?,?,?)",
    args: [digest(token), user.uid, now + sessionSeconds * 1000],
  });
  await db.execute({
    sql: "DELETE FROM account_sessions WHERE expires_at<=?",
    args: [now],
  });
  await db.execute({
    sql: "DELETE FROM rate_limits WHERE expires_at<=?",
    args: [now],
  });
  return { user, token };
}
