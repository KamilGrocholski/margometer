/**
 * What the reader asked for, read off the element they pressed (`docs/design.md` §9), before
 * anything is done about it. `develop` calls it `PanelPress`. The marks a press is read off are
 * spelled here once, for the file that writes them and for the listener that reads them: one
 * attribute per control, so the listener never reads a class.
 */

import { parseInteger } from "#/libs/number-text.ts";
import { isOneOf, type VocabularyWord } from "#/libs/vocabulary.ts";
import {
    PANEL_WINDOW,
    PANEL_WINDOWS,
    type PanelPosition,
    type PanelWindow,
    STORAGE_CHOICES,
    type StorageChoice,
    TYPE_STEPS,
    type TypeStep,
    type WindowSize,
} from "./panel-choice.ts";
import type { PanelTarget } from "./panel-document.ts";
import { COURSE_FIGURES, type CourseFigure } from "#/src/core/fight-statistics.ts";
import {
    COURSE_SHAPES,
    type CourseShape,
    DETAILS_MARK,
    DETAILS_TABS,
    type DetailsTab,
    type DrillStep,
    encodeDrillStep,
    encodeFiringFilter,
    encodeInspected,
    type FiringEnd,
    type FiringScope,
    type Inspected,
    parseDrillStep,
    parseFiringFilter,
    parseInspected,
} from "./panel-details.ts";
import { type OpenedPart, type PanelUnnamedEnd, UNNAMED_ENDS } from "./panel-content.ts";
import {
    composeNameForPart,
    OPENED_PART,
    type PanelMetric,
    type PanelSideChoice,
    SCREEN_ORDER,
    SIDE_CHOICES,
} from "./panel-screen.ts";

export const PANEL_MARK = {
    fold: "data-fold",
    save: "data-save",
    shelf: "data-shelf",
    options: "data-options",
    screen: "data-screen",
    side: "data-side",
    row: "data-row",
    back: "data-back",
    /** One per kind of part, so what a row opens is read off an attribute rather than parsed. */
    skill: "data-skill",
    source: "data-source",
    kind: "data-kind",
    /** The row closing a damage section, which opens onto the other end of those blows. */
    plain: "data-plain",
    fight: "data-fight",
    pin: "data-pin",
    /** Which end a pinned row leaves out, which is the whole of what opening it asks for. */
    unnamed: "data-unnamed",
    storage: "data-storage",
    typeStep: "data-type-step",
    /** Which window a reset gives back to its type, named as `PANEL_WINDOW` names it. */
    resetSize: "data-reset-size",
    /** The helper's own fold: one mark over both would put away the window being watched. */
    helperFold: "data-helper-fold",
    /** The details window's own, spelled where that window is composed (ADR 0058). */
    detailsOpen: DETAILS_MARK.open,
    detailsClose: DETAILS_MARK.close,
    detailsTab: DETAILS_MARK.tab,
    detailsSide: DETAILS_MARK.side,
    detailsTurn: DETAILS_MARK.turn,
    detailsPerson: DETAILS_MARK.person,
    detailsInspect: DETAILS_MARK.inspect,
    detailsFigure: DETAILS_MARK.figure,
    detailsShape: DETAILS_MARK.shape,
    detailsDrill: DETAILS_MARK.drill,
    detailsBack: DETAILS_MARK.back,
    detailsSplit: DETAILS_MARK.split,
    detailsScope: DETAILS_MARK.scope,
    detailsOptions: DETAILS_MARK.options,
    detailsTypeStep: DETAILS_MARK.typeStep,
} as const;
export type PanelMark = VocabularyWord<typeof PANEL_MARK>;

export const PANEL_INTENT = {
    metric: "metric",
    side: "side",
    openRow: "open-row",
    openUnnamed: "open-unnamed",
    openPart: "open-part",
    close: "close",
    fold: "fold",
    move: "move",
    resize: "resize",
    resetSize: "reset-size",
    saveFile: "save-file",
    storage: "storage",
    typeStep: "type-step",
    shelf: "shelf",
    options: "options",
    showKept: "show-kept",
    showLive: "show-live",
    pin: "pin",
    openDetails: "open-details",
    closeDetails: "close-details",
    detailsTab: "details-tab",
    detailsSide: "details-side",
    pinTurn: "pin-turn",
    choosePerson: "choose-person",
    inspect: "inspect",
    detailsFigure: "details-figure",
    detailsShape: "details-shape",
    detailsDrill: "details-drill",
    detailsBack: "details-back",
    detailsSplit: "details-split",
    detailsScope: "details-scope",
    detailsOptions: "details-options",
    detailsTypeStep: "details-type-step",
} as const;

