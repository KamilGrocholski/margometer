# Browser support

What the shipped userscript needs from a browser, measured off the tree rather than assumed.
`tests/repository/browser-support.test.ts` holds the CSS half to the stylesheet, the DOM and
JavaScript rows to the files they name, and the floor to the arithmetic over them. A **new**
construct is held by something else and more coarsely — the bundle is type-checked a second time as
a browser program, and the section on it says how far that reaches.

The register exists because nothing else could notice. `tools/build-userscript.ts` bundles with
`deno bundle --platform=browser`, which is not asked to minify and takes no target (Deno 2.9.7,
2026-10-06), so **the ES level of the source is the ES level a player's browser must have** — there
is no downlevelling anywhere and no polyfill of anything: `??` and `?.` stand in the built file as
the source spells them. A round that reaches for a newer construct raises the bar for every player,
silently, and the gate goes green.

**Read at:** 2026-08-18. Every version below comes from MDN's `browser-compat-data`, read that day
at `https://raw.githubusercontent.com/mdn/browser-compat-data/main/`. Versions are the **first**
release with support, taken from the earliest `version_added` in each engine's history — not from
the entry that completes a partial implementation, which is a different and later number.

## The floor

|                       | Chrome / Edge | Firefox | Safari |
| --------------------- | ------------- | ------- | ------ |
| **Runs correctly**    | 93            | 92      | 16     |
| **Looks as designed** | 121           | 92      | 18.2   |

Two tiers because they answer different questions and one number would lose a true fact either way.
Between the rows the panel counts correctly, draws every figure and every warning, and differs only
in the scrollbar and one hatch — so calling those browsers unsupported would be false, and calling
them fully supported would be too.

Every current desktop release clears both. In Firefox the two rows are one number: nothing cosmetic
asks for more than `Object.hasOwn` already does, so there is no Firefox where the panel counts
correctly and draws wrongly. Chrome's upper row is `scrollbar-width` at 121 and Safari's is the same
property at 18.2; below either, the list draws the platform scrollbar and pays its width out of the
rows.

⚠️ **One property is spelled twice, once with a `-webkit-` prefix**, because Safari answers it under
no other name — see `### Prefixed` below.

## The one it is developed against

**Chrome is the browser this add-on is developed and measured against, by the maintainer's decision
of 2026-08-29**, taken as the browser most people playing Margonem use — a judgement, and no
measurement in this repository stands behind it. The floor above is what everybody else gets.

The two are different claims and the distinction is the point of this section. The floor says which
engines the panel works on, and it still covers three. This says which engine a **measurement** is
taken on when one is needed, and there has to be one: a browser picks the face `system-ui` resolves
to, so the same rule lays out differently on Chrome and on Firefox, and on the same engine across
two systems. A layout figure taken on an engine nobody plays on answers a question nobody asked.

What follows from it:

- A measurement of how the panel lays out is taken in Chrome, and carries its version and the date
  it was taken on, as **V3** asks of any claim about a browser. `deno task preview:serve` serves the
  add-on over a recording with no game and no network, on the page the browser suite drives Chrome
  over (`tests/e2e/margonem-page.ts`).
- A measurement already in the tree that names another engine stays as it was taken. It was true of
  that engine on that date, and rewriting it would be inventing a reading nobody took.
- Being the target buys Chrome nothing in the tables below. A construct still needs an entry with
  every engine's first supporting version, and a Chrome-only construct still raises the floor.

## CSS

The stylesheet is one string for each step of type, `composeStyleSheet` in `src/ui/panel-look.ts`,
so what it spells is enumerable: every property, every `property: value` pair, every function and
every pseudo-class or pseudo-element. The guard reads that enumeration at every step and requires
each one to appear below, in a table or in the settled list. A property added with no entry here
fails the gate, **and so does an entry here naming something the sheet no longer spells** — a
register that only grows describes a panel that stopped existing.

### What sets the floor

