# 0063. The course by person ranks once, and the line of turns is not zoomed

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

ADR 0062 gave _Przebieg_ a view of a line a person, _Każdy z osobna_, with a list under it ranking
everybody by the figure chosen. The inspector beside every view of _Przebieg_ held a ranking a
figure the course draws, and showed the one of the figure chosen: in _Każdy z osobna_ that is the
list's own ranking, standing a second time.

A turn's column on the line is a few pixels wide in a group fight; ADR 0062 measured one under two
pixels at 500 turns. Whether the line should magnify the turns around the pin was left open.

## Decision

Decided with the maintainer on 2026-12-10.

**In _Każdy z osobna_ the list under the plot is the one ranking, and the inspector says what it
says on every other tab**: the turn pinned, which _Przebieg_ pins under the pointer, or a person.
The list carries the profession's colour and the side, and a row pointed at centres its line; the
other figures are a press away among the controls above the plot. The two views of a row a side keep
their rankings in the inspector, since their plot draws no person.

**The line of turns is not zoomed.** A press anywhere on a chart, a press held across it, the steps
of one and ten, and the jumps to a fall and to a lost turn pin a turn without aiming at a column.

Rejected: **the inspector's ranking kept, the list removed.** The inspector's row has no colour of a
profession, no side, and centres no line.

Rejected: **the inspector keeping the rankings of the other figures.** What it shows would change
with every figure chosen, and each of them is one press away.

Rejected: **a magnifier under the line, ten turns either side of the pin.** A row over every tab,
taken from the chart, for a turn the ways above already reach.

Rejected: **a span of turns chosen by dragging, drawn by every chart.** The axis every tab shares
would carry a state of its own and a way back to the whole fight, for the same reach.

## Consequences

- `tests/ui/panel-details.test.ts` holds that _Każdy z osobna_'s inspector carries no ranking, and
  that the views of a row a side keep one a figure.
- A zoomed line is not raised again without something the ways of pinning above cannot reach.
