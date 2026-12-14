/**
 * The page both previews draw, read back: the order of its scripts, what it says to a browser
 * about a fight, the harness around the panel, and the one thing in it that could break out of a
 * tag. A page loading the add-on before there is a game still draws, eventually, so the order is
 * held rather than assumed.
 */

import { assert, assertEquals, assertStrictEquals, assertStringIncludes } from "@std/assert";
import { ENVELOPE_KEYS, WARRIOR_FIELDS } from "#/src/ports/payload-envelope.ts";
import { PANEL_MARK } from "#/src/ui/panel-intent.ts";
import { HOST_SELECTOR, MARGONEM_CLIENT_SCRIPT_NAME } from "#/tests/e2e/margonem-page.ts";
import { USERSCRIPT_NAME } from "#/tools/build-userscript.ts";
import {
    COLUMN_PIXELS_MINIMUM,
    composePreviewPage,
    composePreviewPicksHandlers,
    composePreviewStore,
    PREVIEW_GUIDE_BUBBLE_ID,
    PREVIEW_GUIDE_RING_ID,
    PREVIEW_INSTALL_OPENING,
    PREVIEW_TIPS_ID,
    type PreviewFightLink,
    type PreviewInstall,
    type PreviewPageOptions,
    type PreviewWords,
    SEAM_GUTTER_PIXELS,
    SPLIT_FROM_PIXELS,
    WINDOWS_ACROSS_PIXELS,
} from "#/tools/preview-page.ts";

const INSTALL: PreviewInstall = {
    name: "MargoMeter",
    sentence: "what it counts",
    offer: { label: "take it", address: "https://example.test/margometer.user.js" },
    versionLine: "version 1.2.3",
    picture: { address: "./panel.png", description: "the panel", caption: "a picture" },
    needs: [
        { text: "a manager first", isSilent: false },
        { text: "the switch nothing tells you about", isSilent: true },
    ],
    afterLine: "then a fight",
    source: { label: "the code", address: "https://example.org/code" },
    support: {
        label: "a coffee",
        address: "https://example.org/coffee",
        pictureAddress: "./coffee.png",
    },
    elsewhere: {
        opening: "also:",
        name: "Another",
        sentence: "what it shows",
        address: "https://example.org/another/",
    },
};
const WORDS: PreviewWords = {
    language: "en",
    title: "MargoMeter preview",
    placeName: "Preview",
    start: "to start",
    backHint: "Replays the fight up to the previous entry",
    end: "to end",
    play: "play",
    pause: "pause",
    entry: "entry",
    playing: "playing",
    tooltips: "tooltips",
};
const FIGHTS: PreviewFightLink[] = [
    { name: "first", address: "/?fight=first", callsAddress: "/calls?fight=first" },
    { name: "second", address: "/?fight=second", callsAddress: "/calls?fight=second" },
];
const CALLS: unknown[] = [["0;1=100.00;+dmg=5;-dmg=5"]];
/** The rule that pins the column down a served page's left edge, and nowhere else. */
const TIPS_PINNED_LEFT = "left: 0; top: 44px";

Deno.test("a game stands up before the add-on looks for one, and is fed after it", () => {
    const page = composePreviewPage(composeOptions(CALLS));
    const game = page.indexOf("window.Engine =");
    const store = page.indexOf("setNothingKept");
    const addon = page.indexOf(`src="/${USERSCRIPT_NAME}"`);
    const driver = page.indexOf("var PREVIEW =");
    assert(game > 0, "a game is stood up");
    assert(store > 0, "and the store is taken away");
    assert(
        addon > game,
        "the add-on loads after the game, so its first look is the one that finds",
    );
    assert(addon > store, "and after the store it would otherwise keep a fight in");
    assert(driver > addon, "and nothing is fed until the add-on has put its wrap on");
});

function composeOptions(calls: readonly unknown[]): PreviewPageOptions {
    assert(calls.length > 0, "a page under test draws a fight with something in it");
    return {
        fightName: "first",
        entryIndex: 0,
        calls,
        fights: FIGHTS,
        scriptDirectory: "/",
        doesAddressCarryState: true,
        doesStartFromEmpty: true,
        words: WORDS,
        introduction: null,
        details: null,
        install: null,
        dictionary: null,
        guide: null,
        developmentInstall: null,
        appendedScript: null,
    };
}

