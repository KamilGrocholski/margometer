/**
 * The add-on standing up (`docs/design.md` §4, §10.1): the page's `window` read into the ports the
 * runtime is handed, the frozen readings composed into its tables, and the runtime started. It is
 * the first boundary of `AGENTS.md` E5, so it asserts nothing (A11) and all of it runs under one
 * `errors.attempt`. A page it cannot stand on gets one console line and no panel.
 */

import { FROZEN_AURA_TURNS } from "#/frozen/aura-turns.ts";
import { FROZEN_BLOWS_GRANTED } from "#/frozen/blows-granted.ts";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import * as errors from "#/libs/errors.ts";
import { isRecord, type UnknownRecord } from "#/libs/unknown-value.ts";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import { indexAuraTurnsBySkillId, indexShoutsBySkillId } from "#/src/core/aura-standing.ts";
import { indexKeyByStatusBit } from "#/src/core/carried-figure.ts";
import { indexBlowsGrantedBySkillId } from "#/src/core/fight-decoder.ts";
import { SESSION_OPTIONS } from "#/src/core/fight-session.ts";
import { indexCooldownsBySkillId } from "#/src/core/fight-turns.ts";
import {
    type BrowserStorage,
    initBrowserStore,
    initMemoryStore,
    StoreUnavailable,
} from "#/src/ports/browser-store.ts";
import { initMargonemEngineBattle } from "#/src/ports/margonem-engine-battle.ts";
import { initMargonemEngineHero } from "#/src/ports/margonem-engine-hero.ts";
import { initMargonemEnginePlace } from "#/src/ports/margonem-engine-place.ts";
import { initMargonemEngineTooltip } from "#/src/ports/margonem-engine-tooltip.ts";
import { initMargonemClientBuild, SCRIPTS_MAXIMUM } from "#/src/ports/margonem-client-build.ts";
import { initMargonemClientDictionary } from "#/src/ports/margonem-client-dictionary.ts";
import {
    type BrowserDate,
    type BrowserFrames,
    type BrowserTimers,
    initBrowserClock,
    initBrowserFrames,
    initBrowserInterval,
} from "#/src/ports/browser-time.ts";
import { type BrowserConsole, initBrowserConsole } from "#/src/ports/browser-console.ts";
import { type DownloadAnchor, initBrowserFile } from "#/src/ports/browser-file.ts";
import { initBrowserSurroundings } from "#/src/ports/browser-surroundings.ts";
import {
    initRuntime,
    type Runtime,
    type RuntimePorts,
    type RuntimeTables,
} from "#/src/runtime/margometer-runtime.ts";
import { STORAGE_CHOICE, type StorageChoice } from "#/src/ui/panel-choice.ts";
import type { PanelDocument, PanelElement } from "#/src/ui/panel-document.ts";
import { BUILD_VERSION } from "./build-version.ts";

/** The part of a page the add-on could not find, named in our words (`AGENTS.md` N13). */
export const BROWSER_WINDOW_PART = {
    window: "window",
    document: "document",
    console: "console",
    timers: "timers",
    frames: "frames",
    clock: "clock",
    downloads: "downloads",
} as const;
export type BrowserWindowPart = VocabularyWord<typeof BROWSER_WINDOW_PART>;

export class BrowserWindowUnusable extends Error {
    override readonly name = "BrowserWindowUnusable";
    readonly missing: BrowserWindowPart;

    constructor(missing: BrowserWindowPart) {
        super();
        this.missing = missing;
    }
}

/** What stops the add-on before it stands: the page, or a throw while it stood up. */
export type BootFailure = BrowserWindowUnusable | errors.Caught;

/**
 * The names a browser gives what this needs, and the whole of what it is asked for. That each is
 * there and callable is all `isUserscriptWindow` says: a signature is not `typeof`'s to give, and
 * a member of the wrong shape is answered for by the boundary that calls it (`develop ADR 0051`).
 */
export interface BrowserWindow extends BrowserTimers, BrowserFrames {
    document: UserscriptDocument;
    console: BrowserConsole;
    Date: BrowserDate;
    URL: { createObjectURL(blob: unknown): string; revokeObjectURL(url: string): void };
    Blob: new (parts: readonly string[], options: { type: string }) => unknown;
    setTimeout(step: () => void, afterMilliseconds: number): number;
    /** Both optional: nothing promises a page either store (`SECURITY.md`). */
    localStorage?: BrowserStorage | undefined;
    sessionStorage?: BrowserStorage | undefined;
    innerWidth?: number | undefined;
    innerHeight?: number | undefined;
}

