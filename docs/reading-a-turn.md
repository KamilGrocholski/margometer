# Reading a turn

How one message becomes a turn, and every message where that reading and the game's own numbering
disagree.

**This does not say what opens a turn.** [`docs/turns-taken.md`](turns-taken.md) owns that, together
with what the count comes to and what it does not claim. What is here is the step before it: how a
message reaches the rule at all, and which message a disagreement is standing on.

**Read off the recordings, not written from memory.** `tests/tools/fight-turn-reading.test.ts`
composes the register below through `tools/fight-turn-reading.ts` and refuses a row the tree does
not produce and a reading the register omits. The same test holds the reading against the aggregate
the panel draws, so the two cannot count a fight differently.

```bash
deno task fight:turn-reading                        # the disputed openers
deno task fight:turn-reading --keys                 # what opened every turn, and what a key adds
deno task fight:turn-reading captures/<file>.json   # one recording, message by message
```

⚠️ **No message is written down here, and none is printed.** A `prepare` states the client's own
display text and so does an announcement, which is nobody here's to keep (`AGENTS.md`, _Never_;
`NOTICE.md`). The register names a payload and a message by number and the walk prints the message's
**keys**; the message itself is one file away, in `captures/`, where it already lives.

## What a message goes through

Four steps, and the rule is applied at the third:

1. **The payload's messages are decoded in order.** An announcement is glued to the message after
   it, and then to that announcer's own blow messages: as many further as the published table says
   that skill grants, or, where the announcement names no id the table could be asked by, as far as
   a stated bound allows (**develop ADR 0078**). Past the glued message it reaches a blow and
   nothing else, and a glued message that only heals the announcer hands it on unspent, so the blow
   after that heal is still the announcement's: the game numbers one turn for the three at both
   boundaries `captures/2026-10-04-tempest-grupa-vs-umibozu-DHSqC3Uh-0.22.0.json` grades it on. So
   what a message decodes to depends on the ones before it, and on nothing else.
   `src/core/fight-decoder.ts` owns the gluing.
2. **One message becomes one or more events.** A blow, the health it moved, the damage it dealt to
   somebody it named, the announcement it rode — each is an event of its own, and nothing on any of
   them says they arrived together.
3. **Every event is asked whether it opens a turn**, and every event moves the standing, whether it
   opened one or not. `lookupTurnOpener` and `composeTurnStanding` in `src/core/turn-clock.ts` are
   that rule, and `tools/fight-turn-reading.ts` imports them rather than restating them.
4. **The standing carries across payloads**, because the aggregate walks one flat list of events and
   a payload boundary leaves no mark on it.

## What comes ahead of an opener

**A turn starts before its opener where its taker's events came first.** Two kinds of event arrive
ahead of the event that opens a turn, and both belong to that turn:

- **What the opener's own message states besides the announcement.** The decoder stands a blow, the
  health it moved, the damage dealt by name and a share of a side ahead of the announcement the
  message carries. Sizing that share needs the percentages from before the cast
  (`decodeMessageEvents` in `src/core/fight-decoder.ts`). Whatever the opener's skill announced is
  that skill's, whoever it landed on. A blow glued to an earlier announcement is not, even when it
  stands right ahead.
- **What ticks on the taker before they move.** The game sends regeneration, poison, a wound and the
  like on a combatant before that combatant's move, often in the payload of the move before. That
  payload's `current` already names the combatant about to move (`docs/turns-taken.md`), not the one
  who just moved.

`calculateTurnEventsStart` in `src/core/fight-turns.ts` steps back from the opener over those events
and stops at anything else, and never reaches the turn before. A turn still **opens** where step 3
says, so the count is unchanged. What a turn added to the figures runs from that start to the next
turn's start, and so does a fall. A change of somebody else's health with no skill of the opener's
behind it stays in the turn before. Nothing in the message says it is the next taker's.

Measured through `replayDetailsWalk` over the 37 finished recordings of `captures/` on 2026-12-11:
3783 of 6826 turns start ahead of their opener, over 5076 events. Regeneration accounts for 2696 of
those events and poison for 1019. 599 are what the opener's skill announced in its own message, 326
of them damage dealt by name. One change of somebody else's health stands directly ahead of an
opener and stays where it is.

## Where the standing is decided by something that is not a turn

