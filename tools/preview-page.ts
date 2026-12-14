/**
 * The page both previews draw: the game page the browser suite drives (`tests/e2e/margonem-page.ts`),
 * with the harness around it — a bar that steps one recording and picks another, a column of what
 * landed in the game's tooltips, a store that forgets, and on the published page the band offering
 * the add-on. Every word a reader sees arrives as an option, so this file speaks neither language:
 * a served page is read by whoever is editing `src/`, a published one by a player (L2).
 * `tools/preview-serve.ts` answers requests for it and `tools/preview-build-site.ts` writes it down.
 */

import { assert, assertStrictEquals, assertStringIncludes } from "@std/assert";
import { ENVELOPE_KEYS, WARRIOR_FIELDS } from "#/src/ports/payload-envelope.ts";
import { TYPE_STEP_DEFAULT } from "#/src/ui/panel-choice.ts";
import { HELPER_GAP_PIXELS } from "#/src/ui/panel-drag.ts";
import { TRANSLATE_FIELD } from "#/src/ports/margonem-client-dictionary.ts";
import { PANEL_MARK } from "#/src/ui/panel-intent.ts";
import { CLASS, PLACE, SHAPE, SURFACE, TEXT, TYPE_TOKENS } from "#/src/ui/panel-look.ts";
import { formatColour, SIGNAL } from "#/src/ui/panel-palette.ts";
import {
    composePanelPage,
    HOST_SELECTOR,
    MARGONEM_ENGINE_PRESENCE,
    PROBE_NAME,
} from "#/tests/e2e/margonem-page.ts";
import { USERSCRIPT_NAME } from "./build-userscript.ts";
import {
    composePreviewStateBare,
    composePreviewStateReading,
    composePreviewStateWriting,
} from "./preview-state.ts";

/** Every word the bar draws, so the language of a page is a value and never a branch. */
export interface PreviewWords {
    /** What `<html lang>` declares, which a browser's offer to translate reads. */
    language: string;
    title: string;
    /** The place the panel draws, which no recording carries and every bar states. */
    placeName: string;
    start: string;
    /** The ◀ button's tooltip, since an arrow says nothing about the replay behind it. */
    backHint: string;
    end: string;
    play: string;
    pause: string;
    entry: string;
    /** What the bar says while the replay runs unasked: figures moving with no word read wrong. */
    playing: string;
    tooltips: string;
}

/** A recording the picker offers, and where choosing it goes. */
export interface PreviewFightLink {
    name: string;
    address: string;
    /** Where its calls can be fetched, or null where no process answers. */
    callsAddress: string | null;
}

/** A file a button hands over, and what the button says. */
export interface PreviewOffer {
    label: string;
    address: string;
}

export interface PreviewInstallNeed {
    text: string;
    /** Whether its failure says nothing, which is the one the band marks. */
    isSilent: boolean;
}

/** A button that is somebody else's picture, which `label` says aloud. */
export interface PreviewPictureOffer extends PreviewOffer {
    /** Relative, beside the page, as `PreviewPicture.address` is. */
    pictureAddress: string;
}

/** The author's other project, named under the links: `opening` leads into its name. */
export interface PreviewElsewhere {
    opening: string;
    name: string;
    sentence: string;
    address: string;
}

/** The panel as a file, where a screen is too narrow for the live one, and what stands over it. */
export interface PreviewPicture {
    /** Relative, beside the page: a picture fetched from elsewhere is a request the page makes. */
    address: string;
    description: string;
    caption: string;
}

/** The band a published page opens with, for a reader who arrived having installed nothing. */
export interface PreviewInstall {
    name: string;
    sentence: string;
    picture: PreviewPicture;
    /** Above the button: a reader who presses first installs, sees nothing, and reads why after. */
    needs: readonly PreviewInstallNeed[];
    offer: PreviewOffer;
    versionLine: string;
    afterLine: string;
    /** Under the sentence over the recording: GitHub's mark alone, `label` its tooltip. */
    source: PreviewOffer;
    support: PreviewPictureOffer;
    elsewhere: PreviewElsewhere;
}

/** One tab of the details window, told to somebody who has not opened it. */
export interface PreviewDetailsTab {
    name: string;
    text: string;
}

/** How to open the details window, then a line on each tab, in the window's own order. */
export interface PreviewDetails {
    opening: string;
    tabs: readonly PreviewDetailsTab[];
}

/** The client's dictionary, standing where a page has no client to ask, in words of ours. */
export interface PreviewDictionary {
    /** The client's own filing of the labels answered; any other is asked of nobody. */
    category: string;
    labels: ReadonlyMap<string, string>;
}

/** What points at the panel once the fight has played, one step at a time, and how to stop it. */
export interface PreviewGuide {
    steps: readonly string[];
    skip: string;
}

export interface PreviewPageOptions {
    fightName: string;
    /** Where the replay stops. The caller clamps it; nothing here reads text into a number. */
    entryIndex: number;
    /**
     * The whole recording, carried in the page: a page that fetched its fight is empty at `load`.
     */
    calls: readonly unknown[];
    fights: readonly PreviewFightLink[];
    /** `/` while a server answers every path; `./` where a host serves a project under one. */
    scriptDirectory: string;
    words: PreviewWords;
    introduction: string | null;
    details: PreviewDetails | null;
    /**
     * Whether the address carries the entry, the screen and the store (`tools/preview-state.ts`).
     */
    doesAddressCarryState: boolean;
    /**
     * What `from the start` reaches: the empty panel, which only a fresh document gives, or the
     * first call, which a replay does without the page blinking (the maintainer, 2026-09-19).
     */
    doesStartFromEmpty: boolean;
    install: PreviewInstall | null;
    dictionary: PreviewDictionary | null;
    guide: PreviewGuide | null;
    /** The bar's button installing the build a server runs, beside the release; null when published. */
    developmentInstall: PreviewOffer | null;
    /** Run after the driver, still synchronously: hot reloading, or the site's windows. */
    appendedScript: string | null;
}

/** The band's own tag, spelled once: the site asserts on it and so does its test. */
export const PREVIEW_INSTALL_OPENING = `<header class="preview-install">`;
export const PREVIEW_TIPS_ID = "preview-tips";
export const PREVIEW_TIPS_WIDTH_PIXELS = 272;
export const PREVIEW_STRIP_SELECTOR = ".preview-strip";
export const PREVIEW_SPLIT_SELECTOR = ".preview-split";
export const PREVIEW_SAID_SELECTOR = ".preview-said";
/** A link off the page opens beside it, so the fight a visitor was watching stays open. */
export const PREVIEW_TAB_ATTRIBUTES = ' target="_blank" rel="noopener"';
/** What the two windows take across: inset, panel, the gap between, and the window beside it. */
export const WINDOWS_ACROSS_PIXELS = PLACE.insetPixels +
    TYPE_TOKENS[TYPE_STEP_DEFAULT].meterWidthPixels + HELPER_GAP_PIXELS +
    TYPE_TOKENS[TYPE_STEP_DEFAULT].helperWidthPixels;
