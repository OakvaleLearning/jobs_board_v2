import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { DIASPORA_COUNTRIES } from "@/lib/constants";
import type { AccountType, Currency, EmployerProfile } from "@/generated/prisma/client";

/**
 * Region detection — deliberately invisible to users.
 *
 * The visitor's country decides the employer's account type, which in turn
 * decides the plan matrix, the billing currency and the payment gateway.
 * Nothing in the UI says billing is regional; employers simply see the plans
 * and prices for where they are.
 */

export type Region = {
  accountType: AccountType;
  countryCode: string;
  currency: Currency;
};

/** Geo headers set by the hosting edge, most specific first. */
const COUNTRY_HEADERS = ["x-vercel-ip-country", "cf-ipcountry", "x-country-code"];

/**
 * The ISO country code the current request comes from, or null when unknown
 * (e.g. local development). `GEO_COUNTRY_OVERRIDE` forces a value for testing.
 */
export async function detectCountry(): Promise<string | null> {
  const override = process.env.GEO_COUNTRY_OVERRIDE?.trim().toUpperCase();
  if (override && /^[A-Z]{2}$/.test(override)) return override;

  const h = await headers();
  for (const name of COUNTRY_HEADERS) {
    const value = h.get(name)?.trim().toUpperCase();
    // "XX" / "T1" are the "unknown" / Tor markers some edges send.
    if (value && /^[A-Z]{2}$/.test(value) && value !== "XX" && value !== "T1") return value;
  }
  return null;
}

/** The billing region for a country. Unknown visitors default to Nigeria. */
export function regionFor(countryCode: string | null): Region {
  if (!countryCode || countryCode === "NG") {
    return { accountType: "LOCAL_NG", countryCode: "NG", currency: "NGN" };
  }
  const known = DIASPORA_COUNTRIES.find((c) => c.code === countryCode);
  return {
    accountType: "DIASPORA_GLOBAL",
    countryCode,
    currency: known?.currency ?? "USD",
  };
}

const COUNTRY_ALIASES: Record<string, string> = {
  nigeria: "NG",
  uk: "GB",
  "great britain": "GB",
  britain: "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "northern ireland": "GB",
  usa: "US",
  us: "US",
  "united states of america": "US",
  america: "US",
  uae: "AE",
};

/** ISO code for a country the employer typed in their profile, or null if unrecognised. */
export function countryCodeFromName(name: string | null | undefined): string | null {
  const key = (name ?? "").trim().toLowerCase().replace(/[.]/g, "");
  if (!key) return null;
  if (COUNTRY_ALIASES[key]) return COUNTRY_ALIASES[key];
  return DIASPORA_COUNTRIES.find((c) => c.name.toLowerCase() === key)?.code ?? null;
}

export async function detectRegion(): Promise<{ region: Region; detected: boolean }> {
  const country = await detectCountry();
  return { region: regionFor(country), detected: country !== null };
}

type RegionBearer = Pick<
  EmployerProfile,
  "id" | "accountType" | "countryCode" | "currency" | "planTier" | "stripeSubscriptionId" | "country"
>;

/**
 * Keeps an employer's region in step with where they are visiting from — but
 * only until they first transact. Once a plan, subscription or invoice exists
 * the region is fixed, so nothing is ever re-priced or re-routed mid-billing.
 * A request with no geo information never changes anything.
 */
export async function syncEmployerRegion<T extends RegionBearer>(employer: T): Promise<T> {
  if (employer.planTier || employer.stripeSubscriptionId) return employer;

  // The country the employer told us they live in beats where they happen to be
  // browsing from (a UK family visiting Lagos is still a UK family).
  const country = countryCodeFromName(employer.country) ?? (await detectCountry());
  if (!country) return employer;

  const region = regionFor(country);
  if (
    region.accountType === employer.accountType &&
    region.currency === employer.currency &&
    region.countryCode === employer.countryCode
  ) {
    return employer;
  }

  // A voided invoice was never charged, so it doesn't fix the region.
  const invoices = await prisma.invoice.count({ where: { employerId: employer.id, status: { not: "VOID" } } });
  if (invoices > 0) return employer;

  await prisma.employerProfile.update({
    where: { id: employer.id },
    data: {
      accountType: region.accountType,
      currency: region.currency,
      countryCode: region.countryCode,
    },
  });
  return { ...employer, ...region };
}
