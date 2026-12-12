/**
 * The panel with a region that will not draw, so the states a reader meets when something breaks
 * can be looked at instead of imagined: served beside the ordinary preview, or photographed one
 * picture per region under `dist/giving-way/` by `tools/panel-screenshots.ts`'s camera. None of them is
 * reachable from a protocol message. Nothing here reaches what a reader installs: the bundle is
 * built from a copy of the tree with the panel's two region guards edited, so `src/` carries no
 * seam and the released file is the file it would have been (`develop ADR 0083`).
 */

import { assert, assertStrictEquals } from "@std/assert";
import { copy } from "@std/fs";
import { relative, resolve, SEPARATOR } from "@std/path";
import { parseInteger } from "#/libs/number-text.ts";
import { isOneOf } from "#/libs/vocabulary.ts";
import { PANEL_MARK } from "#/src/ui/panel-intent.ts";
import { PANEL_REGION, type PanelRegion } from "#/src/ui/panel-words.ts";
import { lookupRecordedFight } from "#/tests/recorded-fights.ts";
import {
    BUNDLE_ENTRY,
    readDevelopmentVersion,
    readUserscriptFiles,
    type UserscriptFiles,
} from "./build-userscript.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import {
    composeShotPage,
    launchShotBrowser,
    lookupShotEntry,
    type PanelShot,
    SHOT_DIRECTORY,
    SHOT_MOMENT,
    type ShotStep,
    writeShot,
} from "./panel-screenshots.ts";
import {
    BUNDLE_SOURCE_PATHS,
    initPreviewServer,
    isPortInRange,
    PORT_MAXIMUM,
} from "./preview-serve.ts";
import { LANDING_RECORDING } from "./preview-build-site.ts";
import {
    type CommandLine,
    CommandLineError,
    type CommandLineReading,
    FLAG_VALUE,
    getCommandFlagValue,
    getCommandFlagValues,
    hasCommandFlag,
    readCommandLine,
    refuseCommandLine,
} from "./command-line.ts";

/** A panel that cannot be made to give way as asked: a region it lacks, or a guard it rewrote. */
export class GivingWayError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("GivingWay", reason, options);
    }
}

export interface GivingWayFlags {
    regions: PanelRegion[];
    port: number;
    into: string;
    browser: string | null;
    doesShoot: boolean;
}

/** Every region the panel words, and nothing spelled a second time here. */
export const GIVING_WAY_REGIONS = Object.values(PANEL_REGION);
/** What the added lines throw, and what nothing a reader installs may ever say. */
export const GIVING_WAY_MARKER = "given way on purpose";
export const PANEL_FILE = "src/ui/panel-element.ts";
/**
 * The two guards a region is drawn under: every region's, and the card's, which hides rather than
 * leaving a sentence. Each is held once in `PANEL_FILE` by the test beside this, because a reader
 * over source that stops finding its subject builds a panel that gives nothing way.
 */
export const REGION_ANCHOR = "    const rendered = errors.attempt(render);\n";
export const CARD_ANCHOR = "                    const renderedCard = render();\n" +
    "                    previousCard.replaceWith(renderedCard);\n";
/** The card's guard stands as deep as its anchor, so the line written into it does too. */
const CARD_INDENT = CARD_ANCHOR.slice(0, CARD_ANCHOR.indexOf("const"));
/** Past the regions there are, which is what a person may ask for at once (S11). */
export const REGIONS_ASKED_MAXIMUM = 32;
/** Beside the preview's own, so a panel that gives way and one that does not stand at once. */
const PORT_DEFAULT = 4175;
const PARENT = "..";
/** Under `dist/`, never `SHOT_DIRECTORY`: a README showing one would show a broken panel. */
export const INTO_DEFAULT = "dist/giving-way";
const GIVING_WAY_FLAG = {
    region: "region",
    port: "port",
    into: "into",
    browser: "browser",
    shots: "shots",
} as const;

