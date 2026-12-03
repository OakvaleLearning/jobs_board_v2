"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import Link from "next/link";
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
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import HandshakeRoundedIcon from "@mui/icons-material/HandshakeRounded";
import ChildCareRoundedIcon from "@mui/icons-material/ChildCareRounded";
import ElderlyRoundedIcon from "@mui/icons-material/ElderlyRounded";
import MedicalServicesRoundedIcon from "@mui/icons-material/MedicalServicesRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import VolunteerActivismRoundedIcon from "@mui/icons-material/VolunteerActivismRounded";
import PersonAddAlt1RoundedIcon from "@mui/icons-material/PersonAddAlt1Rounded";
import ManageSearchRoundedIcon from "@mui/icons-material/ManageSearchRounded";
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import { SERVICE_STATES, GUARANTEE_DAYS, stateLabel } from "@/lib/constants";
import { MotionBox, MotionItem, StaggerContainer, fadeUp, stagger } from "@/components/motion";
import { BRAND, SERIF } from "@/lib/brand";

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

const FOREST = BRAND.forest;
const FOREST_DEEP = BRAND.ink;
const LIME = BRAND.lime;
const MIST = BRAND.mist;

/** Serif section heading; wrap the emphasised words in <b>. */
const sectionTitleSx = {
  fontFamily: SERIF,
  fontSize: { xs: "2rem", md: "2.6rem" },
  fontWeight: 400,
  lineHeight: 1.15,
  "& b": { fontWeight: 700 },
};

/** Small pill tag, as used on job cards. */
const tagSx = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  px: 1.25,
  py: 0.4,
  borderRadius: 999,
  fontSize: 12,
  bgcolor: alpha(LIME, 0.35),
  color: FOREST_DEEP,
};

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

/** Hero slides: the background photo and the headline change together. */
const heroSlides: {
  image: string;
  position: string;
  lead: string;
  emphasis: string;
  body: string;
}[] = [
  {
    image: "/landing-hero.png",
    position: "70% center",
    lead: "Find care work that matches",
    emphasis: "your calling",
    body: "Certified nannies, caregivers and home care professionals meet families and organisations who need them. Every profile is verified and every placement is managed by Oakvale.",
  },
  {
    image: "/hero-image2.png",
    position: "75% center",
    lead: "Trusted nannies for the",
    emphasis: "ones you love",
    body: "Hire Oakvale-certified nannies and childcare professionals, screened for identity and conduct before you ever meet them.",
  },
  {
    image: "/hero-image.png",
    position: "85% center",
    lead: "Certified caregivers,",
    emphasis: "ready to work",
    body: "Elderly care, home care and nursing support across Abuja, Lagos, Ogun, Oyo, Niger, Kogi and Nasarawa.",
  },
];

const SLIDE_MS = 7000;

/** Loops through the hero slides. Pauses on hover/focus, and never auto-plays for reduced-motion users. */
function useHeroSlides() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const playing = !reduce && !paused && !hovered;

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => setIndex((i) => (i + 1) % heroSlides.length), SLIDE_MS);
    return () => clearTimeout(id);
  }, [playing, index]);

  return { index, setIndex, paused, setPaused, setHovered, reduce: !!reduce };
}

function HeroBackground({ index, reduce }: { index: number; reduce: boolean }) {
  const slide = heroSlides[index];
  return (
    <Box aria-hidden sx={{ position: "absolute", inset: 0, overflow: "hidden", bgcolor: FOREST_DEEP }}>
      <AnimatePresence initial={false}>
        <MotionBox
          key={slide.image}
          initial={reduce ? { opacity: 0 } : { x: "100%" }}
          animate={reduce ? { opacity: 1 } : { x: 0 }}
          exit={reduce ? { opacity: 0 } : { x: "-100%" }}
          transition={{ duration: reduce ? 0.6 : 1.1, ease: [0.65, 0, 0.35, 1] }}
          sx={{ position: "absolute", inset: 0, overflow: "hidden" }}
        >
          {/* Slow zoom while the slide is on screen */}
          <MotionBox
            initial={{ scale: reduce ? 1 : 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: SLIDE_MS / 1000 + 1, ease: "linear" }}
            sx={{
              position: "absolute",
              inset: 0,
              backgroundImage: `url(${slide.image})`,
              backgroundSize: "cover",
              backgroundPosition: slide.position,
            }}
          />
        </MotionBox>
      </AnimatePresence>
      {/* Keeps the text readable over every photo */}
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          zIndex: 1,
          background: {
            xs: alpha(FOREST_DEEP, 0.78),
            md: `linear-gradient(90deg, ${alpha(FOREST_DEEP, 0.94)} 0%, ${alpha(FOREST_DEEP, 0.75)} 45%, ${alpha(FOREST_DEEP, 0.15)} 100%)`,
          },
        }}
      />
    </Box>
  );
}

