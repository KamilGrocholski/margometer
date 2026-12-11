# 0073. The details window draws at a size of type of its own, chosen in its own bar

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

At `fb967913` the details window (ADR 0058) took the panel's size of type: the one step chosen on
the panel's options set the meter, the helper and the window at once, the window 1256, 1360 or 1464
pixels wide by `TYPE_TOKENS` in `src/ui/panel-look.ts`. A reader who wants a small panel over the
game and a large window to read a finished fight in could not have both. The window had no control
of its own but its tabs, its sides and its close. `TODO.md` asked for settings of the window's own.

## Decision

Decided with the maintainer on 2026-12-11.

**The details window draws at a step of type of its own, kept under its own storage key,
`MargoMeter-details-type-step`.** The meter and the helper keep the panel's step, and the window's
step moves nothing of theirs. The key names the window it keeps, as ADR 0028 has every key do.

**While the reader has chosen no step in the window, it follows the panel's.** Nothing stored is the
window at the panel's step, which is what every reader read before this record, so nobody's window
changes size on updating. A step chosen in the window is its own from then on, even where it is the
panel's step at that moment.

**The window's options are asked in the window, under a control on its own bar.** The control stands
before the close and draws the panel's options icon. Pressed, it covers the window's tabs with the
one question, the size of type, asked as the panel's options ask theirs (ADR 0015), with a line
saying the window follows the panel while no step is chosen. A tab pressed over the options opens
that tab, as a screen pressed over the panel's options does.

Rejected: **a second question on the panel's options.** The maintainer chose the window: a reader
deciding how large the window reads is looking at the window.

Rejected: **a stored default step for the window**, independent of the panel's. Every reader
updating would see the window change size to that default, and the window reads at the panel's step
today.

Rejected: **remembering the window's place, size, tab or choices** between openings. ADR 0058 keeps
its rejection of a place and a size; a tab or a choice remembered was not asked for.

## Consequences

- `STORE_KEY` and `SETTING_KEY` gain a key each; `docs/design.md` §5 and §8 list it.
- The sheet is composed from two steps, the panel's and the window's, and the window states again
  every custom property its step decides, so nothing inside it reads the panel's.
- The window's step is not offered where the window cannot read a fight: an absence has nothing to
  draw larger.