export type PanelIntent =
    | { kind: typeof PANEL_INTENT.metric; metric: PanelMetric }
    | { kind: typeof PANEL_INTENT.side; side: PanelSideChoice }
    | { kind: typeof PANEL_INTENT.openRow; combatantId: number }
    | { kind: typeof PANEL_INTENT.openUnnamed; end: PanelUnnamedEnd }
    | { kind: typeof PANEL_INTENT.openPart; part: OpenedPart }
    | { kind: typeof PANEL_INTENT.close }
    | { kind: typeof PANEL_INTENT.fold; window: PanelWindow }
    | { kind: typeof PANEL_INTENT.move; window: PanelWindow; position: PanelPosition }
    | { kind: typeof PANEL_INTENT.resize; window: PanelWindow; size: WindowSize }
    | { kind: typeof PANEL_INTENT.resetSize; window: PanelWindow }
    | { kind: typeof PANEL_INTENT.saveFile }
    | { kind: typeof PANEL_INTENT.storage; choice: StorageChoice }
    | { kind: typeof PANEL_INTENT.typeStep; step: TypeStep }
    | { kind: typeof PANEL_INTENT.shelf }
    | { kind: typeof PANEL_INTENT.options }
    | { kind: typeof PANEL_INTENT.showKept; openedAt: number }
    | { kind: typeof PANEL_INTENT.showLive }
    | { kind: typeof PANEL_INTENT.pin; openedAt: number }
    | { kind: typeof PANEL_INTENT.openDetails; openedAt: number }
    | { kind: typeof PANEL_INTENT.closeDetails }
    | { kind: typeof PANEL_INTENT.detailsTab; tab: DetailsTab }
    | { kind: typeof PANEL_INTENT.detailsSide; side: PanelSideChoice }
    | { kind: typeof PANEL_INTENT.pinTurn; turnIndex: number }
    | { kind: typeof PANEL_INTENT.choosePerson; combatantId: number }
    | { kind: typeof PANEL_INTENT.inspect; inspected: Inspected }
    | { kind: typeof PANEL_INTENT.detailsFigure; figure: CourseFigure }
    | { kind: typeof PANEL_INTENT.detailsShape; shape: CourseShape }
    | { kind: typeof PANEL_INTENT.detailsDrill; step: DrillStep }
    | { kind: typeof PANEL_INTENT.detailsBack }
    | { kind: typeof PANEL_INTENT.detailsSplit }
    | { kind: typeof PANEL_INTENT.detailsScope; end: FiringEnd; scope: FiringScope }
    | { kind: typeof PANEL_INTENT.detailsOptions }
    | { kind: typeof PANEL_INTENT.detailsTypeStep; step: TypeStep };

/** A mark of ours stating a value nothing of ours writes: a stray, and never the first choice. */
export class MarkValueUnknown extends Error {
    override readonly name = "MarkValueUnknown";
    readonly mark: PanelMark;

    constructor(mark: PanelMark) {
        super();
        this.mark = mark;
    }
}

type IntentReading = PanelIntent | null | MarkValueUnknown;

/** The plain row names nothing, so its mark states the same word and the press reads the key. */
export const PLAIN_MARK = "closing";
/** The shelf's row for the fight going on, which no moment of opening names yet. */
export const LIVE_FIGHT_MARK = "live";

/**
 * The intent a press on `target` states, null where it states none, and a failure where one of
 * our marks states a value we never write. The marks are asked in `develop`'s order.
 */
