# 0076. What opens a fight's details closes them again

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

The chart on the panel's bar opens the details of the fight the panel draws (ADR 0060), and a
fight's row on the shelf opens its own. ADR 0062 left the window one way out, its own control, and
took away the press of the other button inside it. A press on the chart while the window stood open
on that fight opened it again, which changed nothing, so a reader who opened the window from the bar
had to go to the window's corner to close it.

## Decision

Decided with the maintainer on 2026-12-12.

**A press on what opened a fight's details closes them, where the window stands open on that
fight.** The chart on the bar and the row's button on the shelf each toggle the window over their
own fight. Where the window stands open on another fight, the press moves it to theirs, as before.

**Each says what its press would do.** The chart's card and the row button's card say they close the
details where the window stands open on their fight, and that they open them everywhere else.

**The window's own control still closes it, and the other button inside it still does not.** ADR
0062 stands for the rest.

**The window still stands over the panel**, as `LAYER.details` has it, so the chart and the shelf
toggle the window only where the panel stands beside it. The panel opens centred on the screen
(`composeDefaultPosition`), as the window does, so until a reader drags it aside, the window covers
it and closes on its own control.

Rejected: **the panel's bar over the open window.** The bar would cover a strip of the window
wherever the panel stands, and the maintainer keeps the window whole.

Rejected: **the whole panel over the open window.** It would cover a piece of the window as large as
the panel.

Rejected: **a press closing the window whatever fight it stands on.** A reader on another fight's
row would have to press twice to read that fight.

Rejected: **the chart alone toggling, and the row's button only opening.** Two controls that open
the same window would answer one press two ways.

## Consequences

- The panel is handed the moment the window stands open on, beside the one each control opens.
- `DESIGN.md`'s Quiet Panel Rule names what opened the window as a second way to close it.
