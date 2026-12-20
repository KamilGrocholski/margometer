# Protocol keys — what has been looked into

What we know about individual keys, and how we came to know it. Read this before investigating a
key: some are already settled, and some were investigated and deliberately left alone.

Each entry carries a **verdict** and its **evidence** — a measurement over the captured fights, a
citation from the game client with the build it was read on, or the game's published help with the
date it was read (`deno task margonem:published-help`). A verdict without evidence is a guess
someone will later mistake for a fact.

**A verdict is one of `decoded`, `investigated` or `not a battle key`**, and a word outside that
list is refused rather than read as silence, the way a phrase outside the vocabularies below is.
`decoded` says the tree reads the key; `investigated` says it was looked into and deliberately left,
so a fight carrying it still reports it unread; `not a battle key` says it never reaches this reader
at all. The list matters because the guard that forces a decoded key all the way to the decoder is
gated on the word — a misspelling there exempts the entry from the only reader that would have
caught it, and nothing goes red.

The help is the only source that says what an effect _does_, so it is the only one that can settle a
_meaning_. It settles nothing else: the `*Health:*` line below is a measurement or it is absent, and
no sentence of the game's is copied in here — an entry carries the locator and our own words.

**Guarded** by two tests, one per source an entry stands on.
`tests/repository/protocol-keys.test.ts` re-counts what this file claims of the published help
against the frozen table beside it. `tests/tools/fight-protocol-key-shapes.test.ts` re-earns every
`_Shape:_` line over `captures/` through `deno task fight:protocol-key-shapes`, both ways round — a
claim the recordings no longer produce fails, and so does a key they carry that no entry states.
Coverage over the material is held elsewhere and as an assertion rather than a report:
`tests/core/fight-decoder.test.ts` fails if anything in `captures/` goes unread, and
`tests/ports/recorded-session.test.ts` fails per recording.

## What every entry states about its own material

Prose is where a claim goes to stop being checked. So the part of an entry a machine can re-earn is
written on one line, in a vocabulary this file defines:

```
*Shape:* 26 occurrences; on a skill announcement; a whole number
```

Three claims, all re-measured on every run, and all of them about **every** occurrence of the key
rather than the usual one:

- **how many** the captures carry — occurrences of the key, not messages carrying it, because a
  message may state one twice;
- **where** they sit, strongest first: `alone in its message` is a message carrying no other key;
  `on a skill announcement` is one carrying any of the three an announcement is recognised by;
  `on a blow` is one carrying a figure of the damage family; `on a message reporting damage` is one
  carrying such a figure **or** `+oth_dmg`, which is damage no blow of its own carried; and
  `anywhere` is the floor. The strongest phrase that holds for **every** occurrence is the true one
  — where a stronger will not hold for all of them, the weaker one is what is left, and `anywhere`
  is what a key fitting none of the four gets. The last two are a chain and not a choice: every
  message on a blow reports damage, and not the other way round. Which keys an announcement and a
  blow are recognised by is `src/core/protocol-key.ts`'s reading of each key, which
  `tools/fight-protocol-key-shapes.ts` asks rather than listing them (**N13**);
- **what the key states beside itself** — `no value`, `a whole number`, `a number`, or `text`, read
  through the primitives in `libs/`, not by eye. A whole number is a number, so a key stating both
  is `a number`; a key stating no value on one occurrence and something on another is a shape this
  vocabulary cannot say, and is refused rather than filed under the nearest word.

A phrase outside those lists is **refused** rather than read as silence, the way a misspelled health
verdict is. An entry may omit the line only for a key the captures do not carry; every other
omission fails. The `?dmg*` entry is the one exception and it is a **family** rather than a key: the
client has no case label for the family's members, so the register mirrors that and the guard counts
a carried key the family rule reaches as documented by it.

This is deliberately not the whole of an entry. What a key _means_ still lives in the prose and
rests on the help and the client — no line of vocabulary is going to check that. What it stops is
the other half: a count or a placement that was true when someone typed it and has been quietly
wrong since.

### And the counts the prose writes anyway

The line above is where a count of a key lives, because a machine re-earns it. So: **A count of
occurrences in prose names the recordings it was counted on.** A recording is evidence and never
changes, so a count scoped to one cannot go stale; a count over `captures/` goes wrong the day the
next recording is admitted, and reads exactly as it did the day it was right. A claim about every
recording says that and drops the figure, which is what `every occurrence` is for — and where no
`_Shape:_` line re-earns it, it names the day it was read (**V4**), because such a universal goes
stale as silently as a count (`+engback` below).

⚠️ **A count taken by `grep` over `captures/` is doubled every time**: a recording states every
message twice, in the payload and in the parsed messages both. Both traps were observed on
2026-09-17 — a key said to occur once where the corpus carried it twenty times, its reasoning
resting on the singleness, and a count a day old standing at twice what the key's own `_Shape:_`
line counted. `tests/repository/protocol-keys.test.ts` re-earns this rule, and
`deno task fight:protocol-key-shapes` is where a count comes from.

### Which channel a claim is read on

Two channels serve the client. `<world>.margonem.pl` is what players run, minified and without
source maps; `experimental.margonem.pl` is readable — module paths and class names survive — and it
lags. **Production decides.** A claim may be found in the readable one, and it is confirmed against
production, because production is the program the recordings came out of. One entry below is a case
of it: the readable build passes a member straight through where production takes its absolute
value, so read there alone the member looks like a plain number. Which build a claim was read on is
the `*Evidence:*` line's to say (**V2**).

### And what it says about the published help

The same idea, applied to the one source that is somebody else's document and can change without
telling us:

```
*Help:* names `verycrit`
*Help:* names nothing of `tenacity`
```

**The line states an occurrence; the prose states what it means.** `names` claims only that the
article carries the phrase — whether it _documents_ the key is a paragraph a person has to read, and
three entries here occur in the article without being documented by it. Every phrase is re-counted
against `frozen/help-phrases.ts`, which `deno task margonem:published-help freeze` writes from the
cached dump, by `tests/repository/protocol-keys.test.ts`. Counts only: the help's own sentences
never enter this repository, and a count is our measurement of the article rather than a piece of it
(NOTICE.md).

**An entry citing the help must carry the line.** Not every entry — a key nobody has asked the help
about says nothing, and silence is the honest answer there.

**A claim of silence must have tried the key's stem**, and this is the rule that does the work. The
help joins an article to a key through the engine name it prints in parentheses, and for a compound
key that name is routinely the tail alone — `legbon_facade` is published as `facade`. So
`names nothing of` has to list the key without its sign, and the tail after the first separator.

One tail is not a name, and asking for it makes a true silence unstateable: `-allies` says _whom_ an
effect reaches, so the engine name of `removedot-allies` is its **head**, and `allies` — which the
article carries on every documented sibling — is what the claim would have had to call absent. Where
the tail is one of those suffixes the head is what has to have been searched
(`tests/repository/protocol-keys.test.ts`).

⚠️ **Re-counting alone catches nothing.** An entry for `+legbon_holytouch` can record the phrases it
searched exactly as the rule above asks — `legbon_holytouch` and `legbon` — and both count zero
while the help documents the key under `holytouch`. A guard re-measuring only what was listed agrees
with the bug, which is a guard naming the same wrong thing the code did.

The phrase is stated by a person and never derived. `( freeze )` counts zero where bare `freeze`
counts four in article view,372 as fetched 2026-10-06 (read 2026-10-12), so a rule that
parenthesised the engine name would bless a false silence for a key this file cites the help for.

---

## Where health comes from, and why every entry states one

No key moves health. The client reads the health percentage off the **side segments** and applies it
before it looks at a single key: `battleMsg` splits the message, and for each side that carries `=`
it does `warriorsList[id].tmpHpp = parseFloatHP(…)`. The switch over keys that follows composes the
battle log and nothing else — it contains no assignment to a fighter's health at all.

_Evidence:_ production build `1785244275300`, the same in development build `1781609507010`. Both
`tmpHpp` assignments in the production bundle sit in `battleMsg`, ahead of the switch; searching the
whole switch region for an assignment to a fighter's health finds none.

So the question a key can answer is not "does it change health" but **"does it report a health
figure the arithmetic has to account for"**. An entry that has settled that says so with one line:

```
*Health:* moves health
```

There is no opposite value, and the omission is the point. Silence means the material has not
settled it — which is different from "it is harmless", and the two must not share a spelling.
`tests/repository/protocol-keys.test.ts` re-earns the line against what `src/core/protocol-key.ts`
reads each key as, both ways: a key read as moving health carries the line, and a key carrying it is
one read that way. The line reaches no further than that. In particular it does **not** reach
`tests/core/health-witness.test.ts`, which names the two keys it has to excuse itself —
`healall_per`, whose share it cannot size, and `hp_per-allies`, which moves the maximum the two
percentages either side of it are read against. A figure the witness cannot add makes every later
comparison in that call wrong, and those two are the ones it cannot add.

**The evidence is always a measurement on the captures**, never a citation: having established that
the client only composes sentences, there is nothing in it left to cite. The measurement is the same
one every time, and it is taken by hand when an entry is written: admit the key to the witness and a
comparison must disagree **on a message carrying that key**. A verdict that cannot be attributed to
its own key is a cascade from a neighbour, and is not a verdict. No test takes it one key at a time;
`tests/core/health-witness.test.ts` holds only that what was read agrees with the health the
protocol states, over every recording at once.

**A key with no entry is let through**, and the witness is what pushes back: if it does report
health, its comparisons stop matching. That is the design, not a shortcoming — the alternative is an
entry per key with nothing behind it, which is the kind of bulk this directory exists to refuse.

### And who the figure is charged to

A key that reports a health figure raises a second question the panel cannot avoid answering: **who
did it**. Every entry stating `*Health:* moves health` answers it on one line, from a closed list:

```
*Cause:* the subject's own
```

| `*Cause:*`                 | means                                                                                                                                                    | held against                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `the subject's own`        | the published help says the effect belongs to the combatant it moved health on, so the two ends are one person                                           | `SELF_SOURCED_HEALING_KEYS`                                               |
| `the announcement's actor` | the figure sits on the message **target** and a skill announcement names the giver — the message's own where it carries one, the one before it otherwise | `HEALTH_CHANGE_BY_KEY`, the entries reading the target slot               |
| `the message actor`        | the protocol states the cause in the actor slot of the message itself                                                                                    | `KEY_FAMILY`'s unaccounted health and named damage, and the attack family |
| `the wound's actor`        | an **earlier** message announced the effect and named who applied it, and the figure says which application is ticking (**develop ADR 0022**)            | `WOUND_ANNOUNCEMENT_KEY` with `WOUND_TICK_KEY`                            |
| `nobody`                   | the protocol states no cause, and nothing else supplies one                                                                                              | the rest of `HEALTH_CHANGE_BY_KEY`                                        |

**Required exactly where `*Health:*` is, and refused everywhere else.** A key that reports no health
figure charges nobody with anything, so a line on it would be a claim with no consumer — **C9**'s
rule applied to a document.

`tests/repository/protocol-keys.test.ts` re-earns every token from `src/core/protocol-key.ts` **in
both directions**, so a key cannot be listed as the subject's own here and read some other way
there, nor read that way and left saying `nobody`. A phrase outside the list is **refused** rather
than read as silence, for the reason the health line gives: it would look more settled than silence
while checking nothing.

⚠️ **`the subject's own` is the one token backed by a citation rather than by a measurement**, and
the three keys carrying it say where the citation is in their own `*Evidence:*`. It is `[ASK]` to
give it to a fourth key.

⚠️ **Two keys can be written identically and answer differently.** `heal` and `poison` arrive in the
same shape — the subject in the actor slot, a literal `0` at the other end — and this line is where
they part: the help documents one of them as the Character's own effect and says nothing about who
applied the other. That is a reading of the documentation, not of the message, which is exactly why
it is written down per key instead of derived from the grammar.

---

## Keys the decoder reads

### `winner` — decoded

The combatants on the winning side, as a single string, names separated by a comma and a space.
Appears in a message that names no combatant at all: it is about the fight, not about anyone in it.

**One value is not a name.** `?` in place of the names is a fight nobody won: the client branches on
that value alone, and what puts a fight there is the cap on a fight's turns the help states under
`max_moves`. `src/core/fight-decoder.ts` reads it as the `drawn` outcome, naming nobody.
`docs/captured-fights.md` holds no drawn fight, so this rests on the client and the help rather than
on a recording.

_Shape:_ 39 occurrences; alone in its message; text

_Help:_ names `max_moves`

_Evidence:_ every occurrence in every captured fight has that shape, and each fight ends with
exactly one `winner` and one `loser`. For `?`: production build `1786514810315`, the same branch in
development build `1781609507010`, and the published help view,372 (read 2026-08-18) for the cap
that produces it.

### `loser` — decoded

The same, for the losing side. The client's case for this key has no branch for `?`, so the draw the
entry above reads is not a value this one carries, and `loser=?` is left unread rather than read as
a side of that name.

_Shape:_ 39 occurrences; alone in its message; text

_Evidence:_ as above, which measures the pair.

### `flee` — decoded

A fight broken off by an escape, which ends it for every combatant in it and names no side at all.
The message names the one combatant who used the item, and it does so in its **actor slot** rather
than in the key: the key's own value is never read by the client, so it arrives bare or valued and
neither shape may be assumed.

The captures carry none, so this entry omits the shape line and stands on the client and the help
instead. What the panel does with it — the word, and that it outranks a side the protocol named — is
`develop:docs/adr/0056-a-fight-broken-off-is-neither-a-loss-nor-a-draw.md`.

_Help:_ names `flee`

_Evidence:_ production build `ne0iTNdg` composes `msg_flee %name% %hp%` from the actor slot and
classes the line `txt` — not the `win` and `lose` that `winner` and `loser` set — in the same switch
as those two keys; the same branch is in cached production build `1785244275300`, so it is not new.
The published help view,372 (read 2026-09-06) documents the item that sends it: an escape is a
consumable carrying `action=flee`, and it interrupts the fight for every participant with health and
position kept. **No recording carries it**, which is why this entry states no `_Shape:_` line and
why `tests/core/fight-decoder.test.ts` re-earns the absence on every run.

### `+oth_dmg` — decoded

Damage that landed on a combatant the protocol names **by name**, alongside an attack aimed at
someone else. Value is `amount,kind,name(percent%)`; the percentage belongs to the named combatant,
not to the message target. The damage has already been reduced — unlike `+dmg`/`-dmg` there is no
second figure.

_Health:_ moves health

_Cause:_ the message actor

⚠️ **The middle member can be blank, and blank is the plain element.** A quarter of the occurrences
write it as a single space: 364 over `captures/` on 2026-10-09. The client spends that member on one
thing — `<b class=dmg"+D[1]+">`, production build `1785244275300` — and a class attribute of
`"dmg "` is the class `dmg`, so the game makes no distinction there. Read literally it made `dmg` a
second element beside `dmg`, splitting 107 952 points of physical damage into two rows nothing on
screen could tell apart (the corpus as it stood on 2026-08-13). Held by
`tests/core/fight-decoder.test.ts`.

⚠️ **A fourth member may follow: the whole percent the amount was weakened by, which moves
nothing.** Production build `CbZruYO9` reads it as `L[3]` and, wherever it is not `0`, composes
`msg_+oth_dmg %val% %name% %reduced%` instead of the plain key; the Polish dictionary words that key
as damage weakened by the percent (read 2026-12-20). The amount before it is already what reached
health: over `captures/2026-12-15-luvia-trop-vs-wzmocniony-snieznorog-1h_7gdt5-0.26.1.json` the
named combatant's snapshots fall by exactly the amounts stated (2026-12-20): in call 42, 11 403 −
698 − 823 = 9 882. The decoder checks it is a whole number from 0 to 100 and reads past it, and a
fifth member is unread. Held by `tests/core/fight-decoder.test.ts`.

_Shape:_ 1501 occurrences; on a message reporting damage; text

_Evidence:_ in every call where a target lost more health than the attack accounted for, the
shortfall equalled this amount exactly — 110, 247 and 123 in three separate calls (the corpus as it
stood on 2026-08-09). Three independent confirmations on real material, which is why this is not
read off the client's sentence template.

### `legbon_lastheal` — decoded

Healing stated **by name**, the mirror of `+oth_dmg` and the only key that restores health to
somebody neither side of its message names. Value is `amount,name(percent%)` — the figure first and
the name second, the opposite order from `+oth_dmg`, which is why the two cannot share a reader.

_Health:_ moves health

_Cause:_ the subject's own

_Shape:_ 14 occurrences; on a message reporting damage; text

_Help:_ names `lastheal`

_Evidence:_ article view,372 at the engine name `lastheal` (read 2026-08-12): a legendary bonus that
heals once per fight by a random amount when damage takes the holder below 18% of their pool, and
only when the blow was not lethal. Both halves close on our own material. The trigger reads off the
heal's own segment — what the combatant holds after, less what was restored, is what the blow left
them on — and every occurrence in `captures/` as of 2026-08-23 is under the documented 18%, the two
closest at 0.1675 and 0.1714 of the pool, which is what makes the threshold a line this material can
see rather than a bound nothing approaches. The arithmetic closes too, on every occurrence with a
stated health before it, to within 0.01% of the pool. Production build `1786514810315` splits the
value on the comma and renders the second member as `%val%`, which is where the order of the two is
read from.

⚠️ **It rides a group blow as readily as a single one**, which is why this entry's placement is
`on a message reporting damage` and not `on a blow`. Most arrive inside a message that also carries
`+oth_dmg` at nine other combatants, so the damage that triggered it is the segment naming the
healed combatant and not the message's own figures. A reader that took the whole message's damage
would attribute nine people's losses to one.

⚠️ **The bonus is stated before the blow that fired it, and the two share a percentage.** The
segment order is not the order of events: the heal comes first and the damage that took the holder
under the threshold follows it, both carrying the health the holder is left on afterwards. It only
becomes visible where the same combatant is struck **again** in the same message, because then a
third figure states a different percentage, as one does in
`captures/2026-08-23-tempest-grupa-vs-hildur-auto-1786514810315-none.json`. There combatant 466747
takes 2 798, is healed 7 987 beside a 2 416 hit stating the same 40.00%, and is then struck for 2
971 more; charging that last hit to the heal's own gap puts the reading 2 971 out on a pool of
29 823. So the damage that pairs with the bonus is the segments stating the bonus's own percentage
and nothing past them (`tests/core/last-heal-rule.test.ts`).

⚠️ **One message can state it twice.** A group blow can drop two holders below the threshold at
once, and the same recording carries the first — 466476 and 447544 healed in one message. A reader
counting messages rather than segments loses the second and reports nothing wrong.

