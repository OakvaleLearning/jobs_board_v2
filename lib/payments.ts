import type { AccountType, Currency, PaymentProvider, PlanTier } from "@/generated/prisma/client";
import { providersFor } from "@/lib/plans";
import {
  paystackConfigured,
  paystackPlanCode,
  initializeTransaction,
  verifyTransaction,
} from "@/lib/paystack";
import { flutterwaveConfigured, createPayment, verifyByReference } from "@/lib/flutterwave";
import { paypalConfigured, createOrder, captureOrder } from "@/lib/paypal";
import { stripeConfigured, createCheckoutSession, readSession } from "@/lib/stripe";

/**
 * Provider-agnostic checkout.
 *
 * PRD §2 routes NGN accounts to the Nigerian rails (Paystack / Flutterwave) and
 * diaspora accounts to the FX rails (Stripe / PayPal). Everything above this
 * module deals only in `PaymentGateway`. A provider without credentials runs in
 * simulation mode so the billing flow stays exercisable in development.
 */

export type CheckoutPurchase =
  | { kind: "PLAN_SUBSCRIPTION"; tier: PlanTier }
  | { kind: "INTERVIEW_CREDIT"; quantity: number; unitAmount: number };

export type CheckoutRequest = {
  employerId: string;
  invoiceId: string;
  email: string;
  /** Whole currency units (₦20,000 / $25) — adapters convert to minor units. */
  amount: number;
  currency: Currency;
  /** Oakvale's reference for this checkout (stored as `Invoice.providerRef`). */
  reference: string;
  /** Where the gateway sends the employer back after paying. */
  callbackPath: string;
  /** Where the gateway sends the employer back after abandoning checkout. */
  cancelPath: string;
  description: string;
  purchase: CheckoutPurchase;
};

export type CheckoutResult =
  /** Redirect the employer to a hosted checkout page. */
  | { kind: "redirect"; url: string; checkoutId?: string }
  /** No live credentials: the charge is treated as settled immediately. */
  | { kind: "simulated" };

export type VerifyRequest = {
  reference: string;
  /** The gateway's own checkout id, when it issued one. */
  checkoutId?: string | null;
  amount: number;
  currency: Currency;
};

export type VerifyResult = {
  paid: boolean;
  /** Set when the payment started a gateway-managed recurring subscription. */
  recurring?: { subscriptionId: string; customerId: string; periodEnd: Date };
};

export interface PaymentGateway {
  provider: PaymentProvider;
  /** True when live credentials are present; false runs in simulation mode. */
  isLive(): boolean;
  supports(currency: Currency): boolean;
  /** True when plan purchases renew automatically through this gateway. */
  recurringPlans(tier: PlanTier): boolean;
  checkout(req: CheckoutRequest): Promise<CheckoutResult>;
  /** Confirms a checkout settled. Simulated gateways always confirm. */
  verify(req: VerifyRequest): Promise<VerifyResult>;
}

// ---------------------------------------------------------------------------
// NGN rails
// ---------------------------------------------------------------------------

const paystackGateway: PaymentGateway = {
  provider: "PAYSTACK",
  isLive: () => paystackConfigured(),
  supports: (currency) => currency === "NGN",
  recurringPlans: (tier) => paystackConfigured() && Boolean(paystackPlanCode(tier)),
  async checkout(req) {
    const plan =
      req.purchase.kind === "PLAN_SUBSCRIPTION" ? paystackPlanCode(req.purchase.tier) : undefined;
    const { authorizationUrl } = await initializeTransaction({
      email: req.email,
      amountNaira: req.amount,
      reference: req.reference,
      callbackPath: req.callbackPath,
      metadata: { description: req.description, invoiceId: req.invoiceId, ...req.purchase },
      plan,
    });
    return { kind: "redirect", url: authorizationUrl };
  },
  async verify({ reference }) {
    return { paid: await verifyTransaction(reference) };
  },
};

