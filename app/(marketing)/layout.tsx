import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Divider from "@mui/material/Divider";
import Link from "next/link";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import Logo from "@/components/Logo";
import LinkButton from "@/components/LinkButton";
import UserMenu from "@/components/shell/UserMenu";
import { getSessionUser, roleHome } from "@/lib/session";
import type { Role } from "@/generated/prisma/client";
import { BRAND } from "@/lib/brand";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/jobs", label: "Find work" },
  { href: "/signup?role=employer", label: "Hire talent" },
  { href: "/docs", label: "Help centre" },
];

const footerColumns = [
  {
    title: "Platform",
    links: [
      { href: "/jobs", label: "Browse jobs" },
      { href: "/signup?role=worker", label: "Join as a care worker" },
      { href: "/signup?role=employer", label: "Hire trusted staff" },
      { href: "/login", label: "Log in" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/docs", label: "Help centre" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms & Conditions" },
    ],
  },
];

const roleLabels: Record<Role, string> = {
  WORKER: "Worker",
  EMPLOYER: "Employer",
  AGENT: "Agent",
  ADMIN: "Admin",
};

export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <AppBar
        position="sticky"
        sx={{ bgcolor: `${BRAND.forest} !important`, color: "#fff", borderBottom: "none", backdropFilter: "none" }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ gap: { xs: 1, sm: 2 }, minHeight: { md: 72 } }}>
            <Link href="/" aria-label="Oakvale Jobs home">
              <Logo dark />
            </Link>
            <Box sx={{ flexGrow: 1, display: "flex", justifyContent: "center" }}>
              <Stack component="nav" direction="row" spacing={4} sx={{ display: { xs: "none", md: "flex" } }}>
                {navLinks.map((l) => (
                  <Link key={l.href} href={l.href}>
                    <Typography
                      component="span"
                      sx={{
                        fontSize: 14,
                        fontWeight: 400,
                        opacity: 0.9,
                        transition: "color .2s",
                        "&:hover": { color: BRAND.lime, opacity: 1 },
                      }}
                    >
                      {l.label}
                    </Typography>
                  </Link>
                ))}
              </Stack>
            </Box>
            <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} sx={{ alignItems: "center" }}>
              {user ? (
                <UserMenu
                  userName={user.name ?? "Account"}
                  roleLabel={roleLabels[user.role]}
                  dashboardHref={roleHome(user.role)}
                  image={user.image}
                />
              ) : (
                <>
                  <LinkButton
                    href="/login"
                    variant="outlined"
                    color="inherit"
                    size="small"
                    startIcon={<PersonOutlineRoundedIcon sx={{ display: { xs: "none", sm: "block" } }} />}
                    sx={{ px: { xs: 1.5, sm: 2 }, whiteSpace: "nowrap", borderColor: "rgba(255,255,255,0.3)" }}
                  >
                    Log in
                  </LinkButton>
                  <LinkButton
                    href="/signup?role=employer"
                    variant="contained"
                    color="secondary"
                    size="small"
                    sx={{ px: { xs: 1.75, sm: 2.25 }, whiteSpace: "nowrap", fontWeight: 600 }}
                  >
                    Post a job
                  </LinkButton>
                </>
              )}
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Box component="main" sx={{ flexGrow: 1, pb: 8, bgcolor: BRAND.mist }}>
        {children}
      </Box>

      <Box
        component="footer"
        sx={{
          color: "#fff",
          pt: { xs: 18, md: 20 },
          pb: 4,
          background: BRAND.ink,
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={{ xs: 4, md: 6 }}>
            <Grid size={{ xs: 12, md: 4 }}>
              <Logo dark />
              <Typography sx={{ mt: 2, fontSize: 14, opacity: 0.7, maxWidth: 300 }}>
                Nigeria&apos;s credentialed care work marketplace, connecting certified caregivers with
                families and organisations who need them.
              </Typography>
            </Grid>
            {footerColumns.map((col) => (
              <Grid key={col.title} size={{ xs: 6, md: 2 }}>
                <Typography sx={{ fontWeight: 500, mb: 2, color: BRAND.lime }}>{col.title}</Typography>
                <Stack spacing={1.25}>
                  {col.links.map((l) => (
                    <Link key={l.href} href={l.href}>
                      <Typography
                        component="span"
                        sx={{ fontSize: 14, opacity: 0.7, transition: "opacity .2s", "&:hover": { opacity: 1 } }}
                      >
                        {l.label}
                      </Typography>
                    </Link>
                  ))}
                </Stack>
              </Grid>
            ))}
            <Grid size={{ xs: 12, md: 4 }}>
              <Typography sx={{ fontWeight: 500, mb: 2, color: BRAND.lime }}>Ready to get started?</Typography>
              <Typography sx={{ fontSize: 14, opacity: 0.7, mb: 2.5 }}>
                Create a free account in minutes as a care worker or an employer.
              </Typography>
              <LinkButton href="/signup" variant="contained" color="secondary" size="small" sx={{ px: 2.5, fontWeight: 600 }}>
                Create an account
              </LinkButton>
            </Grid>
          </Grid>
          <Divider sx={{ my: 4, borderColor: "rgba(255,255,255,0.12)" }} />
          <Typography sx={{ fontSize: 13, opacity: 0.6, textAlign: "center" }}>
            © {new Date().getFullYear()} Oakvale Learning Ltd · jobs.oakvaleltd.com
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