⚠️ **The healer is the healed, and the message's actor is neither.** The actor is whoever struck the
blow; the help says the bonus is the **holder's** own and that the holder is the one it heals, so
the combatant named inside the value is both ends of it and is credited with giving it (engine name
`lastheal`, read 2026-08-19).

⚠️ **Read the value, never a slot.** Most occurrences ride a group blow whose target is a third
party, so both slots are the wrong combatant — the actor would credit whoever struck with healing
the one they struck, and the target would credit whoever that blow happened to land on.

⚠️ **The witness cannot see this one.** The capture that carried it first has no snapshot taken
before its messages — the whole fight arrives in one engine call — so the replay produces no
comparison for it at all, and the arithmetic above is held by `tests/core/last-heal-rule.test.ts`
instead. The fifth occurrence is not measurable there either, and for a different and documented
reason: a `healall_per` fired between the last health the protocol states for that combatant and the
heal itself, and that is health stated nowhere else.

### `heal` — decoded

Health restored to, or lost by, the combatant in the **actor** slot of a message whose target is
nobody: `<combatant>=<percent>;0;heal=<amount>`. The slot holds the subject here rather than an
actor, and no message of this shape names anyone else. Read as a positive health change; the client
will state a loss with a negative amount, which needs no special case because the figure is signed
(production build `DHSqC3Uh`, fetched 2026-10-06, words the figure gained or lost by its sign).

_Health:_ moves health

_Cause:_ the subject's own

⚠️ **The restoring direction only — and a negative figure is the same effect.** The figure is
signed, and the help accounts for a negative one: it states the accumulated value of this statistic
as the sum of `heal` and `adest` over equipment and blessings, and `adest` as an item bonus that
lowers the owner's share of it (article view,372, engine names `heal` and `adest`, read 2026-08-22).
Below zero the effect drains instead of restoring.

⚠️ The help and the material disagree on one point, and **V6** keeps the disagreement rather than
settling it: that same section states the accumulated value cannot fall below zero.

_Help:_ names `( heal )`

⚠️ The older development build `1781609507010` passes `multi[1]` straight through, with no absolute
value and no direction. This entry is why production decides: read there, the member looks like a
plain number, and the half that makes it legible is missing.

_Shape:_ 3020 occurrences; alone in its message; text

_Evidence:_ of the four ways to sign `heal` and `poison`, only healing added and poison subtracted
closes the stated percentages, which `tests/core/health-witness.test.ts` holds over every recording.

### `poison` — decoded

Damage over time, same shape and same slot as `heal`, read as a negative health change.
**Unattributed by construction:** the protocol does not say who applied it, so nothing downstream
may credit it to anyone — unknown is allowed here and a guessed name is not (`AGENTS.md`).

⚠️ **And no earlier message names it either — the `injure` join fails here on both halves.** The
wound join (**develop ADR 0022**) fills a missing end from an announcement an earlier message of the
same fight carried, which takes three things: a key announcing the effect, a figure on that key, and
a documented rule making one application the owner of what is ticking. This key has neither the
announcement nor the rule — see _Evidence:_. What the gate re-earns is the reading that follows:
`tests/repository/protocol-keys.test.ts` holds the _Cause:_ line below, nobody, against what the
decoder charges the tick to.

_Health:_ moves health

_Cause:_ nobody

_Shape:_ 1238 occurrences; anywhere; text

_Help:_ names `poison`

_Evidence:_ as above. Before it was read, the first disagreement it caused was
`-10000249=76.05;0;poison=563`. That nobody can be named for it rests on two sources rather than on
the message: the client's key list carries no `+poison` beside `poison` the way it carries `+injure`
beside `injure` (production builds `1786514810315` and `53XkBRxF`, whose lists are identical key for
key, and the list `frozen/protocol-keys.ts` holds), and the help's table of damage over time —
article `view,372` (read 2026-08-19) — puts poison among the types a fresh application does **not**
overwrite, deep wound being the other: a later hit extends what is already ticking and only the
highest figure counts, so even an announcement would not say whose tick this is. Its source is given
there as weapons and skills that apply poison, and a weapon doing it is stated nowhere in the
protocol.

⚠️ **The same article states how long an application runs, and the panel draws none of it.** Under
the weapon attributes `poison1, of_poison1` it gives each tick as firing before the turn of the
opponent it was applied to (read 2026-09-22); how long, and on whose clock, is
`docs/auras-standing.md`'s. A weapon's application is announced nowhere, so a hit renewing the
poison can be invisible; a tooltip row says the poison stands and never for how long (**develop ADR
0112**).

### `fire` — decoded

Elemental damage over time — `poison`'s twin, and the client writes it as one. Same slot, same sign,
same optional second member, so it needed no rule of its own. **Unattributed by construction**, for
`poison`'s reason: nothing in the message says who set the target alight.

⚠️ **Overwritten, and still nobody's — the half of the `injure` join `poison` lacks, without the
other half.** The help's table of damage over time puts fire among the types a fresh application
**does** overwrite, which is the rule the wound join runs on (**develop ADR 0022**). What is missing
here is the announcement: the client's key list carries no `+fire`, so nothing states that an
application happened, let alone with what figure. The captures as the set stood 2026-08-19 show what
reading the neighbouring message instead would come to — all 12 ticks fall on one combatant, the
figure changes across the fight (96, then 97, then 117 twice, then 124 for the last eight), and the
blow standing before them belongs to eight different combatants
(`git show v0.10.1:docs/specs/the-ends-a-figure-names.md`).

_Health:_ moves health

_Cause:_ nobody

_Shape:_ 137 occurrences; alone in its message; text

_Help:_ names `( fire )`

_Evidence:_ production build `1786514810315` composes `msg_fire %name% %val%` from the **actor**
slot and splits the value on the comma exactly as `poison` does, and the same bundle counts the key
into its own damage total — `updateStat("damage-fire", …)` beside `damageSum += createDmgStat(…)`.
The help at article view,372 (read 2026-08-09) documents `fire` as a damage type carried by weapons
and set on a monster by its profession, which settles what it is and not what the key reports. The
captures settle that: all 12 occurrences sit on one combatant in
`captures/2026-08-15-tempest-grupa-vs-draugr-1-1786514810315-none.json`, against a pool of 184 680,
and before it was read the witness disagreed on every one of them and on nothing else. Reading it
closed all 12 first try. That the type is overwritten rather than extended is the same article's
table of damage over time (read 2026-08-19), and the absence of `+fire` from the client's list is
`frozen/protocol-keys.ts`, re-earned by `tests/repository/protocol-keys.test.ts`.

⚠️ **`frost` shares that branch in the client and is not read.** No capture carries one, so an entry
for it would be a verdict with nothing behind it — it stays unread and loud (`PRODUCT.md`'s first
pillar), which is the only honest state for a key nobody has measured.

### `light` — decoded

The third of that branch, and `fire`'s twin down to the arm the client composes it in. Same actor
slot, same sign, same optional second member, so it needed no rule of its own either. **Unattributed
by construction**, for `poison`'s and `fire`'s reason: nothing in the message says who called the
lightning down.

⚠️ **Nobody's, and for the narrower of the two reasons.** The client's key list carries no `+light`,
so nothing announces that an application happened — the same missing half that keeps `fire` from
being read the way the wound join reads one (**develop ADR 0022**). Here there is not even a figure
to match one against, and every occurrence falls on the one opponent of the recording it is in —
measured over the set as it stands 2026-08-26, two recordings carry the key and each ticks on a
single combatant throughout — so the neighbouring message would be the only thing left to read and
that is the guess this repository refuses (`AGENTS.md`).

_Health:_ moves health

_Cause:_ nobody

_Shape:_ 115 occurrences; alone in its message; text

_Help:_ names `( light )`

_Evidence:_ production build `1786514810315` composes `msg_light %name% %val%` from the **actor**
slot, splitting the value on the comma into a second sentence exactly as `fire` does, in the arm
directly beside it. The help at article view,372 (read 2026-08-23) documents it twice: once as a
damage type carried by weapons, and once in the list of effects a monster's profession can apply,
beside `poison` and `wound` — which settles what it is and not what the key reports. The captures
settle that, by the only evidence this repository takes for a key that moves health: the 27
occurrences it had then all sat on one combatant in
`captures/2026-08-23-tempest-grupa-vs-hildur-1786514810315-none.json` against a pool of 279 072, and
before it was read the witness disagreed 195 times, on that combatant and on nothing else in the
corpus. The 12 that `captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json` added on
2026-08-26 are the same shape — one combatant ticked, the recording's single opponent — and the
witness judges that fight and agrees. Reading it closed every one first try and introduced no
disagreement anywhere (`tests/core/health-witness.test.ts`). The absence of `+light` from the
client's list is `frozen/protocol-keys.ts`, re-earned by `tests/repository/protocol-keys.test.ts`.

### `anguish` — decoded

**Krwawa udręka** — the bleeding a legendary bonus lays on the target of a blow, ticking afterwards.
The fourth key written exactly as `poison`, `fire` and `light` are: the subject in the actor slot of
a message naming nobody at the other end, one figure, read as a negative health change.

_Health:_ moves health

_Cause:_ nobody

_Shape:_ 86 occurrences; alone in its message; a whole number

_Help:_ names `anguish`

_Evidence:_ the health witness reaches this key's fight and closes on it — 421 comparisons in
`captures/2026-08-25-luvia-grupa-vs-mamlambo-auto-none-0.8.1.json`, all agreeing, and flipping
either the sign or the slot breaks them (`tests/core/health-witness.test.ts`). The figure is legible
without that too: in that recording every one of the eleven ticks states 184 against a pool of 43
092 and moves the stated percentage down by 0.42 to 0.43 points, which is what 184 of that pool
comes to. The published help documents the effect at article `view,372` under the engine name
`anguish` (read 2026-08-25) — a legendary bonus applying bleeding damage to the target of a blow,
spread over five turns, occurring only where the blow met no evade, `arrowblock` or `parry`, with
the damage given by a formula over the item's apparent level and the character's base attributes.
Production build `1786514810315` composes it from the actor slot off `c.tmpHpp` and splits the value
on the same comma `poison` and `fire` split on; no occurrence here carries a second member. What
this reading rests on beyond the arithmetic — that a tick is charged to the combatant it ticks on
and never to whoever applied it — is measured by `tests/core/anguish-rule.test.ts`. Three recordings
carry it as the set stood 2026-08-25, and the two against a Draugr are what make the refusal legible
rather than theoretical: in `captures/2026-08-25-luvia-grupa-vs-draugr-none-none.json` two
combatants apply the bleed to one opponent and 25 ticks come back off it, each stating one of
several figures and none of them announced.

### `heal_target` — decoded

Healing directed at the message **target**, which is what separates it from `heal`: same figure,
same sign, the other slot. The only key of this family that does not put its subject in the actor
slot, and the reason the decoder carries a slot per key rather than assuming one.

⚠️ **Being a self-cast is not what makes those three self-sourced.** This key is charged to whoever
announced it, whether or not that is the combatant it healed; the other three are charged to the
healed because the **help** says the effect is theirs. A round reading "actor equals target" off
this entry and applying it to those would be reading the grammar where the difference is in the
documentation.

_Health:_ moves health

_Cause:_ the announcement's actor

_Shape:_ 133 occurrences; on a skill announcement; a whole number

_Evidence:_ reading it on the target closed every comparison in the calls that carry it, first try
and with no adjustment. Read on the actor instead, the same calls disagree.

### `npc_heal` — decoded

Health restored to a **monster**, stated on a message that names two combatants and charged to the
first of them. The one key of this family where two ends are named and the figure belongs to the
actor rather than to the target: `heal_target` directly above names two and belongs to the second,
and the client builds both sentences from the same template with a different name in the hole.

_Health:_ moves health

_Cause:_ the message actor

_Shape:_ 13 occurrences; alone in its message; a whole number

_Help:_ names `( heal )`

⚠️ **That line is the stem, and the stem documents a different mechanic.** Article `view,372`
carries no `npc_heal` and describes no monster-side restoration; what it carries under the engine
name `heal` is the Character's own over-time statistic, which is the key three entries above and not
this one (searched 2026-08-25, for the full key and for the mechanic by name). This register asks
that a claim of silence try the stem, and this is what trying it found: a documented word for
something else.

_Evidence:_ production build `1786514810315` composes `msg_heal_target %target% %val%` from
`c.name`, where `heal_target` on the branch immediately above composes the identical sentence from
`d.name` — and `c` is the slot `heal` is already read in. The health witness agrees: reading it on
the actor closed every comparison in the calls that carry it, and reading it on the target breaks
them (`tests/core/health-witness.test.ts`). On
`captures/2026-08-25-luvia-grupa-vs-mamlambo-auto-none-0.8.1.json`, the first recording to carry it:
two occurrences stating 1724 each raise the actor's stated percentage by exactly 4.00 points of a 43
092 pool, and a third states `0` and moves nothing — the zero being the reason
`tests/core/npc-heal-rule.test.ts` exists, since a key read only above zero passes every arithmetic
check here and still loses a restoration the game reported. Every recording carrying it since reads
the same, whatever the pool: that test asks the rule of each of them and names which they are, so
how many there are is not written here.

### `legbon_holytouch_heal` — decoded

Healing, same shape and slot as `heal`, from a legendary bonus rather than a spell. Read
identically; nothing about its **figure** needed a separate rule, and what it does need is a line
saying whose the healing is — the help settles that and the protocol does not.

_Health:_ moves health

_Cause:_ the subject's own

_Shape:_ 171 occurrences; alone in its message; a whole number

_Help:_ names `holytouch`

_Evidence:_ found by the witness rather than looked for. With `heal`, `poison` and `injure` read,
three comparisons still disagreed, all for one combatant and all by the same six percentage points —
`legbon_holytouch_heal=976` against a maximum of 16278, in the corpus as it stood on 2026-08-06.
Reading it closed them.

### `injure` — decoded

Damage, applied where it appears — same shape and slot again. A **different key** from `+injure`,
which is not damage, and each is measured on its own evidence: what `+injure` carries says nothing
of `injure`.

_Health:_ moves health

_Cause:_ the wound's actor

_Shape:_ 225 occurrences; alone in its message; text

_Evidence:_ it could not be settled at all until `heal` and `poison` were read, because every call
containing it also contains one of those and the witness declined them all. Once they were read, the
residue was exact, over the corpus as it stood on 2026-08-06: after `-10000249=99.95;0;injure=148`
the stated percentage sat 148 below the arithmetic, and reading it as damage turned that
disagreement, and eighty-odd others, into agreements.

⚠️ **Every tick's wound was applied by somebody the protocol named, and `*Cause:*` above is where
that is read.** The wound arrives carrying the figure its own announcement stated, and the help says
a combatant carries one at a time: article `view,372` at the engine name `injure` (read 2026-08-18)
states that the damage does not accumulate and is overwritten by the freshest value applied to that
opponent. So the freshest `+injure` against a combatant is whose wound is ticking, and the figure
says which one it is. Measured over `captures/` as the set stood 2026-08-19: every tick lands on a
combatant already carrying a wound, and every one states exactly what that wound announced — on
material where a combatant was wounded by three others, which is what makes _freshest_ a claim
rather than a coincidence. Re-earned by `tests/core/injure-rule.test.ts`, and the join is made in
`src/core/fight-statistics.ts` rather than in the decoder — **develop ADR 0022** carries why, and
what a tick stating anything else is charged to.

⚠️ **A tick may state a second member, and then the figure is not the wound's.** Production build
`DHSqC3Uh` splits the value on a comma and composes the two-member form with `%val1%` as the
percentage the damage was weakened by, which the client's dictionary (build `1785244275300`) prints
as the figure weakened by that much; the figure read as health is the first member, already
weakened. So the join takes the wound's figure weakened by the stated percentage, rounded up:
measured over `captures/2026-10-04-tempest-grupa-vs-umibozu-DHSqC3Uh-0.22.0.json`, where every tick
of nine wounds is weakened by 10, every one agrees, and `737 → 664` rules out rounding to nearest.
What weakened them the message does not say. `tests/core/injure-rule.test.ts` re-earns the rule over
the material, both forms.

### `healall_per` — decoded

Healing by a share of **maximum** health, floored, reaching every combatant on the caster's side and
nobody on the other, and capped. The caster is the actor, and usually the target as well — but five
of the nine casts on `captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json` state a
different id there, so reading the caster from the target slot would credit the wrong combatant.
Read the actor slot, and read it always: those casts are the whole reason this sentence names a slot
rather than a habit.

⚠️ **A partly sized cast keeps both events.** Where six of eight side-mates could be sized, the
figures for the six are drawn _and_ the cast goes on being counted as missing, so a partial answer
can never be read as a whole one (**develop ADR 0010**). No recording produces one; the shape is
held by hand-built fights instead.

⚠️ **A cast on a side `lowheal_per-enemies` reaches is refused, and only that cast.** Where no
reduction stands the casts are sized; whose side a reduction reaches, and what the material holds of
it, is that key's entry below.

⚠️ **One shape of this key's own value is unmet and would be misread.** The same production build
splits the value on a comma and composes a different sentence when there are two members —
`msg_healall_per_multi %name% %val% %val2%` against `msg_healall_per %name% %val%` — the way `heal`,
`injure` and `poison` do. No occurrence in the captures carries a comma, so the second member has
never been seen and is not read. The reader takes the value whole, which answers `null` on a
two-member value and refuses to size the cast — the safe direction, and stated here because it is
the one that would otherwise be found by a wrong figure rather than by a missing one.

⚠️ **Two captures took a second reading to reach**, and they are the interesting ones:
`captures/2026-08-15-tempest-grupa-vs-draugr-1-1786514810315-none.json` and
`captures/2026-08-15-tempest-grupa-vs-hildur-1-1786514810315-none.json` open with a payload carrying
297 and 354 messages and no snapshot beside it, so the first snapshot sits _after_ eight casts
nothing could size. Unwinding the snapshot alone refused both outright. The messages in that opening
state health percentages of their own, and in both captures every one of the eleven combatants is
stated before the first cast — so the entry health is unwound from the first statement about each
combatant, and the snapshot is the fallback rather than the anchor. Five of those eleven are stated
by a `step` or a skill announcement, which is why those two events carry a health percentage they
have no figure of their own to go beside.

⚠️ **The health witness judges the engine calls carrying this key, and agrees.** The arithmetic
closes with no disagreement anywhere (`tests/core/health-witness.test.ts`). A fight carrying all of
its casts in an opening call with no snapshot in front of it is one the replay cannot judge whatever
the call contains. Where it can judge, that is the protocol's own stated percentages confirming a
figure derived from something else entirely, which is the only evidence this repository accepts for
a key that moves health.