Deno.test("every recording reaches the picker, and the fight itself reaches the page", () => {
    const page = composePreviewPage(composeOptions(CALLS));
    for (const fight of FIGHTS) {
        assertStringIncludes(page, fight.name, `${fight.name} is a fight the page can draw`);
        assertStringIncludes(page, fight.address, "under the address its caller chose");
    }
    assertStringIncludes(page, 'id="preview-fight"', "there is a picker to choose one with");
    assertStringIncludes(page, "renderPicker()", "and it is filled before anything is fed");
});

Deno.test("a recording's calls reach the page without opening a tag", () => {
    const page = composePreviewPage(composeOptions(["</script><b>"]));
    assertStrictEquals(page.split("<b>").length - 1, 0, "no call reaches the page as markup");
    assertStringIncludes(page, "\\u003c/script>", "the opening bracket is written as an escape");
    assertStringIncludes(page, `id="preview-settings"`, "and the harness's own settings are data");
});

Deno.test("the page is opened where the caller said, and the empty panel stays reachable", () => {
    const opened = composePreviewPage({ ...composeOptions(CALLS), entryIndex: 1 });
    assertStringIncludes(opened, `"entryIndex":1`, "the entry the caller clamped is carried");
    assertStringIncludes(opened, `"entryCount":1`, "beside the length it was clamped against");
    assertStringIncludes(opened, `"fedThrough":0`, "and the game page feeds nothing on its own");
    assertStringIncludes(opened, "composePreviewStateHashAt(0)", "the state before the first call");
    assertStringIncludes(opened, "location.reload()", "is reached by a fresh document");
    assertStringIncludes(
        opened,
        "PREVIEW_STATE.entry === null ? PREVIEW.entryIndex",
        "and an entry the address carried is the one that wins",
    );
});

Deno.test("a published page starts over at the first call, without a reload", () => {
    const page = composePreviewPage({
        ...composeOptions(CALLS),
        doesAddressCarryState: false,
        doesStartFromEmpty: false,
    });
    assertStringIncludes(page, "setFedTo(1);", "the start is the first call, replayed");
    assert(!page.includes("location.reload()"), "and the page never blinks for it");
    assert(!page.includes("replaceState"), "nor writes where it is into the address");
});

Deno.test("the store the add-on is lent starts holding what the address carried", () => {
    const page = composePreviewPage(composeOptions(CALLS));
    const state = page.indexOf("PREVIEW_STATE =");
    const store = page.indexOf("PREVIEW_STORE =");
    const bundle = page.indexOf(`src="/${USERSCRIPT_NAME}"`);
    assert(state > 0, "the address is read");
    assert(state < store, "before the store is stood up");
    assert(store < bundle, "and both stand before the add-on that reads the store");
    assertStringIncludes(page, "PREVIEW_STATE.store", "what the address carried is what it holds");
    assertStringIncludes(page, "history.replaceState", "and what is shown is written back to it");
});

Deno.test("the store is taken away, and what the add-on keeps lives only in the page", () => {
    const held: Record<string, string> = { carried: "1" };
    const window: Record<string, unknown> = { localStorage: "the browser's own" };
    const stand = new Function(
        "window",
        "PREVIEW_STATE",
        `${composePreviewStore()}\nreturn PREVIEW_STORE;`,
    );
    const store = stand(window, { store: held }) as {
        getItem(key: string): string | null;
        setItem(key: string, stored: string): void;
    };
    assertStrictEquals(
        window["localStorage"],
        store,
        "the browser's store is replaced by the page's",
    );
    assertStrictEquals(window["sessionStorage"], store, "and so is the other one, by the same");
    assertStrictEquals(store.getItem("carried"), "1", "which starts with what the address carried");
    store.setItem("kept", "2");
    assertStrictEquals(
        held["kept"],
        "2",
        "and keeps what the add-on writes in the page, not the browser",
    );
    assertStrictEquals(store.getItem("absent"), null, "and answers nothing for what nobody wrote");
});

