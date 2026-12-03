import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import { getSessionUser } from "@/lib/session";
import { SERVICE_STATES, employmentTypeLabels, formatSalaryRange, stateLabel } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { readJobFilters, searchPublicJobs } from "@/lib/public-jobs";
import EmptyState from "@/components/EmptyState";
import LinkButton from "@/components/LinkButton";
import CardLink from "@/components/CardLink";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Care jobs in Nigeria | Oakvale Jobs",
  description: "Open nanny, caregiver and home care roles from verified employers.",
};

export default async function PublicJobsPage({ searchParams }: PageProps<"/jobs">) {
  const sp = await searchParams;
  const { q, state } = readJobFilters(sp);

  // Signed-in care workers get the same list with apply status in their dashboard.
  const user = await getSessionUser();
  if (user?.role === "WORKER") {
    const qs = new URLSearchParams({ ...(q ? { q } : {}), ...(state ? { state } : {}) }).toString();
    redirect(`/worker/jobs${qs ? `?${qs}` : ""}`);
  }

  const jobs = await searchPublicJobs({ q, state });

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 5, md: 8 } }}>
      <Typography variant="h3" component="h1" sx={{ fontWeight: 800, mb: 1 }}>
        Find care work
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4 }}>
        Open roles from verified employers. Create a free profile to apply.
      </Typography>

      <Box
        component="form"
        action="/jobs"
        method="get"
        role="search"
        sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1.5, mb: 4 }}
      >
        <TextField name="q" label="Role or keyword" defaultValue={q} size="small" sx={{ flex: 2 }} />
        <TextField select name="state" label="Location" defaultValue={state} size="small" sx={{ flex: 1, minWidth: 180 }}>
          <MenuItem value="">Any location</MenuItem>
          {SERVICE_STATES.map((s) => (
            <MenuItem key={s} value={s}>
              {stateLabel(s)}
            </MenuItem>
          ))}
        </TextField>
        <Button type="submit" variant="contained">
          Search
        </Button>
        {(q || state) && (
          <LinkButton href="/jobs" color="inherit">
            Clear
          </LinkButton>
        )}
      </Box>

      {jobs.length === 0 ? (
        <EmptyState
          title={q || state ? "No matching jobs" : "No open jobs right now"}
          description={
            q || state
              ? "Try a different search, or clear the filters to see every open role."
              : "New roles are posted regularly. Create your profile now so you're ready to apply."
          }
          action={<LinkButton href="/signup?role=worker" variant="contained">Create my profile</LinkButton>}
        />
      ) : (
        <Grid container spacing={2.5}>
          {jobs.map((j) => (
            <Grid key={j.id} size={{ xs: 12, md: 6 }}>
              <Card variant="outlined" sx={{ height: "100%" }}>
                <CardLink href={`/jobs/${j.id}`}>
                  <CardContent sx={{ p: 3 }}>
                    <Typography variant="h6">{j.title}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                      {j.employer.orgName ?? "Private employer"} · {j.workforceCategory.name}
                    </Typography>
                    <Stack direction="row" spacing={2} sx={{ mb: 1.5, flexWrap: "wrap", color: "text.secondary" }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        <PlaceRoundedIcon fontSize="small" />
                        <Typography variant="body2">
                          {[j.lga, j.state && stateLabel(j.state)].filter(Boolean).join(", ") || "Location on request"}
                        </Typography>
                      </Box>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        <PaymentsRoundedIcon fontSize="small" />
                        <Typography variant="body2">{formatSalaryRange(j.salaryMin, j.salaryMax, j.salaryCurrency)}</Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>
                      <Chip label={employmentTypeLabels[j.employmentType]} size="small" color="primary" variant="outlined" />
                      {j.careTypes.slice(0, 3).map((c) => (
                        <Chip key={c.careTypeId} label={c.careType.name} size="small" variant="outlined" />
                      ))}
                    </Stack>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
                      Posted {formatDate(j.createdAt)}
                    </Typography>
                  </CardContent>
                </CardLink>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Container>
  );
}
