# AI agent instructions

This is MargoMeter as written again from nothing on `rewrite/2026-09`, which replaced `develop` @
`fa1dcce` on 2026-09-25. Its rules are `develop`'s at that commit, rewritten for the design round of
2026-09-24, and its architecture is [`docs/design.md`](docs/design.md)'s. A rule carried over from
`develop` keeps its evidence in `develop`'s decision records, cited as `develop ADR NNNN`. This
tree's own are `docs/adr/`, numbered from 0001 and cited as `ADR NNNN`, and a decision that changes
a rule here writes one.

These instructions apply to every directory unless a closer `AGENTS.md` overrides a rule for its
subtree.

## Authority and required context

Apply instructions in this order:

1. the closest `AGENTS.md` to the file being changed;
2. parent `AGENTS.md` files up to this root;
3. the canonical documents below;
4. `deno lint`, the tests and CI as mechanical enforcement, from the commit that brings them.

A local instruction may strengthen or replace a root rule **only when it states the exception
explicitly**, and it **never restates one**. A nested file repeating a parent rule has a duplicate
that will drift, and a reader cannot tell which copy is current. The same holds between the
canonical documents: **every rule has one owning document**, and the others point at it. A rule
restated in different words is worse than one restated verbatim, because the two drift without ever
looking different. Before deleting a restatement, **read the owner and confirm it says the thing**.

The documents this tree carries:

- [`docs/design.md`](docs/design.md) — layers, ports, types, the process, the failure map, the
  boundaries, the file format, the build order.
- [`docs/structure.md`](docs/structure.md) — the tree, one row per file: the way to each file's
  docblock, read when a file comes or goes.
- [`PRODUCT.md`](PRODUCT.md) — what the add-on is for.
- [`CONTEXT.md`](CONTEXT.md) — the canonical domain terms.
- [`SECURITY.md`](SECURITY.md) — the game client, the network, stored data and captured material.
- [`DESIGN.md`](DESIGN.md) — the panel's look.
- [`NOTICE.md`](NOTICE.md) — what of somebody else's this repository and its published page hold.
- [`CHANGELOG.md`](CHANGELOG.md) — what a player is told changed, release by release.
- [`docs/releasing.md`](docs/releasing.md) — every step of cutting a release.
- [`docs/browser-support.md`](docs/browser-support.md) — the browser floor and what holds it.
- [`docs/captured-fights.md`](docs/captured-fights.md) — what each recording holds.
- [`docs/drill-levels.md`](docs/drill-levels.md) — which rows of the panel open, level by level.
- [`docs/auras-standing.md`](docs/auras-standing.md) — what stands on a side, whom a shout holds,
  and for how long, re-earned off the recordings.
- [`docs/turns-taken.md`](docs/turns-taken.md) — the turns each combatant took, against the game's
  numbering of them.
- [`docs/reading-a-turn.md`](docs/reading-a-turn.md) — how a message becomes a turn, and where that
  reading and the game disagree.
- [`docs/protocol-keys.md`](docs/protocol-keys.md) — what each protocol key means, and how that is
  known.
- [`docs/names.md`](docs/names.md) — every name the tree spells, by what declares it and where.

A document joins this list in the commit that creates it (**C9**). **`develop:path` and
`develop ADR NNNN` name `develop` as it stood at `fa1dcce`**, before this rewrite replaced it:
`git show fa1dcce:<path>` reads either. What was carried over from there no longer wears the prefix.

**Target is not proof.** `docs/design.md` is a design constraint, not evidence that a feature
exists. Do not describe target behaviour as implemented until code and verification agree.

**Every rule here is meant to be held by a machine.** The register at the end says which guard holds
which rule, and **only guards that exist are in it**. A rule with no guard is held by reading alone.

**A rule names the observation that breaks it.** A rule nobody can be shown to have violated is a
wish, and wishes accumulate. Where the observation cannot be named, the honest form is a measurement
or an `[ASK]`, not a firmer verb.

**A rule states what binds; its evidence lives in its decision record.** A rule that carries its own
argument has a duplicate, and the two drift.

## Safety

The shapes every function here keeps, whatever it is doing. **S3, S8 and S9 stand where a hazard
this language does not have would be**; each states what binds instead.

- **S1.** Only simple, explicit control flow. No recursion, direct or indirect. **A body is written
  over lines**, because every reader of one here reads it by its lines.
- **S2.** Every loop has a fixed upper bound; exceeding it fails an assertion rather than
  continuing.
- **S3.** The cost of one payload is **measured** over the recordings, never assumed, and a change
  to the decode path that raises it is a finding.
- **S4. A function called from one place is written in its caller, unless its verb is strong or,
  written there, it would nest past S16's bound.** Length ends no function, and strength is
  **P1**'s. The body is a braced block there, headed by a one-line comment naming the step, and the
  block scopes what the step declares (**S6**); where the step is the whole body of an `if`, a loop
  or a closure, that body is its block and the heading its first line. A function handed on as a
  value — a listener, a callback — is not called, and stays one; nor does an `async` function a
  synchronous caller starts, because only a function holds its awaits. Observation: in `libs/`,
  `src/` or `tools/`, a function no other module imports, whose verb is not strong, called from
  exactly one function and never handed on, and whose body's depth plus the depth of its call stays
  within **S16**'s bound. ADR 0018, ADR 0022.
