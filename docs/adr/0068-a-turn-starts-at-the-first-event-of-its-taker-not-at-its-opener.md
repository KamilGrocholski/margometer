# 0068. A turn starts at the first event of its taker, not at its opener

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

ADR 0065's log of turns, the figures after a pinned turn and the course each take a turn's events to
run from the event that opened it to the next turn's opener. Two kinds of event arrive ahead of an
opener and still belong to its turn (`docs/reading-a-turn.md`, _What comes ahead of an opener_).
Both landed in the turn before.

The maintainer saw this in the preview's landing fight,
`captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json`, on 2026-12-11. Row 189 is
Amaimon's plain blow, and it inked the heal of Gracz 1's _Zdrowa atmosfera_. That heal restores
25170 across the side. Row 190 is that cast, and it inked a poison tick of 475 on Gracz 9 and no
heal. The decoder stands the side's share ahead of the announcement in the same message, and the
poison ticked on Gracz 9 before his own move. Over the 37 finished recordings of `captures/` on
2026-12-11, 3783 of 6826 turns had events of their own in the turn before, over 5076 events. 326 of
them were damage the opener's skill dealt by name, which the turn's own total of damage dealt left
out.

## Decision

Decided with the maintainer on 2026-12-11, for the side's heal and for the ticks. The damage by name
and the blows the opener's skill announced are the first kind too, found while measuring it.

**A turn starts at the first of the events ahead of its opener that are its taker's.** The first
kind is what the opener's skill announced in its own message. The second is a change of the taker's
health that no skill announced. `FightTurn.eventsStart` holds that start, and `eventIndex` stays the
opener. The course and the figures after a pinned turn run from start to start. So do the readings
of health and the falls.

**Where a turn opens, and so the count, does not move.** The boundaries `docs/turns-taken.md` grades
stand as they were.

Rejected: **the decoder standing the share after the announcement.** Sizing a side's share needs
where the side stood before the cast, and the announcement carries where it stands after.

Rejected: **a tick opening a turn of its own.** That would count turns the game never numbered.

Rejected: **leaving the ticks where the game's payloads put them.** The row of the combatant who
moved before would then name a poison they did not cause. Four of Hildur's turns would also add
damage their taker dealt by no blow
(`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`).

## Consequences

- The log of turns, the course and the figures after a pinned turn now carry the effects that arrive
  before a combatant's move in that combatant's row. That includes a wound somebody else laid on
  them.
- `tests/core/figure-course.test.ts` now finds every one of Hildur's 289 turns adding to its taker
  exactly what the turn dealt, where it used to find 285.
- Somebody else's regeneration ahead of an opener stays in the turn before. The corpus holds one
  case, and nothing in the message names whose it is.
