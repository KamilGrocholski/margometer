# 0080. A commit is gated once, and the published page is held in Chrome before the tag

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

On 2026-12-12 the API listed, for the release commit of 0.26.0 (`47bc86c9`), `deno task check` run
five times over the same tree: `check` on the pushes of `develop`, `main` and the tag, and the gate
again inside `release.yml` and `pages.yml`. Over the forty runs listed that day, a `check` took 3 to
4 minutes, `release` 2 to 3 and `pages` 2 to 3. Every workflow installed Deno's modules and npm's
packages from nothing, since neither `setup-deno` nor `setup-node` was given its `cache`.

The published page ran a script nothing drove in a browser. `docs/releasing.md` left the column of
the game's tooltips at 1920 and 1366 wide to a person after the tag, and v0.22.0 shipped with that
column hidden, because the script looked for it under an id the page no longer drew.

## Decision

Decided with the maintainer on 2026-12-12.

**`release.yml` and `pages.yml` read the gate's run instead of running the gate.** The commit they
publish is the one `develop`'s push gated, and G7 waits for that run. Both ask
`deno task release:cut await-check "$GITHUB_SHA"`. It waits while the run goes and fails on red or
on no run at all. Both are given `actions: read` and their own token for it, because a runner shares
its address and the unauthenticated API's sixty requests an hour.

**A tag runs no `check`.** `check.yml` runs on every branch, `"**"`, and a tag is no branch.

Rejected: no `check` on `main` either. Branch protection may require the run on `main`'s own push,
and its settings cannot be read without a credential this machine does not hold.

**Every workflow caches what it installs**: `setup-deno`'s `cache: true`, keyed by `deno.lock`, and
`setup-node`'s `cache: npm`, keyed by `package-lock.json` (both inputs read in the actions'
`action.yml`, 2026-12-13).

Rejected: dropping `npm ci` from `release.yml` and `pages.yml`. The build and the page need no npm
package, but `tools/release-cut.ts` reaches Playwright through `tools/panel-screenshots.ts`, and
Deno refuses the module graph without `node_modules` (tried in a fresh worktree, 2026-12-13). The
cache makes the install cheap.

**The published page is held in Chrome before the tag.** `tests/e2e/preview-site.spec.ts` opens what
`deno task preview:build-site` writes. At 1920 and 1366 wide the column must be visible, filled, on
the screen and beside or under the panel. On a phone the picture must stand in place of the live
panel. The console must stay quiet throughout. It runs in the browser suite, which `check` runs on
`develop`'s push, so G7's wait covers it.

## Consequences

- `docs/releasing.md` no longer asks a person to look at the tooltips column. Step 5 says the
  workflows read the gate's run.
- A tag pushed without `develop`'s push of its commit waits out the tool's bound and fails, rather
  than publishing over a gate that ran only in the release job.
- Whether the cache keys hit is read on the first runs after the push.
