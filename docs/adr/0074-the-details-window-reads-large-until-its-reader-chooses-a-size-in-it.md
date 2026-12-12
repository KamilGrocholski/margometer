# 0074. The details window reads large until its reader chooses a size in it

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

ADR 0073 gave the details window a step of type of its own, kept under
`MargoMeter-details-type-step`. While nothing was stored there, the window followed the panel's
step, so it stood at 13px for a reader who never chose any (ADR 0017). The options under its gear
said so in a line beside the steps. ADR 0073 rejected a default step of the window's own, because a
reader updating would see the window change size. The window has stood in a release since 0.25.0,
where it took the panel's step. ADR 0073 did not.

## Decision

Decided with the maintainer on 2026-12-12.

**Where nothing is stored under the window's key, it reads at the large step.** The window is where
a finished fight is read at length, over the game and not beside it, and the maintainer wants it
large without a reader having to ask. The panel's step moves the meter and the helper alone, at
every point; the window moves only by a step chosen under its gear.

**A step is stored only when it moves the window.** The large step pressed while the window stands
at it keeps nothing, because nothing stored already reads it.

**The line saying the window follows the panel goes.** Nothing follows anything any more, and a step
of the window's own is marked among the three steps as the panel's is.

Rejected: **the window following the panel until chosen**, ADR 0073's behaviour. It kept a reader of
a small panel reading the window small, which is what the maintainer does not want.

## Consequences

- A reader who had a small or medium panel in 0.25.0 and chose nothing under the window's gear sees
  the window larger after updating. That is the price ADR 0073 refused and this record pays.
- `readDetailsTypeStep` answers the large step where nothing is stored, and `ScreenState`'s
  `detailsTypeStep` is never `null`. The draw is handed the step alone, with no `isOwn` beside it.
- ADR 0073 stands for the rest: the window's own key, its gear and its question.