⚠️ **An event that is nobody's action clears the standing.** `composeTurnStanding` answers a blow,
an announcement, the damage a blow reports by name, and a declaration; everything else falls through
to a standing of nobody — a tick of poison, a figure the protocol half-named, a message that went
unread.

That is the mechanism the register below exposes, and it turns on a distinction that is about **how
damage is reported** rather than about turns (**develop ADR 0057**):

| the message before states   | it decodes to                 | the standing after it | a `prepare` next |
| --------------------------- | ----------------------------- | --------------------- | ---------------- |
| a `?dmg*` figure            | an attack                     | that combatant acted  | rides its turn   |
| an `+oth_dmg` figure        | damage to a combatant by name | that combatant acted  | rides its turn   |
| a `heal` or `poison` figure | health moving on somebody     | nobody acted          | opens a turn     |

The first two are one combatant striking. `docs/protocol-keys.md` owns what each key means, and it
is the protocol's own split: a blow aimed at the message's target carries the first, and damage that
landed on somebody the message names carries the second — whose cause that register reads off the
message actor, which is why the two answer alike. ⚠️ Read as nobody's action, the second opens 33
turns across the corpus, 16 of them where the game's own numbering can see it (measured over the 29
recordings of `captures/` on 2026-09-07, for **develop ADR 0057**).

The third row is where the suppression stops, and it is load-bearing: health moving on a combatant
is not that combatant acting, so a preparation after one opens a turn. The corpus stands 185
preparations on that shape.

## The register

Every opener the game's own numbering disputes: a turn opened on a `prepare` whose combatant was
named by the message before it, standing inside a stretch the game numbered and this count did not
match. `from` and `to` are that stretch's ordinals and `counted` is what was counted inside it —
`docs/turns-taken.md` carries the advance each was measured against.

**A row is not a proof that this message is the error.** It is the one opener in a disputed stretch
whose suppression could have gone the other way. Where a stretch is over by one, that is a strong
claim; where it is short, the opener is contested and is not the shortfall. **Every row here is the
second kind**, 2026-09-25: since **develop ADR 0057** no stretch in the corpus counts over, so no
row on this table is a claim about the message it names.

| recording                                               | payload | message | combatant | from | to  | counted | key       |
| ------------------------------------------------------- | ------- | ------- | --------- | ---- | --- | ------- | --------- |
| 2026-08-15-tempest-grupa-vs-hildur-1-1786514810315-none | 14      | 21      | -10000545 | 205  | 220 | 14      | `prepare` |
| 2026-08-15-tempest-grupa-vs-hildur-1-1786514810315-none | 14      | 22      | -10000545 | 205  | 220 | 14      | `prepare` |
| 2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0        | 7       | 11      | -10003615 | 255  | 261 | 5       | `prepare` |

## What each turn was opened by

Every turn, by the answer the rule gave rather than by the key beside it. This one **partitions** —
one turn is opened by exactly one event, so the column is the corpus's turns and nothing is counted
twice. What each opener means is `docs/turns-taken.md`'s; the names here are the rule's own, the
event kind and, for a declaration, the key that decided it.

| opened by             | turns |
| --------------------- | ----- |
| `skill-used`          | 4309  |
| `attack`              | 1950  |
| `declaration/prepare` | 227   |
| `declaration/step`    | 185   |

## The keys a turn was read off

Every key that arrived on a message which opened a turn or stated one spent on nothing.

| column     | counts                                                          |
| ---------- | --------------------------------------------------------------- |
| `messages` | the messages the key arrived on                                 |
| `opened`   | how many of those opened a turn, whatever it was that opened it |
| `adds`     | how many would not have opened one without this key             |
| `lost`     | how many stated a turn nobody spent                             |

**`adds` is the causal column, and it is measured rather than reasoned.** The key is taken out of
the message, the message is read again against the standing it actually met, and where the turn is
then gone or somebody else's, the key added it. Four keys in the corpus ever answer to that, and
their sum plus the turns opened by a blow is the whole of the count above.

⚠️ **`opened` is not `adds`, and the gap between them is the point of carrying both.** A key with a
large `opened` and no `adds` was on the message and decided nothing: a key riding every blow shows
the count of the blows it rode. Only `adds` is a claim about cause.

⚠️ **A blow adds no key at all, and that is a finding rather than a gap.** Its figures arrive in
pairs — raw beside applied — so taking either away leaves the other and the message is a blow still.
What opens a turn there is that the message carries a figure at all, which is a property of no
single key. Those turns are the `attack` row of the table above and appear in no `adds` cell.

