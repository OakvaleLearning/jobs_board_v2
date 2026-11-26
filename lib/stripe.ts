import crypto from "node:crypto";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { planPrice, planTierLabels } from "@/lib/plans";
import type { Currency, PlanTier } from "@/generated/prisma/client";

/**
 * Stripe adapter for Diaspora Sponsor billing (PRD §2, §5.1).
 *
 * - Plans are real Stripe Subscriptions created through Checkout
 *   (`mode: "subscription"`), so Stripe owns renewal, retries and dunning.
 *   Renewals reach Oakvale only through the webhook (`invoice.payment_succeeded`).
 * - Add-on interview credits are one-off Checkout payments.
 * - Catalog objects are created on first use: one Product per plan tier, one
 *   monthly Price per currency, found again by `lookup_key`. Changing a price
 *   in `lib/plans.ts` mints a new Price and moves the lookup key across.
 *
 * Credentials: `STRIPE_SECRET_KEY` (a restricted `rk_…` key is recommended) and
 * `STRIPE_WEBHOOK_SECRET` for `/api/v1/webhooks/stripe`.
 */

const KEY = process.env.STRIPE_SECRET_KEY || "";

export function stripeConfigured(): boolean {
  return /^(sk|rk)_(test|live)_/.test(KEY);
}

let client: Stripe | null = null;
export function stripe(): Stripe {
  if (!stripeConfigured()) throw new Error("Stripe is not configured.");
  client ??= new Stripe(KEY, { apiVersion: "2026-11-18.endive" });
  return client;
}

function appUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return `${base}${path}`;
}

/** Stripe amounts are in minor units; every currency we bill in has 2 decimals. */
const toMinor = (amount: number) => Math.round(amount * 100);

/** Tags sessions so the flows can be compared in the Dashboard. */
function integrationIdentifier(flow: string): string {
  const letters = Array.from(crypto.randomBytes(8), (b) => String.fromCharCode(97 + (b % 26))).join("");
  return `oakvale_${flow}_${letters}`;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

const planProductId = (tier: PlanTier) => `oakvale_diaspora_${tier.toLowerCase()}`;
const CREDIT_PRODUCT_ID = "oakvale_interview_credit";

export const planLookupKey = (tier: PlanTier, currency: Currency) =>
  `oakvale_diaspora_${tier.toLowerCase()}_${currency.toLowerCase()}_monthly`;

/** Reverses `planLookupKey` — used to read the tier back off a subscription. */
export function tierFromLookupKey(key: string | null | undefined): PlanTier | null {
  const m = key?.match(/^oakvale_diaspora_(standard|premium)_/);
  return m ? (m[1].toUpperCase() as PlanTier) : null;
}

async function ensureProduct(id: string, name: string): Promise<string> {
  try {
    await stripe().products.retrieve(id);
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode !== 404) throw e;
    await stripe().products.create({ id, name });
  }
  return id;
}

/** The recurring Price for a Diaspora plan in a currency, created if missing. */
export async function ensurePlanPrice(tier: PlanTier, currency: Currency): Promise<string> {
  const lookupKey = planLookupKey(tier, currency);
  const unitAmount = toMinor(planPrice("DIASPORA_GLOBAL", tier, currency));

  const existing = await stripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = existing.data[0];
  if (price && price.unit_amount === unitAmount) return price.id;

  const product = await ensureProduct(
    planProductId(tier),
    `Oakvale ${planTierLabels[tier]} — Diaspora Sponsor`,
  );
  const created = await stripe().prices.create({
    product,
    currency: currency.toLowerCase(),
    unit_amount: unitAmount,
    recurring: { interval: "month" },
    lookup_key: lookupKey,
    // Moves the key off a stale price when lib/plans.ts changes.
    transfer_lookup_key: true,
  });
  return created.id;
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

/** One Stripe Customer per employer, created on first checkout. */
export async function ensureCustomer(employerId: string, email: string): Promise<string> {
  const employer = await prisma.employerProfile.findUniqueOrThrow({
    where: { id: employerId },
    select: { stripeCustomerId: true, orgName: true, contactName: true },
  });
  if (employer.stripeCustomerId) return employer.stripeCustomerId;

  const customer = await stripe().customers.create(
    {
      email,
      name: employer.orgName ?? employer.contactName ?? undefined,
      metadata: { employerId },
    },
    { idempotencyKey: `customer-${employerId}` },
  );
  await prisma.employerProfile.update({
    where: { id: employerId },
    data: { stripeCustomerId: customer.id },
  });
  return customer.id;
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export type StripeCheckoutArgs = {
  employerId: string;
  email: string;
  currency: Currency;
  reference: string;
  invoiceId: string;
  callbackPath: string;
  cancelPath: string;
  purchase: { kind: "PLAN_SUBSCRIPTION"; tier: PlanTier } | { kind: "INTERVIEW_CREDIT"; quantity: number; unitAmount: number };
};

export async function createCheckoutSession(args: StripeCheckoutArgs) {
  const customer = await ensureCustomer(args.employerId, args.email);
  const metadata = { invoiceId: args.invoiceId, reference: args.reference, employerId: args.employerId };
  const common = {
    customer,
    client_reference_id: args.reference,
    success_url: appUrl(args.callbackPath),
    cancel_url: appUrl(args.cancelPath),
    metadata,
  };

  if (args.purchase.kind === "PLAN_SUBSCRIPTION") {
    const price = await ensurePlanPrice(args.purchase.tier, args.currency);
    return stripe().checkout.sessions.create(
      {
        ...common,
        mode: "subscription",
        line_items: [{ price, quantity: 1 }],
        subscription_data: { metadata: { employerId: args.employerId, tier: args.purchase.tier } },
        integration_identifier: integrationIdentifier("plan"),
      },
      { idempotencyKey: `checkout-${args.reference}` },
    );
  }

  const product = await ensureProduct(CREDIT_PRODUCT_ID, "Oakvale interview credit");
  return stripe().checkout.sessions.create(
    {
      ...common,
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: args.currency.toLowerCase(),
            product,
            unit_amount: toMinor(args.purchase.unitAmount),
          },
          quantity: args.purchase.quantity,
        },
      ],
      integration_identifier: integrationIdentifier("credits"),
    },
    { idempotencyKey: `checkout-${args.reference}` },
  );
}

