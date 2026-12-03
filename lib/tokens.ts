import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Stateless signed tokens for email links (password reset, email
 * verification). Nothing is stored: the token carries the user id and expiry,
 * and its signature also covers a `binding` value the caller supplies. For a
 * password reset the binding is the current password hash, so the link stops
 * working as soon as the password changes, which makes it single use.
 */

type Purpose = "reset" | "verify";

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set.");
  return s;
}

function sign(purpose: Purpose, userId: string, expires: number, binding: string): string {
  return createHmac("sha256", secret())
    .update(`${purpose}|${userId}|${expires}|${binding}`)
    .digest("base64url");
}

export function createToken(purpose: Purpose, userId: string, binding: string, ttlMinutes: number): string {
  const expires = Date.now() + ttlMinutes * 60_000;
  const payload = Buffer.from(`${userId}.${expires}`).toString("base64url");
  return `${payload}.${sign(purpose, userId, expires, binding)}`;
}

/** Reads the user id out of a token without trusting it. Verify before acting. */
export function tokenUserId(token: string): string | null {
  const [payload] = token.split(".");
  if (!payload) return null;
  const [userId] = Buffer.from(payload, "base64url").toString().split(".");
  return userId || null;
}

export function verifyToken(purpose: Purpose, token: string, binding: string): boolean {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const [userId, exp] = Buffer.from(payload, "base64url").toString().split(".");
  const expires = Number(exp);
  if (!userId || !Number.isFinite(expires) || expires < Date.now()) return false;
  const expected = Buffer.from(sign(purpose, userId, expires, binding));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function appUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}
