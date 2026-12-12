/**
 * Where the layers meet (`docs/design.md` §8, §10): the settings and the shelf are opened, the
 * engine is looked for and wrapped, each call is read into the live fight, each intent changes
 * state at once, and drawing waits for one frame. Everything it touches is a port handed in, so a
 * userscript's contact with its browser is stated in the entry and this is testable without one.
 */

import { assert } from "@std/assert/assert";
import * as errors from "#/libs/errors.ts";
import type { DecoderTables } from "#/src/core/fight-decoder.ts";
import { composeFightView, type SessionOptions } from "#/src/core/fight-session.ts";
import type { FightTurnTables } from "#/src/core/fight-turns.ts";
import { COURSE_FIGURE } from "#/src/core/fight-statistics.ts";
import type { KeyValueStore, StoreUnavailable } from "#/src/ports/browser-store.ts";
import {
    MargonemEngineAlreadyWrapped,
    type MargonemEngineBattlePort,
    type MargonemEngineFailure,
    type PayloadListener,
    SearchAbandoned,
    type WrapHandle,
} from "#/src/ports/margonem-engine-battle.ts";
import type { MargonemEngineHeroPort } from "#/src/ports/margonem-engine-hero.ts";
import type { MargonemEnginePlacePort } from "#/src/ports/margonem-engine-place.ts";
import {
    type MargonemEngineTooltipPort,
    ROWS_WRITTEN_MAXIMUM,
} from "#/src/ports/margonem-engine-tooltip.ts";
import type { MargonemClientDictionaryPort } from "#/src/ports/margonem-client-dictionary.ts";
import type { MargonemClientBuildPort } from "#/src/ports/margonem-client-build.ts";
import type {
    BrowserClock,
    BrowserFrameScheduler,
    BrowserIntervalScheduler,
    FrameHandle,
    IntervalHandle,
} from "#/src/ports/browser-time.ts";
import type { BrowserConsolePort } from "#/src/ports/browser-console.ts";
import type { BrowserFileSink } from "#/src/ports/browser-file.ts";
import type { BrowserSurroundingsPort } from "#/src/ports/browser-surroundings.ts";
import type { TooltipTables } from "./carried-tooltip.ts";
import { DEFECT_KIND, type DefectLedger, initDefectLedger } from "./defect-ledger.ts";
import type { RuntimeFailure } from "./failure-fate.ts";
import { writeLiveCallsFile, writeShownFightFile } from "./fight-handover.ts";
import { lookupShownFight } from "./fight-state.ts";
import { initLiveFight, type LiveFight } from "./live-fight.ts";
import { type DetailsMemo, renderFrame } from "./panel-frame.ts";
import {
    deleteWindowSize,
    readDetailsTypeStep,
    readStorageChoice,
    readTypeStep,
    readWindowCollapsed,
    readWindowPosition,
    readWindowSize,
    type SettingFailure,
    STORAGE_DEFAULT,
    writeDetailsTypeStep,
    writeTypeStep,
    writeWindowCollapsed,
    writeWindowPosition,
    writeWindowSize,
} from "./settings.ts";
import { initShelfKeeper, type ShelfKeeper } from "./shelf-keeper.ts";
import { KEPT_MAXIMUM, type KeptFight } from "./shelf.ts";
import {
    DETAILS_TYPE_STEP_DEFAULT,
    PANEL_WINDOW,
    type PanelWindow,
    type StorageChoice,
    TYPE_STEP_DEFAULT,
    type WindowSize,
} from "#/src/ui/panel-choice.ts";
import type { PanelDocument, PanelElement } from "#/src/ui/panel-document.ts";
import type { PanelPlacement, PanelViewport } from "#/src/ui/panel-drag.ts";
import { initPanelView, type PanelView } from "#/src/ui/panel-element.ts";
import { PANEL_INTENT, type PanelIntent } from "#/src/ui/panel-intent.ts";
import {
    COURSE_SHAPE,
    DETAILS_TAB,
    type DetailsChoice,
    DRILL_NONE,
    DRILL_STEP,
    FIRING_END,
    INSPECTED,
    type Inspected,
} from "#/src/ui/panel-details.ts";
import type { PanelUnnamedEnd } from "#/src/ui/panel-content.ts";
import {
    createScreenState,
    type OpenedRungs,
    type ScreenState,
    SIDE_CHOICE,
} from "#/src/ui/panel-screen.ts";
import { ROWS_BESIDE_THE_STATUSES, type TranslateLabel } from "#/src/ui/panel-words.ts";
import { GestureDropped, RegionUndrawn } from "#/src/ui/view-failure.ts";

export interface RuntimePorts {
    clock: BrowserClock;
    frames: BrowserFrameScheduler;
    interval: BrowserIntervalScheduler;
    battle: MargonemEngineBattlePort;
    place: MargonemEnginePlacePort;
    hero: MargonemEngineHeroPort;
    dictionary: MargonemClientDictionaryPort;
    build: MargonemClientBuildPort;
    surroundings: BrowserSurroundingsPort;
    tooltip: MargonemEngineTooltipPort;
    /** Where the panel's own choices are kept, which is never the store the shelf is moved to. */
    settings: KeyValueStore;
    /** A browser that lends no store under that name answers so, and the keeper decides. */
    initShelfStore: (choice: StorageChoice) => KeyValueStore | StoreUnavailable;
    file: BrowserFileSink;
    console: BrowserConsolePort;
    document: PanelDocument;
    mountPanel: (panel: PanelElement) => void | errors.Caught;
    readViewport: () => PanelViewport | null;
}