const flutterwaveGateway: PaymentGateway = {
  provider: "FLUTTERWAVE",
  isLive: () => flutterwaveConfigured(),
  supports: (currency) => currency === "NGN",
  recurringPlans: () => false,
  async checkout(req) {
    const url = await createPayment({
      reference: req.reference,
      amount: req.amount,
      currency: req.currency,
      email: req.email,
      description: req.description,
      callbackPath: req.callbackPath,
      metadata: { invoiceId: req.invoiceId },
    });
    return { kind: "redirect", url };
  },
  async verify({ reference, amount, currency }) {
    return { paid: await verifyByReference(reference, { amount, currency }) };
  },
};

// ---------------------------------------------------------------------------
// FX rails
// ---------------------------------------------------------------------------

const stripeGateway: PaymentGateway = {
  provider: "STRIPE",
  isLive: () => stripeConfigured(),
  supports: (currency) => ["USD", "GBP", "CAD"].includes(currency),
  recurringPlans: () => stripeConfigured(),
  async checkout(req) {
    const session = await createCheckoutSession({
      employerId: req.employerId,
      email: req.email,
      currency: req.currency,
      reference: req.reference,
      invoiceId: req.invoiceId,
      callbackPath: req.callbackPath,
      cancelPath: req.cancelPath,
      purchase: req.purchase,
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL.");
    return { kind: "redirect", url: session.url, checkoutId: session.id };
  },
  async verify({ checkoutId }) {
    if (!checkoutId) return { paid: false };
    return readSession(checkoutId);
  },
};

const paypalGateway: PaymentGateway = {
  provider: "PAYPAL",
  isLive: () => paypalConfigured(),
  supports: (currency) => ["USD", "GBP", "CAD"].includes(currency),
  recurringPlans: () => false,
  async checkout(req) {
    const order = await createOrder({
      reference: req.reference,
      amount: req.amount,
      currency: req.currency,
      description: req.description,
      callbackPath: req.callbackPath,
      cancelPath: req.cancelPath,
    });
    return { kind: "redirect", url: order.approveUrl, checkoutId: order.id };
  },
  async verify({ checkoutId, amount, currency }) {
    if (!checkoutId) return { paid: false };
    return { paid: await captureOrder(checkoutId, { amount, currency }) };
  },
};

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

/**
 * Stands in for a provider with no credentials. It keeps the full billing flow
 * exercisable (plan activates, credits land, invoice marks paid) while making
 * it obvious in the UI that no money moved.
 */
function simulated(gateway: PaymentGateway): PaymentGateway {
  return {
    ...gateway,
    recurringPlans: () => false,
    async checkout() {
      return { kind: "simulated" };
    },
    async verify() {
      return { paid: true };
    },
  };
}

const LIVE: Record<PaymentProvider, PaymentGateway> = {
  PAYSTACK: paystackGateway,
  FLUTTERWAVE: flutterwaveGateway,
  STRIPE: stripeGateway,
  PAYPAL: paypalGateway,
};

function resolve(provider: PaymentProvider): PaymentGateway {
  const gateway = LIVE[provider];
  return gateway.isLive() ? gateway : simulated(gateway);
}

/**
 * The gateway an account checks out through: the first provider configured for
 * its account type that supports its billing currency. Live providers win over
 * simulated ones, in the order of `providersFor` (Paystack before Flutterwave,
 * Stripe before PayPal).
 */
export function gatewayFor(accountType: AccountType, currency: Currency): PaymentGateway {
  const candidates = providersFor[accountType]
    .map(resolve)
    .filter((g) => g.supports(currency));
  if (candidates.length === 0) {
    throw new Error(`No payment gateway handles ${currency} for ${accountType} accounts.`);
  }
  return candidates.find((g) => g.isLive()) ?? candidates[0];
}

/** Looks a gateway up by provider — used when verifying a stored reference. */
export function gatewayByProvider(provider: PaymentProvider): PaymentGateway {
  return resolve(provider);
}
