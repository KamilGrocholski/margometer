# 0060. A chart on the panel's bar opens the fight's details, in a colour of its own

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

ADR 0058 opened the details window from one place, a control on a shelf row. A reader who never
opens the shelf never learns the window exists, and the maintainer asked for a way in on the panel a
reader is already looking at, marked so that it reads as something worth pressing.

`DESIGN.md` spends every hue it holds on a meaning: two for the sides, amber for a suspect figure,
blue for a caveat, magenta for a defect, grey for unknown, and six for the professions. Its closest
pair stands 64.6 apart (Euclidean distance in sRGB, `src/ui/panel-palette.ts`, 2026-10-07).

## Decision

Decided with the maintainer on 2026-12-08.

**A chart stands first on the panel's bar, always, and opens the details of the fight drawn where
that fight's shelf row would.** That is a fight kept, read and over, the one just ended among them;
`isDetailsOffered` in `src/ui/panel-details.ts` is the one test both places ask. Standing first, it
leaves the four controls a reader knew where they were.

**While the fight goes on, the chart stands in the quiet ink of the other controls, states no fight,
and its card says the details open once the fight ends.** A press on it then asks for nothing. Over
a fight that has ended and cannot be opened, its card says so instead.

**Where it opens something, it wears a colour of its own, `details`, `#f5e050`, and nothing else
wears it.** It stands 104.9 from its nearest neighbour, `theirs`, and clears 12.5:1 on the bar's
`surfaceRaised` and more on the control's `surface` (measured 2026-12-08, the same way as the rest).

Rejected: **a full-width control under the ranking**, worded rather than drawn. It is read more
easily, and costs every panel a row of height for a window opened once a fight.

Rejected: **the chart only once the fight has ended.** A control that appears at the end of every
fight walks the bar, and is not there to be learned during the fight.

Rejected: **the plain `text` ink instead of a new hue.** It stands out from the quiet controls only
by brightness, which the hover already uses.

## Consequences

- The title bar carries five controls, and `tests/ui/panel-element.test.ts` holds their order.
- `DESIGN.md` gains the `details` signal and says why the chart alone is coloured.
- `tests/e2e/panel-details.spec.ts` holds both states over one recording fed in two parts.
