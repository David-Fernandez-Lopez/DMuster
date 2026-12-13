# DMuster — Project Context

## 1. What is DMuster

Web application for managing player availability across multiple tabletop RPG campaigns.
Replaces a manual Google Sheets workflow. Players respond to proposed session dates with one of four statuses — S (yes), Sí (Online) (yes, remotely), N (no), T (maybe) — and the app computes a viability result per campaign for each date: S, O, N, T, or B ("Ocupado") when a member already plays another campaign's confirmed session that day. It also keeps the group's log of **critical successes and fumbles** ("críticos y pifias") per campaign and player, which used to live in an Excel.

## 2. Stack

- **Framework**: Next.js (App Router, fullstack)
- **Database**: MySQL/MariaDB + Prisma (ORM)
- **Auth**: Auth.js v5 with credentials provider, database sessions
- **Styles**: Tailwind CSS
- **i18n**: i18next + react-i18next (ES/EN, one JSON file per language)
- **Deployment**: Docker (docker-compose)
- **Tests**: Jest for units (`*.test.ts`); Playwright + axe for end-to-end smoke and accessibility (`e2e/*.spec.ts`), run against a throwaway database seeded by `e2e/seed.ts` (never `prisma/seed.ts`); `npm run shots -- <route>` captures a route in both themes and three colour-blind simulations for PRs (README → Testing)

## 3. Data Model & Business Logic

### Entities

| Entity | Key fields |
|---|---|
| `User` | id, name, email, password (hashed), **initials?** (VarChar 2), locale, availabilityHorizonMonths, **fairyEnabled** (default true), timestamps |
| `Campaign` | id, name, tag (2-letter chip label), description, createdById, minPlayers, requirementsSetAt, archivedAt, colorSlot, systemId?, showDmRolls, timestamps |
| `CampaignPlayer` | campaignId, userId, role (DM/PLAYER), optional, alwaysOptional *(M:N join table)* |
| `Holiday` | id, date (unique), **name?** (VarChar 60), **groupId?** (shared by the days of one range), createdById, createdAt |
| `Availability` | id, date, userId, status (YES/NO/MAYBE/ONLINE), timestamps — unique per (date, user) |
| `CampaignArc` | id, campaignId, number, name? — unique per (campaignId, number) |
| `DiceEvent` | id, campaignId, userId (who rolled), characterId?, kind (CRITICAL/FUMBLE), skillId, detail?, date, time?, arcId?, sessionId?, createdById, importKey? |
| `Character` | id, campaignId, userId, name, concept?, status (ACTIVE/RETIRED/FALLEN), epitaph?, startedAt, endedAt?, createdById — a player's character in a campaign |
| `ConfirmedSession` | id, campaignId, date, activeDate, startTime?, durationMinutes?, forced, **mode?** (IN_PERSON/ONLINE/MIXED), **location?** (VarChar 120), confirmedById, cancelledAt?… — a campaign's session on a day |
| `RoleSystem` | id, key, name, active — a tabletop system (Pathfinder 2e, Vampire…) |
| `AnnouncementSeen` | userId, key (VarChar 64), seenAt — PK (userId, key): one of Nat's announcements (FA-02) a person has read |
| `SystemSkill` | id, systemId, key, category (SKILL/ATTRIBUTE/CONDITION), nameEs, nameEn, allowsDetail, requiresDetail, sortOrder, active — one closed-list entry of a system |

Role is **per campaign**, stored on `CampaignPlayer.role`: the same user can be DM in one
campaign and player in another. `User` has no global role. `Campaign.createdById` records
the creator for audit purposes only; management rights come from holding the DM role in
that campaign (see §4). A campaign may have **several DMs**.

### Critical and fumble log

A `DiceEvent` is one critical success or fumble a player rolled in a campaign. It is its **own event
with a date**, not a child of a session: it only optionally links to a `ConfirmedSession`
(`sessionId`, `SetNull`), because the imported history predates the app and cannot be matched to
sessions. The model records the bare facts (who, kind, skill, date, optional time) — there is no roll
value or note.