/** The frozen readings, handed in by whoever holds them: `core/` imports none. */
export interface RuntimeTables {
    decoder: DecoderTables;
    tooltip: TooltipTables;
    details: FightTurnTables;
}

export interface RuntimeOptions {
    /** Which build drew the panel and wrote a file. */
    addOnVersion: string;
    tables: RuntimeTables;
    sessionOptions: SessionOptions;
}

export interface Runtime {
    onIntent(intent: PanelIntent): void;
    /** Stops looking, takes the wrap off and cancels the frame asked for. */
    deinit(): undefined | MargonemEngineFailure;
}

interface RuntimeState {
    ports: RuntimePorts;
    options: RuntimeOptions;
    defects: DefectLedger;
    screen: ScreenState;
    keeper: ShelfKeeper;
    live: LiveFight;
    view: PanelView;
    translate: TranslateLabel;
    search: MargonemEngineSearch | null;
    wrap: WrapHandle | null;
    /** How many of the failures the wrap counted a frame has already marked. */
    wrapFailuresMarked: number;
    frame: FrameHandle | null;
    isStale: boolean;
    hasFrameRefused: boolean;
    isMounted: boolean;
    isStoodDown: boolean;
    detailsMemo: DetailsMemo;
}

/** How a search ends, and the one thing it says on the way. Each is said once. */
export interface SearchReport {
    onAttached(wrap: WrapHandle): void;
    /** A MargoMeter already holds the game, so this copy stands down and never counts. */
    onStoodDown(failure: MargonemEngineFailure): void;
    /** The game is here and its method is not, when the looking stops (`docs/design.md` §10.1). */
    onRefused(failure: MargonemEngineFailure): void;
    onAbandoned(failure: MargonemEngineFailure): void;
    /** A look that failed, the first time one does. The looking goes on to its bound. */
    onLookFailed(failure: errors.Caught): void;
}

export interface MargonemEngineSearchOptions {
    battle: MargonemEngineBattlePort;
    interval: BrowserIntervalScheduler;
    listener: PayloadListener;
    report: SearchReport;
    /** Where a report that breaks and a timer that will not stop are said, once each. */
    console: BrowserConsolePort;
}

export interface MargonemEngineSearch {
    /** Stops looking. A wrap already on stays on: taking it off is the wrap's own `detach`. */
    stop(): void;
    isDone(): boolean;
}

interface Search {
    looks: number;
    isDone: boolean;
    hasFailed: boolean;
    hasReportFailed: boolean;
    handle: IntervalHandle | null;
    console: BrowserConsolePort;
}

const LOOK_EVERY_MILLISECONDS = 250;
/**
 * `develop`'s bound (`develop ADR 0043`), and a choice rather than a measurement: no recording says
 * how long the game takes to start.
 */
export const LOOKS_MAXIMUM = 240;

