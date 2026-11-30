"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import InputBase from "@mui/material/InputBase";
import NativeSelect from "@mui/material/NativeSelect";
import Divider from "@mui/material/Divider";
import { alpha } from "@mui/material/styles";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import WorkOutlineRoundedIcon from "@mui/icons-material/WorkOutlineRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import HandshakeRoundedIcon from "@mui/icons-material/HandshakeRounded";
import ChildCareRoundedIcon from "@mui/icons-material/ChildCareRounded";
import ElderlyRoundedIcon from "@mui/icons-material/ElderlyRounded";
import MedicalServicesRoundedIcon from "@mui/icons-material/MedicalServicesRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import VolunteerActivismRoundedIcon from "@mui/icons-material/VolunteerActivismRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import PersonAddAlt1RoundedIcon from "@mui/icons-material/PersonAddAlt1Rounded";
import ManageSearchRoundedIcon from "@mui/icons-material/ManageSearchRounded";
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import { NIGERIAN_STATES, GUARANTEE_DAYS } from "@/lib/constants";
import { MotionBox, MotionItem, StaggerContainer, fadeUp, stagger } from "@/components/motion";

export type LandingData = {
  jobs: {
    id: string;
    title: string;
    excerpt: string;
    location: string;
    type: string;
    posted: string;
    category: string;
    categorySlug: string;
  }[];
  categories: { name: string; slug: string; jobs: number }[];
  states: { name: string; jobs: number }[];
  stats: { verifiedWorkers: number; openJobs: number; employers: number };
};

// Forest-green palette for this page's decorative surfaces.
const FOREST = "#1F7A1F";
const FOREST_DEEP = "#0E2B12";
const GOLD = "#C9A227";

const sectionTitleSx = { fontSize: { xs: "1.9rem", md: "2.4rem" }, fontWeight: 700 };

function categoryIcon(key: string): ReactNode {
  const k = key.toLowerCase();
  if (/(child|nann|baby|infant|kid)/.test(k)) return <ChildCareRoundedIcon />;
  if (/(elder|aged|senior|geriat)/.test(k)) return <ElderlyRoundedIcon />;
  if (/(nurs|health|medic|clinic)/.test(k)) return <MedicalServicesRoundedIcon />;
  if (/(home|domestic|house)/.test(k)) return <HomeRoundedIcon />;
  return <VolunteerActivismRoundedIcon />;
}

function categoryImage(key: string, fallbackIndex: number): string {
  const k = key.toLowerCase();
  if (/(child|nann|baby|infant|kid)/.test(k)) return "/hero-image2.png";
  if (/(elder|aged|senior|geriat)/.test(k)) return "/landing-hero.png";
  if (/(nurs|health|medic|clinic)/.test(k)) return "/hero-image.png";
  return ["/hero-image.png", "/hero-image2.png", "/landing-hero.png"][fallbackIndex % 3];
}

function countLabel(n: number): string {
  return n >= 10 ? `${Math.floor(n / 10) * 10}+` : String(n);
}

/** Soft blurred colour orb used as page decoration. */
function Orb({ sx }: { sx: object }) {
  return (
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        borderRadius: "50%",
        filter: "blur(60px)",
        pointerEvents: "none",
        zIndex: 0,
        ...sx,
      }}
    />
  );
}