- **What was rolled is a closed list, per role system.** Each campaign has an optional `systemId`
  (`RoleSystem`, picked in "Editar campaña"/"Nueva campaña"); an event points at a `SystemSkill` of
  that system by `skillId`, never at free text. A `SystemSkill` is a **skill** ("Percepción"), an
  **attribute** ("Fuerza": a straight attribute check) or a **condition** ("Moribundo", `DYING`), told apart by
  `category`, so the statistics can ask "which skill gives me most criticals" (`category = SKILL`), "how many
  attribute checks" (`ATTRIBUTE`) and "how many times have I been dying" (`category = CONDITION AND key =
  'DYING'`) without one polluting the other. The form lists them in three groups. In the table both look the
  same: just the name, in the user's language (`nameEs`/`nameEn`).
- **Catalogues are data, loaded from files.** `prisma/catalog/<system>.json` (see `_template.json`) lists a
  system's entries; `prisma/syncCatalog.ts` (`npm run catalog:sync`, and on every deploy through
  `docker/migrate/entrypoint.sh`) upserts them idempotently. An entry that disappears from the file is
  only **deactivated** (it stops being offered but old events keep pointing at it). There is no screen to
  edit catalogues. Add a skill = edit the JSON and redeploy.
- **Detail.** An entry with `allowsDetail` (a Lore) takes a short free-text `detail` on the event
  ("Lore: GUILD"); nothing else does. Every system also has two **"Personalizado"** entries,
  `CUSTOM_SKILL` and `CUSTOM_CONDITION`, for rare or homebrew rolls: they have `requiresDetail`, so the
  text ("Fuerza") is mandatory (service error `detailRequired`). Two entries rather than one so that a
  homebrew condition is never counted as a skill.
- **A campaign without a system cannot log anything** (the form says to pick one first). The system
  **cannot be changed once the campaign has entries** (`campaigns.errors.systemLocked`), because they
  point at the old system's catalogue. The service, not the FK, checks that an event's entry belongs to
  the campaign's system and is active (an event may keep one that was deactivated later).
- **Date and time are stamped by the server** when an entry is logged (`nowStamp`, in `APP_TIMEZONE`):
  nobody types them, and any `date`/`time` sent on create is ignored. Editing an entry can correct
  both (the date still cannot be in the future). The time is the wall time of the roll and stays on
  the roll's own date: a roll at 00:21 is dated that day, not moved to the previous session's day.
- **Arcs** (`CampaignArc`) group a campaign's entries ("Arco 1"). Numbered automatically (highest + 1,
  under the campaign row lock), optionally named, managed by DMs in "Editar campaña". Deleting an arc
  keeps its entries without an arc (`SetNull`); the other arcs are not renumbered.
- **Validation:** the player must belong to the campaign, an edited date cannot be in the future (today is
  fine), and the arc and session, if given, must belong to the same campaign. Editing keeps the
  original `createdById` and never changes the campaign.
- **Visibility:** a member sees every entry of the campaigns they belong to, nothing else.
- **DMs' own rolls are opt-in, per campaign.** `Campaign.showDmRolls` (off by default; a checkbox in "Nueva campaña" and
  "Editar campaña") says whether the log shows the DMs' own entries. "DM" is the role **in that campaign**
  (`CampaignPlayer.role`), so the same person can be hidden as DM in one campaign and shown as a player in another. While it is off,
  DMs are left out of the table, the list, the filters and the form's player select, and the service refuses to log or edit an entry for
  one (`diceEvents.errors.dmHidden`). Entries that already exist are **kept** and come back if it is turned on. The statistics branch
  must respect this flag when it aggregates. The rule lives in one place, `hidesRollsOf` (`src/lib/diceVisibility.ts`),
  used by the log, its form and the statistics; `buildWhere` is the same rule as a Prisma `where`.
- **Rolls for statistics and the Crónica** always come from `loadStatRolls` (`src/lib/statistics/rollsService.ts`), which
  applies `showDmRolls` and an optional period/campaign/imported filter, and a player's are taken with `rollsOfPlayer`
  (`src/lib/statistics/rolls.ts`): by who rolled them, **never by character**, so rolls credited to a retired or fallen
  character, or to none, still count as the player's.
- **Provenance of imported entries.** `DiceEvent.originalText` (the text the Excel wrote) and
  `DiceEvent.note` (the preparer's remark, e.g. "supuesto error por SOCIEDAD") are filled only by the import
  and shown in the entry's dialog, so an entry can be reclassified later without the Excel. Editing in the app
  never touches them. Catalogue-level data not kept for now (an attribute per skill, groups, "has a value") can be
  added to the catalogue files later without touching any entry.
- **Import:** rows imported from the Excel carry `importKey` (`excel:<player>:<campaign>:<cell>`,
  unique), which makes re-running the import harmless. The mapping's `skills` section points Excel texts
  at catalogue **keys** (`"PERCEPCION": "PERCEPTION"`); `"LORE: GUILD"` splits into the Lore entry plus its
  detail (campaigns, players and `importedBy` may be given as ids, emails or names: an exact id wins), and a
  mapped value may carry an explicit detail (`"FUERZA": "CUSTOM_SKILL: FUERZA"`). Anything
  unmapped or missing from the system's catalogue blocks the import (a per-campaign `campaignSkills` section
  overrides `skills` where a text means something else in that campaign's system): odd texts become Personalizado only by
  an explicit mapping, never automatically, so a typo cannot hide there.
- **Statistics are out of scope here:** rankings, top skills and charts live in the separate
  statistics branch. This feature only provides the log, its CRUD and the import.

### Where and how a session is played (RW-30)

A confirmed session may say **how** it is played (`ConfirmedSession.mode`: presencial / online / mixta) and **where** (`location`, free text of one
line, 120 characters at most). Both are optional and empty for every session that predates them. The DM sets them in the confirm form (`SessionPlaceFields`:
a segmented choice, pressing the chosen one clears it, and a text field; the time is asked as **start and end** (`SessionTimeFields`, an earlier end means the next day) and stored as `durationMinutes`), in «Editar partida» (it replaces «Editar hora»: time, duration, mode and place,
a full replace) and in the force dialog. A new confirmation **starts from the campaign's latest session that said anything** (`CampaignDayViability.lastPlace`,
loaded in `getCalendarViability`). `sessionPlace` / `SessionPlaceLine` write it as «Presencial · Casa de Paola» under the time in the day panel, Próximas
partidas, the campaign's Resumen and «Otras partidas este día». The calendar feed adds `LOCATION` (the place) and a «Modalidad: …» line to the description.

### Characters

A player may have a **character** (`Character`) in each campaign they play, and a history of past ones.

- **At most one `ACTIVE` per (campaign, player).** There is no database constraint: `characterService` checks it inside a
  transaction holding the campaign row lock (`lockRow`), like the other cross-row rules.
- **Changing character** closes the active one as `RETIRED` ("Se retiró") or `FALLEN` ("Cayó"), with an optional epitaph
  and `endedAt`, and creates the new one in the same transaction (`POST …/characters` with `close`). Closed characters are
  kept as history and never reopened. An epitaph only exists on a closed character.
- **"At the table since"** (`startedAt`): chosen when a character is created or changed, and editable afterwards, with
  **month and year** precision (`StartedSinceField`; the UI only ever shows the month). A month is stored as the 1st at
  12:00 UTC (`characterDates.ts`), so no timezone moves it to another month; it cannot be in the future nor after the month the
  character ended. Left out, a new character starts now. Same permissions as editing a character (the player or a DM).
- **DMs never have a character** (`characters.errors.dmNoCharacter`); their entries go without one ("PNJ" in the UI).
- **Entries and characters.** Logging an entry credits it to the player's active character (`DiceEvent.characterId`, `SetNull`).
  Editing an entry keeps its character unless the player changes, in which case it moves to the new player's active
  character (or none), so an entry never points at someone else's character. `assignPreviousEntries` gives a character its
  player's entries in that campaign that have **no character yet** (imported ones included); entries of another character,
  player or campaign never move. Imported entries stay without a character until someone assigns them.
- **Permissions:** the player themselves or any DM of the campaign may create, change, edit and assign; any member can
  read; non-members get 404. Leaving a campaign does not close a character.
- **UI:** a player manages their character from the «Tu personaje» card on their campaign's summary tab (`CharacterCard`, RW-16); the cards of Mis campañas only name it. A DM manages any player's from the players tab. Organisation screens show
  the player first and the character underneath; table screens (the rolls log) the character first, the player underneath,
  and "PNJ" for a DM (`CharacterName`). The log form offers "Añadir personaje" when the chosen player has none.

### Campaign colour

Each campaign has its own colour, stored as a **palette slot** (`Campaign.colorSlot`, an integer; the
slot maps to an OKLCH colour with light and dark variants in `src/lib/campaignColor.ts`). Slots 0–17 come from
a palette chosen by an optimiser, not by eye: the smallest distance between any two colours stays well
above the distinguishable threshold under normal vision **and** under protanopia, deuteranopia and
tritanopia (one player is colour-blind), and every colour keeps 3:1 contrast against the card background;
`campaignColor.test.ts` recomputes those guarantees. A person with a colour-blind mode set (`protan`,
`deutan` or `tritan`) gets an eighteen-colour table tuned for that vision instead: `globals.css` declares
`--campaign-0…17` in each type's `[data-color-vision]` block, `campaignColor()` reads the variable
(falling back to the shared table, which `all` and no mode keep), and `campaignColorVision.test.ts`
re-checks distances and contrast from the stylesheet. Slots 0–11 are the original twelve and never change (campaigns keep their colour, a test pins them); 12–17 (RW-36) were
searched as an extension (`scripts/design/searchCampaignPalette.ts`, review sheet `campaignPaletteSheet.ts`), so their floor is lower
(ΔE ≥ 0.05, still clearly distinguishable; 0.06–0.09 for the first twelve) and the tag or name always travels with the colour. Slots from 18 up fall back to a generated colour
without that guarantee. A new
campaign comes with the smallest slot no other campaign uses preselected; its creator, or later a DM in Ajustes, may pick
another, but never one another campaign holds (`campaigns.errors.colorTaken`; uniqueness is enforced by the
services, not the database, so it can become per-group later). The colour tints the campaign's tag
wherever it appears (`CampaignBadge`) and identifies it in the charts that compare campaigns. It never
travels alone — the tag or name is always next to it — and it is not used on the calendar cell, where
the dot's colour already means viability.

### Availability model

Nobody proposes specific session dates. Every **eligible day** is automatically respondable by
every player, and a player's response is **global per day** — a single Sí/Sí (Online)/Tal vez/No
that applies to **all** campaigns that player belongs to, not scoped to any campaign or proposed
session.

`YES`, `ONLINE` ("Sí (Online)" — can play, remotely), `NO` and `MAYBE` ("Tal vez") are all stored
in `Availability` — each is a real answer the player taps. Only the **pending** state stays *derived* from the *absence* of a response for a
`(date, user)` pair; clearing an answer deletes the row. For viability, the **T** tier covers both
a stored `MAYBE` and a missing response (see below).

### Day eligibility

A day is eligible (playable / respondable) if it is a **Friday**, a **Saturday**, a **Sunday**,
or its date is present in the `Holiday` table. Fridays and weekends are always eligible and are
never stored as holidays; `Holiday` holds the extra Monday–Thursday dates. Since RW-31 it may also hold a **named** Friday–Sunday day
(name only: eligibility is unchanged, and statistics still treat it as a plain Friday, Saturday or Sunday).

### Viability logic

For a given eligible day and campaign, filter only the players belonging to that campaign, then
apply in priority order (this is the **default rule**, where every member is required; always-optional
players and a campaign's custom requirements refine it, see below):

1. Any player already **attends an active confirmed session of another campaign** that day → result **B** ("Ocupado")
2. Any player responds **N** → result **N**
3. Any player responds **T** (stored `MAYBE`, or no stored response) → result **T**
4. Any player responds **Sí (Online)** (the rest `YES`) → result **O**
5. All players respond **S** → result **S**

**B** follows the shared-attendee conflict rule: what counts is being an *attendee* of the other
session (a member left out of a forced session is free), DMs included, for the whole day. Being
busy overrides whatever the player answered.

**S** and **O** are both *viable*: a DM confirms either without forcing, and `ONLINE` counts as a
yes for the session rules (self-join, attendee preselection and warnings). **T**, **N** and **B**
are not viable: a DM can only force a session there, and busy players can never be picked.

### Session requirements

By default every member of a campaign is required. Two settings relax that; DMs are always
required under both and never count towards a minimum:

- **Always-optional players** (`CampaignPlayer.alwaysOptional`), set per player on the
  campaign's players tab: a player who comes and goes. It **never expires**. At least one player
  must stay required, so the toggle refuses to mark the last one.
- **Requirements for the next session**, set in the campaign's players tab: which players are required (the
  rest become **optional**) and/or a **minimum number of players**. Always-optional players start
  unchecked there, but the DM can require one for that session.

Rules:

- **Who is optional on a day:** while the next-session requirements govern the day, what the DM
  chose for that session (`optional`); otherwise the standing `alwaysOptional`.
- **Viability:** the required members (every DM plus the non-optional players) go through the
  priority above; optional players never block on their own. With a minimum *M*, count the players
  (not DMs): *A* = `YES`/`ONLINE`, *P* = `MAYBE`/pending, *Z* = busy. The minimum is met if
  *A* ≥ *M*; otherwise it is **T** if *A*+*P* ≥ *M*, **B** if *A*+*P*+*Z* ≥ *M*, else **N**. The
  result is the stronger block of the two (B > N > T); when both pass, **O** if anyone who will
  play is online, else **S**. If every player ends up optional with no minimum (the last required
  player left), a minimum of 1 applies: the DM alone never makes a session.
- **Lifetime:** in force from the moment they are saved until the campaign's next confirmed session
  has passed — the first active session dated after the save, or on that same day but confirmed
  after it. They govern every day up to and including that session's date (every day while none
  is confirmed); later days use the default rule. Once that session is past they lapse on their
  own (ignored on read, no cleanup); a DM can also reset them earlier. This keeps a forgotten
  setting from painting days green. (Always-optional players are not affected: theirs is a
  standing fact, not a plan for one session.)
- **Confirming:** a viable confirmation signs up everyone who can play (`YES`/`ONLINE`, not busy)
  — the whole membership under the default rule. The others may self-join later.

### Archived campaigns and cancellation cause

- A DM can **archive** a concluded campaign (`Campaign.archivedAt`, from "Editar campaña"; it can be
  unarchived). Archiving is refused while the campaign has active sessions dated today or later. An
  archived campaign keeps its history for the statistics view, but takes no new sessions and drops
  out of the calendar's viability; it is listed under "Archivadas" in `/campaigns`.
- When a DM cancels a session they may name the member whose plans changed
  (`ConfirmedSession.cancelCauseUserId`, optional, must belong to the campaign). Statistics only.

## 4. Roles & Permissions

- Roles are **per campaign** (`CampaignPlayer.role`), not global. Any authenticated user can
  create a campaign and thereby becomes its **DM**.
- **DM** (of a given campaign): manages the campaign itself (edit/delete/archive), its players (including who is always optional) and its next-session requirements. DMs do **not** propose dates
- A campaign can have **multiple DMs** (several `CampaignPlayer` rows with role `DM`); each of them has full management rights over that campaign
- Campaign mutation permissions are checked against `CampaignPlayer.role = DM` **in that campaign**, never against `createdById` (audit only)
- **Player** (of a given campaign): can only set their own availability
- **Critical/fumble log**: **any member** of a campaign may add, edit and delete any entry of that campaign, for any member (a player's own or someone else's). Non-members get 404. Only the **arcs** are DM-only (create, rename, delete); any member can read them
- **Characters**: a player manages their own; a DM of the campaign manages anyone's. DMs cannot have one
- **Invitations (RW-33)**: any DM of at least one campaign may create one; one **for a campaign** needs DM of *that* campaign (and a live, non-archived one). Whoever may **cancel or resend** an invitation is its sender or a DM of its campaign (`canManageInvitation`); one without a campaign stays with its sender. A campaign's DMs list them (`listCampaignInvitations`); everyone else gets 403 from the API. Resending (`POST /api/invitations/[id]/regenerate`) revokes the pending one and creates a fresh link in one transaction; the link is shown once, since only its hash is stored
- **Emails (RW-34)**: every message goes through one template (`src/lib/email/emailTemplate.ts`, `renderEmail`): Pergamino's colours written out, a 600 px column of **tables with inline styles only** (no `<style>`, classes, flex, grid or variables: Gmail and Outlook ignore them), a bulletproof button (a coloured table cell), the logo as an `<img>` from `AUTH_URL` next to the wordmark as text, the link repeated as plain text, a footer, and a plain-text part built from the same data; the title is `Cinzel, Georgia, serif` (a web font cannot load there). `buildPasswordResetEmail` and `buildInvitationEmail` (sender's language) sit on it. With SMTP configured, creating or resending an invitation also emails it (`sendInvitationEmail`, never throws); the API answers `emailSent` (`true` / `false` / `null` without SMTP) and the link is always shown to copy. `npm run mail:preview` captures every message in `artifacts/mail/` (Chromium, normal and images-blocked); `npm run mail:test -- you@example.com` sends the real ones through the configured SMTP, to capture Gmail's and Outlook's own preview
- **Holidays**: any user who is DM of **at least one** campaign may add/remove holidays (extra weekday-eligible dates). There is no global admin role; this reuses the existing DM signal
- A user may be DM of some campaigns and player in others
- Data model is designed to support multi-group in the future

### Password recovery

Optional, enabled only when `SMTP_HOST` and `SMTP_FROM` are set (otherwise the login link is hidden
and `/forgot-password` / `/reset-password/*` return 404). The same SMTP also **emails invitations** (RW-34, below).

- `/forgot-password` takes an email. The answer is **always the same** neutral confirmation; the
  real outcome (`SENT`, `UNKNOWN_EMAIL`, `DISABLED_ACCOUNT`, `RATE_LIMITED`, `SEND_FAILED`) is only
  recorded in `PasswordResetLog` (email, outcome, IP, date; never a token).
- The mailed link (built from `AUTH_URL`, never from request headers) holds a single-use token,
  valid 60 minutes; only its SHA-256 hash is stored in `PasswordResetToken`. A new request voids
  older unused links.
- Rate limit, counted from the log: 3 requests per email and 10 per IP per hour (`RATE_LIMITED`
  rows do not count).
- Requests are processed after the response (`after()`), so the answer takes the same time
  whatever the address. The per-email limit is enforced under a MySQL `GET_LOCK`; the client IP is
  the last `X-Forwarded-For` entry (one proxy in front).
- Requesting a new link marks older unused ones `supersededAt`; redeeming one sets `usedAt`.
- Resetting the password also deletes all of the account's sessions.
- Retention: log rows are deleted after 90 days and tokens a day after expiring, pruned on each
  request (no cron needed).

## 5. UI

- Visual style: minimalist with RPG/fantasy touches (medieval-style headings, thematic icons, clean layout)
- **Mobile-first** responsive design (players respond primarily from mobile)
- Main view: the calendar, as a **list** or a **month** (RW-20, below)
- Only **eligible days** (Fridays + weekends + holidays) are interactive; non-eligible days sit on the darker ground and are not
- **Calendar (RW-20)** (`/`, `src/components/calendar/`, rules in `calendarView.ts`): over it, a **summary strip** (`SummaryStrip`: the Crónica banner in its season, the next session the viewer attends, the days to answer; each hidden when empty). A **wooden frame** holds the month, «Hoy», **Lista / Mes** and «Filtros (n)»; the choice is kept in `localStorage` (`calendarViewStorage.ts`), and with none
  a phone gets the list and `md` up the month. A day shows **confirmed sessions first** (seal, tag, time), then **every campaign that passes the filters** — by default **all but N**, so a master sees which days are open or taken without opening them — each pill tinted and edged in its state's colour (dashed for T) with its icon; the campaign's colour is only the pill's dot, never a cell's background. The **list** (`CalendarList`) has only eligible days, grouped by weekend or holiday run, each with the viewer's answer as an icon;
  the current month starts today, with «Ver días anteriores». In the **month**, Monday–Thursday columns are narrow unless one has a holiday in view, and a phone's cell shows three pills at most, session seals included, then «…»
- Tapping an eligible day opens a **modal** to set the player's own Sí/Sí (Online)/Tal vez/No for that day (no page navigation); the per-campaign breakdown (#18) also lives in that modal
- **Day panel (RW-21)** (`DayAvailabilityModal`, order in `dayPanel.ts`): the subtitle counts viable and confirmed campaigns; then **your answer**, the **confirmed** sessions unfolded, the campaigns that need you (the ones you run, whatever they read, then viable and T; the first unfolded when nothing is confirmed), «Otras campañas (n)» folded (N and B ones you only play) and other people's sessions. A card lists «player · character», tags «Opcional» / «Siempre opcional», and for its master
  «necesitas X de Y»; «Confirmar partida» on a viable day, «Forzar partida» in the ⋯ otherwise, and «Ver campaña». A confirmed card shows the seal instead of the state, start – end, «Juegan N · … dijo que no · … no ha respondido», and the attendee list folded («Gestionar asistentes» / «Ver asistentes»)
- "Mi disponibilidad" (`/availability`) lists upcoming eligible days to answer in a row, **one row per day grouped by weekend or holiday** (RW-22): the short date, «Ya juegas VK» when that applies, and the four answers (word under icon; unchosen buttons keep the ring and icon in the state colour, with a bold muted word). Tabs «Pendientes (n)» / «Todas»; in Pendientes an answered row says «Respondido», folds away and the toast («Sábado 5: Sí. Quedan 11.») can undo it. By default it shows at least 16 eligible days through the end of that month (about two months). Each user can widen it to 3, 4, 6 or 12 months (the current month included) with its "Mostrar" select, saved on their profile (`User.availabilityHorizonMonths`). The choice only adds days: the list never shows less than the default
- **Calendar feed**: `/profile` lets each user generate a personal iCalendar subscription URL (`/api/calendar/<token>.ics`) listing the active confirmed sessions they attend (last 90 days onwards) plus the monthly "REVISAR CALENDARIO ROL" reminder. Generated from the database on every request; the token (`User.calendarFeedToken`) can be regenerated, and a disabled account's feed answers 404. There is no Google Calendar integration
- Status colors: green (S — all needed confirmed), blue (O — all needed can play, someone online), red (N — someone needed cannot), amber (T — pending/no response), slate-violet (B — someone already plays another campaign's session)
- **Colour never travels alone**: every state carries an icon (`StatusIcon`: S tick, O screen, T question mark, N cross, B hourglass, unanswered dashed ring) next to its text or tag — calendar indicators, legend, pills, answer buttons, filters, warnings. The viability filter marks the active chips with a tick and the inactive ones with a dashed border
- **Colour-blind mode**: `/profile` has a "Modo daltónico" select (`User.colorVision`: off, `protan`, `deutan`, `tritan` or `all` = "I don't know"; per person, no cookie). The root layout stamps the value as `data-color-vision` and `globals.css` swaps in a full palette: the S/O/T/N/B tokens of that type (so each can use the part of the colour space that person tells apart) plus, common to every mode, muted ink, borders and the brand tint, a thicker ring for today and an outline on confirmed days. Values come from an optimiser over the Machado simulations; `colorVisionPalette.test.ts` parses the stylesheet and re-checks distances (under normal vision and the tuned one; `all` under the three) and WCAG contrast. **v2 tokens (RW-06)**: `on-status` (dark text and icon on a state fill; replaces `on-fill`) over `<state>-fill` (Pergamino's fills are lightened so it reads at ≥ 5:1), `crit` / `fumble` with their `-soft` tints (gold with a star, crimson with a bolt, at least 0.05 ΔE from `t` and `n` and from each other under all four visions), `ground-ink` (text straight on the page ground), and the `wood*` set (structure only, never buttons or cards). Every palette block defines its own fills, `crit` and `fumble`; the test checks the default palette too. `scripts/design/searchStateTokens.ts` finds those values and `scripts/design/stateTokensSheet.ts` draws the review sheet the colour-blind players see before a change merges. `.btn` variants declare `--btn-fill` / `--btn-on`, so a filled button always carries the text made for its fill
- The calendar shows **every** active confirmed session of the group: the user's own campaigns' as seals on the brand, other campaigns' as muted outlined seals, plus a read-only "Otras partidas este día" section in the day modal, with name, time and players. A "Filtros" toggle hides the muted ones. Viability is still computed only for the user's own campaigns, and "Próximas partidas" (`/sessions`) lists only their own campaigns' sessions
- **Estadísticas** (`/statistics`): nav entry with three tabs — **Grupo** (everyone), **Mis campañas**
  (members only; a non-member gets a 404) and **Yo** — sharing a period selector kept in the URL
  (`?period=all|last12|<year>`). Metrics are pure functions in `src/lib/statistics/metrics.ts`
  (view-models carry numbers and keys, never text; wording lives in i18n); `statisticsService.ts` only
  loads data. A *played* session is an active one dated up to today; hours count only sessions with
  start time and duration; a day without an answer counts as `T`. Charts that compare campaigns (sessions per
  month, days between sessions, my sessions by campaign) and campaign chips use each campaign's own colour
  (`Campaign.colorSlot`), never an index computed from the creation order. A single campaign's sheet (`Mis campañas`) uses that
  campaign's colour in all its bars; the answer splits (S/O/T/N donuts) keep the state colours. Answer lead time uses
  `Availability.updatedAt`, so it is shown as approximate (≈). Metrics that point at people or that the yearly wrap will reuse are **hidden on the web, not deleted**: the busiest month, the attendance % ranking, the best month per person, the group's confirmation lead time and each member's "days with No" stay in `metrics.ts` (texts under `statistics.hidden.*`); the cancellation causes are only sent to the campaign's DMs (`getCampaignStats` returns `causes: null` to everyone else). The title is on a `WoodHeader` and a monthly bar's segment shows its campaign's tag where it fits (RW-28). Spec: `design/design_handoff_estadisticas/`
- **Próximas partidas (RW-23)** (`/sessions`, `SessionCard`, rules in `sessionCard.ts`): cards in one to three columns: short date with «En 7 días» or «En curso», campaign (badge and name link to it) with system and master, start – end, and «Juegan N:» chips (player · character) that mark only the exceptions (online, tal vez, no, sin responder). A player has **Apuntarme** / **Desapuntarme** with Undo (leaving asks first when their answer would not let them back in), or the answer buttons when the answer is what stops them; a master has «Ver quién falta»
  (attendees in a panel) and a ⋯ with manage and cancel
- **Mis campañas (RW-24)** (`campaigns/(list)`, data in `campaignListService`, wording in `campaignCard.ts`): the campaigns you run, then the ones you play, in one to three columns, and «Archivadas (n)» folded at the end. Every card is the same (no description): badge, name, «system · N jugadores» or «system · Máster · your character», and the next session or «Sin fecha» (with the viable days, for a master). The whole card opens the campaign; its only control is the ⋯
  (rolls, players, settings, delete or leave). An archived card is dashed, counts its games and wears the stamp
- **Festivos (RW-25, RW-31)** (`/holidays`): a form for one day or a range with an optional **name** (`POST /api/holidays` with `{ date, name? }` or `{ from, to, name? }`; 31 days at most; rules in `holidayRange.ts`: a **named** day or range stores every day, Friday–Sunday ones only to carry the name, an unnamed one only its Monday–Thursday days; a single Friday–Sunday needs a name, `regularPlayDay`; days already there are skipped and keep their name). The days of a range that stores two or more share a `groupId` and show as **one row** («24 – 27 dic · 4 días», name as title, «Sin nombre» if none, who added it) with a trash that removes the group (`DELETE /api/holidays/[id]?scope=group`, all or nothing, refused while a Monday–Thursday of it has an active session) and a folded «Ver los días» list where each day keeps its own trash. Upcoming rows, past ones folded. The name shows in the calendar (cell and list) and in «Mi disponibilidad».
- **Perfil (RW-26, RW-32)** (`/profile`): a wooden header (avatar, name, email, campaigns) with a pencil (`EditIdentityButton`, RW-32) that opens a `Panel` to change the **display name** (the invitation rule: 1–100 characters, `SAFE_NAME_PATTERN`, repeats allowed) and the **avatar initials** (one or two letters, blank = the name's first letter, stored uppercase in `User.initials`; never a colour); `updateIdentity` (action) → `updateUserIdentity` leaves a `[PROFILE/IDENTITY]` log line with what changed and revalidates the layout, so every screen re-reads it; `avatarInitials()` / `Avatar initials` are the one place that turns name + initials into letters, an index of pills, and the cards Preferencias (language, theme «Bosque / Pergamino», colour-blind mode as radio rows with a sample of each palette, `colorVisionSamples.ts`), Calendario («Abrir en mi app de calendario» first, copy, and ⋯ for a new link), Seguridad (change password; open sessions and «Cerrar todas…») and, for a DM, Invitaciones (RW-33: the history of everything they sent, with who joined, and a form only for invitations **without** a campaign — a campaign's are made from its Jugadores tab; the same row actions as there; no «copy» on a row, since only the link's hash is stored, so «Reenviar» makes a new link)
- **Access screens (RW-27)** (`app/(auth)/`, `components/auth/`): a wooden header (logo, motto) over one card; errors are a banner or a line under the field, with `role="alert"` and `aria-invalid`. The invitation shows who invites and to which table (only while it is pending: a dead link says nothing else), keeps the email masked and asks the password twice
- **Críticos y pifias (RW-18)**: a campaign's tab (`/campaigns/[id]/rolls`, `DiceEventsView`). There is **no global log**: `/rolls` only redirects to `/campaigns` and the navigation bar has no entry for it. **La mesa** (`TableCards`, rules in `rollsSummary.ts`): a card per selectable member, alphabetical by character or player and never by score, counting the rolls of their
  active character **plus those with no character**, with «Le sonríe» / «Le traiciona» (most frequent skill or attribute); retired and fallen characters get their own line underneath, linking to their rolls (`?characterId=`).
  **Tiradas** (`RollList`): newest first, ten to a page, a compact list on a phone and a table with the arc and a ⋯ (edit, delete with Undo) from `md`; pressing a roll opens its detail. A long label is cut with «…» in its pill; the detail panel is titled with the entry and carries the hand-written text (a Lore, a Personalizado) as its subtitle, in full. Filters by player, type and arc stay in the URL (in a panel on a phone,
  in line from `md`) and are cleared by choosing «Todos»: no chips, except for the retired or fallen character one, which has no select. There is **no «Anotar» button**: each card's counts are «+» buttons that open the form with that player and kind, and that is how a roll is logged. The form asks who → what → skill (the player's most used first), its button
  naming the roll («Anotar crítico de Shallan»); date and time stay automatic. Arcs are managed in Ajustes (deleting one confirms). **Colour never travels alone**: `DiceKindPill` uses the `crit` / `fumble` tokens, with a star and a
  solid edge for a critical and a bolt, a dashed edge and hatching for a fumble.
- **Crónica 2026** (`/cronica/2026`, opens 29-12): a yearly chronicle per player (handoff in `docs/cronica/`, local).
  Pure screen logic in `src/lib/cronica/` (ported from the handoff, tested against its reference output); the year is
  built by `buildCronicaYear` (`year.ts`, pure) from `loadStatisticsData` + `loadStatRolls`, through
  `cronicaService.buildYear` (the only database access) and served at `GET /api/cronica/2026` (own data only).
  Decisions: the year starts in the month of the group's first game (August 2026), so only later joiners "arrive
  mid-year"; rolls count all of 2026, imported ones included; archetype titles are gender-neutral (no stored gender,
  never guessed from names); archetypes are scored per metric normalised within the group (`archetypes.ts`).
  Nothing that points at someone reaches it (No answers, cancellation causes, forced sessions). Its own fonts,
  palette and CSS Module live under `src/app/cronica/` and `src/components/cronica/`; it follows neither the app
  theme nor the colour-blind modes. **Opening by date** (`opening.ts`, pure rules in `phase.ts`): closed (404 in routes,
  API and images) until `CRONICA_2026_OPENS_AT` (29-12-2026 Madrid); the **entry period** until
  `CRONICA_2026_CLOSES_AT` (1-02-2027) shows a banner on `/` and `/statistics` plus a "Crónica 2026" link beside the
  statistics title (`entryService.getCronicaEntry`: only people with a chronicle; the banner's X stores
  `User.cronicaDismissedYear`, so it stays closed on every device); afterwards the chronicle stays reachable by URL.
  It is **frozen in 2026**: `buildCronicaYear` ignores rolls of other years and memberships joined after the year,
  so nothing in 2027 can change it (and whoever joins later has none).
  **Checks that keep it honest** (CR-10): `e2e/cronica-cases.spec.ts` walks the six special cases with the handoff's
  sample players (`?demo=`) and axe on every screen; `e2e/cronica-fit.spec.ts` checks every screen fits in Spanish and
  English, and the Spanish with 30 % longer text; `contrast.test.ts` holds the handoff's contrast table;
  `never.test.ts` scans for what must never appear. `CAPTURES=1 npx playwright test e2e/cronica-captures.spec.ts`
  regenerates the side-by-side comparison with the 39 reference captures. Texture credits: `public/cronica/CREDITS.md`.
  **Shared images** (1080 × 1920): `GET /api/cronica/2026/imagen?p=N|resumen` has headless Chromium
  (`playwright-core`, installed in the Docker runner image) photograph `/cronica/2026/imagen`, the same page
  without the viewer's controls, at 405 × 720 × 8/3. The renderer (`imageRenderer.ts`) reaches the app through
  `CRONICA_RENDER_ORIGIN` (default loopback), never the request's Host, and forwards only the session cookie;
  images are cached on disk per user, screen, language and a hash of the year's data. Never Satori: it cannot draw
  the textures and stains.
- **Type, widths, radii and ground (RW-07)**: the type scale is closed to nine roles in `globals.css`
  (`text-title|section|name|card|body|ui|help|label|figure`; Tailwind's own sizes are removed from the theme and
  `typeScale.test.ts` fails on any `text-sm` or `text-[13px]`). Pages use `max-w-form` (640), `max-w-list` (800) or
  `max-w-wide` (1100) (`e2e/layout-widths.spec.ts`). Radii: `rounded-full` / `--radius-chip` for chips, tags, navigation and avatars,
  `--radius-control` (8) for pills, buttons and inputs, `--radius-card` (14) for cards, modals and wood, `--radius-cell` (2) for
  chart cells. The page ground (`papyrus.css`) is the green glow and grain in Bosque and the stains and vignette in
  Pergamino: only a big title goes straight on it, the rest on cards or floating pills (`.dm-floating-pill`), or in
  `text-ground-ink`. The default No red (`n`) is `#b8402f` in Pergamino so error text reads at 4.5:1 on cards.
- **Icons (RW-08)**: one `Icon` component (`src/components/ui/Icon.tsx`): lucide-react for the generic ones (menu, chevrons, arrows,
  ellipsis, lock, info, pencil, trash, copy, plus, minus, x, check, calendar) and DMuster's own set for what carries meaning (the five
  answers `status-s|o|t|n|b` and `status-none`, `crit`, `fumble`, `seal`, `retired`, `fallen`), all at a 1.75 stroke, decorative unless
  given a `label`. `StatusIcon` and `DiceKindIcon` are thin wrappers over it. No character is used as an icon (`iconChars.test.ts`),
  and a button that is only an icon carries an `aria-label` (`e2e/icons.spec.ts`). The Crónica's own screens keep their own.
- **Wood, runes and logo (RW-09)**: walnut is the app's structure, never content: navigation bar, screen / modal / panel headers and the
  calendar frame, never buttons or cards (`woodUsage.test.ts`). The recipe is `.dm-wood` + `.dm-groove` in `globals.css` (colours through
  `light-dark()`, textures `public/textures/*.svg`, under 10 KB in total), the pieces `Wood`, `WoodBar`, `WoodHeader`, `WoodFrame`, `Rune`
  (always `aria-hidden`; only the 18 allowed runes of `src/lib/runes.ts`, never sowilo, othala, algiz or tiwaz), `RuneDivider` and `Logo`
  (`tone="wood"` on wood: cream in Pergamino) live in `src/components/ui/`. The current nav item on wood is `[aria-current="page"]`: the brand pill
  in Bosque, a cream one in Pergamino. `/dev/wood` shows them all (development only). The favicon is `src/app/icon.svg`.
- **Buttons (RW-10)**: every button is a `Button` (`primary`, `secondary`, `danger`, `dangerSolid`, or `icon`, whose `label` the type requires), a
  `ButtonLink` (same look on a link, for navigation) or, for the answers, a `StatusChoice` (`src/components/ui/`); `buttonClass()` exists for the rare
  element that cannot be one of them. The look is the `.dm-btn` recipe in `globals.css` ("vitela": 3 % hatching every 6 px, a double inset ring, radius 8,
  **at least 44 px high**); variants only set `--ring`, `--fill` and `--ink`, and a filled button always carries `on-brand` on `brand` or the dark `on-status`
  on a `<state>-fill`, never white; hover lightens. Call sites pass layout utilities only (`flex-1`, `w-full`, `shrink-0`). `StatusChoice` shows the state's
  icon plus a short word (`availability.short.*`), keeps the full name as `aria-label`, carries `aria-pressed` and, when chosen, the state's fill; the word
  goes under the icon in a container narrower than 24 rem. The old `.btn*` classes are gone (`buttonClasses.test.ts`); the Crónica's `styles.btn` is its own.
  «Forzar» is `danger` / `dangerSolid` until RW-11 makes it a menu entry with a confirmation.
- **Menu and confirmation (RW-11)**: a destructive action never confirms inline. It is an entry of a `Menu` (the ⋯ trigger, `src/components/ui/Menu.tsx`:
  a 44 px icon button and a list in the top layer through the Popover API; destructive entries are always last, after a separator and in red; arrows,
  Home/End, Escape and Tab; focus returns to the trigger) or a standalone button/icon, and it opens a `ConfirmDialog` (`ConfirmDialog.tsx`): a native
  `<dialog>` opened with `showModal()`, a question as its title, one line with the real impact, Cancel (it has the initial focus) and the action in
  `dangerSolid`. Tab is wrapped inside it, Escape cancels (and is stopped, so the day or filters modal underneath stays open), there is no click-away, a
  failure is shown inside it and it stays open, and focus returns to whatever had it. `useConfirmAction` holds the shared open / pending / error state and
  refreshes on success. Texts live under `confirm.<action>.{title,impact,action}` and `menu.*`. Covered: delete / leave / archive campaign, remove player,
  remove holiday (it counts the answers already given that day), revoke and regenerate an invitation, cancel session (with the optional cause), force
  session (the warnings, the attendee checklist and the time are the dialog's body), regenerate the calendar link and close all sessions. Deleting an arc confirms too; `noInlineConfirm.test.ts` allows no inline confirmation (deleting a roll
  became an Undo toast in RW-12).
- **Panel and Undo toast (RW-12)**: every panel (the day, the filters, logging a roll, a character, a roll's detail) is a `Panel` (`src/components/ui/Panel.tsx`):
  a `fixed` overlay at `z-[5]`, **under the navigation bar** (the top layer is `ConfirmDialog`'s), a bottom sheet on a phone and centred from `md`, with a
  `WoodHeader`, a scrolling body, Escape / click-outside / focus return, and 150–250 ms entry animations (`dm-sheet-in`, `dm-panel-in`, `dm-fade-in`, `dm-toast-in` in
  `globals.css`; a plain 150 ms fade under `prefers-reduced-motion`). No hand-made overlay is left (`panelClasses.test.ts`).
  Quick reversible actions do not ask, they say so and offer **Deshacer**: answering a day, joining or leaving a session (a DM adding or removing an attendee too) and
  logging a roll. `ToastProvider` (mounted in `(app)/layout.tsx`, `src/components/ui/toast/`) hosts the one `role="status"` region; `ToastController` is the pure state machine
  (tested in node): **one toast at a time** (a new one ends the current one), ~5 s, paused on hover, focus and while the tab is hidden, `pagehide` ends it. `show({ message, onUndo,
  onExpire })`: `onUndo` takes the action back on the server and `onExpire` runs only when the toast ends without Undo. **Deleting a roll is deferred**: the row hides
  (`useHiddenIds`, a `data-deleted` marker the list item hides on) and the `DELETE` is sent (`keepalive`) in `onExpire`, so Undo only cancels. Since RW-12 any member may remove
  **themselves** from a session (`canRemoveAttendee({ actorIsSelf })`), which is what undoing a self-join needs and what RW-23's «Desapuntarme» will use.
- **Shared kit (RW-13)**, all in `src/components/ui/` and shown in `/dev/kit` (development only): compose these, do not hand-build a circle of initials, a switch,
  a stepper, an empty card, a pulsing block or a segmented bar. `CampaignBadge` (`shape="circle"` 40 px with a 2 px ring over a 35 % tint, or `"pill"` with a dot of the colour,
  optionally a state `status` icon; decorative unless `labelled`; the circle's tag is held to 4.5:1 by `campaignBadgeContrast.test.ts`), `Avatar` (initial on `brand-soft`,
  never a chosen colour), `CharacterName` (`context="table"`: character first, «PNJ» for a DM; `"organisation"`: player first; retired / fallen get their own icon + a
  screen-reader word), `CompactRow` (an `<li>` of leading · text · labels · action, with `below` for extra controls), `SessionSeal` (the own `seal` icon + word + time, `compact` for
  a crowded header), `Switch` (a native `<input type="checkbox" role="switch">`, so it submits in a form and works with Space; visible label, a tick in the thumb), `Stepper`
  (− / + around «4 de 7», one semantic: buttons + a polite `<output>`; 0 means «sin mínimo» in the requirements form), `AutoTextarea`, `InfoTip` (a ⓘ button + a popover, folds on a second
  press like `Menu`), `Tabs` (route links, current one underlined and `aria-current`, `preserveParams` carries `?period=`; under a `<Suspense>`), `SegmentedControl` (links with `href`,
  toggle buttons with `onChange`, or form submits with `name`; the active segment is filled **and** ticked, the tick `aria-hidden` and its room reserved), `EmptyState` (dashed card, one of
  our four illustrations: rune, dice, map, scroll; a chronicler's phrase and one action or your own controls) and `Skeleton` / `SkeletonGroup` (`motion-safe` pulse, announced once). The pieces
  they replaced are gone and `uiKit.test.ts` checks that each is imported by a real screen.
- **Wooden navigation bar (RW-14)** (`src/components/nav/`): `NavBar` (server) is a `WoodBar` inside a sticky `z-10` wrapper, over the `Panel` overlay's `z-[5]`. **From `xl` (1280 px)**
  four destinations (Calendario, Próximas partidas, Mi disponibilidad, Campañas; `NavLinks`, one line each, 44 px, `wood-muted`; the current one takes the
  `[aria-current="page"]` pill of `globals.css`) sit in a row and the logo is `BrandMark`. **The ☰ (`NavMenu`, `MenuToggleIcon`) is at every width**, at the right end, with a wooden
  dropdown: Estadísticas (not used often enough for the bar), Gestionar festivos (only for a DM of some campaign), Perfil and logout; below `xl` it also lists the four main
  destinations. Below `xl` its button carries the counter. The counter
  (`PendingBadge`, amber `t-fill` with `on-status`, `99+` cap, words for screen readers: «N días por responder», also in the ☰'s name) is `getPendingDayCount`
  (`availabilityService.ts`): the same list `/availability` builds, so it **is** the Pendientes tab; answering a day calls `router.refresh()` so it follows. **The runes**
  (`src/lib/brandMark.ts`): the hexagon turns once per **6 s** and the rune in its centre changes every 60° (dagaz → fehu → raidho → kenaz → gebo → ingwaz, ending on the logo's rune); `spin-hex`
  and `rune-cycle` last the same 6 s and start with the same class; `BrandMark` turns the first time ~4 s after load, then rests a random 5–10 s, never with the tab hidden (it puts the lap off)
  and never with `prefers-reduced-motion`, which keeps dagaz still (`brandMark.test.ts` pins all of it). Wood is structure only: the bar and its panel, never buttons or cards.
- **Final pass (RW-35)**: **the fade under the navigation bar** is a fixed copy of the page ground (`.dm-nav-fade`, `papyrus.css`, rendered by `(app)/layout.tsx`) masked so it is opaque down to the bar's bottom edge (`--nav-bottom`: 60 px, 72 px from `xl`; `globals.css`) and clears over `--nav-fade` (24 px) below it: what scrolls up melts into the ground before it passes the bar, in both themes, with no scroll code (composited once, like the ground). `:root:has([data-nav-fade])` sets `scroll-padding-top` past the fade, so anchors and keyboard focus never land under it. Pages keep `py-6` at least on top so nothing at rest is under the gradient; `e2e/nav-fade.spec.ts` pins the geometry against the real bar, focus and anchors, and that no page content shows in the band. **Text on the bare ground** (no card, pill or wood under it) is never `ink-muted` or `brand`: use `text-ground-ink` (`e2e/ground-text.spec.ts` walks every screen in Pergamino and in each colour-blind mode, and checks its own detector). **Accessibility**: `axe.spec.ts` covers the main screens and the others (holidays, new campaign, one campaign's tabs and its statistics) for Paola and Ana in both themes, and `axe-color-vision.spec.ts` re-checks colour contrast on every screen under protan, deutan, tritan and all; no violation is waived. `npm run shots -- --all --modes --scrolled` captures every route in both themes, the three simulations, the four modes in Pergamino and the scrolled viewport into `artifacts/shots/rw35/`. **Wording**: names next to a No are said neutrally («Paola no puede», «Ana aún no ha respondido»), helps are one line.
- **Campaign detail (RW-15)** (`/campaigns/[id]`): the layout shows «← Campañas», `CampaignHeader` (wood: badge, name, «system · DM(s) · N players», built by `campaignSubtitle`, and `ArchivedSeal`) and
  route `Tabs`: **Resumen**, **Jugadores** (any member; a DM of a live campaign manages, everyone else reads; see below), **Críticos y pifias** and **Ajustes** (DMs only,
  404 for the rest: form, arcs, danger zone). `/edit` redirects to `/settings`. The layout is not re-run between tabs, so **each page checks the viewer itself**; non-members get 404. The page is
  `max-w-wide` and the tab content fills it: from `lg`, Jugadores is a card per person two to a row, all the same height, with the DM's marked by a brand tint and a thicker edge (`CompactRow highlight`) and Ajustes two columns (details | arcs, danger zone). In Mis campañas the archived ones get a third column. **An archived campaign is read-only in the interface only** (the API is unchanged): no player, character or settings
  controls (Ajustes keeps only the danger zone), and its log offers no logging, editing or deleting anywhere (`DiceEventCampaignContext.archived`).
- **Campaign form and danger zone (RW-19)**: one `CampaignForm` creates (`/campaigns/new`, wooden header) and edits (Ajustes), with a large preview of the badge. When creating, the tag is suggested from the name (`suggestTag`, `campaignTag.ts`) until
  typed by hand, the first free colour comes chosen (taken ones are dimmed and show their holder's tag) and a system **or «Sin sistema»** must be chosen (the form's rule; the API still accepts none). With entries logged the system is a locked, read-only
  field. `colorTaken` and the system errors show by their field. Creating goes to `…/players?invite=1`, with the invite panel open; saving an edit stays on Ajustes with a «Cambios guardados» toast. `DangerZone` (Ajustes): archive / unarchive, delete and,
  **only when there is another DM**, leave; delete and leave end on `/campaigns`.
- **Campaign summary (RW-16)** (`campaigns/[id]/page.tsx`, data in `campaignSummaryService`, rules in `campaignSummary.ts`): **Próxima partida** (seal, date, start – end, «En N días», who plays / said no / has not answered) or, with no date,
  the viable days **from today to the end of next month** (six, then «y N más»), each linking to its month; **Tu personaje** (players); **La campaña** (description and figures: games, hours, then average attendance and rhythm for the DM or your own
  attendance for a player, and «Ver estadísticas»); and from `lg` **En la mesa** (DM first, optional tags, the requirements line). **One main action at most** (`primaryAction`): add players (DM, empty table), «Apuntarme» (whoever can still join), «Ver días
  viables» (DM with no date), otherwise none; an archived campaign has no next-session card and nothing to press.
- **Players tab (RW-17)** (`campaigns/[id]/players/page.tsx`): **Próxima partida** (`RequirementsCard`: «Necesitas a X de Y jugadores · mínimo Z», until when, the minimum on a `Stepper` that saves itself ~0.6 s after the last tap, «Restablecer») and **En la mesa**
  (DMs first). Each player has one `AttendanceSelect`: **Imprescindible · Opcional esta vez · Siempre opcional**, plus **Imprescindible esta vez** only for someone always optional (`attendanceOf`; saved by `setPlayerAttendance`, which keeps the "at least one not always
  optional" rule and closes the window when the choice brings back the default). The ⋯ (not on your own row) holds the character actions, **Hacer máster / Hacer jugador** and Quitar. `changeMemberRole` never lets the last DM step down; promoting a player
  **retires their active character**, clears their optional flags and lowers a minimum that no longer fits. «Invitar a la mesa» (the one main action) opens a panel with two parts: «Ya tienen cuenta» (the registered users not in the campaign, one tap adds them) and «Invitar con un enlace» (RW-33: email + role → an invitation that carries the campaign, its one-time link with «Copiar»). A DM of a live campaign also gets an **Invitaciones** card below the table (`InvitationList`: pending first with «Reenviar» / «Cancelar invitación» in the ⋯, both confirming; accepted ones folded with «Aceptada · name»; expired or cancelled folded). `PUT …/players` takes `{ userId, attendance }` or
  `{ userId, role }`.
- **Installable (RW-29)**: `src/app/manifest.ts` makes it a PWA (`standalone`, start `/`, walnut `#2c2519` as theme and background, icons 192 / 512 / maskable 512 and the iOS
  touch icon from `public/icons/`); `viewport.themeColor` follows the theme. `proxy.ts` leaves `/manifest.webmanifest` public. There is **no service worker**: no offline mode, no notifications.
- **Companion fairy (FA-01)** (`src/components/fairy/`, rules in `src/lib/fairy/`): an original pixel-art will-o'-the-wisp (16 × 16 art in `sprite.ts`, drawn as merged `<rect>`
  runs with an outline traced automatically; three wing poses flapped by CSS, slow at rest and fast in flight; colours `--color-fairy-*`, the same in every colour-blind mode, checked
  on both grounds by `sprite.test.ts`) that lives on every `(app)` screen for whoever has `User.fairyEnabled` (the «Hada acompañante» switch in Preferencias, on by default). She
  flies between **perches**, elements marked `data-fairy-perch="<name>"` (+ optional `data-fairy-perch-side`: `top`, `top-left`, `top-right` on the top edge, or `start` / `end`
  beside it, level with it; and `data-fairy-perch-at`, 0–1 along that edge): beside the wordmark (`logo`, `end`, inside `[data-fairy-nav]`; the desktop links keep `ml-10` for her),
  the calendar's `WoodFrame` (`fairyPerch`), above the seals of a calendar day with sessions, the two cards of the summary strip, every screen's `h1` `WoodHeader` (`page-header`: on the
  wood left of its rune, above its top-left corner without one) and the session, campaign and profile cards. She always sits **outside** the element, never over its text, and only on
  perches clear of the bar and its fade. The decisions are pure (`fairyBrain.ts` `nextIntent`: never the same perch twice
  in a row; a fine pointer is sometimes followed, never on touch; sometimes she **wanders** freely for 6–14 s, chasing a point that drifts on slow random sines (`makeWander`),
  so not every flight is A to B; a Panel or dialog sends her to the logo; reduced motion seats her on the logo without flying) and `fairyEngine.ts`
  only measures, animates (`translate3d`, one rAF loop only while moving) and listens. A press on her body (the only part that takes the pointer) shoos her for 2–4 minutes. She is
  `aria-hidden` at `z-index: 15` (over the bar, under the ☰ menu and toasts). `e2e/seed.ts` turns her off for every account; `e2e/fairy.spec.ts` turns her on for David. `/dev/fairy`
  (development only) shows the poses and forces each behaviour.
- **Nat's announcements (FA-02)**: the fairy is **Nat** (Nathaira Veinnatura, Primera de su Nombre…; `fairy.name` / `fairy.fullName`, never repeated in texts: they nest `$t(fairy.name)`;
  the name comes from the natural 20, her gold is the crit colour, and she arrives in DMuster's first year). She announces new features **one bubble at a time**. The catalogue is **code**:
  `src/lib/fairy/announcements.ts` (`key`, `publishedAt`, `audience` `all` = people already here when it shipped / `newcomers` = accounts created on or after it, `ignoresJoinDate`,
  `route` + `perch` where she explains it, `href` for «Ver», `condition` checked by the server, today `cronica2026` = `getCronicaEntry().link`), texts in `fairy.news.<key>.{title,body,cta}` (a blank line in `body` starts a paragraph);
  `pendingAnnouncements` (pure) decides, `announcementService.getPendingAnnouncements` loads (`User.createdAt`, `AnnouncementSeen`), the `(app)` layout passes the keys to `<Fairy>`
  (none when she is switched off: there is no other way to see them, a known limitation). With news she shows a pixel «!», goes to the news perch when its screen is open (the logo
  otherwise) and **waits**: no wandering or chasing (`nextIntent` with `news`). Her body becomes a real `<button>` («Nat tiene una novedad», reachable with Tab) that opens `FairyBubble`
  (a `popover="manual"` non-modal dialog placed by hand like `Menu`, pixel tail, «1 de 4» beside the title when she brought several: its place in the list the page loaded): «Ver» and «Entendido» mark it read (`readAnnouncement` action, optimistic, error toast), «Ahora no» / ✕ /
  Escape put it off for the browser session (`sessionStorage`). **To announce something**: add an entry at the end of the catalogue and its texts in both locale files (a test checks them).
- **Nat's voice**: before writing **any** of Nat's texts (announcements, remarks, anything new she says), read `src/lib/fairy/NAT.md`: who she is, her voice, and the rules
  (no gender for anyone but her, fumbles blame the dice, never point at someone, no emojis, 140 characters a remark, es and en together).
- **Nat's remarks (FA-03)** (`src/lib/fairy/quips.ts`, `FairyQuip.tsx`): while a `Panel` is open she sits on its wooden header, left of the ✕ (perch `panel`, room made by
  `.dm-fairy-seat` only while she is on the page; an overlay perch only has to clear the bar, not its fade). When an action succeeds its component calls `natSays(event, params)`
  (a window event; with her off nobody listens) and she says one of its 3–4 lines (`fairy.quips.<event>.<n>`, `QUIP_LINE_COUNTS`) at random, **every time but never the one she
  said last**, in a small `aria-hidden`, pointer-transparent bubble for 3.5–8 s while she is held still. A line that says she does something does it (`QUIP_LINE_ACTIONS`:
  `lap` = a loop flown by `engine.lap()`, `glow` / `bow` = CSS on `data-act`; nothing moves under reduced motion; NAT.md rule 10). Events: session confirmed / forced / cancelled, critical / fumble logged,
  character created / retired / fallen (edits say nothing). Not while her news bubble is open or she is away. To add one: the event in `QUIP_EVENTS` and `QUIP_LINE_COUNTS`, its
  lines in both locale files (`quips.test.ts` checks counts, length, parameters, no emoji), and `natSays` where the action succeeds. `/dev/fairy` has a button per event.
- **Design reference**: the authoritative visual spec lives in `design/README.md` and `design/screenshots/` (local, gitignored — a Claude design handoff). Follow it for layout, tokens, and flows

## 6. Conventions

### Language
All code, comments, and commit messages are written in **English**.

### Naming
| Target | Convention | Example |
|---|---|---|
| Variables / functions | `camelCase` | `getUserAvailability` |
| Components / classes / types | `PascalCase` | `CalendarView`, `UserRole` |
| Constants | `UPPER_SNAKE_CASE` | `DEFAULT_LOCALE` |
| Component files | `PascalCase.tsx` | `CalendarView.tsx` |
| Utility / service files | `camelCase.ts` | `campaignService.ts` |

### JSDoc
Every function with non-trivial logic must have a JSDoc block before it:

```typescript
/**
 * Converts a numeric column index to its corresponding spreadsheet-style
 * letter notation. Supports multi-letter columns (AA, AB...).
 * Example: 1 -> 'A', 28 -> 'AB'.
 *
 * @param {number} column - Numeric column index (1-based).
 * @returns {string} Letter(s) corresponding to the column.
 */