_Health:_ moves health

_Cause:_ the message actor

_Shape:_ 141 occurrences; on a skill announcement; a number

_Help:_ names `healall_per`, `lowheal_per-enemies`, `heal_per-enemies`

_Evidence:_ article view,372 at the engine name `healall_per` (read 2026-08-18, first read
2026-08-09) for the four clauses, none of which the protocol states. The reducer at its own engine
name `lowheal_per-enemies` (read 2026-08-18) lists the three effects it reduces and this key is one
of them; `heal_per-enemies` (read 2026-08-18) appears only among the modifiers of the health that
comes off equipment and reduces nothing here. All three are on the `*Help:*` line rather than in
this prose, because a help claim stated in prose is a help claim nobody re-runs. Production build
`1786514810315` for the battle-log composition of `lowheal_per-enemies` and for the two-member split
of this key's own value. Measured on every group fight that carries the key; the casts standing
alone in their engine call are the ones read, so their health deltas are attributable to nothing
else. The share is of the maximum — 7162 restored on a maximum of 23874 at 30%, where 30% of that
combatant's remaining 8749 would be 2624. It floors: a share landing on 5629.5 moved 5629. Capping
at the entry health reproduces every reading whose entry health the capture holds, and the readings
that separate the two caps sat exactly at their entry health while short of maximum and gained
nothing. Dropping the cap entirely reports 81% more healing than happened (the corpus as it stood on
2026-08-14). Held by `tests/core/combatant-health.test.ts`, which also holds the exclusion:
something has to be excluded for a missing entry health and something has to survive it, or the cap
is confirmed against nothing.

### `bandage` — decoded

Health a combatant restores to themselves, stated on the announcement of whatever ability carries
the effect:
`<combatant>=<percent>;<the same combatant>=<percent>;
tspell=…;skillId=…;bandage=<amount>`. Both
ends are named and they are one person, so nothing here is inferred — this is not a half-named
figure and not a self-sourced one either (`CONTEXT.md`).

_Health:_ moves health

_Cause:_ the message actor

_Shape:_ 1 occurrences; on a skill announcement; a whole number

_Help:_ names `bandage`

_Evidence:_ article `view,372` at the engine name `bandage_per` (read 2026-08-26) gives the effect
as above; the article does not print the bare key, and the phrase counted for this entry occurs
there inside that name. Production build `53XkBRxF` composes `msg_aura-bandage %val% %name%`, with a
`msg_aura-bandage-multi %val% %val2%` branch where the value splits on a comma — the two branches
`heal`, `poison` and `injure` each take. The figure is health of this protocol's units: on
`captures/2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0.json` the single occurrence states 2488
against a pool of 15 553 and raises its subject's stated percentage from 36.84 to 52.83, where 2488
of that pool is 16.00 points. `tests/core/bandage-rule.test.ts` re-earns it.

### `?dmg*` — decoded

Damage. The client has no case labels for these: its default branch matches a key whose characters
1–3 are `dmg`, treats `+` as dealt and anything else as taken, and calls everything outside that an
unknown parameter. We mirror the rule rather than listing the family, so a kind the game has never
sent still decodes.

_Health:_ moves health

_Cause:_ the message actor

_Help:_ names `fizyczne`, `dystansowe`, `pomocnicze`, `ogień`, `zimno`, `błyskawice`, `trucizna`

_Evidence:_ the default branch of the battle switch, production build `1785244275300`, identical in
the development build. Which sign is the damage that landed was measured rather than read: health
drop matched the sum of `-dmg*` in 22 of 26 comparisons and the sum of `+dmg*` in **none**, over the
recordings of 2026-08-09 (`c2aa329`).

**The panel's word for each of these is the game's, and the line above is where it is held.** The
client has no case label to read a name off, so the article is the only source there is: its
`Typ obrażeń` table names the types and its `dmgmul…` bonus list names them again beside the engine
name of the bonus raising each. `ELEMENT_WORD_BY_KEY` in `src/ui/panel-words.ts` carries them and
`tests/ui/panel-words.test.ts` re-earns every one against the frozen counts. **develop ADR 0073.**

### `-dmga` — decoded

The one member of the family above with an entry of its own, because it is the one the published
help names. **Obrażenia nieuchronne**: applied damage the ordinary defences do not reach, which is
the word the panel draws it under.

_Health:_ moves health

_Cause:_ the message actor

_Shape:_ 1520 occurrences; on a blow; a whole number

_Help:_ names `nieuchronne`, `dmgmulcombo`

_Evidence:_ article view,372 (read 2026-09-10) gives this damage a section under that name and the
engine name of the item bonus raising it, `dmgmulcombo`. It states which effects deal it — one
scaling with combination points, one reflecting damage back at whoever struck — that it reaches the
log in the attack, the skill and the over-time sections alike, and that two named effects reduce it
and nothing else does: neither armour nor resistance is among them. The key's own spelling is absent
from the article, which is `+crit`'s case rather than a silence — documented effect, undocumented
name.

⚠️ **No recording states a raw half, and the help is why.** Every other element in `captures/` pairs
`+` and `-` inside one message; this one is applied-only in all of them, measured 2026-09-10. There
is nothing for a raw side to be raw against when the reductions the protocol reports do not apply,
so the element has one entry here and not two. A `+dmga` arriving is a finding, not a gap: it would
mean the key is reduced by something after all.

⚠️ **It rides the reflected-damage key and is not the same figure.** On
`captures/2026-08-25-luvia-grupa-vs-draugr-auto-none-none.json`, 111 of the 119 messages carrying
this key carry `+taken_dmg` as well, and the two figures agree on 85 of those — leaving 26 where
they differ and 8 where this key arrives alone. Which is the raw side of which is settled against
`+taken_dmg` below, and against this key not at all.

### `+thirdatt` — decoded

The **Third Blow** rolled: an extra auxiliary attack fired alongside the ordinary one, stated raw.
Damage the shape above cannot reach, because the key carries no `dmg` marker — `DAMAGE_KEYS` in
`src/core/protocol-key.ts` names this pair instead, which is the one exception the family rule has.

_Shape:_ 59 occurrences; on a blow; a whole number

_Help:_ names `thirdatt`, `trzeci cios`

_Evidence:_ article view,372 at the engine name `of-thirdatt` (read 2026-08-09) describes the event
as an additional auxiliary attack rolled between the main weapon's minimum and maximum damage, and
says its damage is reduced by the same effects as other auxiliary damage — which is the raw and
applied pair the protocol sends. Measured over the corpus as it stood on 2026-08-12: 932 → 507, 1130
→ 694, 968 → 540, raw above applied in all three. Production build `1786514810315` renders it into
the same column the default damage branch writes to.

**Alongside is the load-bearing word, and it is guarded rather than read.** A granted attack
arriving as a message of its own would make `blowsWithoutSkill` — the count `Zwykły cios` draws —
report one swing as two, and this pair is the only granted-attack effect that reaches the protocol
at all. Every occurrence in `captures/` states an ordinary damage figure in the same message, which
`tests/core/fight-decoder.test.ts` re-earns; a recording where one arrives alone fails the gate.

### `-thirdatt` — decoded

The same blow, applied. This is the half that moves health.

_Health:_ moves health

_Cause:_ the message actor

_Shape:_ 58 occurrences; on a blow; a whole number

_Help:_ names `thirdatt`, `trzeci cios`

_Evidence:_ ⚠️ **earned on the health arithmetic, not on the help.** While both halves went unread,
`tests/core/health-witness.test.ts` disagreed eight times in
`captures/2026-08-12-tempest-grupa-vs-draugr-2-1786514810315-none.json`, every one in the direction
of too little damage decoded. Reading this half closes all eight and opens no disagreement anywhere
else. That is the protocol's own stated percentages settling it, which is the only evidence this
file accepts for a key that moves health.

### `-absorb` — decoded

Damage physical absorption stopped before it reached the target's health. It is drawn from a pool
the character began the fight with, so it is counted as dealt and taken (ADR 0012), under the
element it took from (ADR 0045).

_Shape:_ 646 occurrences; on a blow; a whole number

_Help:_ names `absorb`, `absorpcja`

_Evidence:_ the game's published help, article view,372, at the engine name `absorb` (read
2026-08-09), describes it as a reduction of the physical damage a character is taking at that
moment, capped at a share of the blow and drawn from a pool that runs out — which is why the figure
is sometimes far below that cap. `absorpcja` is the article's own word for it and is what the panel
draws it under (**develop ADR 0077**). **Bare, without the kind**: over the dump fetched 2026-09-09,
read 2026-09-11, the nominative `absorpcja fizyczna` occurs **not once** — the article qualifies the
kind only in the oblique cases, where it is contrasting this absorption with the other two it names.
Production build `1785244275300`: the branch appends to a log slot and assigns nothing. 45
occurrences on `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, every one with
a value that reads as an integer — which the `*Shape:*` line above re-earns over every recording
since.

### `-absorbm` — decoded

The same for magical absorption, which the help documents against fire, cold and lightning rather
than physical damage, with a higher cap.

⚠️ **One figure per blow, never per element, and the split is not recoverable.** The help's order of
reduction within a blow (article view,372, read 2026-10-07) is armour, then both absorptions, then
the elemental resistances. What a pool took of each element therefore depends on the target's
armour, its resistance to each element and what was left in the pool, and the log states none of
them. On `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, call 10, a blow puts
out fire 1989 and cold 841, lands fire 96 and cold 8, and states `-absorbm=1629`. Cold may have
given the pool anything from 0 to 833 of it, and fire the rest. Every split in between agrees with
the message, so the part stands under every element that could have given it (ADR 0045). Sharing it
in proportion would state a figure the game never gave. Physical absorption meets the same where
physical and ranged damage ride one blow.

_Shape:_ 332 occurrences; on a blow; a whole number

_Help:_ names `absorbm`, `absorpcja magiczna`

_Evidence:_ article view,372 at the engine name `absorbm` (read 2026-08-09), and the same branch
shape in production build `1785244275300`. 27 occurrences on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`. Unlike the physical one
above, this kind is named in full wherever the article names it, which is why the panel's word for
it carries the kind and the physical one does not (**develop ADR 0077**).

### `-blok` — decoded

Damage a block stopped. The help ties the event to defending and to carrying a shield, so unlike the
two above it can be absent from a combatant entirely. A block is a chance and drains no pool, so it
stays prevented rather than dealt (ADR 0012).

_Shape:_ 352 occurrences; on a blow; a whole number

_Help:_ names `blok`

_Evidence:_ article view,372 at the engine name `blok` (read 2026-08-09), and production build
`1785244275300`, where the branch has the same shape as the absorption pair. 9 occurrences on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json` — too few to measure alone,
which is why it is grouped with them.

### `+crit` — decoded

A critical hit fired on this blow. **Carries no figure at all**: the protocol states the key and
stops, and the client's branch composes its sentence without reading a value.

_Shape:_ 1126 occurrences; on a blow; no value

_Help:_ names `crit`

_Evidence:_ article view,372 at the engine name `crit` (read 2026-08-09) lists it among the events
an attack can produce. Production build `1785244275300`: this branch is one of the two in the family
that interpolates nothing. Every occurrence arrives with no value, which is why a value would make
it unread again rather than a flag with a number dropped beside it.

### `+of_crit` — decoded

A critical hit with the **offhand weapon** fired on this blow. Carries no figure: the protocol
states the key and stops.

_Shape:_ 102 occurrences; on a blow; no value

_Help:_ names `crit`

_Evidence:_ production build `1786514810315`, the battle-message branch `case"+of_crit"` composes
its sentence as `_t("msg_+of_crit")` — no `%val%` hole, which is the membership rule
`PROC_END_BY_KEY` states. The neighbouring `-blok` branch reads `_t("msg_-blok %val%",{"%val%":…})`
in the same switch, so the difference is the client's own and not an inference from our material.

⚠️ **The help documents the effect and never prints this key.** Article view,372 (read 2026-08-09)
has a section on the offhand critical hit — it states that offhand damage cannot be evaded, and that
`lowcrit` lowers the chance of both the main and the offhand variant — but the engine name beside
that section is absent. Phrases tried and nil: `of_crit`, `critof`, `ofcrit`, `crit_of`. The stem
`crit` is what the article carries, which is why the line above claims that and not silence:
_documented effect, undocumented name_ is a different finding from _undocumented_. The same build
corroborates the meaning outside the battle log — `this.of_crit` writes the character stat
`helper-crit-chance`.

### `+pierce` — decoded

Armour piercing fired on this blow — the help states that within such a blow the target's armour
does not reduce the damage. No figure, like `+crit`.

_Shape:_ 504 occurrences; on a blow; no value

_Help:_ names `pierce`

_Evidence:_ article view,372 at the engine name `pierce` (read 2026-08-09), and production build
`1785244275300`. Every occurrence arrives with no value.

### `-pierceb` — decoded

The answer to the key above, and the one flag here that belongs to the **defence**: the help gives
it as an event that can occur only after `+pierce` has, and that switches off the effects that event
triggers. So the armour piercing is the striker's doing and the block of it is the struck
combatant's, which is the split the sign alone would not have given — the same shape
`-legbon_cleanse` and `-legbon_glare` have, and the reason `PROC_END_BY_KEY` in
`src/core/protocol-key.ts` places all three at the target's end.

_Shape:_ 12 occurrences; on a blow; no value

_Help:_ names `pierceb`

_Evidence:_ article view,372 at the engine name `pierceb` (read 2026-08-09), which gives it as a
shield statistic, always expressed as a probability, arising during defence, and states both that it
occurs only after armour piercing has and that no skill or attribute can lower the chance of it.
Production build `1786514810315` composes `msg_-pierceb` with no `%val%` hole, which is what admits
it to the flag family rather than to the declarations; the development build `1781609507010` carries
the same branch with its original comment.

⚠️ **Four flags of this family are documented, and a search by the wrong phrase finds none of
them.** They are `+legbon_verycrit`, `+legbon_curse`, `-legbon_cleanse` and `+legbon_holytouch`,
below. `legbon`, `tenacity`, `acdmg_destroyed` and `dispel` are not names the help prints. The help
joins an article to a key through the engine name in parentheses, and for these four that name is
the key's **stem**: `verycrit`, `curse`, `cleanse`, `holytouch`. Searched by the stem (read
2026-08-09), the help answers to all four and describes each in full.

### `+stun` — decoded

The target's turn was blocked by this blow. The help documents the event, and notes it also appears
under several other display names — which is why the key, not the sentence, is what identifies it.

_Shape:_ 129 occurrences; on a blow; no value

_Help:_ names `stun`

_Evidence:_ article view,372 at the engine name `stun` (read 2026-08-09), the shared measurement
above, and production build `1785244275300`. 9 occurrences on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`.

### `+stun2-d` — decoded

**Ogłuszenie** — the same event as `+stun`, from the statistic a monster carries for it, and in the
arrow-shaped one of the five variants the client spells (`+stun2`, `-c`, `-d`, `-f`, `-l`). A proc:
it states no figure and the blow it rides already reports its damage.

_Shape:_ 4 occurrences; on a blow; no value

_Help:_ names `stun2`

_Evidence:_ article `view,372` at the engine name `stun2` (read 2026-08-24) gives it as a monster's
statistic deciding the chance of the Ogłuszenie event, fired while the monster attacks and costing
the Player two turns, during which no block, evade, parry or arrow-block can occur. Production build
`1786514810315` composes `msg_+stun2-d` with no `%val%`, on the same switch as `msg_+stun` and
`msg_+acdmg_destroyed`. 4 occurrences on
`captures/2026-08-24-tempest-tropiciel-vs-centaur-1786514810315-none.json`, and none elsewhere as
the set stood 2026-08-24. Which of the other four the material carries is each one's own `_Shape:_`
line, or its absence.

### `+stun2` — decoded

The same Ogłuszenie as `+stun2-d` above and off the same statistic, in the bare one of the five
variants the client spells (`+stun2`, `-c`, `-d`, `-f`, `-l`). A proc: it states no figure and the
blow it rides already reports its damage.

_Shape:_ 14 occurrences; on a blow; no value

_Help:_ names `stun2`

_Evidence:_ article `view,372` at the engine name `stun2` (read 2026-08-25) gives it as a monster's
statistic deciding the chance of the Ogłuszenie event, fired while the monster attacks and costing
the Player two turns, during which no block, evade, parry or arrow-block can occur. Production build
`1786514810315` composes `msg_+stun2` with no `%val%`, on the same switch as `msg_+stun` and
`msg_+acdmg_destroyed`. 4 occurrences on
`captures/2026-08-25-luvia-grupa-vs-mamlambo-auto-none-0.8.1.json`, and none elsewhere as the set
stood 2026-08-25.

### `+stun2-c` — decoded

The same Ogłuszenie as the two above and off the same statistic, in the frost-shaped one of the five
variants the client spells (`+stun2`, `-c`, `-d`, `-f`, `-l`). A proc: it states no figure and the
blow it rides already reports its damage.

⚠️ **The material cannot say which variant this is, and the production bundle cannot either.** Every
recording carrying the key is against the same monster, and every one of that monster's blows
carries `+dmgc` in all of them — 23 of 23 on
`captures/2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0.json`, 20 of 20 on
`captures/2026-08-27-luvia-grupa-vs-amaimon-2-53XkBRxF-0.9.0.json`, 11 of 11 on
`captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json` — so nothing there distinguishes a
frost-shaped stun from any other, and production states only that the key composes a sentence. No
recording against this monster settles it. The variant is the development build's answer — see the
evidence below.

_Shape:_ 20 occurrences; on a blow; no value

_Help:_ names `stun2`

_Evidence:_ article `view,372` at the engine name `stun2` (read 2026-08-25) gives it as a monster's
statistic deciding the chance of the Ogłuszenie event, fired while the monster attacks and costing
the Player two turns. Production build `53XkBRxF` composes `msg_+stun2-c` with no `%val%`, on the
switch that composes `msg_+stun2` and `msg_+stun2-d` the same way. Which of the five variants it is
comes from the development build `1781609507010`, which keeps each branch's rendered sentence in a
comment beside it: production cannot confirm that half at all, because the wording is not in the
bundle — the client fetches it. 4 occurrences on
`captures/2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0.json` and 5 on
`captures/2026-08-27-luvia-grupa-vs-amaimon-2-53XkBRxF-0.9.0.json`, and none elsewhere as the set
stood 2026-08-27 — both against the same monster, which is the only one in the material with the
statistic.

### `+stun2-f` — decoded

The same Ogłuszenie as the three above and off the same statistic, in the fire-shaped one of the
five variants the client spells (`+stun2`, `-c`, `-d`, `-f`, `-l`). A proc: it states no figure and
the blow it rides already reports its damage.

⚠️ **No recording carries it, and the file that prompted this entry is not one.** A fight handed
over on 2026-09-16 against a Choukker on `luvia`, build `Bb28FQty`, states the key twice and states
no snapshot beside it, so an intake refuses it and it is a report rather than evidence (develop ADR
0053). It would not have settled the variant either: all thirteen of that monster's blows carry
`+dmgf`, so nothing in them tells a fire-shaped stun from any other — the wall `+stun2-c` above
stands at, reached a second time. What the key is comes from the client, which is where `-c`'s
answer came from too, and a snapshot has nothing to say about a proc that moves no health.

_Help:_ names `stun2`

_Evidence:_ article `view,372` at the engine name `stun2` (read 2026-08-25) gives it as a monster's
statistic deciding the chance of the Ogłuszenie event, fired while the monster attacks and costing
the Player two turns. Production build `Bb28FQty` composes `msg_+stun2-f` with no `%val%`, on the
switch that composes `msg_+stun2`, `msg_+stun2-c` and `msg_+stun2-d` the same way. Which of the five
variants it is comes from the development build `1781609507010`, which keeps each branch's rendered
sentence in a comment beside it: the `-f` branch's names a burning, where `-c`'s names a freezing
and `-l`'s a lightning strike. The sentences themselves stay in that bundle and are not copied here
(`AGENTS.md`). Absent from `captures/` as the set stood 2026-09-16.

### `+stun2-l` — decoded

The same Ogłuszenie as the four above and off the same statistic, in the lightning-shaped one of the
five variants the client spells (`+stun2`, `-c`, `-d`, `-f`, `-l`). A proc: it states no figure and
the blow it rides already reports its damage.

⚠️ **No recording carries it, and no fight prompted it.** It is read because the client settles it
and `+stun2-f` above left it the last of the five unread — a blow carrying it would otherwise raise
a defect against a key whose meaning this register already states. Material would not have settled
the variant either: a snapshot has nothing to say about a proc that moves no health, which is the
wall `+stun2-c` above stands at.

_Help:_ names `stun2`

_Evidence:_ article `view,372` at the engine name `stun2` (read 2026-08-25) gives it as a monster's
statistic deciding the chance of the Ogłuszenie event, fired while the monster attacks and costing
the Player two turns. Production build `Bb28FQty` composes `msg_+stun2-l` with no `%val%`, on the
one switch that composes `msg_+stun`, `msg_+stun2`, `msg_+stun2-c`, `msg_+stun2-d` and
`msg_+stun2-f` the same way — all six cases read 2026-09-16. Which of the five variants it is comes
from the development build `1781609507010`, which keeps each branch's rendered sentence in a comment
beside it: the `-l` branch's names a lightning strike, where `-f`'s names a burning and `-c`'s a
freezing. The sentences themselves stay in that bundle and are not copied here (`AGENTS.md`). Absent
from `captures/` as the set stood 2026-09-16.

### `+freeze` — decoded

The same stun, from the effect the help documents separately as its own passive: a chance to freeze,
which blocks the target's turn.

_Shape:_ 75 occurrences; on a blow; no value

_Help:_ names `freeze`

_Evidence:_ article view,372 at the engine name `freeze` (read 2026-08-09), and the shared
measurement. 3 occurrences on `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`.

### `+legbon_verycrit` — decoded

A legendary bonus fired on this blow, and it is **the striker's**: the help describes a chance
event, scaled by the holder's own critical-hit chance, that raises the force of their critical hit
and triggers a critical for one turn. The help documents a second form under the same engine name,
for a monster fighting a hero alone; nothing in the protocol distinguishes the two, so this entry
does not either.

_Shape:_ 32 occurrences; on a blow; no value

_Help:_ names `verycrit`

_Evidence:_ article view,372 at the engine name `verycrit` (read 2026-08-09) for the effect and for
whose it is; the shared measurement, and production build `1785244275300`. 3 occurrences on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`.

