/**
 * The panel, photographed, one picture per state worth showing, into `screenshots/` with
 * `taken-at.json` naming the commit, version, recording and moment of the set. `DESIGN.md` owns the
 * rule this obeys, _The Frame Is Not A Screen Rule_, and what it refuses to shoot from. The page
 * is `tests/e2e/margonem-page.ts`, driven in Chrome by Playwright
 * as the browser suite drives it, with both windows seeded in the corner the READMEs show.
 * Whether a state shown is reachable no picture says: opening every one before committing stays.
 */

import { assert, assertStrictEquals } from "@std/assert";
import { parse as parseJsonc } from "@std/jsonc";
import * as errors from "#/libs/errors.ts";
import { encodeJson } from "#/libs/json-text.ts";
import { isRecord } from "#/libs/unknown-value.ts";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import { PANEL_MARK, type PanelMark } from "#/src/ui/panel-intent.ts";
import { STORE_KEY } from "#/src/ports/browser-store.ts";
import { TYPE_STEP_DEFAULT } from "#/src/ui/panel-choice.ts";
import { DETAILS_TABS } from "#/src/ui/panel-details.ts";
import { CLASS, PLACE, TYPE_TOKENS } from "#/src/ui/panel-look.ts";
import { composePanelPage, MARGONEM_ENGINE_PRESENCE } from "#/tests/e2e/margonem-page.ts";
import {
    closePanelPage,
    launchPanelBrowser,
    openPanelPage,
    type PanelBox,
    readPanelBoxes,
    writePanelPicture,
} from "#/tests/e2e/panel-camera.ts";
import { lookupRecordedFight } from "#/tests/recorded-fights.ts";
import { CONFIGURATION_FILE, readUserscriptFiles, USERSCRIPT_NAME } from "./build-userscript.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import { BUNDLE_SOURCE_PATHS } from "./preview-serve.ts";
import { MARGONEM_PAGE_COLOUR, WINDOWS_ACROSS_PIXELS } from "./preview-page.ts";
import {
    LANDING_RECORDING,
    PREVIEW_SITE_WORDS,
    readSiteVersion,
    SITE_FLAG,
} from "./preview-build-site.ts";
import { formatRecordingName } from "./recorded-material.ts";
import { type CommandLine, FLAG_VALUE, hasCommandFlag, readCommandLine } from "./command-line.ts";

/** A set of pictures that could not be taken honestly: a dirty tree, no browser, a panel astray. */
export class PanelShotError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("PanelShot", reason, options);
    }
}

/**
 * How far into the fight a picture is taken. A fight that has ended numbers nobody's turn and
 * holds no charge; a fight still going has nothing on the shelf, because a fight is kept where it
 * reaches its end. Neither moment draws both, which is why the set is taken at two.
 */
export const SHOT_MOMENT = { underway: "underway", over: "over" } as const;
export type ShotMoment = VocabularyWord<typeof SHOT_MOMENT>;

/** A real press or a real hover, on the `at`th element carrying a mark of the panel's own. */
export interface ShotStep {
    doesHover: boolean;
    mark: PanelMark;
    at: number;
}

export interface PanelShot {
    name: string;
    moment: ShotMoment;
    steps: readonly ShotStep[];
}

/** One picture of a set, beside how much of the fight the panel in it had been handed. */
export interface TakenShot {
    name: string;
    entry: number;
}

/** What a picture cannot say about itself, written beside the set. */
export interface PanelShotRecord {
    commit: string;
    version: string;
    fight: string;
    takenAt: string;
    shots: TakenShot[];
}

export const SHOT_DIRECTORY = "screenshots";
export const SIDECAR_NAME = "taken-at.json";
/** Indented at `deno.json`'s width, because the gate formats every JSON file it tracks. */
const SIDECAR_INDENT_SPACES = 4;
/** Spelled as `playwright.config.ts` spells it, and held level with it by the test beside this. */
export const BROWSER_VARIABLE = "MARGOMETER_BROWSER";
/**
 * The payload the underway pictures are taken after: a fight going on with exactly one charge
 * standing and a turn of it left, far enough in that the ranking is filled. The test beside this
 * re-earns it over the recording, so a number that stops qualifying reddens rather than quietly
 * shifting what the underway pictures are of.
 */
export const UNDERWAY_ENTRY = 78;
/**
 * Wide enough that a card opens beside the panel rather than over it: a card takes whichever side
 * has room (`src/ui/panel-drag.ts`), and a window holding the panel alone flips it onto the figures.
 * Tall enough that the details window stands at its own height, which the page's less the inset
 * would otherwise cut (`src/ui/panel-look.ts`).
 */
