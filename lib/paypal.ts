/**
 * PayPal Orders v2 adapter — the second FX rail for Diaspora Sponsors (PRD §2).
 *
 * Used for one-off checkouts (a month of plan access, or add-on credits) when
 * Stripe isn't configured. The employer approves on PayPal, returns to Oakvale,
 * and the order is captured server-side; the webhook captures too, so closing
 * the tab after approving still settles.
 *
 * Env: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV ("live" | "sandbox"),
 * PAYPAL_WEBHOOK_ID (for signature verification at /api/v1/webhooks/paypal).
 */

const CLIENT_ID = process.env.PAYPAL_CLIENT_ID || "";
const CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || "";
const BASE =
  process.env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

export function paypalConfigured(): boolean {
  return Boolean(CLIENT_ID && CLIENT_SECRET);
}

function appUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return `${base}${path}`;
}

let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const res = await fetch(`${BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error_description || "PayPal authentication failed.");
  cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

type Order = {
  id: string;
  status: string;
  links?: { rel: string; href: string }[];
  purchase_units?: {
    custom_id?: string;
    amount?: { currency_code: string; value: string };
    payments?: { captures?: { status: string; amount: { currency_code: string; value: string } }[] };
  }[];
};

export async function createOrder(opts: {
  reference: string;
  amount: number;
  currency: string;
  description: string;
  callbackPath: string;
  cancelPath: string;
}): Promise<{ id: string; approveUrl: string }> {
  const { ok, json } = await api("/v2/checkout/orders", {
    method: "POST",
    headers: { "PayPal-Request-Id": `order-${opts.reference}` },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: opts.reference,
          invoice_id: opts.reference,
          description: opts.description.slice(0, 127),
          amount: { currency_code: opts.currency, value: opts.amount.toFixed(2) },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "Oakvale",
            user_action: "PAY_NOW",
            shipping_preference: "NO_SHIPPING",
            return_url: appUrl(opts.callbackPath),
            cancel_url: appUrl(opts.cancelPath),
          },
        },
      },
    }),
  });
  const order = json as Order;
  const approveUrl = order.links?.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
  if (!ok || !approveUrl) throw new Error("Could not start PayPal checkout.");
  return { id: order.id, approveUrl };
}

function completedCapture(order: Order, expected?: { amount: number; currency: string }): boolean {
  const unit = order.purchase_units?.[0];
  const capture = unit?.payments?.captures?.find((c) => c.status === "COMPLETED");
  if (order.status !== "COMPLETED" || !capture) return false;
  if (!expected) return true;
  return (
    capture.amount.currency_code === expected.currency &&
    Number(capture.amount.value) >= expected.amount
  );
}

/**
 * Captures an approved order (idempotent — an already-captured order is read
 * back instead) and reports whether the expected amount was collected.
 */
export async function captureOrder(
  orderId: string,
  expected?: { amount: number; currency: string },
): Promise<boolean> {
  const capture = await api(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    headers: { "PayPal-Request-Id": `capture-${orderId}` },
  });
  if (capture.ok) return completedCapture(capture.json as Order, expected);

  // Already captured, or not yet approved: read the order's current state.
  const current = await api(`/v2/checkout/orders/${encodeURIComponent(orderId)}`);
  return current.ok && completedCapture(current.json as Order, expected);
}

/** Verifies a webhook delivery with PayPal's verify-webhook-signature API. */
export async function verifyWebhook(headers: Headers, event: unknown): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID || "";
  if (!paypalConfigured() || !webhookId) return false;
  const { ok, json } = await api("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: JSON.stringify({
      auth_algo: headers.get("paypal-auth-algo"),
      cert_url: headers.get("paypal-cert-url"),
      transmission_id: headers.get("paypal-transmission-id"),
      transmission_sig: headers.get("paypal-transmission-sig"),
      transmission_time: headers.get("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    }),
  });
  return ok && json.verification_status === "SUCCESS";
}