/** Small floating icon bubble around the hero image. */
function Bubble({ icon, color, sx, delay = 0 }: { icon: ReactNode; color: string; sx: object; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <MotionBox
      aria-hidden
      animate={reduce ? undefined : { y: [0, -10, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay }}
      sx={{
        position: "absolute",
        zIndex: 2,
        width: { xs: 40, md: 52 },
        height: { xs: 40, md: 52 },
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        bgcolor: "#fff",
        color,
        boxShadow: `0 10px 30px ${alpha(FOREST_DEEP, 0.14)}`,
        "& svg": { fontSize: { xs: 20, md: 26 } },
        ...sx,
      }}
    >
      {icon}
    </MotionBox>
  );
}

function Hero({ data }: { data: LandingData }) {
  const popular = data.categories.slice(0, 4);

  return (
    <Box sx={{ position: "relative", overflow: "hidden", pt: { xs: 6, md: 9 } }}>
      <Orb sx={{ width: 420, height: 420, top: -140, left: -160, bgcolor: alpha(FOREST, 0.12) }} />
      <Orb sx={{ width: 320, height: 320, top: 40, right: -120, bgcolor: alpha(GOLD, 0.18) }} />

      <Container maxWidth="md" sx={{ position: "relative", zIndex: 1, textAlign: "center" }}>
        <MotionBox initial="hidden" animate="show" variants={stagger}>
          <MotionItem>
            <Box
              component={Link}
              href="/signup"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                pl: 1.75,
                pr: 1.25,
                py: 0.6,
                mb: 3,
                borderRadius: 999,
                border: "1px solid",
                borderColor: alpha(FOREST, 0.22),
                bgcolor: "#fff",
                fontSize: 13,
                fontWeight: 500,
                transition: "border-color .2s",
                "&:hover": { borderColor: FOREST },
              }}
            >
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                Nigeria&apos;s credentialed care marketplace
              </Box>
              <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                Credentialed care marketplace
              </Box>
              <Box component="span" sx={{ width: "1px", height: 14, bgcolor: "divider" }} />
              <Box component="span" sx={{ color: FOREST, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 0.25 }}>
                Join now <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} />
              </Box>
            </Box>
          </MotionItem>

          <MotionItem>
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: "2.4rem", sm: "3.2rem", md: "4rem" },
                fontWeight: 700,
                lineHeight: 1.12,
                letterSpacing: "-0.03em",
              }}
            >
              Find care work that matches
              <Box component="span" sx={{ display: "block", color: FOREST }}>
                your calling
              </Box>
            </Typography>
          </MotionItem>

          <MotionItem>
            <Typography color="text.secondary" sx={{ mt: 2.5, mx: "auto", maxWidth: 560, fontSize: { xs: "1rem", md: "1.1rem" } }}>
              Certified nannies, caregivers and home care professionals meet families and organisations
              who need them. Every profile is verified and every placement is managed by Oakvale.
            </Typography>
          </MotionItem>

          <MotionItem>
            <Box
              component="form"
              action="/worker/jobs"
              method="get"
              role="search"
              sx={{
                mt: 4,
                mx: "auto",
                maxWidth: 620,
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                alignItems: { xs: "stretch", sm: "center" },
                gap: { xs: 1, sm: 0 },
                p: 1,
                borderRadius: { xs: 4, sm: 999 },
                bgcolor: "#fff",
                border: "1px solid",
                borderColor: alpha(FOREST, 0.12),
                boxShadow: `0 16px 40px ${alpha(FOREST_DEEP, 0.08)}`,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, flex: 1.3 }}>
                <WorkOutlineRoundedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                <InputBase name="q" placeholder="Role, e.g. nanny" fullWidth inputProps={{ "aria-label": "Role" }} />
              </Box>
              <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", sm: "block" }, my: 1 }} />
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, flex: 1 }}>
                <PlaceOutlinedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                <NativeSelect
                  name="state"
                  defaultValue=""
                  disableUnderline
                  fullWidth
                  inputProps={{ "aria-label": "Location" }}
                  sx={{ color: "text.secondary", "& select": { py: 1 } }}
                >
                  <option value="">Any location</option>
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace("FCT - Abuja", "Abuja (FCT)")}
                    </option>
                  ))}
                </NativeSelect>
              </Box>
              <Button
                type="submit"
                variant="contained"
                startIcon={<SearchRoundedIcon />}
                sx={{
                  flexShrink: 0,
                  px: 3,
                  py: 1.25,
                  background: `${FOREST_DEEP} !important`,
                  boxShadow: "none !important",
                }}
              >
                Search
              </Button>
            </Box>
          </MotionItem>

          {popular.length > 0 && (
            <MotionItem>
              <Stack
                direction="row"
                sx={{ mt: 2, justifyContent: "center", flexWrap: "wrap", columnGap: 1.75, rowGap: 0.5, fontSize: 13 }}
              >
                <Typography component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
                  Popular searches:
                </Typography>
                {popular.map((c) => (
                  <Box
                    key={c.slug}
                    component={Link}
                    href={`/worker/jobs?q=${encodeURIComponent(c.name)}`}
                    sx={{ textDecoration: "underline", textUnderlineOffset: 3, "&:hover": { color: FOREST } }}
                  >
                    {c.name}
                  </Box>
                ))}
              </Stack>
            </MotionItem>
          )}
        </MotionBox>
      </Container>

      {/* Hero image with floating badges */}
      <Container maxWidth="md" sx={{ position: "relative", zIndex: 1, mt: { xs: 5, md: 7 } }}>
        <MotionBox
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          sx={{ position: "relative", mx: { xs: 1, md: 6 } }}
        >
          <Box
            sx={{
              position: "relative",
              aspectRatio: { xs: "4 / 3", md: "16 / 9" },
              borderRadius: "32px 32px 0 0",
              overflow: "hidden",
              backgroundImage: "url(/landing-hero.png)",
              backgroundSize: "cover",
              backgroundPosition: "70% center",
              boxShadow: `0 -10px 60px ${alpha(FOREST, 0.15)}`,
            }}
          />

          <Bubble icon={<ChildCareRoundedIcon />} color="#E07A5F" sx={{ top: "8%", left: { xs: -14, md: -76 } }} />
          <Bubble icon={<VerifiedRoundedIcon />} color={FOREST} sx={{ top: "-6%", left: "22%" }} delay={0.8} />
          <Bubble icon={<ElderlyRoundedIcon />} color="#6D5BD0" sx={{ top: "38%", left: { xs: -10, md: -40 } }} delay={1.6} />
          <Bubble icon={<FavoriteRoundedIcon />} color="#D6455D" sx={{ top: "-4%", right: "18%" }} delay={0.4} />
          <Bubble icon={<MedicalServicesRoundedIcon />} color="#2B7BB9" sx={{ top: "26%", right: { xs: -12, md: -64 } }} delay={1.2} />

          <MotionBox
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.9, duration: 0.5 }}
            sx={{
              position: "absolute",
              zIndex: 3,
              right: { xs: 12, md: -36 },
              bottom: { xs: 16, md: 48 },
              px: 2.5,
              py: 1.75,
              borderRadius: 4,
              bgcolor: "#fff",
              textAlign: "center",
              boxShadow: `0 18px 40px ${alpha(FOREST_DEEP, 0.16)}`,
            }}
          >
            <Typography sx={{ fontSize: { xs: 22, md: 30 }, fontWeight: 700, color: FOREST, lineHeight: 1 }}>
              100%
            </Typography>
            <Typography sx={{ fontSize: 12, fontWeight: 500, mt: 0.5 }}>Oakvale certified</Typography>
          </MotionBox>

          <MotionBox
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.1, duration: 0.5 }}
            sx={{
              position: "absolute",
              zIndex: 3,
              left: { xs: 12, md: -28 },
              bottom: { xs: 16, md: 64 },
              display: { xs: "none", sm: "flex" },
              alignItems: "center",
              gap: 1.25,
              px: 2,
              py: 1.25,
              borderRadius: 3,
              bgcolor: "#fff",
              boxShadow: `0 18px 40px ${alpha(FOREST_DEEP, 0.16)}`,
            }}
          >
            <Box sx={{ width: 34, height: 34, borderRadius: "50%", bgcolor: alpha(FOREST, 0.12), color: FOREST, display: "grid", placeItems: "center" }}>
              <ShieldRoundedIcon sx={{ fontSize: 20 }} />
            </Box>
            <Box sx={{ textAlign: "left" }}>
              <Typography sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>ID & conduct</Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>screened</Typography>
            </Box>
          </MotionBox>
        </MotionBox>
      </Container>
    </Box>
  );
}

