# Linia tur

A design round, asked on 2026-12-09 (`TODO.md`, _Turn line and the data_): a line of a finished
fight's turns over the details window, where pressing a turn shows the fight as it stood after it,
and the panel's ranking drawn again inside the window, as it stood after that turn. Mockups only:
nothing under `src/` draws any of it.

The canvas is <https://claude.ai/artifact/KrHT9uAJ37dHxNvHydQYUq>, private to the maintainer, and
these files are what it was seeded with. Its pages carry the Polish notes a reader of the panel
reads: how a sheet works, where its figures come from, what is open, and what the round refuses.

## What is here

- `Linia.dc.html` — the window with the line over its tabs, a new first tab _Ranking_, and the
  inspector beside it, every variant chosen by its props. Every other sheet imports it.
- One `.dc.html` per artboard, each the engine with its props set, and `canvas.json` placing them
  on five pages with their notes: `Okno`, `Linia` (A–D), `Ranking` (A–D), `Stan tury` (A–B) and
  `Silnik`.
- `measure.ts` and `measured.json` — the figures every sheet draws, read through the shipped chain:
  `tools/recorded-material.ts`, `replayFightTurns` over the marks the kept-fight replay leaves, and
  `tallyFightStatistics` over the events up to each turn's end, with the side heals sized over the
  whole fight as the panel sizes them. The canvas loads the same file as an asset.

The material is the three recordings `design/szczegoly/` drew, each a dated snapshot of 2026-12-09:

- `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`
- `captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json`
- `captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`

`measured.json` is overwritten by every run, so copy it before re-asking the round:

    deno run --no-lock -A design/linia-tur/measure.ts

## What the round found

- **The ranking after the last turn is the panel's.** For every combatant of the three fights, each
  of the four figures the panel ranks, tallied up to the last turn's end, equals the whole fight's,
  and no figure falls from one turn to the next (`measure.ts`, 2026-12-09).
- **A turn's own damage is not always its taker's growth.** In Hildur, 4 of the turns differ between
  what `FightTurn.damageDealt` counts and what the taker's dealt figure grew by over the turn; in
  Amaimon and the PvP fight none do. The cause is not known.
- **The game's steps are coarse where it runs the fight itself.** The PvP recording's turns came in
  3 calls, and none states the game's turn number, so a line that stops only where the game sent
  something (variant D) has 3 places to stop.

## Open, the maintainer's

- Which line and which ranking, if any, and whether the ranking is a tab or stands beside the line.
- Whether a pinned turn stops anywhere, or only at the end of a step the game sent.
