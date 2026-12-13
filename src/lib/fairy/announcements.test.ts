import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ANNOUNCEMENTS, ANNOUNCEMENT_KEYS, isOnRoute, pendingAnnouncements, type Announcement } from "./announcements";

// FA-02 · Nat's announcements: who gets which, in what order, and every one has its texts in both languages.

const LOCALES = ["es", "en"].map((lang) => ({
  lang,
  messages: JSON.parse(readFileSync(join(__dirname, `../../i18n/locales/${lang}.json`), "utf8")),
}));

const CATALOGUE: Announcement[] = [
  { key: "intro", publishedAt: "2026-12-14", audience: "all", ignoresJoinDate: true },
  { key: "basics", publishedAt: "2026-12-14", audience: "newcomers" },
  { key: "news-jan", publishedAt: "2027-01-10", audience: "all" },
  { key: "chronicle", publishedAt: "2026-12-29", audience: "all", ignoresJoinDate: true, condition: "cronica2026" },
];

/**
 * The keys pending for someone, with sensible defaults.
 *
 * @param {Partial<Parameters<typeof pendingAnnouncements>[1]>} who
 * @returns {string[]}
 */
function pending(who: Partial<Parameters<typeof pendingAnnouncements>[1]>): string[] {
  return pendingAnnouncements(CATALOGUE, {
    today: "2027-02-01",
    joinedOn: "2026-08-01",
    seen: new Set(),
    conditions: {},
    ...who,
  }).map((announcement) => announcement.key);
}

describe("pendingAnnouncements", () => {
  it("gives an old member the introduction and the news, never the basics, in catalogue order", () => {
    expect(pending({})).toEqual(["intro", "news-jan"]);
  });

  it("gives a newcomer the introduction and the basics, never news older than them", () => {
    expect(pending({ joinedOn: "2027-01-20" })).toEqual(["intro", "basics"]);
    // Joining the day a piece of news ships still counts as being here for it.
    expect(pending({ joinedOn: "2027-01-10" })).toEqual(["intro", "basics", "news-jan"]);
  });

  it("does not show anything before it is published", () => {
    expect(pending({ today: "2026-12-20" })).toEqual(["intro"]);
    expect(pending({ today: "2026-12-13" })).toEqual([]);
  });

  it("drops what was already read", () => {
    expect(pending({ seen: new Set(["intro"]) })).toEqual(["news-jan"]);
  });

  it("only offers a conditional one when the server says it holds", () => {
    expect(pending({ conditions: { cronica2026: false } })).not.toContain("chronicle");
    expect(pending({ conditions: { cronica2026: true } })).toEqual(["intro", "news-jan", "chronicle"]);
  });
});

describe("isOnRoute", () => {
  it("matches the route and the pages under it, and the calendar only on itself", () => {
    expect(isOnRoute("/availability", "/availability")).toBe(true);
    expect(isOnRoute("/sessions/abc", "/sessions")).toBe(true);
    expect(isOnRoute("/sessionsx", "/sessions")).toBe(false);
    expect(isOnRoute("/", "/")).toBe(true);
    expect(isOnRoute("/campaigns", "/")).toBe(false);
    expect(isOnRoute("/", undefined)).toBe(false);
  });
});

describe("the catalogue", () => {
  it("has unique keys that fit their column", () => {
    expect(new Set(ANNOUNCEMENT_KEYS).size).toBe(ANNOUNCEMENT_KEYS.length);
    for (const key of ANNOUNCEMENT_KEYS) {
      expect(key).toMatch(/^[a-z0-9-]{1,64}$/);
    }
  });

  it("has valid dates and routes", () => {
    for (const announcement of ANNOUNCEMENTS) {
      expect(announcement.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (announcement.route) expect(announcement.route.startsWith("/")).toBe(true);
      if (announcement.href) expect(announcement.href.startsWith("/")).toBe(true);
      if (announcement.route) expect(announcement.perch).toBeTruthy();
    }
  });

  it.each(LOCALES)("has a title and a body for every announcement in $lang, and the cta when it has a link", ({ messages }) => {
    for (const announcement of ANNOUNCEMENTS) {
      const texts = messages.fairy.news[announcement.key];
      expect(texts?.title).toBeTruthy();
      expect(texts?.body).toBeTruthy();
      if (announcement.href) expect(texts?.cta).toBeTruthy();
    }
  });

  it.each(LOCALES)("names Nat in $lang", ({ messages }) => {
    expect(messages.fairy.name).toBe("Nat");
    expect(messages.fairy.fullName).toMatch(/^Nathaira /);
  });
});