/** What a completed session bought, in the terms fulfilment needs. */
export type SettledSession = {
  paid: boolean;
  recurring?: { subscriptionId: string; customerId: string; periodEnd: Date };
};

/** Reads the end of a subscription's current period (on its items, in this API version). */
export function subscriptionPeriodEnd(sub: Stripe.Subscription): Date | undefined {
  const ends = sub.items.data.map((i) => i.current_period_end).filter(Boolean);
  return ends.length ? new Date(Math.min(...ends) * 1000) : undefined;
}

/** Inspects a Checkout Session. Fulfil only when it is paid. */
export async function readSession(sessionId: string): Promise<SettledSession> {
  const session = await stripe().checkout.sessions.retrieve(sessionId, {
    expand: ["subscription"],
  });
  return settledFrom(session);
}

export function settledFrom(session: Stripe.Checkout.Session): SettledSession {
  // `no_payment_required` counts (e.g. a 100% coupon); `unpaid` never does —
  // a delayed payment method completes the session before the money arrives.
  const paid = session.status === "complete" && session.payment_status !== "unpaid";
  if (!paid) return { paid: false };

  const sub = session.subscription;
  if (sub && typeof sub === "object") {
    const periodEnd = subscriptionPeriodEnd(sub);
    if (periodEnd) {
      return {
        paid,
        recurring: {
          subscriptionId: sub.id,
          customerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
          periodEnd,
        },
      };
    }
  }
  return { paid };
}

// ---------------------------------------------------------------------------
// Subscription management
// ---------------------------------------------------------------------------

/** Moves an existing subscription to another tier, prorating the difference. */
export async function changeSubscriptionTier(subscriptionId: string, tier: PlanTier, currency: Currency) {
  const sub = await stripe().subscriptions.retrieve(subscriptionId);
  const item = sub.items.data[0];
  const price = await ensurePlanPrice(tier, currency);
  return stripe().subscriptions.update(subscriptionId, {
    items: [{ id: item.id, price }],
    proration_behavior: "always_invoice",
    cancel_at_period_end: false,
    metadata: { ...sub.metadata, tier },
  });
}

export async function setCancelAtPeriodEnd(subscriptionId: string, cancel: boolean) {
  return stripe().subscriptions.update(subscriptionId, { cancel_at_period_end: cancel });
}

/** A Customer Portal link for updating cards and viewing Stripe receipts. */
export async function billingPortalUrl(customerId: string, returnPath: string): Promise<string> {
  const session = await stripe().billingPortal.sessions.create({
    customer: customerId,
    return_url: appUrl(returnPath),
  });
  return session.url;
}

/** Verifies and parses a webhook delivery. Throws on a bad signature. */
export function constructWebhookEvent(rawBody: string, signature: string | null): Stripe.Event {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || "";
  if (!secret || !signature) throw new Error("Missing Stripe webhook secret or signature.");
  return stripe().webhooks.constructEvent(rawBody, signature, secret);
}