- **S5. Assertion density is held where it stands, and only rises.** In each of `libs/`,
  `src/core/`, `src/ports/`, `src/runtime/` and `tools/`, the assertions per **function that takes
  something and may assert**, counting the closures a file writes inside its functions as the
  functions they are, stay at or above the directory's floor. A floor is its density cut down to a
  tenth, raised as the directory gains and never lowered to pass. A function handed nothing has no
  precondition a caller could break; one **E12** forbids to assert has none it may state.
  `develop ADR 0007`, `0051`, `0074`, ADR 0044.
- **S6.** Declare at the smallest possible scope, `const` by default, at the point of use.
- **S7.** Every return value is used or explicitly discarded; every parameter is checked. Held by
  the compiler.
- **S8.** No code is generated at build time beyond the version constant and the instrumentation
  module swap.
- **S9.** Never alias a mutable structure. A caller that must not mutate receives a reading, not the
  map.
- **S10.** Zero warnings, from the first day. A warning fails the gate.
- **S11.** Every collection that grows with input carries a **stated maximum**, and the maximum
  binds. **How it binds is the layer's**: an assertion, where **A11** allows one; a clamp and a
  defect in the layer a reader touches; a returned failure where exceeding it is expected (**E1**);
  a throw in `tools/`; or a bound another layer already enforces, tied to this one by a test rather
  than restated. A stated maximum nothing reads is not a bound, and a new unbounded collection is
  `[ASK]`.
- **S12.** Split compound conditions into nested branches rather than `&&` chains, and state
  invariants positively: `if (index < count)`, not `if (index >= count)`.
- **S13. What the bundle carries is synchronous.** No `async`, `await`, `Promise` or `.then` in
  `src/`, or in the `libs/` modules it reaches. A promise at the wrapped engine call answers the
  game before the fight is read, and the `try` around a synchronous call catches no rejection
  arriving after it. `develop ADR 0043`.
- **S14. An `if` that does not leave has an `else`.** An `if` whose body ends by leaving — `return`,
  `continue`, `break`, `throw` — is a guard, and what follows it is its `else`. Any other `if`
  handles in its `else` the case it did not take, or asserts there what holds (**A2**): a value set
  before the `if` for that case is set in the `else`, and two `if` over a condition and its negation
  are one `if` and its `else`. An `if` stands alone only where its negative space is empty — nothing
  happens there, and nothing holds there but the negation of its own condition. ADR 0006.
  _(`by-reading` whether the negative space had something to say)_
- **S15. A record is born whole.** A record this program builds has every field from the literal
  that creates it, `null` where nothing was stated (**E6**): no field is added after, none is
  `delete`d, and its type marks none optional. Observation: a `delete` of a property, or a property
  typed `?:`, in `libs/`, `src/core/`, `src/ports/` or `src/runtime/`. A type describing an object
  the page hands over is not one this program builds. ADR 0021.
- **S16. A body nests at most five blocks deep, counting its own.** A braced block, a `case`, and
  every arrow a statement stands in, braced or not, each count one; a lambda written inside a
  statement adds nothing. Observation: in `libs/`, `src/` or `tools/`, a statement standing in more
  than five. ADR 0022.

## Purity

What a function may touch, across `libs/`, `src/` and `tools/`. ADR 0018, after Carmack.

- **P1. A function's verb states its purity, and the function keeps it.** **N2**'s table gives each
  verb one: a **strong** function reads only its parameters and module constants, changes none of
  them and returns a value; a **weak** one changes only what it is handed; a verb of **none**, or
  one outside the table, may reach anything; `read` and `attempt` are **either**, because **N16**
  names where a value comes from, not what reaching it touches, and an attempt is the call it is
  handed (ADR 0049). A strong or weak function calls only strong, weak and either functions.
  Observation: a strong or weak function calling one of none, by its name or through a module
  imported whole, or a strong one assigning into a parameter or calling a method that changes one —
  `push`, `set`, `delete`, `splice`, `sort`, and every other that changes a collection in place.
- **P2. Each event changes state at one point.** The payload, the gesture, the frame and the card of
  `docs/design.md` §10 each read top-down as the sequence of the changes they make; anywhere else
  that wants one sets a flag (`markStale`), and the entry makes it. Observation: a `render…` called
  by anything but a `render…`, an `init…`, the frame's entry or the card's, or a `commit…` called by
  anything but a `commit…`, a `replay…` or the payload's entry, the entries being the names the
  headings of §10.4, §10.7 and §10.2 give. ADR 0019.
- **P3. A strong function takes readings.** A collection it is handed is typed `readonly T[]`,
  `ReadonlyMap` or `ReadonlySet`, and a record `Readonly<…>` or with `readonly` fields. Observation:
  a parameter of a strong function annotated `T[]`, `Map<` or `Set<`.
- **P4. A module holds no state of its own.** State lives in the object an `init` builds (**I2**),
  and a function reaches it as a parameter. Observation: a top-level `let` or `var`, or a top-level
  collection something changes.

## Assertions

- **A1.** Assert arguments, return values, preconditions, postconditions and invariants.
  _(`by-reading` whether an assertion covers the invariant that matters)_