export function readPanelIntent(target: PanelTarget): IntentReading {
    // A text node or the root itself: nothing to read a mark off, and nothing asked for.
    if (typeof target.getAttribute !== "function") return null;
    // Read what the details window offers: open and close it, and every choice inside it.
    {
        const opened = target.getAttribute(PANEL_MARK.detailsOpen);
        if (opened !== null) {
            const openedAt = parseInteger(opened);
            if (openedAt === null) return new MarkValueUnknown(PANEL_MARK.detailsOpen);
            return { kind: PANEL_INTENT.openDetails, openedAt };
        }
        if (target.getAttribute(PANEL_MARK.detailsClose) !== null) {
            return { kind: PANEL_INTENT.closeDetails };
        }
        const tab = target.getAttribute(PANEL_MARK.detailsTab);
        if (tab !== null) {
            if (!isOneOf(DETAILS_TABS, tab)) return new MarkValueUnknown(PANEL_MARK.detailsTab);
            return { kind: PANEL_INTENT.detailsTab, tab };
        }
        const side = target.getAttribute(PANEL_MARK.detailsSide);
        if (side !== null) {
            if (!isOneOf(SIDE_CHOICES, side)) return new MarkValueUnknown(PANEL_MARK.detailsSide);
            return { kind: PANEL_INTENT.detailsSide, side };
        }
        const turn = target.getAttribute(PANEL_MARK.detailsTurn);
        if (turn !== null) {
            const turnIndex = parseInteger(turn);
            if (turnIndex === null) return new MarkValueUnknown(PANEL_MARK.detailsTurn);
            return { kind: PANEL_INTENT.pinTurn, turnIndex };
        }
        const person = target.getAttribute(PANEL_MARK.detailsPerson);
        if (person !== null) {
            const combatantId = parseInteger(person);
            if (combatantId === null) return new MarkValueUnknown(PANEL_MARK.detailsPerson);
            return { kind: PANEL_INTENT.choosePerson, combatantId };
        }
        const figure = target.getAttribute(PANEL_MARK.detailsFigure);
        if (figure !== null) {
            if (!isOneOf(COURSE_FIGURES, figure)) {
                return new MarkValueUnknown(PANEL_MARK.detailsFigure);
            }
            return { kind: PANEL_INTENT.detailsFigure, figure };
        }
        const shape = target.getAttribute(PANEL_MARK.detailsShape);
        if (shape !== null) {
            if (!isOneOf(COURSE_SHAPES, shape)) {
                return new MarkValueUnknown(PANEL_MARK.detailsShape);
            }
            return { kind: PANEL_INTENT.detailsShape, shape };
        }
        // A row that both enters and is inspected is entered: pointing at it is what inspects.
        const drill = target.getAttribute(PANEL_MARK.detailsDrill);
        if (drill !== null) {
            const step = parseDrillStep(drill);
            if (step === null) return new MarkValueUnknown(PANEL_MARK.detailsDrill);
            return { kind: PANEL_INTENT.detailsDrill, step };
        }
        if (target.getAttribute(PANEL_MARK.detailsBack) !== null) {
            return { kind: PANEL_INTENT.detailsBack };
        }
        if (target.getAttribute(PANEL_MARK.detailsSplit) !== null) {
            return { kind: PANEL_INTENT.detailsSplit };
        }
        const filter = target.getAttribute(PANEL_MARK.detailsScope);
        if (filter !== null) {
            const parsed = parseFiringFilter(filter);
            if (parsed === null) return new MarkValueUnknown(PANEL_MARK.detailsScope);
            return { kind: PANEL_INTENT.detailsScope, end: parsed[0], scope: parsed[1] };
        }
        if (target.getAttribute(PANEL_MARK.detailsOptions) !== null) {
            return { kind: PANEL_INTENT.detailsOptions };
        }
        const step = target.getAttribute(PANEL_MARK.detailsTypeStep);
        if (step !== null) {
            if (!isOneOf(TYPE_STEPS, step)) return new MarkValueUnknown(PANEL_MARK.detailsTypeStep);
            return { kind: PANEL_INTENT.detailsTypeStep, step };
        }
        const inspect = target.getAttribute(PANEL_MARK.detailsInspect);
        if (inspect !== null) {
            const inspected = parseInspected(inspect);
            if (inspected === null) return new MarkValueUnknown(PANEL_MARK.detailsInspect);
            return { kind: PANEL_INTENT.inspect, inspected };
        }
    }
    // Read what the screen offers: a metric, a side, a row, an unnamed end.
    {
        const metric = target.getAttribute(PANEL_MARK.screen);
        if (metric !== null) {
            if (!isOneOf(SCREEN_ORDER, metric)) return new MarkValueUnknown(PANEL_MARK.screen);
            return { kind: PANEL_INTENT.metric, metric };
        }
        const side = target.getAttribute(PANEL_MARK.side);
        if (side !== null) {
            if (!isOneOf(SIDE_CHOICES, side)) return new MarkValueUnknown(PANEL_MARK.side);
            return { kind: PANEL_INTENT.side, side };
        }
        const row = target.getAttribute(PANEL_MARK.row);
        if (row !== null) {
            const combatantId = parseInteger(row);
            if (combatantId === null) return new MarkValueUnknown(PANEL_MARK.row);
            return { kind: PANEL_INTENT.openRow, combatantId };
        }
        const end = target.getAttribute(PANEL_MARK.unnamed);
        if (end !== null) {
            if (!isOneOf(UNNAMED_ENDS, end)) return new MarkValueUnknown(PANEL_MARK.unnamed);
            return { kind: PANEL_INTENT.openUnnamed, end };
        }
    }
    // Read the part a row opens.
    {
        // A part names itself, whatever it names: the game's own keys and names are open sets.
        const name = target.getAttribute(PANEL_MARK.skill);
        if (name !== null) return createOpenPartIntent({ kind: OPENED_PART.skill, name });
        const source = target.getAttribute(PANEL_MARK.source);
        if (source !== null) return createOpenPartIntent({ kind: OPENED_PART.source, source });
        if (target.getAttribute(PANEL_MARK.plain) !== null) {
            return createOpenPartIntent({ kind: OPENED_PART.plain });
        }
        const element = target.getAttribute(PANEL_MARK.kind);
        if (element !== null) {
            return createOpenPartIntent({ kind: OPENED_PART.element, element });
        }
    }
    // Read the fight the shelf shows or pins.
    {
        const fight = target.getAttribute(PANEL_MARK.fight);
        if (fight !== null) {
            if (fight === LIVE_FIGHT_MARK) return { kind: PANEL_INTENT.showLive };
            const openedAt = parseInteger(fight);
            if (openedAt === null) return new MarkValueUnknown(PANEL_MARK.fight);
            return { kind: PANEL_INTENT.showKept, openedAt };
        }
        const pinned = target.getAttribute(PANEL_MARK.pin);
        if (pinned !== null) {
            const openedAt = parseInteger(pinned);
            if (openedAt === null) return new MarkValueUnknown(PANEL_MARK.pin);
            return { kind: PANEL_INTENT.pin, openedAt };
        }
    }
    // Read what the options offer: each strip states the answer it gives.
    {
        const choice = target.getAttribute(PANEL_MARK.storage);
        if (choice !== null) {
            if (!isOneOf(STORAGE_CHOICES, choice)) return new MarkValueUnknown(PANEL_MARK.storage);
            return { kind: PANEL_INTENT.storage, choice };
        }
        const step = target.getAttribute(PANEL_MARK.typeStep);
        if (step !== null) {
            if (!isOneOf(TYPE_STEPS, step)) return new MarkValueUnknown(PANEL_MARK.typeStep);
            return { kind: PANEL_INTENT.typeStep, step };
        }
        const window = target.getAttribute(PANEL_MARK.resetSize);
        if (window !== null) {
            if (!isOneOf(PANEL_WINDOWS, window)) return new MarkValueUnknown(PANEL_MARK.resetSize);
            return { kind: PANEL_INTENT.resetSize, window };
        }
    }
    // Read the controls whose mark states nothing: that it stands is all it says.
    {
        if (target.getAttribute(PANEL_MARK.helperFold) !== null) {
            return { kind: PANEL_INTENT.fold, window: PANEL_WINDOW.helper };
        }
        if (target.getAttribute(PANEL_MARK.save) !== null) return { kind: PANEL_INTENT.saveFile };
        if (target.getAttribute(PANEL_MARK.shelf) !== null) return { kind: PANEL_INTENT.shelf };
        if (target.getAttribute(PANEL_MARK.options) !== null) return { kind: PANEL_INTENT.options };
        if (target.getAttribute(PANEL_MARK.fold) !== null) {
            return { kind: PANEL_INTENT.fold, window: PANEL_WINDOW.meter };
        }
        if (target.getAttribute(PANEL_MARK.back) !== null) return { kind: PANEL_INTENT.close };
    }
    return null;
}

