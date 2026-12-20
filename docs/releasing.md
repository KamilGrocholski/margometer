# Releasing

Every step of cutting a release, in order. A release is run by one person, and a sequence nobody
wrote down is re-derived wrongly between one release and the next.

**Each step names what it is, the command that runs it, and what owns it.** Nothing here restates a
rule: where a step ends in a pointer, that pointer is where the rule lives. The commands are
`deno task release:cut` (`tools/release-cut.ts`, ADR 0079), and `deno task release:cut status` says
at any moment where the release stands and which step comes next.

## 0. What a release is here

Three things change together — `CHANGELOG.md` moves `[Niewydane]` under a number, `deno.json` gains
that number, and `screenshots/` is taken again — and then three pushes go out in an order that
matters. What a tag turns into is `.github/workflows/release.yml`'s to do, and nothing after the tag
is by hand but the checks in step 5.

Which branch holds what: **G6**. The order the three pushes go in, and where the wait is: **G7**.

## 1. Before the number moves

```bash
deno task release:cut check <version>
```

It checks, and prints a line for each: on `develop`; the number is `x.y.z`, past the last tag, and
not a tag here or on GitHub; the tree changes nothing beside `TODO.md`; `CHANGELOG.md` has entries
waiting; every reading of the game is current (`margonem:readings status`, **W10**: a release
standing on a table the game has moved past draws figures the game no longer means); and every key
is read over `captures/` (a release that decodes less than the last one is a finding, not a
release). A failed line exits 1.

By a person, which it prints after them:

- [ ] Every `[Niewydane]` entry against the last tag's tree, and every change since that tag against
      the entries. How an entry is written: the header comment of `CHANGELOG.md`.
- [ ] Both READMEs, sentence by sentence, and the band the published page opens with
      (`tools/preview-build-site.ts`). Every claim on any of the three is about what a stranger is
      about to install.

## 2. The release commit

```bash
deno task release:cut prepare <version>
```

Step 1's checks again, allowing its own changes this time, so it can be run again after a failure.
Then it moves `[Niewydane]` under the number and today's date, bumps the declaration in `deno.json`,
and runs `deno task panel:screenshots --release`. It prints the fight and the entries the set was
taken at, before and after, and the pictures to open. It stages the three paths, runs
`deno task check` and `deno task test:end-to-end`, and judges each by its exit code. It commits
nothing: the line it prints at the end is the commit.

`--release` builds the panel at the declared number instead of the `-dev` mark a build nobody tagged
wears, and `screenshots/taken-at.json` records the number the set was built at. No picture shows it:
the panel states its version in its options alone (ADR 0055), and none of the set opens them. The
shoot is allowed over this edit because `tools/panel-screenshots.ts` refuses uncommitted work in
what the bundle is built from, but for a `deno.json` that differs in its version alone. **One commit
and not two**, because `tests/tools/panel-screenshots.test.ts` holds the set to the declaration:
bump first and the set states the release before it, shoot first and it states a number the tree
does not declare.

- [ ] **Open every one.** No machine can say whether the state in a picture is reachable
      (`DESIGN.md`, _The Frame Is Not A Screen Rule_). Where the fight or the entries moved, every
      `alt` in both READMEs is a claim to check again.

Why the section is the body of the release, and why the declaration is in one place: **develop ADR
0018**.

```
build(release): <the number>, and what it is
```

`deno task check` refuses a declaration with no section (`tests/repository/changelog.test.ts`), so
this commit is where a forgotten section is caught rather than at the tag.

## 3. The gate

`prepare` ran it over the release's changes. Every commit in the release leaves it green on its own
— **G5**, **W1**, **W2** — and the browser suite stays outside the gate on purpose — **W9**.

## 4. Push, in three takts

```bash
deno task release:cut publish
```

**The maintainer runs it**, because pushing is theirs to do (**G1**), and `.claude/settings.json`
asks first when a session reaches for it. On `develop`, with a clean tree and a commit that is a
release at the declared number, it takes the steps in **G7**'s order. Each round it reads the refs
with `git ls-remote` and the runs through GitHub's public API, then takes the step those name:

1. `git push origin develop`;
2. waits for `check` on that push, and stops where it goes red;
3. `git fetch . develop:main`, then `git push origin main`;
4. `git tag v<version>`, then pushes the tag;
5. waits for the `release` run on the tag and the `pages` run on `main`, then runs step 5's checks.

