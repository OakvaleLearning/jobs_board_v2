import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { featuresFor, planFor, type PlanFeatures } from "@/lib/plans";
import type {
  AccountType,
  CreditTransactionType,
  EmployerProfile,
  PlanTier,
} from "@/generated/prisma/client";

/**
 * Subscription state and the interview credit engine (PRD Modules 1–3).
 *
 * Credits are held as a running balance on the employer profile, split into a
 * monthly allowance bucket and a purchased bucket. Every movement is also
 * written to the `interview_credits_ledger` (InterviewCreditTransaction).
 *
 * A plan period is only ever opened or extended by a settled payment — a
 * checkout, or a gateway renewal webhook — via `activatePlan`. The allowance is
 * re-granted at that moment, so paid periods and credit grants stay in lockstep.
 */

/** The employer fields this module needs. Accepts a full profile or a subset. */
export type PlanBearer = Pick<
  EmployerProfile,
  | "id"
  | "accountType"
  | "currency"
  | "planTier"
  | "subscriptionStatus"
  | "periodEnd"
  | "autoRenew"
  | "allowanceCredits"
  | "purchasedCredits"
  | "creditsGrantedAt"
>;

/**
 * How long a gateway-managed subscription stays usable past `periodEnd` while
 * the renewal charge (and its webhook) is still in flight.
 */
export const RENEWAL_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Spendable interview credits: this period's remaining allowance plus any
 * credits bought outright. Always read the balance through this rather than
 * either bucket alone.
 */
export function creditBalance(employer: PlanBearer | null | undefined): number {
  if (!employer) return 0;
  return employer.allowanceCredits + employer.purchasedCredits;
}

/** True while the employer holds a paid, in-date plan. */
export function subscriptionActive(employer: PlanBearer | null | undefined): boolean {
  if (!employer) return false;
  if (employer.subscriptionStatus !== "ACTIVE") return false;
  if (!employer.planTier) return false;
  if (!employer.periodEnd) return true;
  const grace = employer.autoRenew ? RENEWAL_GRACE_MS : 0;
  return employer.periodEnd.getTime() + grace > Date.now();
}

/** The features an employer currently has. An expired plan grants nothing. */
export function currentFeatures(employer: PlanBearer | null | undefined): PlanFeatures {
  if (!employer || !subscriptionActive(employer)) {
    return featuresFor(employer?.accountType ?? "LOCAL_NG", null);
  }
  return featuresFor(employer.accountType, employer.planTier);
}

/**
 * US-2.1 — the Enhanced Vetting Pack is a Diaspora Sponsor feature. A local
 * subscriber gets an upgrade explanation instead, never a silent 404.
 */
export function canViewVettingPack(employer: PlanBearer | null | undefined): boolean {
  return currentFeatures(employer).enhancedVettingPack;
}

/** US-4.1 — the Remote Care Oversight Suite is Diaspora-exclusive. */
export function canUseCareOversight(employer: PlanBearer | null | undefined): boolean {
  return currentFeatures(employer).remoteCareOversight;
}

