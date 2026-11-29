import localFont from "next/font/local";

// Typefaces of the Crónica 2026 ("Códice iluminado"), from the V3 handoff (OFL,
// licences next to the files). Only the Crónica's layout imports this module, so
// no other route downloads them. Manrope is not here: the root layout already
// loads it for the whole app (`--font-manrope`) and the Crónica reuses it.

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