A step that went red stops it with the address of the runs. A push the remote does not show
afterwards stops it too. Run again, it goes on from where it stopped.

⚠️ **`main` is advanced before it is pushed, and forgetting it fails silently.** The local `main` is
still standing on the release before this one, so `git push origin main` pushes that, matches the
remote, and answers `Everything up-to-date`, which reads exactly like the push having worked.

`git fetch . develop:main` is the advance without a checkout, and it **refuses anything but a
fast-forward**, which is what **G6** asks of `main`. Measured on git 2.39.5, 2026-09-01: a rewind
prints `! [rejected] … (non-fast-forward)`, leaves the ref where it was and exits `1`, where
`git branch -f main develop` takes the same rewind without a word and exits `0`.

## 5. After the tag

```bash
deno task release:cut verify [version]
```

`.github/workflows/release.yml` waits for the gate's run on `develop`'s push of the tagged commit
instead of running the gate again (ADR 0080), builds at the tag's version, holds the tag to the
declaration and to `main`, and publishes. `.github/workflows/pages.yml` reads the same run and
publishes the page from `main`. `publish` ends by running `verify`, which checks the release for
both files, `margometer.user.js` and `margometer.meta.js`. An installed copy polls the second for
its next version, and a release without it leaves every copy checking a 404 for good, silently.
`verify` also checks that the release's notes are the changelog's section and the install note, that
the attached `margometer.meta.js` is this version's banner, that the `pages` run went green, that
the published page states the number in its band, and that Greasy Fork serves the number.

Greasy Fork takes the release by itself (ADR 0082). The repository's webhook sends it the release as
it is published, and Greasy Fork fetches the asset its sync URL names,
`releases/latest/download/margometer.user.js`. A copy installed there polls Greasy Fork's own copy,
and the published page and both READMEs send a new player there (ADR 0081), so a release Greasy Fork
missed installs the previous version. When `verify`'s row is red, the delivery's response in the
repository's webhook settings says why; once Greasy Fork serves the number, `verify` is run again.

By a person, which it prints after them:

- [ ] Install the published file into a browser, open a fight and the panel's options. They state
      the released number.
- [ ] The published page's panel states the same number in its options.

The page itself — the column of the game's tooltips beside the live fight at 1920 and 1366 wide, and
the picture on a phone — is held before the tag, by `tests/e2e/preview-site.spec.ts` over what
`deno task preview:build-site` writes. A fix to the page alone reaches it only through `main`: the
`github-pages` environment deploys from `main` and no other branch (its branch policy, read
2026-10-03).

## What is held by a machine, and what is not

| Held                                                          | By                                           |
| ------------------------------------------------------------- | -------------------------------------------- |
| the declaration has a section, and it says something          | `tests/repository/changelog.test.ts`         |
| the set was taken at a version this tree is                   | `tests/tools/panel-screenshots.test.ts`      |
| the readings are current, and every key is read               | `release:cut check`                          |
| the changelog and the declaration move to the number alone    | `release:cut prepare`                        |
| the gate and the browser suite pass over the release          | `release:cut prepare`                        |
| the pushes go in G7's order, and wait where it waits          | `release:cut publish`                        |
| `main` was advanced, by fast-forward, before its push         | `release:cut publish`                        |
| the tag and the declaration agree                             | `.github/workflows/release.yml`              |
| the built files carry the tagged version                      | `.github/workflows/release.yml`              |
| the set was taken at the tagged version, unmarked             | `.github/workflows/release.yml`              |
| the tag sits on `main`                                        | `.github/workflows/release.yml`              |
| the gate went green on the commit released and published      | `release:cut await-check`, release and pages |
| both files are attached, and the metadata is the banner       | `release:cut verify`                         |
| the notes are the section, and the page states the number     | `release:cut verify`                         |
| Greasy Fork serves the released number                        | `release:cut verify`                         |
| the file stays inside what the second host takes              | `tests/tools/build-userscript.test.ts`       |
| the page's tooltips stand beside the fight, a phone's picture | `tests/e2e/preview-site.spec.ts`             |

Everything else on this page is held by somebody reading it: the audit and the READMEs in step 1,
the pictures in step 2, and in step 5 the install and the published page's options.
