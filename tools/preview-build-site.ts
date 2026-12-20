/**
 * The panel as one page somebody without this repository can open: the preview GitHub Pages
 * publishes. It is `tools/preview-page.ts` over one recording, a column offering the add-on beside
 * the live fight, in Polish because a player reads it (L2). It keeps nothing in its address or the
 * browser's store, opens on the finished fight, plays it once, then guides a visitor through the
 * panel; a phone gets a picture (`develop ADR 0028`, `0099`, ADR 0077). The output goes under
 * `dist/preview/`, which git does not carry.
 */

import { assert, assertStrictEquals } from "@std/assert";
import { CLASS, PLACE } from "#/src/ui/panel-look.ts";
import { PANEL_WINDOW } from "#/src/ui/panel-choice.ts";
import { DETAILS_TABS, type DetailsTab } from "#/src/ui/panel-details.ts";
import { DETAILS_WORDS, STATUS_CATEGORY, STATUS_WORD_BY_KEY } from "#/src/ui/panel-words.ts";
import { GRIP_ATTRIBUTE, HELPER_GAP_PIXELS } from "#/src/ui/panel-drag.ts";
import {
    HOST_SELECTOR,
    MARGONEM_CLIENT_SCRIPT_NAME,
    PROBE_NAME,
} from "#/tests/e2e/margonem-page.ts";
import { lookupRecordedFight, type RecordedFight } from "#/tests/recorded-fights.ts";
import {
    CONFIGURATION_FILE,
    HOMEPAGE,
    parseDeclaredVersion,
    readDevelopmentVersion,
    readUserscriptFiles,
    USERSCRIPT_NAME,
} from "./build-userscript.ts";
import {
    composePreviewPage,
    PREVIEW_INSTALL_OPENING,
    PREVIEW_SAID_SELECTOR,
    PREVIEW_SPLIT_SELECTOR,
    PREVIEW_STRIP_SELECTOR,
    PREVIEW_TAB_ATTRIBUTES,
    PREVIEW_TIPS_ID,
    PREVIEW_TIPS_WIDTH_PIXELS,
    type PreviewDetails,
    type PreviewDetailsTab,
    type PreviewGuide,
    type PreviewInstall,
    type PreviewWords,
    SEAM_GUTTER_PIXELS,
    SPLIT_FROM_PIXELS,
    WINDOWS_ACROSS_PIXELS,
} from "./preview-page.ts";
import { formatRecordingName } from "./recorded-material.ts";
import { type CommandLine, FLAG_VALUE, hasCommandFlag, readCommandLine } from "./command-line.ts";

/** What a browser is handed, before anything writes it down: a page or a script, or a picture. */
export interface PreviewSiteFile {
    name: string;
    contents: string | Uint8Array;
}

/** The fight the published page opens on, so the page a visitor knows stays the page. */
export const LANDING_RECORDING = "captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json";
const OUTPUT_DIRECTORY = "dist/preview";
const LANDING_PAGE = "index.html";
/**
 * The panel where a screen is too narrow for the live one: the picture the READMEs open with, so a
 * new picture of the panel reaches the page at the release that takes it (`docs/releasing.md`).
 */
const PANEL_PICTURE = "panel-ranking.png";
const PANEL_PICTURE_DIRECTORY = "screenshots";
/**
 * The script's page on Greasy Fork, whose own button counts an install; a copy installed there polls
 * Greasy Fork, and one from the release polls the release (ADR 0081).
 */
export const INSTALL_ADDRESS = "https://greasyfork.org/pl/scripts/610629-margometer";
const SUPPORT_ADDRESS = "https://buycoffee.to/kamil-grocholski";
/** buycoffee.to's own button, kept here and published beside the page, which fetches nothing. */
const SUPPORT_PICTURE = "buycoffee-to.png";
const SUPPORT_PICTURE_DIRECTORY = "tools";
const ELSEWHERE_ADDRESS = "https://kamilgrocholski.github.io/margostat/";
export const SITE_FLAG = { release: "release" } as const;
/** Three rows of one fighter under the heading; less than that reads as a column cut off. */
const TIPS_TALL_PIXELS_MINIMUM = 140;
/**
 * The add-on draws on an animation frame, so the panel may not stand yet when the page places it:
 * the page flushes the frames it holds, and past that waits a bounded number of tries (S2).
 */