const VIEWPORT = { width: 1280, height: 920 };
/**
 * Strips are addressed by position, never by their Polish label (L2): two nouns, then two
 * directions (`src/ui/panel-screen.ts`), so the fourth is damage taken.
 */
const TAB_DAMAGE_TAKEN = 3;
const SHOTS_MAXIMUM = 16;

export const COMMAND_LINE = {
    task: "panel:screenshots",
    summary:
        "One picture per state the READMEs show, taken in Chrome into screenshots/, from a tree whose bundle sources are committed.",
    commands: [],
    flags: [
        {
            name: SITE_FLAG.release,
            value: FLAG_VALUE.none,
            valueName: null,
            choices: null,
            summary: "the set a release takes, saying the version deno.json declares",
        },
    ],
    operands: null,
    examples: ["deno task panel:screenshots", "deno task panel:screenshots --release"],
} as const satisfies CommandLine;

export function composePanelShots(): PanelShot[] {
    const taken = { doesHover: false, mark: PANEL_MARK.screen, at: TAB_DAMAGE_TAKEN };
    const firstRow = { doesHover: false, mark: PANEL_MARK.row, at: 0 };
    const shots: PanelShot[] = [
        { name: "panel-ranking.png", moment: SHOT_MOMENT.underway, steps: [taken] },
        { name: "panel-opened.png", moment: SHOT_MOMENT.underway, steps: [taken, firstRow] },
        {
            name: "panel-deep.png",
            moment: SHOT_MOMENT.underway,
            steps: [taken, firstRow, firstRow],
        },
        {
            // The row the ranking cannot hold, marked by the end it leaves out.
            name: "panel-half-named.png",
            moment: SHOT_MOMENT.underway,
            steps: [taken, { doesHover: false, mark: PANEL_MARK.unnamed, at: 0 }],
        },
        {
            name: "panel-card.png",
            moment: SHOT_MOMENT.underway,
            // A person's row and not the first mark wearing a card: the fight's line wears one too.
            steps: [taken, { doesHover: true, mark: PANEL_MARK.row, at: 0 }],
        },
        // The pictures of a fight that ended: a fight is kept where it reaches its end.
        {
            name: "panel-shelf.png",
            moment: SHOT_MOMENT.over,
            steps: [{ doesHover: false, mark: PANEL_MARK.shelf, at: 0 }],
        },
        // The details window once per tab, opened by the bar's chart, the one mark of its kind
        // while the shelf stays shut. ⚠️ A tab is pressed by its place in the strip, which only
        // holds while the window is fresh: a pinned turn or skill adds actions wearing the same
        // mark, and they stand after the strip.
        ...DETAILS_TABS.map((tab, tabIndex) => ({
            name: `panel-details-${tab}.png`,
            moment: SHOT_MOMENT.over,
            steps: [
                { doesHover: false, mark: PANEL_MARK.detailsOpen, at: 0 },
                { doesHover: false, mark: PANEL_MARK.detailsTab, at: tabIndex },
            ],
        })),
    ];
    assert(shots.length <= SHOTS_MAXIMUM, "a set stays inside its bound");
    assertStrictEquals(new Set(shots.map((shot) => shot.name)).size, shots.length, "each once");
    return shots;
}

/** Where a moment stands in a fight the game made this many calls over. */
export function lookupShotEntry(moment: ShotMoment, calls: number): number {
    assert(calls > UNDERWAY_ENTRY, "a fight photographed twice runs past the first moment");
    return moment === SHOT_MOMENT.over ? calls : UNDERWAY_ENTRY;
}

/**
 * The whole set, into a directory of its own first: a run failing part-way must not take the
 * pictures with it, or a README is left pointing at nothing.
 */