export function initRuntime(ports: RuntimePorts, options: RuntimeOptions): Runtime {
    assert(options.addOnVersion.length > 0, "a runtime names the build it runs");
    const statusBitsCount = options.tables.tooltip.statusBits.length;
    // One bound in two layers, which is the one place both are in reach (`docs/design.md` §4).
    assert(
        statusBitsCount + ROWS_BESIDE_THE_STATUSES <= ROWS_WRITTEN_MAXIMUM,
        "every row a fighter can be given fits the block the tooltip writer takes",
    );
    const defects = initDefectLedger({ console: ports.console });
    const storageChoice = recoverSetting(
        defects,
        readStorageChoice(ports.settings),
        STORAGE_DEFAULT,
    );
    const keeper = initShelfKeeper({
        settings: ports.settings,
        initShelfStore: ports.initShelfStore,
        choice: storageChoice,
        tables: options.tables.decoder,
        sessionOptions: options.sessionOptions,
        defects,
    });
    const screen = createScreenState(
        readFoldSetting(ports, defects, PANEL_WINDOW.meter),
        readFoldSetting(ports, defects, PANEL_WINDOW.helper),
        recoverSetting(defects, readTypeStep(ports.settings), TYPE_STEP_DEFAULT),
        recoverSetting(defects, readDetailsTypeStep(ports.settings), DETAILS_TYPE_STEP_DEFAULT),
        {
            meter: readSizeSetting(ports, defects, PANEL_WINDOW.meter),
            helper: readSizeSetting(ports, defects, PANEL_WINDOW.helper),
        },
    );
    // The raw key is the mark where the client cannot be asked (`develop ADR 0024`).
    const translateLabel: TranslateLabel = (id, category) => {
        assert(id.length > 0, "a label is asked for by an id the panel named");
        const label = ports.dictionary.readLabel(id, category);
        if (label instanceof Error) return null;
        assert(label.length > 0, "a label the client answered says something");
        return label;
    };
    let state: RuntimeState;
    // Build the state, and start looking for the engine.
    {
        // The closures below are called by the game and the reader, never while this block runs,
        // but for the view's `onFailure`, which the view calls while it is being built.
        const { live: liveFight, listener } = initLiveFight({
            battle: ports.battle,
            clock: ports.clock,
            place: ports.place,
            hero: ports.hero,
            build: ports.build,
            tables: options.tables.decoder,
            sessionOptions: options.sessionOptions,
            defects,
            keeper,
            // ⚠️ **A row left open would find somebody in the next fight**: a party keeps its ids
            // from one fight to the next, ten of them shared between
            // `captures/2026-08-15-tempest-grupa-vs-hildur-1` and `-2`, read 2026-08-31.
            onFightOpened: () => {
                // Put the panel back on its ranking, for a reader on the live fight alone.
                if (screen.chosenFightOpenedAt !== null) return;
                resetOpenedRungs(screen);
            },
            onFightKept: () => resetScreenFightDropped(screen, keeper.getFights()),
            markStale: () => markStale(state),
        });
        // The view reports a window it cannot place while it is being built, before `state` exists.
        let builtState: RuntimeState | null = null;
        const view = initPanelView(ports.document, {
            addOnVersion: options.addOnVersion,
            typeStep: screen.typeStep,
            detailsTypeStep: screen.detailsTypeStep,
            onIntent: (intent) => onRuntimeIntent(state, intent),
            // Count the failure the view met. One met outside a frame — a gesture dropped, a card
            // that would not draw under a pointer — asks for the frame that says it, or a reader
            // who only hovers never sees the line.
            onFailure: (failure) => {
                if (failure instanceof RegionUndrawn) {
                    defects.add({ kind: DEFECT_KIND.region, region: failure.region, failure });
                } else if (failure instanceof GestureDropped) {
                    defects.add({ kind: DEFECT_KIND.gesture, region: null, failure });
                } else {
                    defects.add({ kind: DEFECT_KIND.mount, region: null, failure });
                }
                // Met while the runtime is still being stood up: the first frame says it. Inside a
                // frame the view's report collects instead, so nothing arrives here while one is
                // drawing.
                if (builtState === null) return;
                markStale(builtState);
            },
            meterPlacement: readPlacementSetting(ports, defects, PANEL_WINDOW.meter, screen),
            helperPlacement: readPlacementSetting(ports, defects, PANEL_WINDOW.helper, screen),
            translate: translateLabel,
        });
        assert(
            keeper.getFights().length <= KEPT_MAXIMUM,
            "the shelf opened stays inside its bound",
        );
        state = {
            ports,
            options,
            defects,
            keeper,
            screen,
            translate: translateLabel,
            live: liveFight,
            view,
            search: null,
            wrap: null,
            wrapFailuresMarked: 0,
            frame: null,
            isStale: false,
            hasFrameRefused: false,
            isMounted: false,
            isStoodDown: false,
            detailsMemo: {
                choice: null,
                fightState: null,
                drawn: null,
                walk: null,
                tally: null,
                live: null,
            },
        };
        builtState = state;
        state.search = initMargonemEngineSearch({
            battle: ports.battle,
            interval: ports.interval,
            listener,
            report: {
                onAttached: (wrap) => {
                    state.wrap = wrap;
                    markPanelDue(state);
                },
                onStoodDown: (failure) => {
                    state.isStoodDown = true;
                    ports.console.writeBrandedLine(failure.name, failure);
                },
                onRefused: (failure) => onMargonemEngineSearchFailed(state, failure),
                onAbandoned: (failure) => onMargonemEngineSearchFailed(state, failure),
                onLookFailed: (failure) => ports.console.writeBrandedLine(failure.name, failure),
            },
            console: ports.console,
        });
    }
    return {
        onIntent: (intent) => onRuntimeIntent(state, intent),
        deinit: () => {
            state.search?.stop();
            // A cancel the page refuses is said on the console, once: the frame is let go of here.
            const cancelled = state.frame?.cancel();
            state.frame = null;
            if (cancelled instanceof Error) {
                ports.console.writeBrandedLine(cancelled.name, cancelled);
            }
            state.isStoodDown = true;
            if (state.search !== null) {
                assert(state.search.isDone(), "a stopped add-on looks no further");
            }
            const wrap = state.wrap;
            state.wrap = null;
            if (wrap === null) return undefined;
            return wrap.detach();
        },
    };
}

/** Nothing open on the screen: no row, no end left out, no pair and no part of a figure. */
function resetOpenedRungs(rungs: OpenedRungs): void {
    rungs.openedCombatantId = null;
    rungs.openUnnamedEnd = null;
    rungs.pairCombatantId = null;
    rungs.openPart = null;
}

/**
 * A kept fight chosen and no longer kept is no fight to stand on: the panel goes back to the live
 * one, or the newest kept, and closes what was opened in the fight that went.
 */
function resetScreenFightDropped(screen: ScreenState, fights: readonly KeptFight[]): void {
    assert(fights.length <= KEPT_MAXIMUM, "a shelf looked through is inside its bound");
    const chosenFightOpenedAt = screen.chosenFightOpenedAt;
    if (chosenFightOpenedAt === null) return;
    if (fights.some((keptFight) => keptFight.openedAt === chosenFightOpenedAt)) return;
    screen.chosenFightOpenedAt = null;
    resetOpenedRungs(screen);
}

/** A value the reader stored that does not read back costs that value, and says so. */
function recoverSetting<Value>(
    defects: DefectLedger,
    storedSetting: Value | SettingFailure,
    fallback: Value,
): Value {
    if (!(storedSetting instanceof Error)) return storedSetting;
    defects.add({ kind: DEFECT_KIND.kept, region: null, failure: storedSetting });
    return fallback;
}

function readFoldSetting(
    ports: RuntimePorts,
    defects: DefectLedger,
    panelWindow: PanelWindow,
): boolean {
    return recoverSetting(defects, readWindowCollapsed(ports.settings, panelWindow), false);
}

function readSizeSetting(
    ports: RuntimePorts,
    defects: DefectLedger,
    panelWindow: PanelWindow,
): WindowSize | null {
    const size = recoverSetting(defects, readWindowSize(ports.settings, panelWindow), null);
    if (size !== null) {
        assert(size.width > 0, "a window is put back at a width it can stand at");
        assert(size.height > 0, "and a height");
    }
    return size;
}