/** A plain-language reason a subscription-gated action is unavailable, or null. */
export function subscriptionBlockReason(employer: PlanBearer | null | undefined): string | null {
  if (!employer) return "Complete your company profile to choose a plan.";
  if (!employer.planTier || employer.subscriptionStatus === "INACTIVE") {
    return "Choose a subscription plan to access the candidate directory and interviews.";
  }
  if (employer.subscriptionStatus === "CANCELLED") {
    return "Your subscription has been cancelled. Resubscribe to continue hiring.";
  }
  if (employer.subscriptionStatus === "PAST_DUE") {
    return "Your last subscription payment failed. Update your payment method to restore access.";
  }
  if (!subscriptionActive(employer)) {
    return "Your subscription has lapsed. Renew to restore access.";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Ledger
// ---------------------------------------------------------------------------

/** The client handed to an interactive `$transaction` callback. */
type Db = Parameters<Extract<Parameters<typeof prisma.$transaction>[0], (...args: never[]) => unknown>>[0];

type LedgerContext = {
  candidateId?: string | null;
  applicationId?: string | null;
  invoiceId?: string | null;
};

async function recordLedger(
  db: Db,
  employerId: string,
  entry: {
    type: CreditTransactionType;
    delta: number;
    bucket: "allowance" | "purchased";
  } & LedgerContext,
) {
  const balance = await db.employerProfile.findUniqueOrThrow({
    where: { id: employerId },
    select: { allowanceCredits: true, purchasedCredits: true },
  });
  return db.interviewCreditTransaction.create({
    data: {
      employerId,
      type: entry.type,
      delta: entry.delta,
      bucket: entry.bucket,
      remainingBalance: balance.allowanceCredits + balance.purchasedCredits,
      candidateId: entry.candidateId ?? null,
      applicationId: entry.applicationId ?? null,
      invoiceId: entry.invoiceId ?? null,
    },
  });
}

/** Credits spent since the current allowance was granted (PRD `credits_used_this_cycle`). */
export async function creditsUsedThisCycle(employer: PlanBearer): Promise<number> {
  if (!employer.creditsGrantedAt) return 0;
  return prisma.interviewCreditTransaction.count({
    where: {
      employerId: employer.id,
      type: "DEDUCTION_SCHEDULED_CALL",
      createdAt: { gte: employer.creditsGrantedAt },
    },
  });
}

// ---------------------------------------------------------------------------
// Period & allowance handling
// ---------------------------------------------------------------------------

/** One month from `from`, clamping end-of-month overflow (31 Jan → 28 Feb). */
export function addMonth(from: Date): Date {
  const next = new Date(from);
  const day = next.getDate();
  next.setMonth(next.getMonth() + 1);
  if (next.getDate() < day) next.setDate(0); // rolled into the next month — step back
  return next;
}

/**
 * Activates (or renews) a plan after a settled payment: sets the tier, opens a
 * fresh monthly period and grants that tier's interview allowance.
 *
 * Renewing the same tier mid-period extends from the existing period end so an
 * employer never loses paid days by paying early. A gateway that tracks its own
 * billing cycle (Stripe) passes `periodEnd` explicitly instead.
 */
export async function activatePlan(
  employerId: string,
  tier: PlanTier,
  opts: { periodEnd?: Date; autoRenew?: boolean; invoiceId?: string } = {},
) {
  const employer = await prisma.employerProfile.findUnique({ where: { id: employerId } });
  if (!employer) return null;

  const plan = planFor(employer.accountType, tier);
  const allowance = plan.features.interviewsPerMonth;
  const now = new Date();
  const base =
    employer.periodEnd && employer.periodEnd > now && employer.planTier === tier
      ? employer.periodEnd
      : now;
  const periodEnd = opts.periodEnd ?? addMonth(base);

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.employerProfile.update({
      where: { id: employerId },
      data: {
        planTier: tier,
        subscriptionStatus: "ACTIVE",
        subscribedAt: employer.subscribedAt ?? now,
        periodEnd,
        ...(opts.autoRenew !== undefined ? { autoRenew: opts.autoRenew } : {}),
        // A new period replaces the allowance; purchased credits are left alone.
        allowanceCredits: allowance,
        creditsGrantedAt: now,
      },
    });
    await recordLedger(tx, employerId, {
      type: "ALLOWANCE_GRANT",
      delta: allowance - employer.allowanceCredits,
      bucket: "allowance",
      invoiceId: opts.invoiceId,
    });
    return row;
  });

  await audit({
    action: "subscription.activated",
    entityType: "EmployerProfile",
    entityId: employerId,
    meta: { tier, accountType: employer.accountType, periodEnd: updated.periodEnd },
  });
  return updated;
}

/**
 * Applies a mid-period tier change confirmed by the gateway (e.g. a prorated
 * Stripe upgrade). The period is untouched; the remaining allowance moves by
 * the difference between the tiers (never below zero), so an upgrade adds the
 * extra interviews now and a downgrade can't keep the bigger allowance.
 */
export async function changePlanTier(employerId: string, tier: PlanTier) {
  const employer = await prisma.employerProfile.findUnique({ where: { id: employerId } });
  if (!employer?.planTier || employer.planTier === tier) return employer;

  const from = planFor(employer.accountType, employer.planTier).features.interviewsPerMonth;
  const to = planFor(employer.accountType, tier).features.interviewsPerMonth;
  const allowance = Math.max(0, employer.allowanceCredits + (to - from));

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.employerProfile.update({
      where: { id: employerId },
      data: { planTier: tier, allowanceCredits: allowance },
    });
    if (allowance !== employer.allowanceCredits) {
      await recordLedger(tx, employerId, {
        type: "ALLOWANCE_GRANT",
        delta: allowance - employer.allowanceCredits,
        bucket: "allowance",
      });
    }
    return row;
  });

  await audit({
    action: "subscription.tier_changed",
    entityType: "EmployerProfile",
    entityId: employerId,
    meta: { from: employer.planTier, to: tier },
  });
  return updated;
}