| Construct                      | Tier  | Chrome / Edge | Firefox | Safari |
| ------------------------------ | ----- | ------------- | ------- | ------ |
| `overscroll-behavior`          | runs  | 63            | 59      | 16     |
| `overscroll-behavior: contain` | runs  | 63            | 59      | 16     |
| `mask-image`                   | looks | 120           | 53      | 15.4   |
| `scrollbar-width`              | looks | 121           | 64      | 18.2   |

What each one looks like below its floor, which is the whole content of a cosmetic floor and the
reason the tier column is not enough on its own:

- **`overscroll-behavior: contain`** (`src/ui/panel-look.ts`, on `.list` and on the helper's body).
  A wheel that runs out of the list turns into a scroll of the game underneath. That is the one
  degradation here that reaches outside the panel, which is why it is `runs` and not `looks`: we are
  a guest on someone else's page. The versions above are its first support; the engines mark that
  support partial, and the excluded case — a scroll container with no scrollable overflow — is not
  the panel's, whose list overflows whenever the rule matters.
- **`mask-image`** (on `.row.apart .bar`). The bar of a row with no place in the ranking loses its
  diagonal hatch and renders solid. Cosmetic rather than a failure of _The Colour Never Alone Rule_
  (`DESIGN.md`), and the distinction is worth stating: the hatch is a second channel on a row that
  is **already labelled in words**, so colour is not left carrying the meaning alone. Chrome's
  number is high because it is the **unprefixed** property; Chrome had `-webkit-mask-image` from 1
  and Safari from 4, and on the hatch the prefix is deliberately not spelled. That is where the line
  sits: below its floor this property degrades and the row still reads, so a prefix would buy back a
  hatch. The bar's icons and the shelf's pin are the other side of that line (ADR 0036, ADR 0057):
  each is a mask over a solid square, so below the floor an icon is that square and the control says
  nothing, and the pin is a square in both its states, told apart by its ink alone. They spell
  `-webkit-mask-image` beside it, under **Prefixed**.
- **`scrollbar-width: none`** (on `.list` and on the helper's body). The platform scrollbar is
  drawn, and it takes its width out of the rows: 15px in Chrome 152, 12px in Firefox 140.13.0esr,
  both read on 2026-08-31. It is taken only while the list overflows, so a payload that fills the
  list and one that does not walk the rows sideways between them, and `.pinned-region` and
  `.MargoMeter-sides` — which draw a bar of their own and never scroll — do not walk with them, so a
  bar means two lengths for as long as the platform bar is up. That is the worst degradation on this
  page, and it is bought deliberately: above the floor no region gives up anything and the rows are
  inset equally on both sides. **develop ADR 0031.**

### Prefixed

| Construct             | Chrome / Edge | Firefox | Safari |
| --------------------- | ------------- | ------- | ------ |
| `-webkit-user-select` | 1             | 49      | 3      |
| `user-select`         | 54            | 69      | never  |
| `-webkit-mask-image`  | 1             | 53      | 4      |

**Safari has never supported `user-select` unprefixed** — only `-webkit-user-select`, since
Safari 3. `src/ui/panel-look.ts` spells both, together, in every rule that needs them — the bars a
window is dragged by, the strips, the rows, the options' answers and the size grip. ⚠️ The standard
property alone does nothing on Safari: dragging the panel selects the text under the cursor, and so
does a drag that starts on a row — neither a floor nor a degradation, but a defect.

`-webkit-mask-image` stands beside `mask-image` in the one rule per bar icon and in the pin's two,
one per state (`composePinStarRules` in `src/ui/panel-look.ts`), so an icon and the star are drawn
wherever either is read; the bare property's floor above is the hatch's.

Neither selection row is a floor on its own, and neither is in the tier arithmetic above. Between
them they cover every engine in scope; separately they cannot, and one of them says `never`. That
`never` is why the two sit here rather than in **Settled**:
`tests/repository/browser-support.test.ts` requires a row carrying one to have a prefixed
counterpart spelled by the stylesheet as many times as the bare property is, at every step of type,
so a third rule reaching for `user-select` cannot quietly leave Safari out again.

### Settled

Everything else `composeStyleSheet` spells, at any step of type. Each predates both tiers in every
engine in scope by years, so no version is quoted: the claim is only that it is below the floor, and
the floor is set above. `border-left`, `content`, `::after`, `::before`, `:first-child`,
`justify-content: flex-end`, `max-width: none` and `white-space: pre` were read on **2026-10-06**,
from the same source, to hold that claim: the latest first release among them is `flex-end` in a
flex container, Chrome 21, Firefox 20 and Safari 7. `transform` and `translate` were read on
**2026-12-10**: `transform` unprefixed is first in Chrome 36, Firefox 16 and Safari 9.

Properties: `align-items` · `align-self` · `all` · `background` · `border` · `border-bottom` ·
`border-left` · `border-radius` · `border-top` · `bottom` · `box-shadow` · `box-sizing` · `color` ·
`content` · `cursor` · `display` · `flex` · `flex-direction` · `flex-wrap` · `font` · `font-size` ·
`font-style` · `font-variant-numeric` · `font-weight` · `gap` · `height` · `justify-content` ·
`left` · `letter-spacing` · `line-height` · `margin` · `margin-bottom` · `margin-left` ·
`margin-right` · `margin-top` · `max-height` · `max-width` · `min-height` · `min-width` · `opacity`
· `overflow` · `overflow-wrap` · `overflow-x` · `overflow-y` · `order` · `padding` ·
`padding-bottom` · `padding-left` · `padding-right` · `padding-top` · `pointer-events` · `position`
· `right` · `text-align` · `text-overflow` · `text-transform` · `top` · `touch-action` · `transform`
· `white-space` · `width` · `z-index`

Pairs: `-webkit-user-select: none` · `align-items: baseline` · `align-items: center` ·
`align-items: flex-start` · `align-self: center` · `align-self: flex-end` · `align-self: flex-start`
· `align-self: stretch` · `all: initial` · `background: currentColor` · `background: no-repeat` ·
`background: transparent` · `border: currentColor` · `border: dashed` · `border: dotted` ·
`border: none` · `border: solid` · `border-bottom: none` · `border-bottom: solid` ·
`border-left: currentColor` · `border-left: dashed` · `border-left: none` · `border-left: solid` ·
`border-top: dashed` · `border-top: solid` · `box-shadow: inset` · `box-shadow: none` ·
`box-sizing: border-box` · `color: inherit` · `cursor: help` · `cursor: move` ·
`cursor: nwse-resize` · `cursor: pointer` · `display: block` · `display: flex` ·
`display: inline-flex` · `display: none` · `flex: auto` · `flex: none` · `flex-direction: column` ·
`flex-direction: row` · `flex-wrap: wrap` · `font: sans-serif` · `font: system-ui` ·
`font-style: italic` · `font-variant-numeric: tabular-nums` · `justify-content: center` ·
`justify-content: flex-end` · `justify-content: flex-start` · `justify-content: space-between` ·
`margin: auto` · `margin-left: auto` · `mask-image: transparent` · `max-width: none` ·
`overflow: hidden` · `overflow: visible` · `overflow-wrap: break-word` · `overflow-x: hidden` ·
`overflow-y: auto` · `pointer-events: auto` · `pointer-events: none` · `position: absolute` ·
`position: fixed` · `position: relative` · `position: sticky` · `scrollbar-width: none` ·
`text-align: center` · `text-align: right` · `text-overflow: ellipsis` · `text-transform: uppercase`
· `top: auto` · `touch-action: none` · `user-select: none` · `white-space: nowrap` ·
`white-space: pre` · `width: auto` · `width: max-content`

Functions: `calc` · `clamp` · `host`, the selector `:host()` that lifts the host while a details
window is open, first in Chrome 54, Firefox 63 and Safari 10 (read 2026-12-08) · `linear-gradient` ·
`min` · `repeating-linear-gradient` · `rgb` · `translate` · `url`, only ever over a `data:` SVG the
sheet composes, so it reaches no network · `var`

Selectors: `after` · `before` · `first-child` · `host` · `hover`

## The DOM

| Construct            | Where                        | Chrome / Edge | Firefox | Safari |
| -------------------- | ---------------------------- | ------------- | ------- | ------ |
| `replaceChildren`    | `src/ui/panel-element.ts`    | 86            | 78      | 14     |
| `attachShadow`       | `src/ui/panel-element.ts`    | 53            | 63      | 10     |
| `setPointerCapture`  | `src/ui/panel-drag.ts`       | 55            | 59      | 13     |
| `offsetX`, `offsetY` | `src/ui/panel-drag.ts`       | 1             | 39      | 1      |
| `contains`           | `src/ui/panel-element.ts`    | 16            | 9       | 1.1    |
| `scrollTop`          | `src/ui/panel-element.ts`    | 1             | 1       | 1      |
| `offsetTop`          | `src/ui/panel-element.ts`    | 1             | 1       | 3      |
| `offsetHeight`       | `src/ui/panel-element.ts`    | 1             | 1       | 3      |
| `offsetLeft`         | `src/ui/panel-element.ts`    | 1             | 1       | 3      |
| `offsetWidth`        | `src/ui/panel-element.ts`    | 1             | 1       | 3      |
| `clientHeight`       | `src/ui/panel-element.ts`    | 1             | 1       | 3      |
| `Blob`               | `src/userscript-entry.ts`    | 5             | 4       | 6      |
| `createObjectURL`    | `src/userscript-entry.ts`    | 19            | 19      | 6      |
| `localStorage`       | `src/ports/browser-store.ts` | 4             | 3.5     | 4      |
| `sessionStorage`     | `src/userscript-entry.ts`    | 4             | 2       | 4      |
| `getItem`            | `src/ports/browser-store.ts` | 4             | 3.5     | 4      |
| `setItem`            | `src/ports/browser-store.ts` | 4             | 3.5     | 4      |
| `removeItem`         | `src/ports/browser-store.ts` | 4             | 3.5     | 4      |

The five storage rows were read on **2026-08-26**, `contains` on **2026-09-09**, the pointer's
offsets on **2026-09-28** and an element's offsets and `clientHeight` on **2026-12-10**, from the
same source as the rest; every other row carries the date at the top of this document. All five sit
so far below both tiers that they cannot move the floor, and they are listed for the opposite reason
— this is the one part of the add-on that can fail on a browser that supports it perfectly.

⚠️ **The quota is not in this register, and its absence is the entry.** How much an origin may keep
differs by engine, by profile and by how much that origin already holds, and none of it is readable
from a page. The add-on therefore never predicts one: it writes, catches the refusal, gives up its
oldest unpinned fight and writes again (`src/ports/browser-store.ts`, `dropOldestUnpinned` in
`src/runtime/shelf.ts`). That matters more here than anywhere else in this table, because the origin
is shared with the game — which keeps everything under one key, rewrites it whole on every change,
and catches nothing (`git show v0.10.1:docs/specs/a-fight-you-can-go-back-to.md`).

⚠️ **This is the half that is not complete, and saying so is the point.** The CSS above is
enumerable and the JavaScript below is held by a compiler; the DOM is neither. What bounds it
instead is the discipline `SECURITY.md` states — the panel is handed its document and never reaches
for one: `src/ui/` takes it as an argument and reaches for no browser global at all — the interfaces
of `src/ui/panel-document.ts` are the whole slice it uses, and `BrowserWindow` and
`UserscriptDocument` in `src/userscript-entry.ts` the whole slice the entry point uses. The first
half is guarded by `tests/repository/browser-globals.test.ts`, so the surface stays declared rather
than ambient, and the table above stays readable against those declarations by a person. It is not
guarded to be exhaustive, and nothing here claims it is.

Nothing needing a manager's cooperation is used: no `GM_*`, no `fetch`, `XMLHttpRequest`,
`WebSocket` or `sendBeacon` (`SECURITY.md` owns that surface), no `innerHTML`, no `eval`, no
external script. The banner is `@grant none`, so the script runs in the page's own context and the
page's CSP has nothing of ours to refuse.

## JavaScript

⚠️ **A construct reaching past this floor can still pass the gate.** Measured 2026-08-30 by probing
`libs/number-text.ts` and restoring it from a copy: `deno check` **ignores** `target` in `deno.json`
and prints that it did, so the syntax half cannot be pinned at all. The member half is pinned only
to a year, by the second type-check over `project/browser-lib.json` below. Unlike the stylesheet,
the sources are not one enumerable string, so nothing can list what they reach for.

What **is** held is the register going stale: `tests/repository/browser-support.test.ts` requires
each row below, and each row of the DOM table above, to name a construct the file beside it still
spells, and re-earns both tiers at the top as the maximum over the rows under them. The two
constructs that decide where the floor is:

| Construct       | Where                   | Chrome / Edge | Firefox | Safari |
| --------------- | ----------------------- | ------------- | ------- | ------ |
| `ErrorOptions`  | `src/runtime/shelf.ts`  | 93            | 91      | 15     |
| `Object.hasOwn` | `libs/unknown-value.ts` | 93            | 92      | 15.4   |

`ErrorOptions` is why the lib is ES2022 and not ES2021, and it is a **runtime** dependency: every
failure met below another is handed to it as `{ cause }` (ADR 0008). An engine below 93 does not
throw on the two-argument `new Error(...)` — it ignores the second argument, so a failure there
still meets its fate and loses only the chain its console line would show. The floor is stated at
what has to be there rather than at what happens to work below it, because the first is a promise
and the second is an accident.

`Object.hasOwn` is the Firefox number, read on **2026-09-27** from the same source, and it has no
state below its floor: every field of a payload is read through it (`libs/unknown-value.ts`,
`src/ports/payload-envelope.ts`), so an engine without it throws on the first read of every payload
and counts nothing.

### Patterns, and the part no compiler holds

⚠️ **A regular expression's syntax is checked against `target` and against nothing else, and the
check is partial.** Measured on 2026-08-27 against `develop`'s tree, by putting a pattern into
`git show v0.10.1:src/game/game-dictionary.ts` and restoring the file from a copy: with `target`
inherited as `ESNext`, `/[\p{ASCII}--[a-z]]/v` in shipped code typechecked clean. Narrowing `target`
refuses it — `error TS1501`. Dropped to `ES2017` for the same probe, the compiler refuses
`/(?<name>x)/` by name and accepts both `/(?<=x)y/` and `/\p{L}/u` without a word.

This tree states no `target`, so none of that check is in force here — and **C7** is what stands
instead: there is no pattern in `src/` or `tools/` to check.

⚠️ **The rest of the language is held by an ES level, and only without `deno.ns`.**
`project/browser-lib.json` type-checks the bundle with `lib` of `dom`, `dom.iterable` and `es2022`,
and the gate runs it. Narrowing `lib` while `deno.ns` stands beside it changes nothing: that library
carries the current TypeScript definitions whatever ES level is named. Measured 2026-09-10, on
`Array.prototype.findLast`, ES2023:

| `lib`                                      | `findLast` |
| ------------------------------------------ | ---------- |
| `deno.ns`, `dom`, `dom.iterable`, `esnext` | accepted   |
| `deno.ns`, `es2021`                        | accepted   |
| `es2021`                                   | refused    |
| `dom`, `dom.iterable`, `es2021`            | refused    |

**An ES level is not the floor.** It refuses a whole year's language and nothing finer, so a 2022
construct an engine shipped after the floor still passes and still has to be caught by reading. What
it does hold is the drift that costs nothing to write: a construct from a later year, spelled
without noticing. The bundle sits at exactly ES2022, and at `es2021` the compiler refuses three
things and only three — `ErrorOptions`, `new Error(…, { cause })` and `Object.hasOwn`, which are the
constructs the floor is built on (measured 2026-09-27 on `fea6da2`). So of the pattern constructs
above this floor a compiler that had a target would catch the `v` flag and miss two. First release
with support, from `browser-compat-data`, read 2026-08-27:

- **lookbehind**, `(?<=…)` — Chrome 62, Firefox 78, Safari 16.4. This is the cheap mistake: a couple
  of characters, and the other two engines have had it since long before the floor, so only Safari
  moves and only by a fraction.
- **the `(?i:…)` modifier** — Chrome 125, Firefox 132, Safari 26.

Neither is spelled under `src/` or `libs/`, which is why neither has a row in the table above: a row
names a construct the file beside it still spells, and the floor at the top of this page is the
maximum over the rows. A tool may spell either harmlessly, because tools never ship.

⚠️ **A pattern above the floor does not degrade, and it does not even fail where it is written.** A
library member the engine lacks fails at the call, which is a place: something reached for it, and
the failure is that thing's size. A pattern whose syntax the engine cannot parse is an _early_
SyntaxError — it is refused while the file is being read, before a line of it has run. The bundle
never parses, so the reader sees no panel and no console line of ours. There is no degraded state to
describe here, which is why the `[ASK]` `AGENTS.md` puts on a construct that raises the floor binds
with nothing to weigh.

## Installing it

The browser matters less than the userscript manager, and on one browser the manager needs the
reader's permission before it may run anything.

| Browser       | Manager                                   | What the reader has to do                                                                                                                                                         |
| ------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Firefox       | Tampermonkey, Violentmonkey, Greasemonkey | Install the extension. Nothing else.                                                                                                                                              |
| Chrome / Edge | Tampermonkey, Violentmonkey               | Install the extension, then turn on **Allow User Scripts** on the extension's own page in `chrome://extensions`. Without it no userscript runs at all, and the failure is silent. |
| Safari        | Userscripts, Tampermonkey for Safari      | Install the app, then enable it in Safari's extension settings.                                                                                                                   |

What the table says of each browser and manager was read off the vendors' and the managers' own
pages, and no version or date was kept with it (**V3**): it is unverified until somebody reads it
again and dates it.

The banner asks for nothing unusual — `@grant none`, `@noframes`, `@run-at document-idle`, no
`@require` and no `@resource` — so no manager is excluded by what the script needs, only by whether
it exists for that browser.

## Not checked

Three answers, and they are different: _not looked at_, _looked at and clean_, and _a finding_.

- **Only Chrome has ever been run.** Every version above is read from `browser-compat-data`, not
  observed. The one engine this repository drives is Chrome: `tools/panel-screenshots.ts` launches
  it through `tests/e2e/panel-camera.ts`, which asks for the `chrome` channel by name unless handed
  a path, and `deno task test:end-to-end` pins the same channel (**develop ADR 0047**). Firefox is
  on the machine that wrote this and the panel has never been opened in it by anything here; Safari
  is on no machine this repository has. Both are **not looked at**.
- **Three decisions name an engine other than the one that is run**, and each says so where it is
  written: the `user-select` prefix Safari has never shipped without, the glyph width a star was
  measured at in Firefox, and the blob a download is read from after the click returns in Firefox.
  Whether any of the three still holds is **not looked at** — what is written beside each is the
  reading it was decided on.
- **Mobile is out of scope, and not only because of a browser.** The card opens on `pointermove` and
  closes on `pointerout`, and the panel is moved by dragging its title bar; a touch screen has no
  hover and no cursor to outrun. The limit is the panel's design, not the platform's support, so a
  manager that runs on a phone would not make it usable. That is **a finding**, and it belongs to
  the panel rather than to this register.
- **Chrome's user-scripts toggle is documented from the vendor's page, not reproduced.** Nobody here
  has clicked it, and no Chrome version or date of that reading was kept (**V3**).