/** What the pair stands off the seam by, level with the padding the column beside it carries. */
export const SEAM_GUTTER_PIXELS = 32;
/**
 * The column the band stands in once the page splits: a share of the window between two bounds, so
 * the fight beside it keeps the rest. A column of 320px holds the button's label on one line.
 */
export const COLUMN_PIXELS_MINIMUM = 320;
const COLUMN_PIXELS_MAXIMUM = 420;
const COLUMN_VIEWPORT_PERCENT = 28;
const COLUMN_VARIABLE = "--preview-column";
/** Past this the page stands as one block in the middle, rather than spread to the screen's edges. */
export const PAGE_PIXELS_MAXIMUM = 1680;
/**
 * Where a line of text ends. Split, the column's own width binds first; one column, the live panel
 * is not drawn, so nothing stands beside the text and the bound is only how far an eye reads.
 */
export const COLUMN_WIDTH_MAXIMUM = "620px";
/**
 * Below this the page is one column and shows the panel as a picture: from here up, the narrowest
 * column leaves the pair a stage with the gutter on both sides of it.
 */
export const SPLIT_FROM_PIXELS = COLUMN_PIXELS_MINIMUM + WINDOWS_ACROSS_PIXELS +
    2 * SEAM_GUTTER_PIXELS;
/** Below this height the column tightens, so the button stands on screen at 1366 by 768. */
const SPLIT_SHORT_PIXELS = 860;
/** Past which nobody reads as far as the button (S11). */
const INSTALL_NEEDS_MAXIMUM = 4;
/**
 * Buy Me a Coffee's picture is 545 by 153 (`tools/buy-me-a-coffee.png`, read 2026-12-13); drawn
 * 40 high, so it stays under the band's own button, and as wide as that keeps its proportions.
 */
const SUPPORT_WIDTH_PIXELS = 142;
const SUPPORT_HEIGHT_PIXELS = 40;
const SOURCE_MARK_PIXELS = 32;
/** What a pressed replay runs for, whatever the recording holds; the step falls out of it. */
const PLAY_SECONDS = 12;
const PLAY_STEP_MILLISECONDS_MINIMUM = 90;
const PLAY_STEP_MILLISECONDS_MAXIMUM = 900;
/** The game's own page colour, read off v0.10.1's picture of the panel in the game: its ground. */
export const MARGONEM_PAGE_COLOUR = "#14171c";
/** Counted down from the panel's own layer, so the harness never covers the thing under test. */
const PREVIEW_STRIP_LAYER = Number(PLACE.layer) - 1;
const PREVIEW_TIPS_LAYER = PREVIEW_STRIP_LAYER - 1;
/**
 * The one thing of the harness over the panel, and over the details window, which lifts the host
 * to a layer of its own: a pointer at a part of the panel has to stand where that part is. It takes
 * no pointer through its ring.
 */
const PREVIEW_GUIDE_LAYER = Math.max(Number(PLACE.layer), Number(PLACE.detailsLayer)) + 1;
/** The ids the guide's script finds its pieces by, spelled once for the page and the site. */
export const PREVIEW_GUIDE_RING_ID = "preview-ring";
export const PREVIEW_GUIDE_BUBBLE_ID = "preview-bubble";
/** Wide enough for a step's sentence on three lines at the page's size of type. */
const PREVIEW_GUIDE_WIDTH_PIXELS = 250;
/** A row pressed, the chart's icon pressed, a tab or a turn pressed: what the guide walks. */
const GUIDE_STEPS = 3;
/** Often enough that the ring is on its target before a hand reaches it. */
const GUIDE_TICK_MILLISECONDS = 200;
/**
 * The mark on the need whose failure is silent, drawn rather than spelled: a glyph takes a face.
 */
const SILENT_MARK = '<svg class="preview-mark" viewBox="0 0 18 18" aria-hidden="true">' +
    '<path d="M9 2.4 16.2 15H1.8Z"></path><path d="M9 7v4"></path>' +
    '<path d="M9 13.2v.1"></path></svg>';

/** GitHub's mark from Octicons (`mark-github`), inlined rather than one more thing fetched. */
const GITHUB_MARK = '<svg class="preview-icon" viewBox="0 0 16 16" aria-hidden="true">' +
    '<path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"></path></svg>';
export function composePreviewPage(options: PreviewPageOptions): string {
    assert(options.calls.length > 0, "a page draws a fight that has something in it");
    assert(options.entryIndex <= options.calls.length, "and stops somewhere inside that fight");
    assert(options.scriptDirectory.endsWith("/"), "its scripts are asked for under a directory");
    const settings = composeEscapedJson({
        fightName: options.fightName,
        entryIndex: options.entryIndex,
        entryCount: options.calls.length,
        fights: options.fights,
        words: options.words,
        guide: options.guide,
    });
    const dictionary = options.dictionary === null
        ? ""
        : `<script>${composePreviewDictionary(options.dictionary)}</script>\n`;
    const state = options.doesAddressCarryState
        ? composePreviewStateReading()
        : composePreviewStateBare();
    const script = [
        composePreviewDriver(),
        options.doesAddressCarryState ? composePreviewStateWriting() : "",
        composePreviewPicks(options.doesStartFromEmpty),
        options.guide === null ? "" : composePreviewGuideDriver(options.guide),
        options.appendedScript ?? "",
    ].join("\n");
    return composePanelPage({
        calls: options.calls,
        fedThrough: 0,
        engine: MARGONEM_ENGINE_PRESENCE.before,
        doesLoadTwice: false,
        place: options.words.placeName,
        userscriptName: USERSCRIPT_NAME,
        scriptDirectory: options.scriptDirectory,
        title: `${options.words.title} — ${options.fightName}`,
        language: options.words.language,
        beforeBundle: `<script>${state}</script>\n<script>${composePreviewStore()}</script>\n` +
            dictionary,
        afterDriver: `${composePreviewBody(options)}
<script id="preview-settings" type="application/json">${settings}</script>
<script>
${composeOwnScope(script)}
</script>
`,
    });
}

/**
 * ⚠️ The bundle is a plain script here, where a manager would have wrapped it, so each of its
 * top-level functions is a global of the page, and a page `var` of the same name replaces it. On
 * 2026-09-30 the page's `setStandingBeside` stood in for the panel's: a size of type pressed made
 * the panel drag its own window with a pointer no browser holds, and state a gesture defect.
 */
function composeOwnScope(script: string): string {
    assert(script.length > 0, "a page has a driver to keep to itself");
    return `(function runPreview() {\n${script}\n})();`;
}

