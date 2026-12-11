# 0066. The details ranking is entered as the panel's, and stands everyone on one list

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The _Ranking_ tab of the details window (ADR 0061) listed the combatants alone, read off the figure
course. What the game left half-named had no row there. Over Amaimon
(`captures/2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0.json`, read 2026-12-11), the panel draws
`Nieznany sprawca` with 13 427 damage dealt, and the window drew nothing for it.

A pressed row only centred the inspector on its person. None of the panel's three levels under a row
could be reached (`docs/drill-levels.md`). Under _Wszyscy_ the list always split into My and Oni,
each under its own heading.

## Decision

Decided with the maintainer on 2026-12-11.

**The ranking tab ranks as the panel's screen of the figure it is sorted by, over the figures as
they stood after the pinned turn.** The runtime tallies the events up to the next turn, and asserts
the result against the figure course at that turn. The same `presentScreen` then gives the rows,
their order and bars, the half-named rows and the row outside the ranking. A figure only the course
follows ranks as damage dealt.

**A row is entered as a row of the panel is, and every level the panel draws is drawn.** That means
a person, a pair, a part, an end left out, and its person or key. The rungs are the panel's own four
fields, moved by the same functions, held beside the window's other choices. They never touch the
panel's screen. A level replaces the table, under the way down and a control back up one rung.
Entering a person centres the window on them. Entering an end nobody stands behind lets go of the
centre.

**Under _Wszyscy_ everyone stands on one list, and a control splits it a side at a time.** Split,
the half-named rows stand under a heading of their own, or they read as the last side's.

**Changing the side closes every rung, and changing the figure keeps the person**, as the panel's
strips do. A pin, a tab or the split keeps the rungs, so a level can be stepped through turn by
turn.

Rejected: **a level opened inline under its row**, as an accordion. The table holds four figure
columns, and a level is about one of them. Its rows would stand under three columns they have no
figure in.

Rejected: **the half-named rows hatched**, as the panel's are. `tests/ui/panel-look.test.ts` holds
that the hatch gradient is written once, on the panel's bar. The window's bars are the row's own
background. The half-named rows take the neutral bar of a row nobody stands behind, and an italic
name.

Rejected: **the split by default**, which was the window's way before. The maintainer asked for the
panel's view of everyone first.

## Consequences

- `presentOpenedLevels` takes the figures it reads, so the frame hands it either the whole fight's
  or the pinned turn's. `OpenedLevels` moved to `src/ui/panel-content.ts`.
- The words a level is drawn with stand in `src/ui/panel-screen.ts` for both windows.
- A level's counts that disagree are the same `FiguresDisagreed` defects the panel records.
- The window adds no cards over a level's rows. The panel's notes on each kind of row stay the
  panel's.
