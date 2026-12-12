# 0075. The live fight opens in the details window and follows it call by call

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

ADR 0058 opened the details window only from a fight kept on the shelf, so the live fight did not
open it: "the frame never walks a turn history for a fight still arriving". While a fight went on,
the chart on the panel's bar stood quiet and its card said the details would come once the fight
ended, and the live row on the shelf offered no details at all. The window's walk asserted that the
fight it walked was over (`replayFightTurns`).

A kept fight is read by replaying the payloads the shelf keeps (`replayFightPayloads`). Those
payloads are the live fight's capture, thinned as it is taken (`src/ports/fight-capture.ts`) and
handed to the shelf whole when the fight closes. The capture of the fight going on therefore already
holds everything the window would read off the same fight kept.

## Decision

Decided with the maintainer on 2026-12-12.

**The live fight opens the details window, from its shelf row and from the chart on the bar, and the
window follows it.** Each call the capture keeps while the window stands open on it is a new
reading. A pinned turn, a tab and a person chosen stay where they were, and the turns after them
join as they arrive.

**The window reads the live fight by replaying its capture in the frame, the way a kept fight is
replayed.** Nothing new runs on the game's stack, and the window draws the same figures the fight
will draw once kept. The fight closing hands the window over to the kept fight under the same
moment, which reads the same, so nothing on it moves.

**A live fight with a gap, or past the capture's ceiling, says in the window that it does not
read.** The panel reads such a fight on and never keeps it, and a walk past a gap would draw turns
that look whole. A live fight the clock gave no moment offers no details, because the window names a
fight by its moment.

Rejected: **a mark taken on each payload as the live fight reads it.** That spends a reading of the
whole fight's view on every call, on the game's stack, for a window that may never open. The window
also could not share the kept fight's reading.

Rejected: **the window opening once the fight is over**, ADR 0058's behaviour. The maintainer wants
to read the fight while it goes on.

## Consequences

- `replayFightTurns` walks a fight that is not over, and the walk's checks hold at every call of the
  recordings, not only after the last one.
- The frame is handed the decoder's tables and the session's options, and the details memo holds the
  live replay, done again only when the capture changes.
- The chart's card before any fight says the details open once a fight begins. While a fight goes
  on, the chart opens it.
- ADR 0058 stands for the rest: the window's place and size, its cooldowns, and the open hover card.
