"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { notifyAdmins } from "@/lib/notifications";
import { employerBlockReason } from "@/lib/employer";
import { jobSchema } from "@/lib/validation/job";
import { detectRelocationIntent, routeToEnterpriseDesk, RELOCATION_PROMPT } from "@/lib/relocation";
import { zodFieldErrors, type FormState } from "@/lib/forms";
import type { EmploymentType } from "@/generated/prisma/client";

export async function createJob(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole("EMPLOYER");
  const employer = await prisma.employerProfile.findUnique({ where: { userId: user.id } });

  const block = employerBlockReason(employer);
  if (block) return { ok: false, message: block };

  const parsed = jobSchema.safeParse({
    title: formData.get("title"),
    workforceCategoryId: formData.get("workforceCategoryId"),
    careTypeIds: formData.getAll("careTypeIds"),
    description: formData.get("description"),
    state: formData.get("state") || undefined,
    lga: formData.get("lga") || undefined,
    employmentType: formData.get("employmentType"),
    salaryMin: formData.get("salaryMin") || undefined,
    salaryMax: formData.get("salaryMax") || undefined,
    salaryCurrency: formData.get("salaryCurrency"),
    backgroundCheckRequired: formData.get("backgroundCheckRequired") === "on",
    visibility: formData.get("visibility"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };
  const data = parsed.data;

  // US-5.1 — an overseas relocation post is held as a draft and routed to the
  // Enterprise Placement Desk rather than entering the standard review queue.
  const relocation = detectRelocationIntent(data.title, data.description);
  const routed = relocation.flagged;

  const job = await prisma.job.create({
    data: {
      employerId: employer!.id,
      title: data.title,
      workforceCategoryId: data.workforceCategoryId,
      description: data.description,
      state: data.state,
      lga: data.lga,
      employmentType: data.employmentType as EmploymentType,
      salaryMin: data.salaryMin ?? null,
      salaryMax: data.salaryMax ?? null,
      salaryCurrency: data.salaryCurrency,
      backgroundCheckRequired: data.backgroundCheckRequired,
      visibility: data.visibility,
      status: routed ? "DRAFT" : "PENDING_REVIEW",
      reviewNotes: routed ? "Held for the Enterprise Placement Desk (international relocation)." : null,
      careTypes: {
        create: data.careTypeIds.map((careTypeId) => ({ careTypeId })),
      },
    },
  });

  await audit({ userId: user.id, action: "job.created", entityType: "Job", entityId: job.id });

  if (relocation.flagged) {
    await routeToEnterpriseDesk({
      employerId: employer!.id,
      userId: user.id,
      employerName: employer!.orgName ?? employer!.contactName ?? user.name ?? "An employer",
      source: "JOB_POST",
      terms: relocation.terms,
      excerpt: relocation.excerpt,
      jobId: job.id,
    });
    revalidatePath("/employer/jobs");
    return { ok: true, code: "RELOCATION_ROUTED", message: RELOCATION_PROMPT };
  }

  await notifyAdmins({
    type: "job.review",
    title: "Job post awaiting review",
    body: `${employer!.orgName ?? user.name} posted "${data.title}".`,
    link: "/admin/jobs",
  });

  redirect("/employer/jobs");
}

export async function closeJob(jobId: string) {
  const user = await requireRole("EMPLOYER");
  const employer = await prisma.employerProfile.findUnique({ where: { userId: user.id } });
  await prisma.job.updateMany({
    where: { id: jobId, employerId: employer?.id },
    data: { status: "CLOSED" },
  });
  await audit({ userId: user.id, action: "job.closed", entityType: "Job", entityId: jobId });
  revalidatePath("/employer/jobs");
}
