import crypto from "node:crypto";

/**
 * Flutterwave Standard adapter — the second NGN rail for Local Employers
 * (PRD §2). Paystack is preferred when both are configured.
 *
 * Env: FLUTTERWAVE_SECRET_KEY (FLWSECK…), FLUTTERWAVE_SECRET_HASH (the
 * "secret hash" set on the dashboard webhook, echoed in the `verif-hash` header).
 */

const SECRET = process.env.FLUTTERWAVE_SECRET_KEY || "";
const BASE = "https://api.flutterwave.com/v3";

export function flutterwaveConfigured(): boolean {
  return SECRET.startsWith("FLWSECK");
}

function appUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return `${base}${path}`;
}

export async function createPayment(opts: {
  reference: string;
  amount: number;
  currency: string;
  email: string;
  description: string;
  callbackPath: string;
  metadata?: Record<string, unknown>;
}): Promise<string> {
  const res = await fetch(`${BASE}/payments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      tx_ref: opts.reference,
      amount: opts.amount,
      currency: opts.currency,
      redirect_url: appUrl(opts.callbackPath),
      customer: { email: opts.email },
      customizations: { title: "Oakvale", description: opts.description },
      meta: opts.metadata,
    }),
  });
  const json = await res.json();
  if (!res.ok || json.status !== "success" || !json.data?.link) {
    throw new Error(json.message || "Could not start Flutterwave checkout.");
  }
  return json.data.link as string;
}

/**
 * Confirms a transaction by our reference. Flutterwave asks integrators to
 * check status, amount and currency rather than trust the redirect.
 */
export async function verifyByReference(
  reference: string,
  expected?: { amount: number; currency: string },
): Promise<boolean> {
  const res = await fetch(
    `${BASE}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${SECRET}` } },
  );
  const json = await res.json().catch(() => ({}));
  const data = json?.data;
  if (!res.ok || json.status !== "success" || data?.status !== "successful") return false;
  if (data.tx_ref !== reference) return false;
  if (!expected) return true;
  return data.currency === expected.currency && Number(data.amount) >= expected.amount;
}

/** Constant-time check of the `verif-hash` webhook header. */
export function verifyWebhookHash(header: string | null): boolean {
  const hash = process.env.FLUTTERWAVE_SECRET_HASH || "";
  if (!hash || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
