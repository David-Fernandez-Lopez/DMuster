import localFont from "next/font/local";

// Typefaces of the Crónica 2026 ("Códice iluminado"), from the V3 handoff (OFL,
// licences next to the files). Only the Crónica's layout imports this module, so
// no other route downloads them.

/** Cinzel Decorative 400/700/900: illuminated numbers, titles and the DMuster wordmark (`.dm`). */
export const cinzelDecorative = localFont({
  src: [
    { path: "./fonts/cinzel-decorative-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/cinzel-decorative-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/cinzel-decorative-latin-900-normal.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-cinzel-decorative",
  display: "swap",
  fallback: ["serif"],
});

/** Almendra Display 400: the drop capitals and phrases (`.cap`). */
export const almendraDisplay = localFont({
  src: [{ path: "./fonts/almendra-display-latin-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-almendra-display",
  display: "swap",
  fallback: ["serif"],
});

/**
 * Manrope 500–800 as the prototype ships it (static OFL woff2). The app loads a
 * variable Manrope from Google Fonts whose spacing differs slightly and moves
 * line breaks; the chronicle uses this one so its text matches the prototype.
 */
export const manropeCronica = localFont({
  src: [
    { path: "./fonts/manrope-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/manrope-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/manrope-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/manrope-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-manrope-cronica",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});
