# 0065. The log of turns holds every turn, and inks what each took and gave

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The _Tury_ tab of the details window (ADR 0058) drew 21 rows: the pinned turn and ten either side. A
row said who opened the turn, their own turn's number, the skill and one target, what their blows
dealt and who fell. Whom else the turn hurt, whom it healed, and whether it was lost were not in it,
and the rows past those 21 were reached only by pinning another turn. Over Amaimon
(`captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json`, 331 turns, read 2026-12-10), one
opening skill hurt ten people.

`DESIGN.md` spent thirteen colours, each on who somebody is or on a signal about a figure, and gave
none to what happened in a turn.

## Decision

Decided with the maintainer on 2026-12-10.

**The log draws a row for every turn of the fight, in the main column, which scrolls.** A pin that
moves, from the line of turns or its steps, brings its row whole into view by the least scroll; a
row pressed where it stands, and a redraw on the same pin, leave the column where the reader left
it.

**A row says everything its turn moved, a part a person and figure, read off the figure course the
ranking reads.** What the opener dealt, whoever fell, everybody hurt, everybody healed, and the
critical blows, in that order. Health somebody gave themselves is said once, as health they were
given. Each part carries a sign or a glyph, so its ink never stands alone.

**Damage and health given back take two signal colours of their own, `damage` and `heal`, in the log
alone.** It is the one place a hue says what happened rather than who somebody is; the measurements
are `DESIGN.md`'s.

**A row is one line. The parts that do not fit whole are hidden and counted at its end, measured off
the laid-out row; the whole turn is told on a card over the row while the pointer is on it.** The
line under the window says the same, on one line.

Rejected: **the sides' colours for damage and health**, `theirs` and `ours`. Red and green would
then mean a side in one place and an act in the next, inside one window.

Rejected: **signs alone**, with no colour. The maintainer asked for a log in which healing and
damage are told apart at a glance.

Rejected: **a fixed number of parts a row**. Six was the first guess; measured in Chrome 154 at
13px, a part of Amaimon ran from 41px to 183px, and 61 of its 331 rows cut a part at the edge with
nothing counting it.

Rejected: **a row that wraps**, which shows everything but makes the log uneven to scroll, the
opening blow of a group fight taking three lines.

Rejected: **`scrollIntoView`**, which brings a row into view in one call: since Chrome 150 it
answers a promise (MDN `browser-compat-data`, read 2026-12-10), which nothing the bundle carries may
hold (**S13**). The column's offsets are read instead.

## Consequences

- `PanelElement` reads `offsetLeft`, `offsetTop`, `offsetWidth`, `offsetHeight` and `clientHeight`,
  registered in `docs/browser-support.md`, and the details window's main column is the offset parent
  its rows are read against.
- The renderer measures every row of the log once per redraw of the window, which a press makes.
- Inspecting a turn at more length is the maintainer's to design; the card and the inspector are
  where it would go.
