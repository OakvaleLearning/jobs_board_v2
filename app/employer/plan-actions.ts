"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { nextInvoiceNumber } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { gatewayFor, type CheckoutPurchase } from "@/lib/payments";
import { planPrice, planTierLabels, creditPrice } from "@/lib/plans";
import { fulfilInvoice, settleInvoice, MAX_CREDITS_PER_PURCHASE } from "@/lib/fulfilment";
import { subscriptionActive } from "@/lib/subscription";
import {
  stripeConfigured,
  changeSubscriptionTier,
  setCancelAtPeriodEnd,
  billingPortalUrl,
} from "@/lib/stripe";
import { disableSubscription, paystackConfigured } from "@/lib/paystack";
import { formatMoney } from "@/lib/constants";
import type { PlanTier, Invoice, EmployerProfile } from "@/generated/prisma/client";

/**
 * Checkout for plan subscriptions and add-on interview credits (US-1.1, US-3.1).
 *
 * Both flows share a shape: raise an invoice, hand it to the account's gateway,
 * and fulfil (activate the plan / increment the balance) only once the charge
 * settles. When the gateway has no live credentials the charge settles
 * immediately in simulation mode so the flow stays testable end to end.
 */

export type CheckoutResponse = { url?: string; done?: boolean; error?: string; notice?: string };

const PLAN_TIERS: PlanTier[] = ["STANDARD", "PREMIUM"];

/** Subscribes to (or renews/changes to) a plan tier. */
export async function subscribeToPlan(tier: string): Promise<CheckoutResponse> {
  const user = await requireRole("EMPLOYER");
  if (!PLAN_TIERS.includes(tier as PlanTier)) return { error: "Unknown plan." };
  const planTier = tier as PlanTier;

  const employer = await prisma.employerProfile.findUnique({ where: { userId: user.id } });
  if (!employer) return { error: "Complete your company profile first." };
  if (employer.suspendedAt) return { error: "Your account is suspended." };

  let amount: number;
  try {
    amount = planPrice(employer.accountType, planTier, employer.currency);
  } catch {
    return { error: `This plan is not available in ${employer.currency}.` };
  }

  // A live Stripe subscription is changed in place — never a second one.
  if (employer.stripeSubscriptionId && stripeConfigured() && subscriptionActive(employer)) {
    if (employer.planTier === planTier && employer.autoRenew) {
      return { error: "You're already on this plan and it renews automatically." };
    }
    try {
      // Prorated; the webhook (`customer.subscription.updated`) applies the
      // new tier and allowance once Stripe confirms.
      await changeSubscriptionTier(employer.stripeSubscriptionId, planTier, employer.currency);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Could not change your plan." };
    }
    await audit({
      userId: user.id,
      action: "subscription.tier_change_requested",
      entityType: "EmployerProfile",
      entityId: employer.id,
      meta: { from: employer.planTier, to: planTier },
    });
    return {
      done: true,
      notice: `Switching to ${planTierLabels[planTier]}. The prorated difference is charged to your card on file and the new plan applies as soon as Stripe confirms.`,
    };
  }

  // Reuse an unpaid invoice for the same plan (e.g. after a cancelled checkout)
  // rather than raising a new one on every click.
  const open = await findOpenInvoice(employer.id, "PLAN_SUBSCRIPTION", amount, employer.currency, {
    path: ["tier"],
    equals: planTier,
  });
  const invoice = open ?? await prisma.invoice.create({
    data: {
      number: await nextInvoiceNumber(),
      employerId: employer.id,
      type: "PLAN_SUBSCRIPTION",
      amount,
      currency: employer.currency,
      status: "ISSUED",
      // Platform access is paid up front, unlike the 30-day net placement fee.
      dueAt: new Date(),
      lineItems: [
        {
          description: `${planTierLabels[planTier]} plan — 1 month platform access`,
          amount,
        },
      ],
      purchase: { kind: "PLAN_SUBSCRIPTION", tier: planTier },
    },
  });

  return startCheckout(invoice, employer, user.email!, {
    description: `Oakvale ${planTierLabels[planTier]} subscription`,
    purchase: { kind: "PLAN_SUBSCRIPTION", tier: planTier },
    returnPath: "/employer/plans",
  });
}

/** Buys standalone interview credits (₦5,000 / $7 / £5 each). */
export async function buyInterviewCredits(quantity: number): Promise<CheckoutResponse> {
  const user = await requireRole("EMPLOYER");
  const qty = Math.floor(Number(quantity));
  if (!Number.isFinite(qty) || qty < 1 || qty > MAX_CREDITS_PER_PURCHASE) {
    return { error: `Choose between 1 and ${MAX_CREDITS_PER_PURCHASE} credits.` };
  }

  const employer = await prisma.employerProfile.findUnique({ where: { userId: user.id } });
  if (!employer) return { error: "Complete your company profile first." };
  if (employer.suspendedAt) return { error: "Your account is suspended." };

  const unit = creditPrice(employer.currency);
  const amount = unit * qty;

  const open = await findOpenInvoice(employer.id, "INTERVIEW_CREDIT", amount, employer.currency, {
    path: ["quantity"],
    equals: qty,
  });
  const invoice = open ?? await prisma.invoice.create({
    data: {
      number: await nextInvoiceNumber(),
      employerId: employer.id,
      type: "INTERVIEW_CREDIT",
      amount,
      currency: employer.currency,
      status: "ISSUED",
      dueAt: new Date(),
      lineItems: [
        {
          description: `${qty} × standalone interview credit (${formatMoney(unit, employer.currency)} each)`,
          amount,
        },
      ],
      purchase: { kind: "INTERVIEW_CREDIT", quantity: qty },
    },
  });

  return startCheckout(invoice, employer, user.email!, {
    description: `Oakvale interview credits ×${qty}`,
    purchase: { kind: "INTERVIEW_CREDIT", quantity: qty, unitAmount: unit },
    returnPath: "/employer/billing",
  });
}