**`messages` is not `docs/protocol-keys.md`'s occurrence count**, and the two disagree wherever a
message carries the same key more than once — an attack naming several combatants states its
reduction against each of them. That register counts the occurrences; this one counts the messages.

| key                           | messages | opened | adds | lost |
| ----------------------------- | -------- | ------ | ---- | ---- |
| `tspell`                      | 4302     | 4302   | 4302 | 0    |
| `skillId`                     | 3834     | 3834   | 0    | 0    |
| `+dmgd`                       | 2095     | 1053   | 0    | 0    |
| `-dmgd`                       | 2095     | 1053   | 0    | 0    |
| `+resdmg`                     | 1676     | 685    | 0    | 0    |
| `+dmgc`                       | 1799     | 637    | 0    | 0    |
| `+dmg`                        | 2169     | 597    | 0    | 0    |
| `-dmg`                        | 2169     | 597    | 0    | 0    |
| `-dmgc`                       | 1689     | 590    | 0    | 0    |
| `active_absorbdest_per`       | 569      | 569    | 0    | 0    |
| `+acdmg`                      | 1305     | 559    | 0    | 0    |
| `-dmga`                       | 1520     | 558    | 0    | 0    |
| `+taken_dmg`                  | 1497     | 543    | 0    | 0    |
| `combo-max`                   | 511      | 511    | 0    | 0    |
| `+crit`                       | 1126     | 416    | 0    | 0    |
| `+dmgl`                       | 933      | 350    | 0    | 0    |
| `active_decblock_per`         | 341      | 341    | 0    | 0    |
| `+oth_dmg`                    | 573      | 331    | 0    | 0    |
| `-dmgl`                       | 850      | 308    | 0    | 0    |
| `+dmgf`                       | 748      | 296    | 0    | 0    |
| `-poison_lowdmg_per`          | 749      | 271    | 0    | 0    |
| `+pierce`                     | 504      | 261    | 0    | 0    |
| `prepare`                     | 397      | 227    | 227  | 0    |
| `-dmgf`                       | 574      | 200    | 0    | 0    |
| `shout`                       | 190      | 190    | 0    | 0    |
| `-absorb`                     | 646      | 185    | 0    | 0    |
| `step`                        | 185      | 185    | 185  | 0    |
| `active_block_per`            | 166      | 166    | 0    | 0    |
| `-blok`                       | 352      | 154    | 0    | 0    |
| `mana`                        | 151      | 151    | 0    | 0    |
| `healall_per`                 | 141      | 141    | 0    | 0    |
| `allslow_per`                 | 140      | 140    | 0    | 0    |
| `active_decblock_per-enemies` | 134      | 134    | 0    | 0    |
| `alllowdmg`                   | 134      | 134    | 0    | 0    |
| `heal_target`                 | 133      | 133    | 0    | 0    |
| `aura-sa_per`                 | 108      | 108    | 0    | 0    |
| `+dmgo`                       | 526      | 107    | 0    | 0    |
| `-dmgo`                       | 504      | 105    | 0    | 0    |
| `energy`                      | 92       | 92     | 0    | 0    |
| `+spell-taken_dmg-all`        | 75       | 75     | 0    | 0    |
| `+abdest_per`                 | 260      | 71     | 0    | 0    |
| `+abmdest_per`                | 260      | 71     | 0    | 0    |
| `-absorbm`                    | 332      | 60     | 0    | 0    |
| `aura-adddmg2_per-meele`      | 56       | 56     | 0    | 0    |
| `-evade`                      | 95       | 51     | 0    | 0    |
| `aura-ac_per`                 | 50       | 50     | 0    | 0    |
| `aura-resall`                 | 50       | 50     | 0    | 0    |
| `+injure`                     | 94       | 47     | 0    | 0    |
| `+fastarrow`                  | 72       | 36     | 0    | 0    |
| `+acdmg_destroyed`            | 54       | 25     | 0    | 0    |
| `+engback`                    | 420      | 23     | 0    | 0    |
| `+legbon_holytouch`           | 70       | 22     | 0    | 0    |
| `+thirdatt`                   | 59       | 21     | 0    | 0    |
| `-thirdatt`                   | 58       | 20     | 0    | 0    |
| `-legbon_critred`             | 25       | 18     | 0    | 0    |
| `+legbon_anguish`             | 24       | 17     | 0    | 0    |
| `+crush_physical`             | 23       | 15     | 0    | 0    |
| `+absorb`                     | 19       | 13     | 0    | 0    |
| `+stun2-c`                    | 20       | 13     | 0    | 0    |
| `+absorbm`                    | 29       | 12     | 0    | 0    |
| `+legbon_verycrit`            | 32       | 11     | 0    | 0    |
| `+of_crit`                    | 102      | 11     | 0    | 0    |
| `+stun2`                      | 14       | 11     | 0    | 0    |
| `+critsa`                     | 63       | 9      | 0    | 0    |
| `-pierceb`                    | 12       | 9      | 0    | 0    |
| `-legbon_facade`              | 18       | 8      | 0    | 0    |
| `-legbon_cleanse`             | 25       | 7      | 0    | 0    |
| `tcustom`                     | 7        | 7      | 7    | 0    |
| `+legbon_puncture`            | 11       | 6      | 0    | 0    |
| `+legbon_curse`               | 23       | 5      | 0    | 0    |
| `+woundpoison`                | 6        | 5      | 0    | 0    |
| `en-regen-cast`               | 5        | 5      | 0    | 0    |
| `-legbon_glare`               | 9        | 4      | 0    | 0    |
| `legbon_lastheal`             | 13       | 4      | 0    | 0    |
| `lowheal_per-enemies`         | 4        | 4      | 0    | 0    |
| `+critslow_per`               | 25       | 3      | 0    | 0    |
| `+swing`                      | 2        | 2      | 0    | 0    |
| `+wound`                      | 18       | 2      | 0    | 0    |
| `-contra`                     | 3        | 2      | 0    | 0    |
| `-endest`                     | 11       | 2      | 0    | 0    |
| `removedot-allies`            | 2        | 2      | 0    | 0    |
| `+critpoison_per`             | 10       | 1      | 0    | 0    |
| `+rage`                       | 2        | 1      | 0    | 0    |
| `+superspell-dispel`          | 53       | 1      | 0    | 0    |
| `+superspell-prevented`       | 1        | 1      | 0    | 0    |
| `-arrowblock`                 | 1        | 1      | 0    | 0    |
| `-manadest`                   | 2        | 1      | 0    | 0    |
| `-tenacity`                   | 21       | 1      | 0    | 0    |
| `bandage`                     | 1        | 1      | 0    | 0    |
| `critmval-allies`             | 1        | 1      | 0    | 0    |
| `critval-allies`              | 1        | 1      | 0    | 0    |
| `removeslow-allies`           | 1        | 1      | 0    | 0    |
| `removestun-allies`           | 1        | 1      | 0    | 0    |
| `sunshield_per`               | 1        | 1      | 0    | 0    |
| `txt`                         | 522      | 0      | 0    | 489  |