### `+legbon_curse` — decoded

A legendary bonus fired on this blow. **The event is the striker's and the effect is the target's**,
which is the split the sign alone would not have given: the help describes a chance event, possible
only when the holder attacks _and_ hits, that makes the opponent forgo their next action. The help
groups it with two siblings the client also has keys for — `+distract` and `-legbon_glare` — and
states that only one of the three may sit on a combatant at a time, and that stunning is spent
before any of them.

_Shape:_ 23 occurrences; on a blow; no value

_Help:_ names `curse`

_Evidence:_ article view,372 at the engine name `curse` (read 2026-08-09) for the effect, its
trigger and its siblings; the shared measurement. What the recordings add is the `_Shape:_` line and
nothing beyond it: they state the flag and never whom the forgone action fell on, so the split above
rests on the help rather than on them.

### `-legbon_cleanse` — decoded

A legendary bonus fired on the blow, and **the one of this family that inverts**: the help states
the event happens only when the holder **takes** a hit, and clears the damage-over-time, slowing and
stunning effects standing on them. So every occurrence of it belongs to the combatant who was
_struck_, not to the one who swung — the opposite of `+legbon_verycrit` beside it, on a message of
the same shape.

_Shape:_ 25 occurrences; on a blow; no value

_Help:_ names `cleanse`

_Evidence:_ article view,372 at the engine name `cleanse` (read 2026-08-09) for the effect and for
its trigger, which is what places it on the struck combatant; the shared measurement. 5 occurrences
on `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`.

### `-legbon_glare` — decoded

The third of the siblings `+legbon_curse`'s entry names. What it carries is the `_Shape:_` line
below, which is the only place a count of it lives.

_Shape:_ 9 occurrences; on a blow; no value

_Help:_ names `glare`

_Evidence:_ article view,372 at the engine name `glare` (read 2026-08-12) for the effect, for its
trigger, and for the rule that only one of `curse`, `distract` and `glare` may stand on a combatant
at a time. Production build `1786514810315` composes `msg_-legbon_glare` with no `%val%` hole, which
is what admits it to the flag family rather than to the declarations.

### `-arrowblock` — decoded

The target blocked a ranged blow, which nullifies the incoming main-hand damage for a turn. Carries
no figure and sits on the defending side, as `-evade` and `-contra` do, and where it arrives the
blow's own applied figure is stated as zero.

_Shape:_ 1 occurrences; on a blow; no value

_Help:_ names `arrowblock`

_Evidence:_ article view,372 (read 2026-09-09) at `Blok strzały ( arrowblock )`, which gives it as a
chance event triggered while taking damage from a character fighting at range, whose effect cancels
the incoming damage of the main weapon for one turn by making it miss. The same article names it
beside `evade` and `parry` among the events that stop a blow. The one occurrence is in
`captures/2026-09-09-tempest-duet-vs-wojownik-ne0iTNdg-0.14.0.json`, on a blow whose 829 of dark
damage landed as zero.

### `-evade` — decoded

The target evaded this blow. Carries no figure, and sits on the defending side: every occurrence
arrives beside the blow's own applied figure, stated as zero, which is the blow landing nothing.

⚠️ **The key that figure rides is the element's, not always `-dmg`.** A dark-elemental evade arrives
beside `-dmgd=0`, so a reading that expects `-dmg=0` is wrong on every one of them without moving a
number anybody checks. Measured over every recording as the set stood 2026-08-25: ten arrive beside
`-dmg=0` and thirteen beside `-dmgd=0`, none beside a non-zero one, and none beside no applied
figure at all.

_Shape:_ 95 occurrences; on a blow; no value

_Help:_ names `evade`

_Evidence:_ article view,372 (read 2026-08-09) at the engine name `evade` — `Unik ( evade )`, an
event the help places during defence, with the chance given as
`evade points * 20 / min(lvl enemy, 300)`. Production build `1786514810315`: `case"-evade"` composes
`_t("msg_-evade")` with no `%val%`, against the `msg_-blok %val%` branch two cases away — the client
itself separates the flag from the figure.

⚠️ **Not totalled with anything.** An evade is the absence of damage, not a quantity of it: the
figure it would contribute is the `-dmg=0` already read.

### `-parry` — decoded

The target parried this blow: a defence event that turns a blow struck in melee into a miss, so the
blow lands nothing. Carries no figure, and sits on the defending side, as `-evade` and `-arrowblock`
do.

The one occurrence, in `captures/2026-10-02-luvia-grupa-vs-amaimon-auto-BTPBneEN-0.21.0.json`, is a
player parrying the boss's blow. It arrives beside `-dmg=0`, and the cold half of the same blow is
stated raw (`+dmgc`) with no applied figure of its own. That is the whole blow landing nothing, not
only its physical half.

_Shape:_ 1 occurrences; on a blow; no value

_Help:_ names `parry`

_Evidence:_ production build `BTPBneEN`: `case"-parry"` composes `_t("msg_-parry")` with no `%val%`,
on the switch that composes `-evade` the same way. The published help (article `view,372`, read
2026-10-02) lists it under the engine name `parry` with `evade` and `arrowblock` as the regular
events that cancel a blow's damage, and states that one makes the blow miss. It gives the effect as
a chance on taking damage from somebody fighting in melee. It documents `pcontra` separately, as the
chance of a riposte following a parry.

⚠️ **Not totalled with anything**, for `-evade`'s reason: the figure a parry would contribute is the
`-dmg=0` already read.

### `+fastarrow` — decoded

The Fast Arrow fired on this blow: a chance event that shortens the attack's duration. Carries no
figure, and says nothing about how hard the blow landed — what it changes is time, which no total
here keeps.

_Shape:_ 72 occurrences; on a blow; no value

_Help:_ names `fastarrow`

_Evidence:_ article view,372 at the engine name `fastarrow` (read 2026-08-09) gives it as a passive
chance of an event that cuts attack duration by 75% after every speed modifier, with the variable
being the chance rather than the result. Production build `1786514810315`: `case"+fastarrow"`
composes `_t("msg_+fastarrow")` with no `%val%` hole, which is the membership rule `PROC_END_BY_KEY`
states.

### `-contra` — decoded

The Riposte the defender fired back: an event that occurs on **taking** a critical hit and triggers
an automatic counterattack inside the same turn. On the defending side, like `-evade` and `-blok`,
and carrying no figure.

_Shape:_ 3 occurrences; on a blow; no value

_Help:_ names `contra`

_Evidence:_ article view,372 at the engine name `contra` (read 2026-08-09) — `Kontra ( contra )`,
stated as occurring during defence and only after a critical hit, with the effect being an automatic
attack within the same turn. Production build `1786514810315`: `case"-contra"` composes
`_t("msg_-contra")` with no `%val%`. Measured over every recording on 2026-09-17: every occurrence
rides `+crit`, which is the trigger the article states.

⚠️ **The counterattack is not joined to it.** The blow the riposte fires arrives as its own message
like any other, and nothing in the protocol says which one it was. Reading the flag claims only that
the event happened.

### `-tenacity` — decoded

Tenacity fired on this blow. What it does is not established here, and neither is whose it is: the
protocol states nothing but that it happened, and article view,372 does not carry the name (read
2026-10-06).

_Shape:_ 21 occurrences; on a blow; no value

_Help:_ names nothing of `tenacity`

_Evidence:_ the shared measurement. Every occurrence over every recording sits on a message naming
**both** ends, so no recording of this shape can say whose the proc is however many arrive (read
2026-09-17). What would settle it is an article, and view,372 does not carry the name (read
2026-10-06).

### `+superspell-dispel` — decoded

A dispel fired alongside the blow. The client renders it through a sentence named for `dispel`
rather than for the key — one of the few places where the two differ, and a reason not to identify a
key by the sentence it produces.

_Shape:_ 53 occurrences; on a blow; no value

_Help:_ names nothing of `superspell-dispel`, `dispel`, `superspell`

_Evidence:_ the shared measurement, and production build `1785244275300`, where the branch reads
`msg_+dispel`. 3 occurrences on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`. The stem that worked for the
four legendary bonuses `-pierceb`'s entry names was tried here too: `dispel` is the name the
client's own sentence uses, and the article carries neither it nor `superspell` (read 2026-10-06).
Every occurrence over every recording names **both** ends, as `-tenacity`'s do, so what is left open
here is open to an article and not to more material (read 2026-09-17).

### `+superspell-prevented` — decoded

A special blow was kept from being made ready at all. That is what parts it from
`+superspell-dispel` above, which breaks a charge already standing: this key states that none began.
The two are also the client's own distinction — it composes them from different ids, and the
sentence behind this one names the charging rather than the blow.

_Shape:_ 1 occurrences; on a blow; no value

_Help:_ names nothing of `superspell-prevented`, `prevented`, `superspell`

_Evidence:_ production build `Bb28FQty` (read 2026-09-21), where the branch composes
`msg_+superspell-prevented`, and the client's dictionary at build `1785244275300` for what that id
names. 1 occurrence on `captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json`, on a blow
also carrying `-legbon_glare`, which the client's dictionary names for the blinding view,372 gives
among the four effects able to break a charge, and after which the game states a turn lost by the
combatant who swung. Whose the proc is stays refused for the reason `+superspell-dispel`'s entry
gives: the message names both ends, and neither the article (read 2026-10-06) nor the client's
sentence names a person. Every `super_cast` over every recording stands on a monster (read
2026-09-21), which is an inference from material rather than a statement of the game's, so it
settles nothing here.

### `+acdmg_destroyed` — decoded

The target's armour was destroyed outright by this blow — the floor `+acdmg` counts down to. **Not a
figure**, unlike `+acdmg`: this key states that the armour is gone and no amount.

_Shape:_ 54 occurrences; on a blow; no value

_Help:_ names nothing of `acdmg_destroyed`, `destroyed`

_Evidence:_ the shared measurement. 2 occurrences on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, both on a message that also
carries `+acdmg`. The stem rule does not rescue this one and is worth saying so: stripping to
`acdmg` lands on the article for the _figure_ key below (read 2026-10-06), which is a different key
and would document the wrong thing.

### `+acdmg` — decoded

Armour of the target destroyed by this blow, in points. **Not damage**, and the distinction is not
pedantic: the help describes it as lowering a statistic before the blow's reduction is computed,
with a floor below which it cannot go. Summed together with `dealt` it would be a total of two
different things.

_Shape:_ 1305 occurrences; on a blow; a whole number

_Help:_ names `acdmg`

_Evidence:_ article view,372 at the engine name `acdmg` (read 2026-08-09), which is also what puts
the figure on the target: the key carries `+`, and the help still describes it as lowering the
_attacked_ combatant's armour. Production build `1785244275300`: the branch interpolates the value
into a log slot and assigns nothing. 41 occurrences across the two recordings held when it was read,
`captures/2026-08-04-tempest-lowca-vs-odyncze-1785244275300-none.json` and
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`. The shape rule for damage
does not reach it — characters 1 to 3 are `acd`, not `dmg` — so no damage figure is read off it;
`src/core/protocol-key.ts` reads it among the keys reporting something destroyed.

### `+critpierce` — decoded

More of the target's armour destroyed by this blow, in the **points `+acdmg` uses** and beside that
figure rather than inside it. The client's own sentence for it names the effect and the unit at
once: the ability's name, Destrukcyjna strzała, and a destruction of so many points of armour.

⚠️ **It is not the coincidence the help describes, and the corpus is what says so.** The help
documents `critpierce_per` as an active effect raising a character's armour destruction by a share
of itself for one turn, where a critical hit and an armour pierce both fall in the same turn. Blows
carrying `+crit` and `+pierce` together are common over every recording and only the occurrence the
`_Shape:_` line counts carries this key (read 2026-09-17) — so what it reports is somebody
**holding** that effect, not the two procs meeting.

⚠️ **One pool, two labels, and the second is the client's.** `acdmg` and `critpierce` empty the same
armour, and a row drawing both states them apart because the protocol does: the token is the key
with its sign taken off (`src/core/fight-decoder.ts`). Folding one into the other would put a name
this repository chose on somebody else's figure (**N13**).

_Shape:_ 1 occurrences; on a blow; a whole number

_Help:_ names `critpierce_per`

_Evidence:_ article view,372 at the engine name `critpierce_per` (read 2026-09-09) for the effect
and its trigger. Production build `Cl9U89Zr` composes it on the branch that composes `+taken_dmg`,
interpolating the value into a log slot and assigning nothing; build `1785244275300` fills that slot
with a sentence counting points of armour. On
`captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json` the 1 occurrence states `7` and
rides a blow carrying `+crit`, `+pierce` and `+acdmg=18`; that actor's `+acdmg` is `18` on the blow
before it and on both blows after, so the seven points are additional and are stated nowhere else.

### `+resdmg` — decoded

Elemental resistance of the target destroyed by this blow, which the help states in **percentage
points** rather than in the points `+acdmg` uses. The two are kept in one shape here because the
protocol gives no unit either way; what the figure means is the entry's job, not the type's.

_Shape:_ 1676 occurrences; on a blow; a whole number

_Help:_ names `resdmg`

