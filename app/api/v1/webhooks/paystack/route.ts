import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { verifyWebhookSignature, tierForPaystackPlan, disableSubscription } from "@/lib/paystack";
import { settleInvoice, recordRenewal } from "@/lib/fulfilment";

/**
 * Paystack webhook (PRD §5.1) — toggles NGN accounts.
 *
 *   charge.success          first payment of a checkout, or a plan renewal
 *   subscription.create     a recurring Local plan started — store its code
 *   subscription.not_renew  employer turned off renewal
 *   subscription.disable    subscription ended
 *   invoice.payment_failed  a renewal charge failed — mark past due
 *
 * Every event is signature-checked; charges are re-verified with the Paystack
 * API before anything is granted.
 */

type PaystackEvent = {
  event?: string;
  data?: {
    reference?: string;
    amount?: number;
    currency?: string;
    customer?: { email?: string };
    plan?: { plan_code?: string } | string | null;
    subscription_code?: string;
    email_token?: string;
    subscription?: { subscription_code?: string };
  };
};

function planCode(plan: { plan_code?: string } | string | null | undefined) {
  if (!plan) return null;
  return typeof plan === "string" ? plan : (plan.plan_code ?? null);
}

async function employerByEmail(email: string | undefined) {
  if (!email) return null;
  return prisma.employerProfile.findFirst({
    where: { user: { email: email.toLowerCase(), role: "EMPLOYER" } },
    include: { user: true },
  });
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
  const data = event.data ?? {};

  switch (event.event) {
    case "charge.success": {
      const reference = data.reference;
      if (!reference) break;

      // Platform checkouts (plans, credits) store `providerRef`; legacy
      // placement-fee invoices store `paystackRef`.
      const invoice = await prisma.invoice.findFirst({
        where: { OR: [{ providerRef: reference }, { paystackRef: reference }] },
      });

      if (invoice) {
        if (invoice.status === "PAID") break;
        if (invoice.type === "PLAN_SUBSCRIPTION" || invoice.type === "INTERVIEW_CREDIT") {
          await settleInvoice(invoice);
        } else {
          await prisma.invoice.update({
            where: { id: invoice.id },
            data: { status: "PAID", paidAt: new Date() },
          });
        }
        await audit({ action: "invoice.paid.webhook", entityType: "Invoice", entityId: invoice.id });
        break;
      }

      // No invoice of ours: a recurring plan renewal Paystack charged itself.
      const tier = tierForPaystackPlan(planCode(data.plan));
      const employer = await employerByEmail(data.customer?.email);
      if (tier && employer && data.amount) {
        await recordRenewal({
          employerId: employer.id,
          tier,
          provider: "PAYSTACK",
          gatewayRef: reference,
          amount: Math.round(data.amount / 100),
          currency: "NGN",
        });
      }
      break;
    }

    case "subscription.create": {
      const employer = await employerByEmail(data.customer?.email);
      if (!employer || !data.subscription_code) break;

      // Switching tiers creates a new Paystack subscription; stop the old one
      // so the employer is never billed for two plans.
      if (
        employer.paystackSubscriptionCode &&
        employer.paystackSubscriptionCode !== data.subscription_code &&
        employer.paystackEmailToken
      ) {
        await disableSubscription(employer.paystackSubscriptionCode, employer.paystackEmailToken);
      }

      await prisma.employerProfile.update({
        where: { id: employer.id },
        data: {
          paystackSubscriptionCode: data.subscription_code,
          paystackEmailToken: data.email_token ?? null,
          autoRenew: true,
        },
      });
      await audit({
        action: "subscription.paystack.created",
        entityType: "EmployerProfile",
        entityId: employer.id,
      });
      break;
    }

    case "subscription.not_renew":
    case "subscription.disable": {
      if (!data.subscription_code) break;
      const employer = await prisma.employerProfile.findUnique({
        where: { paystackSubscriptionCode: data.subscription_code },
      });
      if (!employer) break;
      // The paid period runs to `periodEnd`; it just won't renew.
      await prisma.employerProfile.update({
        where: { id: employer.id },
        data: {
          autoRenew: false,
          ...(event.event === "subscription.disable"
            ? { paystackSubscriptionCode: null, paystackEmailToken: null }
            : {}),
        },
      });
      await audit({
        action: `subscription.paystack.${event.event === "subscription.disable" ? "disabled" : "not_renewing"}`,
        entityType: "EmployerProfile",
        entityId: employer.id,
      });
      break;
    }

    case "invoice.payment_failed": {
      const code = data.subscription?.subscription_code;
      if (!code) break;
      const employer = await prisma.employerProfile.findUnique({
        where: { paystackSubscriptionCode: code },
      });
      if (!employer) break;
      await prisma.employerProfile.update({
        where: { id: employer.id },
        data: { subscriptionStatus: "PAST_DUE" },
      });
      await notify({
        userId: employer.userId,
        type: "subscription.past_due",
        title: "Subscription payment failed",
        body: "We couldn't renew your plan. Update your card with Paystack or renew from the Plans page.",
        link: "/employer/plans",
        email: true,
      });
      break;
    }
  }

  return NextResponse.json({ received: true });
}
