import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { planFor, planTierLabels } from "@/lib/plans";
import { activatePlan, grantInterviewCredits } from "@/lib/subscription";
import { nextInvoiceNumber } from "@/lib/billing";
import { gatewayByProvider, type VerifyResult } from "@/lib/payments";
import type { Currency, Invoice, PaymentProvider, PlanTier } from "@/generated/prisma/client";

/**
 * Applies what a settled platform invoice bought.
 *
 * Kept out of the server-action module deliberately: it must be reachable from
 * the gateway webhook and the post-redirect verify, but never callable from a
 * browser, which exporting it from a `"use server"` file would allow.
 */

export const MAX_CREDITS_PER_PURCHASE = 20;

const PLAN_TIERS: PlanTier[] = ["STANDARD", "PREMIUM"];

export type Purchase =
  | { kind: "PLAN_SUBSCRIPTION"; tier: PlanTier }
  | { kind: "INTERVIEW_CREDIT"; quantity: number }
  | { kind: "UNKNOWN" };

/** Reads the structured purchase written when the invoice was raised. */
export function readPurchase(value: unknown): Purchase {
  if (!value || typeof value !== "object") return { kind: "UNKNOWN" };
  const record = value as Record<string, unknown>;

  if (record.kind === "PLAN_SUBSCRIPTION" && PLAN_TIERS.includes(record.tier as PlanTier)) {
    return { kind: "PLAN_SUBSCRIPTION", tier: record.tier as PlanTier };
  }
  if (record.kind === "INTERVIEW_CREDIT") {
    const qty = Math.floor(Number(record.quantity));
    if (Number.isFinite(qty) && qty > 0) {
      return { kind: "INTERVIEW_CREDIT", quantity: Math.min(qty, MAX_CREDITS_PER_PURCHASE) };
    }
  }
  return { kind: "UNKNOWN" };
}

/**
 * Marks a platform invoice paid and grants what it bought. Idempotent — a
 * gateway callback and its webhook may both arrive for the same reference.
 */
export async function fulfilInvoice(
  invoiceId: string,
  reference: string,
  recurring?: VerifyResult["recurring"],
) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { employer: true },
  });
  if (!invoice || invoice.status === "PAID") return;

  // Conditional update is the idempotency guard: only the first caller to move
  // the invoice out of an unpaid state goes on to grant the entitlement.
  const { count } = await prisma.invoice.updateMany({
    where: { id: invoiceId, status: { not: "PAID" } },
    data: { status: "PAID", paidAt: new Date(), providerRef: reference },
  });
  if (count === 0) return;

  const purchase = readPurchase(invoice.purchase);

  if (invoice.type === "PLAN_SUBSCRIPTION" && purchase.kind === "PLAN_SUBSCRIPTION") {
    if (recurring) {
      // Stripe subscription: remember it so renewals and cancellations from
      // the webhook can find this employer.
      await prisma.employerProfile.update({
        where: { id: invoice.employerId },
        data: {
          stripeSubscriptionId: recurring.subscriptionId,
          stripeCustomerId: recurring.customerId,
        },
      });
    }
    await activatePlan(invoice.employerId, purchase.tier, {
      periodEnd: recurring?.periodEnd,
      // Paystack recurring plans flip this on when `subscription.create` lands.
      autoRenew: recurring ? true : undefined,
      invoiceId,
    });
    const plan = planFor(invoice.employer.accountType, purchase.tier);
    const allowance = plan.features.interviewsPerMonth;
    await notify({
      userId: invoice.employer.userId,
      type: "subscription.active",
      title: `${planTierLabels[purchase.tier]} plan active`,
      body: `Your plan is live with ${allowance} virtual interview${
        allowance === 1 ? "" : "s"
      } included this month.`,
      link: "/employer/plans",
      email: true,
    });
  } else if (invoice.type === "INTERVIEW_CREDIT" && purchase.kind === "INTERVIEW_CREDIT") {
    await grantInterviewCredits(invoice.employerId, purchase.quantity, { invoiceId });
    await notify({
      userId: invoice.employer.userId,
      type: "credits.added",
      title: "Interview credits added",
      body: `${purchase.quantity} interview credit${
        purchase.quantity === 1 ? "" : "s"
      } are now available on your account.`,
      link: "/employer/billing",
    });
  }

  await audit({
    action: "invoice.fulfilled",
    entityType: "Invoice",
    entityId: invoiceId,
    meta: { reference, type: invoice.type },
  });
}