function Marquee({ data }: { data: LandingData }) {
  const reduce = useReducedMotion();
  const fallback = ["Nannies", "Elderly carers", "Home care aides", "Care assistants", "Live in carers"];
  const names = data.categories.length >= 3 ? data.categories.map((c) => c.name) : fallback;
  const items = [
    ...names.map((n) => ({ label: n, icon: categoryIcon(n) })),
    { label: "Verified identity", icon: <VerifiedRoundedIcon /> },
    { label: "Conduct screened", icon: <ShieldRoundedIcon /> },
    { label: "Managed placements", icon: <HandshakeRoundedIcon /> },
  ];
  const loop = [...items, ...items];

  return (
    <Box
      sx={{
        position: "relative",
        zIndex: 2,
        overflow: "hidden",
        py: 2.25,
        color: "#fff",
        background: `linear-gradient(90deg, ${FOREST} 0%, #2B8C2B 50%, ${FOREST} 100%)`,
      }}
    >
      <MotionBox
        animate={reduce ? undefined : { x: ["0%", "-50%"] }}
        transition={{ duration: 32, repeat: Infinity, ease: "linear" }}
        sx={{ display: "flex", width: "max-content", gap: 6 }}
      >
        {loop.map((item, i) => (
          <Stack
            key={i}
            direction="row"
            spacing={1}
            aria-hidden={i >= items.length}
            sx={{ alignItems: "center", whiteSpace: "nowrap", fontWeight: 600, "& svg": { fontSize: 22 } }}
          >
            {item.icon}
            <span>{item.label}</span>
          </Stack>
        ))}
      </MotionBox>
    </Box>
  );
}

