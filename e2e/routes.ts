/** Main signed-in screens the smoke and accessibility checks visit. */
export const APP_ROUTES = [
  "/",
  "/availability",
  "/sessions",
  "/campaigns",
  "/rolls",
  "/statistics/group",
  "/statistics/me",
  "/profile",
] as const;

/** Screens reachable without a session. */
export const PUBLIC_ROUTES = ["/login"] as const;
