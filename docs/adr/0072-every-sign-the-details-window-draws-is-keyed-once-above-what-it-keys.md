# 0072. Every sign the details window draws is keyed once, above what it keys

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

At `1d022570` a block of the details window carried its key as a list of marks drawn after
everything else in the block, at the foot of the column that scrolls. The turn line, the skills, the
effects and the person tab had one. The course had none. The overview's course, the log and the
bonuses tab keyed their signs in a sentence in the subtitle instead, and the ranking keyed its
yellow „+” the same way. Read off the presenter at that commit, these went unkeyed: a turn line's
`krok`, drawn as a blow is, and its pin; the course's bars, legendary ticks and crosses; the
overview's shorter tick for a lost turn; and on the person tab the health bands, the own turns'
three tones and the dot where the game stated a cooldown. On the person tab one swatch stood for up
to three things, because a faint band is health on one row, a blow on the next and a cooldown
running on a third. The maintainer saw both: keys missing, and keys below the fold.

## Decision

Decided with the maintainer on 2026-12-11.

**A block's key stands directly under its heading, and sticks to the top of the column while its
block is in view.** It is read before the chart it keys and stays in view as the chart scrolls under
it. The log's pinned row is brought into view below it, not under it.

**Every sign is keyed in the key and nowhere else.** A mark of a chart, a sign in the text (`Σ`,
`−`, `✚`, `+`, `✦`, `✕`, `★`, `⊘`, `◆`), a person's line and the pin are each an entry. A subtitle
keeps only how to use its block. `tests/ui/panel-details.test.ts` fails a block that draws a sign
its key leaves out, a key naming a mark its chart does not draw, and a subtitle that keys a sign.

**Where one swatch means different things on different rows, the key runs under the words of those
rows.** On the person tab those runs are its health, its own turns, its cooldowns, what the game
stated, and its statuses.

**The key names only what is drawn.** A mark nobody drew in this fight, on this side, in this shape
is left out, and a run with nothing left is dropped.

Rejected: **the key kept at the foot of the block, sticking to the bottom of the column.** It stays
in view, but it is read after the chart, and on the person tab it would stand under the statuses
while a reader is looking at health.

Rejected: **the key under the heading but not sticky.** It is in view when a tab opens, and gone
once the skills, the effects or the person tab scroll.

Rejected: **the sentences kept and only the missing marks added.** A sign would then be keyed in two
kinds of place, and the sentence and the swatch drift without looking different.

## Consequences

- A block's legend is a list of runs (`LegendGroup`), each entry a mark, a sign, a line or the pin.
- The ranking, the log, the bonuses tab and both courses gain a key; the subtitles of the overview's
  course, the course's shapes, the log, the ranking and the bonuses tab lose their keys.
- The pin is keyed on the turn line alone, which stands over every tab, and only while a turn is
  pinned.