/** The first mark asks for a frame; a page lending none draws at once (`docs/design.md` §10.4). */
function markStale(state: RuntimeState): void {
    if (state.isStoodDown) return;
    if (state.isStale) return;
    state.isStale = true;
    const requested = state.ports.frames.requestFrame(
        () => onFrame(state),
        (failure) => state.defects.add({ kind: DEFECT_KIND.region, region: null, failure }),
    );
    if (!(requested instanceof Error)) {
        state.frame = requested;
        return;
    }
    if (!state.hasFrameRefused) {
        state.hasFrameRefused = true;
        state.defects.add({ kind: DEFECT_KIND.region, region: null, failure: requested });
    }
    assert(state.frame === null, "a draw without a frame holds none it asked for");
    onFrame(state);
}

/**
 * The only drawing, and the panel goes up at the first one: no frame is asked for before the wrap
 * is on or the game is given up on. A panel the page will not take is tried again at the next.
 */
function onFrame(state: RuntimeState): void {
    assert(state.isStale, "a frame falls only where one was asked for");
    state.isStale = false;
    state.frame = null;
    // A frame whose cancel the page refused falls on a copy that stood down, and finds nothing.
    if (state.isStoodDown) return;
    // Mark what escaped the payload's own guards into the wrap: one defect a frame that finds more.
    if (state.wrap !== null) {
        const escaped = state.wrap.getFailureCount();
        assert(
            escaped >= state.wrapFailuresMarked,
            "a wrap's count of failures never runs backwards",
        );
        if (escaped > state.wrapFailuresMarked) {
            const failure = state.wrap.getFirstFailure();
            assert(failure !== null, "a wrap that counted a failure kept the first of them");
            state.defects.add({ kind: DEFECT_KIND.reading, region: null, failure });
            state.wrapFailuresMarked = escaped;
        }
    }
    renderFrame({
        screen: state.screen,
        keeper: state.keeper,
        live: state.live,
        defects: state.defects,
        view: state.view,
        clock: state.ports.clock,
        tooltip: state.ports.tooltip,
        tables: state.options.tables.tooltip,
        translate: state.translate,
        world: state.ports.surroundings.readWorld(),
        detailsTables: state.options.tables.details,
        detailsMemo: state.detailsMemo,
        decoderTables: state.options.tables.decoder,
        sessionOptions: state.options.sessionOptions,
    });
    assert(!state.isStale, "a frame asks for no second frame of its own");
    if (state.isMounted) return;
    const mounted = state.ports.mountPanel(state.view.element);
    if (mounted instanceof Error) {
        state.defects.add({ kind: DEFECT_KIND.mount, region: null, failure: mounted });
    } else state.isMounted = true;
}

function onRuntimeIntent(state: RuntimeState, intent: PanelIntent): void {
    // A panel left on the page by a copy that was stopped answers no press.
    if (state.isStoodDown) return;
    let shouldDraw: boolean;
    // Execute the intent as one operation (`docs/design.md` §10.3), marking a failure where met.
    switch (intent.kind) {
        case PANEL_INTENT.saveFile: {
            // Everything under a file reaches `core/`, whose assertion costs the file alone.
            let isTallied = false;
            const saved = errors.attempt(() => {
                // The release of the file lands on the browser's clock after this has
                // returned, so its failure is handed the same mark by the sink.
                const { screen, keeper, live: liveFight, defects } = state;
                const shownFight = lookupShownFight(
                    composeFightView(liveFight.session),
                    screen.chosenFightOpenedAt,
                    keeper.getFights(),
                    keeper.getKeptFightStates(),
                );
                isTallied = true;
                if (shownFight !== null) {
                    const applied = shownFight.fightState.view.payloadsApplied;
                    assert(applied > 0, "a fight handed over was read from something");
                }
                const ports = { ...state.ports, addOnVersion: state.options.addOnVersion };
                const written = writeShownFightFile(shownFight, liveFight, ports, (failure) => {
                    addFileDefect(defects, failure);
                });
                if (written instanceof Error) addFileDefect(defects, written);
            });
            if (saved instanceof Error) {
                addFileDefect(state.defects, saved);
                if (!isTallied) writeLiveCallsFallback(state);
            }
            shouldDraw = executeScreenIntent(state.screen, intent);
            break;
        }
        // A store that made room can drop the fight on screen, on a pin as on a move.
        case PANEL_INTENT.pin:
            state.keeper.pin(intent.openedAt);
            resetScreenFightDropped(state.screen, state.keeper.getFights());
            shouldDraw = true;
            break;
        // A row released after a fight ending pushed it off the shelf moves nothing, as a pin on
        // it does: the frame that fight asked for already shows the shelf as it is.
        case PANEL_INTENT.showKept: {
            const openedAt = intent.openedAt;
            if (!state.keeper.getFights().some((keptFight) => keptFight.openedAt === openedAt)) {
                shouldDraw = false;
                break;
            }
            shouldDraw = executeScreenIntent(state.screen, intent);
            break;
        }
        // The same for the details window: a fight pushed off the shelf has nothing to open, and
        // the live fight opens it while it is the one going on (ADR 0075).
        case PANEL_INTENT.openDetails: {
            const openedAt = intent.openedAt;
            const isKept = state.keeper.getFights().some((keptFight) =>
                keptFight.openedAt === openedAt
            );
            if (!isKept) {
                if (openedAt !== state.live.openedAt) {
                    shouldDraw = false;
                    break;
                }
            }
            shouldDraw = executeScreenIntent(state.screen, intent);
            break;
        }
        case PANEL_INTENT.storage:
            state.keeper.moveShelf(intent.choice);
            resetScreenFightDropped(state.screen, state.keeper.getFights());
            shouldDraw = true;
            break;
        // Once per drag rather than once per frame, and no frame: the panel already stands
        // there. A refusal is an answer: the reader's choice stands, and only the next visit
        // is the poorer for it, as `develop` has it.
        case PANEL_INTENT.move:
            void writeWindowPosition(state.ports.settings, intent.window, intent.position);
            shouldDraw = false;
            break;
        // Once per release, as a move is, and for the same reason no frame, but where the
        // options stand open: they say which window is sized, and would otherwise say it wrong.
        case PANEL_INTENT.resize: {
            const hasMoved = executeScreenIntent(state.screen, intent);
            void writeWindowSize(state.ports.settings, intent.window, intent.size);
            assert(
                state.screen.windowSizes[intent.window] === intent.size,
                "a window sized is the size the frames to come draw it",
            );
            shouldDraw = hasMoved;
            break;
        }
        case PANEL_INTENT.resetSize: {
            const hasMoved = executeScreenIntent(state.screen, intent);
            if (hasMoved) void deleteWindowSize(state.ports.settings, intent.window);
            shouldDraw = hasMoved;
            break;
        }
        case PANEL_INTENT.typeStep: {
            const hasMoved = executeScreenIntent(state.screen, intent);
            if (hasMoved) void writeTypeStep(state.ports.settings, state.screen.typeStep);
            shouldDraw = hasMoved;
            break;
        }
        case PANEL_INTENT.detailsTypeStep: {
            const hasMoved = executeScreenIntent(state.screen, intent);
            if (hasMoved) {
                void writeDetailsTypeStep(state.ports.settings, state.screen.detailsTypeStep);
            }
            shouldDraw = hasMoved;
            break;
        }
        case PANEL_INTENT.fold: {
            const hasMoved = executeScreenIntent(state.screen, intent);
            const isCollapsed = intent.window === PANEL_WINDOW.meter
                ? state.screen.isMeterCollapsed
                : state.screen.isHelperCollapsed;
            void writeWindowCollapsed(state.ports.settings, intent.window, isCollapsed);
            assert(hasMoved, "a fold always moves the window it names");
            shouldDraw = hasMoved;
            break;
        }
        default:
            shouldDraw = executeScreenIntent(state.screen, intent);
            break;
    }
    if (shouldDraw) markStale(state);
}

