import crypto from "node:crypto";

/**
 * Virtual interview meeting links (US-3.1, PRD §5.2).
 *
 * With `DAILY_API_KEY` set, each interview gets a Daily.co room that is
 * *bounded*: it cannot be joined before shortly ahead of the earliest proposed
 * slot and expires (ejecting anyone still inside) after the latest one. When
 * the worker confirms a time, the window is tightened to that slot.
 *
 * Without a key it falls back to a Jitsi Meet room (no account needed), which
 * is unbounded — fine for development, not what the PRD asks for in production.
 *
 * Either way the room name is derived from the application id plus a server
 * secret, so the same interview always resolves to the same room and the name
 * can't be guessed from the application id alone.
 */

const DAILY_API = "https://api.daily.co/v1";
const DAILY_KEY = process.env.DAILY_API_KEY || "";
const FALLBACK_BASE = process.env.INTERVIEW_MEETING_BASE_URL || "https://meet.jit.si";

/** Joinable this long before the slot starts. */
const OPEN_BEFORE_MS = 15 * 60 * 1000;
/** Room closes this long after the slot starts. */
const CLOSE_AFTER_MS = 2 * 60 * 60 * 1000;
/** Window used when no proposed time can be parsed. */
const DEFAULT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export function videoProviderConfigured(): boolean {
  return DAILY_KEY.length > 0;
}

function roomName(applicationId: string): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "oakvale-dev";
  const room = crypto
    .createHmac("sha256", secret)
    .update(`interview:${applicationId}`)
    .digest("hex")
    .slice(0, 20);
  return `oakvale-${room}`;
}

/** The [opens, closes] window covering every given slot. */
export function meetingWindow(times: (string | Date)[], now = new Date()): { nbf: Date; exp: Date } {
  const slots = times
    .map((t) => new Date(t))
    .filter((d) => !Number.isNaN(d.getTime()))
    .map((d) => d.getTime());

  if (slots.length === 0) {
    return { nbf: now, exp: new Date(now.getTime() + DEFAULT_WINDOW_MS) };
  }
  const earliest = Math.min(...slots);
  const latest = Math.max(...slots);
  const nbf = new Date(Math.max(now.getTime(), earliest - OPEN_BEFORE_MS));
  // Never issue a room that has already closed.
  const exp = new Date(Math.max(latest + CLOSE_AFTER_MS, now.getTime() + CLOSE_AFTER_MS));
  return { nbf, exp };
}

async function daily(path: string, body: unknown) {
  const res = await fetch(`${DAILY_API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${DAILY_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { url?: string; info?: string; error?: string };
  return { ok: res.ok, status: res.status, json };
}

/**
 * Creates (or re-bounds) the meeting room for an interview and returns its URL.
 * Safe to call repeatedly — a reschedule simply moves the window.
 */
export async function ensureMeetingLink(
  applicationId: string,
  times: (string | Date)[],
): Promise<string> {
  const name = roomName(applicationId);

  if (!videoProviderConfigured()) {
    return `${FALLBACK_BASE.replace(/\/$/, "")}/${name}`;
  }

  const { nbf, exp } = meetingWindow(times);
  const properties = {
    nbf: Math.floor(nbf.getTime() / 1000),
    exp: Math.floor(exp.getTime() / 1000),
    eject_at_room_exp: true,
    enable_prejoin_ui: true,
    max_participants: 4,
  };

  // Try to create; if the room already exists (a reschedule), update its window.
  const created = await daily("/rooms", { name, privacy: "public", properties });
  if (created.ok && created.json.url) return created.json.url;

  const updated = await daily(`/rooms/${name}`, { properties });
  if (updated.ok && updated.json.url) return updated.json.url;

  throw new Error(
    `Could not create the video room (${updated.json.error ?? created.json.error ?? updated.status}).`,
  );
}
