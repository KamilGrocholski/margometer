# 0061. A finished fight's details open on its ranking, under a line of its turns

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

ADR 0058 opened a finished fight's details in a window of six tabs, each drawn after the whole
fight. A reader who wanted the fight as it stood at some turn had the overview's columns to press,
which inspect that turn alone, and no ranking of anybody after it. The window walked the whole fight
again on every press, because its memo compared the choice.

The round `design/linia-tur/` drew four lines, four rankings and three courses over the three
recordings it names, and found that the ranking tallied up to the last turn is the panel's for every
combatant of all three.

## Decision

Decided with the maintainer on 2026-12-09, from the set the round's `Zestaw` page proposed.

**A line of the fight's turns stands over every tab, and a turn pressed on it is the turn every tab
stands after.** A mark a turn, in its taker's profession, on a row a side, with the steps the game
sent marked across it; the line's controls step a turn, ten, a fall, or to either end. Nothing
pinned is the fight's end.

**The window opens on a new tab, _Ranking_**: the panel's four figures for everybody, as they stood
after the turn pinned, each with what that turn alone added. Its heading says the turn, never out of
how many (`CONTEXT.md`, _Turn_). What the turn added stands before its figure, on the figure's line,
so a row keeps one height whatever turn is pinned and the figures keep the column's right edge.

**A second new tab, _Przebieg_, draws six figures on one axis of turns**, either what each turn
added or what each stood at after it, ours and theirs apart by place, ink and line. The inspector
beside it ranks everybody by the figure pointed at, and keeps it once pressed.

**One thing at a time is centred on, and only the pointer centres it, with no frame**: a person, a
turn with its taker and whom it went at, or a figure's row. What it touches keeps an outline and the
rest goes quiet in its ink, the way the readout under the window already says a turn. A press is
what draws in a frame; a hover writes attributes only.

**The figures after each turn are tallied in one walk of the fight, once for each kept state**, not
once for each press. The walk's last turn is asserted equal to the fight's statistics.

Rejected: **a line of a row per combatant.** At ten against ten it is as tall as the tab under it,
and the ranking already says per person what the line would.

Rejected: **a line that stops only where the game sent something.** The PvP recording's turns came
in three calls, which leaves three places to stop.

Rejected: **the ranking beside the line instead of a tab.** It takes the inspector's room, which the
inspector needs for the turn pinned.

Rejected: **what a turn added under its figure**, as the round drew it. A row grew a line wherever
the turn added something, so the rows shifted under the pointer as the pin moved. Rejected with it:
a second line kept in every row, which doubles the table, and a column for the turn alone, which
says it for one figure of the four.

Rejected: **fading what the centre does not touch to an opacity**, as the round drew it. A faded
word falls under the contrast its ink is held to (`tests/ui/panel-look.test.ts`), and the guard
would have to excuse it; the outline says what is centred on, and the quiet ink says the rest.

Rejected: **a person's whole course drawn on hover.** It is hundreds of marks a person, redrawn as
the pointer crosses the window; an outline says who without them.

## Consequences

- `src/core/fight-statistics.ts` adds one event to a tally in one place, which the whole fight and
  the course both call; `replayFigureCourse` keeps the figures after each turn.
- A turn's own damage is not always its taker's growth over it: in Hildur, 285 of 289 turns agree
  (`tests/core/figure-course.test.ts`), the rest charging a wound laid earlier.
- `src/runtime/panel-frame.ts` holds the walk beside the choice, and `docs/design.md` §10.4 says so.
- The inspector holds its width while its rankings swap, and the ranking's rows one height while the
  pin moves; `tests/e2e/panel-details.spec.ts` measures both.
