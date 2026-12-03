"use client";

import { createTheme, responsiveFontSizes, alpha } from "@mui/material/styles";

import { BRAND, SERIF, SANS } from "@/lib/brand";

// Oakvale brand: deep green + lime, light theme only (no dark mode).
const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: {
      main: BRAND.forest,
      light: "#33584A",
      dark: BRAND.ink,
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: BRAND.lime,
      light: "#E1F78A",
      dark: "#B5D62E",
      contrastText: BRAND.ink,
    },
    success: { main: "#2E7D32" },
    warning: { main: "#ED6C02" },
    error: { main: "#C62828" },
    info: { main: "#0277BD" },
    background: {
      default: "#F8FBEE",
      paper: "#FFFFFF",
    },
    text: {
      primary: BRAND.ink,
      secondary: BRAND.grey,
    },
    divider: alpha(BRAND.forest, 0.12),
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: SANS,
    h1: { fontFamily: SERIF, fontWeight: 500, fontSize: "3.5rem", lineHeight: 1.1 },
    h2: { fontFamily: SERIF, fontWeight: 500, fontSize: "2.75rem", lineHeight: 1.15 },
    h3: { fontFamily: SERIF, fontWeight: 500, fontSize: "2.25rem", lineHeight: 1.2 },
    h4: { fontFamily: SERIF, fontWeight: 600, fontSize: "1.85rem", lineHeight: 1.25 },
    h5: { fontFamily: SERIF, fontWeight: 600, fontSize: "1.5rem", lineHeight: 1.3 },
    h6: { fontFamily: SERIF, fontWeight: 600, fontSize: "1.25rem", lineHeight: 1.35 },
    button: { fontWeight: 500, textTransform: "none", letterSpacing: 0 },
    subtitle1: { fontWeight: 500 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 999,
          paddingInline: 20,
          paddingBlock: 8,
          "&.MuiButton-containedPrimary:hover": { backgroundColor: BRAND.ink },
          "&.MuiButton-containedSecondary:hover": { backgroundColor: "#C4E83A" },
          // Lime text is unreadable on light backgrounds, so outlined/text
          // secondary buttons keep dark text and use lime only as the accent.
          "&.MuiButton-outlinedSecondary": {
            color: BRAND.ink,
            borderColor: "#B5D62E",
            "&:hover": { borderColor: BRAND.forest, backgroundColor: alpha(BRAND.lime, 0.25) },
          },
          "&.MuiButton-textSecondary": {
            color: BRAND.forest,
            "&:hover": { backgroundColor: alpha(BRAND.lime, 0.25) },
          },
        },
        sizeLarge: { paddingInline: 28, paddingBlock: 12, fontSize: "1rem" },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        colorSecondary: {
          color: BRAND.forest,
          "&:hover": { backgroundColor: alpha(BRAND.lime, 0.35) },
        },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: `1px solid ${alpha(BRAND.forest, 0.1)}`,
          boxShadow: "0 1px 2px rgba(22,38,32,0.04), 0 8px 24px rgba(22,38,32,0.05)",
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
        root: {
          fontWeight: 500,
          borderRadius: 999,
          "&.MuiChip-outlinedSecondary": { color: BRAND.ink, borderColor: "#B5D62E" },
        },
      },
    },
    MuiTextField: {
      defaultProps: { variant: "outlined", fullWidth: true },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 12, backgroundColor: "#FFFFFF" },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 999 },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: "inherit" },
      styleOverrides: {
        root: {
          backdropFilter: "saturate(180%) blur(10px)",
          backgroundColor: alpha("#FFFFFF", 0.85),
          borderBottom: `1px solid ${alpha(BRAND.forest, 0.1)}`,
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
