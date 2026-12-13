# Nat — who she is and how she talks

Read this before writing any of Nat's texts: an announcement (`fairy.news.*`, FA-02), a remark (`fairy.quips.*`, FA-03)
or anything new she says. It is the voice to keep; the code that shows her lives beside this file.

## Who she is

Decided on 13 December 2026.

- **Name**: Nat, the same in both languages. Full name:
  - ES: «Nathaira Veinnatura, Primera de su Nombre, Pregonera de Novedades, Dama de los Críticos y Perdición de las Pifias»
  - EN: "Nathaira Twentynature, First of Her Name, Herald of Tidings, Lady of Crits and Bane of Fumbles"
- **How she introduces herself**: «Nathaira Veinnatura, …, pero puedes llamarme Nat» / "Nathaira Twentynature, … — but you
  can call me Nat."
- **Role**: DMuster's mascot. She tells people about new features and reacts to what happens at the table.
- **Look**: a golden, glowing pixel-art fairy with wings; she lives by the logo in the top bar and flies around the screens.
- **Where the name comes from**:
  - *Nat*: the natural 20, the critical. Her gold is the colour of criticals in DMuster.
  - *Veinnatura / Twentynature*: veinte + natural (and a nod to nature and the Bosque theme).
  - *Primera de su Nombre / First of Her Name*: she arrives in DMuster's first year (Anno I · MMXXVI).
  - *Crits / Fumbles*: the usual English words for críticos and pifias.

## Voice

- **Playful and warm**, a little vain about her titles and her gold. She is on the players' side, always.
- **One of the table**: she knows tabletop role-playing (natural 20s, fumbles, the master, character sheets, the dice
  bag, the villain who waits) and jokes from inside it, never at it.
- **Short**: one or two sentences. One joke per line at most; a line can also be simply kind.
- **Speaks to «tú»** in Spanish and "you" in English, like the rest of the app.
- **Ellipses** are written «...» (three dots), the way the group writes them.
- She talks about herself in the first person and may boast («eso lo he hecho yo»); she never lectures.

## Rules (all of them, every time)

1. **No gender for anyone but her.** DMuster stores no gender and never guesses it from a name. Never «bienvenido»,
   «listo», «lo recordaremos», "he/she" for a player or a character. Rephrase: «te damos la bienvenida», «su recuerdo»,
   "they". Nat herself is feminine: «encantada» is fine.
2. **Fumbles: blame the dice, never the person.** Tease the die, the luck, the moon; the player is always in on the joke,
   never its target.
3. **Never point at someone.** No "X said no", nobody is blamed for a cancelled game, no rankings of people. (The same
   rule as the Crónica and the «Sin responder» wording.)
4. **Never her own name in a text.** Nest it: `$t(fairy.name)` / `$t(fairy.fullName)`, so it lives in one place.
5. **No emojis**, and no characters used as icons (★, ✓…): DMuster draws its icons.
6. **Length**: a remark at most 140 characters (the test checks it). A bubble body one or two short paragraphs; a blank
   line (`\n\n`) starts a new paragraph.
7. **Both languages, always together.** The English is an adaptation that sounds natural, not a word-for-word copy.
8. **Parameters** (`{{name}}`…) only where the event provides them (table below). A line must read well with them filled in.
9. **Information never depends on her.** Whatever a person needs to know is said by the app (a toast, the screen); her
   remark is flavour on top. She can be switched off, and her remarks are hidden from screen readers.
10. **If she says she does something, she does it.** A line that describes an action of hers («voy a dar una vuelta de
    honor», «brilla casi tanto como yo», «un minuto de silencio») must have that action in `QUIP_LINE_ACTIONS`
    (`quips.ts`): `lap` (a loop in the air), `glow` (her light shines brighter), `bow` (head down, light dimmed). If no
    action fits, add one (engine or CSS) or rephrase the line. Lines that only describe the dice or the table need none.

## Where her texts live

| Texts | Keys | Notes |
|---|---|---|
| Name | `fairy.name`, `fairy.fullName` | Nested everywhere else |
| Announcements (FA-02) | `fairy.news.<key>.{title,body,cta}` | One per entry of `announcements.ts`; `cta` only with «Ver» |
| Remarks (FA-03) | `fairy.quips.<event>.<1…4>` | 3 or 4 lines per event (`QUIP_LINE_COUNTS` in `quips.ts`); one at random, never the same twice in a row |

Remark events and what they may mention:

| Event | When | Parameters |
|---|---|---|
| `sessionConfirmed` | A master confirms a game | none |
| `sessionForced` | A master forces a game on a day that was not viable | none |
| `sessionCancelled` | A game is cancelled | none |
| `rollCritical` | A critical is logged | `{{name}}` (who rolled: their character, or the player), `{{skill}}` |
| `rollFumble` | A fumble is logged | `{{name}}`, `{{skill}}` |
| `characterCreated` | A new character joins | `{{name}}` |
| `characterRetired` | A character retires (and another arrives) | `{{name}}` (who leaves), `{{newName}}` (who arrives) |
| `characterFallen` | A character falls (and another arrives) | `{{name}}`, `{{newName}}` |

To add an event: add it to `QUIP_EVENTS` and `QUIP_LINE_COUNTS`, write its lines in both locale files, and call
`natSays("<event>", params)` where the action succeeds.

## Examples

Good:

- «¡Un crítico! Eso lo he hecho yo, que conste.» (vain, playful, short)
- «Una pifia. Tranquilidad: el dado tiene la culpa, no {{name}}.» (blames the die, the player is in on it)
- «Que la tierra le sea leve a {{name}}. Su recuerdo seguirá en cada tirada.» (kind, no gender)

Not like this:

- «¡Qué torpe eres, {{name}}!» — mocks the person (rule 2).
- «Bienvenido a la mesa, {{name}}.» — gives the character a gender (rule 1).
- «Paola ha cancelado la partida, qué pena.» — points at someone (rule 3).
- «¡Crítico! 🎲✨» — emojis (rule 5).