/** Somebody else's material, on its way into a tag it must not be able to close. */
function composeEscapedJson(material: unknown): string {
    const written = JSON.stringify(material);
    assertStrictEquals(typeof written, "string", "what a page carries is written out as text");
    return written.split("<").join("\\u003c");
}

/**
 * What the page shows around the panel. The two halves are the published page's alone: a served
 * page carries no band, so the panel keeps the whole window it is judged in.
 */
function composePreviewBody(options: PreviewPageOptions): string {
    const introduction = options.introduction === null
        ? ""
        : `<p class="preview-intro">${options.introduction}</p>`;
    const details = options.details === null ? "" : composePreviewDetails(options.details);
    const tips = composePreviewTooltips(options.words);
    const guide = options.guide === null ? "" : composePreviewGuide();
    const sheet = options.install === null
        ? composePreviewTooltipsStyle()
        : `${composeSplitStyle()}\n${composePreviewTooltipsPlacedStyle()}`;
    const said = options.install === null
        ? `${tips}${introduction}${details}`
        : `<main class="preview-split"><div class="preview-said">${
            composePreviewInstall(options.install, introduction)
        }
${composePreviewLinks(options.install)}
${details}</div><div class="preview-stage"></div></main>
${tips}`;
    return `<style>
${composePreviewStyle()}
${sheet}
${options.guide === null ? "" : composeGuideStyle()}
</style>
${said}
${guide}
${composePreviewStrip(options.words, options.fights.length > 0, options.developmentInstall)}`;
}

/** The ring around the part pointed at, and the bubble saying what it does; both start hidden. */
function composePreviewGuide(): string {
    return `<div class="preview-ring" id="${PREVIEW_GUIDE_RING_ID}"></div>
<div class="preview-bubble" id="${PREVIEW_GUIDE_BUBBLE_ID}" role="status" aria-live="polite">` +
        `<span class="preview-bubble-count" id="preview-bubble-count"></span>` +
        `<p id="preview-bubble-said"></p>` +
        `<button type="button" id="preview-bubble-skip"></button></div>`;
}

/**
 * The ring follows its target's box, so it moves only when the target does: once the fight has
 * played, the rows stand still. The bubble's arrow is a turned square sharing its border.
 */
function composeGuideStyle(): string {
    assert(PREVIEW_GUIDE_LAYER > Number(PLACE.layer), "the guide points over the panel, not under");
    assert(PREVIEW_GUIDE_LAYER > Number(PLACE.detailsLayer), "and over its details window");
    const signal = formatColour(SIGNAL.details);
    const panel = formatColour(SURFACE.panel);
    return `.preview-ring { position: fixed; z-index: ${PREVIEW_GUIDE_LAYER}; display: none;
  pointer-events: none; box-sizing: border-box; border: 2px solid ${signal};
  border-radius: ${SHAPE.radiusPixels}px; }
.preview-bubble { position: fixed; z-index: ${PREVIEW_GUIDE_LAYER}; display: none;
  width: ${PREVIEW_GUIDE_WIDTH_PIXELS}px; box-sizing: border-box; padding: 12px 14px 10px;
  border: 1px solid ${signal}; border-radius: ${SHAPE.radiusPixels}px; background: ${panel};
  font-size: 14px; line-height: 1.45; }
.preview-bubble p { margin: 0 0 6px; color: ${formatColour(TEXT.quiet)}; }
.preview-bubble strong { color: ${formatColour(TEXT.plain)}; font-weight: 600; }
.preview-bubble-count { display: block; margin-bottom: 2px; font-size: 12px; color: ${signal}; }
.preview-bubble button { font: inherit; font-size: 12px; padding: 0; border: 0; background: none;
  color: ${formatColour(TEXT.quiet)}; text-decoration: underline; cursor: pointer; }
.preview-bubble::after { content: ""; position: absolute; width: 12px; height: 12px;
  background: ${panel}; border: 0 solid ${signal}; }
.preview-bubble[data-side="left"]::after { right: -7px; top: var(--preview-arrow, 18px);
  border-width: 1px 1px 0 0; transform: rotate(45deg); }
.preview-bubble[data-side="below"]::after { left: 24px; top: -7px;
  border-width: 1px 0 0 1px; transform: rotate(45deg); }`;
}

function composePreviewDetails(details: Readonly<PreviewDetails>): string {
    assert(details.opening.length > 0, "the window is told how it opens before what it holds");
    assert(details.tabs.length > 0, "and it holds a tab to tell of");
    const items = details.tabs.map((tab) =>
        `    <li><strong>${tab.name}</strong> — ${tab.text}</li>`
    ).join("\n");
    return `<section class="preview-details">
  <p>${details.opening}</p>
  <ul>
${items}
  </ul>
</section>`;
}

/** The sentence over the live fight follows the lede, and the picture stands where that is not. */
function composePreviewInstall(install: PreviewInstall, introduction: string): string {
    assert(install.name.length > 0, "the band says what is on offer");
    assert(install.sentence.length > 0, "and what it does, to somebody who has not seen it");
    assert(install.versionLine.length > 0, "and which build the button hands over");
    // Absolute where every other address is relative: a reader saving or sending this one must
    // land on the same file, and `./` beside a page is whatever that host last deployed.
    assert(install.offer.address.startsWith("https://"), "and it hands over a file, not a path");
    assert(install.picture.address.startsWith("./"), "the picture is a file of the page's own");
    assert(install.picture.description.length > 0, "and says what it shows to who cannot see it");
    const button = `<a class="preview-get" href="${install.offer.address}">` +
        `${install.offer.label}</a>`;
    return `${PREVIEW_INSTALL_OPENING}
  <h1>${install.name}</h1>
  <p class="preview-lede">${install.sentence}</p>
  ${introduction}
  <figure class="preview-picture"><figcaption>${install.picture.caption}</figcaption>` +
        `<img src="${install.picture.address}" alt="${install.picture.description}"` +
        ` loading="lazy"></figure>
${composePreviewInstallNeeds(install)}
  <p class="preview-take">${button}</p>
  <p class="preview-after"><span class="preview-version">${install.versionLine}</span> · ${install.afterLine}</p>
</header>`;
}

/**
 * Where the code stands, as GitHub's mark, and Buy Me a Coffee's own button beside it; under them,
 * the author's other project, as a plain link, so the page fetches nothing more for it.
 */
