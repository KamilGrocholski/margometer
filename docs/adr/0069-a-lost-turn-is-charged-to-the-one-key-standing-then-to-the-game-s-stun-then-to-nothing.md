# 0069. A lost turn is charged to the one key standing, then to the game's stun, then to nothing

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The log of turns in the details window (ADR 0065) said only that a turn was lost. `TurnLostEvent`
carried the loser and nothing else of the game's sentence (`develop ADR 0049`), and no figure said
what the turn was lost to or who caused it. `TODO.md` asked for both, where the log states them or a
turn can be worked out from what it states, and for "not known" everywhere else.

The design round `design/bonusy-tury/` measured a rule over the 37 recordings of `captures/` on
2026-12-11. Of 468 lost turns, 235 had one blocking key from one giver standing on the loser since
their last turn taken, 85 carried only the game's stun-reduction suffix, and 148 had neither. Of the
235, 201 carried the suffix too. No loss charged to a curse or a glare carried it. That agrees with
the published help, where a stun's reduction shortens a stun and not a curse (article view,372, read
2026-12-08). A freeze is the same stun to the game (`docs/protocol-keys.md`, `+freeze`), and 64 of
the 65 losses charged to one carry the suffix, so a suffix alone may be a freeze's, and says "stun"
as the game's own suffix does.

## Decision

Decided with the maintainer on 2026-12-11, before the round.

**A lost turn takes the first of three verdicts that applies.** First, exactly one blocking key from
one giver stands on the loser since their last turn taken. That key names the cause and the giver,
and the turn it came in. Second, the game's sentence closes on the stun reduction. That names a
stun, and nobody as its giver. Otherwise nothing is known, and the row says so. The keys are `+stun`
and `+freeze` (one turn each), the five `+stun2` spellings (two turns), `+legbon_curse` on whoever
its holder struck, and `-legbon_glare` on whoever struck its holder. A turn lost spends the first
key standing, and a turn taken ends them all.

**`TurnLostEvent` carries `stunReductionPercent`.** This changes the `BattleEvent` contract, which
`docs/design.md` §1 marks `[ASK]`, and the maintainer's answer is the permission. The decoder reads
the figure by shape alone: a parenthesis closing on a percent, whose last word is the figure. No
word of the sentence enters the tree.

**A turn taken ends the keys before its own blows are read.** The round's measure read each blow
first and ended the striker's keys after. That erased a glare struck into on the striker's own
opening blow. Four turns, all glares, move from "not known" to a cause and a giver for that reason
alone. So the verdicts are 239, 85 and 144 of 468 on the same material, pinned in
`tests/core/fight-turns.test.ts`. A key a lead-in gave ahead of its opener ends with the rest, and
that turn is said unknown. Over `captures/` on 2026-12-11 three blows stand in a lead-in, and none
blocks.

Rejected: **charging a lost turn by position, or to the opponent's last skill.** Both guess a name
the log never states.

Rejected: **charging a boss's cast on a whole side.** Most of the turns left unknown follow one. The
cast names nobody it reached, so naming it as the cause would be a guess.

Rejected: **telling two keys from two givers apart by which came last.** Nothing in the log says
which one the game spent.

## Consequences

- `FightTurn.lostTo` holds the verdict, `null` on a turn taken, and `verifyFightTurns` holds it to
  its kind.
- In the log, a lost turn's row reads "tura utracona · ogłuszenie od X", "· ogłuszenie, sprawca nie
  wiadomo" or "· powód nie wiadomo". The inspector gives the same line and the turn the key came in,
  and a click pins that turn.
- The figure of the reduction is read and not drawn.