async function writePanelShots(version: string): Promise<PanelShotRecord> {
    assert(version.length > 0, "a set is taken at a version the panel in it will state");
    let commit: string;
    // Read the commit the set comes from, or refuse: a set over uncommitted work names no build.
    {
        // Whatever the bundle is built from, and not `src/` alone: an edit under `libs/` is drawn
        // in the pictures as surely as one under `src/`.
        let carried = readGitText(["status", "--porcelain", "--", ...BUNDLE_SOURCE_PATHS]);
        // ⚠️ A release declares its number before the set is taken, uncommitted, and the set
        // states it (`docs/releasing.md`, step 2): that one edit is not work the set stands over.
        const committed = readGitText(["show", `HEAD:${CONFIGURATION_FILE}`]);
        const worked = Deno.readTextFileSync(CONFIGURATION_FILE);
        if (isSameBesideVersion(committed, worked)) {
            carried = carried.split("\n").filter((line) => !line.endsWith(` ${CONFIGURATION_FILE}`))
                .join("\n");
        } else assert(carried.includes(CONFIGURATION_FILE), "a configuration changed is carried");
        if (carried.length > 0) {
            throw new PanelShotError(
                `the bundle's sources carry what no commit holds:\n${carried}`,
            );
        }
        commit = readGitText(["rev-parse", "HEAD"]);
        assert(!commit.includes("\n"), "a set names one commit");
    }
    const fight = lookupRecordedFight(LANDING_RECORDING);
    const bundle = (await readUserscriptFiles(version)).script;
    const staging = await Deno.makeTempDir({ prefix: "margometer-shots-" });
    const browser = await launchShotBrowser(null);
    const taken: TakenShot[] = [];
    try {
        for (const shot of composePanelShots()) {
            const fedThrough = lookupShotEntry(shot.moment, fight.updates.length);
            const html = composeShotPage(fight.updates, fedThrough);
            await writeShot(browser, html, bundle, shot, `${staging}/${shot.name}`);
            taken.push({ name: shot.name, entry: fedThrough });
        }
        const fightName = formatRecordingName(fight.path);
        const takenAt = new Date().toISOString();
        const record = { commit, version, fight: fightName, takenAt, shots: taken };
        // Move in what the set names and nothing else: a leftover picture must not look current.
        {
            assert(record.shots.length > 0, "a set that is moved in has pictures in it");
            const kept = new Set<string>([...record.shots.map((shot) => shot.name), SIDECAR_NAME]);
            for (const held of Deno.readDirSync(SHOT_DIRECTORY)) {
                if (!kept.has(held.name)) await Deno.remove(`${SHOT_DIRECTORY}/${held.name}`);
            }
            for (const shot of record.shots) {
                await Deno.copyFile(`${staging}/${shot.name}`, `${SHOT_DIRECTORY}/${shot.name}`);
            }
            const text = encodeJson(record, SIDECAR_INDENT_SPACES);
            if (text instanceof Error) {
                throw new PanelShotError("the sidecar naming the set cannot be written", {
                    cause: text,
                });
            }
            await Deno.writeTextFile(`${SHOT_DIRECTORY}/${SIDECAR_NAME}`, `${text}\n`);
        }
        return record;
    } finally {
        await browser.close();
        await Deno.remove(staging, { recursive: true });
    }
}

function readGitText(args: readonly string[]): string {
    const asked = new Deno.Command("git", { args: [...args], stderr: "piped" }).outputSync();
    if (!asked.success) {
        const said = new TextDecoder().decode(asked.stderr).trim();
        throw new PanelShotError(`git would not answer ${args.join(" ")}: ${said}`);
    }
    return new TextDecoder().decode(asked.stdout).trim();
}

/** Whether two configurations build alike: the same in everything but the version declared. */
export function isSameBesideVersion(committed: string, worked: string): boolean {
    assert(committed.length > 0, "a configuration committed says something");
    // A configuration that does not parse is not one that builds alike, so it is carried.
    const before = errors.attempt(() => parseJsonc(committed));
    const after = errors.attempt(() => parseJsonc(worked));
    if (before instanceof Error) return false;
    if (after instanceof Error) return false;
    if (!isRecord(before)) return false;
    if (!isRecord(after)) return false;
    const beforeText = encodeJson({ ...before, version: null }, 0);
    const afterText = encodeJson({ ...after, version: null }, 0);
    if (beforeText instanceof Error) return false;
    if (afterText instanceof Error) return false;
    return beforeText === afterText;
}

/**
 * The page a picture is taken of: the fight fed through `fedThrough`, both windows in the corner,
 * over the game's own ground.
 */
export function composeShotPage(calls: readonly unknown[], fedThrough: number): string {
    assert(fedThrough <= calls.length, "a picture is of a moment the recording reaches");
    const html = composePanelPage({
        calls,
        fedThrough,
        engine: MARGONEM_ENGINE_PRESENCE.before,
        doesLoadTwice: false,
        place: PREVIEW_SITE_WORDS.placeName,
        userscriptName: USERSCRIPT_NAME,
        beforeBundle: `<style>html, body { background: ${MARGONEM_PAGE_COLOUR}; }</style>
<script>${composeWindowsSeeded()}</script>\n`,
    });
    assert(html.length > 0, "and it is a page");
    return html;
}

