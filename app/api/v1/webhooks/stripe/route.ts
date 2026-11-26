import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { notify, notifyAdmins } from "@/lib/notifications";
import {
  constructWebhookEvent,
  stripeConfigured,
  subscriptionPeriodEnd,
  tierFromLookupKey,
} from "@/lib/stripe";
import { settleInvoice, recordRenewal } from "@/lib/fulfilment";
import { changePlanTier } from "@/lib/subscription";
import type { Currency, PlanTier } from "@/generated/prisma/client";

/**
 * Stripe webhook (PRD §5.1) — maintains Diaspora (foreign currency) accounts.
 *
 *   checkout.session.completed / async_payment_succeeded   first payment
 *   checkout.session.async_payment_failed / expired        abandon the invoice
 *   invoice.payment_succeeded   monthly renewal → new period + allowance
 *   invoice.payment_failed      renewal failed → past due
 *   customer.subscription.updated   tier change, cancel-at-period-end, status
 *   customer.subscription.deleted   subscription ended
 *   charge.refunded / charge.dispute.created /
 *   radar.early_fraud_warning.created   alert the Oakvale team
 *
 * Events are resolved through Stripe's own object graph (session id,
 * subscription id, customer id) to Oakvale records, not through metadata.
 * A handler error returns 500 so Stripe retries; every handler is idempotent.
 */

const CURRENCIES: Currency[] = ["USD", "GBP", "CAD", "NGN"];

function toCurrency(code: string): Currency | null {
  const upper = code.toUpperCase() as Currency;
  return CURRENCIES.includes(upper) ? upper : null;
}

const idOf = (v: string | { id: string } | null | undefined) =>
  v ? (typeof v === "string" ? v : v.id) : null;

async function employerForSubscription(subscriptionId: string | null, customerId: string | null) {
  if (subscriptionId) {
    const bySub = await prisma.employerProfile.findUnique({
      where: { stripeSubscriptionId: subscriptionId },
    });
    if (bySub) return bySub;
  }
  if (customerId) {
    return prisma.employerProfile.findUnique({ where: { stripeCustomerId: customerId } });
  }
  return null;
}

function subscriptionIdOfInvoice(invoice: Stripe.Invoice): string | null {
  return idOf(invoice.parent?.subscription_details?.subscription ?? null);
}

function tierOfSubscription(sub: Stripe.Subscription): PlanTier | null {
  return (
    tierFromLookupKey(sub.items.data[0]?.price.lookup_key) ??
    (["STANDARD", "PREMIUM"].includes(sub.metadata?.tier) ? (sub.metadata.tier as PlanTier) : null)
  );
}

async function onCheckoutSettled(session: Stripe.Checkout.Session) {
  const invoice = await prisma.invoice.findUnique({ where: { providerCheckoutId: session.id } });
  if (!invoice) return;
  // Re-reads the session from Stripe and fulfils only once it is paid.
  await settleInvoice(invoice);
}

async function onCheckoutAbandoned(session: Stripe.Checkout.Session) {
  await prisma.invoice.updateMany({
    where: { providerCheckoutId: session.id, status: { not: "PAID" } },
    data: { status: "VOID" },
  });
}

async function onInvoicePaid(invoice: Stripe.Invoice) {
  const subscriptionId = subscriptionIdOfInvoice(invoice);
  if (!subscriptionId) return;
  // The first invoice is fulfilled through its Checkout Session.
  if (invoice.billing_reason === "subscription_create") return;

  const employer = await employerForSubscription(subscriptionId, idOf(invoice.customer));
  const currency = toCurrency(invoice.currency);
  if (!employer || !currency || !employer.planTier) return;

  const line = invoice.lines.data[0];
  const amount = Math.round(invoice.amount_paid / 100);

  if (invoice.billing_reason === "subscription_cycle") {
    await recordRenewal({
      employerId: employer.id,
      tier: employer.planTier,
      provider: "STRIPE",
      gatewayRef: invoice.id,
      amount,
      currency,
      periodEnd: line ? new Date(line.period.end * 1000) : undefined,
    });
  } else if (amount > 0) {
    // A proration charge for a mid-period upgrade: record it, but the tier
    // itself is applied by `customer.subscription.updated`.
    await recordRenewal({
      employerId: employer.id,
      tier: employer.planTier,
      provider: "STRIPE",
      gatewayRef: invoice.id,
      amount,
      currency,
      activate: false,
      description: "Plan change — prorated charge",
    });
  }
}