function LatestRoles({ data }: { data: LandingData }) {
  return (
    <Container maxWidth="lg" sx={{ position: "relative", py: { xs: 8, md: 12 } }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", sm: "center" }, mb: 5 }}
      >
        <Typography component="h2" sx={sectionTitleSx}>
          Find your next care role
        </Typography>
        <Button component={Link} href="/worker/jobs" variant="contained" size="small" sx={{ px: 2.5 }}>
          View all jobs
        </Button>
      </Stack>

      {data.jobs.length === 0 ? (
        <Box
          sx={{
            p: { xs: 4, md: 6 },
            borderRadius: 4,
            textAlign: "center",
            bgcolor: alpha(FOREST, 0.04),
            border: "1px solid",
            borderColor: alpha(FOREST, 0.1),
          }}
        >
          <Typography variant="h6" gutterBottom>
            New roles are on their way
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3, maxWidth: 460, mx: "auto" }}>
            Create your verified profile now so you&apos;re first in line when employers post.
          </Typography>
          <Button component={Link} href="/signup?role=worker" variant="contained">
            Create my profile
          </Button>
        </Box>
      ) : (
        <StaggerContainer>
          <Grid container spacing={3}>
            {data.jobs.map((job) => (
              <Grid key={job.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <MotionItem sx={{ height: "100%" }}>
                  <Box
                    sx={{
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      p: 3,
                      borderRadius: 4,
                      bgcolor: alpha(FOREST, 0.035),
                      border: "1px solid",
                      borderColor: alpha(FOREST, 0.08),
                      transition: "transform .25s, box-shadow .25s, background-color .25s",
                      "&:hover": {
                        transform: "translateY(-4px)",
                        bgcolor: "#fff",
                        boxShadow: `0 20px 40px ${alpha(FOREST_DEEP, 0.1)}`,
                      },
                    }}
                  >
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2.5 }}>
                      <Box
                        sx={{
                          width: 44,
                          height: 44,
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          color: "#fff",
                          bgcolor: FOREST,
                          "& svg": { fontSize: 22 },
                        }}
                      >
                        {categoryIcon(job.categorySlug + " " + job.category)}
                      </Box>
                      <Box>
                        <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>{job.category}</Typography>
                        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{job.posted}</Typography>
                      </Box>
                    </Stack>
                    <Typography sx={{ fontWeight: 600, fontSize: "1.05rem", mb: 1 }}>{job.title}</Typography>
                    <Typography
                      sx={{
                        fontSize: 13,
                        color: "text.secondary",
                        mb: 2,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {job.excerpt}
                    </Typography>
                    <Stack direction="row" spacing={2} sx={{ color: "text.secondary", fontSize: 12, mb: 3, flexWrap: "wrap", rowGap: 0.5 }}>
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <PlaceOutlinedIcon sx={{ fontSize: 16 }} />
                        <span>{job.location}</span>
                      </Stack>
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <ScheduleRoundedIcon sx={{ fontSize: 16 }} />
                        <span>{job.type}</span>
                      </Stack>
                    </Stack>
                    <Box sx={{ mt: "auto" }}>
                      <Button
                        component={Link}
                        href={`/worker/jobs/${job.id}`}
                        size="small"
                        variant="contained"
                        sx={{ px: 2.5, background: `${FOREST_DEEP} !important`, boxShadow: "none !important" }}
                      >
                        View job details
                      </Button>
                    </Box>
                  </Box>
                </MotionItem>
              </Grid>
            ))}
          </Grid>
        </StaggerContainer>
      )}
    </Container>
  );
}