/**
 * All headlines sit in the same grid cell so the hero keeps the height of the
 * longest one and nothing below it jumps when the text changes.
 */
function HeroHeadlines({ index, announce }: { index: number; announce: boolean }) {
  return (
    <Box sx={{ display: "grid" }} aria-live={announce ? "polite" : "off"}>
      {heroSlides.map((sl, i) => {
        const active = i === index;
        return (
          <MotionBox
            key={sl.image}
            aria-hidden={!active}
            initial={false}
            animate={active ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.6, delay: active ? 0.35 : 0, ease: [0.22, 1, 0.36, 1] }}
            sx={{ gridArea: "1 / 1", visibility: active ? "visible" : "hidden", transitionProperty: "visibility", transitionDelay: active ? "0s" : "0.6s" }}
          >
            <Typography
              component={active ? "h1" : "p"}
              sx={{
                fontFamily: SERIF,
                fontSize: { xs: "2.6rem", sm: "3.4rem", md: "4.2rem" },
                fontWeight: 500,
                lineHeight: 1.08,
              }}
            >
              {sl.lead}{" "}
              <Box component="span" sx={{ color: LIME, fontWeight: 700 }}>
                {sl.emphasis}
              </Box>
            </Typography>
            <Typography sx={{ mt: 2.5, maxWidth: 520, fontSize: { xs: "1rem", md: "1.1rem" }, opacity: 0.85 }}>
              {sl.body}
            </Typography>
          </MotionBox>
        );
      })}
    </Box>
  );
}

function HeroControls({
  index,
  setIndex,
  paused,
  setPaused,
  reduce,
}: ReturnType<typeof useHeroSlides>) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: { xs: 5, md: 6 } }}>
      {heroSlides.map((sl, i) => (
        <Box
          key={sl.image}
          component="button"
          type="button"
          aria-label={`Show slide ${i + 1}: ${sl.lead} ${sl.emphasis}`}
          aria-current={i === index}
          onClick={() => setIndex(i)}
          sx={{
            p: 0,
            border: 0,
            cursor: "pointer",
            height: 6,
            width: i === index ? 36 : 14,
            borderRadius: 999,
            bgcolor: i === index ? LIME : alpha("#fff", 0.4),
            transition: "width .4s, background-color .4s",
            "&:hover": { bgcolor: i === index ? LIME : alpha("#fff", 0.7) },
            "&:focus-visible": { outline: `2px solid ${LIME}`, outlineOffset: 3 },
          }}
        />
      ))}
      {!reduce && (
        <Box
          component="button"
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          sx={{
            ml: 1,
            width: 28,
            height: 28,
            display: "grid",
            placeItems: "center",
            border: "1px solid",
            borderColor: alpha("#fff", 0.35),
            borderRadius: "50%",
            bgcolor: "transparent",
            color: "#fff",
            cursor: "pointer",
            "& svg": { fontSize: 16 },
            "&:hover": { borderColor: LIME, color: LIME },
            "&:focus-visible": { outline: `2px solid ${LIME}`, outlineOffset: 2 },
          }}
        >
          {paused ? <PlayArrowRoundedIcon /> : <PauseRoundedIcon />}
        </Box>
      )}
    </Stack>
  );
}