- **A2.** Assert the positive space you expect **and** the negative space you do not. _(`by-reading`
  whether the negative space was the one worth asserting)_
- **A3.** Split compound assertions: `assert(a); assert(b);`, never `assert(a && b)`.
- **A4.** The message names the **invariant**, not the condition. _(`by-reading` whether a message
  names the invariant or the condition)_
- **A5.** Assertions are live in the shipped build. They are not removed for production.
- **A6.** Use `@std/assert`. There is no assertion module of our own.
- **A7. A failed assertion becomes state at the nearest boundary**, through `attempt` (**E4**). A
  programmer error degrades to a missing section; it never reaches the game's call stack.
- **A8. An assertion is not a failure.** `assert` is for what must never happen. A failure you know
  can occur is returned (**E1**), and an `AssertionError` is never matched by `instanceof`:
  `attempt` wraps it in a `Caught` like any other throw.
- **A9. Where a failure is read, the assertion that reports more is the one used.** In `tools/` and
  `tests/` a `@std/assert` function that says what `assert` cannot — the value, the diff, the
  narrowed type — is what stands there; where it discards the message naming the invariant, `assert`
  is. `===` takes the **strict** pair and never the deep one. `develop ADR 0040`.
- **A10. What the bundle carries takes the plain `assert`** — `src/`, and the `libs/` modules it
  reaches — imported by module path, `@std/assert/assert`, never the barrel. `develop ADR 0040`.
- **A11. The layer a reader touches asserts nothing.** `src/ui/`, `src/userscript-entry.ts` and
  `src/userscript-boot.ts` import no assertion and spell none: a broken invariant there is checked,
  degraded in place and recorded as a defect (**E12**). `develop ADR 0051`.
- **A12. An assertion the compiler already guarantees is not one.** The observation is mechanical:
  delete the line and run `deno check` — where the tree still type-checks and no narrowing was lost,
  the assertion was never holding anything. A value crossing one of **E5**'s boundaries is the case
  this does **not** name. `develop ADR 0074`.

## Errors

The shapes are `docs/design.md` §3; the fate of each failure is its §10.5.

- **E1. Two kinds of failure, and they never share a mechanism.** A failure that can happen — the
  game did not send a field, storage refused, a message does not parse — is **returned** beside the
  value, never thrown. A broken invariant is an **assertion**. Nothing the bundle carries throws on
  purpose except an assertion; the only other exceptions it meets are thrown by code it did not
  write. **A bound on what arrives from outside is checked once, at the edge that reads it**, and
  fails as a returned failure there; past the edge the same bound is an assertion, because only a
  bug of ours can break it. A failure class exists only where its reason changes what happens next —
  a failure that would end in the same defect as a broken invariant is not given a class of its own.
- **E2. What can fail answers `Value | SomeFailure`, and nothing else.** There is no box and no
  combinator: every call site branches with `if (value instanceof Error)`, or on the class it
  expects, which is **S1**'s explicit control flow. `unknown` beside a failure is `unknown`, so a
  call reading a value nobody typed narrows it inside `attempt`, which refuses `unknown` by its
  type. ADR 0008.
- **E3. A failure is a class extending `Error`, one per reason, never a record and never a
  sentence.** Its `name` is a literal spelled as its class is, which **E7**'s table is keyed by, and
  its `message` stays empty. A failure met below it is its `cause`. A bound in it is
  `maximum: number`, filled from the constant that owns the number — a literal in the type is a
  second copy. A name the game chose never appears in it: a failure names **our** field (**N13**).
- **E4. A broad catch stands in exactly one function**: `attempt` in `libs/errors.ts`, whose `try`
  holds a call into code this project did not write or our own at a boundary, and which answers what
  the call returned or a `Caught` carrying what was thrown. Each call to it sits at one of **E5**'s
  boundaries. Any other `catch` is a bug.
- **E5. There are seven boundaries in the add-on, and they are enumerable.** A new one is `[ASK]`,
  because an unlisted broad catch is indistinguishable from a swallowed bug. Where each stands is
  `docs/design.md` §10.6. ADR 0037.

  | Boundary                         | Direction | A failure there becomes               |
  | -------------------------------- | --------- | ------------------------------------- |
  | the add-on standing up           | inbound   | a copy that stood down, and said so   |
  | the wrapped engine call          | inbound   | a payload that did not land           |
  | one render region                | outbound  | that region undrawn, in place         |
  | browser storage                  | outbound  | a refusal, which is an answer         |
  | the game's own page state        | outbound  | a reading marked unknown              |
  | a browser API this program calls | outbound  | what the calling step makes of it     |
  | a callback somebody else calls   | inbound   | that gesture or frame dropped, marked |

  In `tools/` the boundaries are the network, a subprocess and the file system.
- **E6. `null` or a failure: the reason decides.** `T | null` in a domain type means the protocol
  did not state it, which is a fact. A reading returns `T | null` where it has **one** reason to
  fail and its name already says it (`parseInteger`); it returns a failure where it has more than
  one, or where the reason must travel on (which field failed). **Never substitute `0` for a failed
  read.** Zero is a measurement. `develop ADR 0021`.