/**
 * A live fight whose figures will not tally is handed over as its calls alone, with no report: the
 * fight a file is most needed of. A kept fight chosen on screen is not the live one, so it has none.
 */
function writeLiveCallsFallback(state: RuntimeState): void {
    const { screen, live: liveFight, defects } = state;
    if (screen.chosenFightOpenedAt !== null) return;
    if (liveFight.capture.calls.length === 0) return;
    const ports = { ...state.ports, addOnVersion: state.options.addOnVersion };
    const written = errors.attempt(() =>
        writeLiveCallsFile(liveFight, ports, (failure) => {
            addFileDefect(defects, failure);
        })
    );
    if (written instanceof Error) addFileDefect(defects, written);
}

function addFileDefect(defects: DefectLedger, failure: RuntimeFailure): void {
    defects.add({ kind: DEFECT_KIND.file, region: null, failure });
}

function readPlacementSetting(
    ports: RuntimePorts,
    defects: DefectLedger,
    panelWindow: PanelWindow,
    screen: ScreenState,
): PanelPlacement {
    const position = recoverSetting(
        defects,
        readWindowPosition(ports.settings, panelWindow),
        null,
    );
    if (position !== null) {
        assert(Number.isSafeInteger(position.left), "a window is put back at a whole column");
        assert(Number.isSafeInteger(position.top), "and a whole row");
    }
    return { position, size: screen.windowSizes[panelWindow], readViewport: ports.readViewport };
}

function markPanelDue(state: RuntimeState): void {
    assert(!state.isStoodDown, "a copy that stood down puts no panel up");
    markStale(state);
}

function onMargonemEngineSearchFailed(state: RuntimeState, failure: MargonemEngineFailure): void {
    assert(
        !(failure instanceof MargonemEngineAlreadyWrapped),
        "a copy that stands down shows nothing",
    );
    assert(state.wrap === null, "and one holding the game is not looking for it");
    state.defects.add({ kind: DEFECT_KIND.engine, region: null, failure });
    markPanelDue(state);
}

/**
 * Getting the wrap onto the game (§10.1). The engine builds one battle as it starts, and a
 * userscript may arrive on either side of that: so this looks, keeps looking, and stops when it
 * finds one or when the game plainly is not coming. A search with no end is something the page
 * pays for forever. Production build `DHSqC3Uh`, fetched 2026-10-06, writes an engine's `battle`
 * in one place, its start: `this.battle=new Battle,this.battle.init()`.
 */
export function initMargonemEngineSearch(
    options: MargonemEngineSearchOptions,
): MargonemEngineSearch {
    const { battle: battlePort, interval, listener, report } = options;
    const search: Search = {
        looks: 0,
        isDone: false,
        hasFailed: false,
        hasReportFailed: false,
        handle: null,
        console: options.console,
    };
    const onLookFailure = (failure: errors.Caught): void => {
        executeLookFailed(search, report, failure);
    };
    // ⚠️ The first look runs on the stack that started the add-on, where only the game's own page
    // stands above it; every look after it runs in the browser's timer. One guard for both.
    const firstLook = errors.attempt(() => executeSearchLook(search, battlePort, listener, report));
    if (firstLook instanceof Error) onLookFailure(firstLook);
    if (!search.isDone) {
        const started = interval.every(
            () => executeSearchLook(search, battlePort, listener, report),
            LOOK_EVERY_MILLISECONDS,
            onLookFailure,
        );
        if (started instanceof Error) {
            // A timer that will not start leaves no look to come: the search ends here, and says so.
            deinitSearchTimer(search);
            const abandoned = new SearchAbandoned(search.looks, LOOKS_MAXIMUM, started);
            executeSearchReport(search, () => report.onAbandoned(abandoned));
        } else search.handle = started;
    }
    return {
        stop: () => deinitSearchTimer(search),
        isDone: () => search.isDone,
    };
}