/** An unpaid, still-valid invoice for the same purchase, raised in the last day. */
async function findOpenInvoice(
  employerId: string,
  type: Invoice["type"],
  amount: number,
  currency: Invoice["currency"],
  purchase: { path: string[]; equals: string | number },
) {
  return prisma.invoice.findFirst({
    where: {
      employerId,
      type,
      amount,
      currency,
      status: "ISSUED",
      purchase,
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) },
    },
    orderBy: { createdAt: "desc" },
  });
}

/** Shared gateway hand-off: redirect for live gateways, fulfil for simulated. */
async function startCheckout(
  invoice: Invoice,
  employer: EmployerProfile,
  email: string,
  opts: { description: string; purchase: CheckoutPurchase; returnPath: string },
): Promise<CheckoutResponse> {
  const gateway = gatewayFor(employer.accountType, employer.currency);
  const reference = `${invoice.number}-${Date.now()}`;

  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { provider: gateway.provider, providerRef: reference },
  });

  try {
    const result = await gateway.checkout({
      employerId: employer.id,
      invoiceId: invoice.id,
      email,
      amount: invoice.amount,
      currency: invoice.currency,
      reference,
      callbackPath: `${opts.returnPath}?reference=${encodeURIComponent(reference)}`,
      cancelPath: opts.returnPath,
      description: opts.description,
      purchase: opts.purchase,
    });

    if (result.kind === "redirect") {
      if (result.checkoutId) {
        await prisma.invoice.update({
          where: { id: invoice.id },
          data: { providerCheckoutId: result.checkoutId },
        });
      }
      return { url: result.url };
    }

    // Simulation mode — settle immediately.
    await fulfilInvoice(invoice.id, reference);
    revalidatePath("/employer/plans");
    revalidatePath("/employer/billing");
    return { done: true };
  } catch (e) {
    // Leave the invoice open so "Pay now" (or choosing the plan again) can retry it.
    console.error("checkout start failed", invoice.number, e);
    return {
      error:
        "We couldn't open the payment page just now. Please try again in a moment. If it keeps happening, contact Oakvale support and quote " +
        invoice.number +
        ".",
    };
  }
}

/** Verifies a gateway callback reference and fulfils on success. */
export async function verifyPlanPayment(reference: string): Promise<boolean> {
  const user = await requireRole("EMPLOYER");
  const invoice = await prisma.invoice.findFirst({
    where: { providerRef: reference, employer: { userId: user.id } },
  });
  if (!invoice) return false;

  const ok = await settleInvoice(invoice);
  if (ok) {
    revalidatePath("/employer/plans");
    revalidatePath("/employer/billing");
  }
  return ok;
}

/**
 * Turns off automatic renewal. The current paid period is kept; the plan
 * simply isn't charged again.
 */
export async function cancelAutoRenew(): Promise<CheckoutResponse> {
  const user = await requireRole("EMPLOYER");
  const employer = await prisma.employerProfile.findUnique({ where: { userId: user.id } });
  if (!employer?.autoRenew) return { error: "Your plan isn't set to renew automatically." };

  try {
    if (employer.stripeSubscriptionId && stripeConfigured()) {
      await setCancelAtPeriodEnd(employer.stripeSubscriptionId, true);
    } else if (employer.paystackSubscriptionCode && employer.paystackEmailToken && paystackConfigured()) {
      const ok = await disableSubscription(employer.paystackSubscriptionCode, employer.paystackEmailToken);
      if (!ok) return { error: "Paystack could not cancel the subscription. Try again shortly." };
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not cancel auto-renewal." };
  }

  await prisma.employerProfile.update({
    where: { id: employer.id },
    data: { autoRenew: false },
  });
  await audit({
    userId: user.id,
    action: "subscription.autorenew_cancelled",
    entityType: "EmployerProfile",
    entityId: employer.id,
  });
  revalidatePath("/employer/plans");
  revalidatePath("/employer/billing");
  return { done: true };
}

/** Opens Stripe's Customer Portal to update the card or view receipts. */
export async function openBillingPortal(): Promise<CheckoutResponse> {
  const user = await requireRole("EMPLOYER");
  const employer = await prisma.employerProfile.findUnique({ where: { userId: user.id } });
  if (!employer?.stripeCustomerId || !stripeConfigured()) {
    return { error: "There's no card on file to manage." };
  }
  try {
    return { url: await billingPortalUrl(employer.stripeCustomerId, "/employer/billing") };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not open the billing portal." };
  }
}