- **E7. Every failure meets a fate, and the compiler holds the table.** `FAILURE_FATES` maps the
  `name` of every class in `RuntimeFailure` to one fate; a new class without an entry fails
  `deno check`. Branching on the class is what a failure class is for.
- **E8. Writing asserts, because the number is ours.** A writer (`format…`, `encode…`) asserts its
  input; a reader never throws.
- **E9. No failure is discarded silently.** Every failure leaves the mark **E5**'s table names for
  its boundary, where a reader can see it. Where a failure also reaches the console it is one
  branded entry, once per kind, never per render. `develop ADR 0025`.
- **E10. Every callback handed to an API this project did not author is guarded at the handover** —
  an event listener, a frame callback — in what the bundle carries: `src/`, and the `libs/` modules
  it reaches. A throw out of one unwinds into a dispatch loop that drops it, so the gesture does
  nothing and no mark reaches anybody. `develop ADR 0043`, ADR 0042.
- **E11. A promise is awaited, or handed a rejection handler in the same statement.** One exception:
  the top-level `if (import.meta.main)` block of a tool, where a loud throw is the mark and the exit
  code is what a person and CI read. `develop ADR 0043`.
- **E12. Nothing the bundle carries may stop the add-on.** `src/ui/`, `src/userscript-entry.ts` and
  `src/userscript-boot.ts` check every value crossing into them, catch every call that can throw and
  degrade in place, and every failure they swallow becomes a **defect** the panel states. The test
  is a path, not a file: **an entry into this program with no boundary on it is a bug**.
  `develop ADR 0051`.
- **E13. A tool fails loudly, with a class of its own.** `tools/` throws subclasses of the abstract
  `MargoMeterToolError`, each passing its own `code` and declared in the file that throws it, with
  the original in `cause` when wrapping. The brand goes in `name` (`MargoMeterTool/…`), because a
  console shows it first. Never a bare `new Error`, and outside the bundle never `extends Error` but
  in that one file. The bundle's failure classes are returned, never thrown (**E1**). One exception:
  a command line a tool does not understand is not thrown, and answers what was not understood and
  the tool's help, exit 64. `develop ADR 0009`, ADR 0078.

## Interfaces

- **I1. An interface exists where there are two implementations.** A port — an interface over
  something this program does not control — has the real one over the page and the simulated one,
  and that is what earns it one (`docs/design.md` §5). A pure function has one implementation and
  stays a function: a method call is harder to follow than a named call, for a reader and for a
  guard.
- **I2.** An object that holds state may be described by an interface with one implementation,
  because the interface describes an object that exists anyway, rather than wrapping a function.
- **I3.** Where a consumer must be handed a function, it takes a parameter of a function type, at
  the **second** consumer (**C9**), and never an object wrapping one method.

## Naming

TypeScript idiom, with the naming rules stated here.

- **N1.** `camelCase` for functions and variables, `PascalCase` for types, `SCREAMING_SNAKE_CASE`
  for module constants, kebab-case for filenames.
- **N2. A function name starts with the action it performs**, and each verb means one kind of work.
  Most come from TigerBeetle, whose functions name their work rather than reaching for one verb.

  | Action              | Means                                                                                      | Purity (**P1**) |
  | ------------------- | ------------------------------------------------------------------------------------------ | --------------- |
  | `init`              | Creates an object that holds state and something outside it; its parameters are `…Options` | none            |
  | `deinit`            | Gives back what an object holds outside itself: a wrap, a frame, a listener                | none            |
  | `open`              | Loads durable state into memory at start                                                   | none            |
  | `on`                | Reacts to input from outside; the callback name                                            | none            |
  | `prepare`           | Reads and computes a transition, touching nothing                                          | strong          |
  | `commit`            | Writes a prepared transition; cannot fail                                                  | weak            |
  | `execute`           | Performs one operation on state                                                            | none            |
  | `verify`            | Asserts the invariants of a whole structure                                                | strong          |
  | `get`               | Accesses what this program holds, immediately, working nothing out                         | strong          |
  | `set`               | Assigns from one value to another                                                          | weak            |
  | `lookup`            | Finds something that may not be there                                                      | strong          |
  | `read`              | Takes a value from **outside** this program — **N16**                                      | either          |
  | `write`             | Puts a value outside this program — **N16**                                                | none            |
  | `parse`             | Text → structure                                                                           | strong          |
  | `decode`            | Structure → **meaning**                                                                    | strong          |
  | `encode`            | Meaning → structure or text for somebody else to read                                      | strong          |
  | `tally`             | Sums figures                                                                               | strong          |
  | `count`             | Counts what matches                                                                        | strong          |
  | `clamp`             | Holds a number inside its range                                                            | strong          |
  | `calculate`         | Works a figure out of its parameters by arithmetic                                         | strong          |
  | `index`             | Builds a map to look things up in                                                          | strong          |
  | `replay`            | Walks events from the start to what stands now                                             | strong          |
  | `present`           | Turns figures into what a screen shows                                                     | strong          |
  | `render`            | Builds or updates DOM                                                                      | none            |
  | `format`            | Writes a value as text a person reads                                                      | strong          |
  | `add` / `remove`    | Puts something into somewhere / takes it out                                               | weak            |
  | `create` / `delete` | Brings a value into existence from its parameters alone / erases one outside               | strong / none   |
  | `reset`             | Restores to the initial state                                                              | weak            |
  | `require`           | A value narrowed to a type, or throws — `tools/` only (**E1**)                             | strong          |
  | `expect`            | Fails a test unless something holds — a test's action and nobody else's                    | strong          |
  | `attempt`           | Calls what may throw, answering its value or a `Caught` (**E4**)                           | either          |
  | `compose`           | A new value made of several, where no verb above fits                                      | strong          |

  `compose` is the residue, not the default. Other verbs are allowed where they are more precise,
  but never a **synonym** for one in the table, and one outside it is of none. A predicate that
  **N8**'s prefixes open is strong. A `get` reaches what is held, choosing among it by an index at
  most; a figure it works out is `calculate`'s, or `tally`'s, `count`'s or `clamp`'s where one of
  them says more. Observation: an arithmetic operator or a `Math` call in a `get…` of `libs/`,
  `src/` or `tools/`, outside an index and an assertion's arguments. ADR 0051.
