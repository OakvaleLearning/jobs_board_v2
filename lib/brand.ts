/**
 * Oakvale brand colours and fonts. Kept outside the "use client" theme so
 * server components and emails can import the plain values.
 */
export const BRAND = {
  ink: "#162620", // darkest green: footer, headings
  forest: "#244034", // primary: nav, buttons, dark sections
  lime: "#D2F34C", // accent: CTAs on dark, highlights
  mist: "#F2F9D8", // pale lime: section backgrounds, cards on dark
  grey: "#6C6C6C", // body copy
} as const;

export const SERIF = "var(--font-serif), 'EB Garamond', Georgia, serif";
export const SANS = "var(--font-sans), 'Jost', system-ui, -apple-system, sans-serif";