function composePreviewLinks(install: PreviewInstall): string {
    for (const offer of [install.source, install.support]) {
        assert(offer.label.length > 0, "a button says what it leads to");
        assert(offer.address.startsWith("https://"), "and leads off the page, not to a path on it");
    }
    assert(install.support.pictureAddress.startsWith("./"), "its picture stands beside the page");
    const source = install.source;
    const support = install.support;
    const elsewhere = install.elsewhere;
    assert(elsewhere.name.length > 0, "the other project is named");
    assert(elsewhere.sentence.length > 0, "and said what it is, to somebody who has not seen it");
    assert(elsewhere.address.startsWith("https://"), "and it stands off the page, not on it");
    return `<p class="preview-links">` +
        `<a class="preview-source" href="${source.address}"${PREVIEW_TAB_ATTRIBUTES}>${GITHUB_MARK}<span>${source.label}</span></a>` +
        `<a class="preview-coffee" href="${support.address}"${PREVIEW_TAB_ATTRIBUTES}>` +
        `<img src="${support.pictureAddress}" alt="${support.label}"` +
        ` width="${SUPPORT_WIDTH_PIXELS}" height="${SUPPORT_HEIGHT_PIXELS}"></a></p>\n` +
        `<p class="preview-elsewhere">${elsewhere.opening} ` +
        `<a href="${elsewhere.address}"${PREVIEW_TAB_ATTRIBUTES}><strong>${elsewhere.name}</strong></a> — ` +
        `${elsewhere.sentence}</p>`;
}

/** Numbered, with the step whose failure is silent marked where it stands (`develop ADR 0099`). */
function composePreviewInstallNeeds(install: PreviewInstall): string {
    assert(install.needs.length > 0, "there is at least one thing to have first");
    assert(install.needs.length <= INSTALL_NEEDS_MAXIMUM, "and not more than a reader walks");
    assert(install.needs.some((need) => need.isSilent), "the one that says nothing is among them");
    const items = install.needs.map((need) => {
        if (!need.isSilent) return `    <li>${need.text}</li>`;
        return `    <li class="preview-warn">${SILENT_MARK}${need.text}</li>`;
    }).join("\n");
    return `  <ol class="preview-needs">
${items}
  </ol>`;
}

/**
 * Every colour but the page's own ground is the panel's, out of `src/ui/panel-look.ts`: measured
 * 2026-09-19, a sheet choosing its own spelled 21 colours and none the panel states.
 */
function composePreviewStyle(): string {
    const sheet = `html, body { margin: 0; height: 100%; background: ${MARGONEM_PAGE_COLOUR};
  color: ${formatColour(TEXT.plain)}; font: 13px/1.5 ui-sans-serif, system-ui, sans-serif; }
.preview-intro { margin: 0; padding: 18px 20px; max-width: ${COLUMN_WIDTH_MAXIMUM};
  color: ${formatColour(TEXT.quiet)}; }
.preview-install .preview-intro { margin: 0 0 14px; padding: 0; font-size: 15px; }
.preview-details { margin: 0 auto; padding: 28px 20px 18px; max-width: ${COLUMN_WIDTH_MAXIMUM};
  color: ${formatColour(TEXT.quiet)}; }
.preview-details p { margin: 0 0 8px; }
.preview-details ul { margin: 0; padding: 0 0 0 18px; display: flex; flex-direction: column;
  gap: 4px; }
.preview-details strong { font-weight: 600; color: ${formatColour(TEXT.plain)}; }
.preview-intro a, .preview-install a { color: ${formatColour(SIGNAL.caveat)}; }
.preview-install { margin: 0 auto; padding: 28px 20px 0; max-width: ${COLUMN_WIDTH_MAXIMUM}; }
.preview-install h1 { margin: 0; font-size: 34px; letter-spacing: -0.015em;
  color: ${formatColour(TEXT.plain)}; }
.preview-lede { margin: 8px 0; font-size: 17px; line-height: 1.4; color: ${
        formatColour(TEXT.plain)
    }; }
.preview-picture { display: none; margin: 4px 0 20px; }
.preview-picture figcaption { margin: 0 0 10px; padding: 10px 12px; font-size: 14px;
  border: 1px solid ${formatColour(SURFACE.border)}; border-radius: ${SHAPE.radiusPixels}px;
  background: ${formatColour(SURFACE.panel)}; color: ${formatColour(TEXT.quiet)}; }
.preview-picture strong { color: ${formatColour(TEXT.plain)}; }
.preview-picture img { display: block; width: 100%; height: auto; }
.preview-take { margin: 0; }
/* Specificity, not order: \`.preview-install a\` would take the button's own ink with it. */
.preview-install a.preview-get { display: block; padding: 14px 20px; text-align: center;
  border-radius: ${SHAPE.radiusPixels}px; background: ${formatColour(SIGNAL.ours)};
  border: 1px solid ${formatColour(SIGNAL.ours)}; color: ${formatColour(TEXT.inkDark)};
  font-size: 17px; font-weight: 600; text-decoration: none; white-space: nowrap; }
.preview-version { white-space: nowrap; }
.preview-needs { margin: 0 0 16px; padding: 0; list-style-position: inside; display: flex;
  flex-direction: column; gap: 8px; font-size: 14px; }
.preview-needs li { padding: 10px 12px; border: 1px solid ${formatColour(SURFACE.border)};
  border-radius: ${SHAPE.radiusPixels}px; background: ${formatColour(SURFACE.raised)}; }
.preview-warn { border-color: ${formatColour(SIGNAL.suspect)};
  background: ${formatColour(SURFACE.track)}; }
.preview-warn strong { color: ${formatColour(SIGNAL.suspect)}; }
.preview-mark { width: 18px; height: 18px; margin: 0 6px -4px 0; fill: none;
  stroke: ${formatColour(SIGNAL.suspect)}; stroke-width: 1.4; stroke-linecap: round;
  stroke-linejoin: round; }
.preview-after { margin: 10px 0 20px; text-align: center; font-size: 12px;
  color: ${formatColour(TEXT.quiet)}; }
.preview-links { margin: 0 auto; padding: 0 20px 12px; max-width: ${COLUMN_WIDTH_MAXIMUM};
  display: flex; flex-wrap: wrap; align-items: center; gap: 16px; }
.preview-links a { display: inline-flex; align-items: center; gap: 8px; }
.preview-elsewhere { margin: 0 auto; padding: 0 20px 28px; max-width: ${COLUMN_WIDTH_MAXIMUM};
  font-size: 14px; color: ${formatColour(TEXT.quiet)}; }
.preview-elsewhere a { color: ${formatColour(SIGNAL.caveat)}; }
.preview-source { color: ${formatColour(TEXT.plain)}; font-size: 14px; text-decoration: none; }
.preview-icon { width: ${SOURCE_MARK_PIXELS}px; height: ${SOURCE_MARK_PIXELS}px;
  fill: currentColor; }
.preview-said > :first-child { padding-top: 0; }
${composeStripStyle()}`;
    assertStringIncludes(
        sheet,
        MARGONEM_PAGE_COLOUR,
        "the panel is judged against the game's page",
    );
    assertStringIncludes(sheet, COLUMN_WIDTH_MAXIMUM, "a column ends where the windows begin");
    assertStringIncludes(sheet, ".preview-get", "and the offer is a button, not a word in a line");
    return sheet;
}