## What this cannot answer

- **Which opener in a stretch is the wrong one, where more than one is contested.** The game numbers
  the stretch and not the messages inside it, so a stretch carrying two contested openers says one
  of them and never which.
- **A stretch whose count is wrong and whose openers are all uncontested.** The corpus carries such
  a stretch, and it has no row here at all: nothing in it was opened on a contested `prepare`, so
  what went wrong there is a suppression that held rather than one that failed.
- **Whether a contested opener that the game agrees with is right.** Most of them are, and the
  register does not carry them: a stretch the numbering counts right is a stretch where every opener
  inside it stands.
- **Anything about a fight the game numbered once.** No stretch, no dispute, and no row — the same
  limit `docs/turns-taken.md` states, for the same recordings.
- **Which key a turn was opened _on_, where several could have.** The tally credits every key on the
  message, because the rule reads events and not keys: by the time it answers, which key produced
  the event it is looking at is gone.
- **Whether a heal stated by name ends its caster's turn.** That event carries no actor slot to read
  — the key states who was healed and never who did it (`docs/protocol-keys.md`, `legbon_lastheal`)
  — so it clears the standing as a tick of poison does, and one preparation in the corpus opens a
  turn behind one. It sits in `2026-08-23-tempest-grupa-vs-hildur-1786514810315-none`, which agrees
  with the game's numbering at every boundary it states, so nothing there says the turn is wrong.
- **Anything about a fight nobody recorded.** Every row is a claim about `captures/` and about
  nothing else (**V4**).