/**
 * Confirms an invoice's checkout with its gateway and fulfils it if paid.
 * The single entry point for the post-redirect callback and every webhook.
 * Returns true when the invoice is (now) paid.
 */
export async function settleInvoice(invoice: Invoice): Promise<boolean> {
  if (invoice.status === "PAID") return true;
  if (!invoice.provider || !invoice.providerRef) return false;

  const result = await gatewayByProvider(invoice.provider).verify({
    reference: invoice.providerRef,
    checkoutId: invoice.providerCheckoutId,
    amount: invoice.amount,
    currency: invoice.currency,
  });
  if (!result.paid) return false;

  await fulfilInvoice(invoice.id, invoice.providerRef, result.recurring);
  return true;
}

/**
 * Records a gateway-initiated renewal (a recurring charge Oakvale didn't start)
 * as a paid invoice and opens the next period. Idempotent on `gatewayRef`, so a
 * redelivered webhook is a no-op.
 */
export async function recordRenewal(args: {
  employerId: string;
  tier: PlanTier;
  provider: PaymentProvider;
  gatewayRef: string;
  amount: number;
  currency: Currency;
  periodEnd?: Date;
  /**
   * False records the charge without opening a new period — e.g. a proration
   * invoice for a mid-period upgrade.
   */
  activate?: boolean;
  description?: string;
}) {
  const existing = await prisma.invoice.findUnique({
    where: { providerCheckoutId: args.gatewayRef },
  });
  if (existing) return;

  const now = new Date();
  let invoice: Invoice | null = null;
  // Invoice numbers are count-based, so a concurrent insert can collide on
  // `number`; retry a few times. A collision on `providerCheckoutId` means the
  // same event was delivered twice — stop.
  for (let attempt = 0; attempt < 3 && !invoice; attempt++) {
    try {
      invoice = await prisma.invoice.create({
        data: {
          number: await nextInvoiceNumber(),
          employerId: args.employerId,
          type: "PLAN_SUBSCRIPTION",
          amount: args.amount,
          currency: args.currency,
          status: "PAID",
          dueAt: now,
          paidAt: now,
          provider: args.provider,
          providerRef: args.gatewayRef,
          providerCheckoutId: args.gatewayRef,
          lineItems: [
            {
              description:
                args.description ?? `${planTierLabels[args.tier]} plan — monthly renewal`,
              amount: args.amount,
            },
          ],
          purchase: { kind: "PLAN_SUBSCRIPTION", tier: args.tier },
        },
      });
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
      const dup = await prisma.invoice.findUnique({ where: { providerCheckoutId: args.gatewayRef } });
      if (dup) return;
    }
  }
  if (!invoice) throw new Error("Could not allocate an invoice number for the renewal.");
  if (args.activate === false) return;

  const employer = await activatePlan(args.employerId, args.tier, {
    periodEnd: args.periodEnd,
    autoRenew: true,
    invoiceId: invoice.id,
  });
  if (employer) {
    await notify({
      userId: employer.userId,
      type: "subscription.renewed",
      title: "Subscription renewed",
      body: `Your ${planTierLabels[args.tier]} plan renewed and your interview allowance has been reset.`,
      link: "/employer/billing",
    });
  }
  await audit({
    action: "subscription.renewed",
    entityType: "Invoice",
    entityId: invoice.id,
    meta: { provider: args.provider, gatewayRef: args.gatewayRef },
  });
}
