import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Chip from "@mui/material/Chip";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { timeAgo } from "@/lib/format";
import EmptyState from "@/components/EmptyState";
import RelocationActions from "@/components/admin/RelocationActions";
import { PageTransition } from "@/components/motion";
import type { RelocationSource, RelocationInquiryStatus } from "@/generated/prisma/client";

const sourceLabels: Record<RelocationSource, string> = {
  JOB_POST: "Job post",
  MESSAGE: "Message",
  INTERVIEW_REQUEST: "Interview request",
  OFFER: "Offer",
};

const statusColors: Record<RelocationInquiryStatus, "warning" | "info" | "default"> = {
  OPEN: "warning",
  CONTACTED: "info",
  CLOSED: "default",
};

/** US-5.1 — the Enterprise Placement Desk queue. */
export default async function RelocationDeskPage() {
  await requireRole("ADMIN", "AGENT");
  const inquiries = await prisma.relocationInquiry.findMany({
    include: { employer: { include: { user: { select: { name: true, email: true } } } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
  });

  const jobIds = inquiries.map((i) => i.jobId).filter((id): id is string => Boolean(id));
  const jobs = await prisma.job.findMany({
    where: { id: { in: jobIds } },
    select: { id: true, title: true },
  });
  const jobTitle = new Map(jobs.map((j) => [j.id, j.title]));
  const open = inquiries.filter((i) => i.status !== "CLOSED").length;

  return (
    <PageTransition>
      <Typography variant="h4" gutterBottom>
        Enterprise Placement Desk
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Requests that signalled relocation outside Nigeria. The original job post, message,
        interview request or offer was held back and no interview credit was spent. Contact the
        employer about international placement, or release a false positive back to the standard
        flow. {open} open.
      </Typography>

      {inquiries.length === 0 ? (
        <EmptyState title="No relocation inquiries" description="Flagged requests appear here." />
      ) : (
        <Stack spacing={2}>
          {inquiries.map((inq) => {
            const employer = inq.employer;
            const name = employer.orgName ?? employer.contactName ?? employer.user.name;
            return (
              <Card key={inq.id}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: "flex", gap: 2, justifyContent: "space-between", flexWrap: "wrap" }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", gap: 1, mb: 1 }}>
                        <Typography variant="h6">{name}</Typography>
                        <Chip size="small" label={inq.status} color={statusColors[inq.status]} />
                        <Chip size="small" variant="outlined" label={sourceLabels[inq.source]} />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={employer.accountType === "DIASPORA_GLOBAL" ? "Diaspora Sponsor" : "Local Employer"}
                        />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {employer.user.email} · {timeAgo(inq.createdAt)}
                        {inq.jobId && jobTitle.get(inq.jobId) ? ` · Job: ${jobTitle.get(inq.jobId)}` : ""}
                      </Typography>
                      <Stack direction="row" spacing={0.75} sx={{ flexWrap: "wrap", gap: 0.75, my: 1.5 }}>
                        {inq.matchedTerms.map((t) => (
                          <Chip key={t} size="small" label={t} color="warning" variant="outlined" />
                        ))}
                      </Stack>
                      <Typography
                        variant="body2"
                        sx={{ whiteSpace: "pre-wrap", bgcolor: "action.hover", p: 1.5, borderRadius: 1 }}
                      >
                        {inq.excerpt}
                      </Typography>
                      {inq.adminNotes && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          Note: {inq.adminNotes}
                        </Typography>
                      )}
                    </Box>
                    <RelocationActions id={inq.id} status={inq.status} hasJob={Boolean(inq.jobId)} />
                  </Box>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}
    </PageTransition>
  );
}