/** The bar along the top, under the panel's layer and over the page it drives. */
function composeStripStyle(): string {
    assert(PREVIEW_STRIP_LAYER < Number(PLACE.layer), "the bar stands under the panel, not over");
    const border = formatColour(SURFACE.border);
    return `.preview-strip { position: fixed; left: 0; right: 0; top: 0; z-index: ${PREVIEW_STRIP_LAYER};
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; padding: 8px 16px;
  background: ${formatColour(SURFACE.raised)}; border-bottom: 1px solid ${border}; }
.preview-line { display: flex; gap: 10px; align-items: center; flex-wrap: nowrap; overflow: auto; }
.preview-strip button, .preview-strip select { font: inherit; color: inherit;
  background: ${formatColour(SURFACE.track)}; border: 1px solid ${border};
  border-radius: ${SHAPE.radiusSmallPixels}px; padding: 3px 9px; cursor: pointer; }
.preview-strip select { width: 26em; }
.preview-strip a.preview-development { color: ${formatColour(SIGNAL.ours)}; text-decoration: none;
  border: 1px solid ${formatColour(SIGNAL.ours)}; border-radius: ${SHAPE.radiusSmallPixels}px;
  padding: 3px 9px; }
.preview-title { font-weight: 600; color: ${formatColour(TEXT.quiet)}; letter-spacing: .04em; }
.preview-count { font-variant-numeric: tabular-nums; color: ${formatColour(TEXT.quiet)}; }
.preview-opening:empty { display: none; }
.preview-opening { padding: 2px 9px; border-radius: ${SHAPE.radiusSmallPixels}px;
  background: ${formatColour(SURFACE.track)}; border: 1px solid ${formatColour(SIGNAL.ours)};
  color: ${formatColour(SIGNAL.ours)}; }
.preview-build { margin-left: auto; }
.preview-ok { color: ${formatColour(SIGNAL.ours)}; }
.preview-bad { color: ${formatColour(SIGNAL.theirs)}; }
.preview-log { display: none; flex-basis: 100%; margin: 0; padding: 8px; overflow: auto;
  max-height: 30vh; white-space: pre-wrap; background: ${formatColour(SURFACE.panel)};
  border: 1px solid ${formatColour(SIGNAL.suspect)}; border-radius: ${SHAPE.radiusSmallPixels}px;
  color: ${formatColour(SIGNAL.suspect)}; font: 12px/1.45 ui-monospace, monospace; }
.preview-log[data-shown="yes"] { display: block; }`;
}

/**
 * The client's lookup, answering only the category handed and only from our own words; anything
 * else gets nothing, which the panel reads as the lookup a page without a game does not have.
 */
function composePreviewDictionary(dictionary: PreviewDictionary): string {
    assert(dictionary.category.length > 0, "the lookup answers labels the client files somewhere");
    assert(dictionary.labels.size > 0, "and has words to answer with");
    const labels = composeEscapedJson(Object.fromEntries(dictionary.labels));
    const category = JSON.stringify(dictionary.category);
    return `window[${JSON.stringify(TRANSLATE_FIELD)}] = (function () {
  var labels = ${labels};
  return function (labelId, parameters, category) {
    if (category !== ${category}) return undefined;
    if (!Object.prototype.hasOwnProperty.call(labels, labelId)) return undefined;
    return labels[labelId];
  };
})();`;
}

/**
 * From `SPLIT_FROM_PIXELS` up, a column of what is said on the panel's own surface, and the fight
 * beside it on the game's ground, the bar over the fight it drives; past `PAGE_PIXELS_MAXIMUM` the
 * two stand as one block in the middle. Below it the live panel is not drawn: its windows are sized
 * for a game on a computer, and on a phone they covered the steps. The picture stands instead.
 */
function composeSplitStyle(): string {
    const border = formatColour(SURFACE.border);
    const column = `var(${COLUMN_VARIABLE})`;
    const margin = `max(0px, (100vw - ${PAGE_PIXELS_MAXIMUM}px) / 2)`;
    return `:root { ${COLUMN_VARIABLE}: clamp(${COLUMN_PIXELS_MINIMUM}px, ${COLUMN_VIEWPORT_PERCENT}vw,
  ${COLUMN_PIXELS_MAXIMUM}px); }
.preview-split { display: block; }
.preview-stage { display: none; }
@media (max-width: ${SPLIT_FROM_PIXELS - 1}px) {
  ${HOST_SELECTOR}, .preview-tips, .preview-strip { display: none !important; }
  .preview-split { padding-top: 20px; }
  .preview-picture { display: block; }
  .preview-install .preview-intro { display: none; }
  .preview-install h1 { font-size: clamp(32px, 9vw, 44px); }
}
@media (min-width: ${SPLIT_FROM_PIXELS}px) {
  .preview-split { display: flex; align-items: stretch; min-height: 100vh; box-sizing: border-box;
    max-width: ${PAGE_PIXELS_MAXIMUM}px; margin: 0 auto; border-left: 1px solid ${border};
    border-right: 1px solid ${border}; }
  .preview-said { width: ${column}; flex-shrink: 0; box-sizing: border-box; padding: 40px 32px;
    background: ${formatColour(SURFACE.panel)}; border-right: 1px solid ${border};
    overflow-y: auto; }
  .preview-stage { display: block; flex-grow: 1; background: ${MARGONEM_PAGE_COLOUR}; }
  .preview-install, .preview-details, .preview-links, .preview-elsewhere { padding-left: 0;
    padding-right: 0; }
  .preview-install { padding-top: 0; }
  .preview-strip { left: calc(${margin} + ${column}); right: ${margin};
    border-right: 1px solid ${border}; }
  .preview-strip select { width: auto; flex: 1 1 14em; min-width: 0; }
  .preview-title { display: none; }
}
@media (min-width: ${SPLIT_FROM_PIXELS}px) and (max-height: ${SPLIT_SHORT_PIXELS}px) {
  .preview-said { padding: 28px 28px 20px; }
  .preview-install h1 { font-size: 28px; }
  .preview-lede { margin: 6px 0; font-size: 15px; }
  .preview-install .preview-intro { margin-bottom: 10px; font-size: 14px; }
  .preview-needs { gap: 6px; font-size: 13px; }
  .preview-needs li { padding: 8px 10px; }
  .preview-install a.preview-get { padding: 12px 20px; }
}`;
}