export interface UserscriptDocument extends PanelDocument {
    createElement(tag: string): PanelElement & DownloadAnchor;
    querySelectorAll(selector: string): ArrayLike<{ src?: unknown }>;
    body: { append(appendedElement: PanelElement | DownloadAnchor): void };
}

/** The functions the add-on calls on a page, each under the part a page lacking it is refused for. */
const WINDOW_FUNCTIONS: readonly (readonly [string, BrowserWindowPart])[] = [
    ["setInterval", BROWSER_WINDOW_PART.timers],
    ["clearInterval", BROWSER_WINDOW_PART.timers],
    ["setTimeout", BROWSER_WINDOW_PART.timers],
    ["requestAnimationFrame", BROWSER_WINDOW_PART.frames],
    ["cancelAnimationFrame", BROWSER_WINDOW_PART.frames],
    ["Date", BROWSER_WINDOW_PART.clock],
    ["Blob", BROWSER_WINDOW_PART.downloads],
    ["URL", BROWSER_WINDOW_PART.downloads],
];
const SCRIPT_WITH_SOURCE = "script[src]";
const ANCHOR_TAG = "a";

/** Starts the add-on on the page, or leaves one console line where it cannot. Never throws. */
export function startMargoMeter(browserWindow: unknown): Runtime | null {
    // Read the page's window into ports, and start the runtime on them.
    const started = errors.attempt((): Runtime | null => {
        const ports = errors.attempt(() => readRuntimePorts(browserWindow));
        if (ports instanceof Error) {
            writeStoodDownLine(browserWindow, ports);
            return null;
        }
        return initRuntime(ports, {
            addOnVersion: BUILD_VERSION,
            tables: composeRuntimeTables(),
            sessionOptions: SESSION_OPTIONS,
        });
    });
    if (!(started instanceof Error)) return started;
    writeStoodDownLine(browserWindow, started);
    return null;
}

/**
 * The one mark a page that will not stand the add-on gets. A page with no console of its own has
 * nowhere to carry it, and the add-on stands down silently there, because nothing is left to say.
 */
function writeStoodDownLine(browserWindow: unknown, failure: BootFailure): void {
    // Read the page's own console, or null where it has none.
    const errorConsole = errors.attempt((): BrowserConsole | null => {
        if (!isRecord(browserWindow)) return null;
        const browserConsole = browserWindow.console;
        if (!isRecord(browserConsole)) return null;
        const error = browserConsole.error;
        if (typeof error !== "function") return null;
        return { error: (...values) => void error.apply(browserConsole, values) };
    });
    if (errorConsole instanceof Error) return;
    if (errorConsole === null) return;
    initBrowserConsole(errorConsole).writeBrandedLine(failure.name, failure);
}

/**
 * The page as the ports the runtime is handed. Reading a member of a page is a call into it, since
 * a getter is the page's own code, so the caller holds this under `errors.attempt`.
 */
export function readRuntimePorts(browserWindow: unknown): RuntimePorts | BrowserWindowUnusable {
    if (!isRecord(browserWindow)) return new BrowserWindowUnusable(BROWSER_WINDOW_PART.window);
    if (!isUserscriptWindow(browserWindow)) {
        return new BrowserWindowUnusable(
            lookupWindowPartMissing(browserWindow) ?? BROWSER_WINDOW_PART.window,
        );
    }
    return {
        clock: initBrowserClock(browserWindow.Date),
        frames: initBrowserFrames(browserWindow),
        interval: initBrowserInterval(browserWindow),
        battle: initMargonemEngineBattle(browserWindow),
        place: initMargonemEnginePlace(browserWindow),
        hero: initMargonemEngineHero(browserWindow),
        dictionary: initMargonemClientDictionary(browserWindow),
        // Read every script's source the page states, up to the bound the build's reader walks.
        build: initMargonemClientBuild(() => {
            const scripts = browserWindow.document.querySelectorAll(SCRIPT_WITH_SOURCE);
            const walked = Math.min(scripts.length, SCRIPTS_MAXIMUM);
            const sources: unknown[] = [];
            for (let scriptIndex = 0; scriptIndex < walked; scriptIndex += 1) {
                sources.push(scripts[scriptIndex]?.src);
            }
            return sources;
        }),
        surroundings: initBrowserSurroundings(browserWindow),
        tooltip: initMargonemEngineTooltip(browserWindow),
        settings: initBrowserStore(readBrowserStorage(browserWindow, STORAGE_CHOICE.local)),
        // The store the reader asked for, the one that forgets, or the answer that the browser
        // lends none under that name, which the keeper turns into a defect.
        initShelfStore: (storageChoice) => {
            if (storageChoice === STORAGE_CHOICE.memory) return initMemoryStore();
            const storage = readBrowserStorage(browserWindow, storageChoice);
            if (storage === null) return new StoreUnavailable();
            return initBrowserStore(storage);
        },
        file: initBrowserFile({
            createObjectURL: (blob) => browserWindow.URL.createObjectURL(blob),
            revokeObjectURL: (url) => browserWindow.URL.revokeObjectURL(url),
            createBlob: (text, type) => new browserWindow.Blob([text], { type }),
            createAnchor: () => browserWindow.document.createElement(ANCHOR_TAG),
            appendAnchor: (anchor) => browserWindow.document.body.append(anchor),
            setTimeout: (step, afterMilliseconds) =>
                void browserWindow.setTimeout(step, afterMilliseconds),
        }),
        console: initBrowserConsole(browserWindow.console),
        document: browserWindow.document,
        mountPanel: (panel) => errors.attempt(() => browserWindow.document.body.append(panel)),
        // Read the viewport: a page stating one size and not the other states none, as does one
        // stating nonsense.
        readViewport: () => {
            const width = browserWindow.innerWidth;
            const height = browserWindow.innerHeight;
            if (typeof width !== "number") return null;
            if (typeof height !== "number") return null;
            if (!Number.isFinite(width)) return null;
            if (!Number.isFinite(height)) return null;
            if (width < 0) return null;
            if (height < 0) return null;
            return { width, height };
        },
    };
}

