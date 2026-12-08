# 0058. A finished fight opens in a details window beside the game

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

`TODO.md` asks for a turn-by-turn analyzer in a separate panel and for a cooldown tracker. The
design round `design/szczegoly/` answered both as mockups on 2026-12-08: a window opened from the
panel, with six tabs and an inspector, every chart clickable. The panel had nowhere to put it.
`DESIGN.md` forbade a modal or an overlay, the core kept no turn on any event, and the frozen tables
held no cooldown value.

The round measured, over three recordings walked through the shipped chain
(`design/szczegoly/README.md`, 2026-12-08):

- the published skill table's `cooldown=N`, read as "used in its own turn _u_, ready again in its
  own turn _u_ + _N_ + 1", agrees with all 85 of the game's own statements of the reader's cooldowns
  in the Amaimon recording;
- one reuse in the Hildur recording comes a turn earlier than that reading allows, cause unknown;
- of the four skill-to-status links the table's keys give, three hold on all 37 recordings under
  `captures/` and one cannot be shown (`design/szczegoly/links.ts`).

## Decision

Decided with the maintainer on 2026-12-08.

**A kept fight opens in a details window from a button on its shelf row, and the live fight does
not.** The window reads the payloads the shelf already keeps, replayed once with a mark after each
payload, so neither the file nor the shelf nor `BattleEvent` changes, and the frame never walks a
turn history for a fight still arriving.

**The window is the Quiet Panel Rule's one exception, and only as far as its size.** It covers part
of the game because a turn axis needs the width, but it dims nothing, takes no focus, moves nothing
by itself, and closes on its own control or a right-click. It remembers neither its place nor its
size, because doing so would add storage keys.

**A cooldown is drawn only where the table states one value for every level of the skill.** A skill
whose value depends on its level, which the cast does not state, gets a sentence instead of a band.
A use the table's reading calls too early is drawn and named, never hidden.

**On the reader's own row the game's statement of a cooldown wins over the table.** The table fills
in only between the game's statements.

**The window names nobody as able to have closed a gap in an effect.** That would name a caster from
a cast, which `develop ADR 0061` refuses at 84.6%, and one of the four links cannot be shown at all.

Rejected: **a range drawn as a dashed band** where the cooldown depends on the level. It draws a
length the fight never stated.

Rejected: **the hover card of cooldowns on a live row** (the round's _Cooldowny D_). It needs a turn
history in the live session at every frame, and it waits for the window to prove itself.

Rejected: **storing the window's position and size.** New storage keys are a contract change for a
window that opens centred anyway.

## Consequences

- `frozen/skill-cooldowns.ts` holds the table's cooldown per level, dated with the other skill
  tables.
- The core gains a replay of a finished fight's turns, and the runtime keeps a mark after each
  replayed payload of a kept fight.
- `DESIGN.md` states the exception beside the Quiet Panel Rule.
- Open, the maintainer's: whether the hover card follows, and the early reuse in Hildur.
