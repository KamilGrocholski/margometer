# 0077. The published page is a column beside the live fight, and a picture on a phone

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

`develop ADR 0099` opened the published preview with a band: the name, a sentence, the numbered
needs and the button, in the left half of the page, with both windows taken to the corner of the
right half. The page split at 1196px wide. Below that it was one column, with the windows still over
it.

Measured in Chrome 154 on 2026-12-12, on the page `deno task preview:site` built from `5dfab46e`:

- At 390×844 the panel stood at x 76–382 and Pomocnik at x 0–248, over the column. The lede wrapped
  to one word a line beside them, the column of tooltips covered the needs, and the button ended
  1104px down.
- At 1366×768 and wider the button ended 347–375px down. The fight stood in the right half, with as
  much empty ground beside it as the left half had text.
- A status in a tooltip read `speed_up: 40%`, because the page has no client to put a name to a
  status. In the game the add-on asks the client's `_t` for one (`develop ADR 0024`).
- The details window opens over the whole screen, 1424×884 at 1440×900. Nothing beside the panel can
  show it.

The maintainer asked for the recorded fight to be what draws the eye, for the page to work on many
screens, and for a visitor to be shown what to press. How other products with a live preview point a
visitor at it was read on 2026-12-11: Supademo, Document360, Chameleon and Guideflow each show one
hotspot at a time, tied to the moment of action, in a short sentence, with a way to skip.

## Decision

Decided with the maintainer on 2026-12-12, choosing the third of three versions built over the real
page, after the canvas round in `design/podglad/`.

**The page is a column beside the fight.** The column is 28% of the window, held between 320px and
420px. The fight takes the rest. The page splits from `SPLIT_FROM_PIXELS`, the narrowest column
beside a stage that holds the pair with a gutter on either side, which is 950px. Past 1680px the
column and the stage stand as one block in the middle.

**The column says what the add-on is, the three steps, and the button.** The heading, one sentence,
one line saying the fight beside it is the add-on itself, the steps with the silent one marked, then
the button across the column. Under the button is one line: the version, that the add-on sends
nothing, and that it runs on a computer. The code and Buy Me a Coffee follow, and the details
window's tabs come last, below the first screen. `develop ADR 0099` stands for the rest: one page,
the steps before the button, the button offering the release's own asset, and windows moved by their
own bars.

**The pair, and the tooltips where they fit, stand centred in the stage**, under the bar that spans
the stage alone. Against the stage's right edge, the group stood far from the steps on a wide
screen.

**Below the split the live panel is not drawn, and a picture of it stands over the steps.** The
picture is `screenshots/panel-ranking.png`, published beside the page. Its caption says it is a
picture, and that the live fight can be clicked on a computer.

**Once the fight has played, a guide points at the panel, one step at a time.** It points at a row,
then at the chart's icon, then at the details window's tabs. Each step is a ring on its target and a
bubble beside it, which a row pressed or the window opened moves on. A tab or a turn pressed, the
window closed, or the skip ends the guide. The bubble follows its target over the panel and the
details window, on a layer over both.

**The page stands the client's lookup in for statuses, answering from our own words.** It answers
`STATUS_WORD_BY_KEY` for the client's `buff` category and nothing else. A status with no word of
ours stays the key it is, because the page invents none.

**The bar's chip says what the opening replay is**: "walka gra sama, za chwilę twoja kolej".

Rejected: **a ring while the fight replays.** It followed a row that the replay moved, which the
maintainer read as a broken page.

Rejected: **the bubble at a fixed place beside Pomocnik.** Pomocnik changes height as the fight
runs, and a bubble under its bottom edge blinked.

Rejected: **the live panel on a phone, shrunk.** Its windows are sized for a game on a computer, and
13px on 306px is the maintainer's choice of size (ADR 0054, ADR 0055). A panel made smaller for a
phone would not be the panel a player installs.

Rejected: **the tabs of the details window as a gallery of pictures.** That was eight more published
files kept current by `panel:shots`, for what the live window shows one press away.

## Consequences

The site publishes a fourth file, `panel-ranking.png`. A new picture of the panel reaches the page
at the release whose build takes it, because the page reads the picture where the READMEs do.

The guide is a script on the published page alone. Nothing in the gate, the browser suite or the
pictures drives it in a browser. A test reads that the page carries the guide, that it looks for the
marks the panel draws, and that it waits for the replay. Whether the ring lands on its target is
read by hand, at the step `docs/releasing.md` already gives the page.

The page's lookup is a second answer to `_t` beside the client's. It reaches only the published page
and never the bundle. A test runs it and holds it to its category and to the words it was handed.
