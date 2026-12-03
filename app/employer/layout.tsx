import DashboardShell from "@/components/shell/DashboardShell";
import EmailVerifyBanner from "@/components/EmailVerifyBanner";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { getBillingProfile } from "@/lib/subscription";
import { syncEmployerRegion } from "@/lib/region";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import WorkRoundedIcon from "@mui/icons-material/WorkRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import BookmarkRoundedIcon from "@mui/icons-material/BookmarkRounded";
import ChatRoundedIcon from "@mui/icons-material/ChatRounded";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import AssignmentTurnedInRoundedIcon from "@mui/icons-material/AssignmentTurnedInRounded";
import AssignmentRoundedIcon from "@mui/icons-material/AssignmentRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import ReportProblemRoundedIcon from "@mui/icons-material/ReportProblemRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";
import MonitorHeartRoundedIcon from "@mui/icons-material/MonitorHeartRounded";

const nav = [
  { label: "Dashboard", href: "/employer", icon: <DashboardRoundedIcon /> },
  { label: "My Jobs", href: "/employer/jobs", icon: <WorkRoundedIcon /> },
  { label: "Find Workers", href: "/employer/workers", icon: <PeopleAltRoundedIcon /> },
  { label: "Shortlists", href: "/employer/shortlists", icon: <BookmarkRoundedIcon /> },
  { label: "Placements", href: "/employer/placements", icon: <AssignmentTurnedInRoundedIcon /> },
  { label: "Care Oversight", href: "/employer/care-logs", icon: <MonitorHeartRoundedIcon /> },
  { label: "Assessment", href: "/employer/assessment", icon: <AssignmentRoundedIcon /> },
  { label: "Plans", href: "/employer/plans", icon: <WorkspacePremiumRoundedIcon /> },
  { label: "Billing", href: "/employer/billing", icon: <ReceiptLongRoundedIcon /> },
  { label: "Messages", href: "/employer/messages", icon: <ChatRoundedIcon /> },
  { label: "Complaints", href: "/employer/complaints", icon: <ReportProblemRoundedIcon /> },
  { label: "Company Profile", href: "/employer/onboarding", icon: <BusinessRoundedIcon /> },
  { label: "Help & Docs", href: "/docs", icon: <MenuBookRoundedIcon /> },
];

export default async function EmployerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("EMPLOYER");
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true, emailVerifiedAt: true } });
  const profile = await getBillingProfile(user.id);
  const employer = profile ? await syncEmployerRegion(profile) : null;
  // Remote care oversight only exists for accounts outside Nigeria.
  const items = nav
    .filter((item) => employer?.accountType === "DIASPORA_GLOBAL" || item.href !== "/employer/care-logs")
    .map((item) =>
      item.href === "/employer/onboarding" && profile?.kind !== "ORGANIZATION" ? { ...item, label: "My Profile" } : item,
    );
  return (
    <DashboardShell nav={items} roleLabel="Employer" userName={user.name ?? "Employer"}>
      {account && !account.emailVerifiedAt && <EmailVerifyBanner email={account.email} />}
      {children}
    </DashboardShell>
  );
}