// ---------------------------------------------------------------------------
// Credit spending & granting
// ---------------------------------------------------------------------------

export type CreditSpend =
  | { ok: true; remaining: number }
  | { ok: false; reason: "no_subscription" | "no_credits" };

/**
 * Spends one interview credit, drawing on this period's allowance before any
 * purchased credits — so credits the employer paid for outlive the period they
 * happened to be bought in.
 *
 * Each step is a conditional update (`{ gt: 0 }`), which is the concurrency
 * guard: two simultaneous schedule attempts on a balance of 1 cannot both win.
 */
export async function spendInterviewCredit(
  employerId: string,
  ctx: LedgerContext = {},
): Promise<CreditSpend> {
  const employer = await prisma.employerProfile.findUnique({ where: { id: employerId } });
  if (!employer || !subscriptionActive(employer)) return { ok: false, reason: "no_subscription" };

  const result = await prisma.$transaction(async (tx) => {
    const fromAllowance = await tx.employerProfile.updateMany({
      where: { id: employerId, allowanceCredits: { gt: 0 } },
      data: { allowanceCredits: { decrement: 1 } },
    });

    let bucket: "allowance" | "purchased" = "allowance";
    if (fromAllowance.count === 0) {
      const fromPurchased = await tx.employerProfile.updateMany({
        where: { id: employerId, purchasedCredits: { gt: 0 } },
        data: { purchasedCredits: { decrement: 1 } },
      });
      if (fromPurchased.count === 0) return null;
      bucket = "purchased";
    }

    const entry = await recordLedger(tx, employerId, {
      type: "DEDUCTION_SCHEDULED_CALL",
      delta: -1,
      bucket,
      ...ctx,
    });
    return { bucket, remaining: entry.remainingBalance };
  });

  if (!result) return { ok: false, reason: "no_credits" };

  await audit({
    action: "interview.credit.spent",
    entityType: "EmployerProfile",
    entityId: employerId,
    meta: { bucket: result.bucket, ...ctx },
  });
  return { ok: true, remaining: result.remaining };
}

/**
 * Returns a spent credit — used when a virtual interview is cancelled unused.
 * Credited to the purchased bucket, which never expires, so a refund can't be
 * silently swallowed by a period reset.
 */
export async function refundInterviewCredit(employerId: string, ctx: LedgerContext = {}) {
  await prisma.$transaction(async (tx) => {
    await tx.employerProfile.update({
      where: { id: employerId },
      data: { purchasedCredits: { increment: 1 } },
    });
    await recordLedger(tx, employerId, { type: "REFUND", delta: 1, bucket: "purchased", ...ctx });
  });
  await audit({
    action: "interview.credit.refunded",
    entityType: "EmployerProfile",
    entityId: employerId,
  });
}

/** Adds purchased add-on credits. Applied the moment a credit payment settles. */
export async function grantInterviewCredits(
  employerId: string,
  quantity: number,
  ctx: LedgerContext = {},
) {
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.employerProfile.update({
      where: { id: employerId },
      data: { purchasedCredits: { increment: quantity } },
    });
    await recordLedger(tx, employerId, {
      type: "PURCHASE",
      delta: quantity,
      bucket: "purchased",
      ...ctx,
    });
    return row;
  });
  await audit({
    action: "interview.credit.granted",
    entityType: "EmployerProfile",
    entityId: employerId,
    meta: { quantity, balance: creditBalance(updated) },
  });
  return updated;
}

// ---------------------------------------------------------------------------
// Directory reach
// ---------------------------------------------------------------------------

/**
 * "Diaspora-ready" candidates are those whose file supports remote assessment:
 * a video introduction on record. Local accounts see the full verified local
 * pool; diaspora accounts see that pool plus this flag surfaced on each card.
 */
export function isDiasporaReady(documents: { type: string }[]): boolean {
  return documents.some((d) => d.type === "VIDEO_INTRO");
}

/** Loads the employer profile that billing and gating read from. */
export async function getBillingProfile(userId: string) {
  return prisma.employerProfile.findUnique({ where: { userId } });
}

export function accountTypeOf(employer: PlanBearer | null | undefined): AccountType {
  return employer?.accountType ?? "LOCAL_NG";
}