function Hero({ data }: { data: LandingData }) {
  const popular = data.categories.slice(0, 5);
  const slides = useHeroSlides();

  return (
    <Box
      component="section"
      aria-roledescription="carousel"
      aria-label="Welcome to Oakvale Jobs"
      onMouseEnter={() => slides.setHovered(true)}
      onMouseLeave={() => slides.setHovered(false)}
      onFocusCapture={() => slides.setHovered(true)}
      onBlurCapture={() => slides.setHovered(false)}
      sx={{ position: "relative", overflow: "hidden", color: "#fff" }}
    >
      <HeroBackground index={slides.index} reduce={slides.reduce} />
      <Container maxWidth="lg" sx={{ position: "relative", zIndex: 1, pt: { xs: 9, md: 14 }, pb: { xs: 6, md: 8 } }}>
        <MotionBox initial="hidden" animate="show" variants={stagger} sx={{ maxWidth: 640 }}>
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
                borderColor: alpha("#fff", 0.3),
                fontSize: 13,
                transition: "border-color .2s",
                "&:hover": { borderColor: LIME },
              }}
            >
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                Nigeria&apos;s credentialed care marketplace
              </Box>
              <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                Credentialed care marketplace
              </Box>
              <Box component="span" sx={{ width: "1px", height: 14, bgcolor: alpha("#fff", 0.3) }} />
              <Box component="span" sx={{ color: LIME, fontWeight: 500, display: "inline-flex", alignItems: "center", gap: 0.25 }}>
                Join now <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} />
              </Box>
            </Box>
          </MotionItem>

          <MotionItem>
            <HeroHeadlines index={slides.index} announce={slides.paused || slides.reduce} />
          </MotionItem>

          <MotionItem>
            <Box
              component="form"
              action="/jobs"
              method="get"
              role="search"
              sx={{
                mt: 4,
                maxWidth: 600,
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                alignItems: { xs: "stretch", sm: "center" },
                gap: { xs: 1, sm: 0 },
                p: 0.75,
                borderRadius: { xs: 4, sm: 999 },
                bgcolor: "#fff",
                color: "text.primary",
                boxShadow: `0 16px 40px ${alpha("#000", 0.2)}`,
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
                  {SERVICE_STATES.map((st) => (
                    <option key={st} value={st}>
                      {stateLabel(st)}
                    </option>
                  ))}
                </NativeSelect>
              </Box>
              <Button
                type="submit"
                variant="contained"
                color="secondary"
                startIcon={<SearchRoundedIcon />}
                sx={{ flexShrink: 0, px: 3, py: 1.25, fontWeight: 600 }}
              >
                Search
              </Button>
            </Box>
          </MotionItem>

          {popular.length > 0 && (
            <MotionItem>
              <Typography sx={{ mt: 3, mb: 1.25, fontSize: 13, opacity: 0.8 }}>Popular searches</Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
                {popular.map((c) => (
                  <Box
                    key={c.slug}
                    component={Link}
                    href={`/jobs?q=${encodeURIComponent(c.name)}`}
                    sx={{
                      px: 1.75,
                      py: 0.5,
                      fontSize: 13,
                      borderRadius: 999,
                      border: "1px solid",
                      borderColor: alpha("#fff", 0.4),
                      transition: "all .2s",
                      "&:hover": { bgcolor: LIME, borderColor: LIME, color: FOREST_DEEP },
                    }}
                  >
                    {c.name}
                  </Box>
                ))}
              </Stack>
            </MotionItem>
          )}

          <MotionItem>
            <Stack direction="row" spacing={3} sx={{ mt: 5, flexWrap: "wrap", rowGap: 1.5 }}>
              {[
                { icon: <VerifiedRoundedIcon />, text: "100% Oakvale certified" },
                { icon: <ShieldRoundedIcon />, text: "ID & conduct screened" },
              ].map((b) => (
                <Stack key={b.text} direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 14 }}>
                  <Box sx={{ color: LIME, display: "grid", "& svg": { fontSize: 20 } }}>{b.icon}</Box>
                  <span>{b.text}</span>
                </Stack>
              ))}
            </Stack>
          </MotionItem>

          <MotionItem>
            <HeroControls {...slides} />
          </MotionItem>
        </MotionBox>
      </Container>
    </Box>
  );
}

