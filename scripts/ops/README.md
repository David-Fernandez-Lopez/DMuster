# Operational scripts

Maintenance procedures that have no home in the application: things it cannot
do about itself (there is no password-change screen, no session management, no
backup routine) and things that belong to the deployment rather than the code.

Everything here runs against the **running compose stack**. The database has no
published port — `db` only resolves on the compose network — so no script talks
to MySQL from the host; they all go through `docker compose exec`.

All scripts default to a **dry run** or ask for confirmation. None of them
writes anything until explicitly told to.

## The scripts

| Script | What it does |
|---|---|
| `backup-db.sh` | Timestamped, gzipped `mysqldump` of the whole database into `~/dmuster-backups`. Verifies the dump completed before accepting it |
| `restore-db.sh` | Restores one of those dumps, after showing the row counts it is about to replace |
| `purge-expired-sessions.sh` | Deletes `sessions` rows whose `expires` is already past. Auth.js never prunes them |
| `rotate-secrets.sh` | Generates a fresh `AUTH_SECRET` value to paste into `.env` |
| `rotatePasswords.ts` | Gives every account a fresh random password with its own bcrypt salt |
| `disableAccount.ts` | Revokes (or restores) one account's access and ends its sessions |
| `importDiceEvents.ts` | One-off import of the critical/fumble history from the Excel export, through an explicit name mapping (see below) |

The shell scripts are always run through `bash` (`bash scripts/ops/backup-db.sh`), never as
`./script`: their execute bit is not kept reliably by every git client (GitHub Desktop on Windows
drops it), so nothing here depends on it.

## Order, and what depends on what

Run in this order. Steps 3–5 have a hard prerequisite spelled out below.

1. **Back up.** Nothing else should happen before there is a way back.

   ```bash
   bash scripts/ops/backup-db.sh
   ```

   Do this once with a restore too, against a throwaway database, so the dumps
   are known to be usable rather than merely present.

2. **Check the network exposure.** The database port is no longer published
   (`docker-compose.yml` has no `ports:` on `db`) — confirm that is still true,
   and that the port 3000 the app publishes is reachable only from where it
   should be:

   ```bash
   docker compose ps           # db must show no host port mapping
   ```

   The Windows firewall on the host is a separate matter and is not scriptable
   from here: re-enable it for the active profile, since it currently leaves
   the app open to the whole LAN.

3. **Give every account its own password.**

   ```bash
   docker compose exec app npx tsx scripts/ops/rotatePasswords.ts           # report
   docker compose exec app npx tsx scripts/ops/rotatePasswords.ts --apply   # rotate
   ```

   The script reports how many *distinct* password hashes exist before and
   after, which is the direct measure of the problem it solves.

4. **Rotate the secrets.**

   ```bash
   bash scripts/ops/rotate-secrets.sh
   ```

5. **Purge the stale sessions.**

   ```bash
   bash scripts/ops/purge-expired-sessions.sh           # counts
   bash scripts/ops/purge-expired-sessions.sh --apply   # delete
   ```

## Taking someone's access away

Not part of the sequence above — this is what to reach for when an account is
compromised, or when someone leaves.

```bash
docker compose exec app npx tsx scripts/ops/disableAccount.ts                              # who exists, and their session counts
docker compose exec app npx tsx scripts/ops/disableAccount.ts --email=a@b --apply          # revoke
docker compose exec app npx tsx scripts/ops/disableAccount.ts --email=a@b --enable --apply # restore
```

It sets `User.disabledAt` and deletes that user's sessions. Both halves are
needed: the flag stops new sign-ins, but a session already open is resolved from
its own row and never consults the user's state, so it would keep working.

**It does not delete the row, and cannot.** Six foreign keys reference a user
with `Restrict` — campaigns and holidays created, sessions confirmed and
cancelled, invitations sent and accepted — so anyone who has used the app is
undeletable.

**Disabling also cuts off their calendar feed.** The subscription URL stops
answering (404) the moment the account is disabled, so a calendar app that was
subscribed stops receiving sessions on its next refresh. Re-enabling the
account brings the same URL back.

A person acting on their own account does not need any of this: `/profile` now
offers a password change and "close all sessions", both of which end every
session they hold.

### ⚠ Prerequisite for steps 3 (with `--end-sessions`), 4 and 5

**The `/login` redirect fix must be deployed first.**

Today the route proxy bounces anyone holding a session *cookie* away from
`/login` without checking whether the session still exists. Any operation that
invalidates live cookies therefore traps every user in a redirect loop between
`/` and `/login`, with no way back in short of clearing the cookie by hand on
each device.

### ⚠ Unverified: does rotating `AUTH_SECRET` invalidate live cookies?

Not established for this setup. Sessions resolve against a database row rather
than a signed JWT, so the answer is not obvious either way. `rotate-secrets.sh`
describes the test: rotate with a throwaway account logged in and see whether it
survives. Do that before rotating for real.

## Where the dumps go, and why not here

**A dump is the whole credential store**, in the clear: every password hash,
every live session token — which *is* the credential, no password needed — and
the calendar-feed tokens, each of which is the secret in someone's
subscription URL and lets whoever holds it read that person's sessions.