_Evidence:_ article view,372 at the engine name `resdmg` (read 2026-08-09), and production build
`1785244275300`. 61 occurrences on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`.

### `+resdmgf` — decoded

The same destruction as `+resdmg` above and in the same unit, narrowed to the **fire** resistance
the target carries. A figure: the client states it with `%val%`, as the bare key does.

⚠️ **No recording carries it.** `captures/` holds `+resdmg` in quantity and neither this key nor the
two below, so the entry states no `_Shape:_` line — which
`tests/tools/fight-protocol-key-shapes.test.ts` re-earns on every run, both ways round. It is read
because the client settles it and `+resdmg` was already read: a blow narrowing the same destruction
to an element would otherwise raise a defect against a key this register explains.

_Evidence:_ production build `Bb28FQty` composes `msg_+resdmgf %val%` on the one switch that
composes `msg_+resdmg`, `msg_+resdmgc` and `msg_+resdmgl` the same way — all four cases read
2026-09-16, and every one of them takes a figure. Which element each narrows to comes from the
development build `1781609507010`, which keeps each branch's rendered sentence in a comment beside
it: this one names fire, where `-c`'s names cold and `-l`'s lightning. The sentences themselves stay
in that bundle and are not copied here (`AGENTS.md`). The published help names `resdmg` and none of
the three narrowed keys (read 2026-10-06), so what the unit is comes from the entry above rather
than from an article of its own. None of the three states a `_Help:_` line: the claim would be one
the frozen table has never counted, because `deno task margonem:published-help` has searched
`resdmg` alone.

### `+resdmgc` — decoded

The same, narrowed to the **cold** resistance. `_Shape:_` is absent for the reason `+resdmgf` above
gives, and the evidence is that entry's: one switch, four cases, the development build naming which
element each is.

### `+resdmgl` — decoded

The same, narrowed to the **lightning** resistance. Evidence as above.

### `+actdmg` — decoded

The target's **poison resistance** destroyed by this blow, in the percentage points `+resdmg` above
states rather than the points `+acdmg` counts. It rides a critical hit, which is what the help gives
as the effect's trigger and what the material shows.

⚠️ **One letter from `+acdmg`, and a different pool.** That key empties armour; this one empties a
resistance, in another unit, and a row drawing both states them apart because the protocol does
(**N13**). Nor does any rule catch it on the way past: characters 1 to 3 of this key are `act`, so
the damage family reaches it no more than it reaches `+acdmg`.

_Shape:_ 1 occurrences; on a blow; a whole number

_Help:_ names `actdmg`

_Evidence:_ article view,372 at the engine name `actdmg` (read 2026-09-15) gives it as a passive
lowering the opponent's poison resistance once the critical-hit event has fallen, and its variable
as the number of percentage points that resistance loses — which is what puts the unit with
`+resdmg` and not with `+acdmg`. Production build `Bb28FQty` composes `msg_+actdmg %val%` on the
switch that composes `msg_+acdmg`, `msg_+acdmg_destroyed` and `msg_+resdmg` the same way, each
interpolating the value into a log slot and assigning nothing (read 2026-09-16). The one occurrence
states `1` and rides a blow carrying `+crit`, on
`captures/2026-09-16-luvia-tropiciel-vs-grupa-Bb28FQty-0.17.0.json`.

### `+abdest_per` — decoded

Absorption of the target destroyed by this blow, **in points** — despite the name. The `_per`
belongs to the share the skill announces, not to what this reports: the figure is the quantity that
share removed.

_Shape:_ 260 occurrences; on a blow; a whole number

_Evidence:_ as below, which measures both entries together.

### `+abmdest_per` — decoded

The same for magical absorption. The two always arrive together and are read identically; nothing
separates them but which pool they empty.

_Shape:_ 260 occurrences; on a blow; a whole number

_Evidence:_ both entries, measured on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`: 18 occurrences each, every
one on a blow, never apart from the other — which holds across every recording, not one apart
(measured 2026-10-08) — and values from 6017 down to 0 — which is what rules out a percentage and is
why the suffix is not trusted. The help documents the _effect_ rather than these keys, at the engine
name `active_absorbdest_per` (read 2026-08-09): a passive destroying a share of the opponent's
current absorption and magical absorption, applied before the attack is reduced by any form of
damage reduction, and unable to take absorption below zero. That floor is visible here —
`+abmdest_per` reaches 0 and the protocol still reports it rather than falling silent.

### `tspell` — decoded

The skill a combatant used, by name. The announcement carries no key of the **damage family** —
measured over every recording on 2026-10-08, not one announcement carries one — but that is narrower
than it sounds, and it is not "no damage at all".

This is the key an announcement always carries where `skillId` is the one it sometimes does, and
that asymmetry decides how far the announcement reaches: `skillId` says which. `tcustom` is the
id-less spelling by construction and takes the same answer.

_Shape:_ 4302 occurrences; on a skill announcement; text

_Help:_ names nothing of `tspell`, `( tspell )`, `skillId`, `( skillId )`

_Evidence:_ production build `1785244275300`, where the branch composes a sentence naming the
combatant in the actor slot and the value, and sets the attack animation. Measured over the 37
recordings of `captures/` on 2026-10-06: an actor in every one, the same combatant in both slots in
601, and no target at all in 437. The game's published help documents neither this key nor `skillId`
— article view,372 (read 2026-08-09), searched for `tspell`, `( tspell )`, `skillId` and
`( skillId )`, none of which occurs. That is expected rather than surprising: the help describes
mechanics, and these two are how a message is assembled.

### `skillId` — decoded

The game's own identifier for that skill, attached to the same announcement. Read as part of it
rather than on its own: an id with no name is a skill nothing can put on screen.

It does a second job, and it is the only key that can: the published skill table is keyed by this
id, so where it stands it is what says how many blows an announcement reaches. The skills
`frozen/blows-granted.ts` lists are the ones the table grants an attack beyond their own, and an
announcement of one of them is glued to that many blow messages more (**develop ADR 0078**).

⚠️ **Its absence says something too, and it is not "no extra blows".** The table is keyed by this id
and holds a **player's** skills, so an announcement without one is a question it cannot be asked: on
`captures/2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0.json`, 30 of the 161 announcements carry
`tspell` without `skillId`, and every one of the 30 is the monster's. There the reach falls to the
bound `src/core/fight-decoder.ts` states. Every id any announcement carries is one the table
carries, which is what makes a missing id the whole of that case, and
`tests/repository/skill-durations.test.ts` re-earns it.

_Shape:_ 3834 occurrences; on a skill announcement; a whole number

_Evidence:_ production build `1785244275300` for the empty branch. Measured over the 37 recordings
of `captures/` on 2026-10-06: absent from 437 announcements, and never once on a message that does
not also carry `tspell`. That last figure is why a lone id is reported unread instead of decoded —
the protocol has not yet shown one, so reading it would be describing a message we have never seen.

### `tcustom` — decoded

The other way an announcement names what a combatant used: a name the game did not take from its
skill table. The message has `tspell`'s shape — a name, and beside it the effects the named thing
performs — so it is read into the same event, and the panel shows it the way it shows any other
named thing somebody used (`CONTEXT.md`).

⚠️ **Read only where the message names exactly one combatant, and that is the one difference from
`tspell`.** The client composes `tspell` with the name in the **actor** slot and this one with the
name in the **target** slot, so a message stating two different combatants would not say whose use
it was, and taking the actor would be the guess this repository refuses (`AGENTS.md`). Where one
combatant is all the message names — both ends the same, or one end unstated — there was never a
second name to get wrong. A message naming two goes back to unread
(`tests/core/fight-decoder.test.ts`).

_Shape:_ 7 occurrences; on a skill announcement; text

_Help:_ names nothing of `tcustom`, `( tcustom )`

_Evidence:_ production build `53XkBRxF` composes it as `msg_tcustom_target %target% %val%`,
interpolating the message's second combatant and the value, and files the line under the log's text
slot rather than the automatic one `tspell` takes — as `1786514810315` did before it, the two builds
differing in how they quote a string and not in this. Development build `1781609507010` carries a
comment on that branch naming the thing used as a special potion — what the readable channel adds,
and the weaker of the two claims, the readable channel lagging production. Article view,372 (read
2026-08-25) documents neither the key nor its parenthesised form, which is expected rather than
surprising: the help describes mechanics, and this is how a message is assembled. Measured over
every recording as the set stood 2026-08-26: seven occurrences, five in
`captures/2026-08-25-luvia-grupa-vs-draugr-none-none.json` and two in
`captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json`, each naming one combatant in both
slots.

⚠️ **Declarations do not always ride `tspell`.** The 2 occurrences in
`captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json` are the only messages over the set
as it stood 2026-08-26 that state a declaration under a name the game did not take from its skill
table — `aura-ac_per` and `aura-resall` on one, `critval-allies` and `critmval-allies` on the other
— and both halves are held in one place (`tests/core/skill-announcement-rule.test.ts`).

### `+injure` — decoded

The deep wound an attack has just applied, announced inside that attack's own message. It moves no
health where it appears: the wound arrives on later calls as its own `injure` message, which is the
entry above.

_Shape:_ 94 occurrences; on a blow; a whole number

_Help:_ names `injure`

_Evidence:_ the game's published help, article view,372, at the engine name `injure` (read
2026-08-09), states the rule in its own words — an event applying deep-wound damage over time worth
15% of the damage dealt, over three turns, not cumulative, overwritten by the freshest application.
Checked against `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, which carries
nine applications: the floor of that share reproduces all nine announced figures, among them 1638
taken → 245 announced and 658 → 98, where rounding instead of flooring would miss the second. Seven
of the nine are followed by exactly three ticks of their own amount; the two that are not are the
ones it cuts short — call 82 announces 178, one tick follows, and call 91 replaces it with the
smaller 157, which is the overwrite showing itself; the last application lands with the target at
0.94% and the fight ends.

### `-poison_lowdmg_per` — decoded

The share by which a blow was weakened because the combatant dealing it was poisoned, reported
inside that blow's own message. A **percentage, not points**, and unlike the three defences it is
not a figure that was subtracted from anything we can see: the damage keys beside it already have it
applied.

_Shape:_ 1508 occurrences; anywhere; a whole number

_Help:_ names `poison_lowdmg_per-enemies`

_Evidence:_ the game's published help, article view,372, at the engine name
`poison_lowdmg_per-enemies` (read 2026-08-09) — the form the help documents, which is the aura that
grants the effect rather than the per-blow report — describes a passive reducing an opponent's
attack and non-periodic damage while that opponent carries poison from any source, states the
variable as the share reduced, and says outright that what the fight log shows is already lowered by
it. Production build `1785244275300` carries `-poison_lowdmg_per` as its own case in the battle
switch, appending to a log slot and assigning nothing, next to the `poison_lowdmg_per-enemies` case;
the readable development build `1781609507010` is where the pair was found. Both keys are in the
frozen table.

### `active_absorbdest_per` — decoded

The share of current absorption a skill destroys, stated **on the announcement of that skill**
rather than on any blow. The two keys above are what the share then removes, and they arrive in
later messages.

⚠️ The same name also appears in a **second switch** in the same module, the one composing skill
descriptions (production build `DHSqC3Uh`, fetched 2026-10-06, spells it twice). That switch is not
about battle messages, and the frozen table is bounded by brace balance so it holds only the battle
one — the trap of matching a name rather than the shape it stands in, met again here.

_Shape:_ 569 occurrences; on a skill announcement; a whole number

_Help:_ names `active_absorbdest_per`

_Evidence:_ the help, article view,372, at that engine name (read 2026-08-09) — the description
quoted under `+abdest_per` above. Measured on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`: 43 occurrences, every value
`5`, every one on a skill announcement. **The share is the caster's, not the key's and not the
fight's** — three group fights field one combatant declaring `8` while everybody else declares `5`
(`captures/2026-08-12-tempest-grupa-vs-draugr-1-1786514810315-none.json`,
`captures/2026-08-14-tempest-grupa-vs-draugr-2-1786514810315-none.json` and
`captures/2026-08-15-tempest-grupa-vs-draugr-2-1786514810315-none.json`, read 2026-08-19), which is
what a reading off one recording would have missed. Held by
`tests/core/absorption-destruction-rule.test.ts`, which groups by caster for that reason and refuses
a second distinct value inside one caster's own reports.

### `combo-max` — decoded

How many accumulated combination points the announced skill will spend. A **count, not a quantity**
— over `captures/` on 2026-10-09 the values are 1, 2 and 3, and 4 once, in
`captures/2026-08-27-luvia-grupa-vs-amaimon-2-53XkBRxF-0.9.0.json` — and like the share above it
qualifies the skill rather than reporting anything that happened.

_Shape:_ 511 occurrences; on a skill announcement; a whole number

_Help:_ names `combo-max`

_Evidence:_ the help never documents the key on its own — article view,372 (read 2026-08-09)
mentions it only inside six other effects, each saying it spends accumulated combination points up
to the number this parameter sets, which is where the reading comes from. Measured on
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`: 31 occurrences, values `1`
(15), `2` (15) and `3` (1), and **every one on a skill announcement** — none anywhere else, which
holds across every recording since (read 2026-08-19). Held by
`tests/core/skill-announcement-rule.test.ts`, which also refuses a figure in the range the
protocol's quantities occupy, so a cap and a count of points cannot be confused with one.

### `+engback` — decoded

Energy returned to the actor by this blow. Rides the blow, states a whole number, and — measured —
**never arrives without a critical hit**: every occurrence sits beside `+crit` or beside `+of_crit`.

⚠️ **Not `+crit` alone, though one recording reads that way.** The 13 occurrences
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json` carries all sit beside
`+crit`; 11 on `captures/2026-08-27-luvia-grupa-vs-amaimon-2-53XkBRxF-0.9.0.json` sit beside
`+of_crit` with no `+crit`, and no occurrence in any recording arrives beside neither (measured
2026-10-08). Nothing here re-measures a claim about which keys a key arrives _with_, so a universal
like this one goes stale as silently as a count (**V5**).

_Shape:_ 420 occurrences; on a blow; a whole number

_Help:_ names `engback`

_Evidence:_ article view,372 (read 2026-08-09) names `engback` among the effects that restore
energy, without documenting the protocol key. Every occurrence is on a blow, and each carries one of
the two critical-hit flags.

### `-endest` — decoded

Energy destroyed on the combatant this blow struck. Rides the blow and states a whole number.

_Shape:_ 11 occurrences; on a blow; a whole number

_Help:_ names `endest`

_Evidence:_ article view,372 at the engine name `endest` (read 2026-08-12): a weakening destruction
of the opponent's energy, a withdrawn equipment bonus that takes a fixed number of the opponent's
energy points on their turn, weakening by 5% of its initial value each turn and floored at zero.
Production build `1786514810315` composes it through the shared `msg_<key> %val%` branch it shares
with `+endest`, with a second form for a two-member value.

⚠️ **The decay the help describes is not visible here, on either recording that carries it.** On
`captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`, all 8 occurrences
state 5 across a fight of 41 blows; on
`captures/2026-09-19-luvia-tropiciel-vs-mag-Bb28FQty-0.17.0.json`, all 3 state 4 across a fight of
17, on a second build. The documented rule would have them falling in both. The help is about an
equipment bonus rather than about the key, so this is recorded as a disagreement and not resolved
either way — what is settled is the unit, which is all the reading rests on. `-manadest` below
states the same figure twice on the same recording, so the disagreement is one shape and not two.

### `-manadest` — decoded

Mana destroyed on the combatant this blow struck. Rides the blow and states a whole number. Mana is
a pool no total here keeps, so the figure is a declaration charged to nobody, as `-endest` above is.

_Shape:_ 2 occurrences; on a blow; a whole number

_Help:_ names `manadest`

_Evidence:_ article view,372 at the engine name `manadest` (read 2026-09-15): a weakening
destruction of the opponent's mana, a withdrawn equipment bonus that takes a fixed number of the
opponent's mana points on their turn, weakening by 5% of its initial value each turn and floored at
zero — the same rule the article gives for `endest` above. Production build `Bb28FQty` composes it
through the shared `msg_<key> %val%` branch it shares with `+manadest`, with a second form for a
two-member value.

⚠️ **One recording carries it, and the decay the help describes is not visible on it.** Both
occurrences state 10, on two blows struck by one combatant in
`captures/2026-09-19-luvia-tropiciel-vs-mag-Bb28FQty-0.17.0.json`, where the documented rule would
have the second below the first — the same disagreement `-endest` above carries, and read the same
way. The fabricated fight of `tools/fight-fabricate.ts` states the key as well, which is what
`tests/tools/fight-fabricate.test.ts` holds every key this register calls `decoded` to.

### `+critslow_per` — decoded

An attack-speed reduction applied by a critical hit. States a whole number, and every occurrence
rides a blow carrying `+crit` (read 2026-08-19).

_Shape:_ 25 occurrences; on a blow; a whole number

_Help:_ names `critslow_per`

_Evidence:_ article view,372 (read 2026-08-09) lists `critslow_per` among the effects that combine
additively to change attack speed. Read as a declaration for the same reason as `+engback`: attack
speed is a unit no total here keeps, so nothing totals it and nothing is missing when it is not.

### `+critpoison_per` — decoded

Healing or poison tied to a critical hit — the help lists it among the effects whose sum is capped,
in the passage about healing.

_Shape:_ 10 occurrences; on a blow; a whole number

_Help:_ names `critpoison_per`

_Evidence:_ article view,372 (read 2026-08-09) at the engine name `critpoison_per`. Every occurrence
over every recording sits beside `+crit` and states the same value (read 2026-09-17).

### `-legbon_facade` — decoded

A legendary bonus riding the blow, stating a whole number. Nothing establishes what the number
counts.

_Shape:_ 18 occurrences; on a blow; a whole number

⚠️ **The help prints the engine name without the protocol's prefix**, so a search for
`legbon_facade` and `legbon` matches nothing and reads as undocumented. A protocol key carrying a
prefix is searched by its stem too, because _not found_ and _not documented_ are different claims.

_Help:_ names `facade`

_Evidence:_ article view,372 (read 2026-08-09) at the engine name `facade`, for the effect and for
the value it carries; the client composes its log line with a `%val%` hole, production build
`1786441768914`. Every occurrence states `13` or `20` and rides a blow that carries damage (read
2026-08-19).

### `+legbon_holytouch` — decoded

**The key that looks like a flag and is not.** In the captures it arrives with no value, exactly as
`+crit` does — but production build `1785244275300` composes its sentence with a `%val%` hole, so
the client expects a figure this occurrence does not carry.

_Shape:_ 70 occurrences; on a blow; no value

_Help:_ names `holytouch`

_Evidence:_ production build `1785244275300` against the 1 occurrence in
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`; article view,372 at the
engine name `holytouch` (read 2026-08-09) for the effect, its trigger and whose it is.

### `poison_lowdmg_per-enemies` — decoded

The aura that grants the reduction `-poison_lowdmg_per` reports, declared once per fight rather than
per blow. Described in full in that entry above; it has a heading of its own because it is a
distinct key.

_Shape:_ 42 occurrences; alone in its message; a whole number

_Help:_ names `poison_lowdmg_per-enemies`

_Evidence:_ on `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 1 occurrence,
naming a single combatant in the actor slot, carrying no damage, and stating the same value the 68
blow reports in that recording carry. The help documents the effect under this name — article
view,372 (read 2026-08-09).

### `+taken_dmg` — decoded

⚠️ **The key that looks like damage and is not.** It rides nearly every blow carrying `-dmga` — that
key's entry counts how nearly, on one recording — and the tempting reading is that it is the raw
half of that applied figure — the help documents `taken_dmg_per` as damage added to what the target
takes, reduced by armour, which is exactly a raw/applied pair.

_Shape:_ 1497 occurrences; on a blow; a whole number

_Help:_ names `taken_dmg`

_Evidence:_ article view,372 (read 2026-08-09) documents `taken_dmg_per`, `taken_dmg_per-all` and
`taken_dmg_per-row` as effects that raise the damage aimed at the target by a share, computed
against the damage dealt before any reduction, and states that the added damage is itself reduced by
armour. That is what makes a raw/applied split expected — and what makes the readings where this
figure is the _smaller_ of the two decisive against it being the raw side.

⚠️ **What the differences measure is not settled.** They are consistent with a second source of
added damage on the same blow, and the material does not say which. What is settled is the
direction, and the direction is what decides whether the figure may be totalled.

### `+crush_physical` — decoded

