# 0070. A turn's inspector states the whole turn, item by item, with its givers

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

A row in the log of turns (ADR 0065) shows the turn's figures: damage, heals, criticals, falls. Its
tip shows the same figures in full. Neither said what a blow was made of, who healed whom under
which key, which legendary bonus fired, or which status a blow left. The panel's card says none of
that by turn either (ADR 0032), and `TODO.md` asked for it.

The design round `design/bonusy-tury/` drew three cards and two rows on Amaimon's 292nd turn in
`captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json`. Its measurement held each turn's
items against the core's figures over the 37 recordings of `captures/` on 2026-12-11.

## Decision

Decided with the maintainer on 2026-12-11: card B and row A of the round.

**The inspector of a pinned turn states the whole turn, under its facts.** It has five sections, in
this order: Ciosy, Leczenie, Bonusy legendarne, Stany zadane and Padli. A row may carry a note on a
line under it, which wraps rather than cuts. A blow's note says what it was made of: its elements,
and what it was before reduction, absorbed, blocked or critical. A heal's note names its key and its
giver, its receiver itself, or that nobody is known. Rows that say the same thing stand once,
counted. A turn with no item says so in a sentence.

**The items are the core's, read by `src/core/turn-detail.ts` off each turn's own events.** They go
through the same tallies as the figures: `tallyBlowFigures`, `tallyFightStatistics` one movement at
a time, and the pairing of `countLegendaryBonuses`. `verifyTurnDetails` asserts the sums. Heals add
up to each receiver's health restored, critical blows to each striker's, and firings to the bonuses
counted. A legendary bonus held for the whole fight fires nothing a turn could name (ADR 0029).

**A status is what a blow names both ends of.** Those are a stun in any of its spellings, a freeze,
a weapon's deep wound in any of its spellings, and the wound `+injure` announces. A blow that names
one stun by two keys gave one stun. A status a mask carries names no giver, and is not counted here.

**The row counts what the card names.** Beside today's parts it adds ★ for legendary bonuses fired,
⊘ for stuns and freezes, and ◆ for wounds, each with its count. The parts are hidden past the row's
width under "+N więcej", as ADR 0065 has it.

## Consequences

- The window's turn says who gave what. The panel's card stays as ADR 0032 has it.
- `DetailsWalk` carries the turn details, read once a walk, as the turns and the course are.
- A turn whose items could not be tallied as the figures were fails an assertion, and the window
  says it could not be read, like any broken walk.

## Rejected

- **Card A, the turn in the row's tip.** The round measured its tip at 420px at most, and a turn of
  twenty blows outgrows it. A tip neither cuts nor scrolls.
- **Card B in place of the inspector's facts.** The round drew it so, and it took away the health
  after the turn and the cooldowns. They stand above and below it instead.
- **Row B, a word for each bonus and status, and on whom.** It names what the card names, and pushes
  the figures behind "+N więcej".
- **Row C, Σ and the marks alone, four at most.** It drops the damage taken and the heals the row
  states today.
- **Counting a blow's statuses by key.** `+stun` and `+stun2-c` on one blow would be two stuns,
  where the blow gave one.
