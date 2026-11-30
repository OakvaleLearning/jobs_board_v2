import { prisma } from "@/lib/prisma";
import { employmentTypeLabels } from "@/lib/constants";
import LandingView, { type LandingData } from "@/components/landing/LandingView";

// Live counts and listings — never serve a stale build-time snapshot.
export const dynamic = "force-dynamic";

const openJob = { status: "APPROVED", visibility: "PUBLIC", deletedAt: null } as const;

/** Major hubs always shown in "Jobs by location", even before roles are posted there. */
const FEATURED_STATES = ["Lagos", "FCT - Abuja", "Rivers", "Oyo", "Kano", "Enugu", "Delta", "Ogun"];

function postedAgo(date: Date): string {
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  return months <= 1 ? "1 month ago" : `${months} months ago`;
}

async function loadLandingData(): Promise<LandingData> {
  const [jobs, categories, stateGroups, verifiedWorkers, openJobs, employers] = await Promise.all([
    prisma.job.findMany({
      where: openJob,
      select: {
        id: true,
        title: true,
        description: true,
        state: true,
        lga: true,
        employmentType: true,
        createdAt: true,
        workforceCategory: { select: { name: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.workforceCategory.findMany({
      where: { active: true, deletedAt: null },
      select: { name: true, slug: true, _count: { select: { jobs: { where: openJob } } } },
      orderBy: { name: "asc" },
    }),
    prisma.job.groupBy({
      by: ["state"],
      where: { ...openJob, state: { not: null } },
      _count: { _all: true },
    }),
    prisma.workerProfile.count({ where: { certStatus: "APPROVED", deletedAt: null } }),
    prisma.job.count({ where: openJob }),
    prisma.employerProfile.count({ where: { verificationStatus: "APPROVED", deletedAt: null } }),
  ]);

  const countByState = new Map(stateGroups.map((g) => [g.state as string, g._count._all]));
  const busiest = [...countByState.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
  const states = [...new Set([...busiest, ...FEATURED_STATES])]
    .slice(0, 8)
    .map((name) => ({ name, jobs: countByState.get(name) ?? 0 }));

  return {
    jobs: jobs.map((j) => ({
      id: j.id,
      title: j.title,
      excerpt: j.description.replace(/\s+/g, " ").slice(0, 110),
      location: [j.lga, j.state].filter(Boolean).join(", ") || "Flexible location",
      type: employmentTypeLabels[j.employmentType],
      posted: postedAgo(j.createdAt),
      category: j.workforceCategory.name,
      categorySlug: j.workforceCategory.slug,
    })),
    categories: categories
      .map((c) => ({ name: c.name, slug: c.slug, jobs: c._count.jobs }))
      .sort((a, b) => b.jobs - a.jobs),
    states,
    stats: { verifiedWorkers, openJobs, employers },
  };
}

export default async function LandingPage() {
  const data = await loadLandingData();
  return <LandingView data={data} />;
}
