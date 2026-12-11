/**
 * Which screen the panel is on, and the three questions the strips ask to move it.
 *
 * A screen sits on two axes: which quantity, and which way round. The pair is derived and the
 * metric stays the one field the state holds, so a pair with no figure behind it cannot be
 * expressed at all and the compiler counts the rows.
 */

import type { VocabularyWord } from "#/libs/vocabulary.ts";
import type { TypeStep, WindowSizes } from "./panel-choice.ts";
import type { OpenedPart, PanelUnnamedEnd } from "./panel-content.ts";
import type { DetailsChoice } from "./panel-details.ts";
import {
    formatDamageKind,
    getDirectionWordsForMetric,
    getWordsForHealthSource,
    getWordsForNoun,
    getWordsForSide,
    getWordsForUnannounced,
    PANEL_WORDS,
} from "./panel-words.ts";

/** The words are the figures' own fields, so a screen names the figure it draws. */
export const PANEL_METRIC = {
    damageDealt: "damageDealt",
    damageTaken: "damageTaken",
    healthGiven: "healthGiven",
    healthRestored: "healthRestored",
} as const;
export type PanelMetric = VocabularyWord<typeof PANEL_METRIC>;

export const PANEL_NOUN = { damage: "damage", healing: "healing" } as const;
export type PanelNoun = VocabularyWord<typeof PANEL_NOUN>;

export const PANEL_DIRECTION = { given: "given", received: "received" } as const;
export type PanelDirection = VocabularyWord<typeof PANEL_DIRECTION>;

interface ScreenAxes {
    noun: PanelNoun;
    direction: PanelDirection;
}

/** Never one of the game's own sides, which are bare numbers belonging to a single fight. */
export const SIDE_CHOICE = {
    everyone: "everyone",
    reader: "reader",
    opposing: "opposing",
} as const;
export type PanelSideChoice = VocabularyWord<typeof SIDE_CHOICE>;

/**
 * The rungs a reader opened under a ranking, wherever that ranking stands: the panel's screen, or
 * the details window's ranking tab (ADR 0066).
 */
export interface OpenedRungs {
    openedCombatantId: number | null;
    /**
     * Which end the protocol left out stands open: a pinned row under the ranking, or beside
     * `openedCombatantId` that person's own row for it, which is the rung under their figure.
     */
    openUnnamedEnd: PanelUnnamedEnd | null;
    pairCombatantId: number | null;
    /** Which row of a cut stands open — a skill, a key or a kind, and never two of them. */
    openPart: OpenedPart | null;
}

/** The rungs, and the figure and the list they were opened on. */
export interface RankingRungs extends OpenedRungs {
    metric: PanelMetric;
    side: PanelSideChoice;
}

export interface ScreenState extends RankingRungs {
    isOnShelf: boolean;
    /** The options cover the screens as the shelf does, and the two never stand open together. */
    isOnOptions: boolean;
    /** A fight chosen is read from what was kept of it, never from figures somebody stored. */
    chosenFightOpenedAt: number | null;
    isMeterCollapsed: boolean;
    /** The window beside the panel, which folds apart from it — `develop ADR 0060`. */
    isHelperCollapsed: boolean;
    /** The size the type is drawn at, which a reader chose once for both windows (ADR 0013). */
    typeStep: TypeStep;
    /** The details window's own, and null where it follows `typeStep` (ADR 0073). */
    detailsTypeStep: TypeStep | null;
    /** How big a reader made each window by its corner, kept beside the folds (ADR 0013). */
    windowSizes: WindowSizes;
    /** The details window a kept fight opened, and what the reader chose in it (ADR 0058). */
    details: DetailsChoice | null;
}

export interface ScreenStrip {
    name: string;
    words: string;
    isCurrent: boolean;
}

export const SCREEN_ORDER = Object.values(PANEL_METRIC);