Deno.test("an engine keeping its store leaves it in place, and says so once per store", () => {
    const warned: unknown[][] = [];
    const window = Object.freeze({ localStorage: "the browser's own" });
    new Function("window", "PREVIEW_STATE", "console", composePreviewStore())(
        window,
        { store: {} },
        { warn: (...said: unknown[]) => warned.push(said) },
    );
    assertStrictEquals(window.localStorage, "the browser's own", "the store stays the engine's");
    assertStrictEquals(warned.length, 2, "and each refusal is said, never swallowed");
    assertStrictEquals(warned[0]?.[0], "MargoMeter/Preview", "under the page's own brand");
});

/** A fight picked is fetched; any way that fails, the page goes to it by address instead. */
Deno.test("a fight picked is shown, and one the server or the page refused is opened anew", async () => {
    const picking = async (answer: Response, setFightShown: (calls: unknown) => void) => {
        const warned: unknown[][] = [];
        const window = {
            fetch: () => Promise.resolve(answer),
            location: { href: "/?fight=first" },
        };
        const handlePick = new Function(
            "window",
            "picker",
            "getFightByAddress",
            "setPlayStopped",
            "setFightShown",
            "composePreviewStateHash",
            "console",
            `${composePreviewPicksHandlers()}\nreturn handlePick;`,
        )(
            window,
            { value: "/?fight=second" },
            () => ({ address: "/?fight=second", callsAddress: "/calls?fight=second" }),
            () => {},
            (_chosen: unknown, calls: unknown) => setFightShown(calls),
            () => "#e=3",
            { warn: (...said: unknown[]) => warned.push(said) },
        );
        await handlePick();
        return { href: window.location.href, warned: warned.length };
    };
    let shown: unknown = null;
    assertEquals(
        await picking(new Response("[1]"), (calls) => (shown = calls)),
        { href: "/?fight=first", warned: 0 },
        "calls read are shown in place",
    );
    assertEquals(shown, [1], "and they are the calls the server answered");
    const reopened = { href: "/?fight=second#e=3", warned: 1 };
    shown = null;
    assertEquals(
        await picking(new Response("[2]", { status: 404 }), (calls) => (shown = calls)),
        reopened,
        "a refusal opens the fight by address",
    );
    assertEquals(shown, null, "showing nothing the refusal carried");
    assertEquals(
        await picking(new Response("[1]"), () => {
            throw new TypeError("a page that could not draw it");
        }),
        reopened,
        "and so does a page that could not show what it read",
    );
});

Deno.test("the second half of the driver is the caller's, and so is the sentence over it", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assert(!bare.includes("EventSource"), "a page nobody rebuilds opens no stream");
    assert(!bare.includes('<p class="preview-intro">'), "and says nothing to who started it");
    const dressed = composePreviewPage({
        ...composeOptions(CALLS),
        appendedScript: "window.appendedHere = 1;",
        introduction: "what this is",
    });
    assertStringIncludes(dressed, "window.appendedHere = 1;", "what the caller appended is there");
    assert(
        dressed.indexOf("window.appendedHere") > dressed.indexOf("setFedTo(PREVIEW_STATE.entry"),
        "after the page has been fed to where it opens",
    );
    assertStringIncludes(dressed, "what this is", "and the sentence stands over the page");
});

Deno.test("the details window is told of where the caller asks, a tab to a line, in order", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assert(!bare.includes('class="preview-details"'), "a page asked for nothing tells nothing");
    const told = composePreviewPage({
        ...composeOptions(CALLS),
        details: {
            opening: "how it opens",
            tabs: [{ name: "First", text: "one" }, { name: "Second", text: "two" }],
        },
    });
    assertStringIncludes(told, "<p>how it opens</p>", "the opening stands over the tabs");
    const firstLine = told.indexOf("<li><strong>First</strong> — one</li>");
    const secondLine = told.indexOf("<li><strong>Second</strong> — two</li>");
    assert(firstLine > told.indexOf("how it opens"), "each tab is a line of its own, under it");
    assert(secondLine > firstLine, "in the order they were handed");
});

Deno.test("the page's own script keeps its names off the page the bundle stands on", () => {
    const page = composePreviewPage({
        ...composeOptions(CALLS),
        appendedScript: "var setStandingBeside = function () {};",
    });
    const opened = page.indexOf("(function runPreview() {");
    assert(opened > page.indexOf('<script id="preview-settings"'), "the driver opens a scope");
    assert(opened < page.indexOf("var PREVIEW ="), "before the first name it declares");
    assert(
        page.indexOf("var setStandingBeside") < page.indexOf("})();\n</script>", opened),
        "and closes it after the last one the caller appended",
    );
});