/** A look that failed is still a look, so the search runs out where one finding nothing does. */
function executeLookFailed(
    search: Search,
    report: SearchReport,
    failure: errors.Caught,
): void {
    if (!search.hasFailed) {
        search.hasFailed = true;
        executeSearchReport(search, () => report.onLookFailed(failure));
    }
    executeSearchBound(search, report);
}

/**
 * ⚠️ The report is ours and may break. Broken inside a look it would read as the look failing,
 * which is said once, so a later look that failed would go unsaid; broken on the stack that started
 * the add-on it would stand the add-on down. So each call is guarded here, and the console is the
 * mark, the first time.
 */
function executeSearchReport(search: Search, reportCall: () => void): void {
    const reported = errors.attempt(reportCall);
    if (!(reported instanceof Error)) return;
    if (search.hasReportFailed) return;
    search.hasReportFailed = true;
    search.console.writeBrandedLine(reported.name, reported);
}

function executeSearchBound(search: Search, report: SearchReport): void {
    if (search.looks < LOOKS_MAXIMUM) return;
    if (search.isDone) return;
    deinitSearchTimer(search);
    const abandoned = new SearchAbandoned(search.looks, LOOKS_MAXIMUM, null);
    executeSearchReport(search, () => report.onAbandoned(abandoned));
}

/**
 * ⚠️ The clock is the page's, and a cancel it refuses leaves a search that is done and a timer that
 * finds it done at every tick. The console says so: the handle is let go of before the cancel, so
 * a search says it once.
 */
function deinitSearchTimer(search: Search): void {
    search.isDone = true;
    const handle = search.handle;
    search.handle = null;
    if (handle === null) return;
    const cancelled = handle.cancel();
    if (cancelled instanceof Error) search.console.writeBrandedLine(cancelled.name, cancelled);
}

function executeSearchLook(
    search: Search,
    battlePort: MargonemEngineBattlePort,
    listener: PayloadListener,
    report: SearchReport,
): void {
    if (search.isDone) return;
    search.looks += 1;
    assert(search.looks <= LOOKS_MAXIMUM, "the search stays inside its stated bound");
    const battle = battlePort.readBattle();
    if (battle instanceof Error) {
        if (battle instanceof errors.Caught) executeLookFailed(search, report, battle);
        else executeSearchBound(search, report);
        return;
    }
    const wrapped = battle.wrap(listener);
    if (!(wrapped instanceof Error)) {
        deinitSearchTimer(search);
        executeSearchReport(search, () => report.onAttached(wrapped));
        return;
    }
    if (wrapped instanceof MargonemEngineAlreadyWrapped) {
        deinitSearchTimer(search);
        executeSearchReport(search, () => report.onStoodDown(wrapped));
        return;
    }
    // The game is here and its method is gone, or will not hold the wrap. The looking ends where a
    // search finding nothing ends, and the refusal is said there: the game was there, so it was
    // not abandoned.
    if (search.looks < LOOKS_MAXIMUM) return;
    deinitSearchTimer(search);
    executeSearchReport(search, () => report.onRefused(wrapped));
}

/**
 * Where an intent leaves the panel's screen (`docs/design.md` §10.3): which list, which side, which
 * row and which rung under it. Pure moves over the screen state; the shelf, the settings and the
 * file are the runtime's. False for an intent that moves nothing, so it costs no frame.
 */