const WINDOWS_WAIT_TRIES = 40;
const WINDOWS_WAIT_EVERY_MILLISECONDS = 25;
/** How long the finished fight stands before the opening replay: long enough to read a ranking. */
const OPENING_HOLD_MILLISECONDS = 2600;
/** Slower than a pressed replay: a visitor who pressed nothing is watching, not waiting. */
const OPENING_STEP_MILLISECONDS = 300;

/** Exported so the pictures name the place the published page names. */
export const PREVIEW_SITE_WORDS: PreviewWords = {
    language: "pl",
    title: "MargoMeter — podgląd",
    placeName: "Podgląd",
    start: "od początku",
    backHint: "Odtwarza walkę do poprzedniego wpisu",
    end: "do końca",
    play: "odtwórz",
    pause: "pauza",
    entry: "wpis",
    playing: "walka gra sama, za chwilę twoja kolej",
    tooltips: "Dymki postaci",
};

/** That this is the add-on itself over a recording, and that it answers a hand. */
const PREVIEW_SITE_INTRODUCTION = "Obok prawdziwy dodatek nad nagraną walką. Klikaj.";

/** A row, the chart's icon, the tabs: each sentence names what to press and what it shows. */
const PREVIEW_SITE_GUIDE: PreviewGuide = {
    steps: [
        "<strong>Kliknij wiersz.</strong> Zobaczysz, od kogo dostał i czym.",
        "<strong>Ikona wykresu</strong> otwiera okno szczegółów tej walki.",
        "<strong>Osiem zakładek, ta sama walka.</strong> Kliknij linię tur, żeby przypiąć turę.",
    ],
    skip: "pomiń",
};

/**
 * The details window, which the recording beside it opens from the chart on the panel's bar. Each
 * tab under the name the window gives it, so the page and the window never call one tab two things.
 */
const PREVIEW_SITE_DETAILS_TABS: Record<DetailsTab, PreviewDetailsTab> = {
    ranking: {
        name: DETAILS_WORDS.tabRanking,
        text: "kto ile zadał, otrzymał i wyleczył po wybranej turze.",
    },
    course: {
        name: DETAILS_WORDS.tabCourse,
        text: "obrażenia i leczenie obu stron, tura po turze.",
    },
    overview: {
        name: DETAILS_WORDS.tabOverview,
        text: "walka w liczbach i życie każdej postaci przez całą walkę.",
    },
    skills: {
        name: DETAILS_WORDS.tabSkills,
        text: "każde użycie każdej umiejętności, z odnowieniem.",
    },
    effects: { name: DETAILS_WORDS.tabEffects, text: "co na kim stało i przez ile jego tur." },
    bonuses: {
        name: DETAILS_WORDS.tabBonuses,
        text: "bonusy legendarne, ogłuszenia, zamrożenia, rany i utracone tury: kto komu.",
    },
    turns: { name: DETAILS_WORDS.tabTurns, text: "dziennik walki, tura po turze." },
    person: {
        name: DETAILS_WORDS.tabPerson,
        text: "jedna postać przez jej tury: życie, umiejętności i statusy.",
    },
};
const PREVIEW_SITE_DETAILS: PreviewDetails = {
    opening:
        "Ikona wykresu na pasku panelu otwiera okno szczegółów tej walki. Kliknięcie na linii" +
        " tur u góry przypina turę, a każda zakładka pokazuje walkę po niej:",
    tabs: DETAILS_TABS.map((tab) => PREVIEW_SITE_DETAILS_TABS[tab]),
};

export const COMMAND_LINE = {
    task: "preview:build-site",
    summary:
        "The preview as one page somebody without this repository can open, written under dist/preview/ for GitHub Pages.",
    commands: [],
    flags: [
        {
            name: SITE_FLAG.release,
            value: FLAG_VALUE.none,
            valueName: null,
            choices: null,
            summary: "state the version deno.json declares, as a release does; -dev otherwise",
        },
    ],
    operands: null,
    examples: ["deno task preview:build-site", "deno task preview:build-site --release"],
} as const satisfies CommandLine;