So `backup-db.sh` writes to `~/dmuster-backups` (override with
`$DMUSTER_BACKUP_DIR` or a first argument), owner-only, in a `0700` directory.
It deliberately does **not** write inside the repository:

- the repo tree is bind-mounted into the `app` container as `.:/app`, and that
  container runs as root, so a dump kept here would be reachable from a
  compromise of the application itself;
- the repository has a public remote, and `.gitignore` is a weak fence — one
  `git add -f`, one editor that indexes the folder, one copy of the project
  directory onto a USB stick, and the whole thing has left the building.

The script warns if you point it at a path inside the repository anyway.

## Is it safe to publish these scripts?

Yes. None of them contains a credential — passwords are read from the
containers' own environment and passed through `MYSQL_PWD` so they never reach
`argv`. And every one of them requires access to the Docker daemon, which is
already equivalent to root on the host: anyone who can run these could equally
`docker run -v /:/host` and read `.env` and the database volume directly.
`docker-compose.yml` already documents the same access path in a comment.

What must never be published is their **output**.

## Importing the critical/fumble history

`importDiceEvents.ts` loads the Excel export (player → campaign → critico/pifia)
into the log. It guesses nothing: copy `diceEvents.mapping.example.json` to a
`*.mapping.json` file (git-ignored, it holds real names) and list every campaign
and player of the export — `null` skips one on purpose. Anything unmapped, a
player who is not a member of the campaign, a bad date or time, or a repeated
cell is reported as **blocking** and nothing is written.

```bash
docker compose cp history.json app:/tmp/history.json
docker compose cp dice-events.mapping.json app:/tmp/dice-events.mapping.json
docker compose exec app npx tsx scripts/ops/importDiceEvents.ts \
  --file=/tmp/history.json --mapping=/tmp/dice-events.mapping.json            # report
docker compose exec app npx tsx scripts/ops/importDiceEvents.ts \
  --file=/tmp/history.json --mapping=/tmp/dice-events.mapping.json --apply    # write
```

The campaigns it imports into must already have a **role system**, and that
system's catalogue must be loaded (`npm run catalog:sync`): the `skills` section
maps each Excel text to a catalogue **key** (`"WILL": "WILL"`, `"PERCEPCIÓN":
"PERCEPTION"`, `"DYING": "DYING"`), and a `"LORE: GUILD"` splits on its own into the
Lore entry plus the detail. A text that means something else in another system
gets a per-campaign adjustment, which wins over `skills` for that campaign only:
`"campaignSkills": { "Puente X": { "ATAQUE": "LIGHT_WEAPONRY" } }` (Stormlight has
no `ATTACK`). A rare text goes to "Personalizado" with an explicit
detail: `"FUERZA": "CUSTOM_SKILL: FUERZA"` (an entry that requires a detail, or
takes none, is checked). The report lists the problems, what would be written
per campaign, the arcs it would create, what is skipped, the **Excel texts still
to map** with their counts (use that list to complete `skills`) and the catalogue
entries used. Order: migrate → catalogue sync → assign a system to each campaign →
import. Back up first
(`backup-db.sh`). Re-running is safe: each row is keyed by its Excel cell and
rows already stored are left alone.


### Pointing the mapping at ids, and assigning systems with SQL

The mapping's `campaigns`, `players` and `importedBy` take an **id**, an email or a name, and an exact id wins, so
production can avoid names altogether (they can repeat or change; ids cannot). Read-only queries to get them:

```sql
-- Campaigns: id, name, tag and current system
SELECT id, name, tag, systemId FROM campaigns ORDER BY name;

-- Players
SELECT id, name, email, disabledAt IS NOT NULL AS disabled FROM users ORDER BY name;

-- Memberships: each Excel player must belong to their campaign
SELECT c.name AS campaign, u.name AS player, cp.role
FROM campaign_players cp
JOIN campaigns c ON c.id = cp.campaignId
JOIN users u ON u.id = cp.userId
ORDER BY c.name, u.name;

-- Systems (after `npm run catalog:sync`)
SELECT id, `key`, name, active FROM role_systems;

-- Mapping lines ready to paste (campaigns, then players)
SELECT CONCAT('    "', name, '": "', id, '",') AS mapping_line FROM campaigns ORDER BY name;
SELECT CONCAT('    "', name, '": "', id, '",') AS mapping_line FROM users ORDER BY name;
```

The mapping lines come out as `"name-in-the-app": "id"`: use the id as the **value** and put the Excel's own name
on the left. Assign the systems by `key`, which is stable across environments, instead of pasting a system id:

```sql
UPDATE campaigns
SET systemId = (SELECT id FROM role_systems WHERE `key` = 'pathfinder-2e')
WHERE id IN ('<Orden id>', '<Academia id>', '<Verkko id>', '<Fishing id>');

UPDATE campaigns
SET systemId = (SELECT id FROM role_systems WHERE `key` = 'stormlight-rpg')
WHERE id = '<Puente X id>';

-- Check
SELECT c.name, s.`key` FROM campaigns c LEFT JOIN role_systems s ON s.id = c.systemId ORDER BY c.name;
```

Only do this while the campaigns have no entries yet (the app refuses to change a system afterwards). Players
missing from a campaign are added from the app (`/campaigns/<id>/players`), not by SQL.
