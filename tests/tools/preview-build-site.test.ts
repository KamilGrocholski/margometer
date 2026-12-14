/**
 * The published page, composed and read back without writing a file. What matters is everything a
 * page cannot ask a process for: its addresses are relative, it keeps nothing, and nothing in it
 * reconnects to a route that is not there. Each is silent when it is wrong — a page that loads
 * cleanly and shows nothing. Nothing drives it in a browser: `docs/releasing.md` has it opened by
 * hand at each release.
 */

import {
    assert,
    assertEquals,
    assertExists,
    assertInstanceOf,
    assertStrictEquals,
    assertStringIncludes,
} from "@std/assert";
import { STORE_KEY } from "#/src/ports/browser-store.ts";
import { DETAILS_TABS, type DetailsTab } from "#/src/ui/panel-details.ts";
import { DETAILS_WORDS, STATUS_CATEGORY, STATUS_WORD_BY_KEY } from "#/src/ui/panel-words.ts";
import {
    encodeUserscriptBanner,
    parseDeclaredVersion,
    USERSCRIPT_DOWNLOAD_ADDRESS,
    USERSCRIPT_NAME,
} from "#/tools/build-userscript.ts";
import {
    COLUMN_WIDTH_MAXIMUM,
    PAGE_PIXELS_MAXIMUM,
    PREVIEW_INSTALL_OPENING,
    PREVIEW_TIPS_ID,
} from "#/tools/preview-page.ts";
import {
    COMMAND_LINE,
    composePreviewSiteFiles,
    composeSitePage,
    LANDING_RECORDING,
    readSiteVersion,
} from "#/tools/preview-build-site.ts";
import { formatRecordingName } from "#/tools/recorded-material.ts";
import { lookupRecordedFight } from "#/tests/recorded-fights.ts";
import { CommandLineError, parseCommandLine } from "#/tools/command-line.ts";

/** Unmistakable on a page, so a test meaning the stated version cannot pass on a real one. */
const VERSION = "1.2.3";
const BAND_CLOSING = "</header>";
const WIDTH_DECLARATION = "max-width: ";
/** The bar bounds itself: it spans the stage it drives, and the windows stand under it. */
const BOUNDED_BY_ITSELF = ".preview-strip";
/** The block the column and the stage stand in together, which a wide screen centres. */
const BOUNDED_BY_PAGE = ".preview-split";
const LINK_OPENING = "<link ";
/** An address inside the document, which loads nothing from anywhere. */
const LINK_INLINE = `href="data:`;
/** Every spelling by which a page fetches something of its own accord, but a link. */
const LOADED_FROM_ELSEWHERE = [`src="http`, "url(http", "@import"];
const POLISH_LETTERS = "ąćęłńóśźż";
/** Both ways the page's script looks an element up by its id, the platform's and its own. */
const LOOKUP_OPENINGS = [`getElementById("`, `getPreviewElement("`];
/** Looked up through the script's own helper, so a reader of the platform's call alone misses it. */
const LOOKED_UP_BY_HELPER = "preview-next";
/** The picker the served page draws, which a published one leaves out and its script tolerates. */
const PICKER_ID = "preview-fight";
/** The window's own tab names, spelled here apart from the site so the two are held to each other. */
const DETAILS_TAB_WORDS: Record<DetailsTab, string> = {
    ranking: DETAILS_WORDS.tabRanking,
    course: DETAILS_WORDS.tabCourse,
    overview: DETAILS_WORDS.tabOverview,
    skills: DETAILS_WORDS.tabSkills,
    effects: DETAILS_WORDS.tabEffects,
    bonuses: DETAILS_WORDS.tabBonuses,
    turns: DETAILS_WORDS.tabTurns,
    person: DETAILS_WORDS.tabPerson,
};

Deno.test("every column of text on the page ends where a line is still read whole", () => {
    const widths = composeWidthsBySelector(composeLandingPage());
    assert(widths.size > 1, "the sheet states more than one width, or this reads nothing");
    assertStrictEquals(
        widths.get(BOUNDED_BY_PAGE),
        `${PAGE_PIXELS_MAXIMUM}px`,
        "the page stops spreading at its own bound",
    );
    const unbounded: string[] = [];
    for (const [selector, width] of widths) {
        if (selector === BOUNDED_BY_ITSELF) continue;
        if (selector === BOUNDED_BY_PAGE) continue;
        if (width === COLUMN_WIDTH_MAXIMUM) continue;
        unbounded.push(`${selector}: ${width}`);
    }
    assertEquals(unbounded, [], "a column with no bound runs across a phone held sideways");
});