function createOpenPartIntent(openedPart: OpenedPart): PanelIntent {
    return { kind: PANEL_INTENT.openPart, part: openedPart };
}

/**
 * Whether a release asks for what its press asked for. The two are compared by what their marks
 * state and never by the node, because a frame landing between them replaces the node (ADR 0052).
 */
export function isPanelIntentSame(
    pressed: Readonly<PanelIntent>,
    released: Readonly<PanelIntent>,
): boolean {
    return composeNameForIntent(pressed) === composeNameForIntent(released);
}

/** Each kind with the fields it carries, and nothing else: no two intents share a name. */
function composeNameForIntent(intent: Readonly<PanelIntent>): string {
    if (intent.kind === PANEL_INTENT.metric) return `${intent.kind}:${intent.metric}`;
    if (intent.kind === PANEL_INTENT.side) return `${intent.kind}:${intent.side}`;
    if (intent.kind === PANEL_INTENT.openRow) return `${intent.kind}:${intent.combatantId}`;
    if (intent.kind === PANEL_INTENT.openUnnamed) return `${intent.kind}:${intent.end}`;
    if (intent.kind === PANEL_INTENT.openPart) {
        return `${intent.kind}:${composeNameForPart(intent.part)}`;
    }
    if (intent.kind === PANEL_INTENT.fold) return `${intent.kind}:${intent.window}`;
    if (intent.kind === PANEL_INTENT.move) {
        const position = intent.position;
        return `${intent.kind}:${intent.window}:${position.left}:${position.top}`;
    }
    if (intent.kind === PANEL_INTENT.resize) {
        const size = intent.size;
        return `${intent.kind}:${intent.window}:${size.width}:${size.height}`;
    }
    if (intent.kind === PANEL_INTENT.resetSize) return `${intent.kind}:${intent.window}`;
    if (intent.kind === PANEL_INTENT.storage) return `${intent.kind}:${intent.choice}`;
    if (intent.kind === PANEL_INTENT.typeStep) return `${intent.kind}:${intent.step}`;
    if (intent.kind === PANEL_INTENT.detailsTypeStep) return `${intent.kind}:${intent.step}`;
    if (intent.kind === PANEL_INTENT.showKept) return `${intent.kind}:${intent.openedAt}`;
    if (intent.kind === PANEL_INTENT.pin) return `${intent.kind}:${intent.openedAt}`;
    if (intent.kind === PANEL_INTENT.openDetails) return `${intent.kind}:${intent.openedAt}`;
    if (intent.kind === PANEL_INTENT.detailsTab) return `${intent.kind}:${intent.tab}`;
    if (intent.kind === PANEL_INTENT.detailsSide) return `${intent.kind}:${intent.side}`;
    if (intent.kind === PANEL_INTENT.pinTurn) return `${intent.kind}:${intent.turnIndex}`;
    if (intent.kind === PANEL_INTENT.choosePerson) return `${intent.kind}:${intent.combatantId}`;
    if (intent.kind === PANEL_INTENT.detailsFigure) return `${intent.kind}:${intent.figure}`;
    if (intent.kind === PANEL_INTENT.detailsShape) return `${intent.kind}:${intent.shape}`;
    if (intent.kind === PANEL_INTENT.detailsScope) {
        return `${intent.kind}:${encodeFiringFilter(intent.end, intent.scope)}`;
    }
    if (intent.kind === PANEL_INTENT.detailsDrill) {
        return `${intent.kind}:${encodeDrillStep(intent.step)}`;
    }
    if (intent.kind === PANEL_INTENT.inspect) {
        return `${intent.kind}:${encodeInspected(intent.inspected)}`;
    }
    // The kinds that carry nothing but themselves.
    return intent.kind;
}
