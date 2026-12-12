# Strona podglądu

A design round, asked on 2026-12-12 (`TODO.md`, _In Progress_: a new preview site with more about
the details window): the published page `tools/preview-build-site.ts` writes, drawn again from scratch in
several directions, as the maintainer chose. Mockups only: nothing under `src/` or `tools/` draws
any of it. The README is not part of the round.

The canvas is <https://claude.ai/artifact/YEH4AvopGgFLKBbgSwsVz8>, private to the maintainer, and
these files are what it was seeded with. Its notes are in Polish, as a player reads the page.

## What is here

- `Teraz.dc.html` — the page as `deno task preview:build-site` writes it at 5dfab46e, photographed in
  Chrome through Playwright on 2026-12-12 at 1440×900 and at 390 wide, 1.2 s after load, before the
  opening replay.
- `Main.dc.html` — the proposal: the recorded fight in the first screen beside the install steps,
  marked where the panel is clicked and where the details window opens, then the panel in four
  pictures and the details window as a gallery of its eight tabs. Below 700 px a picture stands in
  for the live fight. `Main-390.dc.html` imports it at 390 px.
- `Kierunek-A.dc.html`, `Kierunek-C.dc.html`, `Kierunek-D.dc.html` — the other directions: the
  details window open over the live fight, a gallery with no live fight, and an install wizard.
  `Kierunek-C-390.dc.html` and `Kierunek-D-390.dc.html` import theirs at 390 px; A has none.
- `canvas.json` — three pages, `Propozycja`, `Teraz` and `Kierunki`, with each direction's cost.

Every picture is one of `screenshots/` (`taken-at.json`: 96a1d31f, the landing recording
`2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0`), uploaded to the canvas as an asset.

## What the round found

- **At 390 px the page falls apart.** The panel and the window beside it stand over the install
  steps, and the text column holds one word to a line: `COLUMN_WIDTH_MAXIMUM` takes the windows and
  58 px off the screen's width, which leaves less than nothing. The page is 3986 px tall there.
- **Only the proposal keeps every clause of `develop ADR 0099`**: the replay as the proof beside
  the steps, the steps before the button, the button offering the file. C drops the replay, D folds
  the steps behind a wizard, and A has no narrow layout at all.

## Where it went

The maintainer chose none of these whole. Three versions were then built over the real page, the
real bundle and the landing recording, outside this tree, and the third, the fight beside a column
of steps, is ADR 0077. The canvas is behind it on one point: it draws the details window beside the
panel, and the real one covers the whole screen.
