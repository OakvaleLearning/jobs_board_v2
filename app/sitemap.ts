import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/tokens";
import { publicJobWhere } from "@/lib/public-jobs";
import { docsForRole } from "@/lib/docs/access";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed: MetadataRoute.Sitemap = [
    { url: appUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: appUrl("/jobs"), changeFrequency: "daily", priority: 0.9 },
    { url: appUrl("/signup"), changeFrequency: "monthly", priority: 0.6 },
    { url: appUrl("/docs"), changeFrequency: "monthly", priority: 0.5 },
    { url: appUrl("/terms"), changeFrequency: "yearly", priority: 0.2 },
    { url: appUrl("/privacy"), changeFrequency: "yearly", priority: 0.2 },
  ];
  const docs = docsForRole(null).map((d) => ({ url: appUrl(`/docs/${d.slug}`), changeFrequency: "monthly" as const, priority: 0.4 }));

  let jobs: MetadataRoute.Sitemap = [];
  try {
    const rows = await prisma.job.findMany({ where: publicJobWhere, select: { id: true, updatedAt: true }, take: 1000 });
    jobs = rows.map((j) => ({ url: appUrl(`/jobs/${j.id}`), lastModified: j.updatedAt, changeFrequency: "weekly", priority: 0.7 }));
  } catch (err) {
    console.error("sitemap: could not load jobs", err);
  }
  return [...fixed, ...jobs, ...docs];
}