const steps = [
  {
    n: "01",
    icon: <PersonAddAlt1RoundedIcon />,
    title: "Register & get verified",
    body: "Workers upload their Oakvale certificate; employers verify their identity or company.",
  },
  {
    n: "02",
    icon: <ManageSearchRoundedIcon />,
    title: "Match & shortlist",
    body: "Post a role or search the verified talent pool, then shortlist and request interviews.",
  },
  {
    n: "03",
    icon: <HandshakeRoundedIcon />,
    title: "Offer & hire",
    body: "Make an offer through Oakvale and we handle onboarding into a supported placement.",
  },
];

function HowItWorks() {
  return (
    <Box sx={{ position: "relative", overflow: "hidden", py: { xs: 6, md: 10 } }}>
      <Orb sx={{ width: 300, height: 300, top: 40, left: -140, bgcolor: alpha(FOREST, 0.1) }} />
      <Orb sx={{ width: 260, height: 260, bottom: 0, right: -100, bgcolor: alpha(GOLD, 0.14) }} />
      <Container maxWidth="lg" sx={{ position: "relative", zIndex: 1 }}>
        <Box sx={{ textAlign: "center", mb: { xs: 6, md: 8 } }}>
          <Typography component="h2" sx={sectionTitleSx}>
            How it works
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: 440, mx: "auto" }}>
            From registration to an active, supported placement in three simple steps.
          </Typography>
        </Box>
        <StaggerContainer>
          <Grid container spacing={{ xs: 5, md: 4 }}>
            {steps.map((s, i) => (
              <Grid key={s.n} size={{ xs: 12, md: 4 }}>
                <MotionItem sx={{ textAlign: "center", mt: { md: i === 1 ? 5 : 0 } }}>
                  <Box
                    sx={{
                      width: 56,
                      height: 56,
                      mx: "auto",
                      mb: 2.5,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      color: FOREST,
                      bgcolor: "#fff",
                      boxShadow: `0 10px 30px ${alpha(FOREST, 0.18)}`,
                    }}
                  >
                    {s.icon}
                  </Box>
                  <Box sx={{ position: "relative", display: "inline-block" }}>
                    <Typography
                      aria-hidden
                      sx={{
                        position: "absolute",
                        left: -34,
                        top: -18,
                        fontSize: 56,
                        fontWeight: 800,
                        lineHeight: 1,
                        color: alpha(FOREST, 0.08),
                      }}
                    >
                      {s.n}
                    </Typography>
                    <Typography sx={{ position: "relative", fontWeight: 600, fontSize: "1.15rem" }}>{s.title}</Typography>
                  </Box>
                  <Typography color="text.secondary" sx={{ mt: 1, fontSize: 14, maxWidth: 280, mx: "auto" }}>
                    {s.body}
                  </Typography>
                </MotionItem>
              </Grid>
            ))}
          </Grid>
        </StaggerContainer>
      </Container>
    </Box>
  );
}

