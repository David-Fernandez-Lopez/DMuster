import { env } from "@/lib/env";

/**
 * The public link of an invitation. Built from `AUTH_URL` when configured, so a deployment behind a reverse proxy emits its
 * public origin rather than an internal request URL.
 *
 * @param {string} token - The raw one-time token.
 * @param {string} requestUrl - The incoming request's URL, the fallback origin.
 * @returns {string} The `/invite/<token>` URL.
 */
export function invitationUrl(token: string, requestUrl: string): string {
  const origin = env.AUTH_URL ?? new URL(requestUrl).origin;
  return new URL(`/invite/${token}`, origin).toString();
}
