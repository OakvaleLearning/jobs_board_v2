"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import type { RelocationInquiryStatus } from "@/generated/prisma/client";

const STATUSES: RelocationInquiryStatus[] = ["OPEN", "CONTACTED", "CLOSED"];

/** Moves an Enterprise Placement Desk inquiry along, with an optional note. */
export async function updateRelocationInquiry(id: string, status: string, notes?: string) {
  const staff = await requireRole("ADMIN", "AGENT");
  if (!STATUSES.includes(status as RelocationInquiryStatus)) return;

  const inquiry = await prisma.relocationInquiry.update({
    where: { id },
    data: {
      status: status as RelocationInquiryStatus,
      adminNotes: notes?.trim() || undefined,
      handledById: staff.id,
      handledAt: new Date(),
    },
  });
  await audit({
    userId: staff.id,
    action: `relocation.${status.toLowerCase()}`,
    entityType: "RelocationInquiry",
    entityId: id,
  });
  revalidatePath("/admin/relocation");
  return inquiry;
}

/**
 * A false positive: the job post was really a domestic placement. Closes the
 * inquiry and releases the held draft into the normal job-review queue.
 */
export async function releaseToStandardReview(id: string, notes?: string) {
  const staff = await requireRole("ADMIN", "AGENT");
  const inquiry = await prisma.relocationInquiry.findUnique({
    where: { id },
    include: { employer: true },
  });
  if (!inquiry) return;

  await prisma.relocationInquiry.update({
    where: { id },
    data: {
      status: "CLOSED",
      adminNotes: notes?.trim() || "Released to standard review — domestic placement.",
      handledById: staff.id,
      handledAt: new Date(),
    },
  });
  if (inquiry.jobId) {
    await prisma.job.updateMany({
      where: { id: inquiry.jobId, status: "DRAFT" },
      data: { status: "PENDING_REVIEW", reviewNotes: null },
    });
  }
  await notify({
    userId: inquiry.employer.userId,
    type: "relocation.released",
    title: "Your request is back in the standard flow",
    body: "Oakvale reviewed your request and confirmed it's a placement within Nigeria. You can continue as normal.",
    link: inquiry.jobId ? "/employer/jobs" : "/employer",
  });
  await audit({
    userId: staff.id,
    action: "relocation.released",
    entityType: "RelocationInquiry",
    entityId: id,
  });
  revalidatePath("/admin/relocation");
  revalidatePath("/admin/jobs");
}
