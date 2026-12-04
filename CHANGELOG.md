# Changelog

All notable changes to DMuster. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
versions follow [SemVer](https://semver.org/).

> **A note on tags.** The git tags `v0.6.0` and `v0.7.0` do not correspond to published releases: they were created on
> intermediate commits (the merge of RW-01 and the one of CR-07) and never had a matching `package.json` or deployment.
> After 0.5.0, the next published version is 0.8.0.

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