- **N3.** Units and qualifiers go **last**, sorted by descending significance: `damageRawTotal`,
  `latencyMillisecondsMaximum`, and a shouted constant the same way: `ROWS_MAXIMUM`, never
  `MAXIMUM_ROWS`. A bound is a qualifier like any other, and TigerBeetle spells it last everywhere
  (`message_size_max`).
- **N4.** No abbreviations. `button`, not `btn`; `percent`, not `hpp`; `Maximum`, not `max`.
  Abbreviate only where the game does, and say so in a comment. _(`by-reading` whether a shortened
  word is an abbreviation or the game's own spelling)_
- **N5.** Related names get the same length where they can, so they line up: `source` and `target`,
  not `src` and `dest`. _(`by-reading` whether two related names line up)_
- **N6.** A callback goes last in the parameter list.
- **N7.** Names follow A/HC/LC — `prefix? + action + high context + low context?`.
- **N8.** Booleans carry a prefix, in the tense that fits: `is`, `was`, `will` for a state, `has`
  for what is held, `does` for what a thing can do, `should` for a condition with an action behind
  it.
- **N9.** Do not overload a name with context-dependent meanings, and do not duplicate the context a
  name already sits in.
- **N10.** Files are named for their contents, never their category. `utils.ts`, `helpers.ts`,
  `common.ts`, `misc.ts` and `index.ts` are never created here.
- **N11.** Types name the thing, not its shape: `CombatantSnapshot`, not `CombatantData`.
- **N12.** Use the term `CONTEXT.md` gives, and never one it lists under `_Avoid_`. _(`by-reading`
  whether a word names the concept it is forbidden for)_
- **N13. A name this repository did not choose is spelled once**, in the map of the adapter that
  reads it (`ENVELOPE_KEYS`, `WARRIOR_FIELDS`), keyed by a name of ours. Everything past the adapter
  — a record, a failure, a defect, a console line — carries our name. Where two files must spell
  one, a guard holds them to one vocabulary.
- **N14.** A unit is spelled in full, where **N3** puts it: `afterMilliseconds`, `healthPercent` —
  never `Ms`, `Sec`, `Pct`. `develop ADR 0042`.
- **N15.** A boolean names the state that holds and is negated where it is **read**: `!isDrawn`,
  never `isNotDrawn` or `hasNoRows`.
- **N16. A value from outside this program is `read`; a value put outside it is `written`.** `get`
  and `set` are for what this program holds. Outside is **E5**'s boundaries. `libs/` has no
  boundary: it is handed its values. `develop ADR 0042`.
- **N17.** A collection is plural and never says which container holds it: `combatants`, not
  `combatantList`. A map is named for the lookup it takes: `damageByElement`.
- **N18. A closed set of our own strings has one vocabulary object**, its type derived from it and
  its list, where a list is wanted, from its values:
  `const STORAGE_CHOICE = { local: "local", session: "session", memory: "memory" } as const`,
  `type StorageChoice = VocabularyWord<typeof STORAGE_CHOICE>` and
  `const STORAGE_CHOICES = Object.values(STORAGE_CHOICE)`. Code names a word by its key,
  `STORAGE_CHOICE.local`, never by the literal. A string arriving from outside is checked against
  the list with `isOneOf`, **and only there** — a string our own code wrote is the compiler's to
  check (**A12**). ADR 0001. No `enum`, which emits an object nobody here writes (**S8**), and no
  `Object.freeze`, which would check at run time what `as const` already forbids. **One exception: a
  protocol message's key** stays a `string`, because the set is the game's and grows. The decoder's
  `lookupKeyMeaning` decides whether a key means anything, and an unknown one is an unread message,
  never a type error.
- **N19. Every union with a `kind` has a vocabulary object**, so the string stands once and every
  variant, construction and `case` reaches it by symbol:
  `const OPENED_PART = { skill: "skill", source: "source" } as const` and
  `{ kind: typeof OPENED_PART.skill }`. The key is the name for code; the value is what reaches a
  console or a file. A failure is a class (**E3**), never a union with a `kind`.
- **N20. A failure class is named for what failed and how**, a subject and its state:
  `MargonemEngineAbsent`, `StoreRefused`, `PayloadsExceeded`. A union of them that a function
  answers is `…Failure`, and a tool's thrown class is `…Error` (**E13**). A failure of the bundle
  never ends in `Error`, which names the mechanism `extends Error` already states. ADR 0009.
  _(`by-reading` whether a name says what failed and how)_
- **N21. A name says whose a thing is and which way it is reached.** What is reached through the
  game's `window.Engine` — its battle, its hero, its map, its warriors — is `MargonemEngine…`; what
  is reached through the game's client outside the engine — a global function, the bundle's name —
  is `MargonemClient…`; what is the game's and reached more than one way, or over the network by a
  tool, is `Margonem…`; a port over the browser is `Browser…`. What is ours carries none, and
  neither does a word of the protocol `CONTEXT.md` gives (`readPayloadWarriorEntries`). A simulation
  wears the prefix of what it simulates, and a key a file or a store keeps is spelled behind the map
  that reads it, not in the name of ours. Observation: an identifier in `frozen/`, `libs/`, `src/`,
  `tools/` or `tests/` one of whose words is `Game` or `GAME`. ADR 0023, ADR 0026.
- **N22. A function says what it acts on, and a value what it is.** A function declared on its own
  is an action and its object, never a bare verb; a method is read with its receiver, and so is a
  function every importer reaches through its module (`errors.attempt`). A local or a parameter is
  never a placeholder — `a`, `at`, `b`, `current`, `data`, `entry`, `first`, `found`, `item`,
  `last`, `next`, `node`, `one`, `other`, `part`, `previous`, `read`, `result`, `value` — in a
  lambda as anywhere. Observation: such a function in `libs/`, `src/` or `tools/` whose name is one
  word, or such a binding in `frozen/`, `libs/`, `src/`, `tools/` or `tests/`. ADR 0027.
  _(`by-reading` whether a method reads as a sentence with its receiver)_
- **N23. A task says what its tool does, and the tool's file is named for the task.** A task is
  `area:what-it-does` in full words and runs the file of that name under `tools/`, `:` read as `-`;
  a task that is another plus a flag runs that one's file. Every tool declares its command line
  once, as `COMMAND_LINE` (`tools/command-line.ts`), reads it through that declaration and so
  answers `--help`, and `deno.json` describes its task in the declaration's summary. A former name
  is kept only as a task pointing at the new one, and no document runs it. Observation: a task whose
  name, `:` read as `-`, does not start with the name of the file it runs; a tool with an entry and
  no `COMMAND_LINE`; a document outside `docs/adr/` running a former name. ADR 0078.

## Code

- **C1. A module reads top-down, in TigerBeetle's order: imports, types, constants, then functions,
  the entry first.** A constant a type is derived from (`typeof`), a vocabulary above all, stands
  with the types. A function the module does not export stands under the first function that calls
  it and before the next exported one, so a helper is read after its caller and inside its caller's
  run; in a test file each case opens a run as an export does. ADR 0003. _(`by-reading` which export
  is the entry)_
- **C2. A comment earns its place by carrying one of five things, and nothing else:** a measurement,
  with the material and date it was taken on; a constraint somebody else's system imposes; a
  rejected alternative and why it lost; a trap that will otherwise be fallen into twice; the heading
  of a block **S4** wrote into its caller, one line naming the step. _(`by-reading` whether a
  comment carries a measurement, a constraint, an alternative, a trap or a step)_
- **C3.** A comment states what is true of the code **now**. Never how it came to be this way.
  _(`by-reading` whether a sentence describes the code now or how it got here)_
- **C4.** A file's docblock says what the file is for, in **at most eight lines of prose**. The
  lines showing how a tool is run do not count.
- **C5.** Comment share of a file stays under 25%, counting the comment lines that carry a word and
  not a heading standing over a block's own `{` (**S4**). `develop ADR 0016`, `0075`, ADR 0018.
- **C6.** Comments are sentences — a space after the slashes, a capital letter, a full stop, or a
  colon when they introduce what follows. An end-of-line comment may be a phrase.
- **C7. No regular expressions**, in either spelling. Text is read by walking it. A new exception is
  `[ASK]`. `develop ADR 0006`.
- **C8. An import from the file's own directory is `./name.ts`; every other one is written from the
  repository root, `#/path.ts`.** Never `../`, never `./` into a subdirectory, never `#/` for a
  sibling, and always the file's extension. ADR 0002.
- **C9.** Nothing exists before it is needed — files, directories, modules, tools, guards and
  documents alike. A shared module appears at the **second** consumer. Observation: a module of
  `src/core/`, `src/ports/`, `src/runtime/` or `src/ui/` that exactly one other module of its own
  directory imports, a test counting as no consumer. ADR 0020.
- **C10.** A file holds one subject, however long that subject runs. What forces a split is a
  **second** subject, never a line count.
- **C11.** Never create a file that only re-exports; update the import to the real module.
- **C12.** `!` is never used in `src/` or `tools/`. Ask first whether the type can be made precise.
  Tests keep `!`.
- **C13. A value never wears a type nobody checked.** A type assertion overrides the compiler rather
  than asking it, so a value is narrowed by a guard instead: `isRecord` and the field readers
  `docs/design.md` §3 gives, a `value is X` predicate, an `instanceof`. `as const` and `satisfies`
  assert nothing. The case that keeps escaping is `JSON.parse`. A crossing that has no narrowing to
  offer is `[ASK]`, and the first one starts a register. Tests keep the cast. `any` and a `@ts-`
  directive override the compiler as a cast does, and no file keeps either. `develop ADR 0044`,
  ADR 0021.
- **C14. Self-documenting code first.** A name, a type and an assertion say what a sentence would
  and cannot go stale. Plain description belongs in the **file's docblock** and nowhere else.
  `develop ADR 0016`.
- **C15.** A comment never restates what a canonical document owns; it **cites** it. **And never
  twice in this tree.** `develop ADR 0016`.
- **C16.** Comment share of a directory under `src/` or `tools/`, counted as **C5** counts it, stays
  under 22%.
- **C17. The standard library is asked before a function is written.** Where its edge case differs
  from the one needed, keep your own and **name the difference where the code stands**. A new
  package is a dependency, and **Ask first** governs it. `develop ADR 0040`.
- **C18. What can be a table is a table.** A choice that answers one fixed value for another is a
  lookup in a vocabulary-keyed record or a `ReadonlyMap`, and a branch stands where its cases do
  different work. Observation: a `switch`, or a run of `if` comparing one value by `===`, over three
  or more constants other than `null`, each case answering a literal or a module constant. ADR 0021.

## Language

- **L1.** Write English — code, comments, tests, documents, commits. An identifier never carries a
  Polish character.
- **L2.** One exception: **the text a person who plays the game reads**, which is Polish wherever it
  is composed. What arrives from the game keeps the game's own spelling. `develop ADR 0030`.
- **L3.** A Polish sentence never carries our vocabulary or a key of the game's: a player is told
  what cannot be known, not why our reader cannot know it.

## Evidence and claims

- **V1.** Cite the source for any claim about the game — its documentation, a client asset, or a
  measurement over the recordings (`captures/`). Negative claims included.
- **V2.** A quotation from the client carries its build id; a claim from the published help carries
  the date it was read.
- **V3.** A claim about a browser names the engine, the version and the date it was read. The
  version is the **first** release with support.
- **V4.** A measurement over the recordings names the material it was taken on — the file, or the
  set and its date.
- **V5.** Never leave a number in prose that a machine could compute. Measure at read time.
- **V6.** Documentation settles a meaning; the recordings settle a number. Where they disagree, the
  disagreement is the finding.

## Verification

- **W1.** Run the gate after every change, including a one-line edit. The gate is `deno task check`,
  **from the commit that creates it**; a commit made before it exists says in its body that nothing
  was gated.
- **W2.** `git add` before the gate, by path.
- **W3.** Prove a new test can fail: break what it covers, watch it go red, restore **from a copy**
  — never `git checkout`. Confirm the break landed before reading the verdict, and prove a mutation
  by what it moved, not by what it matched.
- **W4.** A mutation that lights nothing is a finding — a missing test or an inert line.
- **W5.** Test the boundary from both sides, and zero is a boundary. A test at `0` needs one at `1`
  beside it.
- **W6.** A test that parses another program's output holds a **transcript**, never a typed sample.
- **W7.** Read back the result of a scripted edit, and read back the **whole unit** — the sentence,
  the rule, the paragraph — never only the line that changed.
- **W8.** Never update a golden expectation merely to make a behaviour change pass. The figures
  `develop` @ `fa1dcce` draws for a recording it held are the expectation, and a difference is a
  finding in one of the two (`docs/design.md` §12).
- **W9.** A change under `src/` is not done until the end-to-end suite is green as well, from the
  commit that brings the suite. `develop ADR 0047`.
- **W10.** A work round that relies on frozen readings of the game starts with them current, by
  `frozen/AGENTS.md`: `deno task margonem:readings status`, and `refresh` where one went behind (ADR
  0005).

## Git

- **G1. Ask before committing or pushing.** Otherwise end a round with the changes in the working
  tree and a summary.
- **G2.** Conventional Commits, English: `type(scope): effect`. The header names the **effect**, not
  the activity.
- **G3.** The body is the primary record of reasoning, with no length limit: numbers rather than
  adjectives, what decided it, the rejected alternatives, what you broke and what lit up, and what
  stays open.
- **G4.** `TODO.md` is committed on its own, as `todo: …` — no scope, nothing else in the commit.
- **G5.** Every commit leaves the gate green on its own, including when one change is split across
  several.
- **G6.** Work lands on `develop`; `main` is the latest release, advanced only at a release and only
  by fast-forward.
- **G7.** A release goes out in three takts, and the wait is between the second and the third:
  `develop`, then `main` once that push's `check` run is **green**, then the tag. Branch protection
  refuses `main` while the run is going, and that refusal is cheap — the tag going out first is not.
  `docs/releasing.md` is every step.
- **G8.** Never bypass a hook.

## Ask first

- Changing a contract `docs/design.md` names as carried over: `BattleEvent`, the wrap semantics, the
  file format, the storage keys.
- Deleting or skipping a test, including "it's obsolete".
- Adding a dependency.
- Touching anything under `captures/` but through `deno task capture:intake`, on any branch.
- Turning off a compiler flag, a lint rule, or a guard to pass.
- Adding a file nothing uses yet.
- Adding a construct that raises the browser floor.
- Widening any rule this repository marks `[ASK]`.

## Never

- **Send anything over the network from the userscript** (`SECURITY.md` owns the surface).
- **Automate the game or change how a fight plays out.**
- **Edit captured material to make a test pass.**
- **Copy the game's own prose into this repository.** Keys and identifiers are functional and may be
  stored; displayed sentences are somebody else's work. Player nicknames never enter the repo.
- **Invent data the log does not carry.** Unknown is allowed, a guessed name is not.
- **Comment the obvious.**
- **Leave a number in prose that a machine could compute.**
- **Write to `TODO.md`** — the maintainer's hand-kept list — by any tool, on any branch. Two walls
  stand in front of it, `.claude/settings.json`'s deny list and the formatter's exclusion in
  `deno.json`, and both are narrower than the rule: a tool that walks the tree and writes gets its
  own exclusion **before** its first run.

## Guard register

Every guard that **exists**. Nothing is listed here before it runs.

Every rule not in it is held by reading until a guard for it runs, and a guard joins this table in
the commit that makes it pass. A rule ending **`by-reading`** carries an observation no machine can
compute, and stays out of this table for good.

**A reader is proved by a sample it must flag and a sample it must not.** The first catches a reader
that has stopped finding its subject; only the second catches one that finds too much.

| Guard                                              | Holds                                                  |
| -------------------------------------------------- | ------------------------------------------------------ |
| `deno check`, strict, with unused names an error   | S7                                                     |
| `deno lint`, the recommended rules                 | C13: `any`                                             |
| `tests/repository/declaration-order.test.ts`       | C1                                                     |
| `tests/repository/regular-expressions.test.ts`     | C7                                                     |
| `tests/repository/import-paths.test.ts`            | C8                                                     |
| `tests/repository/non-null-assertions.test.ts`     | C12                                                    |
| `tests/repository/synchronous-bundle.test.ts`      | S13                                                    |
| `tests/repository/assert-imports.test.ts`          | A6, A10                                                |
| `tests/repository/throws.test.ts`                  | E1, E3, E13                                            |
| `tests/repository/names.test.ts`                   | N1, N10, N21                                           |
| `tests/repository/name-shapes.test.ts`             | N22                                                    |
| `tests/repository/get-verb.test.ts`                | N2: `get`                                              |
| `tests/repository/layers.test.ts`                  | `docs/design.md` §4                                    |
| `tests/repository/browser-suite-keys.test.ts`      | N13                                                    |
| `tests/repository/reader-layer.test.ts`            | A11                                                    |
| `tests/repository/skill-durations.test.ts`         | ADR 0005                                               |
| `tests/repository/redacted-names.test.ts`          | `captures/AGENTS.md`                                   |
| `tests/repository/captured-fight-register.test.ts` | `docs/captured-fights.md`                              |
| `tests/repository/fabricated-fights.test.ts`       | `captures/AGENTS.md`                                   |
| `tests/repository/protocol-keys.test.ts`           | `docs/protocol-keys.md`                                |
| `tests/repository/cited-paths.test.ts`             | C3, C15                                                |
| `tests/repository/name-register.test.ts`           | `docs/names.md`                                        |
| `tests/repository/broad-catches.test.ts`           | E4                                                     |
| `tests/repository/handed-callbacks.test.ts`        | E10                                                    |
| `tests/repository/type-assertions.test.ts`         | C13                                                    |
| `tests/repository/record-shapes.test.ts`           | S15                                                    |
| `tests/repository/control-flow.test.ts`            | S1                                                     |
| `tests/repository/assertion-density.test.ts`       | S5                                                     |
| `tests/repository/called-once.test.ts`             | S4                                                     |
| `tests/repository/nesting-depth.test.ts`           | S16                                                    |
| `tests/repository/purity.test.ts`                  | P1, P3, P4                                             |
| `tests/repository/event-entries.test.ts`           | P2                                                     |
| `tests/repository/single-importer.test.ts`         | C9                                                     |
| `tests/repository/comment-share.test.ts`           | C4, C16                                                |
| `tests/repository/design-tokens.test.ts`           | `DESIGN.md`                                            |
| `tests/repository/browser-support.test.ts`         | `docs/browser-support.md`                              |
| `tests/repository/browser-globals.test.ts`         | `SECURITY.md`: the panel is handed its document        |
| `tests/repository/changelog.test.ts`               | `CHANGELOG.md`                                         |
| `tests/repository/documents.test.ts`               | this file                                              |
| `tests/repository/decisions.test.ts`               | `docs/adr/`                                            |
| `tests/repository/workflows.test.ts`               | `.github/workflows/`                                   |
| `tests/repository/readmes.test.ts`                 | the two READMEs                                        |
| `tests/repository/tool-commands.test.ts`           | N23, E13: where a tool's failure is declared           |
| `tests/ui/panel-words.test.ts`                     | L2, L3                                                 |
| `deno check --config project/browser-lib.json`     | the browser floor                                      |
| `requireBundleInBrowser` in the build              | Never: the network                                     |
| `.claude/settings.json`, for Claude Code alone     | G1, G8, W2, Ask first: `captures/`, `frozen/AGENTS.md` |