export const COMMAND_LINE = {
    task: "panel:giving-way-preview",
    summary:
        "The panel with a region that will not draw, built from a copy of the tree: served beside the preview, or photographed.",
    commands: [],
    flags: [
        {
            name: GIVING_WAY_FLAG.region,
            value: FLAG_VALUE.many,
            valueName: "region",
            choices: GIVING_WAY_REGIONS,
            summary: "the region that gives way; none named is every one",
        },
        {
            name: GIVING_WAY_FLAG.port,
            value: FLAG_VALUE.one,
            valueName: "port",
            choices: null,
            summary: "the port to serve on; 0 is any free one",
        },
        {
            name: GIVING_WAY_FLAG.shots,
            value: FLAG_VALUE.none,
            valueName: null,
            choices: null,
            summary:
                "photograph one picture per region instead (what panel:giving-way-screenshots runs)",
        },
        {
            name: GIVING_WAY_FLAG.into,
            value: FLAG_VALUE.one,
            valueName: "directory",
            choices: null,
            summary: "where the pictures go; dist/giving-way by default, never screenshots/",
        },
        {
            name: GIVING_WAY_FLAG.browser,
            value: FLAG_VALUE.one,
            valueName: "path",
            choices: null,
            summary: "the Chrome to photograph in, where it is not the one the browser suite finds",
        },
    ],
    operands: null,
    examples: [
        "deno task panel:giving-way-preview --region card",
        "deno task panel:giving-way-screenshots",
    ],
} as const satisfies CommandLine;

/** The flags read off a line understood, or what a value given to one is not. */
export function decodeGivingWayFlags(
    reading: CommandLineReading<CommandLine>,
): GivingWayFlags | CommandLineError {
    assert(!reading.isHelpAsked, "flags are decoded off a line that asked for a panel");
    const asked = getCommandFlagValues(reading, GIVING_WAY_FLAG.region);
    if (asked.length > REGIONS_ASKED_MAXIMUM) {
        return new CommandLineError(`no more than ${REGIONS_ASKED_MAXIMUM} regions at once`);
    }
    const regions = asked.filter((name) => isOneOf(GIVING_WAY_REGIONS, name));
    assert(regions.length === asked.length, "a region asked for is one the line declares");
    const stated = getCommandFlagValue(reading, GIVING_WAY_FLAG.port);
    const port = stated === null ? PORT_DEFAULT : parseInteger(stated);
    if (port === null) {
        return new CommandLineError(`--${GIVING_WAY_FLAG.port} ${stated} is not a number`);
    }
    if (!isPortInRange(port)) {
        return new CommandLineError(
            `--${GIVING_WAY_FLAG.port} ${port} is outside 0 to ${PORT_MAXIMUM}`,
        );
    }
    const into = getCommandFlagValue(reading, GIVING_WAY_FLAG.into) ?? INTO_DEFAULT;
    if (!isOutsidePictures(into)) {
        return new CommandLineError(`${into} is where the READMEs read their pictures from`);
    }
    return {
        regions: regions.length > 0 ? regions : [...GIVING_WAY_REGIONS],
        port,
        into,
        browser: getCommandFlagValue(reading, GIVING_WAY_FLAG.browser),
        doesShoot: hasCommandFlag(reading, GIVING_WAY_FLAG.shots),
    };
}

/** Whether a path climbs out of the pictures: `..pictures` is a name inside them. */
function isOutsidePictures(into: string): boolean {
    assert(into.length > 0, "a directory is named by something");
    const fromPictures = relative(resolve(SHOT_DIRECTORY), resolve(into));
    if (fromPictures === PARENT) return true;
    return fromPictures.startsWith(`${PARENT}${SEPARATOR}`);
}

/**
 * The panel's own source with the regions asked for made to give way. ⚠️ **What is thrown is the
 * marker and not an error**: both guards catch anything and keep nothing of what they caught, and
 * a `new Error` would be one this tree wrote, which **E13** binds in a copy of it too.
 */
export function composeGivingWaySource(source: string, regions: readonly PanelRegion[]): string {
    assert(regions.length > 0, "a build that gives way is told what gives way");
    assert(regions.length <= REGIONS_ASKED_MAXIMUM, "and is asked inside the stated bound");
    for (const anchor of [REGION_ANCHOR, CARD_ANCHOR]) {
        if (source.split(anchor).length !== 2) {
            throw new GivingWayError(`${PANEL_FILE} no longer carries once the guard this edits`);
        }
    }
    const named = JSON.stringify(regions);
    const region = `    const rendered = errors.attempt(() => {
        if (${named}.includes(region)) throw "${GIVING_WAY_MARKER}";
        return render();
    });
`;
    const card =
        `${CARD_INDENT}if (${named}.includes(PANEL_REGION.card)) throw "${GIVING_WAY_MARKER}";
${CARD_ANCHOR}`;
    const written = source.replace(REGION_ANCHOR, region).replace(CARD_ANCHOR, card);
    assertStrictEquals(written.split(GIVING_WAY_MARKER).length, 3, "both guards carry the line");
    return written;
}