async function onInvoiceFailed(invoice: Stripe.Invoice) {
  const employer = await employerForSubscription(
    subscriptionIdOfInvoice(invoice),
    idOf(invoice.customer),
  );
  if (!employer) return;
  await prisma.employerProfile.update({
    where: { id: employer.id },
    data: { subscriptionStatus: "PAST_DUE" },
  });
  await notify({
    userId: employer.userId,
    type: "subscription.past_due",
    title: "Subscription payment failed",
    body: "We couldn't renew your plan. Update your card from Billing to keep access — Stripe will retry automatically.",
    link: "/employer/billing",
    email: true,
  });
}

async function onSubscriptionUpdated(sub: Stripe.Subscription) {
  const employer = await employerForSubscription(sub.id, idOf(sub.customer));
  if (!employer) return;

  const live = sub.status === "active" || sub.status === "trialing";
  const periodEnd = subscriptionPeriodEnd(sub);

  await prisma.employerProfile.update({
    where: { id: employer.id },
    data: {
      stripeSubscriptionId: sub.id,
      autoRenew: live && !sub.cancel_at_period_end && !sub.cancel_at,
      ...(periodEnd && live ? { periodEnd } : {}),
      ...(sub.status === "past_due" || sub.status === "unpaid"
        ? { subscriptionStatus: "PAST_DUE" as const }
        : sub.status === "canceled" || sub.status === "incomplete_expired"
          ? { subscriptionStatus: "CANCELLED" as const }
          : live && employer.planTier
            ? { subscriptionStatus: "ACTIVE" as const }
            : {}),
    },
  });

  const tier = tierOfSubscription(sub);
  if (live && tier && employer.planTier && tier !== employer.planTier) {
    await changePlanTier(employer.id, tier);
  }
}

async function onSubscriptionDeleted(sub: Stripe.Subscription) {
  const employer = await employerForSubscription(sub.id, idOf(sub.customer));
  if (!employer) return;
  await prisma.employerProfile.update({
    where: { id: employer.id },
    data: { subscriptionStatus: "CANCELLED", autoRenew: false, stripeSubscriptionId: null },
  });
  await notify({
    userId: employer.userId,
    type: "subscription.cancelled",
    title: "Subscription ended",
    body: "Your Oakvale plan has ended. Choose a plan any time to resume hiring.",
    link: "/employer/plans",
    email: true,
  });
}

async function onRiskEvent(type: string, customer: string | null, detail: string) {
  const employer = customer
    ? await prisma.employerProfile.findUnique({ where: { stripeCustomerId: customer } })
    : null;
  const who = employer?.orgName ?? employer?.contactName ?? customer ?? "Unknown customer";
  await notifyAdmins({
    type: `stripe.${type}`,
    title: `Stripe: ${detail}`,
    body: `${who} — review in the Stripe Dashboard.`,
    link: employer ? `/admin/employers/${employer.id}` : "/admin/employers",
    email: true,
  });
}

export async function POST(req: Request) {
  if (!stripeConfigured()) {
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
  }

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(raw, req.headers.get("stripe-signature"));
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await onCheckoutSettled(event.data.object);
        break;
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired":
        await onCheckoutAbandoned(event.data.object);
        break;
      case "invoice.payment_succeeded":
        await onInvoicePaid(event.data.object);
        break;
      case "invoice.payment_failed":
        await onInvoiceFailed(event.data.object);
        break;
      case "customer.subscription.updated":
        await onSubscriptionUpdated(event.data.object);
        break;
      case "customer.subscription.deleted":
        await onSubscriptionDeleted(event.data.object);
        break;
      case "charge.refunded":
        await onRiskEvent("refund", idOf(event.data.object.customer), "charge refunded");
        break;
      case "charge.dispute.created": {
        const charge = event.data.object.charge;
        const customer =
          typeof charge === "object" && charge ? idOf(charge.customer) : null;
        await onRiskEvent("dispute", customer, "payment disputed");
        break;
      }
      case "radar.early_fraud_warning.created":
        await onRiskEvent("fraud_warning", null, "early fraud warning");
        break;
      default:
        break;
    }
  } catch (e) {
    await audit({
      action: "webhook.stripe.error",
      meta: { type: event.type, id: event.id, error: e instanceof Error ? e.message : String(e) },
    });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