/** Each screen as its noun and direction: the four are every pair the two strips can make. */
const SCREEN_AXES: Record<PanelMetric, ScreenAxes> = {
    damageDealt: { noun: PANEL_NOUN.damage, direction: PANEL_DIRECTION.given },
    damageTaken: { noun: PANEL_NOUN.damage, direction: PANEL_DIRECTION.received },
    healthGiven: { noun: PANEL_NOUN.healing, direction: PANEL_DIRECTION.given },
    healthRestored: { noun: PANEL_NOUN.healing, direction: PANEL_DIRECTION.received },
};
/** The same four the other way round, so every noun answers both directions by its type. */
const SCREEN_BY_AXES: Record<PanelNoun, Record<PanelDirection, PanelMetric>> = {
    damage: { given: PANEL_METRIC.damageDealt, received: PANEL_METRIC.damageTaken },
    healing: { given: PANEL_METRIC.healthGiven, received: PANEL_METRIC.healthRestored },
};

/** The kinds of part a reader can open: the three a game names, and the row closing a section. */
export const OPENED_PART = {
    skill: "skill",
    source: "source",
    element: "element",
    plain: "plain",
} as const;
export const SIDE_CHOICES = Object.values(SIDE_CHOICE);
/** The options draw no list, and the name keeps nobody's place: there is nothing to scroll. */
export const OPTIONS_LIST_NAME = "options";
/** The shelf's list is one place whichever fights stand on it. */
const SHELF_LIST_NAME = "shelf";

const OPPONENT_WORDS: Record<PanelMetric, string> = {
    damageDealt: PANEL_WORDS.dealtTo,
    damageTaken: PANEL_WORDS.takenFrom,
    healthGiven: PANEL_WORDS.dealtTo,
    healthRestored: PANEL_WORDS.takenFrom,
};

/**
 * The heading over a cut by key. On healing given it heads the cut of the pinned row of health
 * given by nobody the game named (`PINNED_CASE.givenWithNoActor`).
 */
const KIND_WORDS: Record<PanelMetric, string> = {
    damageDealt: PANEL_WORDS.damageKind,
    damageTaken: PANEL_WORDS.damageKind,
    healthGiven: PANEL_WORDS.healthSource,
    healthRestored: PANEL_WORDS.healthSource,
};

/** A pinned row, or the row of an opened figure, is named for the end the game left out. */
const UNNAMED_ROW_WORDS: Record<PanelUnnamedEnd, string> = {
    actor: PANEL_WORDS.withoutActor,
    target: PANEL_WORDS.withoutTarget,
};

/** The end the game did name, as the heading that names it: whom it reached, or who did it. */
const HALF_NAMED_CUT_WORDS: Record<PanelUnnamedEnd, string> = {
    actor: PANEL_WORDS.dealtTo,
    target: PANEL_WORDS.takenFrom,
};

/** A kind is a damage element or a healing source, worded from the table of its noun. */
const KIND_WORDING: Record<PanelNoun, (key: string) => string> = {
    damage: formatDamageKind,
    healing: getWordsForHealthSource,
};

export function createScreenState(
    isMeterCollapsed: boolean,
    isHelperCollapsed: boolean,
    typeStep: TypeStep,
    detailsTypeStep: TypeStep | null,
    windowSizes: WindowSizes,
): ScreenState {
    const state: ScreenState = {
        metric: PANEL_METRIC.damageDealt,
        side: SIDE_CHOICE.everyone,
        isOnShelf: false,
        isOnOptions: false,
        openedCombatantId: null,
        openUnnamedEnd: null,
        pairCombatantId: null,
        openPart: null,
        chosenFightOpenedAt: null,
        isMeterCollapsed,
        isHelperCollapsed,
        typeStep,
        detailsTypeStep,
        windowSizes,
        details: null,
    };
    return state;
}

/**
 * The name a reader's place is kept under, which is every field that decides which list is drawn.
 * The options and the shelf answer alone: they cover the screens rather than being any of them.
 *
 * The fight is the moment it opened, so a new fight is a place nobody has been rather than the
 * last one's ranking with somebody else's position on it. `develop ADR 0050`.
 */
export function composeListName(screen: ScreenState, fightId: number | null): string {
    if (screen.isOnOptions) return OPTIONS_LIST_NAME;
    if (screen.isOnShelf) return SHELF_LIST_NAME;
    const partName = screen.openPart === null ? "" : composeNameForPart(screen.openPart);
    const name = [
        screen.metric,
        screen.side,
        `${fightId}`,
        `${screen.openedCombatantId}`,
        `${screen.openUnnamedEnd}`,
        `${screen.pairCombatantId}`,
        partName,
    ].join("|");
    return name;
}

