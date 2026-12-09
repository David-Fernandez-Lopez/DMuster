import type { MetadataRoute } from "next";

/** Walnut of the navigation bar in Bosque (`--color-wood`): the splash and the window colour of the installed app. */
export const WOOD_COLOR = "#2c2519";

/**
 * Web app manifest: what makes DMuster installable ("Add to home screen" on Android and iOS).
 * It opens full screen on the calendar, with the new logo and the wood colour. There is no
 * service worker: the app needs the network and offers no offline mode.
 *
 * @returns {MetadataRoute.Manifest} The manifest served at `/manifest.webmanifest`.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DMuster",
    short_name: "DMuster",
    description: "Manage player availability across your tabletop RPG campaigns.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: WOOD_COLOR,
    theme_color: WOOD_COLOR,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