function composeLandingPage(): string {
    return composeSitePage(lookupRecordedFight(LANDING_RECORDING), VERSION);
}

/** Every selector whose rule states a width, with the width it states; a media query is no rule. */
function composeWidthsBySelector(sheet: string): Map<string, string> {
    const widths = new Map<string, string>();
    let selector = "";
    for (const line of sheet.split("\n")) {
        if (line.trimStart().startsWith("@")) continue;
        const opened = line.indexOf(" {");
        if (opened > 0) selector = line.slice(0, opened).trim();
        const stated = line.indexOf(WIDTH_DECLARATION);
        if (stated < 0) continue;
        const rest = line.slice(stated + WIDTH_DECLARATION.length);
        const closed = rest.indexOf(";");
        widths.set(selector, closed < 0 ? rest.trim() : rest.slice(0, closed).trim());
    }
    return widths;
}

Deno.test("the reader of widths finds a capped rule and an uncapped one alike", () => {
    const widths = composeWidthsBySelector(
        `@media (max-width: 9px) {\n.one { margin: 0; max-width: ${COLUMN_WIDTH_MAXIMUM}; }\n` +
            `.other { max-width: 46em; }`,
    );
    assertStrictEquals(widths.size, 2, "the query a rule stands in is no rule of its own");
    assertStrictEquals(
        widths.get(".one"),
        COLUMN_WIDTH_MAXIMUM,
        "the capped rule is read as capped",
    );
    assertStrictEquals(widths.get(".other"), "46em", "and the uncapped one is not read as capped");
});

Deno.test("the page a visitor lands on is the landing fight, finished, with no picker", () => {
    const page = composeLandingPage();
    const fight = lookupRecordedFight(LANDING_RECORDING);
    const name = formatRecordingName(fight.path);
    assertStringIncludes(page, `"fightName":"${name}"`, "the named fight is the one");
    assertStringIncludes(page, `"entryIndex":${fight.updates.length}`, "opened at its end");
    assertStringIncludes(page, `"fights":[]`, "and no other recording is offered");
    assert(!page.includes(`id="preview-fight"`), "so there is no picker to choose one with");
    assert(!page.includes("margometer-dev.user.js"), "nor a build only a server makes");
});

Deno.test("every element the page's script looks up by name is one the page draws", () => {
    const page = composeLandingPage();
    const looked = readIdsLookedUp(page);
    assert(
        looked.includes(PREVIEW_TIPS_ID),
        "the column of tooltips is looked up, or this reads nothing",
    );
    assert(looked.includes(LOOKED_UP_BY_HELPER), "and the script's own helper is read as well");
    assert(
        !page.includes(`id="${PICKER_ID}"`),
        "the picker is the one element left out on purpose",
    );
    const missing = looked.filter((id) => id !== PICKER_ID).filter((id) =>
        !page.includes(`id="${id}"`)
    );
    assertEquals(
        missing,
        [],
        "a script looking for an element the page lacks does nothing, silently",
    );
});

/** Every id a script on the page names by a literal, by either way of looking one up. */
function readIdsLookedUp(text: string): string[] {
    const ids: string[] = [];
    for (const opening of LOOKUP_OPENINGS) {
        let lookupAt = text.indexOf(opening);
        for (let tried = 0; lookupAt !== -1; tried += 1) {
            assert(tried <= text.length, "the walk stays inside the text");
            const opened = lookupAt + opening.length;
            ids.push(text.slice(opened, text.indexOf(`"`, opened)));
            lookupAt = text.indexOf(opening, opened);
        }
    }
    return ids;
}

Deno.test("a published page keeps nothing, in its address or in the browser", () => {
    const page = composeLandingPage();
    assertStringIncludes(page, "var PREVIEW_STATE = { entry: null", "the state is stated bare");
    assert(!page.includes("replaceState"), "nothing writes the address as it goes");
    assert(!page.includes("getPreviewStateFromHash"), "and nothing reads one on the way in");
    assertStringIncludes(page, "setNothingKept", "and the browser's store is taken away");
    assert(
        page.indexOf("setNothingKept") < page.indexOf(`src="./${USERSCRIPT_NAME}"`),
        "before the add-on that would keep a fight in it",
    );
});