function Marketplace({ data }: { data: LandingData }) {
  const tiles = data.categories.slice(0, 4);
  // Live counts only once they're meaningful; until then, show standing guarantees.
  const live = [
    { n: data.stats.verifiedWorkers, label: "Certified carers" },
    { n: data.stats.openJobs, label: "Open roles" },
    { n: data.stats.employers, label: "Verified employers" },
  ]
    .filter((s) => s.n >= 10)
    .map((s) => ({ value: countLabel(s.n), label: s.label }));
  const standing = [
    { value: "100%", label: "Oakvale certified" },
    { value: `${GUARANTEE_DAYS} days`, label: "Replacement guarantee" },
    { value: "3 steps", label: "Screening" },
  ];
  const stats = [...live, ...standing].slice(0, 3);
  const tall = tiles.length > 0 && tiles.length <= 2;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
      <MotionBox
        variants={fadeUp}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
        sx={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 5,
          color: "#fff",
          background: `radial-gradient(600px 300px at 0% 100%, ${alpha(FOREST, 0.45)}, transparent 70%), ${FOREST_DEEP}`,
        }}
      >
        <Grid container>
          <Grid size={{ xs: 12, md: 6 }} sx={{ p: { xs: 4, md: 7 }, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <Box>
              <Typography component="h2" sx={{ ...sectionTitleSx, color: "#fff" }}>
                Explore the marketplace
              </Typography>
              <Typography sx={{ mt: 2, opacity: 0.75, maxWidth: 420, fontSize: 15 }}>
                Search a gated pool of screened, credentialed care professionals, or tell us what you
                need and we&apos;ll help you find the right match.
              </Typography>
              <Button
                component={Link}
                href="/signup?role=employer"
                variant="contained"
                size="small"
                sx={{ mt: 3.5, px: 2.5 }}
              >
                Hire trusted staff
              </Button>
            </Box>
            <Stack direction="row" spacing={{ xs: 3, md: 5 }} sx={{ mt: 6 }}>
              {stats.map((s) => (
                <Box key={s.label}>
                  <Typography sx={{ fontSize: { xs: 26, md: 34 }, fontWeight: 700, lineHeight: 1 }}>
                    {s.value}
                  </Typography>
                  <Typography sx={{ fontSize: 12, opacity: 0.7, mt: 0.75 }}>{s.label}</Typography>
                </Box>
              ))}
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }} sx={{ p: { xs: 2, md: 3 }, pt: { xs: 0, md: 3 } }}>
            <Grid container spacing={2} sx={{ height: "100%" }}>
              {(tiles.length ? tiles : [null, null, null, null]).map((c, i) => {
                const name = c?.name ?? ["Childcare", "Elderly care", "Home care", "Care support"][i];
                return (
                  <Grid key={name} size={6} sx={{ mt: { md: i % 2 === 1 && !tall ? 4 : 0 } }}>
                    <Box
                      component={Link}
                      href={`/worker/jobs?q=${encodeURIComponent(name)}`}
                      sx={{
                        position: "relative",
                        display: "flex",
                        alignItems: "flex-end",
                        height: { xs: 180, md: tall ? 380 : 180 },
                        p: 2,
                        borderRadius: 3,
                        overflow: "hidden",
                        backgroundImage: `linear-gradient(180deg, transparent 30%, ${alpha(FOREST_DEEP, 0.9)}), url(${categoryImage(c?.slug ?? name, i)})`,
                        backgroundSize: "cover",
                        backgroundPosition: i % 2 ? "30% center" : "75% center",
                        transition: "transform .3s",
                        "&:hover": { transform: "scale(1.03)" },
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontWeight: 600, fontSize: { xs: 13, md: 15 }, lineHeight: 1.3 }}>{name}</Typography>
                        <Typography sx={{ fontSize: 12, opacity: 0.75, mt: 0.25 }}>
                          {c && c.jobs > 0 ? (c.jobs === 1 ? "1 role open" : `${c.jobs} roles open`) : "Explore roles →"}
                        </Typography>
                      </Box>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          </Grid>
        </Grid>
      </MotionBox>
    </Container>
  );
}

const stateTints = [
  ["#1F7A1F", "#3FA34D"],
  ["#145214", "#2B8C2B"],
  ["#2E6B4F", "#5BAE7C"],
  ["#3C5A14", "#7FA632"],
];

function JobsByLocation({ data }: { data: LandingData }) {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
      <Typography component="h2" sx={{ ...sectionTitleSx, mb: 4 }}>
        Jobs by location
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridAutoFlow: "column",
          gridAutoColumns: { xs: "70%", sm: "40%", md: "calc((100% - 72px) / 4)" },
          gap: 3,
          overflowX: "auto",
          scrollSnapType: "x mandatory",
          pb: 2,
          "&::-webkit-scrollbar": { height: 6 },
        }}
      >
        {data.states.map((s, i) => {
          const [a, b] = stateTints[i % stateTints.length];
          return (
            <Box
              key={s.name}
              component={Link}
              href={`/worker/jobs?state=${encodeURIComponent(s.name)}`}
              sx={{ scrollSnapAlign: "start", "&:hover .tile": { transform: "translateY(-4px)" } }}
            >
              <Box
                className="tile"
                sx={{
                  position: "relative",
                  height: 170,
                  borderRadius: 3,
                  overflow: "hidden",
                  background: `linear-gradient(135deg, ${a}, ${b})`,
                  transition: "transform .25s",
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    position: "absolute",
                    inset: 0,
                    opacity: 0.18,
                    backgroundImage:
                      "radial-gradient(circle at 20% 30%, #fff 1.5px, transparent 1.5px), radial-gradient(circle at 70% 60%, #fff 1.5px, transparent 1.5px)",
                    backgroundSize: "22px 22px, 30px 30px",
                  }}
                />
                <PlaceOutlinedIcon sx={{ position: "absolute", right: 16, bottom: 12, fontSize: 64, color: "rgba(255,255,255,0.25)" }} />
                <Typography sx={{ position: "absolute", left: 18, top: 16, color: "#fff", fontWeight: 700, fontSize: 22 }}>
                  {s.name.replace("FCT - ", "")}
                </Typography>
              </Box>
              <Typography sx={{ mt: 1.5, fontWeight: 600 }}>{s.name.replace("FCT - Abuja", "Abuja (FCT)")}, Nigeria</Typography>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                {s.jobs === 0 ? "New roles soon" : s.jobs === 1 ? "1 open role" : `${s.jobs} open roles`}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Container>
  );
}

const pillars = [
  {
    icon: <WorkspacePremiumRoundedIcon />,
    title: "Credentialed, not just listed",
    body: "Every worker holds an Oakvale certificate, reviewed against our register before they appear as verified.",
  },
  {
    icon: <ShieldRoundedIcon />,
    title: "Screened for your peace of mind",
    body: "Identity, address and conduct documents are collected and checked, so you hire with confidence.",
  },
  {
    icon: <SupportAgentRoundedIcon />,
    title: "Managed end to end",
    body: "Interviews, offers and onboarding run through Oakvale, and contact details stay protected until you hire.",
  },
];

function WhyOakvale() {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
      <Grid container spacing={{ xs: 4, md: 8 }} sx={{ alignItems: "center" }}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Typography component="h2" sx={sectionTitleSx}>
            Why families and organisations trust Oakvale
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 2, mb: 3 }}>
            This isn&apos;t a general job board. It&apos;s a gated marketplace of care professionals
            we&apos;ve trained, certified and screened.
          </Typography>
          <Button component={Link} href="/docs" variant="contained" size="small" sx={{ px: 2.5 }}>
            Learn more
          </Button>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <StaggerContainer>
            <Stack spacing={2.5}>
              {pillars.map((p) => (
                <MotionItem key={p.title}>
                  <Stack
                    direction="row"
                    spacing={2.5}
                    sx={{
                      p: 3,
                      borderRadius: 4,
                      bgcolor: "#fff",
                      border: "1px solid",
                      borderColor: alpha(FOREST, 0.1),
                      boxShadow: `0 10px 30px ${alpha(FOREST_DEEP, 0.05)}`,
                    }}
                  >
                    <Box
                      sx={{
                        flexShrink: 0,
                        width: 48,
                        height: 48,
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        color: FOREST,
                        bgcolor: alpha(FOREST, 0.1),
                      }}
                    >
                      {p.icon}
                    </Box>
                    <Box>
                      <Typography sx={{ fontWeight: 600, mb: 0.5 }}>{p.title}</Typography>
                      <Typography sx={{ fontSize: 14, color: "text.secondary" }}>{p.body}</Typography>
                    </Box>
                  </Stack>
                </MotionItem>
              ))}
            </Stack>
          </StaggerContainer>
        </Grid>
      </Grid>
    </Container>
  );
}