/**
 * The four shapes a part comes in, each spelling its own field, so no two share a name. The
 * closing row states a constant: it has no field of its own, and a place a reader was left at is
 * the whole of what this name is for (`develop ADR 0050`).
 */
export function composeNameForPart(openedPart: OpenedPart): string {
    if (openedPart.kind === OPENED_PART.skill) return `${OPENED_PART.skill}:${openedPart.name}`;
    if (openedPart.kind === OPENED_PART.source) return `${OPENED_PART.source}:${openedPart.source}`;
    if (openedPart.kind === OPENED_PART.plain) return `${OPENED_PART.plain}:`;
    return `${OPENED_PART.element}:${openedPart.element}`;
}

/**
 * ⚠️ **These index a table and do not check what comes back.** Every table is a `Record` over the
 * whole of `PanelMetric`, and a name off a strip or out of storage becomes one only through
 * `isOneOf(SCREEN_ORDER, …)` (**N18**). A fallback here is a branch no test can reach: written,
 * then mutated away with nothing going red (**W4**, `develop ADR 0051`).
 */
export function getWordsForOpponentCut(metric: PanelMetric): string {
    return OPPONENT_WORDS[metric];
}

export function getWordsForKindCut(metric: PanelMetric): string {
    return KIND_WORDS[metric];
}

export function getNounForMetric(metric: PanelMetric): PanelNoun {
    return SCREEN_AXES[metric].noun;
}

export function getDirectionForMetric(metric: PanelMetric): PanelDirection {
    return SCREEN_AXES[metric].direction;
}

export function getWordsForMetric(metric: PanelMetric): string {
    const axes = SCREEN_AXES[metric];
    return `${getWordsForNoun(axes.noun)} ${getDirectionWordsForMetric(metric)}`;
}

export function presentNounStrips(metricShown: PanelMetric): ScreenStrip[] {
    const strips = Object.values(PANEL_NOUN).map((noun) => ({
        name: getScreenAfterNoun(noun, metricShown),
        words: getWordsForNoun(noun),
        isCurrent: noun === SCREEN_AXES[metricShown].noun,
    }));
    return strips;
}

/**
 * Keeps the direction already being read, so crossing between the nouns never silently turns a
 * figure round.
 */
function getScreenAfterNoun(noun: PanelNoun, metricShown: PanelMetric): PanelMetric {
    return SCREEN_BY_AXES[noun][SCREEN_AXES[metricShown].direction];
}

export function presentDirectionStrips(metricShown: PanelMetric): ScreenStrip[] {
    const strips = getScreensForNoun(SCREEN_AXES[metricShown].noun).map((screen) => ({
        name: screen,
        words: getDirectionWordsForMetric(screen),
        isCurrent: screen === metricShown,
    }));
    return strips;
}

function getScreensForNoun(noun: PanelNoun): PanelMetric[] {
    const screens = SCREEN_ORDER.filter((screen) => SCREEN_AXES[screen].noun === noun);
    return screens;
}

export function presentSideStrips(sideShown: PanelSideChoice): ScreenStrip[] {
    const strips = SIDE_CHOICES.map((choice) => ({
        name: choice,
        words: getWordsForSide(choice),
        isCurrent: choice === sideShown,
    }));
    return strips;
}

export function getWordsForUnnamedRow(end: PanelUnnamedEnd): string {
    return UNNAMED_ROW_WORDS[end];
}

export function getWordsForHalfNamedCut(end: PanelUnnamedEnd): string {
    return HALF_NAMED_CUT_WORDS[end];
}

export function getWordsForKind(noun: PanelNoun, key: string): string {
    return KIND_WORDING[noun](key);
}

/**
 * What a part is called where it stands, and a key is worded from the screen's own table: the game
 * states `heal` as a health gain and as a health loss both, and one label over the two would be two
 * quantities under one word.
 */
export function getWordsForNamedPart(openedPart: OpenedPart, metric: PanelMetric): string {
    if (openedPart.kind === OPENED_PART.skill) return openedPart.name;
    if (openedPart.kind === OPENED_PART.plain) return getWordsForUnannounced(metric);
    const named = openedPart.kind === OPENED_PART.source ? openedPart.source : openedPart.element;
    return getWordsForKind(SCREEN_AXES[metric].noun, named);
}