Deno.test("nothing on a published page asks a domain root, or a process, for anything", () => {
    const page = composeLandingPage();
    assert(!page.includes(`src="/`), "an absolute address asks for a file of no project");
    assert(!page.includes("EventSource"), "a page nobody rebuilds reconnects to nothing");
    assert(!page.includes("build ok"), "and says nothing about a build nobody ran");
    assertEquals(
        readLoadedMarks(page),
        [],
        "no font, no picture from elsewhere and no counter arrives",
    );
});

/**
 * What a page would go and get. An `<a href>` is a navigation somebody presses, and stays legal.
 */
function readLoadedMarks(text: string): string[] {
    const marks = LOADED_FROM_ELSEWHERE.filter((mark) => text.includes(mark));
    let linkAt = text.indexOf(LINK_OPENING);
    for (let tried = 0; linkAt !== -1; tried += 1) {
        assert(tried <= text.length, "the walk stays inside the text");
        const tag = text.slice(linkAt, text.indexOf(">", linkAt));
        if (!tag.includes(LINK_INLINE)) marks.push(tag);
        linkAt = text.indexOf(LINK_OPENING, linkAt + LINK_OPENING.length);
    }
    return marks;
}

Deno.test("the reader over what a page loads flags a stylesheet, and not a link or an icon", () => {
    const sheet = `<link rel="stylesheet" href="https://x/y.css">`;
    assertEquals(readLoadedMarks(sheet), [`<link rel="stylesheet" href="https://x/y.css"`]);
    assertEquals(
        readLoadedMarks(`<link rel="icon" href="data:,">`),
        [],
        "an inline icon loads nothing",
    );
    assertEquals(
        readLoadedMarks(`<a href="https://x/y.user.js">take</a>`),
        [],
        "a button is pressed",
    );
});

Deno.test("a published page speaks to a player, in the language a player reads", () => {
    const page = composeLandingPage();
    assertStringIncludes(page, `lang="pl"`, "the document says which language it is in");
    assertStringIncludes(page, "od początku", "and the bar is written in it");
    const lede = readTextInClassName(page, "preview-lede");
    assertExists(lede, "the band opens with a sentence for a reader who arrived");
    assert(isWrittenInPolish(lede), "and that sentence is in Polish, whatever it says");
});

/** What one element of a class says, between its opening tag and the first close after it. */
function readTextInClassName(text: string, name: string): string | null {
    const opened = text.indexOf(`class="${name}"`);
    if (opened < 0) return null;
    const began = text.indexOf(">", opened);
    if (began < 0) return null;
    const closed = text.indexOf("<", began);
    if (closed < 0) return null;
    return text.slice(began + 1, closed);
}

function isWrittenInPolish(text: string): boolean {
    for (const letter of POLISH_LETTERS) {
        if (text.includes(letter)) return true;
    }
    return false;
}

Deno.test("the page tells of every tab of the details window, in the window's order", () => {
    const page = composeLandingPage();
    const opened = page.indexOf('<section class="preview-details">');
    assert(opened > 0, "the published page tells of the details window");
    const told = page.slice(opened, page.indexOf("</section>", opened));
    assert(isWrittenInPolish(told), "in the language a player reads");
    let after = 0;
    for (const tab of DETAILS_TABS) {
        const name = `<strong>${DETAILS_TAB_WORDS[tab]}</strong>`;
        const toldAt = told.indexOf(name, after);
        assert(toldAt > after, `${tab} is told, under the window's own name, after the one before`);
        after = toldAt;
    }
});

Deno.test("the reader of a language flags a Polish sentence and not an English one", () => {
    assertStrictEquals(
        isWrittenInPolish("ile każdy zadał"),
        true,
        "a Polish sentence is read as one",
    );
    assertStrictEquals(isWrittenInPolish("a damage meter"), false, "and one in ours is not");
    assertStrictEquals(
        readTextInClassName(`<p class="preview-lede">co się stało</p>`, "preview-lede"),
        "co się stało",
        "and the sentence is taken from the element that carries it",
    );
    assertStrictEquals(readTextInClassName("<p>no class</p>", "preview-lede"), null, "or nothing");
});