/** Every file of the site: the page, the bundle it runs, and the decoy it takes a build id off. */
export async function composePreviewSiteFiles(version: string): Promise<PreviewSiteFile[]> {
    assert(version.length > 0, "a published page states the build it draws");
    const bundle = await readUserscriptFiles(version);
    const files = [
        {
            name: LANDING_PAGE,
            contents: composeSitePage(lookupRecordedFight(LANDING_RECORDING), version),
        },
        { name: USERSCRIPT_NAME, contents: bundle.script },
        // A real file where a server answers a miss: a host answering one with its own HTML turns
        // the tag into a syntax error in every visitor's console.
        {
            name: MARGONEM_CLIENT_SCRIPT_NAME,
            contents: "// Nothing reads this file; its name carries a build id.\n",
        },
        {
            name: PANEL_PICTURE,
            contents: await Deno.readFile(`${PANEL_PICTURE_DIRECTORY}/${PANEL_PICTURE}`),
        },
        {
            name: SUPPORT_PICTURE,
            contents: await Deno.readFile(`${SUPPORT_PICTURE_DIRECTORY}/${SUPPORT_PICTURE}`),
        },
    ];
    const names = new Set<string>();
    for (const file of files) names.add(file.name);
    assertStrictEquals(names.size, files.length, "each file is published under a name of its own");
    return files;
}

/** The landing recording, finished, under the band; no picker, and nothing kept. */
export function composeSitePage(fight: RecordedFight, version: string): string {
    assert(fight.updates.length > 0, "a page is written for a fight there is something to play");
    const page = composePreviewPage({
        fightName: formatRecordingName(fight.path),
        entryIndex: fight.updates.length,
        calls: fight.updates,
        fights: [],
        scriptDirectory: "./",
        words: PREVIEW_SITE_WORDS,
        introduction: PREVIEW_SITE_INTRODUCTION,
        details: PREVIEW_SITE_DETAILS,
        doesAddressCarryState: false,
        doesStartFromEmpty: false,
        install: composeSiteInstall(version),
        // `deep_wound` has no word of ours, and stays the key it is: the page invents none.
        dictionary: { category: STATUS_CATEGORY, labels: STATUS_WORD_BY_KEY },
        guide: PREVIEW_SITE_GUIDE,
        developmentInstall: null,
        appendedScript: [
            composeSiteWindows(),
            composeOpeningWatched(),
            composeOpeningReplay(),
        ].join("\n\n"),
    });
    assert(page.includes(PREVIEW_INSTALL_OPENING), "the page offers the file it is a preview of");
    return page;
}

/**
 * `chrome://extensions` stays plain text: a browser refuses that navigation from a page, so a link
 * there does nothing and reads as broken. Every figure the sentence promises is one the panel
 * draws, which is the whole test of it.
 */
function composeSiteInstall(version: string): PreviewInstall {
    assert(version.length > 0, "the band states the build behind its button");
    return {
        name: "MargoMeter",
        sentence: "Licznik obrażeń do Margonem: kto ile zadał, kto ile oberwał i czym.",
        picture: {
            address: `./${PANEL_PICTURE}`,
            description: "Ranking walczących po otrzymanych obrażeniach, a obok okno Pomocnika",
            caption: "<strong>To zdjęcie.</strong> Żywą walkę, w którą da się klikać, obejrzysz" +
                " na komputerze.",
        },
        needs: [
            {
                text: `<a href="https://www.tampermonkey.net/"${PREVIEW_TAB_ATTRIBUTES}>` +
                    `Tampermonkey</a> albo <a href="https://violentmonkey.github.io/"` +
                    `${PREVIEW_TAB_ATTRIBUTES}>Violentmonkey</a>, dodatek do` +
                    " przeglądarki.",
                isSilent: false,
            },
            {
                text: "<strong>Tylko Chrome i Edge:</strong> włącz skrypty użytkownika" +
                    " w chrome://extensions. Bez tego nic się nie uruchomi i nic o tym nie powie.",
                isSilent: true,
            },
            { text: "Zainstaluj i wejdź do walki. Panel pojawi się sam.", isSilent: false },
        ],
        offer: { label: "Zainstaluj MargoMeter", address: INSTALL_ADDRESS },
        versionLine: formatSiteVersionLine(version),
        // Both claims are held elsewhere: the build refuses a bundle that calls out
        // (`requireBundleInBrowser`), and the add-on runs where the game does.
        afterLine: "nic nie wysyła · działa na komputerze",
        source: { label: "Kod źródłowy", address: HOMEPAGE },
        support: {
            label: "Postaw kawę na buycoffee.to",
            address: SUPPORT_ADDRESS,
            pictureAddress: `./${SUPPORT_PICTURE}`,
        },
        elsewhere: {
            opening: "Też ode mnie:",
            name: "MargoStat",
            sentence: "statystyki światów Margonem.",
            address: ELSEWHERE_ADDRESS,
        },
    };
}