/**
 * One step at a time, and only once the fight has played: a ring that followed a row while the
 * replay moved it read as a page broken (the maintainer, 2026-12-12). A row pressed moves it on, the
 * details window opened moves it on, and a tab or a turn pressed there, the window closed or the
 * skip ends it. The bubble follows its target over the panel, because Pomocnik beside it changes
 * height as the fight runs, and a bubble standing under it blinked.
 */
function composePreviewGuideDriver(guide: PreviewGuide): string {
    assert(guide.steps.length === GUIDE_STEPS, "a step to a row, to the icon and to the tabs");
    assert(guide.skip.length > 0, "and a way out of all three");
    const width = PREVIEW_GUIDE_WIDTH_PIXELS;
    return `var guideStep = 0;
var guideIsDone = false;
var guideShown = -1;
var guideRing = getPreviewElement("${PREVIEW_GUIDE_RING_ID}");
var guideBubble = getPreviewElement("${PREVIEW_GUIDE_BUBBLE_ID}");
getPreviewElement("preview-bubble-skip").textContent = PREVIEW.guide.skip;

var hasGuideMark = function (event, mark) {
  var path = event.composedPath();
  for (var index = 0; index < path.length; index += 1) {
    if (path[index].hasAttribute && path[index].hasAttribute(mark)) return true;
  }
  return false;
};

var handleGuideSkip = function () {
  guideIsDone = true;
  setGuideHidden();
};

var handleGuidePress = function (event) {
  try {
    if (guideStep === 1 && hasGuideMark(event, "${PANEL_MARK.row}")) guideStep = 2;
    if (guideStep === 3 && hasGuideMark(event, "${PANEL_MARK.detailsTab}")) guideIsDone = true;
    if (guideStep === 3 && hasGuideMark(event, "${PANEL_MARK.detailsTurn}")) guideIsDone = true;
  } catch (reason) {
    console.warn("MargoMeter/Preview", reason);
  }
};

var setGuideHidden = function () {
  guideRing.style.display = "none";
  guideBubble.style.display = "none";
  guideShown = -1;
};

var getGuideTarget = function (root) {
  if (guideStep === 1) return root.querySelector("[${PANEL_MARK.row}]");
  if (guideStep === 2) return root.querySelector("[${PANEL_MARK.detailsOpen}]");
  var tab = root.querySelector("[${PANEL_MARK.detailsTab}]");
  return tab === null ? null : tab.parentElement;
};

var isFightPlaying = function () {
  if (probe.remaining() > 0) return true;
  if (playTimer !== null) return true;
  return getPreviewElement("preview-opening").textContent !== "";
};

var setGuideStepped = function () {
  var host = document.querySelector("${HOST_SELECTOR}");
  if (guideIsDone || host === null || host.shadowRoot === null) return null;
  if (window.innerWidth < ${SPLIT_FROM_PIXELS}) return null;
  var root = host.shadowRoot;
  var details = root.querySelector(".${CLASS.details}");
  var isOpen = details !== null && details.getBoundingClientRect().width > 0;
  if (isOpen) guideStep = 3;
  if (!isOpen && guideStep === 3) guideIsDone = true;
  if (guideStep === 0 && !isFightPlaying()) guideStep = 1;
  if (guideIsDone || guideStep === 0) return null;
  return getGuideTarget(root);
};

var setGuideSaid = function () {
  if (guideShown === guideStep) return;
  getPreviewElement("preview-bubble-said").innerHTML = PREVIEW.guide.steps[guideStep - 1];
  getPreviewElement("preview-bubble-count").textContent = guideStep + " / " +
    PREVIEW.guide.steps.length;
  guideShown = guideStep;
};

// Beside its target and centred on it, under the bar; below the tabs, which span the window.
var setGuideBubblePlaced = function (aim) {
  var bar = document.querySelector("${PREVIEW_STRIP_SELECTOR}");
  var barBottom = bar === null ? 0 : bar.getBoundingClientRect().bottom;
  guideBubble.style.display = "block";
  if (guideStep === 3) {
    guideBubble.dataset.side = "below";
    guideBubble.style.left = aim.left + "px";
    guideBubble.style.top = (aim.bottom + 14) + "px";
    return;
  }
  var tall = guideBubble.offsetHeight;
  var top = Math.max(barBottom + 8, aim.top + aim.height / 2 - tall / 2);
  guideBubble.dataset.side = "left";
  guideBubble.style.left = (aim.left - 22 - ${width}) + "px";
  guideBubble.style.top = top + "px";
  var arrow = Math.round(aim.top + aim.height / 2 - top - 7);
  guideBubble.style.setProperty("--preview-arrow", arrow + "px");
};

var setGuideRingPlaced = function (aim) {
  var around = guideStep === 2 ? 4 : 2;
  guideRing.style.display = "block";
  guideRing.style.borderRadius = guideStep === 2 ? "50%" : "";
  guideRing.style.left = (aim.left - around) + "px";
  guideRing.style.top = (aim.top - around) + "px";
  guideRing.style.width = (aim.width + 2 * around) + "px";
  guideRing.style.height = (aim.height + 2 * around) + "px";
};

var handleGuideTick = function () {
  try {
    var target = setGuideStepped();
    if (target === null) {
      setGuideHidden();
      return;
    }
    setGuideSaid();
    var aim = target.getBoundingClientRect();
    setGuideBubblePlaced(aim);
    setGuideRingPlaced(aim);
  } catch (reason) {
    console.warn("MargoMeter/Preview", reason);
  }
};

getPreviewElement("preview-bubble-skip").addEventListener("click", handleGuideSkip);
document.addEventListener("click", handleGuidePress, true);
window.setInterval(handleGuideTick, ${GUIDE_TICK_MILLISECONDS});`;
}

/** The served page keeps the column down its left edge; the panel opens at the right. */
function composePreviewTooltipsStyle(): string {
    return `${composePreviewTipsCardStyle()}
.preview-tips { left: 0; top: 44px; bottom: 0; width: ${PREVIEW_TIPS_WIDTH_PIXELS}px;
  border-width: 0 1px 0 0; }`;
}

/** The published page's column, hidden until its script stands it beside the panel. */
function composePreviewTooltipsPlacedStyle(): string {
    return `${composePreviewTipsCardStyle()}
.preview-tips { visibility: hidden; border-radius: ${SHAPE.radiusPixels}px; }`;
}

/**
 * ⚠️ The top padding is the heading's, not the column's: a sticky box stops at the scroller's
 * padding edge, and 10px there held the scrolled heading 10px down (Chrome, 2026-09-23).
 */