/**
 * Both windows put in the top right corner before the add-on reads where they stand, by the same
 * stored place a reader's drag writes, so every picture frames them where the READMEs show them.
 */
function composeWindowsSeeded(): string {
    // The shots are taken at the size a reader who chose none reads.
    const drawn = TYPE_TOKENS[TYPE_STEP_DEFAULT];
    const helperOffset = WINDOWS_ACROSS_PIXELS;
    return `(function setWindowsSeeded() {
  try {
    var top = ${PLACE.insetPixels};
    var panelLeft = Math.max(0, window.innerWidth - ${PLACE.insetPixels + drawn.meterWidthPixels});
    var helperLeft = Math.max(0, window.innerWidth - ${helperOffset});
    localStorage.setItem(${JSON.stringify(STORE_KEY.meterPosition)},
      JSON.stringify({ left: panelLeft, top: top }));
    localStorage.setItem(${JSON.stringify(STORE_KEY.helperPosition)},
      JSON.stringify({ left: helperLeft, top: top }));
  } catch (reason) {
    console.warn("MargoMeter/Preview", reason);
  }
})();`;
}

/**
 * The Chrome the browser suite drives, or the one at the path asked for, else the one the variable
 * names; or a refusal naming the variable.
 */
export async function launchShotBrowser(
    asked: string | null,
): Promise<Awaited<ReturnType<typeof launchPanelBrowser>>> {
    try {
        return await launchPanelBrowser(asked ?? Deno.env.get(BROWSER_VARIABLE) ?? null);
    } catch (cause) {
        throw new PanelShotError(`no Chrome to photograph with (${BROWSER_VARIABLE})`, { cause });
    }
}

/** One picture: the state reached in Chrome, the frame decided here, the picture written there. */
export async function writeShot(
    browser: Awaited<ReturnType<typeof launchPanelBrowser>>,
    html: string,
    bundle: string,
    shot: PanelShot,
    path: string,
): Promise<void> {
    const served = { html, scriptName: USERSCRIPT_NAME, script: bundle, viewport: VIEWPORT };
    const page = await openPanelPage(browser, served, shot.steps);
    const boxes = await readPanelBoxes(page, CLASS.helper, [CLASS.card, CLASS.details]);
    if (boxes === null) {
        await closePanelPage(page);
        throw new PanelShotError(`${shot.name}: a window stands nowhere on the page`);
    }
    await writePanelPicture(page, composeShotClip(boxes, VIEWPORT.width), path);
}

/**
 * The frame: from the leftmost window, card or details window to the right edge, from the top to
 * the lowest, with the sheet's inset as air. ⚠️ **A panel that did not reach the corner is refused here**, the one
 * failure a picture hides: a set taken off a panel standing where it opened looks finished too.
 */
export function composeShotClip(boxes: readonly PanelBox[], viewportWidth: number): PanelBox {
    const [panel] = boxes;
    if (panel === undefined) throw new PanelShotError("a picture is of the panel");
    const standsFromRight = Math.round(viewportWidth - (panel.x + panel.width));
    if (standsFromRight !== PLACE.insetPixels) {
        throw new PanelShotError(
            `the corner was not reached: ${standsFromRight}px stands where ${PLACE.insetPixels}`,
        );
    }
    const left = Math.min(...boxes.map((box) => box.x)) - PLACE.insetPixels;
    const bottom = Math.max(...boxes.map((box) => box.y + box.height)) + PLACE.insetPixels;
    const x = Math.max(0, Math.floor(left));
    const clip = { x, y: 0, width: viewportWidth - x, height: Math.ceil(bottom) };
    assert(clip.width > PLACE.insetPixels, "a frame holds the panel and the air beside it");
    return clip;
}

if (import.meta.main) {
    const asked = readCommandLine(COMMAND_LINE);
    const record = await writePanelShots(readSiteVersion(hasCommandFlag(asked, SITE_FLAG.release)));
    console.log(`${SHOT_DIRECTORY}: ${record.shots.length} pictures over ${record.fight}`);
    console.log(`at ${record.commit}, saying ${record.version}`);
    console.log("open every one before committing it — DESIGN.md leaves nobody an exemption");
}