Deno.test("the button hands over the file an installed copy polls for its next version", () => {
    // Spelled out rather than taken from the constant: both sides would move together, and a typo
    // in the one address every installed copy polls strands all of them, silently.
    const asset = "https://github.com/KamilGrocholski/margometer" +
        "/releases/latest/download/margometer.user.js";
    assertStrictEquals(
        USERSCRIPT_DOWNLOAD_ADDRESS,
        asset,
        "the release's own asset, at its address",
    );
    assertStringIncludes(composeLandingPage(), `href="${asset}"`, "which the button offers");
    assertStringIncludes(encodeUserscriptBanner(VERSION), asset, "and the file it hands polls");
});

Deno.test("the page offers its code and a coffee, each behind its own picture, and MargoStat under them", () => {
    const page = composeLandingPage();
    assertStringIncludes(
        page,
        `<a class="preview-source" href="https://github.com/KamilGrocholski/margometer"` +
            ` target="_blank" rel="noopener">`,
        "the code, behind GitHub's mark",
    );
    assertStringIncludes(
        page,
        `<a class="preview-coffee" href="https://www.buymeacoffee.com/KamilGrocholski"` +
            ` target="_blank" rel="noopener">`,
        "and a coffee, beside it",
    );
    assertStringIncludes(
        page,
        `<a href="https://kamilgrocholski.github.io/margostat/" target="_blank" rel="noopener">` +
            `<strong>MargoStat</strong></a>`,
        "and the author's other project, under them",
    );
});

Deno.test("every link leaving the page opens beside it, but the one handing over the add-on", () => {
    const anchors = composeLandingPage().split("<a ").slice(1);
    const leaving = anchors.filter((anchor) => anchor.includes(`href="https://`));
    const handing = leaving.filter((anchor) => anchor.startsWith(`class="preview-get"`));
    assertStrictEquals(handing.length, 1, "one button hands over the add-on");
    assert(
        !handing[0]!.includes(`target="_blank"`),
        "and the userscript manager takes it in place",
    );
    const opening = leaving.filter((anchor) => !anchor.startsWith(`class="preview-get"`));
    assertStrictEquals(opening.length, 5, "the two managers, the code, a coffee and MargoStat");
    for (const anchor of opening) {
        assertStringIncludes(anchor, ` target="_blank" rel="noopener">`, "a tab of its own");
    }
});

Deno.test("the band states the version behind its button", () => {
    const band = readInstallBand(composeLandingPage());
    assertExists(band, "the page opens with the band");
    assertStringIncludes(band, `wersja ${VERSION}`, "a reader sees which build they take");
    assert(!band.includes("0.0.0"), "and never the constant a build writes over");
});

/** The band as it stands on the page, or null where the page carries none. */
function readInstallBand(text: string): string | null {
    const opened = text.indexOf(PREVIEW_INSTALL_OPENING);
    if (opened < 0) return null;
    const closed = text.indexOf(BAND_CLOSING, opened);
    if (closed < 0) return null;
    return text.slice(opened, closed + BAND_CLOSING.length);
}

Deno.test("the need whose failure is silent is on the page, and it is marked", () => {
    const band = readInstallBand(composeLandingPage());
    assertExists(band, "the page opens with the band");
    assertStringIncludes(band, "chrome://extensions", "the switch is named where it is thrown");
    assertStringIncludes(band, "nic o tym nie powie", "and what happens to who misses it");
    const marked = band.indexOf(`<li class="preview-warn">`);
    assert(marked > 0, "it is marked where it stands, among the needs");
    assert(marked < band.indexOf("chrome://extensions"), "and that is the need so marked");
});

Deno.test("the published band states both needs before it offers the file", () => {
    const band = readInstallBand(composeLandingPage());
    assertExists(band, "the page opens with the band");
    const managerAt = band.indexOf("tampermonkey.net");
    const switchAt = band.indexOf("chrome://extensions");
    const offerAt = band.indexOf(`<a class="preview-get"`);
    assert(managerAt > 0, "the manager is one of them");
    assert(switchAt > 0, "the switch nobody is told about is the other");
    assert(managerAt < offerAt, "the manager is read before the button");
    assert(switchAt < offerAt, "and so is the switch");
});