function composePreviewTipsCardStyle(): string {
    assert(PREVIEW_TIPS_LAYER > 0, "the column stands on the page, not behind its ground");
    assert(PREVIEW_TIPS_LAYER < PREVIEW_STRIP_LAYER, "and under the bar, so under the panel too");
    const panel = formatColour(SURFACE.panel);
    const border = formatColour(SURFACE.border);
    return `.preview-tips { position: fixed; z-index: ${PREVIEW_TIPS_LAYER}; padding: 0 12px 10px;
  overflow-y: auto; box-sizing: border-box; scrollbar-width: thin;
  scrollbar-color: ${formatColour(TEXT.quiet)} transparent; border: 1px solid ${border};
  background: ${panel}; }
.preview-tips h2 { position: sticky; top: 0; z-index: 1; margin: 0 -12px 8px;
  padding: 10px 12px 6px; background: ${panel}; border-bottom: 1px solid ${border};
  font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase;
  color: ${formatColour(TEXT.quiet)}; }
.preview-tip { margin: 0 0 8px; padding: 6px 8px; border: 1px solid ${border};
  border-radius: ${SHAPE.radiusSmallPixels}px; background: ${formatColour(SURFACE.raised)};
  display: flex; flex-direction: column; font-size: 11px; line-height: 15px; }
.preview-tip b { color: ${formatColour(TEXT.plain)}; }
.preview-tip span { color: ${formatColour(SIGNAL.ours)}; }`;
}

/**
 * What the add-on wrote into the game's own tooltips, one block per fighter. It is the real path:
 * the stub's fighters carry a `$` of the client's shape, so `src/ports/margonem-engine-tooltip.ts` writes
 * through the registry's own methods, and a renamed method shows here as an empty block.
 */
function composePreviewTooltips(words: PreviewWords): string {
    assert(words.tooltips.length > 0, "the column says what it is showing");
    return `<aside class="preview-tips" id="${PREVIEW_TIPS_ID}">` +
        `<h2>${words.tooltips}</h2><div id="preview-tips-list"></div></aside>\n`;
}

function composePreviewStrip(
    words: PreviewWords,
    doesOfferFights: boolean,
    developmentInstall: PreviewOffer | null,
): string {
    assert(words.title.length > 0, "the bar says what it is");
    assert(words.entry.length > 0, "and what it is counting");
    const install = developmentInstall === null
        ? ""
        : `<a class="preview-development" href="${developmentInstall.address}">` +
            `${developmentInstall.label}</a>`;
    return `<div class="preview-strip">
  <div class="preview-line">
    <span class="preview-title">${words.title}</span>
    ${doesOfferFights ? `<select id="preview-fight"></select>` : ""}
    <span class="preview-build" id="preview-build"></span>
    ${install}
  </div>
  <div class="preview-line">
    <button id="preview-start">${words.start}</button>
    <button id="preview-back" title="${words.backHint}">&#9664;</button>
    <button id="preview-next">&#9654;</button>
    <button id="preview-play">${words.play}</button>
    <button id="preview-end">${words.end}</button>
    <span class="preview-count" id="preview-count"></span>
    <span class="preview-opening" id="preview-opening"></span>
  </div>
  <pre class="preview-log" id="preview-log"></pre>
</div>`;
}

/**
 * Feeding the fight through the page's probe, one call at a time. A step back is a replay from the
 * first call: the add-on resets on the call a fight opens with, so the panel keeps its screen.
 */
function composePreviewDriver(): string {
    const driver = `${composePreviewTipsDriver()}
var PREVIEW = JSON.parse(document.getElementById("preview-settings").textContent);
var probe = window.${PROBE_NAME};
var playTimer = null;
var shownFight = null;

var getPreviewElement = function (id) {
  var element = document.getElementById(id);
  if (element === null) throw new ReferenceError("preview is missing " + id);
  return element;
};

var countLabel = getPreviewElement("preview-count");
var picker = document.getElementById("preview-fight");

var renderCount = function () {
  countLabel.textContent = PREVIEW.words.entry + " " + probe.fed + " / " + PREVIEW.entryCount;
};

var renderPicker = function () {
  if (picker === null) return;
  for (var index = 0; index < PREVIEW.fights.length; index += 1) {
    var option = document.createElement("option");
    option.value = PREVIEW.fights[index].address;
    option.textContent = PREVIEW.fights[index].name;
    option.selected = PREVIEW.fights[index].name === PREVIEW.fightName;
    picker.append(option);
  }
};

// The add-on writes the tooltips on its own frame, so the frames the page holds run first.
var renderFed = function () {
  probe.flushFrames();
  renderCount();
  renderTips();
};

var setNextFed = function () {
  if (probe.remaining() === 0) return false;
  probe.feed(1);
  setReaderSideRead();
  renderFed();
  return true;
};

var setFedTo = function (target) {
  if (target < probe.fed) probe.rewind();
  for (var step = 0; step < PREVIEW.entryCount; step += 1) {
    if (probe.fed >= target) break;
    if (probe.remaining() === 0) break;
    probe.feed(1);
    setReaderSideRead();
  }
  renderFed();
};`;
    assertStringIncludes(driver, "probe.feed(1)", "the calls go in through the page's own probe");
    assertStringIncludes(driver, "probe.rewind()", "and a step back replays from the first");
    return driver;
}

/** The half of the driver that draws what landed in the tooltips, the opposing side first. */
function composePreviewTipsDriver(): string {
    const side = JSON.stringify(WARRIOR_FIELDS.side);
    const name = JSON.stringify(WARRIOR_FIELDS.name);
    const readerSide = JSON.stringify(ENVELOPE_KEYS.readerSide);
    const driver = `var tipsList = document.getElementById("preview-tips-list");
var shownReaderSide = null;

var setReaderSideRead = function () {
  var call = window.${PROBE_NAME}.lastCall;
  // Kept as text: the recordings state it as text and the client compares loosely.
  if (call && call[${readerSide}] != null) shownReaderSide = String(call[${readerSide}]);
};

var appendTip = function (said, id) {
  var rows = String(window.MARGOMETER_TIPS[id] || "").split("<br>").slice(1);
  if (rows.length === 0) return;
  var block = document.createElement("div");
  block.className = "preview-tip";
  var who = document.createElement("b");
  who.textContent = window.Engine.battle.w[id][${name}] || id;
  block.append(who);
  for (var index = 0; index < rows.length; index += 1) {
    var row = document.createElement("span");
    row.textContent = rows[index];
    block.append(row);
  }
  said.append(block);
};

var renderTips = function () {
  if (tipsList === null) return;
  var said = document.createDocumentFragment();
  var roster = window.Engine.battle.w;
  var passes = shownReaderSide === null ? 1 : 2;
  for (var pass = 0; pass < passes; pass += 1) {
    for (var id in roster) {
      var isReaders = String(roster[id][${side}]) === shownReaderSide;
      if (shownReaderSide === null || isReaders === (pass === 1)) appendTip(said, id);
    }
  }
  tipsList.replaceChildren(said);
};`;
    assertStringIncludes(driver, "MARGOMETER_TIPS", "it reads what the add-on's writer landed");
    assertStringIncludes(
        driver,
        side,
        "and sorts fighters by the side the client files them under",
    );
    return driver;
}

