import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { employmentTypeLabels, formatSalaryRange, stateLabel } from "@/lib/constants";
import { publicJobWhere } from "@/lib/public-jobs";
import LinkButton from "@/components/LinkButton";

export const dynamic = "force-dynamic";

async function loadJob(id: string) {
  return prisma.job.findFirst({
    where: { id, ...publicJobWhere },
    include: {
      employer: { select: { orgName: true } },
      workforceCategory: true,
      careTypes: { include: { careType: true } },
    },
  });
}

export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const job = await loadJob((await params).id);
  return { title: job ? `${job.title} | Oakvale Jobs` : "Job not found | Oakvale Jobs" };
}

export default async function PublicJobPage({ params }: PageProps<"/jobs/[id]">) {
  const { id } = await params;
  const user = await getSessionUser();
  if (user?.role === "WORKER") redirect(`/worker/jobs/${id}`);

  const job = await loadJob(id);
  if (!job) notFound();

  const applyHref = `/login?next=${encodeURIComponent(`/worker/jobs/${job.id}`)}`;

  return (
    <Container maxWidth="md" sx={{ py: { xs: 5, md: 8 } }}>
      <LinkButton href="/jobs" color="inherit" size="small" sx={{ mb: 2 }}>
        ← All jobs
      </LinkButton>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card variant="outlined">
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h4" component="h1" gutterBottom>
                {job.title}
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                {job.employer.orgName ?? "Private employer"} · {job.workforceCategory.name}
              </Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, mb: 2 }}>
                <Chip label={employmentTypeLabels[job.employmentType]} color="primary" />
                <Chip
                  label={[job.lga, job.state && stateLabel(job.state)].filter(Boolean).join(", ") || "Location on request"}
                  variant="outlined"
                />
                <Chip label={formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency)} variant="outlined" />
                {job.backgroundCheckRequired && <Chip label="Background check required" variant="outlined" />}
              </Stack>
              <Divider sx={{ my: 2 }} />
              <Typography variant="h6" gutterBottom>
                About this role
              </Typography>
              <Typography sx={{ whiteSpace: "pre-wrap", mb: 2 }}>{job.description}</Typography>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Care types
              </Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>
                {job.careTypes.map((c) => (
                  <Chip key={c.careTypeId} label={c.careType.name} size="small" variant="outlined" />
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card variant="outlined">
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Interested?
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Only Oakvale-certified care workers can apply. Create your free profile, or log in if you already
                have one.
              </Typography>
              <Stack spacing={1}>
                <LinkButton href="/signup?role=worker" variant="contained" fullWidth>
                  Create my profile
                </LinkButton>
                <LinkButton href={applyHref} variant="outlined" fullWidth>
                  Log in to apply
                </LinkButton>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
}
