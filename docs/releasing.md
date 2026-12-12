# Releasing

Every step of cutting a release, in order. A release is run by one person, and a sequence nobody
wrote down is re-derived wrongly between one release and the next.

**Each step names what it is and cites what owns it.** Nothing here restates a rule: where a step
ends in a pointer, that pointer is where the rule lives.

## 0. What a release is here

Three things change together — `CHANGELOG.md` moves `[Niewydane]` under a number, `deno.json` gains
that number, and `screenshots/` is taken again — and then three pushes go out in an order that
matters. What a tag turns into is `.github/workflows/release.yml`'s to do, and nothing after the tag
is by hand but the checks in step 5.

Which branch holds what: **G6**. The order the three pushes go in, and where the wait is: **G7**.

## 1. Before the number moves

- [ ] On `develop`, working tree clean, `deno task check` green, `deno task test:end-to-end` green.
- [ ] `deno task margonem:readings status` — every reading current (**W10**). A release standing on
      a table the game has moved past draws figures the game no longer means.
- [ ] `deno task fight:decoding-status` — nothing newly unread over `captures/`. A release that
      decodes less than the last one is a finding, not a release.
- [ ] Both READMEs, sentence by sentence, and the band the published page opens with
      (`tools/preview-build-site.ts`). Every claim on any of the three is about what a stranger is
      about to install.

## 2. The release commit

Move what has accumulated under `[Niewydane]` to the new number with its date, bump the declaration
in `deno.json`, and photograph the panel at the number it ships as. All three **uncommitted**, and
then one commit over the lot:

```bash
# `CHANGELOG.md` and `deno.json` are edited first, and left in the working tree.
deno task panel:screenshots --release
```

`--release` builds the panel at the declared number instead of the `-dev` mark a build nobody tagged
wears, and `screenshots/taken-at.json` records the number the set was built at. No picture shows it:
the panel states its version in its options alone (ADR 0055), and none of the set opens them. The
shoot is allowed over this edit because `tools/panel-screenshots.ts` refuses uncommitted work in
what the bundle is built from, but for a `deno.json` that differs in its version alone. **One commit
and not two**, because `tests/tools/panel-screenshots.test.ts` holds the set to the declaration:
bump first and the set states the release before it, shoot first and it states a number the tree
does not declare.

- [ ] **Open every one.** No machine can say whether the state in a picture is reachable
      (`DESIGN.md`, _The Frame Is Not A Screen Rule_).
- [ ] `screenshots/taken-at.json` states the bare number, unmarked.

How a section is written: the header comment of `CHANGELOG.md`. Why the section is the body of the
release, and why the declaration is in one place: **develop ADR 0018**.

```
build(release): <the number>, and what it is
```

`deno task check` refuses a declaration with no section (`tests/repository/changelog.test.ts`), so
this commit is where a forgotten section is caught rather than at the tag.

## 3. The gate

- [ ] `git add`, then `deno task check` — **W2**, **W1**.
- [ ] Every commit in the release leaves it green on its own — **G5**.
- [ ] `deno task test:end-to-end` — the built file in a real Chrome, outside the gate on purpose —
      **W9**.

## 4. Push, in three takts

The branches, the order and the one wait: **G7**.

```bash
git push origin develop
# Wait here. The run this waits for is `check` on that push, and it has to be green.
git fetch . develop:main
git push origin main
git tag "v${version}" && git push origin "v${version}"
```

⚠️ **`main` is advanced before it is pushed, and forgetting it fails silently.** The local `main` is
still standing on the release before this one, so `git push origin main` pushes that, matches the
remote, and answers `Everything up-to-date`, which reads exactly like the push having worked.

`git fetch . develop:main` is the advance without a checkout, and it **refuses anything but a
fast-forward**, which is what **G6** asks of `main`. Measured on git 2.39.5, 2026-09-01: a rewind
prints `! [rejected] … (non-fast-forward)`, leaves the ref where it was and exits `1`, where
`git branch -f main develop` takes the same rewind without a word and exits `0`.

Permission for each push is asked for, every time — **G1**.

## 5. After the tag

`.github/workflows/release.yml` builds again at the tag's version, holds the tag to the declaration
and to `main`, and publishes. `.github/workflows/pages.yml` publishes the page from `main`. Then, by
hand:

- [ ] **Both files are attached** — `margometer.user.js` and `margometer.meta.js`. An installed copy
      polls the second for its next version, and a release without it leaves every copy checking a
      404 for good, silently.
- [ ] Install the published file into a browser, open a fight and the panel's options. They state
      the released number.
- [ ] **The same file is posted to Greasy Fork** — the asset this release attached, never a local
      build. A copy installed there polls Greasy Fork's own copy and never this repository's, so a
      release skipped there leaves those copies where they are (**develop ADR 0099**).
- [ ] The published page states the same number, in its band and in its panel's options.
- [ ] **The published page shows the column of the game's tooltips** beside the panel, at 1920 and
      at 1366 wide. Only that page runs `tools/preview-build-site.ts`'s script, and nothing in the
      gate, the browser suite or the pictures drives it in a browser, so a column hidden there ships
      green. A fix to the page alone reaches it only through `main`: the `github-pages` environment
      deploys from `main` and no other branch (its branch policy, read 2026-10-03).
- [ ] The release notes read as the changelog section, with the install note under them.

## What is held by a machine, and what is not

| Held                                                 | By                                      |
| ---------------------------------------------------- | --------------------------------------- |
| the declaration has a section, and it says something | `tests/repository/changelog.test.ts`    |
| the set was taken at a version this tree is          | `tests/tools/panel-screenshots.test.ts` |
| the tag and the declaration agree                    | `.github/workflows/release.yml`         |
| the built files carry the tagged version             | `.github/workflows/release.yml`         |
| the set was taken at the tagged version, unmarked    | `.github/workflows/release.yml`         |
| the tag sits on `main`                               | `.github/workflows/release.yml`         |
| the file stays inside what the second host takes     | `tests/tools/build-userscript.test.ts`  |

Everything else on this page is held by somebody reading it: the audits in step 1, the pictures, and
in step 5 the install, the published page and the post to the second host.