/**
 * Choosing a recording, playing, and reaching the start. A pick replays into the page already open
 * where the caller says the calls are, so the panel keeps its screen and settings; the stub merges
 * every roster and never clears, so the fight left behind is cleared first. A caller offering no
 * address navigates instead.
 */
function composePreviewPicks(doesStartFromEmpty: boolean): string {
    const picks = [
        composePreviewPicksShown(doesStartFromEmpty),
        composePreviewPicksHandlers(),
        composePreviewPicksBindings(),
    ].join("\n\n");
    assert(
        picks.includes(doesStartFromEmpty ? "composePreviewStateHashAt(0)" : "setFedTo(1)"),
        "the button that goes back to the start arrives somewhere",
    );
    assertStringIncludes(picks, "renderPicker()", "and every recording is in the picker first");
    return picks;
}

function composePreviewPicksShown(doesStartFromEmpty: boolean): string {
    const start = doesStartFromEmpty
        ? `var setStartOpened = function () {
  var opened = composePreviewStateHashAt(0);
  if (shownFight !== null) {
    window.location.href = shownFight.address + opened;
    return;
  }
  if (opened.length > 0) window.location.hash = opened;
  window.location.reload();
};`
        : `var setStartOpened = function () {
  setFedTo(1);
};`;
    return `var getFightByAddress = function (address) {
  for (var index = 0; index < PREVIEW.fights.length; index += 1) {
    if (PREVIEW.fights[index].address === address) return PREVIEW.fights[index];
  }
  return null;
};

var setPlayStopped = function () {
  if (playTimer === null) return;
  window.clearInterval(playTimer);
  playTimer = null;
  getPreviewElement("preview-play").textContent = PREVIEW.words.play;
};

var setFightShown = function (fight, calls) {
  window.Engine.battle.w = {};
  window.Engine.battle.warriorsList = {};
  window.MARGOMETER_TIPS = {};
  shownReaderSide = null;
  shownFight = fight;
  PREVIEW.fightName = fight.name;
  PREVIEW.entryCount = calls.length;
  probe.load(calls);
  document.title = PREVIEW.words.title + " \\u2014 " + fight.name;
  setFedTo(calls.length);
  setPreviewStateWritten();
};

${start}`;
}

/** The controls wired to what they do, and the entry the page opens on. */
function composePreviewPicksBindings(): string {
    const bindings =
        `getPreviewElement("preview-next").addEventListener("click", function handleNext() {
  setNextFed();
});
getPreviewElement("preview-end").addEventListener("click", function handleEnd() {
  setFedTo(PREVIEW.entryCount);
});
getPreviewElement("preview-back").addEventListener("click", function handleBack() {
  if (probe.fed <= 1) {
    setStartOpened();
    return;
  }
  setFedTo(probe.fed - 1);
});
getPreviewElement("preview-play").addEventListener("click", handlePlay);
getPreviewElement("preview-start").addEventListener("click", setStartOpened);
if (picker !== null) picker.addEventListener("change", handlePick);

renderPicker();
setFedTo(PREVIEW_STATE.entry === null ? PREVIEW.entryIndex : PREVIEW_STATE.entry);`;
    assertStringIncludes(bindings, "PREVIEW_STATE.entry", "the page opens where the address said");
    return bindings;
}

/**
 * Playing runs for a stated time and the step falls out of it: a fixed tick ran 0.22 s on the
 * shortest recording and 24.4 s on the longest (`captures/`, 2026-09-18).
 */
export function composePreviewPicksHandlers(): string {
    const least = PLAY_STEP_MILLISECONDS_MINIMUM;
    const most = PLAY_STEP_MILLISECONDS_MAXIMUM;
    assert(least < most, "a step has room between its bounds");
    return `var getPlayStep = function () {
  var entries = PREVIEW.entryCount;
  if (entries < 1) return ${most};
  var even = Math.round(${PLAY_SECONDS * 1000} / entries);
  return Math.min(${most}, Math.max(${least}, even));
};

var handlePlay = function () {
  if (playTimer !== null) {
    setPlayStopped();
    return;
  }
  getPreviewElement("preview-play").textContent = PREVIEW.words.pause;
  playTimer = window.setInterval(function handleTick() {
    if (setNextFed()) return;
    setPlayStopped();
  }, getPlayStep());
};

var handlePick = function () {
  if (picker === null) return null;
  var chosen = getFightByAddress(picker.value);
  if (chosen === null) return null;
  setPlayStopped();
  if (chosen.callsAddress === null) {
    window.location.href = chosen.address + composePreviewStateHash();
    return null;
  }
  return window.fetch(chosen.callsAddress).then(function handleAnswer(answer) {
    if (answer.ok) return answer.json();
    return Promise.reject(answer.status);
  }).then(function handleCallsRead(calls) {
    setFightShown(chosen, calls);
  }).catch(function handleCallsRefused(reason) {
    console.warn("MargoMeter/Preview", reason);
    window.location.href = chosen.address + composePreviewStateHash();
  });
};`;
}

/**
 * The page keeps nothing: the store is taken away before the bundle runs, since the add-on here is
 * the one people install, shelf and all, and a visitor would otherwise be left holding a demo
 * fight. An engine refusing to give the property up leaves its own store in place. It starts with
 * what the address carried, and one store answers to both names.
 */
export function composePreviewStore(): string {
    const stood = `var PREVIEW_STORE = (function composeForgettingStore() {
  var held = PREVIEW_STATE.store;
  return {
    getItem: function (key) {
      return Object.prototype.hasOwnProperty.call(held, key) ? held[key] : null;
    },
    setItem: function (key, stored) { held[key] = String(stored); },
    removeItem: function (key) { delete held[key]; },
    readAll: function () {
      var copy = {};
      var names = Object.keys(held);
      for (var index = 0; index < names.length; index += 1) copy[names[index]] = held[names[index]];
      return copy;
    }
  };
})();
(function setNothingKept() {
  var names = ["localStorage", "sessionStorage"];
  for (var index = 0; index < names.length; index += 1) {
    try {
      Object.defineProperty(window, names[index], { value: PREVIEW_STORE, configurable: true });
    } catch (refusal) {
      console.warn("MargoMeter/Preview", refusal);
    }
  }
})();`;
    assertStringIncludes(stood, "localStorage", "the store a browser lends is taken away");
    assertStringIncludes(stood, "sessionStorage", "and so is the other one the add-on may use");
    assertStringIncludes(stood, "PREVIEW_STATE.store", "and it starts with what the address held");
    return stood;
}
