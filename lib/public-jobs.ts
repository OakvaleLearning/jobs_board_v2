import { prisma } from "@/lib/prisma";
import { isServiceState } from "@/lib/constants";

/** A job anyone may see: approved, public and not deleted. */
export const publicJobWhere = { status: "APPROVED", visibility: "PUBLIC", deletedAt: null } as const;

export function readJobFilters(sp: Record<string, string | string[] | undefined>) {
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const rawState = typeof sp.state === "string" ? sp.state.trim() : "";
  return { q, state: isServiceState(rawState) ? rawState : "" };
}

export function searchPublicJobs({ q, state }: { q: string; state: string }) {
  return prisma.job.findMany({
    where: {
      ...publicJobWhere,
      ...(state ? { state } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
              { workforceCategory: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    },
    include: {
      employer: { select: { orgName: true, kind: true } },
      workforceCategory: { select: { name: true } },
      careTypes: { include: { careType: { select: { name: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });
}