The share by which this blow's output was raised by the Crush effect, stated per damage element. An
input: the damage keys beside it already carry it.

_Shape:_ 23 occurrences; on a blow; a whole number

_Help:_ names `crush`

_Evidence:_ article view,372 (read 2026-08-09) documents `crush_dmg_per` as raising output damage by
a share of the damage dealt, once the ratio of dealt to executed damage passes
`crush_threshold_per`, with the variable being that share. Every occurrence here states 30 and sits
beside ordinary damage figures (re-read over `captures/` 2026-10-12). Production build
`1786514810315`: the branch is a family — `case"+crush_physical"` and `case"+crush_distance"` share
a body that switches on the element name and composes `eng_game_only_val_+crush %val%`.

### `+rage` — decoded

The Rage status firing on this blow, stated as an attack figure. An input to damage, so the `dmg`
keys beside it already carry whatever it produced — counting it would state the same increase twice,
in a unit nothing here totals.

_Shape:_ 2 occurrences; on a blow; a whole number

_Help:_ names `( rage )`

_Evidence:_ article view,372 at the engine name `rage` (read 2026-08-09): a critical hit triggers
Rage for a number of turns and it raises physical damage by 10%, the variable being the number of
turns. Production build `1786514810315` composes it as `msg_+rage %val%` — an attack figure and not
the turn count, which is the one thing the two sources say differently and neither of them makes it
health. Every occurrence over every recording sits on a message the witness judges and agrees on at
**either** end (read 2026-09-17) — one of them reads
`447544=18.54;-10000545=48.21;+rage=340;+dmg=3745;-dmg=3171` — so the key reports no health figure
the arithmetic has to account for. `-rage` exists in the client and carries no value — production
build `DHSqC3Uh` composes it as `msg_-rage` with no figure; the captures do not have it, so it has
no entry.

### `+critsa` — decoded

Attack speed granted on a critical hit. A unit no total here keeps, which is the same reason
`+critslow_per` above is read and never added to anything.

_Shape:_ 63 occurrences; on a blow; a number

_Help:_ names `critsa`

_Evidence:_ article view,372 (read 2026-08-09) names `critsa_per` among the attack-speed effects
that combine additively with `sa_per`, `aura-sa_per`, `allslow_per` and `critslow_per`. Production
build `1786514810315` composes `msg_+critsa %val%`.

⚠️ **The figure is not always whole.** Over the 37 recordings of `captures/` on 2026-10-06 it states
`5.5` once and `1.5` twice beside `+crit`, the `5.5` in
`captures/2026-08-24-tempest-tropiciel-vs-centaury-auto-1786514810315-0.8.1.json` — so the shape
line above reads _a number_, and the decoder reads a declaration with either spelling rather than
refusing the blow it rides (`src/core/fight-decoder.ts`). A reader taking it for a whole number
refuses that message, and its five damage figures go uncounted because one input beside them has a
decimal point.

### `-legbon_critred` — decoded

Critical Cover: the share by which the damage of this critical blow was reduced, stated on the
defending side. Already applied to the figures beside it, so reading it as a reduction would
subtract it twice — the same argument as `-poison_lowdmg_per`.

_Shape:_ 25 occurrences; on a blow; a whole number

_Help:_ names `critred`

_Evidence:_ article view,372 at the engine name `critred` (read 2026-08-09) —
`Krytyczna osłona ( critred )`, stated as reducing all of the opponent's weapon damage by a share
when the character takes a critical hit, at the same moment as resistance reduces it, and only after
a critical. The material agrees that it follows a critical: over `captures/` on 2026-10-09 every
occurrence rides a message carrying `+crit`, and every one states 25 but one, which states 38, in
`captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`. Production build
`1786514810315` composes `msg_-legbon_critred %val%`.

### `+legbon_puncture` — decoded

Piercing Efficiency: the share of the target's defensive statistics this attack ignores. An input to
the damage on the same message, not an outcome.

_Shape:_ 11 occurrences; on a blow; a whole number

_Help:_ names `puncture`

_Evidence:_ article view,372 at the engine name `puncture` (read 2026-08-09) —
`Przeszywająca skuteczność ( puncture )`, stated as ignoring armour, magic resistances, absorption,
magic absorption, evade and block points, with the variable being the ignored share and the
**initial value 12%**. Every occurrence in every recording states 12, which is that initial value
(measured 2026-10-08, on `tempest` and `luvia` alike). Production build `1786514810315` composes
`msg_+legbon_puncture %val%`.

⚠️ **Few occurrences, and the join is not stated.** What the ignored share does to the figures on
the same message is not inferred: the entry claims the meaning, not an arithmetic. How few is the
`_Shape:_` line's to say, and nowhere else's (**V5**).

### `+absorbm` — decoded

Magical absorption **returned to the pool** by this blow, and the only key in the register whose
name it shares with a figure a statistic here does count. `-absorbm`, two segments away on the same
message, is damage that pool stopped and is counted as dealt and taken (ADR 0012). This one is the
pool being refilled: not damage, not a prevention, and not a statistic destroyed.