export function executeScreenIntent(screen: ScreenState, intent: PanelIntent): boolean {
    let hasMoved: boolean;
    // Move the screen by the intent, one step.
    {
        switch (intent.kind) {
            case PANEL_INTENT.metric:
                // Keep the person, on every screen, and close what names one direction or noun.
                {
                    const metric = intent.metric;
                    screen.metric = metric;
                    screen.isOnShelf = false;
                    screen.isOnOptions = false;
                    removeOpenedUnderPerson(screen);
                    hasMoved = true;
                }
                break;
            case PANEL_INTENT.side:
                // Close everything opened, since a side decides who is on the list.
                {
                    const side = intent.side;
                    screen.side = side;
                    screen.isOnShelf = false;
                    screen.isOnOptions = false;
                    resetOpenedRungs(screen);
                    hasMoved = true;
                }
                break;
            case PANEL_INTENT.openRow:
                addOpenedRow(screen, intent.combatantId);
                hasMoved = true;
                break;
            case PANEL_INTENT.openUnnamed:
                addOpenedUnnamed(screen, intent.end);
                hasMoved = true;
                break;
            case PANEL_INTENT.openPart:
                screen.openPart = intent.part;
                hasMoved = true;
                break;
            // One rung at a time. False where there was none to leave: the gesture is the whole
            // panel's, so a press on the ranking would otherwise redraw it for nothing.
            case PANEL_INTENT.close:
                if (screen.isOnOptions) {
                    screen.isOnOptions = false;
                    hasMoved = true;
                    break;
                }
                if (screen.isOnShelf) {
                    screen.isOnShelf = false;
                    hasMoved = true;
                    break;
                }
                hasMoved = removeOpenedRung(screen);
                break;
            case PANEL_INTENT.fold:
                if (intent.window === PANEL_WINDOW.meter) {
                    screen.isMeterCollapsed = !screen.isMeterCollapsed;
                } else screen.isHelperCollapsed = !screen.isHelperCollapsed;
                hasMoved = true;
                break;
            case PANEL_INTENT.shelf:
                screen.isOnShelf = !screen.isOnShelf;
                screen.isOnOptions = false;
                hasMoved = true;
                break;
            case PANEL_INTENT.options:
                screen.isOnOptions = !screen.isOnOptions;
                screen.isOnShelf = false;
                hasMoved = true;
                break;
            case PANEL_INTENT.showKept:
                setScreenFight(screen, intent.openedAt);
                hasMoved = true;
                break;
            case PANEL_INTENT.showLive:
                setScreenFight(screen, null);
                hasMoved = true;
                break;
            // A save moves nothing, and asks for a frame all the same: the defect it can leave is
            // said on the panel, and the shelf between fights has no payload coming to draw it.
            case PANEL_INTENT.saveFile:
                hasMoved = true;
                break;
            // The same size asked for again moves nothing, and a frame for it would redraw nothing.
            case PANEL_INTENT.typeStep:
                if (screen.typeStep === intent.step) {
                    hasMoved = false;
                    break;
                }
                screen.typeStep = intent.step;
                hasMoved = true;
                break;
            // Kept for the frames to come, and no frame now unless the options stand open: the
            // window already stands that size, and the options are the one place that says which is
            // sized.
            case PANEL_INTENT.resize:
                screen.windowSizes = { ...screen.windowSizes, [intent.window]: intent.size };
                hasMoved = screen.isOnOptions;
                break;
            case PANEL_INTENT.resetSize:
                if (screen.windowSizes[intent.window] === null) {
                    hasMoved = false;
                    break;
                }
                screen.windowSizes = { ...screen.windowSizes, [intent.window]: null };
                hasMoved = true;
                break;
            case PANEL_INTENT.move:
            case PANEL_INTENT.storage:
            case PANEL_INTENT.pin:
                hasMoved = false;
                break;
            case PANEL_INTENT.openDetails:
                assert(Number.isSafeInteger(intent.openedAt), "a fight is opened by a moment");
                // What opened a fight's details closes them, over that fight alone (ADR 0076).
                if (screen.details?.openedAt === intent.openedAt) {
                    screen.details = null;
                    hasMoved = true;
                    break;
                }
                screen.details = {
                    openedAt: intent.openedAt,
                    tab: DETAILS_TAB.ranking,
                    side: SIDE_CHOICE.everyone,
                    turnIndex: null,
                    inspected: null,
                    combatantId: null,
                    skillName: null,
                    figure: COURSE_FIGURE.damageDealt,
                    courseShape: COURSE_SHAPE.turns,
                    isSplit: false,
                    drill: DRILL_NONE,
                    giverScope: SIDE_CHOICE.everyone,
                    receiverScope: SIDE_CHOICE.everyone,
                    isOnOptions: false,
                };
                hasMoved = true;
                break;
            case PANEL_INTENT.closeDetails:
                hasMoved = screen.details !== null;
                screen.details = null;
                break;
            default:
                hasMoved = executeDetailsIntent(screen, intent);
                break;
        }
    }
    verifyScreenState(screen);
    return hasMoved;
}

/**
 * Open the row, or under an opened one the rung under it: never a toggle. An opened row covers the
 * ranking it was opened on, so a press inside it is a pair, or that person's share of what nobody
 * was named for under a pinned row. A refused press leaves the rungs as they stood (**A7**).
 */
function addOpenedRow(rungs: OpenedRungs, combatantId: number): void {
    assert(Number.isSafeInteger(combatantId), "a row is opened by the game's own id");
    if (rungs.openedCombatantId !== null) {
        assert(
            rungs.openUnnamedEnd === null,
            "a person's end left out is not a pair with somebody",
        );
        rungs.pairCombatantId = combatantId;
    } else if (rungs.openUnnamedEnd !== null) {
        rungs.pairCombatantId = combatantId;
    } else rungs.openedCombatantId = combatantId;
}

/** Open the end left out: the rung under an opened person, or the pinned row. */
function addOpenedUnnamed(rungs: OpenedRungs, end: PanelUnnamedEnd): void {
    assert(rungs.pairCombatantId === null, "an end left out is pressed from the level over it");
    assert(rungs.openPart === null, "and never from a part's level");
    rungs.openUnnamedEnd = end;
}

/** Keep the person open, and close what stands under them, which names one figure. */
function removeOpenedUnderPerson(rungs: OpenedRungs): void {
    rungs.pairCombatantId = null;
    rungs.openPart = null;
    rungs.openUnnamedEnd = null;
}

/** One rung up. False where there was none to leave, which asks for no frame. */
function removeOpenedRung(rungs: OpenedRungs): boolean {
    if (rungs.openPart !== null) {
        rungs.openPart = null;
        return true;
    }
    if (rungs.pairCombatantId !== null) {
        rungs.pairCombatantId = null;
        return true;
    }
    // The end a person left out is the rung under their figure, so it closes before they do.
    if (rungs.openedCombatantId !== null) {
        if (rungs.openUnnamedEnd !== null) rungs.openUnnamedEnd = null;
        else rungs.openedCombatantId = null;
        return true;
    }
    if (rungs.openUnnamedEnd === null) return false;
    rungs.openUnnamedEnd = null;
    return true;
}