Deno.test("a published page puts both windows in the corner, and again on every resize", () => {
    const page = composeLandingPage();
    assertStringIncludes(page, "setPanelInCorner", "the panel is taken to the corner");
    assertStringIncludes(page, "setStandingBeside", "and the window beside it follows");
    assertStringIncludes(
        page,
        "setStandingBeside();\n    setTipsPlaced();",
        "and the column of tooltips is placed straight after the windows it stands by",
    );
    assertStringIncludes(page, `addEventListener("resize", setWindowsPlaced)`, "and on a resize");
    assertStringIncludes(
        page,
        "flushFrames();",
        "once the panel the add-on draws on a frame stands",
    );
    assertStringIncludes(page, "buttons: 1", "by a drag stating a held button");
    assert(!page.includes(STORE_KEY.meterPosition), "and never through the store behind its back");
});

Deno.test("the page plays the fight once on arriving, and only the bar stops it", () => {
    const page = composeLandingPage();
    assertStringIncludes(page, "setOpeningHeld();", "the finished fight is held, then replayed");
    assertStringIncludes(page, "setFedTo(1);", "from the first call, so nothing blinks");
    assertStringIncludes(page, "if (PREVIEW_STATE.entry === null)", "unless it arrived elsewhere");
    assertStringIncludes(page, `bar.addEventListener("pointerdown", handleVisitorMoved`, "the bar");
});

Deno.test("a release run states the declared number, and any other run marks it", () => {
    const declared = parseDeclaredVersion(Deno.readTextFileSync("deno.json"));
    assertStrictEquals(readSiteVersion(true), declared);
    assertStrictEquals(readSiteVersion(false), `${declared}-dev`);
});

Deno.test("a flag misspelt is refused rather than read as a run that is no release", () => {
    const misspelt = parseCommandLine(COMMAND_LINE, ["--relase"]);
    assertInstanceOf(misspelt, CommandLineError, "a misspelt flag is no run at all");
    assertStringIncludes(misspelt.message, "--relase is not a flag this reads");
    const bare = parseCommandLine(COMMAND_LINE, ["release"]);
    assertInstanceOf(bare, CommandLineError, "nor is the word without its dashes");
    assertStringIncludes(bare.message, "release: this takes nothing but flags");
});

Deno.test("a page that finds no panel says so once, when the wait runs out", () => {
    const page = composeLandingPage();
    const waited = page.indexOf("if (windowsTries < ");
    assert(waited > 0, "the page waits a bounded number of tries for the panel");
    const given = page.indexOf(`console.warn("MargoMeter/Preview", "no panel stood`, waited);
    assert(given > waited, "and the try past the bound is a console line, not silence");
});

Deno.test("the site is one page, the two scripts it names and the two pictures it shows", async () => {
    const files = await composePreviewSiteFiles(VERSION);
    assertEquals(files.map((file) => file.name), [
        "index.html",
        USERSCRIPT_NAME,
        "main.min1785244275300.js",
        "panel-ranking.png",
        "buy-me-a-coffee.png",
    ]);
    const bundle = files[1]!.contents;
    assert(typeof bundle === "string", "the bundle is text");
    assertStringIncludes(bundle, `// @version      ${VERSION}`, "the bundle at that version");
    const page = files[0]!.contents;
    assert(typeof page === "string", "and so is the page");
    assertStringIncludes(page, `src="./panel-ranking.png"`, "which shows the picture beside it");
    assertStrictEquals(
        page.split(`src="./buy-me-a-coffee.png"`).length,
        2,
        "and Buy Me a Coffee's button, once, beside it as well",
    );
    const button = files[4]!.contents;
    assert(button instanceof Uint8Array, "the button is a picture");
    assertEquals([...button.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], "a PNG, by its signature");
});

Deno.test("a published page names a status in our words, and guides a visitor in three steps", () => {
    const page = composeLandingPage();
    for (const [key, word] of STATUS_WORD_BY_KEY) {
        assertStringIncludes(page, `"${key}":"${word}"`, `${key} reads as ours where no client is`);
    }
    assertStringIncludes(page, `if (category !== "${STATUS_CATEGORY}")`, "and only as a status");
    assertStringIncludes(page, "Kliknij wiersz.", "the first step");
    assertStringIncludes(page, `"skip":"pomiń"`, "and the way out of all of them");
});
