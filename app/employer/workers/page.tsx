import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Box from "@mui/material/Box";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { employerBlockReason } from "@/lib/employer";
import {
  getBillingProfile,
  subscriptionBlockReason,
  currentFeatures,
  isDiasporaReady,
} from "@/lib/subscription";
import { SERVICE_STATES, LANGUAGES, employmentTypeLabels } from "@/lib/constants";
import EmptyState from "@/components/EmptyState";
import LinkButton from "@/components/LinkButton";
import WorkerCard from "@/components/employer/WorkerCard";
import WorkerFilters from "@/components/employer/WorkerFilters";
import { PageTransition } from "@/components/motion";
import type { Prisma, EmploymentType } from "@/generated/prisma/client";

const EMPLOYMENT_TYPES: EmploymentType[] = ["FULL_TIME", "PART_TIME", "SHIFT", "LIVE_IN", "CONTRACT"];

export default async function EmployerWorkersPage({ searchParams }: PageProps<"/employer/workers">) {
  const user = await requireRole("EMPLOYER");
  const profile = await getBillingProfile(user.id);
  const block = employerBlockReason(profile);
  // The directory stays open to every verified employer; the subscription
  // prompt is a banner rather than a wall, so existing accounts don't lose
  // access the moment plans go live. Metered actions (virtual interviews)
  // remain gated on an active plan.
  const planPrompt = block ? null : subscriptionBlockReason(profile);
  // PRD §2 — diaspora accounts browse the "Full Verified + Diaspora-Ready"
  // pool, where candidates assessable remotely are called out.
  const showDiasporaReady = currentFeatures(profile).diasporaReadyPool;

  const sp = await searchParams;
  const q = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const categoryId = q("category");
  const state = q("state");
  const language = q("language");
  const employmentTypeParam = q("employmentType");
  const employmentType = (EMPLOYMENT_TYPES as string[]).includes(employmentTypeParam)
    ? (employmentTypeParam as EmploymentType)
    : "";

  const categories = await prisma.workforceCategory.findMany({
    where: { active: true, deletedAt: null },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  let workers: {
    id: string;
    name: string;
    photoUrl: string | null;
    category: string | null;
    state: string | null;
    lga: string | null;
    experienceLevel: string | null;
    languages: string[];
    certified: boolean;
    backgroundClear: boolean;
    shortlisted: boolean;
    diasporaReady?: boolean;
  }[] = [];

  if (!block && profile) {
    const where: Prisma.WorkerProfileWhereInput = {
      searchable: true,
      deletedAt: null,
      ...(categoryId ? { workforceCategoryId: categoryId } : {}),
      ...(state ? { state } : {}),
      ...(language ? { languages: { has: language } } : {}),
      // Workers are only surfaced for the work arrangements they've opted into.
      ...(employmentType ? { employmentTypes: { has: employmentType } } : {}),
    };

    const [rows, shortlisted] = await Promise.all([
      prisma.workerProfile.findMany({
        where,
        include: {
          user: { select: { name: true } },
          workforceCategory: { select: { name: true } },
          documents: {
            where: { type: { in: ["SELFIE", "VIDEO_INTRO"] } },
            select: { fileUrl: true, type: true },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 60,
      }),
      prisma.shortlist.findMany({
        where: { employerId: profile.id, jobId: null },
        select: { workerId: true },
      }),
    ]);
    const shortlistedIds = new Set(shortlisted.map((s) => s.workerId));

    // Contact details (phone/email/address) are intentionally NOT included here —
    // they are only released to the employer at the point of hire.
    workers = rows.map((w) => ({
      id: w.id,
      name: w.user.name,
      photoUrl: w.documents.find((d) => d.type === "SELFIE")?.fileUrl ?? null,
      category: w.workforceCategory?.name ?? null,
      state: w.state,
      lga: w.lga,
      experienceLevel: w.experienceLevel,
      languages: w.languages,
      certified: w.certStatus === "APPROVED",
      backgroundClear: w.backgroundCheckStatus === "CLEAR",
      shortlisted: shortlistedIds.has(w.id),
      diasporaReady: showDiasporaReady ? isDiasporaReady(w.documents) : undefined,
    }));
  }

  return (
    <PageTransition>
      <Typography variant="h4" gutterBottom>
        Find workers
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Search Oakvale-verified workers. Contact details stay private until you hire.
      </Typography>

      {block ? (
        <Alert
          severity="info"
          action={
            !profile ? (
              <LinkButton href="/employer/onboarding" color="inherit" size="small">
                Complete profile
              </LinkButton>
            ) : undefined
          }
        >
          {block}
        </Alert>
      ) : (
        <>
          {planPrompt && (
            <Alert
              severity="warning"
              sx={{ mb: 3 }}
              action={
                <LinkButton href="/employer/plans" color="inherit" size="small">
                  View plans
                </LinkButton>
              }
            >
              {planPrompt}
            </Alert>
          )}

          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 2.5 }}>
              <WorkerFilters
                categories={categories}
                states={[...SERVICE_STATES]}
                languages={LANGUAGES}
                employmentTypes={EMPLOYMENT_TYPES.map((t) => ({ value: t, label: employmentTypeLabels[t] }))}
                values={{ category: categoryId, state, language, employmentType }}
              />
            </CardContent>
          </Card>

          {workers.length === 0 ? (
            <EmptyState
              title="No workers match your search"
              description="Try widening your filters. New verified workers join regularly."
            />
          ) : (
            <>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                {workers.length} verified worker{workers.length === 1 ? "" : "s"}
              </Typography>
              <Grid container spacing={2.5}>
                {workers.map((w) => (
                  <Grid key={w.id} size={{ xs: 12, sm: 6, md: 4 }}>
                    <Box>
                      <WorkerCard worker={w} />
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </>
          )}
        </>
      )}
    </PageTransition>
  );
}
