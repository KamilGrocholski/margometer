# Bonusy, stany i tury

A design round, asked on 2026-12-11 (`TODO.md`, three items under _In Progress_):

- **A tab of legendary bonuses and statuses** in the details window: how many fired, by whom and on
  whom, per combatant, side and fight.
- **More detail on each turn of the log**: a short summary at the row's right edge, and a card that
  says where each heal came from, what each blow was made of, which bonuses fired and which statuses
  were given or taken.
- **A lost turn says why and to whom**, where the log states it or it can be worked out, and "not
  known" everywhere else.

These are mockups only: nothing under `src/` draws any of it.

The canvas is private to the maintainer, and these files are what it was seeded with. Its pages
carry the Polish notes a reader of the panel reads: how a sheet works, where its figures come from,
what is open, and what the round refuses.

## Decided before the round

These were settled with the maintainer on 2026-12-11.

**The lost-turn rule is keys first, then the game's own suffix.** The verdict for a lost turn comes
from the first of these three that applies:

1. Since the loser's last turn taken, exactly one blocking key from one giver stands on them:
   `+stun`, a `+stun2` variant (which costs two turns), `+freeze`, `+legbon_curse`, or
   `-legbon_glare` (where the striker loses and the holder is the giver). Then the row names the
   cause and the giver.
2. The game's sentence carries its stun-reduction suffix, read by shape: a parenthesis closing on a
   percent. Then the cause is a stun and the giver is not known.
3. Otherwise, nothing is known.

**`TurnLostEvent` will carry the suffix.** It is part of the `BattleEvent` contract, which
`docs/design.md` §1 marks `[ASK]`, and the maintainer's answer is that permission.

**The tab counts only what a key states, with both its ends.** That means the stun family, freeze,
the wound procs and the legendary bonuses. A mask status names no giver and has no event to count,
so it stays a lane on _Efekty_.

**The tab is an eighth one.** _Efekty_ stays as it is.

## What is here

- `Bonusy.dc.html` — the engine. It draws the window with the new tab, which has three variants:
  - _A_, a table of kinds, with each firing listed in the inspector;
  - _B_, a giver × receiver matrix for one kind;
  - _C_, a tile per person.

  It also draws the _Tury_ log. Its rows come as today's or as variants A to C, its card as a tip
  beside the row or in the inspector, and a filter shows the lost turns alone. Every sheet imports
  the engine and sets its props.
- One `.dc.html` per artboard, and `canvas.json`, which places them on six pages with their notes:
  `Okno`, `Bonusy i stany`, `Wiersz dziennika`, `Karta tury`, `Tura utracona` and `Silnik`.
- `measure.ts` and `measured.json` — the figures every sheet draws, read through the shipped chain:
  - `tools/recorded-material.ts` and `replayFightTurns`, which give each turn the slice of events
    from its `eventsStart` to the next one's;
  - each healing event tallied alone by `tallyFightStatistics`, for its receiver, giver, key and
    amount;
  - each blow's parts from `tallyBlowFigures`;
  - each legendary firing paired holder to reached through the core's own table, and the pairs held
    to `countLegendaryBonuses`.

  It asserts all of this on every turn. The canvas loads the same file as an asset.

The material is four recordings, a dated snapshot of 2026-12-11:

- `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`
- `captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json`
- `captures/2026-10-04-tempest-grupa-vs-umibozu-DHSqC3Uh-0.22.0.json`
- `captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`

`measured.json` is overwritten by every run, so copy it before re-asking the round. `--corpus` walks
every recording under `captures/`, asserts the same and writes nothing:

    deno run --no-lock -A design/bonusy-tury/measure.ts
    deno run --no-lock -A design/bonusy-tury/measure.ts --corpus

## What the round found

These figures come from `measure.ts --corpus` over the 37 recordings under `captures/`, 2026-12-11.

- **Every turn's detail adds up to the core's figures.** The heals of a turn sum to what the core
  restores over that turn, receiver by receiver. The critical blows sum to `blowsCritical`. Every
  legendary firing has its holder, and every one that reaches somebody has its receiver.
- **The lost-turn rule names about half the turns.** Of 468 lost turns:
  - 235 have a cause and a giver from the keys;
  - 85 have only the game's suffix, so the cause is a stun with no giver;
  - 148 are not known.
- **The suffix never stands where a curse or a glare does.** Of the 235 named, 201 carry the
  suffix. Not one of the curse or glare losses does. This agrees with the published help: a stun's
  reduction shortens a stun and not a curse (article view,372, read 2026-12-08).
- **Most of the unknown follow a boss's cast on a whole side.** That cast names nobody it reached,
  so the round never names it as the cause.
- **A busy turn makes a tall card.** On the four fights, the busiest turn holds 20 card lines
  (Hildur), and 2 of the 910 turns hold more than 12.

## Open, the maintainer's

- Which variant of the tab, of the row and of the card.
- What to name the tab.
- Whether a wound (`+injure`) and a deep wound join the tab, or stay on the turn's card alone.
- The order of the build. The round proposes:
  1. the lost turn's cause, in the core and on the row;
  2. the card;
  3. the tab.