/** Two CTA cards that overlap the top of the dark footer. */
function ClosingCtas() {
  return (
    <Container maxWidth="lg" sx={{ position: "relative", zIndex: 2, mt: { xs: 4, md: 6 }, mb: { xs: -16, md: -20 } }}>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Box
            sx={{
              position: "relative",
              overflow: "hidden",
              height: "100%",
              p: { xs: 3.5, md: 4.5 },
              borderRadius: 4,
              color: "#fff",
              background: `linear-gradient(135deg, #2B8C2B, ${FOREST} 55%, #145214)`,
              boxShadow: `0 24px 50px ${alpha(FOREST, 0.3)}`,
            }}
          >
            <Box aria-hidden sx={{ position: "absolute", width: 180, height: 180, right: -40, bottom: -70, borderRadius: "50%", bgcolor: "rgba(255,255,255,0.1)" }} />
            <Typography sx={{ fontSize: "1.4rem", fontWeight: 600 }}>Begin your care career with us</Typography>
            <Typography sx={{ mt: 1, mb: 3, opacity: 0.85, fontSize: 14, maxWidth: 360 }}>
              Build a verified profile, showcase your certification and get matched to the families who need you.
            </Typography>
            <Button
              component={Link}
              href="/signup?role=worker"
              size="small"
              sx={{ px: 2.5, bgcolor: "#fff", color: FOREST, "&:hover": { bgcolor: "#F0F7EF" } }}
            >
              Find care work
            </Button>
          </Box>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Box
            sx={{
              height: "100%",
              p: { xs: 3.5, md: 4.5 },
              borderRadius: 4,
              bgcolor: "#fff",
              border: "1px solid",
              borderColor: alpha(FOREST, 0.1),
              boxShadow: `0 24px 50px ${alpha(FOREST_DEEP, 0.12)}`,
            }}
          >
            <Typography sx={{ fontSize: "1.4rem", fontWeight: 600 }}>Hiring? We&apos;ll manage it with you</Typography>
            <Typography color="text.secondary" sx={{ mt: 1, mb: 3, fontSize: 14, maxWidth: 380 }}>
              Post a role or search verified talent. Our team supports you from shortlist to placement and beyond.
            </Typography>
            <Button
              component={Link}
              href="/signup?role=employer"
              size="small"
              variant="contained"
              endIcon={<ArrowForwardRoundedIcon />}
              sx={{ px: 2.5, background: `${FOREST_DEEP} !important`, boxShadow: "none !important" }}
            >
              Post a job
            </Button>
          </Box>
        </Grid>
      </Grid>
    </Container>
  );
}

export default function LandingView({ data }: { data: LandingData }) {
  return (
    <Box sx={{ bgcolor: "#fff" }}>
      <Hero data={data} />
      <Marquee data={data} />
      <LatestRoles data={data} />
      <HowItWorks />
      <Marketplace data={data} />
      <JobsByLocation data={data} />
      <WhyOakvale />
      <ClosingCtas />
    </Box>
  );
}
