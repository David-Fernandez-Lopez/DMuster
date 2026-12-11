/** Main signed-in screens the smoke and accessibility checks visit. */
export const APP_ROUTES = [
  "/",
  "/availability",
  "/sessions",
  "/campaigns",
  "/statistics/group",
  "/statistics/me",
  "/profile",
] as const;

/** Screens reachable without a session. */
export const PUBLIC_ROUTES = ["/login"] as const;

/** Signed-in screens that are not in the main navigation (RW-35); the full axe and ground-text passes visit them too. */
export const EXTRA_APP_ROUTES = ["/holidays", "/campaigns/new", "/statistics/campaigns"] as const;

/** A campaign's own tabs, appended to its `/campaigns/<id>` address (the empty one is Resumen). */
export const CAMPAIGN_TABS = ["", "/players", "/rolls", "/settings"] as const;