```

Format: one-line description → optional detail/examples → `@param` per argument → `@returns` → `@throws` if applicable.
Do not document trivial getters or constructors with no logic.

### Folder structure

```
src/
  app/          # Routes and pages (Next.js App Router)
  components/   # React components
  lib/          # Utilities and services
  types/        # TypeScript type definitions
  i18n/         # i18next config and locale files
    locales/
      es.json
      en.json
prisma/         # Schema and migrations
```

### API routes
- Follow REST conventions: `GET`, `POST`, `PUT`, `DELETE`
- Validate request bodies with **Zod** before processing
- Consistent response format: `{ data: ... }` on success, `{ error: "..." }` on failure
- Semantic HTTP status codes: 200, 201, 400, 401, 403, 404, 500
- Verify authentication and authorization at the top of every protected handler

### i18n
- Locale files: `src/i18n/locales/es.json` and `en.json`
- Keys use dot notation grouped by feature: `"calendar.title"`, `"campaign.createButton"`
- Never hardcode user-visible text in components — always use `t("key")`
- Default language: Spanish (`es`); users can change it in their profile
- When adding any new text, update **both** locale files simultaneously

### Commits
Follow **Conventional Commits**: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `style:`, `test:`.
Messages must be concise, imperative, and lowercase.
Never do commits, theyu will always be done by the developer, only give the conventional commit.

### Error handling
- Use `try/catch` with descriptive messages that identify the origin and cause
- Log the full error (with stack) on the server with a `[MODULE/ACTION]` prefix
- Send only a safe, non-internal message to the client
- Never fail silently on the client — always show user feedback

### Environment variables
- `.env` — local secrets, listed in `.gitignore`, never committed
- `.env.example` — committed template with all keys and comments, no real values
- Validate all env vars with a Zod schema at app startup to fail fast on misconfiguration

## 7. Reference Data

Current group data — use for tests and as a mental model of the real group. It is **not**
seeded: `prisma/seed.ts` only bootstraps an empty database with one user as DM of one campaign,
all values read from the `SEED_*` env vars (no personal data in the repo). That user invites
everyone else from `/profile`.

**Players** and the campaigns they belong to (referenced by campaign key):

| Player | Campaigns |
|---|---|
| cgoob | academia, orden, cyberPunk, poulard, fishing, starWars, chicasMagicas, verkko |
| sergio | academia, orden, cyberPunk, vampiro, verkko |
| salgado | orden, cyberPunk |
| paola | academia, orden, cyberPunk, poulard, fishing, starWars, chicasMagicas, vampiro, verkko |
| tucho | academia, orden, poulard, fishing, starWars, chicasMagicas |
| david | academia, orden, cyberPunk, poulard, fishing, starWars, chicasMagicas, vampiro, verkko |
| adri | academia, orden, cyberPunk, poulard, fishing, starWars, chicasMagicas, vampiro, verkko |
| patri | academia, orden, cyberPunk, poulard, starWars, chicasMagicas, vampiro, verkko |
| ana | poulard, vampiro |

**Campaigns** (9 total) with their 2-letter `tag`:

| Key | Tag |  | Key | Tag |
|---|---|---|---|---|
| `academia` | AC |  | `starWars` | SW |
| `orden` | OR |  | `chicasMagicas` | CM |
| `cyberPunk` | CP |  | `vampiro` | VA |
| `poulard` | PO |  | `verkko` | VE |
| `fishing` | FI |  | | |

**Holidays** (extra weekday-eligible dates): `2026-07-15`, `2026-08-06`.