Deno.test("the band over the page is the caller's, and a served page carries none", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assert(!bare.includes(PREVIEW_INSTALL_OPENING), "who started the server has the file");
    const dressed = composePreviewPage({ ...composeOptions(CALLS), install: INSTALL });
    assertStringIncludes(dressed, "<h1>MargoMeter</h1>", "the band says what is on offer");
    assertStringIncludes(dressed, INSTALL.offer.address, "and hands over a file when pressed");
    assertStringIncludes(dressed, INSTALL.versionLine, "stating which build that is");
    assertStringIncludes(dressed, "the switch nothing tells you about</li>", "and the silent need");
    assertStringIncludes(dressed, INSTALL.afterLine, "and what follows once it is pressed");
    assertStringIncludes(dressed, `href="${INSTALL.source.address}"`, "where the code stands");
    assertStringIncludes(
        dressed,
        `href="${INSTALL.support.address}" target="_blank"`,
        "and where a coffee is",
    );
    assertStringIncludes(dressed, '<svg class="preview-icon"', "the first as GitHub's mark");
    assertStringIncludes(
        dressed,
        `<img src="${INSTALL.support.pictureAddress}"`,
        "the second a picture",
    );
    const elsewhere = `<a href="${INSTALL.elsewhere.address}" target="_blank" rel="noopener">` +
        `<strong>Another</strong></a>`;
    assertStringIncludes(dressed, elsewhere, "and the other project, by its name");
    assert(
        dressed.indexOf(elsewhere) > dressed.indexOf(`href="${INSTALL.support.address}"`),
        "under the links, not among them",
    );
    assert(
        dressed.indexOf(PREVIEW_INSTALL_OPENING) < dressed.indexOf(`<div class="preview-strip">`),
        "the band stands before the replay, which is the whole of why it is a band",
    );
});

Deno.test("the bar installs a build only where its caller offers one", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assert(!bare.includes('preview-development"'), "a page offered nothing draws no button");
    const offered = composePreviewPage({
        ...composeOptions(CALLS),
        developmentInstall: { label: "install it", address: "/margometer-dev.user.js" },
    });
    assertStringIncludes(
        offered,
        `<a class="preview-development" href="/margometer-dev.user.js">install it</a>`,
        "an offered one is a button handing over that file",
    );
    assert(
        offered.indexOf('preview-development"') > offered.indexOf(`<div class="preview-strip">`),
        "standing in the bar, beside what it says about the build",
    );
});

Deno.test("both pages carry what landed in the tooltips, and a served one pins it left", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assertStringIncludes(bare, `id="preview-tips-list"`, "a served page draws the column");
    assertStringIncludes(bare, TIPS_PINNED_LEFT, "down its left edge, away from the windows");
    const dressed = composePreviewPage({ ...composeOptions(CALLS), install: INSTALL });
    assertStringIncludes(dressed, `id="preview-tips-list"`, "a published page draws it as well");
    assert(!dressed.includes(TIPS_PINNED_LEFT), "and never over the band down its left");
    assertStringIncludes(dressed, "visibility: hidden", "but hidden until its script places it");
    assert(
        dressed.indexOf(`id="preview-tips"`) > dressed.indexOf(`class="preview-stage"`),
        "after the two halves, so it stands in neither of their flows",
    );
});

Deno.test("the column's heading stays while its cards scroll, on both pages", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    const dressed = composePreviewPage({ ...composeOptions(CALLS), install: INSTALL });
    for (const page of [bare, dressed]) {
        const heading = readTipsHeadingRule(page);
        assertStringIncludes(heading, "position: sticky", "the heading sticks");
        assertStringIncludes(heading, "top: 0", "to the top of the column");
        assertStringIncludes(heading, "background:", "over the cards, not through them");
    }
});

/** The rule the column's heading wears, cut out of a page so a property is read where it stands. */
function readTipsHeadingRule(page: string): string {
    const opened = page.indexOf(".preview-tips h2 {");
    assert(opened > 0, "the page styles the column's heading");
    const closed = page.indexOf("}", opened);
    assert(closed > opened, "and closes the rule it opened");
    return page.slice(opened, closed);
}

