# 0079. A release is cut by one tool, and pushed by one command the maintainer runs

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

On 2026-12-12, at `c13f4ec7`, a release was `docs/releasing.md` read by hand, and the skill
`release` added how a session runs it. The changelog heading was moved by hand, so was the
declaration in `deno.json`, then came `panel:screenshots --release`, the gate and the browser suite,
each run separately. After that, three pushes went to the maintainer one at a time, because this
machine holds no key to push with. After each push, the session read the state with a `curl` it
typed again for each push.

Four of the traps that page and the skill name were paid for in earlier releases.
`git push origin
main` answers `Everything up-to-date` when `main` was never advanced. A tag before
a green `check` is the expensive order (**G7**). `playwright | tail` exits 0 over a red suite. A set
of pictures photographs another fight once `LANDING_RECORDING` or `UNDERWAY_ENTRY` moves. The runs
the API listed, 2026-12-12: `check` 3 to 4 minutes on a push of `develop`, `release` 2 to 3 and
`pages` 2 to 3 after a tag.

## Decision

Decided with the maintainer on 2026-12-12.

**A release is cut by `deno task release:cut`, one step a command, each reading where the release
stands instead of being told.** `status` reads the refs on GitHub with `git ls-remote` against the
public address and the runs through the public API. Neither asks for credentials. `check` is step
1's checks a machine can make. `prepare` is those checks, then the changelog and the declaration
moved to the number, the pictures, the gate and the browser suite, each judged by its exit code.
`verify` is step 5's checks a machine can make. Each command ends by printing what is still a
person's to read.

**The three pushes are one command, `publish`, and the maintainer runs it.** Each round it reads
where the release stands and takes the next step: `develop`, the wait for its `check`, `main`
advanced by `git fetch . develop:main` and pushed, the tag, the wait for the release and the page,
and then `verify`. A step that went red stops it. A push that the remote does not show afterwards
stops it too, which is how the `Everything up-to-date` trap ends. Run again, it goes on from where
it stopped. G7's order and its wait are held by the tool instead of by a person handing over three
lines.

Rejected: three takts, one command each, handed over separately. It keeps the pauses where a person
used to read the state. The tool now reads that state itself, and each pause would only be another
round trip.

**The release commit is not the tool's.** `prepare` stages what it changed and prints the commit
line. The commit is made as any other is, so **G1**'s question still comes before it.

Rejected: `prepare` ending in the commit. A session running it would commit with no question asked.

**Greasy Fork stays a line read by a person.** Nothing in the tree names the script's page there,
and the post is made by hand in any case.

## Consequences

- `.claude/settings.json` asks before `deno task release:cut publish`, the same as before a push, so
  a session that reaches for it is stopped where **G1** stops it.
- `docs/releasing.md` keeps its steps and their order, and each step names the command that runs it.
  The skill `release` drives the commands and owns no step.
- The workflows still hold the tag against the declaration, the pictures and `main`. The tool does
  not replace a check made after the tag, only the hand before it.
- `HOMEPAGE` stands once, in `tools/build-userscript.ts`. `tools/preview-build-site.ts` held a
  second copy, which is gone, and the line naming the build on the page is `formatSiteVersionLine`,
  which `verify` reads back off the published page.