/**
 * The picture of one region giving way, at the moment the underway set is taken. ⚠️ **A region
 * that fails is stated in the list of defects at the next draw, not the one it failed in**, and a
 * page between payloads draws nothing: each picture presses the strip already shown, which draws
 * again and changes nothing else — or, with the strips gone, folds the helper and unfolds it. The
 * card is drawn only under a pointer, so its picture hovers the first row that opens one first.
 */
export function composeGivingWayShot(region: PanelRegion): PanelShot {
    const hover: ShotStep = { doesHover: true, mark: PANEL_MARK.row, at: 0 };
    const shown: ShotStep = { doesHover: false, mark: PANEL_MARK.screen, at: 0 };
    const fold: ShotStep = { doesHover: false, mark: PANEL_MARK.helperFold, at: 0 };
    const redraw = region === PANEL_REGION.strips ? [fold, fold] : [shown];
    const shot: PanelShot = {
        name: `giving-way-${region}.png`,
        moment: SHOT_MOMENT.underway,
        steps: region === PANEL_REGION.card ? [hover, ...redraw] : redraw,
    };
    assert(shot.steps.length <= 2, "a region gives way at the moment, not after a walk to it");
    return shot;
}

/** One picture per region asked for, named for it, into a directory of the caller's choosing. */
async function writeGivingWayShots(flags: GivingWayFlags): Promise<string[]> {
    assert(flags.regions.length > 0, "a set of pictures is of something");
    const fight = lookupRecordedFight(LANDING_RECORDING);
    const fedThrough = lookupShotEntry(SHOT_MOMENT.underway, fight.updates.length);
    const html = composeShotPage(fight.updates, fedThrough);
    await Deno.mkdir(flags.into, { recursive: true });
    const browser = await launchShotBrowser(flags.browser);
    const written: string[] = [];
    try {
        for (const region of flags.regions) {
            const bundle = (await readGivingWayBundle([region])).script;
            const shot = composeGivingWayShot(region);
            const path = `${flags.into}/${shot.name}`;
            await writeShot(browser, html, bundle, shot, path);
            written.push(path);
        }
    } finally {
        await browser.close();
    }
    assertStrictEquals(written.length, flags.regions.length, "one picture per region asked for");
    return written;
}

/**
 * The built bundle of a copy of the tree carrying the edit. A copy and never the tree: a run that
 * failed part-way would otherwise leave `src/` holding a panel that refuses to draw.
 */
async function readGivingWayBundle(regions: readonly PanelRegion[]): Promise<UserscriptFiles> {
    assert(regions.length > 0, "a build that gives way is told what gives way");
    const root = await Deno.makeTempDir({ prefix: "margometer-giving-way-" });
    try {
        for (const name of BUNDLE_SOURCE_PATHS) await copy(name, `${root}/${name}`);
        const source = await Deno.readTextFile(PANEL_FILE);
        const written = composeGivingWaySource(source, regions);
        await Deno.writeTextFile(`${root}/${PANEL_FILE}`, written);
        const built = await readUserscriptFiles(readDevelopmentVersion(), BUNDLE_ENTRY, root);
        // A copy whose imports resolved back into this tree builds the panel unedited.
        assert(built.script.includes(GIVING_WAY_MARKER), "the build is of the edited copy");
        return built;
    } finally {
        await Deno.remove(root, { recursive: true });
    }
}

if (import.meta.main) {
    const flags = decodeGivingWayFlags(readCommandLine(COMMAND_LINE));
    if (flags instanceof CommandLineError) refuseCommandLine(COMMAND_LINE, flags);
    if (flags.doesShoot) {
        for (const path of await writeGivingWayShots(flags)) console.log(path);
        console.log(`${flags.regions.length} of them, each a panel nobody installs`);
    } else {
        const built = await readGivingWayBundle(flags.regions);
        const preview = initPreviewServer({
            port: flags.port,
            shouldWatch: false,
            readBundle: () => Promise.resolve(built),
            shouldOfferInstall: false,
        });
        console.log(`preview  ${preview.url}`);
        console.log(`giving way: ${flags.regions.join(", ")}`);
        console.log("nothing here reaches what a reader installs; the tree is untouched");
    }
}
