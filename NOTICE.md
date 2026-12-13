# Notice

What in this repository is somebody else's, and on what basis it is here.

MargoMeter itself is MIT licensed (`LICENSE`). That covers what was written here, and nothing else.

## Margonem

MargoMeter is an unofficial add-on for [Margonem](https://www.margonem.pl/), a game operated by
Garmory. It is not affiliated with, endorsed by, or approved by the operator.

**What is here.** Raw battle protocol captured from real fights, in `captures/`, and the functional
names the protocol uses — keys, field names, identifiers — wherever the code and the documents must
spell them. Functional names are how a machine addresses a thing; they are not the operator's
authored text. The game's own names for abilities and items stand where a document or a comment must
say which one it means: a name is not a sentence. A few words of the published help stand as a
locator, in `frozen/help-phrases.ts` and the entries citing them, where a guard finds them in the
help to hold the entry to its source.

**What is deliberately not here.** The game's own displayed sentences, its client source, its
assets, and the text of its published help. Ability descriptions are stripped from recordings before
they are admitted. Where this repository states what an effect does, it does so in its own words,
with a locator and a read date, and never by quoting a sentence.

Player nicknames never enter this repository (`AGENTS.md`, _Never_; `captures/AGENTS.md` says how
intake keeps them out). Where fetched client sources live is `SECURITY.md`'s, under _The game's own
sources_.

## Deno standard library

The userscript built from this repository bundles modules from the Deno standard library, which is
MIT licensed. Copyright the Deno authors. The bundle is a combined work of this project's code and
those modules; the licences of both apply to their own parts.

Why the bundle carries it is recorded in `develop:docs/adr/0001-deno-instead-of-bun.md`.

## The published preview

`.github/workflows/pages.yml` publishes **one page, over one recording**, and it carries that
recording's own engine calls inlined — which is what makes the replay synchronous. Those calls hold
the protocol's functional names and the game's own names for abilities and items, on the same basis
as `captures/` itself: player nicknames are substituted by tooling before a recording is admitted,
and ability descriptions are stripped from it. Nothing generated for that site is committed; it is
written under `dist/`, which git does not carry.

The page counts everything in the visitor's own browser, connects to nothing beyond the files
published with it, and takes the browser's store away before the add-on loads — so a visit leaves
nothing behind in it. **It keeps nothing in its address either**: a link to it is a link to the
page, never to a moment inside it, and it offers no way to any other recording. The picker and the
state in the address belong to `deno task preview:serve`, which is read while `src/` is being
changed.

## GitHub's mark

The published preview's link to this repository is GitHub's mark, inlined as the `mark-github` icon
of [Octicons](https://github.com/primer/octicons), which is MIT licensed. Copyright GitHub, Inc. The
mark is GitHub's trademark, and it stands there only to say where the link leads.

## Buy Me a Coffee's button

The published preview's link to Buy Me a Coffee is that service's own yellow button, as its button
generator serves it, kept as `tools/buy-me-a-coffee.png` and published beside the page. The button
and its mark are Buy Me a Coffee's, and they stand there only to say where the link leads.

## Everything else

The design, the rules, the documents, the tooling and the panel are this project's own work, under
`LICENSE`.
