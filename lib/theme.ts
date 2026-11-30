"use client";

import { createTheme, responsiveFontSizes, alpha } from "@mui/material/styles";

// Oakvale brand: forest green + gold, light theme only (no dark mode).
const OAKVALE_GREEN = "#1F7A1F";
const OAKVALE_GREEN_LIGHT = "#2B8C2B";
const OAKVALE_GOLD = "#C9A227";

const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: {
      main: OAKVALE_GREEN,
      light: OAKVALE_GREEN_LIGHT,
      dark: "#145214",
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: OAKVALE_GOLD,
      light: "#E0C158",
      dark: "#9C7B12",
      contrastText: "#3A2E00",
    },
    success: { main: "#2E7D32" },
    warning: { main: "#ED6C02" },
    error: { main: "#C62828" },
    info: { main: "#0277BD" },
    background: {
      default: "#F6F9F5",
      paper: "#FFFFFF",
    },
    text: {
      primary: "#1A2419",
      secondary: "#586055",
    },
    divider: alpha("#1F7A1F", 0.12),
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: "var(--font-geist-sans), system-ui, -apple-system, sans-serif",
    h1: { fontWeight: 800, letterSpacing: "-0.02em", fontSize: "3.5rem", lineHeight: 1.1 },
    h2: { fontWeight: 800, letterSpacing: "-0.02em", fontSize: "2.75rem", lineHeight: 1.15 },
    h3: { fontWeight: 700, letterSpacing: "-0.01em", fontSize: "2.25rem", lineHeight: 1.2 },
    h4: { fontWeight: 700, letterSpacing: "-0.01em", fontSize: "1.75rem", lineHeight: 1.25 },
    h5: { fontWeight: 700, fontSize: "1.4rem", lineHeight: 1.3 },
    h6: { fontWeight: 700, fontSize: "1.15rem", lineHeight: 1.35 },
    button: { fontWeight: 600, textTransform: "none" },
    subtitle1: { fontWeight: 600 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 999,
          paddingInline: 20,
          paddingBlock: 8,
          "&.MuiButton-containedPrimary": {
            background: `linear-gradient(135deg, ${OAKVALE_GREEN_LIGHT}, ${OAKVALE_GREEN})`,
            boxShadow: `0 8px 20px ${alpha(OAKVALE_GREEN, 0.28)}`,
            "&:hover": {
              boxShadow: `0 10px 26px ${alpha(OAKVALE_GREEN, 0.36)}`,
            },
          },
        },
        sizeLarge: { paddingInline: 28, paddingBlock: 12, fontSize: "1rem" },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: `1px solid ${alpha("#1F7A1F", 0.1)}`,
          boxShadow: "0 1px 2px rgba(16,40,16,0.04), 0 8px 24px rgba(16,40,16,0.05)",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: 16 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, borderRadius: 8 },
      },
    },
    MuiTextField: {
      defaultProps: { variant: "outlined", fullWidth: true },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 12 },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: "inherit" },
      styleOverrides: {
        root: {
          backdropFilter: "saturate(180%) blur(10px)",
          backgroundColor: alpha("#FFFFFF", 0.8),
          borderBottom: `1px solid ${alpha("#1F7A1F", 0.1)}`,
        },
      },
    },
  },
});

export default responsiveFontSizes(theme, {
  breakpoints: ["sm", "md", "lg"],
  factor: 2.2,
  variants: ["h1", "h2", "h3", "h4", "h5", "h6", "subtitle1", "subtitle2", "body1"],
});