⚠️ **Whose pool refilled is the help's answer, and it gives one.** Every occurrence rides a blow
where the actor is named on one side and the absorbing combatant on the other (re-read over
`captures/` 2026-10-12), and the slot settles nothing — which combatant a figure belongs to comes
from the help and never from the sign (this section's own preamble). Asked again on 2026-09-22 it
answers twice over: absorption is generated with every blow **performed**, as the effect of a skill
(`absagain_per`), and the effect table gives that effect as restoring part of the absorption **after
an attack that hit**. A blow **performed** is the holder's own, so the pool that refills is the
**striker's**; the published skill table's skills carrying the effect say the same of it (fetched
2026-10-06, `+absorb` below).

⚠️ **The second clause alone would not have settled it.** An attack that hit reads both ways in the
help's Polish — an attack they landed, or one that landed on them — and the first clause is what
makes it one. **What is a decision rather than an unknown** is whether a row carries this figure: it
is read and totalled by nothing here, and moving it out of a declaration is a change to what the
decoder hands over.

_Shape:_ 29 occurrences; on a blow; a whole number

_Help:_ names `absorbm`, `absagain_per`

_Evidence:_ article view,372 at the engine name `absorbm` (read 2026-08-22) documents the statistic
and one movement of the pool, downward, by what the pool has just stopped.

⚠️ **The renewal is documented under a name no absorption search finds.** A search by absorption
name — `absorb`, `absorbd`, `absorbm`, and the passives `absorb_per`, `absorbm_per`,
`active_absorbdest_per`, `redabdest_per` — finds none of it: the article files it as `absagain_per`,
restoring a share of absorption and magical absorption after an attack that landed, capped at the
pool the fight was entered with (read 2026-08-25). A searched silence is a silence over the names
that were searched, and an effect the article names something else entirely walks through it.

⚠️ **The same value on every occurrence the corpus held on 2026-08-25**, in two recordings: two sit
on the same announced ability, cast by the same combatant, in
`captures/2026-08-17-tempest-grupa-vs-hildur-1786514810315-none.json`, where each states 15 while
`-absorbm` beside them states 2 247 and 1 774; the third states 15 as well, in
`captures/2026-08-23-tempest-grupa-vs-hildur-auto-1786514810315-none.json`. Re-read over `captures/`
on 2026-10-12 the key states 8, 10 and 15, so no value belongs to the skill, and no rule is read:
the verdict rests on the unit, the way `-endest`'s does, and the unit is what makes the figure safe
to show and impossible to total.

### `+absorb` — decoded

Absorption **returned to the pool** by this blow: the physical twin of the key above, trap included.
`-absorb` is damage absorption stopped and is counted as dealt and taken; this one is the pool being
refilled, so adding it to the key it resembles would count points of absorption as points of damage.

⚠️ **The pool that gains is the striker's, as for `+absorbm` above.** The published skill table
gives `absagain_per` to skills 7, 9, 12, 59 and 90 alone (fetched 2026-10-06), and describes the
renewal of the two that are not a school's mastery as coming with a blow their holder deals; every
occurrence here rides a blow whose actor deals magical damage, the school those masteries belong to.
The message still names an actor and the combatant whose absorption stopped damage, and says which
gained nowhere, so both keys stay declarations: carrying the figure on a row is a decision, not an
unknown.

_Shape:_ 19 occurrences; on a blow; a whole number

_Help:_ names `absorb`, `absagain_per`

_Evidence:_ article view,372 at the engine names `absorb` and `absagain_per` (read 2026-08-25).
Production build `53XkBRxF` composes it as `msg_+absorb %val%` in the actor's log slot, immediately
beside `+absorbm` and with the identical shape, as `1786514810315` did before it; development build
`1781609507010` names the effect on that branch as a renewal of absorption. Every occurrence over
every recording sits in a recording of its own and rides a blow whose actor deals magical damage and
no physical (read 2026-09-17) — far too little material to read a rule off, and none is read.

### `active_decblock_per` — decoded

A reduction of the target's chance to block, granted by the announced skill.

_Shape:_ 341 occurrences; on a skill announcement; a whole number

_Help:_ names `active_decblock_per`, `tur ukończonych przez Postać rzucającą`

_Evidence:_ article view,372 (read 2026-08-09) names it among the effects that lower block chance.
On `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 26 occurrences with values
1, 2, 4 and 11. The client hides the key: production build `1785244275300` gives it an empty `break`
in the battle switch, beside `active_absorbdest_per`.

### `active_decblock_per-enemies` — decoded

The same reduction, aimed at the opposing side rather than at one target — the `-enemies` suffix the
protocol uses elsewhere for the same distinction.

_Shape:_ 134 occurrences; on a skill announcement; a whole number

_Help:_ names `active_decblock_per-enemies`, `od tur przeciwników`

_Evidence:_ article view,372 (read 2026-08-09), which lists it beside `decblock_per` and
`active_decblock_per`. On `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 11
occurrences, every value `10`. Three values stood over the material on 2026-09-11: `10` in eleven
recordings, `5` in five and `9` in one —
`captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json`, which is also the only fight
stating two of them, so a value is not one per fight.

### `active_block_per` — decoded

An increase to the announcer's own chance to block.

_Shape:_ 166 occurrences; on a skill announcement; a whole number

_Help:_ names `active_block_per`

_Evidence:_ article view,372 (read 2026-08-09) at the engine name `active_block_per`, described as
raising block chance and applied at the initiation layer. On
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 10 occurrences, every value
`15`. The recordings since state `11` and `20` as well, one value per fight (read 2026-08-19).

### `alllowdmg` — decoded

A reduction to the damage dealt by everyone on the opposing side.

_Shape:_ 134 occurrences; on a skill announcement; a whole number

_Help:_ names `alllowdmg`

_Evidence:_ article view,372 (read 2026-08-09) at the engine name `alllowdmg`, described as lowering
the damage of all characters in the opposing team by the share the parameter sets. On
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 11 occurrences, every value
`5`. Two more stood over the material on 2026-09-11 — `1` in five recordings and `4` in one — and
that one, `captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json`, states both, so a value
is not one per fight. The key moves with `active_decblock_per-enemies` above: the same recordings
carry both — 19 of the 37 in `captures/` on 2026-10-06 — and every fight stating two of one states
two of the other.

### `allslow_per` — decoded

An attack-speed reduction applied across the opposing side.

_Shape:_ 140 occurrences; on a skill announcement; a whole number

_Help:_ names `allslow_per`

_Evidence:_ article view,372 (read 2026-08-09), which lists it among the effects combining
additively to change attack speed. On
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 5 occurrences, every value
`14`. Three recordings since state `12` as well, and one states `10` (read 2026-09-11).

### `aura-ac_per` — decoded

An aura raising armour, granted to the announcer's team.

_Shape:_ 50 occurrences; on a skill announcement; a whole number

_Help:_ names `aura-ac_per`, `wykonanych przez nich tur`

_Evidence:_ article view,372 (read 2026-08-09), which lists it among the effects that raise armour.
On `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 4 occurrences, every value
`20`, which every recording carrying the key states but one:
`captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json` states `30` (read 2026-09-11).

### `aura-resall` — decoded

An aura raising the team's resistances to fire, cold and lightning, in percentage points.

_Shape:_ 50 occurrences; on a skill announcement; a whole number

_Help:_ names `aura-resall`, `wykonanych przez nich tur`

_Evidence:_ article view,372 (read 2026-08-09) at the engine name `aura-resall`. On
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 4 occurrences, every value
`15`, which every recording carrying the key states but one:
`captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json` states `20` (read 2026-09-11).

### `aura-sa_per` — decoded

An aura raising the team's attack speed.

_Shape:_ 108 occurrences; on a skill announcement; a whole number

_Help:_ names `aura-sa_per`, `wykonanych przez nich tur`

_Evidence:_ article view,372 (read 2026-08-09), which lists it among the attack-speed effects. On
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 4 occurrences, every value
`20`, which every recording carrying the key states; two of them state `11` beside it, the pair
recorded against Draugr on 2026-08-25 (read 2026-09-11).

### `sunshield_per` — decoded

The armour and the equipment healing of the announcing character raised for a run of turns, declared
on the announcement of the skill applying it and **stating no figure**. What the rise is worth is
the skill's and reaches this reader nowhere, so the declaration is counted on nobody.

⚠️ **The missing value is the client's own shape, not a hole.** `+legbon_holytouch` above is the key
that looks like a flag and is not: the client composes its sentence with a `%val%` slot no
occurrence here fills. This one is the opposite case and is worth reading beside it — production
`Bb28FQty` composes a sentence with a name in it and nowhere for a figure to go. So here it is an
occurrence **carrying** a value that would be the surprise.

_Shape:_ 1 occurrences; on a skill announcement; no value

_Help:_ names `sunshield_per`

_Evidence:_ article view,372 at the engine name `sunshield_per` (read 2026-09-15) gives it as an
active effect raising the character's armour and the healing that comes off items by a share, both
falling by a fifth of the initial rise on each of that character's turns, applied on the initiation
layer and fired on the damage layer. Production build `Bb28FQty` composes it and the bare
`sunshield` on one case, into `msg_sunshield %name%` — a name and no `%val%` anywhere in it (read
2026-09-16). The published table gives the effect five turns on skill 92
(`frozen/skill-durations.ts`); that skill reaches its caster alone, so it is not one of the casts
`docs/auras-standing.md` follows. The one occurrence is on
`captures/2026-09-16-luvia-tropiciel-vs-grupa-Bb28FQty-0.17.0.json`, announced at the caster
themselves in both slots of its message.

### `resfire_per` — decoded

A rise in the **fire** resistance of the character a skill is cast on, in percentage points,
declared on that skill's announcement. No total here keeps a resistance, so the declaration is
counted on nobody, as the team-wide `aura-resall` above is.

⚠️ **No recording carries it.** `captures/` holds the resistances only as a snapshot's stat, never
as this key, so the entry states no `_Shape:_` line. It is read because a fight file a player saved
on 2026-09-27, off the shelf and so outside `captures/`, carries it beside `bandage` on skill 237,
and `tests/core/fight-decoder.test.ts` holds that message.

_Help:_ names `resfire_per`

_Evidence:_ article view,372 at the engine name `resfire_per` (read 2026-09-27) gives it as a
passive effect raising the fire resistance of the character the skill is cast on, the variable being
the percentage points it rises by, applied on the initiation layer. Production build `Bb28FQty`
composes `msg_resfire_per %val%`, `msg_resfrost_per %val%` and `msg_reslight_per %val%` on cases of
their own, each taking a figure (read 2026-09-27), and the dictionary of build `1785244275300`
spells each figure as a percentage. The published table gives the effect a run of turns on skills
34, 43, 217 and 237 (`frozen/skill-durations.ts`); on skill 237 it reaches the caster alone, so that
cast is not one `docs/auras-standing.md` follows.

### `resfrost_per` — decoded

The same, narrowed to the **cold** resistance. `_Shape:_` is absent for the reason `resfire_per`
above gives, and the evidence is that entry's.

_Help:_ names `resfrost_per`

### `reslight_per` — decoded

The same, narrowed to the **lightning** resistance. Evidence as above.

_Help:_ names `reslight_per`

### `lowheal_per-enemies` — decoded

The share by which the **opposing** side's healing from active skills is reduced, declared on the
announcement of the skill applying it. The `-enemies` suffix is the one
`active_decblock_per-enemies` above uses for the same distinction: not one target, but everybody on
the other side.

⚠️ **The scope is the help's and the caster is the protocol's, and reading the two together is what
narrows the refusal** (`[ASK]` on the `*Cause:*` list above, asked and granted 2026-08-27;
`develop:docs/adr/0010-sizing-a-share-onto-a-side.md`). By the article the reduction lands on the
casting side's opponents, and in the only recording carrying the key one of ours declares it at the
monster — so our own healing was never reduced, and all three of that fight's `healall_per` casts
are sized. Twenty of their figures are checked against the snapshots of the calls they stood alone
in and every one agrees with the share applied unreduced, which is what makes the scope a reading
rather than a citation. A cast on the side a reduction _does_ reach is refused rather than sized,
and since that recording reduces nobody of ours, no recording holds one: the refusal is held on
fights built by hand (`tests/core/combatant-health.test.ts`).

⚠️ **A reducer this meter cannot place a caster for still refuses the fight whole.** Two ways that
happens: a declaration whose actor the roster cannot resolve, and one arriving with no announcement
to ride, which reaches the events among an unread message's keys — that shape names the ends of its
message without saying which slot each came from, so there is no caster to read a side off.

_Shape:_ 4 occurrences; on a skill announcement; a whole number

_Help:_ names `lowheal_per-enemies`

_Evidence:_ article `view,372` at the engine name (read 2026-08-27) gives it as lowering the healing
that active-skill effects give every character on the opposing team, applied on the initiation layer
and fired on the initiation layer at the opponent, and names `healall_per`, `heal_per` and
`combo_heal_per` as the three it reduces. Production build `1786514810315` composes it into the
battle log with a figure in it, which is what lets a fight that never mentions it be read as a fight
where the reduction was not applied. All 4 occurrences are on
`captures/2026-08-27-luvia-grupa-vs-amaimon-2-53XkBRxF-0.9.0.json`, every value `27`, each cast by
one of ours at the monster. That recording also states what the reduction is **not**: its three
`healall_per` shares are 30, 30 and 22.5, and 22.5 is 30 less a quarter of it — the article's own
rule that each further use of an ability carrying such an effect gives back 25% of the base less,
and not `27` applied to anything. Held by `tests/core/combatant-health.test.ts`, which reads the
declaring side off that fight and pins each reason a cast is refused on a fight built by hand, and
by `tests/core/skill-announcement-rule.test.ts` for the placement.

### `heal_per-enemies` — decoded

The share by which the **opposing** side's healing from equipment is changed, stated by itself in a
message naming the character that holds the effect. Signed, and negative wherever it occurs — the
protocol states the change, as `mana` below does.

⚠️ **It is not `lowheal_per-enemies` above.** That key reduces the healing active skills give, is
named by the article as one of the three reducing `healall_per`, and is what this meter sizes a cast
against. This one reaches the sum that comes off equipment, which no total here keeps — so it is
declared, and counted on nobody.

_Shape:_ 2 occurrences; alone in its message; a whole number

_Help:_ names `heal_per-enemies`

_Evidence:_ article view,372 (read 2026-09-15) names it among the percentage modifiers an opponent's
skills bring to bear on restored health, beside `critpoison_per`, and among the effects acting on
the sum that comes off equipment and blessings — never among what reduces `healall_per`, which is
`lowheal_per-enemies`'s job above and is stated there. Production build `Bb28FQty` composes it with
`heal_per-allies`, `hp_per-allies` and `hp_per-enemies` on **one case**, every one of the four as
`eng_game_nick_and_value_` and the key, with a name and a figure (read 2026-09-16). Both occurrences
are on `captures/2026-09-16-luvia-tropiciel-vs-grupa-Bb28FQty-0.17.0.json`, each stating `-15` and
naming one of theirs in the actor slot with no target beside it. The published table carries it on
skills 166 and 242 (`frozen/skill-durations.ts`).

### `heal_per-allies` — decoded

The same share on the other side of the ledger: the healing **our own** side takes off equipment,
raised by a skill somebody on it holds. Declared and counted on nobody, for the reason above.

⚠️ **No recording carries it.** As the set stood 2026-09-16 the corpus holds the `-enemies` half and
none of this one, so the entry states no `_Shape:_` line. It is read because the client settles it
and its sibling was already read: a message narrowing the same modifier to the caster's own side
would otherwise raise a defect against a key this register explains.

_Help:_ names `heal_per-allies`

_Evidence:_ one case, four keys, one composition — `heal_per-enemies` above carries the reading of
production build `Bb28FQty`. The article (read 2026-09-15) names this key among the modifiers a
player's or an ally's own skills bring to the same sum, which is what makes it that key's mirror
rather than a second reading of it. The published table carries it on skill 275
(`frozen/skill-durations.ts`).

### `hp_per-allies` — decoded

The share by which every member of the announcing character's side has their **health pool** raised,
stated by itself in a message naming the character that holds the effect. A pool and not health
moved: no total here counts a maximum, so the figure is declared and counted on nobody.

⚠️ **It moves the number a fight starts from.** The article is explicit that a character carrying it
opens the fight at a different health level than it stood at outside one. Nothing this meter reads
is disturbed — the health witness takes its maxima from the snapshots the payload states, which are
that fight's — but a maximum quoted from one recording as a fact about a character is exactly what
this key makes wrong, which `docs/captured-fights.md` already says of one monster for a different
reason.

_Shape:_ 1 occurrences; alone in its message; a whole number

_Help:_ names `hp_per-allies`

_Evidence:_ article view,372 at the engine name `hp_per-allies` (read 2026-09-15) gives it as a
passive raising every team member's health pool by a share of the holder's own, fired on the
initiation layer, standing to the end of the fight. Production build `Bb28FQty`: one case, four
keys, one composition, as `heal_per-enemies` above states (read 2026-09-16). The one occurrence is
on `captures/2026-09-16-luvia-tropiciel-vs-grupa-Bb28FQty-0.17.0.json`, stating `10` and naming a
paladin of theirs with no target beside it. The published table carries it on skill 276
(`frozen/skill-durations.ts`).

### `hp_per-enemies` — decoded

The same pool raise turned on the other side, and the one of the four the article does not document
(read 2026-10-06). Read because the client settles it: a message carrying it would otherwise raise a
defect against a key the three entries above explain between them.

⚠️ **No `_Shape:_` line and no `_Help:_` line, and neither silence is an oversight.** No recording
carries it as the set stood 2026-09-16. And a claim about the article is stated in this register's
own vocabulary or not at all: the stem rule would have this key's silence tried as `per-enemies`, a
fragment the article carries throughout, so the claim could never be counted to nothing. What the
effect is comes from its three siblings and from the one case that composes all four.

_Evidence:_ production build `Bb28FQty` composes it on the case that composes `heal_per-allies`,
`heal_per-enemies` and `hp_per-allies` the same way, each with a name and a figure (read
2026-09-16). The published table carries no skill with it.

### `mana` — decoded

Mana the announced skill costs. **Signed, and negative in every occurrence** — the protocol states
the change, not the price as a positive number.

_Shape:_ 151 occurrences; on a skill announcement; a whole number

_Help:_ names `mana`

_Evidence:_ article view,372 (read 2026-08-09) documents mana as a resource some skills consume. On
`captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 15 occurrences, all negative,
10 of them beside `energy`. Every occurrence in every recording is negative (measured 2026-10-08).

### `energy` — decoded

Energy the announced skill costs, the same shape as `mana`. The figure is stated `0` on some
occurrences and negative on others, and no total here keeps it either way.

_Shape:_ 92 occurrences; on a skill announcement; a whole number

_Help:_ names `energy`

_Evidence:_ article view,372 (read 2026-08-09) documents energy as a resource some skills consume.
On `captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`, 10 occurrences, every one
beside `mana` and every one stating `0`; on
`captures/2026-08-12-tempest-grupa-vs-draugr-1-1786514810315-none.json`, 4 occurrences, every one
stating `-23` and none of them beside `mana`. Which of the two a recording carries is not read off
anything here, and neither branch reaches a figure the panel draws (read 2026-09-17).

### `shout` — decoded

A provocation: the announced skill forces those it covers to attack a named combatant. The value is
that combatant's **name**, so it is read at run time and never stored here — the same footing as
`tspell` (NOTICE.md).

**The published table states the same key as a count of characters**, which every other key here
states as a share: `shout=6@3,7@3,7@3,8@3,8@3,9@3,9@3,10@3,10@3,10@3` for both skills carrying it,
with the table's own comment calling it the number of random opponents the shout forces to attack
its caster (read 2026-09-08). So one key has two readings — names on the wire, a count in the table
— and only the first is drawn: **develop ADR 0064** removed the arithmetic the count fed.
`docs/auras-standing.md` carries what follows.

**The value is a list of names**, separated by a comma and a space — the grammar `winner` above
uses, and the one the panel reads the provoked off (**develop ADR 0064**).
`captures/2026-09-09-tempest-duet-vs-wojownik-ne0iTNdg-0.14.0.json` carries
`shout=Gracz 3, Gracz 2`, both of the opposing side, and ends with `winner=Gracz 2, Gracz 3` in the
same shape. Every other shout in the corpus names one, as `docs/auras-standing.md` measures it.

The client agrees without settling it: it interpolates the value **whole** into `msg_shout`'s
`%name%`, the sentence saying whose attention was drawn to whom, where the neighbouring `frost`
branch splits its own on commas first (production build `1785244275300`, read 2026-09-09). So it
prints a list unsplit rather than refusing one.

_Shape:_ 190 occurrences; on a skill announcement; text

_Help:_ names `shout`

_Evidence:_ article view,372 at the engine name `shout` (re-read 2026-09-22): the effect forces the
characters carrying it to attack **whoever used the skill**, and lands on the skill's own target
plus, at random, the rest of the count its parameter states. So the value's names are bearers, and
the target slot is one of them, never a chosen target they are forced at (**develop ADR 0064**).
**The two skills carrying it carry different keys beside it**, and neither shape is the other's:
over every recording, `Wyzywający okrzyk` (`skillId=188`) announces it beside
`active_decblock_per-enemies` and `alllowdmg`, and `Prowokujący okrzyk` (`skillId=25`) beside
`aura-adddmg2_per-meele` and neither of those two. The split is re-earnable without opening a
recording — the three keys' own `_Shape:_` lines come to this one's — and `docs/auras-standing.md`
holds it against the material.

### `surpass_bonus_total` — decoded

The total by which a monster's statistics were raised for facing a party smaller than it is set
against, stated on the monster and before anything else in the fight. Read and counted as nothing:
what the boost did is already here by other routes — the raised maximum health is in the snapshot
the roster is built from, and the raised damage arrives in every blow.

_Shape:_ 1 occurrences; alone in its message; a whole number

_Help:_ names `surpass_bonus`

_Evidence:_ article view,372 at the heading _Wzrost siły potwora dla małej grupy_ (read 2026-09-06),
which documents the mechanic under the engine names `surpass_bonus` and `surpass_treshold` and gives
the boost as `max(0, (surpass_treshold - players_amount) * surpass_bonus)` in percent, over the
monster's damage, health, armour, resistances and attack speed. So this key carries the product and
neither input: both are the monster's own and the protocol states neither. Production build
`ne0iTNdg` composes `surpass_bonus_total %val% %name%` into the battle log and assigns nothing.

**The material settles the unit, which the help alone would not.** The corpus holds the same monster
at the same level twice: ten players against it state no such key and a maximum of 43 092
(`captures/2026-08-25-luvia-grupa-vs-mamlambo-auto-none-0.8.1.json`), five state `14` and a maximum
of 49 124 (`captures/2026-09-06-luvia-grupa-5-vs-mamlambo-auto-ne0iTNdg-0.14.0.json`). 43 092 × 1.14
is 49 124.88, and the pool the second fight is met with is that figure with the fraction dropped —
so the value is a percentage, the ten-a-side fight is the unboosted pool, and what it raised is
already in the snapshot the roster is built from (read 2026-09-06).

### `aura-adddmg2_per-meele` — decoded

The share by which an aura raises the melee damage of the team members standing in the front
position. Stated on the announcement as an input; what it comes to arrives later as ordinary damage,
already raised.

_Shape:_ 56 occurrences; on a skill announcement; a whole number

_Help:_ names `adddmg2`, `wykonanych przez nich tur`

_Evidence:_ article view,372 at the engine name `aura-adddmg2_per-meele` (read 2026-08-09) — the
help prints this key in full, unusually — stated as raising the damage of every team member who
begins the fight in the first position, with the variable being the share of physical damage raised.
Every occurrence states `5` and rides an announcement carrying `shout` (read 2026-08-19). Production
build `1786514810315` composes it through the shared `skill_<key> %val%` branch.

### `critval-allies` — decoded

The force of a physical critical hit, raised for every member of the caster's own side. Points on a
multiplier and not damage: what they come to arrives inside the damage figures of later blows,
already multiplied, so nothing here totals it — the argument the auras above are read under.

_Shape:_ 1 occurrences; on a skill announcement; a whole number

_Help:_ names `critval-allies`, `critval`, `wykonanych przez nich tur`

_Evidence:_ article view,372 at the engine name `critval-allies` (read 2026-08-26) files it as a
passive raising the physical critical strength — and the auxiliary one, where an offhand weapon is
carried — for every member of the party, its variable being the number of points added, applied at
the initiation layer and triggered at the damage layer. The same article names the plain stem
`critval` as the character statistic those points land on. Production build `53XkBRxF` composes it
as `eng_game_only_val_critval-allies %val%`, through the branch it shares with `+crush`,
`+taken_dmg`, `+critpierce` and the three other members of the `critval`/`critmval` family — a line
that states a figure and nothing else. The single occurrence rides a `tcustom` announcement in
`captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json`, stating `25` beside
`critmval-allies`, which states the same.

### `critmval-allies` — decoded

The same for a magical critical hit, across every element. Read for the same reason and totalled by
nothing, for the same one.

_Shape:_ 1 occurrences; on a skill announcement; a whole number

_Help:_ names `critmval-allies`, `critmval`, `wykonanych przez nich tur`

_Evidence:_ article view,372 at the engine name `critmval-allies` (read 2026-08-26) files it as a
passive raising the magical critical strength for every member of the party, its variable being the
number of points added, applied at the initiation layer and triggered at the damage layer.
Production build `53XkBRxF` composes it through the same branch its physical counterpart does. On
`captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json` its 1 occurrence is the message that
carries that counterpart.

### `+spell-taken_dmg-all` — decoded

That the announced skill applies the added-damage effect to **everyone**, rather than to one target.
Carries no figure: it names which variant of the effect the skill is, and the share it applies is
not on this message at all.

_Shape:_ 75 occurrences; on a skill announcement; no value

_Help:_ names `taken_dmg`

_Evidence:_ article view,372 (read 2026-08-09) documents `taken_dmg_per-all` as the variant applying
the effect to all opponents, beside `taken_dmg_per` and `taken_dmg_per-row`. Production build
`1786514810315` composes this branch as `end-game-without-percent<key>` and interpolates nothing —
no `%val%`, and the captures agree that no value ever arrives.

⚠️ **Read as a declaration carrying no amount**, which is the announcement-side counterpart of
`+legbon_holytouch`. A value arriving on it sends the key back to unread rather than being dropped
beside the flag.

### `en-regen-cast` — decoded

That the announced skill was cast to restore energy, and on whom. Carries no figure of its own — the
client's own sentence for it interpolates two combatant names and no value.

_Shape:_ 5 occurrences; on a skill announcement; no value

_Help:_ names `regen`

_Evidence:_ article view,372 (read 2026-08-09) documents `en-regen` as the effect restoring energy
each turn; this is the cast that applies it. Production build `1786514810315`: `case"en-regen-cast"`
composes `msg_en-regen-cast %name% %target%` with the caster's and the target's names substituted
and no `%val%`.

⚠️ **Energy, which no total here keeps** — so the key is read to stop it warning that a damage total
may be low, and reaches no figure. Every occurrence over every recording rides an announcement that
also carries `heal_target` and `combo-max` (read 2026-09-17).

### `removeslow-allies` — decoded

That the announced ability takes the slow-over-time effects off every member of the caster's own
side. Carries no figure, and the help says as much itself: the effect is published with **no
variable**.

_Shape:_ 1 occurrences; on a skill announcement; no value

_Help:_ names `removeslow-allies`

_Evidence:_ article view,372 at the engine name `removeslow-allies` (read 2026-08-25) documents it
as a passive removing the slow-over-time effects an opponent's skills and the character's own
equipment laid on the party, and states its variable as none. Production build `53XkBRxF` composes
it through a branch of its own, `msg_removeslow-allies`, interpolating nothing. The one occurrence
rides an announcement carrying `removestun-allies` beside it, in
`captures/2026-08-25-luvia-grupa-vs-draugr-none-none.json`.

### `removestun-allies` — decoded

The same, for stuns: the announced ability takes them off every member of the caster's own side, and
states no figure.

_Shape:_ 1 occurrences; on a skill announcement; no value

_Help:_ names `removestun-allies`

_Evidence:_ article view,372 at the engine name `removestun-allies` (read 2026-08-25) documents it
as an active removing `stun`, `freeze` and `stun2` from the party, with its variable stated as none.
Production build `53XkBRxF` composes it through `msg_removestun-allies`, interpolating nothing. On
`captures/2026-08-25-luvia-grupa-vs-draugr-none-none.json` its 1 occurrence shares its announcement
with `removeslow-allies`.

### `removedot-allies` — decoded

The third of the cleanses, for damage over time. **The only one of the three the help does not carry
at all**, so what places it here is the client alone — and the client is enough for the one thing
the verdict needs, which is that no figure arrives.

_Shape:_ 2 occurrences; on a skill announcement; no value

_Help:_ names nothing of `removedot-allies`, `removedot`

_Evidence:_ production build `53XkBRxF` composes it through the branch it shares with `removedot`
and `removestun`, passing no parameters at all — no `%val%` hole anywhere in it — and the captures
agree that no value ever arrives. Article view,372 (read 2026-08-25) prints `removeslow`,
`removeslow-allies` and `removestun-allies` and no `removedot` of any spelling; the stem is what was
searched, since `allies` says whom the effect reaches rather than what it is
(`tests/repository/protocol-keys.test.ts`). Both occurrences are in
`captures/2026-08-25-luvia-grupa-vs-draugr-none-none.json`, each alone with its announcement.

⚠️ **A turn is not found in any key of these, or of any other** — measured over every recording on
2026-08-19, against every key the client branches on (`frozen/protocol-keys.ts`). It is not in a
message at all: the game numbers turns in the payload's envelope, which this register does not
cover, and `docs/turns-taken.md` is where that reading lives. What a key can say is that its
combatant spent a turn, which two of them below do.

### `step` — decoded

Carries **no value at all** and names one combatant in the actor slot with no target. Every
occurrence is a message holding nothing else, which is what a turn boundary would look like — but
the protocol does not say that, and this entry does not either. Some recordings carry none at all.

The help does say what it **is**: a step forward is one of the two default actions a turn can be
spent on, beside the attack (article 372 §2.3, read 2026-09-02). So `src/core/turn-clock.ts` counts
it as a turn its combatant took, and never as a boundary between two of them (**develop ADR 0048**).

_Shape:_ 185 occurrences; alone in its message; no value

_Help:_ names `step`

_Evidence:_ the mechanic is article 372 §2.3 (read 2026-09-02), as above; the key itself is not
printed there — view,372 (read 2026-08-09) searched for `step` hits only inside a longer Polish
word, the false positive this register warns about. Every occurrence is valueless and alone, always
with an actor and never a target (re-read over `captures/` 2026-10-12).

### `prepare` — decoded

A skill being prepared rather than used, stated as `name(percent%)`. The name is the client's
display text, so no example of one appears here.

Counted as a turn its combatant took, but **only where it stands alone**: where the same combatant
acted in the message before it, the preparation rides that turn rather than being one. The help
documents no such mechanic, so unlike `step` this is measured and not cited — `docs/turns-taken.md`
carries both shapes and what each costs (**develop ADR 0048**).

_Shape:_ 397 occurrences; alone in its message; text

_Help:_ names nothing of `prepare`

_Evidence:_ not documented — article view,372 (read 2026-08-09), searched for `prepare`, which does
not occur. Every occurrence is the only key in its message, every value matches that shape, and each
has an actor and no target (re-read over `captures/` 2026-10-12).

### `txt` — decoded

Free text the client shows in the battle log. **Nothing of it is stored here**, in this file or in
any test: it carries the game's own sentences and player names, which NOTICE.md keeps out of the
repository entirely.

One thing is **read** from it and still nothing kept: whether the line announces a turn its holder
spent on nothing. It is told by shape and never by its words — the text opens with a combatant's own
name and the separator the game puts after it, and the game's other lines about a combatant end in a
full stop: over `captures/` on 2026-10-07, of the lines opening with a seated name and the
separator, the 4 about something else end in a full stop and every other one is a turn lost, which
`docs/turns-taken.md` counts. The decoder resolves the name against the roster and passes on an id
(**develop ADR 0049**); `docs/turns-taken.md` carries what that comes to.

_Shape:_ 522 occurrences; alone in its message; text

_Help:_ names nothing of `txt`

_Evidence:_ not documented — article view,372 (read 2026-08-09), searched for `txt`, which does not
occur. Every occurrence is alone in its message, naming no combatant at all (re-read over
`captures/` 2026-10-12) — which is why it opens no turn of its own; a line announcing a lost turn
passes its holder's clock all the same (`src/core/turn-clock.ts`).

### `+exp` — decoded

Experience awarded. Names no combatant, and every occurrence is at the end of a fight, in the call
that ends it (re-read over `captures/` 2026-10-12).

_Shape:_ 3 occurrences; alone in its message; a whole number

_Help:_ names `exp`

_Evidence:_ an integer, alone in its message with neither side named. Not documented as a protocol
key in article view,372 (read 2026-08-09).

### `+ph` — decoded

Honour points paid for winning a duel. Names no combatant — the winner is stated a message earlier,
by `winner` — and arrives last, after the outcome.

_Shape:_ 1 occurrences; alone in its message; a whole number

_Help:_ names `honoru`

_Evidence:_ article view,372 at the heading _Punkty Honoru_ (read 2026-08-12), which gives the
points as a currency awarded to the winner of a player-versus-player duel and taken from the loser,
with the conditions a fight has to meet to be fought for them and the order the figure is computed
in. Production build `1786514810315` composes it as `msg_+ph %val%`. Its 1 occurrence is the last
message of `captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`, a duel
between two players.

### `en-regen` — decoded

Energy restored to a combatant this turn, stated as a message of its own. Read and counted as
nothing: energy is a unit no total here keeps, the same standing `mana` and `energy` have on an
announcement.

_Shape:_ 24 occurrences; alone in its message; a whole number

_Help:_ names `regen`

_Evidence:_ article view,372 at the engine name `en-regen` (read 2026-08-09), given as a passive
that raises the energy restored with each turn the character takes, with the variable being that
number of points, and with the restored energy capped at the pool the character began the fight
with. Every occurrence states 2 and each is the only key in its message (re-read over `captures/`
2026-10-12). Production build `1786514810315` composes it through the shared `bonus_<key> %val%`
branch.

⚠️ **Not joined to a combatant here.** Like the other standalone keys it reaches no row: the message
names a side, and what the panel does with a declaration is show it, not add it.

### `afterheal` — decoded

Health restored to a combatant by a healing talisman **once the fight is over**.

⚠️ **No health verdict, and the witness cannot supply one.** Silence here is a position rather than
an omission: the figure moves no health that any snapshot in the fight records, so claiming it does
would make `tests/core/health-witness.test.ts` skip every call carrying it whole and lose the
coverage for nothing. It could not have judged them anyway — an `afterheal` message states no health
percentage in either slot, so there is no figure for the replay to compare against, and the reading
rests on the snapshots either side of the call instead.

⚠️ **What the material cannot settle.** Whether the value is the health restored or the talisman's
own parameter. The two coincide in every occurrence here, because each recipient had lost more than
the figure stated, so `min` returns the parameter either way. The client's sentence reads as the
figure restored; nothing measurable here proves it, and nothing downstream depends on which it is.

_Shape:_ 8 occurrences; alone in its message; a whole number

_Help:_ names `afterheal`

_Evidence:_ article view,372 at the engine name `afterheal` (read 2026-08-09), which gives the cap
at the health the character started the fight with, and the rule for a character carrying several
such talismans — only the one with the highest average restoration is used. Production build
`1786514810315` composes it as `msg_afterheal %name% %val%`; the development build `1781609507010`
carries the same branch with its original comment, which reads the value as the number of health
points restored.

### `critwound` — investigated

**Ciężka rana** — deep-wound damage over time, the same family as `injure` and a different key. The
help says it fires on a critical hit, or an auxiliary one, whose damage into the Player was above
zero; a chance then applies deep-wound damage to the target **as a separate instance**, worth 10% of
the damage dealt, over three turns. The damage type is deep wound and is reduced by `woundred`. It
does not accumulate, and it is overwritten by the freshest value applied to that opponent — word for
word the rule `injure` carries, at 10% where that one is 15%, and off a critical hit where that one
is off a monster's attack.

⚠️ **It is not `injure` under another name, and the join is where they part.** The wound join
(develop ADR 0022) charges a wound to the actor its announcement named, because the announcement
states the figure and the figure identifies which application is ticking. `+critwound` states **no
figure at all** — see the entry below — so the same reading is not available here, and adopting it
by analogy would be charging damage to somebody on the strength of a resemblance. `[ASK]`, and
material first.

_Help:_ names `critwound`

_Evidence:_ the game's published help, article `view,372`, at the engine name `critwound` (read
2026-08-19), states the rule above in its own words. Production build `1786514810315` composes the
key as `msg_critwound %name% %val%`, and as `msg_critwound %name% %val0% %val1%` where the value
splits on a comma — the same two branches `injure` and `poison` take. Absent from `captures/` as the
set stood 2026-08-19: the string occurs in none of the seventeen recordings, under either form.