/**
 * Both windows taken to the corner, because the band needs the left of the page and a panel opens
 * centred. By their own bars, never through the store: a card reads the position the panel keeps,
 * which a place written behind its back does not move (`develop ADR 0099`). Again on every resize,
 * since a narrower window leaves the panel at what was a corner in the old one. A page that finds
 * no panel is still a page, so a failure, the wait for one run out included, is one console line.
 */
function composeSiteWindows(): string {
    return `${composeWindowDragging()}

${composeWindowsCornered()}

${composeStripAtTop()}

${composeTipsPlaced()}

// Below the split the sheet hides the windows, and a drag measured off a hidden box moves nothing.
var setWindowsPlaced = function () {
  if (window.innerWidth < ${SPLIT_FROM_PIXELS}) return;
  var taken = Element.prototype.setPointerCapture;
  var given = Element.prototype.releasePointerCapture;
  delete Element.prototype.setPointerCapture;
  delete Element.prototype.releasePointerCapture;
  try {
    setPanelInCorner();
    setStandingBeside();
    setTipsPlaced();
  } catch (reason) {
    console.warn("MargoMeter/Preview", reason);
  } finally {
    Element.prototype.setPointerCapture = taken;
    Element.prototype.releasePointerCapture = given;
  }
};

var windowsTries = 0;
var setWindowsPlacedOnceDrawn = function () {
  windowsTries += 1;
  if (document.querySelector(${JSON.stringify(HOST_SELECTOR)}) === null) {
    if (windowsTries < ${WINDOWS_WAIT_TRIES}) {
      window.setTimeout(setWindowsPlacedOnceDrawn, ${WINDOWS_WAIT_EVERY_MILLISECONDS});
    } else {
      console.warn("MargoMeter/Preview", "no panel stood after ${WINDOWS_WAIT_TRIES} tries");
    }
    return;
  }
  setWindowsPlaced();
  setTipsWatched();
};

window.${PROBE_NAME}.flushFrames();
setWindowsPlacedOnceDrawn();
window.addEventListener("resize", setWindowsPlaced);`;
}

/**
 * ⚠️ A pointer dispatched here is not one the browser has, so the caller takes `setPointerCapture`
 * away around the drag: on Chrome 152, 2026-09-05, both throw `NotFoundError` and the panel states
 * two gesture defects. `buttons: 1`, because a move stating none is a hand that has let go.
 */
function composeWindowDragging(): string {
    const standing = `.${CLASS.helper}`;
    return `var getPanelHost = function () {
  var host = document.querySelector(${JSON.stringify(HOST_SELECTOR)});
  if (host === null) throw new ReferenceError("there is no panel on this page");
  return host;
};

var getStandingWindow = function () {
  var beside = getPanelHost().shadowRoot.querySelector(${JSON.stringify(standing)});
  if (beside === null) throw new ReferenceError("there is no window beside the panel");
  return beside;
};

var setWindowDragged = function (mark, acrossBy, downBy) {
  var bar = getPanelHost().shadowRoot.querySelector('[${GRIP_ATTRIBUTE}="' + mark + '"]');
  if (bar === null) throw new ReferenceError(mark + " has no bar to take hold of");
  var box = bar.getBoundingClientRect();
  var setPointer = function (type, left, top) {
    bar.dispatchEvent(new PointerEvent(type, {
      bubbles: true, composed: true, button: 0, buttons: 1, clientX: left, clientY: top
    }));
  };
  setPointer("pointerdown", box.left, box.top);
  setPointer("pointermove", box.left + acrossBy, box.top + downBy);
  setPointer("pointerup", box.left + acrossBy, box.top + downBy);
};`;
}

/**
 * The pair, and the column of tooltips where the stage holds it too, centred in the stage beside the
 * column of text, the window beside the panel on the side the panel leaves, tops level. Against the
 * stage's right edge the group stood far from the steps on a wide screen, and the steps are what a
 * reader goes between the fight and back to.
 */