Deno.test("the column is drawn after the frames run, opposing side first", () => {
    const page = composePreviewPage(composeOptions(CALLS));
    assertStringIncludes(
        page,
        `call[${JSON.stringify(ENVELOPE_KEYS.readerSide)}]`,
        "the reader's side is read off the call as the game states it",
    );
    assertStringIncludes(
        page,
        `roster[id][${JSON.stringify(WARRIOR_FIELDS.side)}]`,
        "and each fighter's under the name the client files it by",
    );
    assertStringIncludes(page, "isReaders === (pass === 1)", "the reader's own come second");
    const flushed = page.indexOf("probe.flushFrames();");
    assert(flushed > 0, "the frames the page holds are run");
    assert(
        flushed < page.indexOf("  renderTips();"),
        "so the add-on's frame writes the tooltips before the column reads them",
    );
});

Deno.test("a published page shows a picture of the panel where the live one has no room", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assert(!bare.includes(`class="preview-picture"`), "a served page has no picture to show");
    const dressed = composePreviewPage({ ...composeOptions(CALLS), install: INSTALL });
    const opened = dressed.indexOf(`@media (max-width: ${SPLIT_FROM_PIXELS - 1}px) {`);
    assert(opened > 0, "the page says what it does below the width it splits from");
    const narrow = dressed.slice(opened, dressed.indexOf("\n}", opened));
    assertStringIncludes(narrow, `${HOST_SELECTOR}, `, "the panel is not drawn there");
    assertStringIncludes(narrow, "display: none !important", "whatever the add-on states on it");
    assertStringIncludes(narrow, ".preview-picture { display: block; }", "and the picture is");
    assertStringIncludes(dressed, `<img src="${INSTALL.picture.address}"`, "the one handed");
    assert(
        dressed.indexOf(`class="preview-picture"`) < dressed.indexOf(`<ol class="preview-needs">`),
        "standing over the steps, so a reader sees what they install before how",
    );
});

Deno.test("the page splits only where the stage past the narrowest column holds both windows", () => {
    const stage = SPLIT_FROM_PIXELS - COLUMN_PIXELS_MINIMUM;
    assert(
        stage >= WINDOWS_ACROSS_PIXELS + 2 * SEAM_GUTTER_PIXELS,
        `a stage of ${stage}px at the split cannot hold the pair with a gutter on either side`,
    );
    const dressed = composePreviewPage({ ...composeOptions(CALLS), install: INSTALL });
    assertStringIncludes(dressed, `@media (min-width: ${SPLIT_FROM_PIXELS}px)`, "at that width");
    assertStringIncludes(dressed, `clamp(${COLUMN_PIXELS_MINIMUM}px`, "and the column no narrower");
});

Deno.test("what has to be true stands above the offer, numbered, and what follows below", () => {
    const dressed = composePreviewPage({ ...composeOptions(CALLS), install: INSTALL });
    const needs = dressed.indexOf(`<ol class="preview-needs">`);
    const offer = dressed.indexOf(`<a class="preview-get"`);
    const after = dressed.indexOf(`<p class="preview-after">`);
    assert(needs > 0, "the needs are a numbered list");
    assert(offer > 0, "and the offer is drawn");
    assert(needs < offer, "what has to be true is read before the button, not after it");
    assert(offer < after, "and what happens next is read after it");
});

Deno.test("the mark on the silent need is drawn rather than spelled", () => {
    const dressed = composePreviewPage({ ...composeOptions(CALLS), install: INSTALL });
    const marked = dressed.indexOf(`<li class="preview-warn">`);
    assert(marked > 0, "the silent need is the marked one");
    assertStringIncludes(dressed.slice(marked, marked + 120), "<svg", "and the mark is drawn");
    assertStringIncludes(dressed, "<li>a manager first</li>", "while the other one is plain");
});