### `+critwound` — investigated

The event the blow announces when a critical hit applies a heavy wound. The client composes it as
`msg_+critwound`, **with no `%val%`** — production build `1786514810315`, where `+injure` on the
same switch is `msg_+injure %val%`.

_Help:_ names `critwound`

_Evidence:_ production build `1786514810315` composes it as `msg_+critwound`, alongside `+wound` and
`+of_wound`, which take no value either; the same switch composes `+injure` with one. The published
help documents the effect under the engine name `critwound` — article `view,372` (read 2026-08-19) —
and prints no separate entry for the announcing form, which is how `+injure` stands as well. Absent
from `captures/` as the set stood 2026-08-19.

### `wound` — decoded

**Głęboka rana** — the deep-wound damage a weapon applies, ticking afterwards, and the third key of
this family. It arrives as `heal`, `poison` and `injure` do: the subject in the actor slot of a
message naming nobody at the other end, one figure, read as a negative health change.

_Health:_ moves health

_Cause:_ nobody

⚠️ **The health witness cannot judge the fight this rule was read off, and the reading does not rest
on it.** `captures/2026-08-24-tempest-tropiciel-vs-centaur-1786514810315-none.json` arrives as a
single engine call with no opening snapshot, so the replay in `tests/core/health-witness.test.ts`
seeds no running total and produces no comparison for it either way — the route `fire` and `light`
came in by is simply not available here. What stands in its place is the same body of evidence
chained from a percentage the protocol states rather than from a snapshot, measured by
`tests/core/wound-rule.test.ts`: every tick's stated percentage is the one stated immediately before
it for that combatant, less the tick's own figure over the combatant's maximum health. Fourteen of
the fifteen close inside 0.007 percentage points; the fifteenth is the killing tick, where the
figure would take the player past zero and the game states zero.

⚠️ **What stands above is the fight it was read off and not the whole of the material**: later
recordings carry the key, and the rule is not re-measured over them. The `_Shape:_` line below
counts every occurrence there is, one beside `-poison_lowdmg_per` among them, which is why it says
`anywhere` where the rule was read off a key alone in its message.

_Shape:_ 76 occurrences; anywhere; a whole number

_Help:_ names `wound`, `wound1`

_Evidence:_ as above, and production build `1786514810315` composes `msg_wound %val%` and
`msg_wound_multi` where the value splits on a comma — the two branches `injure`, `critwound` and
`poison` take as well; no occurrence here carries the second member. The published help documents
the damage at article `view,372` (read 2026-08-19): the weapon attribute under the engine names
`wound1, of_wound1`, whose length `docs/auras-standing.md` carries, and the type's behaviour in the
table of damage over time. Carried by
`captures/2026-08-24-tempest-tropiciel-vs-centaur-1786514810315-none.json`, the fight the rule above
was read off, and by four recordings admitted since (read 2026-09-11).

### `+wound` — decoded

The event a blow announces when a weapon's deep wound is applied, read as a proc: an effect that
fired with the attack and states no figure. `+of_wound` below is the auxiliary weapon's own half of
the pair, read the same way and worded the same way.

**This is the row every wound announcement lands on.** The five keys naming what weakened a wound
fold into it and say so on a line under it rather than beside it, because a wound something weakened
is a wound and a reader counting the ones they left wants all of them (**develop ADR 0095**).

_Shape:_ 18 occurrences; on a blow; no value

_Help:_ names `wound`, `wound1`, `of_wound1`

_Evidence:_ production build `1786514810315` composes `msg_+wound` and `msg_+of_wound`, both without
a value, on the switch that composes `+injure` with one. The published help documents the effect
under the weapon attribute `wound1, of_wound1` and the event in its table of damage over time —
article `view,372` (read 2026-08-19) — and prints no separate entry for either announcing form, as
it prints none for `+injure` or `+critwound`. Every occurrence rides a blow of the monster's in
`captures/2026-08-24-tempest-tropiciel-vs-centaur-1786514810315-none.json`, the one recording
carrying either half of this pair as the set stood 2026-08-24.

### `+of_wound` — decoded

`+wound`'s other half: the deep wound an **auxiliary weapon** left, announced by the blow that left
it and stating no figure. Read as a proc on the actor's end, where `+wound` is read, and given
`+wound`'s own word on the card rather than one of its own — one mechanic from two hands, and the
panel has no column in which the hand is a thing a player acts on (`src/ui/panel-words.ts`). It
draws no line under that row either, because nothing weakened what it announces.

What it announces ticks afterwards under `wound`, which names nobody at the striking end, so the
ticks stand where the entry above says they stand and this key moves no health of its own.

_Shape:_ 2 occurrences; on a blow; no value

_Help:_ names `of_wound1`

_Evidence:_ production build `Cl9U89Zr` (read 2026-09-09) composes `msg_+of_wound` on the same
switch as `msg_+wound` and `msg_+critwound`, and writes no `%val%` hole into it — the switch that
composes `+injure` with one. The published help documents the weapon attribute `wound1, of_wound1`
and the type's behaviour in its table of damage over time — article `view,372` (read 2026-08-19) —
and prints no separate entry for this announcing form, as it prints none for `+wound` or
`+critwound`. Both occurrences ride blows of one player's against the monster in
`captures/2026-09-14-luvia-grupa-vs-mamlambo-auto-Cl9U89Zr-0.16.0.json`, which is the whole of the
material for this key (read 2026-09-14).

### `+woundpoison` — decoded

The event a blow announces when a weapon's deep wound is applied **and something weakened it** —
`+wound`'s announcement carrying a figure where that one carries none. The figure is a percentage:
the client writes it into a hole the sentence closes with a `%`, and the same switch composes
`+woundfrost` and `+woundmagic` for the two other things that weaken a wound. Two of the three have
an `+of_` twin for the auxiliary weapon; `+woundfrost` has none.

Read as a **proc on the actor's end**, which is where `+wound` is read, and the figure it carries is
not read at all: a percentage is a unit no total here keeps, and what the wound does to health
arrives separately as the `wound` ticks the entry above reads. It is one of five keys in
`PROC_END_BY_KEY` read as a proc while stating a value — the four below are the others — and
`src/core/protocol-key.ts` names that set rather than letting every proc take one (**develop ADR
0094**, and **develop ADR 0085** for this key).

**The published help settles what the figure means, under a heading that never names this key.** Its
section on deep-wound damage states that where one attack applies poison and a deep wound together,
the wound damage that application adds is halved, and that the halving does not happen against a
target poisoned earlier unless the same attack poisons it again (article `view,372`, read
2026-09-15). So `50` is that halving written as a percentage — a constant the rule fixes, not a
quantity anything measured.

⚠️ **Knowing that is not knowing a number to draw.** What the help halves is the damage _this
application_ would have added, and no message states it: the figure a reader would want is the
difference, and the protocol carries neither side of it. The material shows the same from the other
direction — all six occurrences state `50` while the ticks following them state 177, 265, 353, 177,
265 and 177, and the blows they ride carry `+dmgd` of 1139, 1284, 1205, 1952, 1292 and 1201, so the
figure moves with neither (`captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json`, read
2026-09-11). A share quoted against a wound would still be a guess, so none is quoted.

⚠️ **The help documents the poison case and no other.** It states one halving rule and states it of
poison; of frost or magic weakening a wound it says nothing (read 2026-09-15). What `+woundfrost`
and `+woundmagic` weaken a wound _by_ is therefore taken from the client's own switch and from the
symmetry of the three, not from an article.

⚠️ **Both announcements reach the card, and both land on `+wound`'s row.** The proc reader takes
valueless keys, this one excepted and named — because a wound nothing weakened standing on the card
while a weakened one does not is a hole in what a player sees, turning on something they cannot. The
card reads it by **develop ADR 0085**, and what the card says of the difference is one line under
that row, counting the weakened ones (**develop ADR 0095**). The figure itself is not read, and the
help settling what it means leaves it so: the base it is a share of is a quantity no message
carries.

_Shape:_ 6 occurrences; on a blow; a whole number

_Help:_ names nothing of `woundpoison`

_Evidence:_ production build `Cl9U89Zr` composes `msg_woundpoison %val%` on the switch that composes
`msg_+wound` and `msg_+critwound` without one; build `1785244275300` fills that slot with the deep
wound's own name and a share taken off it. The published help names nothing of the key — article
view,372, read 2026-09-09 — but it does settle the mechanic, under its deep-wound damage heading and
without the engine name, which is what the prose above reads it for (read 2026-09-15). Every
occurrence rides a blow of one combatant in
`captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json`, the one recording carrying it as
the set stood 2026-09-11.

### `+woundfrost` — decoded

The same announcement as `+woundpoison` above, for the second of the three things that weaken a deep
wound. Read as a **proc on the actor's end** and the figure it carries is not read, for the reason
that entry gives, which holds here twice over: the help settles the halving for poison and says
nothing of frost, so neither the base nor the rule behind this key is documented at all.

⚠️ **No recording carries it, and it has no `+of_` twin.** The client composes an auxiliary-weapon
variant for the other two weakeners and none for this one — a claim about the switch, read on
production `Bb28FQty` 2026-09-16, not an absence of material. `captures/` carries none of the four
keys this entry and the three below name, as the set stood 2026-09-16, so none states a `_Shape:_`
line. None states a `_Help:_` line either: `deno task margonem:published-help` has searched `wound`
and the stem alone, so a claim about the narrowed keys would be one the frozen table never counted.

_Evidence:_ production build `Bb28FQty` composes `msg_woundfrost %val%` on the one switch that
composes `msg_+wound`, `msg_woundpoison`, `msg_woundmagic`, `msg_of_woundpoison` and
`msg_of_woundmagic` — all six cases read 2026-09-16. `+wound` and `+of_wound` take no `%val%` and
the other four do, which is what puts these with `+woundpoison` rather than with the bare
announcement. **develop ADR 0094.**

### `+woundmagic` — decoded

The third weakener, and the last of them. Evidence as above; it has an `+of_` twin below.

### `+of_woundpoison` — decoded

`+woundpoison` off the auxiliary weapon, read and worded exactly as that key is: `+wound`'s row,
with the same line under it saying a wound was weakened. A row of its own would split one mechanic
over the hand that threw it, which is the rule `+of_wound` already stands under
(`src/ui/panel-words.ts`). Evidence as above, where the switch this key sits on is enumerated.

### `+of_woundmagic` — decoded

The same for `+woundmagic`. Evidence as above.

### `+legbon_anguish` — decoded

The event a blow announces when the legendary bonus **Krwawa udręka** applies its bleeding, whose
ticks this register reads under `anguish`. Read as a declaration carrying no value, and read
**only** while it carries none.

⚠️ **That absent figure is what keeps `anguish` charged to nobody**, and it is the whole of the
difference from `+injure`. That announcement carries the figure that says which application is
ticking, which is the second of the three things the wound join needs (**develop ADR 0022**); this
one carries none, so a tick and an application cannot be matched and the nearest earlier blow is a
neighbour rather than an answer. The absence is asserted over the material rather than described
here (`tests/core/anguish-rule.test.ts`), so a recording that brings a figure fails rather than
passing under a reading it invalidates.

_Shape:_ 24 occurrences; on a blow; no value

_Help:_ names `anguish`

_Evidence:_ the help prints no entry for the announcing form, as it prints none for `+injure` or
`+wound`; what it documents is the bonus itself, at article `view,372` under the engine name
`anguish` (read 2026-08-25) — the stem this prefixed key was searched by, the full key occurring
nowhere. Every occurrence rides a blow naming both ends, and three recordings carry this pair as the
set stood 2026-08-25 — all three of that day. Two of them hold one applier each;
`captures/2026-08-25-luvia-grupa-vs-draugr-none-none.json` holds two, applying to the same
combatant, which is the material the absent figure is worst in: it is what a tick would have to be
matched by, and every announcement states nothing.

### `+swing` — decoded

**Szeroki zamach** — a chance event on a **landed attack** whose effect reaches further opponents
inside that same attack, each drawn at random without repeating and each one the actor could already
reach without moving; the additional damage is rolled from the main weapon's own range. Carries no
figure of its own.

**It is not a second blow.** The further targets ride the message the swing fired on, each as a
`+oth_dmg` naming them with an empty element, so one swing is one blow in `blowsStruck`, and what it
spread is damage against a name, charged to the actor as every `+oth_dmg` is. Both occurrences in
`captures/2026-10-04-tempest-grupa-vs-umibozu-DHSqC3Uh-0.22.0.json` have that shape.

_Shape:_ 2 occurrences; on a blow; no value

_Help:_ names `swing`

_Evidence:_ production build `DHSqC3Uh` composes `msg_+swing` with **no `%val%`**, on the switch
where `+injure` carries one — so the key announces its event and states no figure, as `+fastarrow`
and `-contra` do, and `PROC_END_BY_KEY` reads it as the actor's. The published help documents the
effect twice, both times under the engine name `swing` — article `view,372` (read 2026-08-21) — once
as a monster's statistic, naming two more targets, and once as an active effect, naming at most
three. The recording's swings are a monster's and each reaches three, which is more than the
statistic's form names: that disagreement is a finding (**V6**), and one monster's swings cannot
settle which form was firing.

### `attack` — not a battle key

Read with the entry below, which states the pair: the evidence is that entry's.

### `attack2` — not a battle key

Neither belongs to the switch that reads battle messages. They come from a different switch in the
same client module.

_Evidence:_ the client module holds three switches, and these two stand in one that is not the
battle switch: a key list gathered by grepping the whole module takes them in, and one bounded to
the battle switch by brace balance does not. They are absent from the production battle switch
entirely (`frozen/protocol-keys.ts`, build `DHSqC3Uh`). Recorded so nobody spends a second afternoon
on them.