function composeWindowsCornered(): string {
    assert(PLACE.insetPixels > 0, "a corner stands off the edge by what the sheet leaves");
    const pair = WINDOWS_ACROSS_PIXELS;
    const group = pair + SEAM_GUTTER_PIXELS + PREVIEW_TIPS_WIDTH_PIXELS;
    return `var getStageEdges = function () {
  var said = document.querySelector("${PREVIEW_SAID_SELECTOR}");
  var split = document.querySelector("${PREVIEW_SPLIT_SELECTOR}");
  var left = said === null ? 0 : said.getBoundingClientRect().right;
  var right = split === null ? window.innerWidth : split.getBoundingClientRect().right;
  return { left: left, right: right };
};

var setPanelInCorner = function () {
  var box = getPanelHost().getBoundingClientRect();
  var stage = getStageEdges();
  var wide = stage.right - stage.left;
  var group = wide >= ${group + 2 * SEAM_GUTTER_PIXELS} ? ${group} : ${pair};
  var across = stage.left + Math.max(0, (wide - group) / 2) + ${pair};
  setWindowDragged(${JSON.stringify(PANEL_WINDOW.meter)},
    across - ${PLACE.insetPixels} - box.width - box.left, getStripBelow() - box.top);
};

var setStandingBeside = function () {
  var box = getStandingWindow().getBoundingClientRect();
  var panel = getPanelHost().getBoundingClientRect();
  setWindowDragged(${JSON.stringify(PANEL_WINDOW.helper)},
    panel.left - ${HELPER_GAP_PIXELS} - box.width - box.left, panel.top - box.top);
};`;
}

/**
 * What the bar along the top comes to. ⚠️ Its height is measured and never assumed: the bar wraps
 * inside the stage it spans. Never docked off the panel's bottom edge, which grows when a row opens
 * and covers it.
 */
function composeStripAtTop(): string {
    return `var getStripBelow = function () {
  var strip = document.querySelector("${PREVIEW_STRIP_SELECTOR}");
  if (strip === null) return ${PLACE.insetPixels};
  return Math.round(strip.getBoundingClientRect().height) + ${PLACE.insetPixels};
};`;
}

/**
 * The column of tooltips beside the panel where the half has room, and under both windows where it
 * has not, read off the panel as it stands. ⚠️ The panel grows when a row opens, so a change in
 * either window's size places the column again; one left too short to say anything is hidden.
 */
function composeTipsPlaced(): string {
    assert(TIPS_TALL_PIXELS_MINIMUM > 0, "a column shorter than something is not worth drawing");
    return `var setTipsPlaced = function () {
  var tips = document.getElementById(${JSON.stringify(PREVIEW_TIPS_ID)});
  if (tips === null) return;
  var panel = getPanelHost().getBoundingClientRect();
  var beside = getStandingWindow().getBoundingClientRect();
  var room = getStageEdges().right - panel.right - ${SEAM_GUTTER_PIXELS};
  var isBeside = room >= ${PREVIEW_TIPS_WIDTH_PIXELS};
  var top = isBeside ? panel.top : Math.max(panel.bottom, beside.bottom) + ${
        SEAM_GUTTER_PIXELS / 2
    };
  var left = isBeside ? panel.right + ${SEAM_GUTTER_PIXELS} : beside.left;
  var width = isBeside ? ${PREVIEW_TIPS_WIDTH_PIXELS} : panel.right - beside.left;
  var tall = window.innerHeight - ${PLACE.insetPixels} - top;
  tips.style.left = Math.round(left) + "px";
  tips.style.top = Math.round(top) + "px";
  tips.style.width = Math.round(width) + "px";
  tips.style.height = Math.round(tall) + "px";
  tips.style.visibility = tall < ${TIPS_TALL_PIXELS_MINIMUM} ? "hidden" : "visible";
};

// Guarded so a throw while placing the tips is one warning line, not an error on a published page.
var handleWindowsResized = function () {
  try {
    setTipsPlaced();
  } catch (reason) {
    console.warn("MargoMeter/Preview", reason);
  }
};

var setTipsWatched = function () {
  if (typeof ResizeObserver !== "function") return;
  try {
    var watcher = new ResizeObserver(handleWindowsResized);
    watcher.observe(getPanelHost());
    watcher.observe(getStandingWindow());
  } catch (reason) {
    console.warn("MargoMeter/Preview", reason);
  }
};`;
}

