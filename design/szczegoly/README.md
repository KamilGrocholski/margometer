# Szczegóły walki

A design round, asked on 2026-12-08: what a large window opened from the panel shows about one
finished fight — every turn each combatant took, how long an effect stood on whom and where it did
not, who used which skill and who never did, and when each skill was waiting on its cooldown — with
every chart clickable into what it touches. Mockups only: nothing under `src/` draws any of it.

The canvas is <https://claude.ai/artifact/W3gvauLHQebTMJB2YxJ6Q2>, private to the maintainer, and
these files are what it was seeded with. Its pages carry the Polish notes a reader of the panel
reads: how a sheet works, where its figures come from, what is open, and what the round refuses.

## What is here

- `Szczegoly.dc.html` — the window itself: six tabs, an inspector beside them, and every variant a
  tab has, chosen by its props. Every other sheet but `Panel.dc.html` imports it.
- `Panel.dc.html` — the panel as 0.24.0 draws it, and the three ways into the window from it, plus
  the cooldown card a pointer resting on a row would open.
- One `.dc.html` per artboard, each the engine or the panel with its props set, and `canvas.json`
  placing them on seven pages with their notes.
- `measure.ts` and `measured.json` — the figures every sheet draws, read through the shipped chain
  (`tools/recorded-material.ts`, `src/core/turn-clock.ts`, `src/runtime/fight-state.ts`) and the
  published skill table `tools/skill-table.ts` caches. The canvas loads the same file as an asset.

The material is three recordings, each a dated snapshot of 2026-12-08:

- `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`
- `captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json`
- `captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`

`measured.json` is overwritten by every run, so copy it before re-asking the round:

    deno run --no-lock -A design/szczegoly/measure.ts

`--no-lock`, because the script's imports would otherwise write to `deno.lock`.

## What the round found

- **A cooldown is known.** The published skill table states one per level as a value, not as a
  length of turns, which is why the frozen tables do not carry it. The game also states the reader's
  own cooldowns in each warrior snapshot, as skill and turns left: 22 of the 37 recordings under
  `captures/` carry a non-empty one (2026-12-08). Read as "used in its own turn _u_, ready again in
  its own turn _u_ + _N_ + 1", the table agrees with every statement the Amaimon recording makes, 85
  of 85.
- **One reuse comes too early.** In the Hildur recording, Gracz 2 casts a skill whose table cooldown
  is 6 after only 6 of its own turns, where the reading above wants 7. It is the only one across the
  three recordings, and its cause is not known.
- **The figures agree with the core.** For each combatant, the turns and skill uses `measure.ts`
  counts are asserted equal to the ones `tallyFightState` reports for the same recording.

## Open, for the maintainer

1. **Which variant of each tab**, and which way in: the shelf, the fight line's card, or the row's
   card (page _Okno i wejście_). None of the three widens the bar.
2. **The early reuse in Hildur.** Possible causes are a level the table reads wrong, the game
   counting a turn it never announces, or our turn clock. Until one is shown, a tracker drawing the
   table's cooldown would mark that cast impossible.
3. **A cooldown that depends on the level.** The skill announcement does not say which level the
   caster has, so a skill whose cooldown differs by level is drawn as a range with a dashed band.
   The alternative is to draw nothing for it.
4. **The link from a skill to the effect it gives** is read from the table's effect keys, and was
   not measured on the recordings. The inspector uses it to say who held a skill that could have
   closed a gap. That is close to naming a caster from a cast, which `develop ADR 0061` refuses at
   84.6%. Either measure the link on `captures/` before it is drawn, or leave it out.
5. **The game's own statement against the table.** For the reader's own character, the game states
   the cooldowns; for everyone else, only the table can. On the reader's row they could disagree,
   and a choice is needed on which one is shown.
6. **Building it is new work in the core.** Today no event keeps the turn it fell in, and the frozen
   tables hold no cooldown value. Both would have to be added before any of this ships.

## What the round refuses

Each refusal stands on a sheet's red note, together with the rule that makes it:

- No figure divides by turns, and none adds up the turns of a whole fight (`CONTEXT.md`, _Turn_).
- An effect's length is counted on its bearer's own turns, never on its caster's, and a side-wide
  cast gets no band (`develop ADR 0108`).
- No game prose, and no clock in seconds.
- Colour never stands alone.
