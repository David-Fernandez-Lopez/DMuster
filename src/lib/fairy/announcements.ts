/**
 * The companion fairy's announcements (FA-02): what Nat tells each person, written here, in code, and reviewed in the
 * pull request that ships the feature it announces. A person reads each one once (`AnnouncementSeen`); the texts live in
 * the locale files under `fairy.news.<key>.{title,body,cta}`.
 *
 * To announce something new: add an entry at the end (they are shown in this order), its three texts in `es.json` and
 * `en.json`, and, if Nat should explain it on its own screen, the `route` and the `perch` she sits on there.
 */

/** A fact the server checks before offering an announcement. */
export type AnnouncementCondition = "cronica2026";

export interface Announcement {
  /** Stable id, stored in `AnnouncementSeen.key` (64 characters at most). Never rename one that has shipped. */
  key: string;
  /** The day it is published (`YYYY-MM-DD`, in `APP_TIMEZONE`): not shown before. */
  publishedAt: string;
  /**
   * `all`: news, for the people who were already here when it shipped (joined on or before `publishedAt`), so someone who
   * arrives later is not told about old news. `newcomers`: the basics, only for accounts created on or after `publishedAt`.
   */
  audience: "all" | "newcomers";
  /** For everyone whatever the day they joined (her own introduction). */
  ignoresJoinDate?: boolean;
  /** The screen where she explains it (a pathname): there she sits on `perch`. */
  route?: string;
  /** The perch she sits on (`data-fairy-perch`) on `route`. */
  perch?: string;
  /** Where «Ver» takes you. Without it the bubble only says «Entendido». */
  href?: string;
  /** Only when the server says this holds for the person. */
  condition?: AnnouncementCondition;
}

/** The day FA-02 ships: accounts created from this day on are newcomers and get the basics. */
const FA02_PUBLISHED_AT = "2026-12-13";

export const ANNOUNCEMENTS: readonly Announcement[] = [
  { key: "intro", publishedAt: FA02_PUBLISHED_AT, audience: "all", ignoresJoinDate: true, perch: "logo" },
  {
    key: "basics-calendar",
    publishedAt: FA02_PUBLISHED_AT,
    audience: "newcomers",
    route: "/",
    perch: "calendar-frame",
    href: "/",
  },
  {
    key: "basics-availability",
    publishedAt: FA02_PUBLISHED_AT,
    audience: "newcomers",
    route: "/availability",
    perch: "page-header",
    href: "/availability",
  },
  {
    key: "basics-join",
    publishedAt: FA02_PUBLISHED_AT,
    audience: "newcomers",
    route: "/sessions",
    perch: "join",
    href: "/sessions",
  },
  {
    key: "cronica-2026",
    publishedAt: "2026-12-29",
    audience: "all",
    ignoresJoinDate: true,
    href: "/cronica/2026",
    condition: "cronica2026",
  },
];

/** Every key of the catalogue, for validating what the client sends. */
export const ANNOUNCEMENT_KEYS = ANNOUNCEMENTS.map((announcement) => announcement.key) as [string, ...string[]];

/** What the client needs of an announcement: never its texts (it translates them) nor its rules. */
export type AnnouncementView = Pick<Announcement, "key" | "route" | "perch" | "href">;

/**
 * Which announcements a person has still to read, in catalogue order. One is pending when it is published (`today` has
 * reached it), not read yet, its condition holds, and it is meant for them: newcomer basics only for accounts created
 * on or after the day they shipped; other news only for people who joined on or before the day they shipped, unless it
 * ignores the join date (Nat's introduction, for everyone).
 *
 * @param {readonly Announcement[]} catalogue
 * @param {{ today: string; joinedOn: string; seen: ReadonlySet<string>; conditions: Partial<Record<AnnouncementCondition, boolean>> }} who
 *   Today and the day the account was created (`YYYY-MM-DD`, in `APP_TIMEZONE`), the keys already read, and the facts the
 *   server checked.
 * @returns {Announcement[]}
 */
export function pendingAnnouncements(
  catalogue: readonly Announcement[],
  who: {
    today: string;
    joinedOn: string;
    seen: ReadonlySet<string>;
    conditions: Partial<Record<AnnouncementCondition, boolean>>;
  },
): Announcement[] {
  return catalogue.filter((announcement) => {
    if (who.seen.has(announcement.key)) return false;
    if (announcement.publishedAt > who.today) return false;
    if (announcement.condition && who.conditions[announcement.condition] !== true) return false;
    if (announcement.audience === "newcomers") return who.joinedOn >= announcement.publishedAt;
    return announcement.ignoresJoinDate === true || who.joinedOn <= announcement.publishedAt;
  });
}

/**
 * Whether a pathname is an announcement's screen: the route itself or a page under it (`/` only matches itself).
 *
 * @param {string} pathname
 * @param {string | undefined} route
 * @returns {boolean}
 */
export function isOnRoute(pathname: string, route: string | undefined): boolean {
  if (!route) return false;
  if (route === "/") return pathname === "/";
  return pathname === route || pathname.startsWith(`${route}/`);
}