/**
 * What stops the opening replay, and what the bar says while it runs. Only the bar stops it — a
 * press in the panel or a scroll leaves it running (the maintainer, 2026-09-19) — so the bar
 * carries the word. The press on play is a pause and nothing else: `pointerdown` stops the replay
 * before the button's own `click`, which would otherwise start a fresh one in the same breath.
 */
function composeOpeningWatched(): string {
    return `var handleVisitorMoved = function () {
  try {
    setOpeningStopped();
  } catch (reason) {
    console.warn("MargoMeter/Preview", reason);
  }
};

var handlePlayPressed = function (event) {
  if (!openingTookThePress) return;
  openingTookThePress = false;
  var play = document.getElementById("preview-play");
  if (play === null) return;
  if (event.target !== play && !play.contains(event.target)) return;
  event.stopPropagation();
};

var setOpeningWatched = function () {
  var bar = document.querySelector("${PREVIEW_STRIP_SELECTOR}");
  if (bar === null) return;
  var taking = { capture: true, passive: true };
  bar.addEventListener("pointerdown", handleVisitorMoved, taking);
  bar.addEventListener("keydown", handleVisitorMoved, taking);
  bar.addEventListener("change", handleVisitorMoved, taking);
  bar.addEventListener("click", handlePlayPressed, true);
};`;
}

/**
 * The fight played through once on arriving, from the first call, and then left alone on the
 * ranking: a page replaying for as long as a tab is open is motion beside a band that has to be
 * read. ⚠️ Entry 0 needs a fresh document, so the run starts at the first call and never blinks.
 */
function composeOpeningReplay(): string {
    assert(OPENING_HOLD_MILLISECONDS > 0, "the finished fight is held long enough to be read");
    assert(OPENING_STEP_MILLISECONDS > 0, "and each step of the replay rests on screen");
    return `var openingTimer = null;
var openingIsDone = false;
var openingTookThePress = false;

var setOpeningSaid = function (said, playLabel) {
  var mark = document.getElementById("preview-opening");
  if (mark !== null) mark.textContent = said;
  var play = document.getElementById("preview-play");
  if (play !== null) play.textContent = playLabel;
};

var setOpeningStopped = function () {
  if (!openingIsDone) openingTookThePress = true;
  openingIsDone = true;
  if (openingTimer !== null) {
    window.clearTimeout(openingTimer);
    window.clearInterval(openingTimer);
    openingTimer = null;
  }
  setOpeningSaid("", PREVIEW.words.play);
};

var setOpeningRun = function () {
  if (openingIsDone) return;
  setOpeningSaid(PREVIEW.words.playing, PREVIEW.words.pause);
  setFedTo(1);
  openingTimer = window.setInterval(function handleOpeningStep() {
    if (openingIsDone) return;
    if (setNextFed()) return;
    window.clearInterval(openingTimer);
    openingTimer = null;
    setOpeningStopped();
  }, ${OPENING_STEP_MILLISECONDS});
};

var setOpeningHeld = function () {
  if (openingIsDone) return;
  setOpeningSaid(PREVIEW.words.playing, PREVIEW.words.pause);
  openingTimer = window.setTimeout(setOpeningRun, ${OPENING_HOLD_MILLISECONDS});
};

if (PREVIEW_STATE.entry === null) {
  setOpeningWatched();
  setOpeningHeld();
}`;
}

/** The line naming the build behind the band's button, which a release reads back off the page. */
export function formatSiteVersionLine(version: string): string {
    assert(version.length > 0, "the band names a build");
    return `wersja ${version}`;
}

/** The release number where the run stands on the release tree, marked `-dev` otherwise. */
export function readSiteVersion(isRelease: boolean): string {
    if (!isRelease) return readDevelopmentVersion();
    return parseDeclaredVersion(Deno.readTextFileSync(CONFIGURATION_FILE));
}

if (import.meta.main) {
    const asked = readCommandLine(COMMAND_LINE);
    const files = await composePreviewSiteFiles(
        readSiteVersion(hasCommandFlag(asked, SITE_FLAG.release)),
    );
    await Deno.mkdir(OUTPUT_DIRECTORY, { recursive: true });
    for (const file of files) {
        const path = `${OUTPUT_DIRECTORY}/${file.name}`;
        if (typeof file.contents === "string") await Deno.writeTextFile(path, file.contents);
        else await Deno.writeFile(path, file.contents);
    }
    console.log(`${OUTPUT_DIRECTORY}: ${files.map((file) => file.name).join(", ")}`);
}