Deno.test("the scripts are asked for under the directory the caller answers on", () => {
    const published = composePreviewPage({ ...composeOptions(CALLS), scriptDirectory: "./" });
    assertStringIncludes(
        published,
        `src="./${MARGONEM_CLIENT_SCRIPT_NAME}"`,
        "the decoy, relatively",
    );
    assertStringIncludes(published, `src="./${USERSCRIPT_NAME}"`, "and the bundle beside it");
    assert(!published.includes(`src="/`), "nothing asks a domain root for a project's own file");
});

Deno.test("nothing the harness draws is named as the add-on's", () => {
    const page = composePreviewPage(composeOptions(CALLS));
    assertStrictEquals(
        page.split("MargoMeter-").length - 1,
        0,
        "`MargoMeter-` still means the add-on's",
    );
    assertStringIncludes(page, "preview-strip", "the harness names its own chrome for itself");
});

Deno.test("the page module speaks neither language, because every word is a value", () => {
    const source = Deno.readTextFileSync("tools/preview-page.ts");
    const letters: string[] = [];
    for (const letter of "ąćęłńóśźżĄĆĘŁŃÓŚŹŻ") {
        if (source.includes(letter)) letters.push(letter);
    }
    assertEquals(letters, [], "L2: the language of a page is the caller's to choose");
    assertStringIncludes(source, "PreviewWords", "which is what the words being a type is for");
});

Deno.test("the lookup a page stands in for answers its own category, from the words handed", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assert(!bare.includes(`window["_t"]`), "a page asked for no lookup stands none in");
    const labels = new Map([["speed_up", "faster"]]);
    const page = composePreviewPage({
        ...composeOptions(CALLS),
        dictionary: { category: "buff", labels },
    });
    const opened = page.indexOf(`<script>window["_t"]`);
    assert(opened > 0, "the lookup stands where the client's would");
    assert(opened < page.indexOf(`src="/${USERSCRIPT_NAME}"`), "before the add-on asks it");
    const source = page.slice(opened + "<script>".length, page.indexOf("</script>", opened));
    const stood: Record<string, unknown> = {};
    new Function("window", source)(stood);
    const translate = stood["_t"];
    assert(typeof translate === "function", "it is a function, as the client's is");
    assertStrictEquals(translate("speed_up", null, "buff"), "faster", "a word handed, answered");
    assertStrictEquals(translate("speed_up", null, "default"), undefined, "never filed elsewhere");
    assertStrictEquals(translate("deep_wound", null, "buff"), undefined, "nor a word not handed");
    assertStrictEquals(translate("toString", null, "buff"), undefined, "nor an object's own");
});

Deno.test("the guide is drawn only where asked, over the panel, and walks the marks it draws", () => {
    const bare = composePreviewPage(composeOptions(CALLS));
    assert(!bare.includes(`id="${PREVIEW_GUIDE_RING_ID}"`), "a page asked for no guide has none");
    const page = composePreviewPage({
        ...composeOptions(CALLS),
        guide: { steps: ["a row", "the icon", "the tabs"], skip: "skip" },
    });
    assertStringIncludes(page, `id="${PREVIEW_GUIDE_RING_ID}"`, "the ring is drawn");
    assertStringIncludes(page, `id="${PREVIEW_GUIDE_BUBBLE_ID}"`, "and the bubble");
    assertStringIncludes(page, `"guide":{"steps":["a row","the icon","the tabs"]`, "in its words");
    for (const mark of [PANEL_MARK.row, PANEL_MARK.detailsOpen, PANEL_MARK.detailsTab]) {
        assertStringIncludes(
            page,
            `[${mark}]`,
            `${mark} is looked for under the mark the panel draws`,
        );
    }
    assertStringIncludes(page, "if (probe.remaining() > 0) return true;", "once the fight is fed");
    assertStringIncludes(
        page,
        `getPreviewElement("preview-opening").textContent !== ""`,
        "and its opening replay is over",
    );
});

Deno.test("the ids the browser suite opens the published page by are the page's own", () => {
    const suite = Deno.readTextFileSync("tests/e2e/preview-site.spec.ts");
    const page = Deno.readTextFileSync("tools/preview-page.ts");
    assertStringIncludes(suite, `const TIPS_ID = "${PREVIEW_TIPS_ID}";`, "the column");
    assertStringIncludes(suite, 'const TIPS_LIST_ID = "preview-tips-list";', "its list");
    assertStringIncludes(page, '<div id="preview-tips-list">', "which the page draws");
});
