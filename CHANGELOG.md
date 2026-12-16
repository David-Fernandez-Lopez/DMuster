# Changelog

All notable changes to DMuster. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
versions follow [SemVer](https://semver.org/).

> **A note on tags.** The git tags `v0.6.0` and `v0.7.0` do not correspond to published releases: they were created on
> intermediate commits (the merge of RW-01 and the one of CR-07) and never had a matching `package.json` or deployment.
> After 0.5.0, the next published version is 0.8.0.

## [1.2.1] - 2026-12-16

Security release. No database migration.

### Security

- Upgraded Next.js (and `eslint-config-next`) from 16.4.6 to **16.5.2**, which fixes the eight advisories Vercel
  published on 15 December 2026 for 16.0.0–16.5.1: image optimiser exhaustion with remote PNGs and crafted TIFFs
  (GHSA-7v27-pfr2-q832, GHSA-8887-pcm3-cj28), streaming Route Handler `HEAD` exhaustion (GHSA-88fg-wmqf-r2vf),
  Turbopack trusting an intercepted `next/font/google` fetch (GHSA-ccxq-p9j9-rxm5), build output exposed through a
  custom `distDir` (GHSA-rq6j-fh97-5944), a middleware authorisation bypass with duplicate query values
  (GHSA-v3w4-h9c5-whmh), cross-origin `Link` prefetch XSS (GHSA-v7pf-f7p7-pj9g) and a Server Action redirect leaking
  platform credentials (GHSA-4f2j-f7g9-g3gf). DMuster keeps the default `.next` directory and is not hosted on
  Vercel, so the last two did not apply, but the upgrade covers them all.

## [1.2.0] - 2026-12-13

**Nat's announcements** (FA-02). Includes a database migration (`announcements_seen`): back up first
(`scripts/ops/backup-db.sh`) and run `migrate deploy`.

### Added

- The fairy has a name: **Nat** (Nathaira Veinnatura, Primera de su Nombre, Pregonera de Novedades, Dama de los Críticos y
  Perdición de las Pifias).
- **Announcements**: when Nat has news she shows a «!», goes to the part of the screen it is about and waits. Pressing her
  (or reaching her with the keyboard) opens a speech bubble with «Ver» and «Entendido»; «Ahora no» puts it off until the
  next session. What you have read is remembered on your account. With several, they come one at a time,
  and the bubble says which one it is («1 de 4»).
- First announcements: her introduction (everyone), the Crónica 2026 (from 29 December, for people with a chronicle) and,
  for new accounts, the basics: the calendar, Mi disponibilidad and joining a game.
- **Nat's remarks** (FA-03): while a panel is open she sits on its header, and when you confirm, force or cancel a game,
  log a critical or a fumble, or create, retire or lose a character, she says something about it (one of three or four
  lines, never the same twice in a row). Her voice and rules are written down in `src/lib/fairy/NAT.md`.

### Fixed

- The browser tab showed no icon on desktop: declaring the iOS touch icon in the metadata had hidden the link to
  `app/icon.svg`. Both are declared now, with a PNG for browsers that do not take SVG favicons.

## [1.1.0] - 2026-12-13

The **companion fairy** (FA-01). Includes a database migration (`User.fairyEnabled`): back up first
(`scripts/ops/backup-db.sh`) and run `migrate deploy`.

### Added

- **Companion fairy**: a small pixel-art light (an original will-o'-the-wisp with a flame's tail and two pairs of
  wings) that lives on the authenticated screens. She flies from perch to perch, always beside or above them and never
  over their text (next to the DMuster wordmark, the calendar frame, the seals of a calendar day, the cards of the summary
  strip, the page headers beside their rune, and the session, campaign and profile cards), now and then wanders freely
  over the screen on slow random curves, sometimes follows the mouse, and a press sends her away for
  a few minutes. On a phone she is smaller and never follows. While a panel or dialog is open she waits on the logo.
  Under reduced motion she sits still on the logo and never flies.
- «Hada acompañante» switch in Perfil → Preferencias, on by default and saved on the account.
- `/dev/fairy` (development only): her poses large and buttons that force each behaviour.

## [1.0.0] - 2026-12-10

The **final pass** of the rework (RW-35). No database migration. 1.0.0 is published once its criteria are met (the 0.11.0 migrations
applied in production with a backup, and the colour-blind players' validation).

### Added

- **Fade under the navigation bar**: what scrolls up melts into the page ground before it passes the bar, at every width and in both
  themes; anchors and keyboard focus stop below it.
- Checks that keep the final pass honest: contrast in every colour-blind mode, text on the bare ground (never muted or brand ink), axe on
  every screen, and the fade's geometry.

### Changed

- Statistics text that sat straight on the Pergamino ground now uses the ground ink.
- Names next to a No are said kindly («Paola no puede», «Ana aún no ha respondido»), and several helps are shorter and one line.
- «Editar campaña» became «Ajustes» in the texts that still named it.

## [0.11.0] - 2026-12-10

The **backend row** of the rework (RW-30 to RW-34 and RW-36): where a session is played, named holidays, editable profile, invitations
from the campaign and branded emails. Includes database migrations (holiday name and group, user initials, invitations): back up
first (`scripts/ops/backup-db.sh`) and run `migrate deploy`.

### Added

- **Session mode and place** (in person / online / mixed, plus a one-line place), set when confirming or in «Editar partida», shown in the
  day panel, Próximas partidas, the campaign summary and the calendar feed.
- **Named holidays and ranges**: add a day or up to 31 at once with an optional name, shown in the calendar and «Mi disponibilidad»; a range is one row you can remove together.
- **Edit your name and avatar initials** from the profile.
- **Invitations from the campaign**: create, resend and cancel them from its Jugadores tab, with who joined; the link is shown once.
- **Branded emails**: one template for password reset and invitations (tables and inline styles, so Gmail and Outlook render it), with the logo attached inline; invitations are also emailed when SMTP is configured.
- **Eighteen campaign colours** (was twelve), also in the three colour-blind tables. The first twelve do not change.

## [0.10.0] - 2026-12-09

The **campaign detail and every screen** of the rework (RW-15 to RW-29): the whole app now speaks the same visual language.
No database migration.

### Added

- **Campaign page** with its own header and tabs: **Resumen** (next session or the viable days, your character, the figures and
  «Ver estadísticas»), **Jugadores**, **Críticos y pifias** and **Ajustes** (game masters only). The description may be up to 3000
  characters, and an archived campaign is read-only.
- **Players tab**: one attendance choice per person (required, optional this time, always optional), the minimum of players and the
  next-session requirements in a single card, promoting or demoting a game master, and an invite panel.
- **Critical and fumble log** inside each campaign: a card per member with «Le sonríe» / «Le traiciona», the rolls newest first with
  filters in the URL, and each card's «+» to log one. There is no global log any more.
- **Calendar** as a **list** or a **month** (the choice is remembered), with a summary strip (the Crónica, your next session, the days to answer)
  and filters; the **day panel** puts what needs you first. **Mi disponibilidad** is one row per day, grouped by weekend or holiday.
- **Próximas partidas** and **Mis campañas** as compact cards, with «Apuntarme» / «Desapuntarme», who is missing and a ⋯ menu.
- **Festivos**: add a day or a whole range at once, with who added each day. **Perfil**: a wooden header, an index and four cards.
- **Access screens** in wood, with friendlier errors that mark the field, and an invitation that says who invites you and to which table.
- **Statistics** with a wooden header, and the campaign's tag inside the monthly bars where it fits.
- **Installable app**: manifest, icons and theme colour, so DMuster can be added to the home screen on Android and iOS. It still needs the network.

### Changed

- Campaign forms are shared between «Nueva campaña» and «Ajustes», with the danger zone (archive, delete, leave) at the end.
- Charts that compare campaigns use each campaign's own colour, always next to its tag.

### Fixed

- Confirmation dialogs opened in the top-left corner; they are centred again.
- Side borders no longer paint the state colours.

## [0.9.0] - 2026-12-07

The **visual foundations and shared components** of the rework (RW-06 to RW-14): the app looks new from the navigation bar down, and every
screen that follows is built from the same pieces.

### Added

- **Wooden navigation bar**: a walnut bar with the logo, the main destinations and the ☰ button, which opens a wooden panel and turns with six
  runes (dagaz → fehu → raidho → kenaz → gebo → ingwaz, one per 60°). From 1280 px five destinations sit in one row (the panel keeps
  Estadísticas, Gestionar festivos, Perfil and Cerrar sesión) and the logo's hexagon makes a lap every now and then, stopping on its rune; below
  that the panel holds everything. With reduced motion nothing turns.
- **Pending-days counter** on «Mi disponibilidad» and on the ☰ button: the number of days still waiting for your answer, equal to the
  «Pendientes» list and updated as you answer.
- **Undo notice**: answering a day, joining or leaving a session (and a game master adding or removing an attendee) and logging a roll show a
  short notice with «Deshacer». Deleting a roll hides it at once and is only carried out when the notice ends, so Undo has nothing to restore.
- **Panel**: the day, the filters, logging a roll and the character form share one panel, a bottom sheet on a phone and centred on desktop, with a
  wooden header.
- **⋯ menus and confirmation dialogs**: destructive actions (delete, leave or archive a campaign, remove a player or a holiday, revoke or regenerate
  an invitation, cancel or force a session, regenerate the calendar link, close all sessions) no longer confirm inline: they are menu entries that
  open a dialog saying what is lost.
- **Shared kit**: `Button`, `StatusChoice`, `Menu`, `ConfirmDialog`, `Panel`, `CampaignBadge` (circle and pill), `Avatar`, `CharacterName`,
  `CompactRow`, `SessionSeal`, `Switch`, `Stepper`, `AutoTextarea`, `InfoTip`, `Tabs`, `SegmentedControl`, `EmptyState` (four own illustrations)
  and `Skeleton`. `/dev/kit` and `/dev/wood` show them in development.
- **New design tokens** for state fills with dark text (never white on a state colour), critical and fumble tints, text over the page ground and
  the wood, all checked for contrast under every colour-blind palette. A closed type scale of nine roles, three page widths, four radii and a
  new page ground. A single icon component (lucide-react plus our own set) and a new logo with an incised rune, also the favicon.
- A **minimum of players** is now chosen with a stepper («4 de 7», «Sin mínimo» at zero) and the campaign description grows with its text.

### Changed

- A member may now **remove themselves from a session** (it is what makes undoing a sign-up possible). Removing someone else is still for game
  masters, and a session still keeps at least one attendee and a game master.
- **Estadísticas** moved from the bar into the ☰ menu. The navigation shows links in a row from **1280 px** instead of 1024 px.
- Removing a player from a campaign now asks first; the holidays list is a single list, and empty lists show an illustration and a phrase.
- The statistics tabs are underlined links; the language, theme, availability and table/list switches share one segmented control.

## [0.8.1] - 2026-12-04

### Added

- **Characters**: the month and year a character has been "at the table since" can be chosen when it is created or
  changed, and edited afterwards by the player or a DM of the campaign. Until now it was always the day it was created in
  the app. It cannot be in the future nor after the month the character ended; left out, a new character still starts now.

## [0.8.0] - 2026-12-03

The **Crónica 2026**, **characters** and the end-to-end test base of the rework.

### Added

- **Crónica 2026** ("Illuminated codex"), at `/cronica/2026`:
  - A yearly summary of each player in the style of stories: cover, prologue, up to ten chapters, epilogue and a final
    summary. It is walked by tapping or with the keyboard arrows, remembers the last screen seen and is closed with the
    X button or Escape.
  - Every screen can be shared as a **1080 × 1920 image** (Web Share with a file, or a download). "Compartir mi crónica"
    shares the summary and "Ver resumen" shows it. The images are rendered by headless Chromium on the server and cached.
  - The special cases of the year: no game master, few games, arriving mid-year, no dice data, no games at all and
    ties. Archetype titles carry no gender.
  - **Opening by date**: closed until 28-12-2026 (`CRONICA_2026_OPENS_AT`). From 28-12 to 31-01 a banner shows on the
    home page and in the statistics (its X hides it for good, on every device), and a "Crónica 2026" link sits beside
    the statistics title. Afterwards it stays reachable by link and holds **only 2026 data**.
  - It never shows reliability, days with a No, who caused a cancellation, forced sessions or anything that points at
    someone. It respects the campaign setting that hides the game masters' own rolls.
  - `GET /api/cronica/2026` (the year's data, the caller's own only) and
    `GET /api/cronica/2026/imagen?p=N|resumen` (the image).
- **Characters**: a player can have one active character per campaign and a history of previous ones. They are managed
  from the campaign cards, the players page and the critical/fumble log. Rolls still belong to the player even when
  assigned to a retired or fallen character.
- **End-to-end tests** with Playwright and axe (`npx playwright test`) against a throwaway database, and
  `npm run shots -- <route>` to capture a screen in both themes and under three colour-blindness simulations.
- Environment variables `CRONICA_2026_OPENS_AT`, `CRONICA_2026_CLOSES_AT` and `CRONICA_RENDER_ORIGIN` (see
  `.env.example`).
- Credits for the Crónica's textures (`public/cronica/CREDITS.md` and the "Credits" section of the README).

### Changed

- The production Docker image includes **headless Chromium** to render the Crónica's images: it grows from 443 MB to
  about 1.34 GB on disk.
- The scripts in `scripts/ops` are invoked through `bash` instead of relying on the executable bit.
- Line endings in the repository are normalised to LF (`.gitattributes`).
- Roll statistics are computed by who rolled them, never by character (`loadStatRolls`).

### Migrations

They are applied automatically on deploy (the `migrate` service); take a backup first with `scripts/ops/backup-db.sh`.

- `20261129100000_add_characters`: characters and `DiceEvent.characterId`.
- `20261203100000_add_user_cronica_dismissed_year`: `User.cronicaDismissedYear`.

## [0.5.0] - 2026-11-29

### Added

- **Statistics** (`/statistics`): Group, My campaigns and Me tabs with a period selector kept in the URL; the group's
  rhythm, streaks, company, a map of days with a game, days between games and more. Metrics that point at people are
  hidden on the web and kept for the Crónica.
- Archiving of campaigns, and an optional cause when cancelling a game (visible only to the campaign's game masters).
- Campaign colours tuned for each type of colour blindness.

### Changed

- Each campaign uses its own colour in the charts and chips of its statistics sheet.
