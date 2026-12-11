# 0071. An eighth tab counts what a key states, with both its ends

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The details window had seven tabs. _Efekty_ draws the statuses a mask carries, as lanes on each
bearer's own turns. No tab said how many legendary bonuses fired, how many stuns or wounds a side
gave the other, or how many turns were lost and to whom. `TODO.md` asked for it: by combatant, by
side and over the fight.

The design round `design/bonusy-tury/` drew three variants of a new tab on four recordings. They
were a table of kinds, a giver × receiver matrix for one kind, and a tile a person. The items it
counts are a turn's own, as ADR 0070 reads them, and the lost turns are ADR 0069's.

## Decision

Decided with the maintainer on 2026-12-11: variant A, named "Bonusy i stany", standing after
_Efekty_. Wounds count in it.

**The tab counts only what a key states with both its ends.** That means each legendary bonus that
fires, each status a blow gives (a stun, a freeze, a deep wound, an injury), and each turn lost. A
status a mask carries names no giver, so it stays a lane on _Efekty_, which does not change.

**A row a kind, counted by the way it went.** The bonuses come first, then what costs a turn, then
the wounds, then the turns lost. The columns are the total, then the reader's side to the other,
back, inside one side, and on the holder alone. Where no reader's side is known, the first side
stands for it, as everywhere in the window. A firing with an end nobody can name counts in the total
alone. The row of lost turns says how many had no giver. A bonus held for the whole fight fires
nothing, so it is named under the table and not counted (ADR 0029).

**Two filters choose whose firings count: who gave it, and on whom.** Each takes anybody, a side, or
one person. The side shown over the window keeps a firing where either end is somebody shown. The
kind is chosen by pressing its row, and the inspector then lists its firings in the fight's order.
Each listed firing names who gave it to whom and pins its turn when pressed.

**The table's columns are narrower than the ranking's.** Five counts take less than four figures,
and the name of a kind stands whole.

## Consequences

- `DetailsChoice` holds the two filters, and a mark of its own writes each.
- The tab reads the turn details the walk already holds. Nothing is tallied a second time.

## Rejected

- **Variant B, the giver × receiver matrix.** It shows one kind at a time and grows with the cast. A
  boss fight of ten fills a square that is mostly empty.
- **Variant C, a tile a person.** It spells each person's counts as words, so no two people can be
  compared down a column.
- **A row of chips for the kind, as the round drew it beside the filters.** It does what a row of
  the table does, and the table is right under it.
- **Counting the statuses a mask carries.** A mask names no giver, so it has nothing to count from.
