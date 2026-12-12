---
name: release
description: Cut a MargoMeter release through deno task release:cut, with docs/releasing.md as the script — check, prepare, the commit asked for, the one publish command handed to the maintainer, verify. Use when the user says "release", "wydanie", or names a version to ship.
---

# Releasing MargoMeter

`docs/releasing.md` is every step, in order, and `deno task release:cut` (`tools/release-cut.ts`)
runs each one a machine can. **This skill owns no step.** It adds what a session running the release
has to know that a person at the keyboard would not.

## The process

1. **Read `docs/releasing.md` whole.** Then `deno task release:cut status`: where the release stands
   and the step after it. Every state is read through the tool, never taken on anybody's word.
2. **`deno task release:cut check <version>`.** A failed line exits 1 and stops the round until it
   is fixed. The number is the maintainer's: derive it from the kinds of entry (`0.x`, a **Nowość**
   moves the minor place), and ask where it is not plain.
3. **The audit against the last tag**, which the tool prints and cannot make. Every `[Niewydane]`
   entry and every "earlier" in it is held against `git show v<last>:<path>`, not against the
   decision records: a record written in the cycle describes the branch. The audit runs both ways —
   an entry for a change the release does not make, and a change with no entry. Both READMEs and the
   page's band, sentence by sentence.
4. **`deno task release:cut prepare <version>`.** Then **open every picture**, above all
   `panel-half-named.png` and `panel-card.png`. Where it says the fight or the entries moved, read
   every `alt` in both READMEs against the new set.
5. **The commit, through the `commit` skill**, asked for as any commit is (**G1**):
   `build(release): <version>, and what it is`. The body records the audit, the readings, the
   decoding and the pictures, as `git show v0.26.0` does.
6. **Hand the maintainer one line**, `! deno task release:cut publish`, and nothing else. It pushes
   in G7's order, waits where G7 waits, and ends in `verify`.
7. **After it**, `deno task release:cut status` and `verify`, and the lines `verify` leaves to a
   person, item by item with the maintainer.

## Gotchas paid for

- **Never run `publish` from the session.** This machine holds no key to push with, and pushing is
  the maintainer's (**G1**). `.claude/settings.json` asks before it, as before a push.
- **A red `check` is a fix on `develop`, not a second `publish`.** Fix, gate, commit, and hand the
  same line over again: it goes on from the step it stopped at.
- **`prepare` run again is safe.** It moves the changelog and the declaration once, and allows its
  own changes to stand in the tree. A gate that went red there leaves them staged for the fix.
- **A picture can photograph the wrong state and look right.** A press that finds no row draws the
  ranking a second time, under the old `alt`. Open the half-named and card pictures and check what
  each shows.
- **`TODO.md` is never part of a release.** The tool ignores it; staging stays by path (**G4**).
