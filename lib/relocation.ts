import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { notifyAdmins } from "@/lib/notifications";
import type { RelocationSource } from "@/generated/prisma/client";

/**
 * Module 5 — International Relocation Guardrail (US-5.1).
 *
 * Oakvale's standard plans cover placements *within Nigeria*. Hiring a
 * caregiver to move abroad needs visa and compliance work and carries a
 * specialised placement fee, so any job post, message, interview request or
 * offer that signals overseas relocation is held back and routed to the
 * Enterprise Placement Desk instead — and no interview credit is spent on it.
 *
 * Detection is deliberately conservative: "relocate" alone is normal for
 * domestic placements (Lagos → Abuja), so it only counts when paired with a
 * foreign destination. Visa / work-permit language counts on its own.
 */

/** The exact prompt the PRD specifies (US-5.1 AC2). */
export const RELOCATION_PROMPT =
  "Looking to hire for relocation outside Nigeria? International placement requires specialized visa and compliance verification. Your inquiry has been routed to our Enterprise Placement Desk.";

const DESTINATIONS = [
  "uk",
  "u\\.k\\.",
  "united kingdom",
  "britain",
  "england",
  "scotland",
  "wales",
  "ireland",
  "london",
  "manchester",
  "birmingham",
  // Not bare "us" — "come to us" is ordinary English.
  "u\\.s\\.",
  "usa",
  "u\\.s\\.a\\.?",
  "united states",
  "america",
  "canada",
  "toronto",
  "europe",
  "germany",
  "netherlands",
  "australia",
  "new zealand",
  "dubai",
  "uae",
  "saudi(?: arabia)?",
  "qatar",
  "abroad",
  "overseas",
].join("|");

const PATTERNS: { label: string; re: RegExp }[] = [
  {
    label: "relocation abroad",
    re: new RegExp(
      `\\b(?:relocat(?:e|ed|ing|ion)|move|moving|travel(?:l?ing)?|come|bring(?:ing)?|take|taking|migrat(?:e|ing|ion))\\b[^.!?\\n]{0,40}?\\b(?:to|into)\\s+(?:the\\s+)?(?:${DESTINATIONS})(?![a-z])`,
      "i",
    ),
  },
  { label: "relocate abroad", re: /\brelocat\w*\s+(?:abroad|overseas|internationally)\b/i },
  { label: "visa sponsorship", re: /\bvisa\s+sponsor(?:ship|ed|ing)?\b|\bsponsor\w*\s+(?:a\s+|your\s+|the\s+|her\s+|his\s+|their\s+)?visa\b/i },
  { label: "work permit", re: /\bwork(?:ing)?\s+(?:permit|visa)\b/i },
  { label: "certificate of sponsorship", re: /\bcertificate\s+of\s+sponsorship\b/i },
  { label: "care worker visa", re: /\b(?:health\s+and\s+care|skilled\s+worker|care\s+worker|tier\s*2|h-?2b|caregiver)\s+visa\b/i },
  { label: "immigration", re: /\b(?:immigration\s+(?:papers|process|sponsor\w*)|green\s+card|residence\s+permit)\b/i },
  { label: "international placement", re: /\b(?:international|overseas|abroad)\s+(?:placement|recruitment|job|employment|position|role)\b/i },
  { label: "japa", re: /\bjapa\b/i },
];

export type RelocationCheck = { flagged: false } | { flagged: true; terms: string[]; excerpt: string };

/** Scans free text for overseas relocation intent. */
export function detectRelocationIntent(...fields: (string | null | undefined)[]): RelocationCheck {
  const text = fields.filter(Boolean).join("\n");
  if (!text.trim()) return { flagged: false };

  const terms: string[] = [];
  let firstIndex = -1;
  for (const { label, re } of PATTERNS) {
    const m = re.exec(text);
    if (m) {
      terms.push(label);
      if (firstIndex === -1 || m.index < firstIndex) firstIndex = m.index;
    }
  }
  if (terms.length === 0) return { flagged: false };

  const start = Math.max(0, firstIndex - 120);
  const excerpt = `${start > 0 ? "…" : ""}${text.slice(start, firstIndex + 280).trim()}${
    firstIndex + 280 < text.length ? "…" : ""
  }`;
  return { flagged: true, terms, excerpt };
}

/**
 * Records the inquiry and alerts the Oakvale Enterprise team (US-5.1 AC3).
 * Returns the inquiry id.
 */
export async function routeToEnterpriseDesk(args: {
  employerId: string;
  userId: string;
  employerName: string;
  source: RelocationSource;
  terms: string[];
  excerpt: string;
  jobId?: string;
  applicationId?: string;
  conversationId?: string;
  workerId?: string;
}): Promise<string> {
  const inquiry = await prisma.relocationInquiry.create({
    data: {
      employerId: args.employerId,
      source: args.source,
      matchedTerms: args.terms,
      excerpt: args.excerpt.slice(0, 2000),
      jobId: args.jobId,
      applicationId: args.applicationId,
      conversationId: args.conversationId,
      workerId: args.workerId,
    },
  });

  await audit({
    userId: args.userId,
    action: "relocation.flagged",
    entityType: "RelocationInquiry",
    entityId: inquiry.id,
    meta: { source: args.source, terms: args.terms },
  });

  await notifyAdmins({
    type: "relocation.inquiry",
    title: "International placement inquiry",
    body: `${args.employerName} signalled overseas relocation (${args.terms.join(", ")}). Routed to the Enterprise Placement Desk.`,
    link: "/admin/relocation",
    email: true,
  });

  return inquiry.id;
}

/** True when a job has an unresolved relocation inquiry against it. */
export async function jobHasOpenRelocationInquiry(jobId: string): Promise<boolean> {
  const count = await prisma.relocationInquiry.count({
    where: { jobId, status: { not: "CLOSED" } },
  });
  return count > 0;
}