function LatestRoles({ data }: { data: LandingData }) {
  return (
    <Container maxWidth="lg" sx={{ position: "relative", py: { xs: 8, md: 12 } }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", sm: "flex-end" }, mb: 5 }}
      >
        <Typography component="h2" sx={sectionTitleSx}>
          Find your next <b>care role</b>
        </Typography>
        <Box
          component={Link}
          href="/jobs"
          sx={{ fontSize: 14, fontWeight: 500, textDecoration: "underline", textUnderlineOffset: 4, "&:hover": { color: FOREST } }}
        >
          Explore all jobs
        </Box>
      </Stack>

      {data.jobs.length === 0 ? (
        <Box
          sx={{
            p: { xs: 4, md: 6 },
            borderRadius: 4,
            textAlign: "center",
            bgcolor: "#fff",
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
                      borderRadius: 5,
                      bgcolor: "#fff",
                      border: "1px solid",
                      borderColor: alpha(FOREST, 0.08),
                      boxShadow: `0 0 0 8px ${alpha(LIME, 0.25)}`,
                      transition: "transform .25s, box-shadow .25s",
                      "&:hover": {
                        transform: "translateY(-4px)",
                        boxShadow: `0 0 0 8px ${alpha(LIME, 0.45)}, 0 20px 40px ${alpha(FOREST_DEEP, 0.1)}`,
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
                          color: LIME,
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
                    <Typography sx={{ fontFamily: SERIF, fontWeight: 600, fontSize: "1.3rem", lineHeight: 1.25, mb: 1 }}>{job.title}</Typography>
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
                    <Stack direction="row" sx={{ mb: 3, flexWrap: "wrap", gap: 0.75 }}>
                      <Box component="span" sx={tagSx}>
                        <PlaceOutlinedIcon sx={{ fontSize: 14 }} />
                        {job.location}
                      </Box>
                      <Box component="span" sx={tagSx}>
                        <ScheduleRoundedIcon sx={{ fontSize: 14 }} />
                        {job.type}
                      </Box>
                    </Stack>
                    <Box sx={{ mt: "auto" }}>
                      <Button
                        component={Link}
                        href={`/jobs/${job.id}`}
                        size="small"
                        variant="outlined"
                        color="inherit"
                        endIcon={<ArrowForwardRoundedIcon />}
                        sx={{ px: 2, borderColor: alpha(FOREST, 0.3), "&:hover": { bgcolor: LIME, borderColor: LIME } }}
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
    <Box sx={{ bgcolor: FOREST, color: "#fff", py: { xs: 8, md: 11 } }}>
      <Container maxWidth="lg">
        <Box sx={{ textAlign: "center", mb: { xs: 5, md: 7 } }}>
          <Typography component="h2" sx={{ ...sectionTitleSx, color: "#fff" }}>
            How it <b>works</b>
          </Typography>
          <Typography sx={{ mt: 1.5, maxWidth: 440, mx: "auto", opacity: 0.75 }}>
            From registration to an active, supported placement in three simple steps.
          </Typography>
        </Box>
        <StaggerContainer>
          <Grid container spacing={3}>
            {steps.map((s) => (
              <Grid key={s.n} size={{ xs: 12, md: 4 }}>
                <MotionItem sx={{ height: "100%" }}>
                  <Box
                    sx={{
                      height: "100%",
                      p: { xs: 3.5, md: 4 },
                      borderRadius: 5,
                      bgcolor: MIST,
                      color: FOREST_DEEP,
                      textAlign: "center",
                      transition: "transform .25s",
                      "&:hover": { transform: "translateY(-4px)" },
                    }}
                  >
                    <Box
                      sx={{
                        width: 64,
                        height: 64,
                        mx: "auto",
                        mb: 2.5,
                        borderRadius: 3,
                        display: "grid",
                        placeItems: "center",
                        color: LIME,
                        bgcolor: FOREST,
                        "& svg": { fontSize: 30 },
                      }}
                    >
                      {s.icon}
                    </Box>
                    <Typography sx={{ fontSize: 12, letterSpacing: "0.12em", color: "text.secondary", mb: 0.5 }}>
                      STEP {s.n}
                    </Typography>
                    <Typography sx={{ fontFamily: SERIF, fontWeight: 600, fontSize: "1.45rem" }}>{s.title}</Typography>
                    <Typography sx={{ mt: 1, fontSize: 14, color: "text.secondary", maxWidth: 280, mx: "auto" }}>
                      {s.body}
                    </Typography>
                  </Box>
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
          background: FOREST_DEEP,
        }}
      >
        <Grid container>
          <Grid size={{ xs: 12, md: 6 }} sx={{ p: { xs: 4, md: 7 }, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <Box>
              <Typography component="h2" sx={{ ...sectionTitleSx, color: "#fff" }}>
                Explore the <b>marketplace</b>
              </Typography>
              <Typography sx={{ mt: 2, opacity: 0.75, maxWidth: 420, fontSize: 15 }}>
                Search a gated pool of screened, credentialed care professionals, or tell us what you
                need and we&apos;ll help you find the right match.
              </Typography>
              <Button
                component={Link}
                href="/signup?role=employer"
                variant="contained"
                color="secondary"
                size="small"
                sx={{ mt: 3.5, px: 2.5, fontWeight: 600 }}
              >
                Hire trusted staff
              </Button>
            </Box>
            <Stack direction="row" spacing={{ xs: 3, md: 5 }} sx={{ mt: 6 }}>
              {stats.map((s) => (
                <Box key={s.label}>
                  <Typography sx={{ fontFamily: SERIF, fontSize: { xs: 28, md: 38 }, fontWeight: 600, lineHeight: 1, color: LIME }}>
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
                      href={`/jobs?q=${encodeURIComponent(name)}`}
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
  [BRAND.forest, "#33584A"],
  [BRAND.ink, BRAND.forest],
  ["#2F5242", "#4A7360"],
  ["#1C3329", "#2F5242"],
];

function JobsByLocation({ data }: { data: LandingData }) {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
      <Typography component="h2" sx={{ ...sectionTitleSx, mb: 4 }}>
        Jobs by <b>location</b>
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
              href={`/jobs?state=${encodeURIComponent(s.name)}`}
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
                <PlaceOutlinedIcon sx={{ position: "absolute", right: 16, bottom: 12, fontSize: 64, color: alpha(LIME, 0.35) }} />
                <Typography sx={{ position: "absolute", left: 18, top: 16, color: "#fff", fontFamily: SERIF, fontWeight: 600, fontSize: 26 }}>
                  {s.name.replace("FCT - ", "")}
                </Typography>
              </Box>
              <Typography sx={{ mt: 1.5, fontWeight: 600 }}>{stateLabel(s.name)}, Nigeria</Typography>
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
    <Box sx={{ bgcolor: "#fff", py: { xs: 8, md: 11 } }}>
    <Container maxWidth="lg">
      <Grid container spacing={{ xs: 4, md: 8 }} sx={{ alignItems: "center" }}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Typography component="h2" sx={sectionTitleSx}>
            Why families and organisations <b>trust Oakvale</b>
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
                      bgcolor: MIST,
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
                        color: LIME,
                        bgcolor: FOREST,
                      }}
                    >
                      {p.icon}
                    </Box>
                    <Box>
                      <Typography sx={{ fontFamily: SERIF, fontWeight: 600, fontSize: "1.25rem", mb: 0.5 }}>{p.title}</Typography>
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
    </Box>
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
              bgcolor: FOREST,
              boxShadow: `0 24px 50px ${alpha(FOREST_DEEP, 0.3)}`,
            }}
          >
            <Box aria-hidden sx={{ position: "absolute", width: 180, height: 180, right: -40, bottom: -70, borderRadius: "50%", bgcolor: alpha(LIME, 0.12) }} />
            <Typography sx={{ fontFamily: SERIF, fontSize: "1.8rem", fontWeight: 500 }}>Begin your care career with us</Typography>
            <Typography sx={{ mt: 1, mb: 3, opacity: 0.85, fontSize: 14, maxWidth: 360 }}>
              Build a verified profile, showcase your certification and get matched to the families who need you.
            </Typography>
            <Button
              component={Link}
              href="/signup?role=worker"
              size="small"
              variant="contained"
              color="secondary"
              sx={{ px: 2.5, fontWeight: 600 }}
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
            <Typography sx={{ fontFamily: SERIF, fontSize: "1.8rem", fontWeight: 500 }}>Hiring? We&apos;ll manage it with you</Typography>
            <Typography color="text.secondary" sx={{ mt: 1, mb: 3, fontSize: 14, maxWidth: 380 }}>
              Post a role or search verified talent. Our team supports you from shortlist to placement and beyond.
            </Typography>
            <Button
              component={Link}
              href="/signup?role=employer"
              size="small"
              variant="contained"
              endIcon={<ArrowForwardRoundedIcon />}
              sx={{ px: 2.5 }}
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
    <Box sx={{ bgcolor: MIST }}>
      <Hero data={data} />
      <LatestRoles data={data} />
      <HowItWorks />
      <Marketplace data={data} />
      <JobsByLocation data={data} />
      <WhyOakvale />
      <ClosingCtas />
    </Box>
  );
}