/**
 * A choice made inside the details window, which moves nothing where no window stands: a release
 * landing after the window closed under it.
 */
function executeDetailsIntent(screen: ScreenState, intent: PanelIntent): boolean {
    const details = screen.details;
    if (details === null) return false;
    switch (intent.kind) {
        // A tab pressed over the window's options is the tab, as a screen pressed over the panel's.
        case PANEL_INTENT.detailsTab:
            screen.details = { ...details, tab: intent.tab, isOnOptions: false };
            return true;
        case PANEL_INTENT.detailsOptions:
            screen.details = { ...details, isOnOptions: !details.isOnOptions };
            return true;
        // The same step asked for again is no choice, and one the window followed becomes its own.
        // ⚠️ The window is presented again even where its step did not move: the step it followed,
        // chosen, draws the same sheet, and only a new choice takes its options' note away.
        case PANEL_INTENT.detailsTypeStep:
            if (screen.detailsTypeStep === intent.step) return false;
            screen.detailsTypeStep = intent.step;
            screen.details = { ...details };
            return true;
        case PANEL_INTENT.detailsSide: {
            // A side decides who is on the list, so nothing entered under it stands.
            const drill = { ...details.drill };
            resetOpenedRungs(drill);
            screen.details = { ...details, side: intent.side, drill };
            return true;
        }
        case PANEL_INTENT.pinTurn:
            assert(intent.turnIndex >= 0, "a turn is pinned by its place in the record, from none");
            screen.details = { ...details, turnIndex: intent.turnIndex, inspected: null };
            return true;
        case PANEL_INTENT.choosePerson:
            screen.details = {
                ...details,
                tab: DETAILS_TAB.person,
                combatantId: intent.combatantId,
                inspected: { kind: INSPECTED.person, combatantId: intent.combatantId },
            };
            return true;
        case PANEL_INTENT.detailsFigure: {
            // Keep the person, as a screen of the panel does, and close what names one figure.
            const drill = { ...details.drill };
            removeOpenedUnderPerson(drill);
            screen.details = { ...details, figure: intent.figure, drill };
            return true;
        }
        case PANEL_INTENT.detailsDrill: {
            // Enter the row pressed, and centre the window on whoever it is.
            const step = intent.step;
            const drill = { ...details.drill };
            let inspected = details.inspected;
            if (step.kind === DRILL_STEP.row) {
                addOpenedRow(drill, step.combatantId);
                inspected = { kind: INSPECTED.person, combatantId: step.combatantId };
            } else if (step.kind === DRILL_STEP.unnamed) {
                // Nobody stands behind an end left out, so the window lets go of its centre.
                addOpenedUnnamed(drill, step.end);
                if (drill.openedCombatantId === null) inspected = null;
            } else drill.openPart = step.part;
            screen.details = { ...details, drill, inspected };
            return true;
        }
        case PANEL_INTENT.detailsBack: {
            const drill = { ...details.drill };
            const hasMoved = removeOpenedRung(drill);
            screen.details = { ...details, drill };
            return hasMoved;
        }
        case PANEL_INTENT.detailsScope:
            screen.details = intent.end === FIRING_END.giver
                ? { ...details, giverScope: intent.scope }
                : { ...details, receiverScope: intent.scope };
            return true;
        case PANEL_INTENT.detailsSplit:
            screen.details = { ...details, isSplit: !details.isSplit };
            return true;
        case PANEL_INTENT.detailsShape:
            screen.details = { ...details, courseShape: intent.shape };
            return true;
        case PANEL_INTENT.inspect: {
            const inspected = intent.inspected;
            // A person pressed a second time lets go of the centre the window stood on.
            if (isPersonInspectedAgain(details, inspected)) {
                screen.details = { ...details, inspected: null };
                return true;
            }
            const skillName = inspected.kind === INSPECTED.skill
                ? inspected.skillName
                : details.skillName;
            screen.details = { ...details, inspected, skillName };
            return true;
        }
        default:
            assert(false, "every intent outside the window is the screen's own");
    }
}

/** Whether the person pressed is the one the inspector already stands on. */
function isPersonInspectedAgain(
    details: Readonly<DetailsChoice>,
    inspected: Readonly<Inspected>,
): boolean {
    if (inspected.kind !== INSPECTED.person) return false;
    if (details.inspected?.kind !== INSPECTED.person) return false;
    return details.inspected.combatantId === inspected.combatantId;
}

/**
 * The two covers never stand open together: each one's control closes the other. An end left out
 * beside an opened person is a rung of its own, so neither a pair nor a part stands beside it.
 */
function verifyScreenState(screen: ScreenState): void {
    if (screen.isOnOptions) assert(!screen.isOnShelf, "the options and the shelf are one cover");
    verifyOpenedRungs(screen);
    if (screen.details !== null) verifyOpenedRungs(screen.details.drill);
}

function verifyOpenedRungs(rungs: Readonly<OpenedRungs>): void {
    if (rungs.openedCombatantId === null) return;
    if (rungs.openUnnamedEnd === null) return;
    assert(rungs.pairCombatantId === null, "a person's end left out is not a pair with somebody");
    assert(rungs.openPart === null, "and no part of their figure is open under it");
}

function setScreenFight(screen: ScreenState, openedAt: number | null): void {
    if (openedAt !== null) assert(Number.isSafeInteger(openedAt), "a fight is chosen by a moment");
    screen.chosenFightOpenedAt = openedAt;
    screen.isOnShelf = false;
    screen.isOnOptions = false;
    resetOpenedRungs(screen);
}