function isUserscriptWindow(
    browserWindow: UnknownRecord,
): browserWindow is UnknownRecord & BrowserWindow {
    return lookupWindowPartMissing(browserWindow) === null;
}

/** The first part a page lacks, or null where it states every one the add-on calls. */
function lookupWindowPartMissing(browserWindow: UnknownRecord): BrowserWindowPart | null {
    if (!isUserscriptDocument(browserWindow.document)) return BROWSER_WINDOW_PART.document;
    if (!isCallableOn(browserWindow.console, "error")) return BROWSER_WINDOW_PART.console;
    for (const [member, windowPart] of WINDOW_FUNCTIONS) {
        if (typeof browserWindow[member] !== "function") return windowPart;
    }
    return null;
}

function isUserscriptDocument(documentCandidate: unknown): boolean {
    if (!isRecord(documentCandidate)) return false;
    if (typeof documentCandidate.createElement !== "function") return false;
    if (typeof documentCandidate.querySelectorAll !== "function") return false;
    return isCallableOn(documentCandidate.body, "append");
}

/**
 * ⚠️ **A class is not a record.** `typeof` answers `function` of `URL`, `Blob` and `Date`, so
 * `isRecord` refuses all three: they are asked for by `typeof`, and their members not at all. A
 * missing `URL.createObjectURL` costs the file, which `initBrowserFile` answers for.
 */
function isCallableOn(owner: unknown, name: string): boolean {
    if (!isRecord(owner)) return false;
    return typeof owner[name] === "function";
}

/**
 * The store a browser lends under that name, or null. Reaching the property is itself a read that
 * can throw, before there is a `getItem` (`SECURITY.md`, _Data the reader's browser holds_).
 */
function readBrowserStorage(
    browserWindow: BrowserWindow,
    storageChoice: StorageChoice,
): BrowserStorage | null {
    const storage = errors.attempt(() => {
        if (storageChoice === STORAGE_CHOICE.session) return browserWindow.sessionStorage;
        return browserWindow.localStorage;
    });
    if (storage instanceof Error) return null;
    return storage ?? null;
}

/**
 * The frozen readings in the shape the runtime reads. Composed here, under the start's guard, and
 * never while the bundle loads: the indexers assert over the tables, and a module's own initialiser
 * runs before any boundary this add-on has.
 */
export function composeRuntimeTables(): RuntimeTables {
    return {
        decoder: {
            blowsGrantedBySkillId: indexBlowsGrantedBySkillId(FROZEN_BLOWS_GRANTED.skills),
        },
        tooltip: {
            statedSkills: {
                auraTurnsBySkillId: indexAuraTurnsBySkillId(FROZEN_AURA_TURNS.skills),
                shoutsBySkillId: indexShoutsBySkillId(FROZEN_AURA_TURNS.shouts),
            },
            keyByStatusBit: indexKeyByStatusBit(FROZEN_STATUS_BITS.bits),
            statusBits: FROZEN_STATUS_BITS.bits,
        },
        details: {
            cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
            statusNames: FROZEN_STATUS_BITS.bits,
        },
    };
}
