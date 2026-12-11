/**
 * The details window a kept fight opens from its shelf row (ADR 0058): what a reader chose in it,
 * and what each tab and the inspector beside them show, composed out of the fight's turns. Every
 * chart stands on one axis of turns in the order the record holds them, or on one person's own
 * turns, and nothing here divides by turns or sums the turns of a whole fight (`CONTEXT.md`,
 * _Turn_). Drawing it is `panel-element.ts`'s; this decides what is drawn.
 */

import { parseInteger } from "#/libs/number-text.ts";
import { isOneOf, type VocabularyWord } from "#/libs/vocabulary.ts";
import type { Combatant } from "#/src/core/combatant-roster.ts";
import type { FightView } from "#/src/core/fight-session.ts";
import {
    GIVEN_STATUS,
    type GivenStatus,
    LEGENDARY_BONUS_SHOWING,
    lookupLegendaryBonus,
} from "#/src/core/protocol-key.ts";
import type { TurnDetail } from "#/src/core/turn-detail.ts";
import {
    COURSE_FIGURE,
    type CourseFigure,
    type FightStatistics,
    type FigureCourse,
} from "#/src/core/fight-statistics.ts";
import {
    COOLDOWN_PART,
    type CooldownLane,
    type CooldownPart,
    type FightTurn,
    type FightTurns,
    type LostTurnCause,
    type OwnTurnSpan,
    STATUS_MARK,
    type StatusLane,
    type StatusMark,
    TURN_KIND,
    type TurnKind,
} from "#/src/core/fight-turns.ts";
import {
    type ElementCut,
    getEndForPinned,
    getUnnamedEndForMetric,
    HALF_NAMED_OPENED,
    NOTHING_SUSPECT,
    type OpenedLevelContent,
    type OpenedLevels,
    type OpenedPart,
    type PanelUnnamedEnd,
    type PersonRow,
    presentScreen,
    type ScreenContent,
    type ShelfRow,
    UNNAMED_ENDS,
} from "./panel-content.ts";
import type { TypeStep } from "./panel-choice.ts";
import { type Colour, lookupColourForProfession, SIGNAL } from "./panel-palette.ts";
import {
    getNounForMetric,
    getWordsForHalfNamedCut,
    getWordsForKind,
    getWordsForKindCut,
    getWordsForNamedPart,
    getWordsForOpponentCut,
    getWordsForUnnamedRow,
    OPENED_PART,
    type OpenedRungs,
    PANEL_METRIC,
    PANEL_NOUN,
    type PanelMetric,
    type PanelSideChoice,
    SIDE_CHOICE,
    SIDE_CHOICES,
} from "./panel-screen.ts";
import {
    COUNTED_NOUN_WORDS,
    DETAILS_NOTES,
    DETAILS_WORDS,
    formatCountedNoun,
    formatDamageKind,
    formatFigure,
    getWordsForHealthSource,
    getWordsForLegendaryBonus,
    getWordsForNothing,
    getWordsForUnannounced,
    GIVEN_STATUS_WORDS,
    LOST_CAUSE_WORDS,
    NEITHER_END_WORDS,
    PANEL_WORDS,
    PROFESSION_WORD_BY_KEY,
    STATUS_WORD_BY_KEY,
} from "./panel-words.ts";

export const DETAILS_TAB = {
    ranking: "ranking",
    course: "course",
    overview: "overview",
    skills: "skills",
    effects: "effects",
    bonuses: "bonuses",
    turns: "turns",
    person: "person",
} as const;
export type DetailsTab = VocabularyWord<typeof DETAILS_TAB>;

/** What the inspector can be pointed at besides a turn, which a pin points it at. */
export const INSPECTED = {
    person: "person",
    skill: "skill",
    status: "status",
    cooldown: "cooldown",
    firing: "firing",
} as const;

export type Inspected =
    | { kind: typeof INSPECTED.person; combatantId: number }
    | { kind: typeof INSPECTED.skill; skillName: string }
    | { kind: typeof INSPECTED.status; combatantId: number; bit: number; ownTurn: number }
    | { kind: typeof INSPECTED.cooldown; combatantId: number; skillName: string; ownTurn: number }
    | { kind: typeof INSPECTED.firing; firingKind: string };

/** Which end of a firing a filter of the bonuses tab chooses (ADR 0071). */
export const FIRING_END = { giver: "giver", receiver: "receiver" } as const;
export type FiringEnd = VocabularyWord<typeof FIRING_END>;
/** A side, as the window's own choice of one, or one person by their id. */
export type FiringScope = PanelSideChoice | number;

/** The marks the window's controls wear, spelled once here and read by `panel-intent.ts`. */
export const DETAILS_MARK = {
    open: "data-details",
    close: "data-details-close",
    tab: "data-details-tab",
    side: "data-details-side",
    turn: "data-details-turn",
    person: "data-details-person",
    inspect: "data-details-inspect",
    figure: "data-details-figure",
    shape: "data-details-shape",
    follow: "data-details-follow",
    /** A row of the log, whose card tells its whole turn while the pointer is over it. */
    tip: "data-details-tip",
    /** A row of the ranking or of a level under it, which a press enters (ADR 0066). */
    drill: "data-details-drill",
    back: "data-details-back",
    split: "data-details-split",
    /** A filter of the bonuses tab, written by `encodeFiringFilter`. */
    scope: "data-details-scope",
    options: "data-details-options",
    typeStep: "data-details-type-step",
} as const;
export type DetailsMark = VocabularyWord<typeof DETAILS_MARK>;

/** What a press on a row of the ranking enters: a person, an end left out, or a part of a figure. */
export const DRILL_STEP = { row: "row", unnamed: "unnamed", part: "part" } as const;

export type DrillStep =
    | { kind: typeof DRILL_STEP.row; combatantId: number }
    | { kind: typeof DRILL_STEP.unnamed; end: PanelUnnamedEnd }
    | { kind: typeof DRILL_STEP.part; part: OpenedPart };

/**
 * How the course tab draws a figure: what each turn added or what it stood at after each, a row a
 * side, or what it stood at after each, a line a person.
 */
export const COURSE_SHAPE = { turns: "turns", cumulative: "cumulative", people: "people" } as const;
export type CourseShape = VocabularyWord<typeof COURSE_SHAPE>;

/** What a reader chose in the window, which the runtime holds beside the panel's own screen. */
export interface DetailsChoice {
    openedAt: number;
    tab: DetailsTab;
    side: PanelSideChoice;
    /** The turn pinned, as its place in the record's order, from none. */
    turnIndex: number | null;
    inspected: Inspected | null;
    /** Whose track the person tab shows; null is the inspector's default person. */
    combatantId: number | null;
    /** The skill opened onto its users on the skills tab. */
    skillName: string | null;
    /** The figure the ranking sorts by and the course's inspector ranks by. */
    figure: CourseFigure;
    courseShape: CourseShape;
    /** Whether the ranking of everyone stands a side at a time, each under its own heading. */
    isSplit: boolean;
    /** The rungs a reader entered under the ranking, as the panel keeps its own (ADR 0066). */
    drill: Readonly<OpenedRungs>;
    /** Whose firings the bonuses tab counts, by who gave them and on whom (ADR 0071). */
    giverScope: FiringScope;
    receiverScope: FiringScope;
    /** Whether the window's options cover its tabs, as the panel's cover its screens. */
    isOnOptions: boolean;
}

/** The size the window's type is drawn at: its own, or the panel's while it has none (ADR 0073). */
export interface DetailsTypeStep {
    step: TypeStep;
    isOwn: boolean;
}

/** How a mark on a chart is drawn: its shape, and the fill that says what it is. */
export const MARK_SHAPE = {
    band: "band",
    diamond: "diamond",
    tick: "tick",
    cross: "cross",
    dot: "dot",
} as const;
export type MarkShape = VocabularyWord<typeof MARK_SHAPE>;

export const MARK_TONE = {
    solid: "solid",
    faint: "faint",
    stripes: "stripes",
    gap: "gap",
    ready: "ready",
    early: "early",
    lost: "lost",
    quiet: "quiet",
} as const;
export type MarkTone = VocabularyWord<typeof MARK_TONE>;

/** What one part of a turn's line in the log says happened, which its ink says with its sign. */
export const TURN_PART_TONE = {
    damage: "damage",
    heal: "heal",
    critical: "critical",
    death: "death",
    bonus: "bonus",
    status: "status",
} as const;
export type TurnPartTone = VocabularyWord<typeof TURN_PART_TONE>;

/** The ink a sign of a key is written in: a log part's, the ranking's added figure's, or none. */
export const GLYPH_INK = { ...TURN_PART_TONE, added: "added", plain: "plain" } as const;
export type GlyphInk = VocabularyWord<typeof GLYPH_INK>;

/** What one entry of a key shows: a chart's mark, a sign in the text, a person's line, the pin. */
export const LEGEND_KIND = { mark: "mark", glyph: "glyph", line: "line", pin: "pin" } as const;

/** How high a chart row stands: a strip for a few marks, a row, or two for a person. */
export const ROW_SIZE = { thin: "thin", regular: "regular", tall: "tall" } as const;
export type RowSize = VocabularyWord<typeof ROW_SIZE>;

export interface DetailsControl {
    label: string;
    isChosen: boolean;
    mark: DetailsMark;
    stated: string;
}

export interface ChartMark {
    shape: MarkShape;
    tone: MarkTone;
    fromPercent: number;
    widthPercent: number;
    /** How tall a band stands in its row, where it stands for a figure: a health percent. */
    heightPercent: number | null;
    /** The ink it is drawn in, which never stands alone: every row it stands on is labelled. */
    colour: Colour | null;
    /** What pressing it inspects, encoded by `encodeInspected`, or the turn it pins. */
    inspect: string | null;
    turnIndex: number | null;
}

export interface ChartRow {
    label: string;
    sub: string;
    colour: Colour | null;
    isHeading: boolean;
    isIndented: boolean;
    size: RowSize;
    inspect: string | null;
    /** The figure the row draws, which pointing at it ranks the inspector by. */
    figure: CourseFigure | null;
    marks: readonly ChartMark[];
    /** A line a person over the whole axis, where the row draws one figure for everybody. */
    lines: readonly ChartLine[];
}

/** One person's figure after every turn, as a share of the highest anybody on the row reached. */
export interface ChartLine {
    combatantId: number;
    colour: Colour;
    /** The other side's line is broken, so the side is said by more than the ink. */
    isBroken: boolean;
    heightsPercent: readonly number[];
}

export interface ChartTick {
    percent: number;
    label: string;
}

export interface DetailsChart {
    ticks: readonly ChartTick[];
    rows: readonly ChartRow[];
    /** One column a turn the axis holds, each the turn it pins, left to right. */
    columns: readonly number[];
    pinnedColumn: number | null;
    /** Whether the turn under the pointer is pinned as it moves, with no press. */
    doesFollowPointer: boolean;
}

export interface DetailsTile {
    label: string;
    figure: string;
    sub: string;
}

export interface DetailsListRow {
    who: string;
    what: string;
    amount: string;
    tag: string;
    colour: Colour | null;
    inspect: string | null;
    turnIndex: number | null;
    isChosen: boolean;
}

/** One thing a turn did, worded with its sign and glyph, so its ink never stands alone. */
export interface TurnPart {
    tone: TurnPartTone;
    text: string;
}

/** One turn of the log: who opened it and with what, what it moved, and the whole of it. */
export interface TurnLogRow {
    turnIndex: number;
    isChosen: boolean;
    isLost: boolean;
    colour: Colour;
    opener: string;
    ownTurn: string;
    what: string;
    /** Every one, in the order a reader asks: what the row has no room for, it counts. */
    parts: readonly TurnPart[];
    /** The turn told in full, a line a figure, for the card over the row. */
    tip: readonly string[];
}

/** What one turn moved, a figure at a time: whose figure, and by how much, the largest first. */
type TurnFigures = Readonly<Record<CourseFigure, readonly (readonly [number, number])[]>>;

/** A mark's entry carries the ink of the first mark of its kind drawn, so it looks as they do. */
export type LegendEntry =
    | {
        kind: typeof LEGEND_KIND.mark;
        shape: MarkShape;
        tone: MarkTone;
        colour: Colour | null;
        label: string;
    }
    | { kind: typeof LEGEND_KIND.glyph; glyph: string; ink: GlyphInk; label: string }
    | { kind: typeof LEGEND_KIND.line; isBroken: boolean; label: string }
    | { kind: typeof LEGEND_KIND.pin; label: string };

/**
 * A run of a key under the word of the rows it keys, where one mark means one thing on one row and
 * another on the next; a key with one run has no word.
 */
export interface LegendGroup {
    heading: string;
    entries: readonly LegendEntry[];
}

/** One cell of the ranking: the figure after the pinned turn, and what that one turn added. */
export interface DetailsTableCell {
    figure: string;
    added: string;
    isChosen: boolean;
}

export interface DetailsTableRow {
    label: string;
    sub: string;
    colour: Colour | null;
    /** The figure sorted by against the highest of anybody shown, as the panel's bars stand. */
    sharePercent: number | null;
    inspect: string | null;
    /** What a press enters, encoded by `encodeDrillStep`, where the row opens anything. */
    drill: string | null;
    isHeading: boolean;
    isFallen: boolean;
    /** A row nobody stands behind, which wears the hatch every such row of the panel wears. */
    isHalfNamed: boolean;
    cells: readonly DetailsTableCell[];
}

/** A column of a table: the figure pressing it sorts by, or none where it sorts nothing. */
export interface DetailsTableColumn {
    label: string;
    isChosen: boolean;
    figure: CourseFigure | null;
}

export interface DetailsTable {
    heading: string;
    columns: readonly DetailsTableColumn[];
    rows: readonly DetailsTableRow[];
    /** Five counts and not four figures: narrower columns, so a kind's name stands whole. */
    isCompact: boolean;
}

/** A line of controls choosing among one side's people, under that side's word. */
export interface DetailsChooser {
    label: string;
    controls: readonly DetailsControl[];
}

export interface DetailsBlock {
    title: string;
    subtitle: string;
    controls: readonly DetailsControl[];
    choosers: readonly DetailsChooser[];
    tiles: readonly DetailsTile[];
    chart: DetailsChart | null;
    table: DetailsTable | null;
    list: readonly DetailsListRow[];
    turnLog: readonly TurnLogRow[];
    /** Every sign the block draws, keyed over its parts and kept in view (ADR 0072). */
    legend: readonly LegendGroup[];
    note: string | null;
}

export interface InspectorRow {
    text: string;
    figure: string;
    inspect: string | null;
    turnIndex: number | null;
    /** What the row is made of, on a line under it, where it says more than its figure. */
    note: string | null;
}

export interface InspectorSection {
    heading: string;
    rows: readonly InspectorRow[];
    /** The figure a ranking section ranks by: of several, the one chosen is the one shown. */
    figure: CourseFigure | null;
}

export interface InspectorContent {
    kind: string;
    title: string;
    subtitle: string;
    colour: Colour | null;
    facts: readonly (readonly [string, string])[];
    sections: readonly InspectorSection[];
    note: string | null;
    actions: readonly DetailsControl[];
}

/** Who took a turn, and at whom it went where it named anybody. */
export interface TurnFocus {
    sourceId: number;
    targetId: number | null;
}

export interface DetailsContent {
    title: string;
    subtitle: string;
    tabs: readonly DetailsControl[];
    sides: readonly DetailsControl[];
    /** The line of every turn over every tab, which pins the turn the whole window stands after. */
    turnLine: DetailsBlock;
    blocks: readonly DetailsBlock[];
    /** The person the window centres on until the pointer points elsewhere. */
    focusedId: number | null;
    figure: CourseFigure;
    focusByTurn: ReadonlyMap<number, TurnFocus>;
    inspector: InspectorContent;
    /** What hovering a turn says, by the turn's place in the record. */
    readouts: ReadonlyMap<number, string>;
    readoutIdle: string;
    /** Whether the window's options cover its tabs; what they answer is the draw's (ADR 0073). */
    isOnOptions: boolean;
}

/** A kept fight the window cannot read: its title, and why there is nothing under it. */
export interface DetailsAbsence {
    title: string;
    note: string;
}

/** What the presenter reads: a finished fight, walked turn by turn. */
export interface DetailsFight {
    view: FightView;
    statistics: FightStatistics;
    fightTurns: FightTurns;
    course: FigureCourse;
    /** What each turn did, item by item, a detail a turn. */
    turnDetails: readonly TurnDetail[];
    /** The client's name of each status, at the position that is its bit in the mask. */
    statusNames: readonly string[];
    heading: string;
    /** What the ranking tab stands on, read only while that tab is open. */
    ranking: DetailsRanking | null;
}

/**
 * The ranking tab's reading: the figures as they stood after the pinned turn, and the levels the
 * rungs a reader entered open on them, as the panel's own (ADR 0066).
 */
export interface DetailsRanking {
    statistics: FightStatistics;
    screen: ScreenContent;
    levels: OpenedLevels;
}

/** Everything the presenter works out once, before any tab reads it. */
/** Which run of the bonuses tab a kind stands in, in the table's order (ADR 0071). */
const FIRING_GROUP = { bonus: "bonus", stun: "stun", wound: "wound", lost: "lost" } as const;
type FiringGroup = VocabularyWord<typeof FIRING_GROUP>;

/**
 * One thing a turn fired or gave, or the turn lost, with both its ends where the record names
 * them. A bonus that acts on its holder alone is on them: `isSelf`.
 */
interface Firing {
    firingKind: string;
    group: FiringGroup;
    word: string;
    turnIndex: number;
    giverId: number | null;
    receiverId: number | null;
    isSelf: boolean;
    lostTo: LostTurnCause | null;
}

interface FiringKind {
    firingKind: string;
    group: FiringGroup;
    word: string;
}

interface DetailsReading {
    fight: Readonly<DetailsFight>;
    choice: Readonly<DetailsChoice>;
    turns: readonly FightTurn[];
    turnCount: number;
    combatants: readonly Combatant[];
    visible: readonly Combatant[];
    turnIndexesByCombatantId: ReadonlyMap<number, readonly number[]>;
    healthsByCombatantId: ReadonlyMap<number, readonly (readonly [number, number])[]>;
    names: ReadonlyMap<number, string>;
    chosenId: number | null;
    /** The turn the window stands after: the one pinned, or the last. */
    pinnedIndex: number;
    /** The sides drawn, the reader's first. */
    sides: readonly number[];
}

export const DETAILS_TABS = Object.values(DETAILS_TAB);
/** No rung entered: the ranking itself. */
export const DRILL_NONE: Readonly<OpenedRungs> = {
    openedCombatantId: null,
    openUnnamedEnd: null,
    pairCombatantId: null,
    openPart: null,
};
export const COURSE_SHAPES = Object.values(COURSE_SHAPE);
const FIRING_ENDS = Object.values(FIRING_END);
const FIRING_GROUPS = Object.values(FIRING_GROUP);
const INSPECTED_KINDS = Object.values(INSPECTED);
const DRILL_STEPS = Object.values(DRILL_STEP);
const OPENED_PARTS = Object.values(OPENED_PART);
const INSPECT_SEPARATOR = ":";
const PERCENT_WHOLE = 100;
/** The signs a log row's parts are worded with, so a part says what it is without its ink. */
export const TURN_GLYPH = {
    dealt: "Σ",
    taken: "−",
    given: "✚",
    restored: "+",
    critical: "✦",
    fall: "✕",
    bonus: "★",
    stun: "⊘",
    wound: "◆",
} as const;
const STANDOUT_ROWS = 4;
const TURNS_STEP_LONG = 10;
/** The tick spacing by the turns an axis holds: past each bound, the next spacing. */
const TICK_SPACINGS: readonly (readonly [number, number])[] = [[30, 5], [80, 10], [200, 20]];
const TICK_SPACING_WIDEST = 50;
const ROW_SEPARATOR = " · ";
/** The statuses that cost a turn, counted under one mark; the wounds are the rest. */
const STUN_STATUSES: readonly GivenStatus[] = [GIVEN_STATUS.stun, GIVEN_STATUS.freeze];
const TAB_WORDS: Record<DetailsTab, string> = {
    ranking: DETAILS_WORDS.tabRanking,
    course: DETAILS_WORDS.tabCourse,
    overview: DETAILS_WORDS.tabOverview,
    skills: DETAILS_WORDS.tabSkills,
    effects: DETAILS_WORDS.tabEffects,
    bonuses: DETAILS_WORDS.tabBonuses,
    turns: DETAILS_WORDS.tabTurns,
    person: DETAILS_WORDS.tabPerson,
};
const FIRING_GLYPH_BY_GROUP: Record<FiringGroup, string> = {
    [FIRING_GROUP.bonus]: TURN_GLYPH.bonus,
    [FIRING_GROUP.stun]: TURN_GLYPH.stun,
    [FIRING_GROUP.wound]: TURN_GLYPH.wound,
    [FIRING_GROUP.lost]: TURN_GLYPH.stun,
};
const FIRING_SCOPE_WORDS: Record<PanelSideChoice, string> = {
    [SIDE_CHOICE.everyone]: DETAILS_WORDS.firingAnybody,
    [SIDE_CHOICE.reader]: DETAILS_WORDS.sideReader,
    [SIDE_CHOICE.opposing]: DETAILS_WORDS.sideOpposing,
};
/** The table's columns: every firing, then by which way it went. */
const FIRING_COLUMN_WORDS = [
    DETAILS_WORDS.firingsTotal,
    DETAILS_WORDS.firingsOursToTheirs,
    DETAILS_WORDS.firingsTheirsToOurs,
    DETAILS_WORDS.firingsWithinSide,
    DETAILS_WORDS.firingsOnSelf,
];
const SIDE_CHOICE_WORDS: Record<PanelSideChoice, string> = {
    everyone: DETAILS_WORDS.sideEveryone,
    reader: DETAILS_WORDS.sideReader,
    opposing: DETAILS_WORDS.sideOpposing,
};
const TURN_KIND_WORDS: Record<TurnKind, string> = {
    skill: DETAILS_WORDS.turnSkill,
    blow: DETAILS_WORDS.turnBlow,
    step: DETAILS_WORDS.turnStep,
    lost: DETAILS_WORDS.turnLost,
};
const COOLDOWN_PART_WORDS: Record<CooldownPart, string> = {
    ready: DETAILS_WORDS.legendReady,
    used: DETAILS_WORDS.legendUsed,
    early: DETAILS_WORDS.legendEarly,
    waiting: DETAILS_WORDS.legendWaiting,
};
const COOLDOWN_PART_TONES: Record<CooldownPart, MarkTone> = {
    ready: MARK_TONE.ready,
    used: MARK_TONE.solid,
    early: MARK_TONE.early,
    waiting: MARK_TONE.faint,
};
const STATUS_MARK_TONES: Record<StatusMark, MarkTone | null> = {
    stood: MARK_TONE.solid,
    shifted: MARK_TONE.stripes,
    absent: null,
};
/** The panel's own four figures, in its order, which the ranking tables. */
const RANKING_FIGURES: readonly CourseFigure[] = [
    COURSE_FIGURE.damageDealt,
    COURSE_FIGURE.damageTaken,
    COURSE_FIGURE.healthGiven,
    COURSE_FIGURE.healthRestored,
];
/**
 * The panel's screen each figure ranks as: its own where it is one of the four, and the first
 * where it is a figure only the course follows, which the ranking sorts by in its place.
 */
const RANKING_METRIC_BY_FIGURE: Record<CourseFigure, PanelMetric> = {
    damageDealt: PANEL_METRIC.damageDealt,
    damageTaken: PANEL_METRIC.damageTaken,
    healthGiven: PANEL_METRIC.healthGiven,
    healthRestored: PANEL_METRIC.healthRestored,
    damageDealtAbsorbed: PANEL_METRIC.damageDealt,
    damagePrevented: PANEL_METRIC.damageDealt,
    blowsCritical: PANEL_METRIC.damageDealt,
};
/** The figures the course draws a row each of: healing received mirrors healing given. */
const COURSE_CHART_FIGURES: readonly CourseFigure[] = [
    COURSE_FIGURE.damageDealt,
    COURSE_FIGURE.damageTaken,
    COURSE_FIGURE.healthGiven,
    COURSE_FIGURE.damageDealtAbsorbed,
    COURSE_FIGURE.damagePrevented,
    COURSE_FIGURE.blowsCritical,
];
const FIGURE_WORDS: Record<CourseFigure, string> = {
    damageDealt: DETAILS_WORDS.dealt,
    damageTaken: DETAILS_WORDS.taken,
    healthGiven: DETAILS_WORDS.given,
    healthRestored: DETAILS_WORDS.restored,
    damageDealtAbsorbed: DETAILS_WORDS.absorbed,
    damagePrevented: DETAILS_WORDS.prevented,
    blowsCritical: DETAILS_WORDS.critical,
};
/** Every figure the course follows, of which a line a person draws one at a time. */
const PEOPLE_FIGURES: readonly CourseFigure[] = [
    ...RANKING_FIGURES,
    COURSE_FIGURE.damageDealtAbsorbed,
    COURSE_FIGURE.damagePrevented,
    COURSE_FIGURE.blowsCritical,
];
const COURSE_SHAPE_WORDS: Record<CourseShape, string> = {
    turns: DETAILS_WORDS.shapeTurns,
    cumulative: DETAILS_WORDS.shapeCumulative,
    people: DETAILS_WORDS.shapePeople,
};
const COURSE_SHAPE_SUBS: Record<CourseShape, string> = {
    turns: DETAILS_WORDS.courseTurnsSub,
    cumulative: DETAILS_WORDS.courseCumulativeSub,
    people: DETAILS_WORDS.coursePeopleSub,
};
const TURN_KIND_TONES: Record<TurnKind, MarkTone> = {
    skill: MARK_TONE.solid,
    blow: MARK_TONE.faint,
    step: MARK_TONE.faint,
    lost: MARK_TONE.lost,
};
const TURN_LINE_LEGEND: readonly LegendGroup[] = [{
    heading: "",
    entries: [
        composeMarkEntry(MARK_SHAPE.band, MARK_TONE.solid, DETAILS_WORDS.turnSkill),
        composeMarkEntry(MARK_SHAPE.band, MARK_TONE.faint, DETAILS_WORDS.keyBlowOrStep),
        composeMarkEntry(MARK_SHAPE.band, MARK_TONE.lost, DETAILS_WORDS.turnLost),
        composeMarkEntry(MARK_SHAPE.cross, MARK_TONE.solid, DETAILS_WORDS.death),
        composeMarkEntry(MARK_SHAPE.tick, MARK_TONE.quiet, DETAILS_WORDS.stepBorder),
        { kind: LEGEND_KIND.pin, label: DETAILS_WORDS.keyPinned },
    ],
}];
const OWN_TURN_ENTRIES: readonly LegendEntry[] = [
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.solid, DETAILS_WORDS.turnSkill),
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.faint, DETAILS_WORDS.keyBlowOrStep),
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.lost, DETAILS_WORDS.turnLost),
];
const COOLDOWN_ENTRIES: readonly LegendEntry[] = [
    composeMarkEntry(MARK_SHAPE.diamond, MARK_TONE.solid, DETAILS_WORDS.legendUsed),
    composeMarkEntry(MARK_SHAPE.diamond, MARK_TONE.early, DETAILS_WORDS.legendEarly),
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.faint, DETAILS_WORDS.legendWaiting),
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.ready, DETAILS_WORDS.legendReady),
];
const STATUS_ENTRIES: readonly LegendEntry[] = [
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.solid, DETAILS_WORDS.legendStood),
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.stripes, DETAILS_WORDS.legendShifted),
    composeMarkEntry(MARK_SHAPE.band, MARK_TONE.gap, DETAILS_WORDS.legendGap),
];
const SKILLS_LEGEND: readonly LegendGroup[] = [{
    heading: "",
    entries: [
        ...COOLDOWN_ENTRIES,
        composeMarkEntry(MARK_SHAPE.band, MARK_TONE.quiet, DETAILS_WORDS.notUsed),
    ],
}];
const EFFECTS_LEGEND: readonly LegendGroup[] = [{ heading: "", entries: STATUS_ENTRIES }];
/** The person tab's runs, one a kind of row: its health and turns always, the rest where drawn. */
const PERSON_LEGEND = {
    health: {
        heading: DETAILS_WORDS.health,
        entries: [composeMarkEntry(MARK_SHAPE.band, MARK_TONE.faint, DETAILS_WORDS.keyHealth)],
    },
    turns: { heading: DETAILS_WORDS.ownTurns, entries: OWN_TURN_ENTRIES },
    cooldowns: { heading: DETAILS_WORDS.keyCooldowns, entries: COOLDOWN_ENTRIES },
    stated: {
        heading: DETAILS_WORDS.gameStated,
        entries: [composeMarkEntry(MARK_SHAPE.dot, MARK_TONE.solid, DETAILS_WORDS.keyStated)],
    },
    statuses: { heading: DETAILS_WORDS.keyStatuses, entries: STATUS_ENTRIES },
} satisfies Record<string, LegendGroup>;
const OVERVIEW_LEGEND: readonly LegendGroup[] = [{
    heading: "",
    entries: [
        composeMarkEntry(MARK_SHAPE.band, MARK_TONE.faint, DETAILS_WORDS.health),
        composeMarkEntry(MARK_SHAPE.tick, MARK_TONE.solid, DETAILS_WORDS.ownTurn),
        composeMarkEntry(MARK_SHAPE.tick, MARK_TONE.lost, DETAILS_WORDS.turnLost),
        composeMarkEntry(MARK_SHAPE.diamond, MARK_TONE.quiet, DETAILS_WORDS.turnSkill),
        composeMarkEntry(MARK_SHAPE.cross, MARK_TONE.solid, DETAILS_WORDS.death),
    ],
}];
const PEOPLE_LEGEND: readonly LegendGroup[] = [{
    heading: "",
    entries: [
        { kind: LEGEND_KIND.line, isBroken: false, label: DETAILS_WORDS.sideReader },
        { kind: LEGEND_KIND.line, isBroken: true, label: DETAILS_WORDS.sideOpposing },
        {
            kind: LEGEND_KIND.glyph,
            glyph: "+",
            ink: GLYPH_INK.plain,
            label: DETAILS_WORDS.keyAdded,
        },
    ],
}];
const RANKING_LEGEND: readonly LegendGroup[] = [{
    heading: "",
    entries: [
        {
            kind: LEGEND_KIND.glyph,
            glyph: "+",
            ink: GLYPH_INK.added,
            label: DETAILS_WORDS.keyAdded,
        },
    ],
}];
/** The log's signs, in the order its parts stand, then the lost turn's. */
const LOG_LEGEND: readonly LegendGroup[] = [{
    heading: "",
    entries: [
        composeGlyphEntry(TURN_GLYPH.dealt, GLYPH_INK.damage, DETAILS_WORDS.keyDealt),
        composeGlyphEntry(TURN_GLYPH.fall, GLYPH_INK.death, DETAILS_WORDS.death),
        composeGlyphEntry(TURN_GLYPH.taken, GLYPH_INK.damage, DETAILS_WORDS.keyTaken),
        composeGlyphEntry(TURN_GLYPH.given, GLYPH_INK.heal, DETAILS_WORDS.keyGiven),
        composeGlyphEntry(TURN_GLYPH.restored, GLYPH_INK.heal, DETAILS_WORDS.keyRestored),
        composeGlyphEntry(TURN_GLYPH.critical, GLYPH_INK.critical, DETAILS_WORDS.criticalBlow),
        composeGlyphEntry(TURN_GLYPH.bonus, GLYPH_INK.bonus, DETAILS_WORDS.keyBonus),
        composeGlyphEntry(TURN_GLYPH.stun, GLYPH_INK.status, DETAILS_WORDS.keyStun),
        composeGlyphEntry(TURN_GLYPH.wound, GLYPH_INK.status, DETAILS_WORDS.keyWound),
        composeGlyphEntry(TURN_GLYPH.stun, GLYPH_INK.plain, DETAILS_WORDS.turnLost),
    ],
}];
const BONUSES_LEGEND: readonly LegendGroup[] = [{
    heading: "",
    entries: [
        composeGlyphEntry(TURN_GLYPH.bonus, GLYPH_INK.plain, DETAILS_WORDS.keyBonus),
        composeGlyphEntry(TURN_GLYPH.stun, GLYPH_INK.plain, DETAILS_WORDS.keyStunOrLost),
        composeGlyphEntry(TURN_GLYPH.wound, GLYPH_INK.plain, DETAILS_WORDS.keyWound),
    ],
}];

export function presentDetails(
    fight: Readonly<DetailsFight>,
    choice: Readonly<DetailsChoice>,
): DetailsContent {
    const reading = composeDetailsReading(fight, choice);
    const tabs = DETAILS_TABS.map((tab) => ({
        label: TAB_WORDS[tab],
        isChosen: tab === choice.tab,
        mark: DETAILS_MARK.tab,
        stated: tab,
    }));
    const sides = Object.values(SIDE_CHOICE).map((side) => ({
        label: SIDE_CHOICE_WORDS[side],
        isChosen: side === choice.side,
        mark: DETAILS_MARK.side,
        stated: side,
    }));
    const focusByTurn = new Map(
        reading.turns.map((turn, turnIndex) => [
            turnIndex,
            { sourceId: turn.combatantId, targetId: turn.targetId },
        ]),
    );
    const inspected = choice.inspected;
    return {
        title: DETAILS_WORDS.title,
        subtitle: fight.heading,
        tabs,
        sides,
        turnLine: presentTurnLine(reading),
        blocks: presentDetailsBlocks(reading),
        focusedId: inspected?.kind === INSPECTED.person ? inspected.combatantId : null,
        figure: choice.figure,
        focusByTurn,
        inspector: presentInspector(reading),
        readouts: presentReadouts(reading),
        readoutIdle: choice.tab === DETAILS_TAB.course
            ? DETAILS_WORDS.readoutFollowing
            : DETAILS_WORDS.readoutIdle,
        isOnOptions: choice.isOnOptions,
    };
}

function composeDetailsReading(
    fight: Readonly<DetailsFight>,
    choice: Readonly<DetailsChoice>,
): DetailsReading {
    const view = fight.view;
    const turns = fight.fightTurns.turns;
    const combatants = [...view.roster.byId.values()].sort((left, right) =>
        calculateCombatantOrder(left, right, view.readerSide, fight.statistics)
    );
    const visible = combatants.filter((combatant) =>
        isSideShown(combatant.side, view.readerSide, choice.side)
    );
    const turnIndexesByCombatantId = new Map<number, number[]>();
    for (const [turnIndex, turn] of turns.entries()) {
        const turnIndexes = turnIndexesByCombatantId.get(turn.combatantId) ?? [];
        turnIndexes.push(turnIndex);
        turnIndexesByCombatantId.set(turn.combatantId, turnIndexes);
    }
    const healthsByCombatantId = new Map<number, [number, number][]>();
    for (const reading of fight.fightTurns.healthReadings) {
        const healths = healthsByCombatantId.get(reading.combatantId) ?? [];
        healths.push([Math.max(0, reading.turnIndex), reading.healthPercent]);
        healthsByCombatantId.set(reading.combatantId, healths);
    }
    const names = new Map(combatants.map((combatant) => [combatant.id, combatant.name]));
    const sides = [...new Set(visible.map((combatant) => combatant.side))].sort((left, right) =>
        calculateSideOrder(left, right, view.readerSide)
    );
    return {
        fight,
        choice,
        turns,
        turnCount: Math.max(1, turns.length),
        combatants,
        visible,
        turnIndexesByCombatantId,
        healthsByCombatantId,
        names,
        chosenId: lookupChosenCombatantId(fight, choice, combatants),
        pinnedIndex: choice.turnIndex ?? Math.max(0, turns.length - 1),
        sides,
    };
}

/** The reader's side before any other, then the sides in their own order. */
function calculateSideOrder(left: number, right: number, readerSide: number | null): number {
    const leftOurs = left === readerSide ? 0 : 1;
    const rightOurs = right === readerSide ? 0 : 1;
    if (leftOurs !== rightOurs) return leftOurs - rightOurs;
    return left - right;
}

/** The reader's side first, then whoever dealt the most, so the axis reads as the ranking does. */
function calculateCombatantOrder(
    left: Readonly<Combatant>,
    right: Readonly<Combatant>,
    readerSide: number | null,
    statistics: Readonly<FightStatistics>,
): number {
    const leftOurs = left.side === readerSide ? 0 : 1;
    const rightOurs = right.side === readerSide ? 0 : 1;
    if (leftOurs !== rightOurs) return leftOurs - rightOurs;
    const leftDealt = statistics.byCombatantId.get(left.id)?.damageDealt ?? 0;
    const rightDealt = statistics.byCombatantId.get(right.id)?.damageDealt ?? 0;
    return rightDealt - leftDealt;
}

function isSideShown(
    side: number,
    readerSide: number | null,
    sideChoice: PanelSideChoice,
): boolean {
    if (sideChoice === SIDE_CHOICE.everyone) return true;
    if (readerSide === null) return true;
    return (side === readerSide) === (sideChoice === SIDE_CHOICE.reader);
}

/** Whose track the person tab shows: the one chosen, else the reader, else their side's busiest. */
function lookupChosenCombatantId(
    fight: Readonly<DetailsFight>,
    choice: Readonly<DetailsChoice>,
    combatants: readonly Combatant[],
): number | null {
    if (choice.combatantId !== null) return choice.combatantId;
    if (choice.inspected?.kind === INSPECTED.person) return choice.inspected.combatantId;
    // The game states the cooldowns of the one reading it and nobody else's: whoever it stated
    // any for is the reader.
    const stated = fight.fightTurns.cooldownLanes.find((lane) => lane.statementsRead > 0);
    if (stated !== undefined) return stated.combatantId;
    let chosenId: number | null = null;
    let chosenUses = -1;
    for (const combatant of combatants) {
        if (combatant.side !== fight.view.readerSide) continue;
        const uses = fight.fightTurns.skillUses
            .filter((skillUses) => skillUses.combatantId === combatant.id)
            .reduce((total, skillUses) => total + skillUses.ownTurns.length, 0);
        if (uses <= chosenUses) continue;
        chosenId = combatant.id;
        chosenUses = uses;
    }
    return chosenId ?? combatants[0]?.id ?? null;
}

/**
 * The line of every turn, a row a side, standing over every tab: a band a turn in the colour of
 * whoever took it, a cross where somebody fell, and under it the borders of what the game sent at
 * once. Pressing a turn pins it, and the whole window stands after the turn pinned.
 */
function presentTurnLine(reading: Readonly<DetailsReading>): DetailsBlock {
    const pinned = reading.pinnedIndex;
    const lastIndex = Math.max(0, reading.turns.length - 1);
    const controls: DetailsControl[] = [
        composeTurnControl(DETAILS_WORDS.first, 0),
        composeTurnControl(DETAILS_WORDS.backTen, Math.max(0, pinned - TURNS_STEP_LONG)),
        composeTurnControl(DETAILS_WORDS.previous, Math.max(0, pinned - 1)),
        composeTurnControl(DETAILS_WORDS.next, Math.min(lastIndex, pinned + 1)),
        composeTurnControl(DETAILS_WORDS.forwardTen, Math.min(lastIndex, pinned + TURNS_STEP_LONG)),
        composeTurnControl(DETAILS_WORDS.last, lastIndex),
    ];
    // Either way to the nearest fall and the nearest lost turn, each worded as the step
    // controls are: the arrow on the side it goes to.
    const deaths = [...reading.fight.fightTurns.deathTurnIndexByCombatantId.values()]
        .sort((left, right) => left - right);
    const losses = [...reading.turns.keys()]
        .filter((turnIndex) => reading.turns[turnIndex]?.kind === TURN_KIND.lost);
    const jumps = [[DETAILS_WORDS.death, deaths], [DETAILS_WORDS.lost, losses]] as const;
    for (const [word, turnIndexes] of jumps) {
        const before = turnIndexes.filter((turnIndex) => turnIndex < pinned).at(-1);
        if (before !== undefined) {
            controls.push(
                composeTurnControl(`${DETAILS_WORDS.previous} ${word} #${before + 1}`, before),
            );
        }
        const after = turnIndexes.find((turnIndex) => turnIndex > pinned);
        if (after !== undefined) {
            controls.push(
                composeTurnControl(`${word} #${after + 1} ${DETAILS_WORDS.next}`, after),
            );
        }
    }
    const rows = reading.sides.map((side) => presentSideTurnRow(reading, side));
    rows.push(presentStepRow(reading));
    const isEnd = reading.choice.turnIndex === null;
    const title = `${DETAILS_WORDS.afterTurn} #${pinned + 1}`;
    return composeBlock(isEnd ? `${title}${ROW_SEPARATOR}${DETAILS_WORDS.fightEnd}` : title, "", {
        controls,
        chart: composeGlobalChart(reading, rows),
        legend: TURN_LINE_LEGEND,
    });
}

/** One side's turns on the line, and the crosses of whoever on it fell. */
function presentSideTurnRow(reading: Readonly<DetailsReading>, side: number): ChartRow {
    const marks: ChartMark[] = [];
    for (const [turnIndex, turn] of reading.turns.entries()) {
        const combatant = reading.fight.view.roster.byId.get(turn.combatantId);
        if (combatant?.side !== side) continue;
        const colour = lookupColourForProfession(combatant.profession);
        marks.push(
            composeGlobalMark(
                reading,
                MARK_SHAPE.band,
                TURN_KIND_TONES[turn.kind],
                turnIndex,
                colour,
            ),
        );
    }
    for (
        const [combatantId, deathTurnIndex] of reading.fight.fightTurns.deathTurnIndexByCombatantId
    ) {
        if (reading.fight.view.roster.byId.get(combatantId)?.side !== side) continue;
        marks.push(
            composeGlobalMark(reading, MARK_SHAPE.cross, MARK_TONE.solid, deathTurnIndex, null),
        );
    }
    return {
        label: presentSideWord(reading, side),
        sub: "",
        colour: lookupSideColour(reading, side),
        isHeading: false,
        isIndented: false,
        size: ROW_SIZE.regular,
        inspect: null,
        figure: null,
        marks,
        lines: [],
    };
}

/** A tick where a turn came in a later call of the game's than the turn before it. */
function presentStepRow(reading: Readonly<DetailsReading>): ChartRow {
    const marks: ChartMark[] = [];
    for (const [turnIndex, turn] of reading.turns.entries()) {
        const before = reading.turns[turnIndex - 1];
        if (before === undefined) continue;
        if (before.payloadIndex === turn.payloadIndex) continue;
        marks.push(composeGlobalMark(reading, MARK_SHAPE.tick, MARK_TONE.quiet, turnIndex, null));
    }
    return {
        label: DETAILS_WORDS.steps,
        sub: "",
        colour: null,
        isHeading: false,
        isIndented: false,
        size: ROW_SIZE.thin,
        inspect: null,
        figure: null,
        marks,
        lines: [],
    };
}

function presentSideWord(reading: Readonly<DetailsReading>, side: number): string {
    const readerSide = reading.fight.view.readerSide;
    if (readerSide === null) return `${DETAILS_WORDS.side} ${side}`;
    return side === readerSide ? DETAILS_WORDS.sideReader : DETAILS_WORDS.sideOpposing;
}

/** The reader's side in the panel's own ink for it, any other in the other's. */
function lookupSideColour(reading: Readonly<DetailsReading>, side: number): Colour {
    const readerSide = reading.fight.view.readerSide ?? reading.sides[0];
    return side === readerSide ? SIGNAL.ours : SIGNAL.theirs;
}

function presentDetailsBlocks(reading: Readonly<DetailsReading>): DetailsBlock[] {
    const tab = reading.choice.tab;
    if (tab === DETAILS_TAB.ranking) return [presentRankingBlock(reading)];
    if (tab === DETAILS_TAB.course) return [presentCourseBlock(reading)];
    if (tab === DETAILS_TAB.overview) return presentOverviewBlocks(reading);
    if (tab === DETAILS_TAB.skills) return [presentSkillsBlock(reading)];
    if (tab === DETAILS_TAB.effects) return [presentEffectsBlock(reading)];
    if (tab === DETAILS_TAB.bonuses) return [presentBonusesBlock(reading)];
    if (tab === DETAILS_TAB.turns) return presentTurnsBlocks(reading);
    return [presentPersonBlock(reading)];
}

/**
 * The panel's four figures after the pinned turn and what that one turn added to each, ranked as
 * the panel ranks its screen of the figure sorted by: everyone on one list, or a side at a time
 * where a reader split them, then the ends the game left out. The last turn's ranking is the
 * panel's own, and a row pressed enters it as the panel's does (ADR 0066).
 */
function presentRankingBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const pinned = reading.pinnedIndex;
    const metric = lookupRankingMetric(reading.choice.figure);
    const ranking = reading.fight.ranking;
    if (ranking !== null) {
        if (isRankingLevelOpen(ranking.levels)) {
            return presentLevelBlock(reading, metric, ranking.levels);
        }
    }
    const statistics = ranking?.statistics ?? reading.fight.statistics;
    const view = reading.fight.view;
    const screen = ranking?.screen ?? presentScreen(
        statistics,
        view.roster,
        metric,
        reading.choice.side,
        view.readerSide,
        NOTHING_SUSPECT,
    );
    const columns = RANKING_FIGURES.map((figure) => ({
        label: figure === metric
            ? `${FIGURE_WORDS[figure]} ${DETAILS_WORDS.sortedDown}`
            : FIGURE_WORDS[figure],
        isChosen: figure === metric,
        figure,
    }));
    const isSplitOffered = reading.choice.side === SIDE_CHOICE.everyone &&
        reading.sides.length > 1;
    const isSplit = isSplitOffered ? reading.choice.isSplit : false;
    const rows: DetailsTableRow[] = [];
    // Draw the people: a side at a time under its heading where they are split, else one list.
    if (isSplit) {
        for (const side of reading.sides) {
            rows.push({
                label: presentSideWord(reading, side),
                sub: "",
                colour: lookupSideColour(reading, side),
                sharePercent: null,
                inspect: null,
                drill: null,
                isHeading: true,
                isFallen: false,
                isHalfNamed: false,
                cells: RANKING_FIGURES.map((figure) => ({
                    figure: formatFigure(tallySideFigure(reading, figure, side, pinned)),
                    added: "",
                    isChosen: figure === metric,
                })),
            });
            for (const row of screen.rows) {
                if (row.side !== side) continue;
                rows.push(presentRankingPersonRow(reading, statistics, metric, row));
            }
        }
        // Somebody the roster sets on no side drawn stands after the sides, under none.
        for (const row of screen.rows) {
            if (row.side !== null && reading.sides.includes(row.side)) continue;
            rows.push(presentRankingPersonRow(reading, statistics, metric, row));
        }
    } else {
        for (const row of screen.rows) {
            rows.push(presentRankingPersonRow(reading, statistics, metric, row));
        }
    }
    // Draw the ends the game left out, and what reached no row, under the people as the panel
    // draws them: under a heading of their own where the people are split, or they read as the
    // last side's.
    const outsideCount = screen.pinned.length + (screen.outsideRanking === null ? 0 : 1);
    if (isSplit) {
        if (outsideCount > 0) {
            rows.push({
                label: DETAILS_WORDS.outsideSides,
                sub: "",
                colour: null,
                sharePercent: null,
                inspect: null,
                drill: null,
                isHeading: true,
                isFallen: false,
                isHalfNamed: false,
                cells: RANKING_FIGURES.map((figure) => ({
                    figure: "",
                    added: "",
                    isChosen: figure === metric,
                })),
            });
        }
    }
    for (const pinnedRow of screen.pinned) {
        rows.push(
            composeRankingRow(getWordsForUnnamedRow(pinnedRow.end), pinnedRow.fill, {
                metric,
                figure: pinnedRow.figure,
                drill: { kind: DRILL_STEP.unnamed, end: pinnedRow.end },
            }),
        );
    }
    const outside = screen.outsideRanking;
    if (outside !== null) {
        rows.push(
            composeRankingRow(PANEL_WORDS.outsideRow, outside.fill, {
                metric,
                figure: outside.figure,
                drill: null,
            }),
        );
    }
    const controls = isSplitOffered
        ? [{
            label: DETAILS_WORDS.splitSides,
            isChosen: isSplit,
            mark: DETAILS_MARK.split,
            stated: "",
        }]
        : [];
    return composeBlock(
        `${DETAILS_WORDS.rankingHeading} #${pinned + 1}`,
        DETAILS_WORDS.rankingSub,
        {
            controls,
            table: { heading: DETAILS_WORDS.person, columns, rows, isCompact: false },
            legend: RANKING_LEGEND,
        },
    );
}

/** Whether a level stands over the ranking: a pair and a part stand only under an opened row. */
function isRankingLevelOpen(levels: Readonly<OpenedLevels>): boolean {
    if (levels.opened !== null) return true;
    if (levels.unnamed !== null) return true;
    return levels.unnamedCut !== null;
}

/** A person's row of the ranking: their four figures after the turn, and what it added to each. */
function presentRankingPersonRow(
    reading: Readonly<DetailsReading>,
    statistics: Readonly<FightStatistics>,
    metric: PanelMetric,
    row: Readonly<PersonRow>,
): DetailsTableRow {
    const pinned = reading.pinnedIndex;
    const deathTurnIndex = reading.fight.fightTurns.deathTurnIndexByCombatantId.get(
        row.combatantId,
    );
    const isFallen = deathTurnIndex !== undefined && deathTurnIndex <= pinned;
    const figures = statistics.byCombatantId.get(row.combatantId);
    return {
        label: row.name ?? PANEL_WORDS.unknown,
        sub: isFallen ? `✕ #${(deathTurnIndex ?? 0) + 1}` : "",
        colour: lookupColourForProfession(row.profession),
        sharePercent: calculatePercent(row.fill, 1),
        inspect: encodeInspected({ kind: INSPECTED.person, combatantId: row.combatantId }),
        drill: encodeDrillStep({ kind: DRILL_STEP.row, combatantId: row.combatantId }),
        isHeading: false,
        isFallen,
        isHalfNamed: false,
        cells: RANKING_FIGURES.map((figure) => {
            const added = calculateFigureAdded(
                reading.fight.course,
                figure,
                row.combatantId,
                pinned,
            );
            return {
                figure: formatFigure(figures?.[figure] ?? 0),
                added: added > 0 ? `+${formatFigure(added)}` : "",
                isChosen: figure === metric,
            };
        }),
    };
}

/** A row of the ranking nobody stands behind: its figure under the column sorted by alone. */
function composeRankingRow(
    label: string,
    fill: number,
    stated: Readonly<{ metric: PanelMetric; figure: number; drill: DrillStep | null }>,
): DetailsTableRow {
    return {
        label,
        sub: "",
        colour: lookupColourForProfession(null),
        sharePercent: calculatePercent(fill, 1),
        inspect: null,
        drill: stated.drill === null ? null : encodeDrillStep(stated.drill),
        isHeading: false,
        isFallen: false,
        isHalfNamed: true,
        cells: RANKING_FIGURES.map((figure) => ({
            figure: figure === stated.metric ? formatFigure(stated.figure) : "",
            added: "",
            isChosen: figure === stated.metric,
        })),
    };
}

/**
 * The level a reader entered under the ranking, drawn as the panel draws it: a section a cut, each
 * headed by its total, a row a part with its share, and every row that opens anything marked to.
 * Above it the way it was reached, and the control back up a rung.
 */
function presentLevelBlock(
    reading: Readonly<DetailsReading>,
    metric: PanelMetric,
    levels: Readonly<OpenedLevels>,
): DetailsBlock {
    const noun = getNounForMetric(metric);
    const crumbs: string[] = [];
    const rows: DetailsTableRow[] = [];
    let note: string | null = null;
    // Name the way down: the person, then what under them, or the end left out and what under it.
    {
        const opened = levels.opened;
        const unnamedCut = levels.unnamedCut;
        if (opened !== null) {
            crumbs.push(opened.name ?? PANEL_WORDS.unknown);
            if (levels.pair !== null) crumbs.push(levels.pair.otherName ?? PANEL_WORDS.unknown);
            else if (levels.part !== null) {
                crumbs.push(getWordsForNamedPart(levels.part.part, metric));
            } else if (unnamedCut !== null) {
                crumbs.push(getWordsForUnnamedRow(getEndForPinned(unnamedCut.case)));
            }
        } else if (unnamedCut !== null) {
            crumbs.push(getWordsForUnnamedRow(getEndForPinned(unnamedCut.case)));
            crumbs.push(
                unnamedCut.opened === HALF_NAMED_OPENED.person
                    ? unnamedCut.row.name ?? PANEL_WORDS.unknown
                    : getWordsForKind(noun, unnamedCut.element),
            );
        } else if (levels.unnamed !== null) crumbs.push(getWordsForUnnamedRow(levels.unnamed.end));
    }
    if (levels.part !== null) {
        // Whom one part of the figure reached, and the end it left out.
        const partLevel = levels.part;
        rows.push(composeLevelSection(getWordsForOpponentCut(metric), partLevel.total));
        for (const row of partLevel.byOtherEnd.rows) rows.push(composeLevelPersonRow(row, null));
        const halfNamed = partLevel.byOtherEnd.halfNamed;
        if (halfNamed !== null) {
            const label = getWordsForUnnamedRow(getUnnamedEndForMetric(metric));
            rows.push(composeLevelRow(label, halfNamed, null, true));
        }
    } else if (levels.pair !== null) {
        // What passed between the two: the skills, then the kinds of damage.
        const pair = levels.pair;
        if (pair.parts.length > 0) rows.push(composeLevelSection(PANEL_WORDS.skills, pair.total));
        for (const row of pair.parts) {
            rows.push(composeLevelRow(getWordsForNamedPart(row.part, metric), row, null, false));
        }
        if (pair.byElement.rows.length > 0) {
            rows.push(composeLevelSection(PANEL_WORDS.damageKind, pair.total));
        }
        for (const row of pair.byElement.rows) {
            const label = getWordsForKind(PANEL_NOUN.damage, row.element);
            rows.push(composeLevelRow(label, row, null, false));
        }
    } else if (levels.unnamedCut !== null) {
        // A person's own keys, or a key's own people: one fold read both ways round.
        const unnamedCut = levels.unnamedCut;
        if (unnamedCut.opened === HALF_NAMED_OPENED.element) {
            const heading = getWordsForHalfNamedCut(unnamedCut.end);
            rows.push(composeLevelSection(heading, unnamedCut.total));
            for (const row of unnamedCut.rows) rows.push(composeLevelPersonRow(row, null));
            const neither = unnamedCut.neitherEnd;
            if (neither !== null) {
                rows.push(composeLevelRow(NEITHER_END_WORDS.label, neither, null, true));
            }
        } else rows.push(...presentElementRows(unnamedCut.kinds, metric, unnamedCut.total));
    } else if (levels.unnamed !== null) {
        // The end the game did name, person by person, and what the figure was dealt with.
        const unnamed = levels.unnamed;
        rows.push(composeLevelSection(getWordsForHalfNamedCut(unnamed.end), unnamed.total));
        for (const row of unnamed.rows) {
            const drill = { kind: DRILL_STEP.row, combatantId: row.combatantId } as const;
            rows.push(composeLevelPersonRow(row, drill));
        }
        if (unnamed.neitherEnd !== null) {
            rows.push(composeLevelRow(NEITHER_END_WORDS.label, unnamed.neitherEnd, null, true));
        }
        rows.push(...presentElementRows(unnamed.kinds, metric, unnamed.total));
    } else if (levels.opened !== null) {
        rows.push(...presentOpenedRows(levels.opened, metric));
        if (levels.opened.total === 0) note = getWordsForNothing(metric);
    }
    const back = {
        label: `${DETAILS_WORDS.previous} ${DETAILS_WORDS.back}`,
        isChosen: false,
        mark: DETAILS_MARK.back,
        stated: "",
    };
    const title = [`${DETAILS_WORDS.rankingHeading} #${reading.pinnedIndex + 1}`, ...crumbs];
    const columns = [
        { label: FIGURE_WORDS[metric], isChosen: true, figure: null },
        { label: DETAILS_WORDS.share, isChosen: false, figure: null },
    ];
    return composeBlock(title.join(` ${DETAILS_WORDS.crumbSeparator} `), DETAILS_WORDS.levelSub, {
        controls: [back],
        table: { heading: crumbs.at(-1) ?? "", columns, rows, isCompact: false },
        note,
    });
}

/** An opened person's figure: whom it reached, what it was done with, and what it was made of. */
function presentOpenedRows(
    opened: Readonly<OpenedLevelContent>,
    metric: PanelMetric,
): DetailsTableRow[] {
    const rows: DetailsTableRow[] = [];
    const cut = opened.byOtherEnd;
    if (cut.rows.length + (cut.halfNamed === null ? 0 : 1) > 0) {
        rows.push(composeLevelSection(getWordsForOpponentCut(metric), opened.total));
    }
    for (const row of cut.rows) {
        const drill = { kind: DRILL_STEP.row, combatantId: row.combatantId } as const;
        rows.push(composeLevelPersonRow(row, row.doesOpenPair ? drill : null));
    }
    if (cut.halfNamed !== null) {
        const end = getUnnamedEndForMetric(metric);
        const drill = cut.halfNamed.doesOpenPair
            ? { kind: DRILL_STEP.unnamed, end } as const
            : null;
        rows.push(composeLevelRow(getWordsForUnnamedRow(end), cut.halfNamed, drill, true));
    }
    // The skills, with the row closing them at the place its figure puts it.
    const skills = opened.bySkill;
    const skillRows = skills.rows.map((row) => {
        const drill = row.doesOpenPart ? { kind: DRILL_STEP.part, part: row.part } as const : null;
        return composeLevelRow(getWordsForNamedPart(row.part, metric), row, drill, false);
    });
    const closing = skills.closing;
    if (closing !== null) {
        const plainPart = { kind: OPENED_PART.plain } as const;
        const drill = closing.doesOpenPart
            ? { kind: DRILL_STEP.part, part: plainPart } as const
            : null;
        const closingAt = Math.min(Math.max(0, closing.rank - 1), skillRows.length);
        skillRows.splice(
            closingAt,
            0,
            composeLevelRow(getWordsForUnannounced(metric), closing, drill, false),
        );
    }
    if (skillRows.length > 0) {
        rows.push(composeLevelSection(PANEL_WORDS.skills, opened.total));
        rows.push(...skillRows);
    }
    if (skills.rest !== null) {
        rows.push(composeLevelRow(PANEL_WORDS.restOfKinds, skills.rest, null, true));
    }
    rows.push(...presentElementRows(opened.byElement, metric, opened.total));
    return rows;
}

/** A cut by kind under its heading, then what it could not give a row to, and what had no kind. */
function presentElementRows(
    cut: Readonly<ElementCut>,
    metric: PanelMetric,
    total: number,
): DetailsTableRow[] {
    const rows: DetailsTableRow[] = [];
    const noun = getNounForMetric(metric);
    for (const row of cut.rows) {
        const elementPart = { kind: OPENED_PART.element, element: row.element } as const;
        const drill = row.doesOpenPart
            ? { kind: DRILL_STEP.part, part: elementPart } as const
            : null;
        rows.push(composeLevelRow(getWordsForKind(noun, row.element), row, drill, false));
    }
    if (cut.rest !== null) {
        rows.push(composeLevelRow(PANEL_WORDS.restOfKinds, cut.rest, null, true));
    }
    if (cut.noKind !== null) {
        rows.push(composeLevelRow(PANEL_WORDS.withoutKind, cut.noKind, null, true));
    }
    if (rows.length === 0) return rows;
    return [composeLevelSection(getWordsForKindCut(metric), total), ...rows];
}

/** A section's heading row, carrying the figure the rows under it are a cut of. */
function composeLevelSection(label: string, total: number): DetailsTableRow {
    return {
        label,
        sub: "",
        colour: null,
        sharePercent: null,
        inspect: null,
        drill: null,
        isHeading: true,
        isFallen: false,
        isHalfNamed: false,
        cells: [
            { figure: formatFigure(total), added: "", isChosen: true },
            { figure: "", added: "", isChosen: false },
        ],
    };
}

/** A person on a level, in the ink of their profession, inspected by pointing at them. */
function composeLevelPersonRow(
    row: Readonly<PersonRow>,
    drill: DrillStep | null,
): DetailsTableRow {
    return {
        ...composeLevelRow(row.name ?? PANEL_WORDS.unknown, row, drill, false),
        colour: lookupColourForProfession(row.profession),
        inspect: encodeInspected({ kind: INSPECTED.person, combatantId: row.combatantId }),
    };
}

/** A row of a level: its figure and its share of the figure the level is a cut of. */
function composeLevelRow(
    label: string,
    row: Readonly<{ figure: number; fill: number; shareText: string }>,
    drill: DrillStep | null,
    isHalfNamed: boolean,
): DetailsTableRow {
    return {
        label,
        sub: "",
        colour: lookupColourForProfession(null),
        sharePercent: calculatePercent(row.fill, 1),
        inspect: null,
        drill: drill === null ? null : encodeDrillStep(drill),
        isHeading: false,
        isFallen: false,
        isHalfNamed,
        cells: [
            { figure: formatFigure(row.figure), added: "", isChosen: true },
            { figure: row.shareText, added: "", isChosen: false },
        ],
    };
}

/** What one turn added to a figure: the difference from the turn before it. */
function calculateFigureAdded(
    course: Readonly<FigureCourse>,
    figure: CourseFigure,
    combatantId: number,
    turnIndex: number,
): number {
    const before = turnIndex > 0 ? getFigureAfter(course, figure, combatantId, turnIndex - 1) : 0;
    return getFigureAfter(course, figure, combatantId, turnIndex) - before;
}

function getFigureAfter(
    course: Readonly<FigureCourse>,
    figure: CourseFigure,
    combatantId: number,
    turnIndex: number,
): number {
    return course.totalsByFigure[figure].get(combatantId)?.[turnIndex] ?? 0;
}

/** A side's figure after a turn: what its members shown stood at, together. */
function tallySideFigure(
    reading: Readonly<DetailsReading>,
    figure: CourseFigure,
    side: number,
    turnIndex: number,
): number {
    let total = 0;
    for (const combatant of reading.visible) {
        if (combatant.side !== side) continue;
        total += getFigureAfter(reading.fight.course, figure, combatant.id, turnIndex);
    }
    return total;
}

/**
 * Every figure of the whole fight on one axis of turns, a row a side, told apart by their place,
 * their ink and their word: what each turn added, or where each stood after it. Under them, the
 * legendary bonuses each turn showed and the turns somebody fell in.
 */
function presentCourseBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const pinned = reading.pinnedIndex;
    const shape = reading.choice.courseShape;
    const controls = COURSE_SHAPES.map((candidate) => ({
        label: COURSE_SHAPE_WORDS[candidate],
        isChosen: candidate === shape,
        mark: DETAILS_MARK.shape,
        stated: candidate,
    }));
    if (shape === COURSE_SHAPE.people) return presentPeopleCourseBlock(reading, controls);
    const rows: ChartRow[] = [];
    for (const figure of COURSE_CHART_FIGURES) {
        const series = reading.sides.map((side) => calculateSideSeries(reading, figure, side));
        const top = Math.max(1, ...series.flat());
        rows.push({
            label: FIGURE_WORDS[figure],
            sub: `${DETAILS_WORDS.untilTurn} #${pinned + 1}`,
            colour: null,
            isHeading: true,
            isIndented: false,
            size: ROW_SIZE.regular,
            inspect: null,
            figure,
            marks: [],
            lines: [],
        });
        for (const [sideIndex, side] of reading.sides.entries()) {
            rows.push({
                label: presentSideWord(reading, side),
                sub: formatFigure(tallySideFigure(reading, figure, side, pinned)),
                colour: lookupSideColour(reading, side),
                isHeading: false,
                isIndented: true,
                size: ROW_SIZE.tall,
                inspect: null,
                figure,
                marks: presentSeriesMarks(reading, series[sideIndex] ?? [], top, side),
                lines: [],
            });
        }
    }
    rows.push(...presentLegendaryRows(reading));
    const bar = shape === COURSE_SHAPE.cumulative
        ? DETAILS_WORDS.keyRunningSum
        : DETAILS_WORDS.keyTurnAdded;
    const legend: LegendGroup[] = [{
        heading: "",
        entries: [
            composeMarkEntry(MARK_SHAPE.band, MARK_TONE.solid, bar),
            composeMarkEntry(MARK_SHAPE.tick, MARK_TONE.solid, DETAILS_WORDS.keyBonus),
            composeMarkEntry(MARK_SHAPE.cross, MARK_TONE.solid, DETAILS_WORDS.death),
        ],
    }];
    return composeBlock(DETAILS_WORDS.courseTabHeading, COURSE_SHAPE_SUBS[shape], {
        controls,
        chart: composeFollowingChart(reading, rows),
        legend,
    });
}

/**
 * One figure, a line a person, on one axis of turns: where each stood after every turn, against
 * the highest anybody shown reached, the reader's side whole and the other broken. The list under
 * it ranks everybody by where they stood after the turn pinned, and pointing at one of them centres
 * the window on their line.
 */
function presentPeopleCourseBlock(
    reading: Readonly<DetailsReading>,
    shapeControls: readonly DetailsControl[],
): DetailsBlock {
    const pinned = reading.pinnedIndex;
    const course = reading.fight.course;
    const figure = reading.choice.figure;
    const figureControls = PEOPLE_FIGURES.map((candidate) => ({
        label: FIGURE_WORDS[candidate],
        isChosen: candidate === figure,
        mark: DETAILS_MARK.figure,
        stated: candidate,
    }));
    let top = 1;
    for (const combatant of reading.visible) {
        const totals = course.totalsByFigure[figure].get(combatant.id) ?? [];
        for (const total of totals) top = Math.max(top, total);
    }
    const readerSide = reading.fight.view.readerSide ?? reading.sides[0];
    const lines = reading.visible.map((combatant) => ({
        combatantId: combatant.id,
        colour: lookupColourForProfession(combatant.profession),
        isBroken: combatant.side !== readerSide,
        heightsPercent: (course.totalsByFigure[figure].get(combatant.id) ?? []).map((total) =>
            calculatePercent(total, top)
        ),
    }));
    const plot: ChartRow = {
        label: FIGURE_WORDS[figure],
        sub: `${DETAILS_WORDS.untilTurn} #${pinned + 1}`,
        colour: null,
        isHeading: false,
        isIndented: false,
        size: ROW_SIZE.regular,
        inspect: null,
        figure,
        marks: [],
        lines,
    };
    const inspected = reading.choice.inspected;
    const ranked = [...reading.visible].sort((left, right) =>
        calculateFigureOrder(course, figure, pinned, left.id, right.id)
    );
    const list = ranked.map((combatant) => {
        const added = calculateFigureAdded(course, figure, combatant.id, pinned);
        return {
            who: combatant.name,
            what: presentSideWord(reading, combatant.side),
            amount: formatFigure(getFigureAfter(course, figure, combatant.id, pinned)),
            tag: added > 0 ? `+${formatFigure(added)}` : "",
            colour: lookupColourForProfession(combatant.profession),
            inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
            turnIndex: null,
            isChosen: inspected?.kind === INSPECTED.person
                ? inspected.combatantId === combatant.id
                : false,
        };
    });
    return composeBlock(DETAILS_WORDS.courseTabHeading, DETAILS_WORDS.coursePeopleSub, {
        controls: [...shapeControls, ...figureControls],
        chart: composeFollowingChart(reading, [plot]),
        list,
        legend: PEOPLE_LEGEND,
    });
}

/** The larger figure after the turn first, as the panel ranks. */
function calculateFigureOrder(
    course: Readonly<FigureCourse>,
    figure: CourseFigure,
    turnIndex: number,
    leftId: number,
    rightId: number,
): number {
    return getFigureAfter(course, figure, rightId, turnIndex) -
        getFigureAfter(course, figure, leftId, turnIndex);
}

/** One side's figure turn by turn, in the shape chosen: what each turn added, or the running sum. */
function calculateSideSeries(
    reading: Readonly<DetailsReading>,
    figure: CourseFigure,
    side: number,
): number[] {
    const totals = reading.turns.map((_, turnIndex) =>
        tallySideFigure(reading, figure, side, turnIndex)
    );
    if (reading.choice.courseShape === COURSE_SHAPE.cumulative) return totals;
    return totals.map((total, turnIndex) => total - (totals[turnIndex - 1] ?? 0));
}

/** A band a run of turns standing at one figure, as tall as the figure against the tallest. */
function presentSeriesMarks(
    reading: Readonly<DetailsReading>,
    series: readonly number[],
    top: number,
    side: number,
): ChartMark[] {
    const colour = lookupSideColour(reading, side);
    const marks: ChartMark[] = [];
    let runFrom = 0;
    for (const [turnIndex, figure] of series.entries()) {
        if (series[turnIndex + 1] === figure) continue;
        if (figure > 0) {
            marks.push({
                shape: MARK_SHAPE.band,
                tone: MARK_TONE.solid,
                fromPercent: calculatePercent(runFrom, reading.turnCount),
                widthPercent: calculatePercent(turnIndex + 1 - runFrom, reading.turnCount),
                heightPercent: calculatePercent(figure, top),
                colour,
                inspect: null,
                turnIndex: runFrom,
            });
        }
        runFrom = turnIndex + 1;
    }
    return marks;
}

/** The legendary bonuses each turn showed, a row a side, and the turns somebody fell in. */
function presentLegendaryRows(reading: Readonly<DetailsReading>): ChartRow[] {
    const pinned = reading.pinnedIndex;
    const rows: ChartRow[] = [{
        label: DETAILS_WORDS.legendary,
        sub: `${DETAILS_WORDS.untilTurn} #${pinned + 1}`,
        colour: null,
        isHeading: true,
        isIndented: false,
        size: ROW_SIZE.regular,
        inspect: null,
        figure: null,
        marks: [],
        lines: [],
    }];
    for (const side of reading.sides) {
        const marks: ChartMark[] = [];
        let fired = 0;
        for (const firing of reading.fight.course.legendaryFirings) {
            if (reading.fight.view.roster.byId.get(firing.holderId)?.side !== side) continue;
            if (firing.turnIndex <= pinned) fired += firing.count;
            marks.push(
                composeGlobalMark(
                    reading,
                    MARK_SHAPE.tick,
                    MARK_TONE.solid,
                    firing.turnIndex,
                    lookupSideColour(reading, side),
                ),
            );
        }
        rows.push({
            label: presentSideWord(reading, side),
            sub: formatFigure(fired),
            colour: lookupSideColour(reading, side),
            isHeading: false,
            isIndented: true,
            size: ROW_SIZE.regular,
            inspect: null,
            figure: null,
            marks,
            lines: [],
        });
    }
    const deaths: ChartMark[] = [];
    let fallen = 0;
    for (
        const [combatantId, deathTurnIndex] of reading.fight.fightTurns.deathTurnIndexByCombatantId
    ) {
        if (!reading.visible.some((combatant) => combatant.id === combatantId)) continue;
        if (deathTurnIndex <= pinned) fallen += 1;
        deaths.push(
            composeGlobalMark(reading, MARK_SHAPE.cross, MARK_TONE.solid, deathTurnIndex, null),
        );
    }
    rows.push({
        label: DETAILS_WORDS.fallen,
        sub: formatFigure(fallen),
        colour: null,
        isHeading: true,
        isIndented: false,
        size: ROW_SIZE.regular,
        inspect: null,
        figure: null,
        marks: deaths,
        lines: [],
    });
    return rows;
}

function presentOverviewBlocks(reading: Readonly<DetailsReading>): DetailsBlock[] {
    const fightTurns = reading.fight.fightTurns;
    const view = reading.fight.view;
    const ours = reading.combatants.filter((combatant) => combatant.side === view.readerSide);
    const gaps = composeGapRows(reading);
    const waits = composeWaitRows(reading);
    const unused = composeUnusedRows(reading);
    const fallen = reading.combatants.filter((combatant) =>
        fightTurns.deathTurnIndexByCombatantId.has(combatant.id)
    );
    const skillTurns = reading.turns.filter((turn) => turn.kind === TURN_KIND.skill);
    const skillNames = new Set(skillTurns.map((turn) => turn.skillName));
    const longestGap = gaps[0]?.amount ?? DETAILS_WORDS.none;
    const tiles: DetailsTile[] = [
        {
            label: DETAILS_WORDS.combatants,
            figure: formatFigure(reading.combatants.length),
            sub: `${DETAILS_WORDS.sideReader} ${ours.length}${ROW_SEPARATOR}` +
                `${DETAILS_WORDS.sideOpposing} ${reading.combatants.length - ours.length}`,
        },
        {
            label: DETAILS_WORDS.skillUses,
            figure: formatFigure(skillTurns.length),
            sub: `${skillNames.size} ${DETAILS_WORDS.distinct}`,
        },
        {
            label: DETAILS_WORDS.gaps,
            figure: formatFigure(gaps.length),
            sub: gaps.length === 0 ? DETAILS_WORDS.none : `${DETAILS_WORDS.longest}: ${longestGap}`,
        },
        {
            label: DETAILS_WORDS.waitedReady,
            figure: formatFigure(waits.length),
            sub: DETAILS_WORDS.waitedReadySub,
        },
        {
            label: DETAILS_WORDS.neverUsed,
            figure: formatFigure(unused.length),
            sub: DETAILS_WORDS.neverUsedSub,
        },
        {
            label: DETAILS_WORDS.fallen,
            figure: formatFigure(fallen.length),
            sub: fallen.length === 0
                ? DETAILS_WORDS.nobody
                : fallen.map((combatant) => combatant.name).join(", "),
        },
    ];
    const rows = reading.visible.map((combatant) => presentCourseRow(reading, combatant));
    const standout = [
        ...gaps.slice(0, STANDOUT_ROWS),
        ...waits.slice(0, STANDOUT_ROWS),
        ...unused.slice(0, STANDOUT_ROWS),
    ];
    return [
        composeBlock(DETAILS_WORDS.figuresHeading, DETAILS_WORDS.figuresSub, { tiles }),
        composeBlock(DETAILS_WORDS.courseHeading, DETAILS_WORDS.courseSub, {
            chart: composeGlobalChart(reading, rows),
            legend: OVERVIEW_LEGEND,
        }),
        composeBlock(DETAILS_WORDS.standoutHeading, DETAILS_WORDS.standoutSub, {
            list: standout,
            note: standout.length === 0 ? DETAILS_NOTES.noGaps : null,
        }),
    ];
}

function composeBlock(
    title: string,
    subtitle: string,
    parts: Readonly<Partial<DetailsBlock>>,
): DetailsBlock {
    return {
        title,
        subtitle,
        controls: parts.controls ?? [],
        choosers: parts.choosers ?? [],
        tiles: parts.tiles ?? [],
        chart: parts.chart ?? null,
        table: parts.table ?? null,
        list: parts.list ?? [],
        turnLog: parts.turnLog ?? [],
        legend: composeLegend(parts.legend ?? [], parts.chart ?? null),
        note: parts.note ?? null,
    };
}

/**
 * The key of what a block draws: a mark's entry where its chart draws one of that shape and tone,
 * in the ink of the first inked, a line's where a line of its kind stands, the pin where a turn is
 * pinned, and a run with nothing left in it dropped. A sign in the text is keyed whole.
 */
function composeLegend(
    groups: readonly LegendGroup[],
    chart: Readonly<DetailsChart> | null,
): LegendGroup[] {
    const marks = (chart?.rows ?? []).flatMap((row) => row.marks);
    const lines = (chart?.rows ?? []).flatMap((row) => row.lines);
    const keyed: LegendGroup[] = [];
    for (const group of groups) {
        const entries: LegendEntry[] = [];
        for (const legendEntry of group.entries) {
            if (legendEntry.kind === LEGEND_KIND.mark) {
                const drawn = marks
                    .filter((mark) => mark.shape === legendEntry.shape)
                    .filter((mark) => mark.tone === legendEntry.tone);
                if (drawn.length === 0) continue;
                const colour = drawn.find((mark) => mark.colour !== null)?.colour ?? null;
                entries.push({ ...legendEntry, colour });
            } else if (legendEntry.kind === LEGEND_KIND.line) {
                if (!lines.some((line) => line.isBroken === legendEntry.isBroken)) continue;
                entries.push(legendEntry);
            } else if (legendEntry.kind === LEGEND_KIND.pin) {
                if ((chart?.pinnedColumn ?? null) === null) continue;
                entries.push(legendEntry);
            } else entries.push(legendEntry);
        }
        if (entries.length > 0) keyed.push({ heading: group.heading, entries });
    }
    return keyed;
}

function composeMarkEntry(shape: MarkShape, tone: MarkTone, label: string): LegendEntry {
    return { kind: LEGEND_KIND.mark, shape, tone, colour: null, label };
}

function composeGlyphEntry(glyph: string, ink: GlyphInk, label: string): LegendEntry {
    return { kind: LEGEND_KIND.glyph, glyph, ink, label };
}

/** One person over the whole fight: health, a tick a turn, a diamond a skill, a cross a fall. */
function presentCourseRow(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
): ChartRow {
    const colour = lookupColourForProfession(combatant.profession);
    const marks: ChartMark[] = [...presentHealthMarks(reading, combatant.id, colour)];
    const turnIndexes = reading.turnIndexesByCombatantId.get(combatant.id) ?? [];
    for (const turnIndex of turnIndexes) {
        const turn = reading.turns[turnIndex];
        if (turn === undefined) continue;
        // A lost turn is a shorter tick in the same ink: its height says it, not a signal.
        const tone = turn.kind === TURN_KIND.lost ? MARK_TONE.lost : MARK_TONE.solid;
        marks.push(composeGlobalMark(reading, MARK_SHAPE.tick, tone, turnIndex, colour));
        if (turn.kind !== TURN_KIND.skill) continue;
        marks.push(
            composeGlobalMark(reading, MARK_SHAPE.diamond, MARK_TONE.quiet, turnIndex, null),
        );
    }
    const deathTurnIndex = reading.fight.fightTurns.deathTurnIndexByCombatantId.get(combatant.id);
    if (deathTurnIndex !== undefined) {
        marks.push(
            composeGlobalMark(reading, MARK_SHAPE.cross, MARK_TONE.solid, deathTurnIndex, null),
        );
    }
    return {
        label: combatant.name,
        sub: formatCountedNoun(turnIndexes.length, COUNTED_NOUN_WORDS.turns),
        colour,
        isHeading: false,
        isIndented: false,
        size: ROW_SIZE.tall,
        inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
        figure: null,
        marks,
        lines: [],
    };
}

/** Health as bands from each reading to the next, as tall as the percent read. */
function presentHealthMarks(
    reading: Readonly<DetailsReading>,
    combatantId: number,
    colour: Colour,
): ChartMark[] {
    const healths = reading.healthsByCombatantId.get(combatantId) ?? [];
    const marks: ChartMark[] = [];
    for (const [index, [turnIndex, healthPercent]] of healths.entries()) {
        const untilTurnIndex = healths[index + 1]?.[0] ?? reading.turnCount;
        if (untilTurnIndex <= turnIndex) continue;
        marks.push({
            shape: MARK_SHAPE.band,
            tone: MARK_TONE.faint,
            fromPercent: calculatePercent(turnIndex, reading.turnCount),
            widthPercent: calculatePercent(untilTurnIndex - turnIndex, reading.turnCount),
            heightPercent: Math.min(PERCENT_WHOLE, Math.max(0, healthPercent)),
            colour,
            inspect: null,
            turnIndex: null,
        });
    }
    return marks;
}

function composeGlobalMark(
    reading: Readonly<DetailsReading>,
    shape: MarkShape,
    tone: MarkTone,
    turnIndex: number,
    colour: Colour | null,
): ChartMark {
    return {
        shape,
        tone,
        fromPercent: calculatePercent(turnIndex, reading.turnCount),
        widthPercent: calculatePercent(1, reading.turnCount),
        heightPercent: null,
        colour,
        inspect: null,
        turnIndex,
    };
}

function calculatePercent(count: number, whole: number): number {
    if (whole <= 0) return 0;
    return count / whole * PERCENT_WHOLE;
}

/** The axis of every turn in the record's order, a column a turn. */
function composeGlobalChart(
    reading: Readonly<DetailsReading>,
    rows: readonly ChartRow[],
): DetailsChart {
    const columns = reading.turns.map((_, turnIndex) => turnIndex);
    return {
        ticks: composeTicks(reading.turns.length, (index) => `#${index + 1}`),
        rows,
        columns,
        pinnedColumn: reading.choice.turnIndex,
        doesFollowPointer: false,
    };
}

/** The course's chart, which pins the turn under the pointer as it moves across. */
function composeFollowingChart(
    reading: Readonly<DetailsReading>,
    rows: readonly ChartRow[],
): DetailsChart {
    return { ...composeGlobalChart(reading, rows), doesFollowPointer: true };
}

function composeTicks(count: number, formatTick: (index: number) => string): ChartTick[] {
    const spacing = TICK_SPACINGS.find(([widest]) => count <= widest)?.[1] ?? TICK_SPACING_WIDEST;
    const ticks: ChartTick[] = [];
    for (let index = 0; index < count; index += spacing) {
        ticks.push({
            percent: calculatePercent(index, Math.max(1, count)),
            label: formatTick(index),
        });
    }
    return ticks;
}

/** Every gap in an effect, longest first, each opening the gap in the inspector. */
function composeGapRows(reading: Readonly<DetailsReading>): DetailsListRow[] {
    const rows: { length: number; row: DetailsListRow }[] = [];
    for (const lane of reading.fight.fightTurns.statusLanes) {
        const combatant = reading.fight.view.roster.byId.get(lane.combatantId);
        if (combatant === undefined) continue;
        if (!reading.visible.includes(combatant)) continue;
        for (const gap of lane.gaps) {
            const length = gap.toOwnTurn - gap.fromOwnTurn + 1;
            rows.push({
                length,
                row: {
                    who: combatant.name,
                    what: `${DETAILS_WORDS.without}: ${presentStatusWord(reading, lane.bit)}` +
                        `${ROW_SEPARATOR}${formatOwnSpan(gap)}`,
                    amount: formatCountedNoun(length, COUNTED_NOUN_WORDS.turns),
                    tag: "",
                    colour: lookupColourForProfession(combatant.profession),
                    inspect: encodeInspected({
                        kind: INSPECTED.status,
                        combatantId: lane.combatantId,
                        bit: lane.bit,
                        ownTurn: gap.fromOwnTurn,
                    }),
                    turnIndex: null,
                    isChosen: false,
                },
            });
        }
    }
    return rows.sort((left, right) => right.length - left.length).map((ranked) => ranked.row);
}

/** Every skill's longest stretch ready and unused after its first use, longest first. */
function composeWaitRows(reading: Readonly<DetailsReading>): DetailsListRow[] {
    const rows: { length: number; row: DetailsListRow }[] = [];
    for (const lane of reading.fight.fightTurns.cooldownLanes) {
        const combatant = reading.fight.view.roster.byId.get(lane.combatantId);
        if (combatant === undefined) continue;
        if (!reading.visible.includes(combatant)) continue;
        const firstUsedTurn = lane.stretches.find((stretch) => stretch.part !== COOLDOWN_PART.ready)
            ?.fromOwnTurn ?? 0;
        const waits = lane.stretches.filter((stretch) =>
            stretch.part === COOLDOWN_PART.ready && stretch.fromOwnTurn > firstUsedTurn
        );
        const longest = waits.sort((left, right) =>
            calculateSpanLength(right) - calculateSpanLength(left)
        )[0];
        if (longest === undefined) continue;
        const length = calculateSpanLength(longest);
        rows.push({
            length,
            row: {
                who: combatant.name,
                what: `„${lane.skillName}” ${DETAILS_WORDS.waitedReadyRow}${ROW_SEPARATOR}` +
                    formatOwnSpan(longest),
                amount: formatCountedNoun(length, COUNTED_NOUN_WORDS.turns),
                tag: lane.cooldownTurns === null
                    ? ""
                    : `${DETAILS_WORDS.cooldown} ${lane.cooldownTurns}`,
                colour: lookupColourForProfession(combatant.profession),
                inspect: encodeInspected({
                    kind: INSPECTED.cooldown,
                    combatantId: lane.combatantId,
                    skillName: lane.skillName,
                    ownTurn: longest.fromOwnTurn,
                }),
                turnIndex: null,
                isChosen: false,
            },
        });
    }
    return rows.sort((left, right) => right.length - left.length).map((ranked) => ranked.row);
}

function calculateSpanLength(span: Readonly<OwnTurnSpan>): number {
    return span.toOwnTurn - span.fromOwnTurn + 1;
}

/**
 * Who of a profession and a side never used a skill another of them did. "Never" is "not seen in
 * this fight": the game does not say who has a skill at all.
 */
function composeUnusedRows(reading: Readonly<DetailsReading>): DetailsListRow[] {
    const rows: DetailsListRow[] = [];
    for (const skillName of lookupSkillNames(reading)) {
        const users = lookupSkillUsers(reading, skillName);
        for (const combatant of lookupSkillNonUsers(reading, users)) {
            rows.push({
                who: combatant.name,
                what: `${DETAILS_WORDS.neverUsedRow} „${skillName}”`,
                amount: "",
                tag: `${DETAILS_WORDS.usedBy}: ${users.map((user) => user.name).join(", ")}`,
                colour: lookupColourForProfession(combatant.profession),
                inspect: encodeInspected({ kind: INSPECTED.skill, skillName }),
                turnIndex: null,
                isChosen: false,
            });
        }
    }
    return rows;
}

/** Every skill used, in the order of its first use. */
function lookupSkillNames(reading: Readonly<DetailsReading>): string[] {
    const skillNames: string[] = [];
    for (const turn of reading.turns) {
        if (turn.skillName === null) continue;
        if (skillNames.includes(turn.skillName)) continue;
        skillNames.push(turn.skillName);
    }
    return skillNames;
}

function lookupSkillUsers(reading: Readonly<DetailsReading>, skillName: string): Combatant[] {
    const userIds = reading.fight.fightTurns.skillUses
        .filter((skillUses) => skillUses.skillName === skillName)
        .map((skillUses) => skillUses.combatantId);
    return reading.combatants.filter((combatant) => userIds.includes(combatant.id));
}

/** Those shown who share a profession and a side with a user, and did not use it themselves. */
function lookupSkillNonUsers(
    reading: Readonly<DetailsReading>,
    users: readonly Combatant[],
): Combatant[] {
    return reading.visible.filter((combatant) => {
        if (users.includes(combatant)) return false;
        if (combatant.profession === null) return false;
        return users.some((user) =>
            user.profession === combatant.profession && user.side === combatant.side
        );
    });
}

function presentStatusWord(reading: Readonly<DetailsReading>, bit: number): string {
    const key = reading.fight.statusNames[bit];
    if (key === undefined) return DETAILS_WORDS.statusUnnamed;
    return STATUS_WORD_BY_KEY.get(key) ?? DETAILS_WORDS.statusUnnamed;
}

function formatOwnSpan(span: Readonly<OwnTurnSpan>): string {
    if (span.fromOwnTurn === span.toOwnTurn) return `${DETAILS_WORDS.ownTurn} ${span.fromOwnTurn}`;
    return `${DETAILS_WORDS.ownTurns} ${span.fromOwnTurn}–${span.toOwnTurn}`;
}

/** Each skill as a row of uses, and the one opened as a lane per user and a row per non-user. */
function presentSkillsBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const rows: ChartRow[] = [];
    const lanes = reading.fight.fightTurns.cooldownLanes;
    for (const skillName of lookupSkillNames(reading)) {
        const users = lookupSkillUsers(reading, skillName).filter((combatant) =>
            reading.visible.includes(combatant)
        );
        if (users.length === 0) continue;
        const skillLanes = lanes.filter((lane) => lane.skillName === skillName);
        const marks: ChartMark[] = [];
        for (const turnIndex of lookupSkillTurnIndexes(reading, skillName)) {
            const turn = reading.turns[turnIndex];
            const user = turn === undefined
                ? undefined
                : reading.fight.view.roster.byId.get(turn.combatantId);
            if (user === undefined) continue;
            if (!reading.visible.includes(user)) continue;
            const colour = lookupColourForProfession(user.profession);
            marks.push(
                composeGlobalMark(reading, MARK_SHAPE.diamond, MARK_TONE.solid, turnIndex, colour),
            );
        }
        rows.push({
            label: skillName,
            sub: presentCooldownWords(skillLanes[0] ?? null),
            colour: null,
            isHeading: true,
            isIndented: false,
            size: ROW_SIZE.regular,
            inspect: encodeInspected({ kind: INSPECTED.skill, skillName }),
            figure: null,
            marks,
            lines: [],
        });
        if (reading.choice.skillName !== skillName) continue;
        for (const user of users) {
            const lane = skillLanes.find((skillLane) => skillLane.combatantId === user.id);
            if (lane === undefined) continue;
            rows.push(presentLaneRow(reading, user, lane, false));
        }
        for (const combatant of lookupSkillNonUsers(reading, users)) {
            rows.push({
                label: combatant.name,
                sub: DETAILS_WORDS.notUsed,
                colour: lookupColourForProfession(combatant.profession),
                isHeading: false,
                isIndented: true,
                size: ROW_SIZE.regular,
                inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
                figure: null,
                marks: [composeSpanMark(0, PERCENT_WHOLE, MARK_TONE.quiet, null, null)],
                lines: [],
            });
        }
    }
    return composeBlock(DETAILS_WORDS.skillsHeading, DETAILS_WORDS.skillsSub, {
        chart: composeGlobalChart(reading, rows),
        legend: SKILLS_LEGEND,
    });
}

function lookupSkillTurnIndexes(reading: Readonly<DetailsReading>, skillName: string): number[] {
    const turnIndexes: number[] = [];
    for (const skillUses of reading.fight.fightTurns.skillUses) {
        if (skillUses.skillName !== skillName) continue;
        turnIndexes.push(...skillUses.turnIndexes);
    }
    return turnIndexes;
}

function presentCooldownWords(lane: Readonly<CooldownLane> | null): string {
    if (lane === null) return "";
    if (lane.isLevelDependent) return DETAILS_WORDS.cooldownByLevel;
    if (lane.cooldownTurns === null) return "";
    return `${DETAILS_WORDS.cooldown} ${lane.cooldownTurns}`;
}

function composeSpanMark(
    fromPercent: number,
    widthPercent: number,
    tone: MarkTone,
    colour: Colour | null,
    inspect: string | null,
): ChartMark {
    return {
        shape: MARK_SHAPE.band,
        tone,
        fromPercent,
        widthPercent,
        heightPercent: null,
        colour,
        inspect,
        turnIndex: null,
    };
}

/**
 * One person's lane of one skill: each stretch on the axis it is drawn on. On the whole fight's
 * axis an own turn stands from that turn to the person's next one.
 */
function presentLaneRow(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
    lane: Readonly<CooldownLane>,
    isOwnAxis: boolean,
): ChartRow {
    const colour = lookupColourForProfession(combatant.profession);
    const marks: ChartMark[] = [];
    for (const stretch of lane.stretches) {
        const span = composeAxisSpan(reading, combatant.id, stretch, isOwnAxis);
        const inspect = encodeInspected({
            kind: INSPECTED.cooldown,
            combatantId: combatant.id,
            skillName: lane.skillName,
            ownTurn: stretch.fromOwnTurn,
        });
        const tone = COOLDOWN_PART_TONES[stretch.part];
        if (stretch.part === COOLDOWN_PART.used || stretch.part === COOLDOWN_PART.early) {
            const turnIndex = reading.turnIndexesByCombatantId.get(combatant.id)?.[
                stretch.fromOwnTurn - 1
            ] ?? null;
            // An early use is drawn in the signal's own ink, which the profession's would hide.
            const inked = stretch.part === COOLDOWN_PART.early ? null : colour;
            marks.push({
                ...composeSpanMark(span[0], span[1], tone, inked, inspect),
                shape: MARK_SHAPE.diamond,
                turnIndex,
            });
        } else marks.push(composeSpanMark(span[0], span[1], tone, colour, inspect));
    }
    return {
        label: isOwnAxis ? lane.skillName : combatant.name,
        sub: isOwnAxis ? presentCooldownWords(lane) : formatCountedNoun(
            lane.stretches.filter((stretch) =>
                stretch.part === COOLDOWN_PART.used || stretch.part === COOLDOWN_PART.early
            ).length,
            COUNTED_NOUN_WORDS.uses,
        ),
        colour,
        isHeading: false,
        isIndented: !isOwnAxis,
        size: ROW_SIZE.regular,
        inspect: encodeInspected({ kind: INSPECTED.skill, skillName: lane.skillName }),
        figure: null,
        marks,
        lines: [],
    };
}

/** Where a run of a person's own turns stands, as a start and a width in percent of the axis. */
function composeAxisSpan(
    reading: Readonly<DetailsReading>,
    combatantId: number,
    span: Readonly<OwnTurnSpan>,
    isOwnAxis: boolean,
): readonly [number, number] {
    const turnIndexes = reading.turnIndexesByCombatantId.get(combatantId) ?? [];
    if (isOwnAxis) {
        const whole = Math.max(1, turnIndexes.length);
        return [
            calculatePercent(span.fromOwnTurn - 1, whole),
            calculatePercent(calculateSpanLength(span), whole),
        ];
    }
    const fromTurnIndex = turnIndexes[span.fromOwnTurn - 1] ?? reading.turnCount;
    const untilTurnIndex = turnIndexes[span.toOwnTurn] ?? reading.turnCount;
    return [
        calculatePercent(fromTurnIndex, reading.turnCount),
        calculatePercent(Math.max(1, untilTurnIndex - fromTurnIndex), reading.turnCount),
    ];
}

/** Each person's statuses, a lane each, on the whole fight's axis. */
function presentEffectsBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const rows: ChartRow[] = [];
    for (const combatant of reading.visible) {
        const lanes = reading.fight.fightTurns.statusLanes.filter((lane) =>
            lane.combatantId === combatant.id
        );
        const turnsTaken = reading.turnIndexesByCombatantId.get(combatant.id)?.length ?? 0;
        rows.push({
            label: combatant.name,
            sub: lanes.length === 0
                ? DETAILS_WORDS.nothingCarried
                : formatCountedNoun(turnsTaken, COUNTED_NOUN_WORDS.turns),
            colour: lookupColourForProfession(combatant.profession),
            isHeading: true,
            isIndented: false,
            size: ROW_SIZE.regular,
            inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
            figure: null,
            marks: [],
            lines: [],
        });
        for (const lane of lanes) rows.push(presentStatusRow(reading, combatant, lane, false));
    }
    return composeBlock(DETAILS_WORDS.effectsHeading, DETAILS_WORDS.effectsSub, {
        chart: composeGlobalChart(reading, rows),
        legend: EFFECTS_LEGEND,
        note: DETAILS_NOTES.auras,
    });
}

/** One status on one bearer: its runs, and its gaps hatched. */
function presentStatusRow(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
    lane: Readonly<StatusLane>,
    isOwnAxis: boolean,
): ChartRow {
    // A status stands in its bearer's ink, as everything else about them does.
    const colour = lookupColourForProfession(combatant.profession);
    const marks: ChartMark[] = [];
    for (const run of composeStatusRuns(lane.marks)) {
        const tone = STATUS_MARK_TONES[run.mark];
        if (tone === null) continue;
        const span = composeAxisSpan(reading, combatant.id, run, isOwnAxis);
        const inspect = encodeInspected({
            kind: INSPECTED.status,
            combatantId: combatant.id,
            bit: lane.bit,
            ownTurn: run.fromOwnTurn,
        });
        marks.push(composeSpanMark(span[0], span[1], tone, colour, inspect));
    }
    for (const gap of lane.gaps) {
        const span = composeAxisSpan(reading, combatant.id, gap, isOwnAxis);
        const inspect = encodeInspected({
            kind: INSPECTED.status,
            combatantId: combatant.id,
            bit: lane.bit,
            ownTurn: gap.fromOwnTurn,
        });
        marks.push(composeSpanMark(span[0], span[1], MARK_TONE.gap, null, inspect));
    }
    const stood = lane.marks.filter((mark) => mark === STATUS_MARK.stood).length;
    return {
        label: presentStatusWord(reading, lane.bit),
        sub: `${stood}/${lane.marks.length}`,
        colour: null,
        isHeading: false,
        isIndented: !isOwnAxis,
        size: ROW_SIZE.regular,
        inspect: null,
        figure: null,
        marks,
        lines: [],
    };
}

/** The runs of one mark along a lane. */
function composeStatusRuns(
    marks: readonly StatusMark[],
): { mark: StatusMark; fromOwnTurn: number; toOwnTurn: number }[] {
    const runs: { mark: StatusMark; fromOwnTurn: number; toOwnTurn: number }[] = [];
    for (const [index, mark] of marks.entries()) {
        const ownTurn = index + 1;
        const standing = runs.at(-1);
        if (standing?.mark === mark) {
            runs[runs.length - 1] = { ...standing, toOwnTurn: ownTurn };
            continue;
        }
        runs.push({ mark, fromOwnTurn: ownTurn, toOwnTurn: ownTurn });
    }
    return runs;
}

/** Every turn of the fight, a row each in the record's order, which the line over the tabs pins. */
function presentTurnsBlocks(reading: Readonly<DetailsReading>): DetailsBlock[] {
    const turnLog = reading.turns.map((turn, turnIndex) =>
        presentTurnLogRow(reading, turn, turnIndex)
    );
    return [
        composeBlock(DETAILS_WORDS.logHeading, DETAILS_WORDS.logSub, {
            turnLog,
            legend: LOG_LEGEND,
        }),
    ];
}

/** One turn's row: who opened it, what with, and everything it moved. */
function presentTurnLogRow(
    reading: Readonly<DetailsReading>,
    turn: Readonly<FightTurn>,
    turnIndex: number,
): TurnLogRow {
    const figures = calculateTurnFigures(reading, turnIndex);
    const combatant = reading.fight.view.roster.byId.get(turn.combatantId);
    return {
        turnIndex,
        isChosen: turnIndex === reading.choice.turnIndex,
        isLost: turn.kind === TURN_KIND.lost,
        colour: lookupColourForProfession(combatant?.profession ?? null),
        opener: `#${turnIndex + 1} ${reading.names.get(turn.combatantId) ?? ""}`,
        ownTurn: `${DETAILS_WORDS.ownTurn} ${turn.ownTurn}`,
        what: presentTurnWhat(reading, turn),
        parts: presentTurnParts(reading, turn, turnIndex, figures),
        tip: presentTurnTip(reading, turn, turnIndex, figures),
    };
}

/** What one turn added to each figure of everybody it moved, the largest first. */
function calculateTurnFigures(reading: Readonly<DetailsReading>, turnIndex: number): TurnFigures {
    const course = reading.fight.course;
    const calculateMoved = (figure: CourseFigure) =>
        reading.combatants
            .map((combatant) =>
                [
                    combatant.id,
                    calculateFigureAdded(course, figure, combatant.id, turnIndex),
                ] as const
            )
            .filter(([, added]) => added > 0)
            .sort((left, right) => right[1] - left[1]);
    return {
        damageDealt: calculateMoved(COURSE_FIGURE.damageDealt),
        damageTaken: calculateMoved(COURSE_FIGURE.damageTaken),
        healthGiven: calculateMoved(COURSE_FIGURE.healthGiven),
        healthRestored: calculateMoved(COURSE_FIGURE.healthRestored),
        damageDealtAbsorbed: calculateMoved(COURSE_FIGURE.damageDealtAbsorbed),
        damagePrevented: calculateMoved(COURSE_FIGURE.damagePrevented),
        blowsCritical: calculateMoved(COURSE_FIGURE.blowsCritical),
    };
}

/**
 * Everything a turn moved, in the order a reader asks it: what the turn dealt and whom it felled,
 * whom it hurt, what it healed and whom, and its critical blows. The opener is named by the row,
 * and health somebody gave themselves is said once, as health they were given: the card says both.
 */
function presentTurnParts(
    reading: Readonly<DetailsReading>,
    turn: Readonly<FightTurn>,
    turnIndex: number,
    figures: TurnFigures,
): TurnPart[] {
    const presentWho = (combatantId: number, glyph: string) =>
        combatantId === turn.combatantId
            ? glyph
            : `${reading.names.get(combatantId) ?? ""} ${glyph}`;
    const parts: TurnPart[] = [];
    for (const [combatantId, amount] of figures.damageDealt) {
        parts.push({
            tone: TURN_PART_TONE.damage,
            text: `${presentWho(combatantId, TURN_GLYPH.dealt)} ${formatFigure(amount)}`,
        });
    }
    for (const combatantId of lookupFallenIds(reading, turnIndex)) {
        parts.push({
            tone: TURN_PART_TONE.death,
            text: `${TURN_GLYPH.fall} ${reading.names.get(combatantId) ?? ""}`,
        });
    }
    for (const [combatantId, amount] of figures.damageTaken) {
        parts.push({
            tone: TURN_PART_TONE.damage,
            text: `${reading.names.get(combatantId) ?? ""} ${TURN_GLYPH.taken}${
                formatFigure(amount)
            }`,
        });
    }
    const healedIds = new Set(figures.healthRestored.map(([combatantId]) => combatantId));
    for (const [combatantId, amount] of figures.healthGiven) {
        if (healedIds.has(combatantId)) continue;
        parts.push({
            tone: TURN_PART_TONE.heal,
            text: `${presentWho(combatantId, TURN_GLYPH.given)} ${formatFigure(amount)}`,
        });
    }
    for (const [combatantId, amount] of figures.healthRestored) {
        parts.push({
            tone: TURN_PART_TONE.heal,
            text: `${reading.names.get(combatantId) ?? ""} ${TURN_GLYPH.restored}${
                formatFigure(amount)
            }`,
        });
    }
    for (const [combatantId, count] of figures.blowsCritical) {
        parts.push({
            tone: TURN_PART_TONE.critical,
            text: `${presentWho(combatantId, TURN_GLYPH.critical)} ${formatFigure(count)}`,
        });
    }
    // What the turn fired and left, counted whole: who did it is the card's (ADR 0070).
    const detail = reading.fight.turnDetails[turnIndex];
    const bonuses = detail?.bonuses.length ?? 0;
    const statuses = detail?.statuses ?? [];
    const stuns = statuses.filter((given) => STUN_STATUSES.includes(given.status)).length;
    const wounds = statuses.length - stuns;
    const marks: readonly [TurnPartTone, string, number][] = [
        [TURN_PART_TONE.bonus, TURN_GLYPH.bonus, bonuses],
        [TURN_PART_TONE.status, TURN_GLYPH.stun, stuns],
        [TURN_PART_TONE.status, TURN_GLYPH.wound, wounds],
    ];
    for (const [tone, glyph, count] of marks) {
        if (count === 0) continue;
        parts.push({ tone, text: `${glyph} ${formatFigure(count)}` });
    }
    return parts;
}

/** Whoever fell in one turn, in the order the record states their falls. */
function lookupFallenIds(reading: Readonly<DetailsReading>, turnIndex: number): number[] {
    const fallenIds: number[] = [];
    for (
        const [combatantId, deathTurnIndex] of reading.fight.fightTurns.deathTurnIndexByCombatantId
    ) {
        if (deathTurnIndex !== turnIndex) continue;
        fallenIds.push(combatantId);
    }
    return fallenIds;
}

/** The whole of one turn, a line a figure it moved, under the line saying whose it was. */
function presentTurnTip(
    reading: Readonly<DetailsReading>,
    turn: Readonly<FightTurn>,
    turnIndex: number,
    figures: TurnFigures,
): string[] {
    const tip = [
        [
            `#${turnIndex + 1}`,
            reading.names.get(turn.combatantId) ?? "",
            `${DETAILS_WORDS.ownTurn} ${turn.ownTurn}`,
            presentTurnWhat(reading, turn),
        ].join(ROW_SEPARATOR),
    ];
    for (const figure of PEOPLE_FIGURES) {
        const moved = figures[figure];
        if (moved.length === 0) continue;
        const said = moved.map(([combatantId, amount]) =>
            `${reading.names.get(combatantId) ?? ""} ${formatFigure(amount)}`
        );
        tip.push(`${FIGURE_WORDS[figure]}: ${said.join(", ")}`);
    }
    const fallen = lookupFallenIds(reading, turnIndex).map((combatantId) =>
        reading.names.get(combatantId) ?? ""
    );
    if (fallen.length > 0) tip.push(`${DETAILS_WORDS.fallen}: ${fallen.join(", ")}`);
    return tip;
}

function composeTurnControl(label: string, turnIndex: number): DetailsControl {
    return { label, isChosen: false, mark: DETAILS_MARK.turn, stated: `${turnIndex}` };
}

/** What a turn was, and at whom, in a phrase; a turn lost, and what it was lost to. */
function presentTurnWhat(reading: Readonly<DetailsReading>, turn: Readonly<FightTurn>): string {
    if (turn.lostTo !== null) {
        return `${TURN_KIND_WORDS.lost}${ROW_SEPARATOR}${presentLostCause(reading, turn.lostTo)}`;
    }
    const what = turn.skillName === null ? TURN_KIND_WORDS[turn.kind] : `„${turn.skillName}”`;
    if (turn.targetId === null) return what;
    const target = reading.names.get(turn.targetId);
    if (target === undefined) return what;
    return `${what} → ${target}`;
}

/** The cause and the giver, the cause alone, or neither, as much as is known (ADR 0069). */
function presentLostCause(
    reading: Readonly<DetailsReading>,
    lostTo: Readonly<LostTurnCause>,
): string {
    if (lostTo.cause === null) return DETAILS_WORDS.causeUnknown;
    const cause = LOST_CAUSE_WORDS[lostTo.cause];
    const giver = lostTo.giverId === null ? undefined : reading.names.get(lostTo.giverId);
    if (giver === undefined) return `${cause}, ${DETAILS_WORDS.giverUnknown}`;
    return `${cause} ${DETAILS_WORDS.lostFrom} ${giver}`;
}

/**
 * Every legendary bonus fired, status given and turn lost, a row a kind, counted by which way it
 * went: from the reader's side to the other, back, inside one side, or on the one who holds it.
 * A row pressed lists its firings in the inspector. A bonus held for the whole fight fires nothing,
 * and is named under the table instead (ADR 0029, ADR 0071).
 */
function presentBonusesBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const firings = lookupScopedFirings(reading);
    const oursSide = reading.fight.view.readerSide ?? reading.combatants[0]?.side ?? null;
    const isOurs = (combatantId: number | null) =>
        reading.fight.view.roster.byId.get(combatantId ?? Number.NaN)?.side === oursSide;
    const chosen = reading.choice.inspected?.kind === INSPECTED.firing
        ? reading.choice.inspected.firingKind
        : null;
    const rows: DetailsTableRow[] = [];
    for (const firingKind of lookupFiringKinds(reading)) {
        const ofKind = firings.filter((firing) => firing.firingKind === firingKind.firingKind);
        if (ofKind.length === 0) continue;
        const between = ofKind.filter((firing) => !firing.isSelf).filter((firing) =>
            firing.giverId !== null && firing.receiverId !== null
        );
        const counts = [
            ofKind.length,
            between.filter((firing) => isOurs(firing.giverId) && !isOurs(firing.receiverId)).length,
            between.filter((firing) => !isOurs(firing.giverId) && isOurs(firing.receiverId)).length,
            between.filter((firing) => isOurs(firing.giverId) === isOurs(firing.receiverId)).length,
            ofKind.filter((firing) => firing.isSelf).length,
        ];
        const unknown = ofKind.filter((firing) => firing.giverId === null).length;
        const isChosen = firingKind.firingKind === chosen;
        rows.push({
            label: `${FIRING_GLYPH_BY_GROUP[firingKind.group]} ${firingKind.word}`,
            sub: unknown === 0 ? "" : `(${unknown} ${DETAILS_WORDS.withoutGiver})`,
            colour: null,
            sharePercent: null,
            inspect: encodeInspected({
                kind: INSPECTED.firing,
                firingKind: firingKind.firingKind,
            }),
            drill: null,
            isHeading: false,
            isFallen: false,
            isHalfNamed: false,
            cells: counts.map((count) => ({
                figure: count === 0 ? "" : formatFigure(count),
                added: "",
                isChosen,
            })),
        });
    }
    const held = presentHeldBonuses(reading);
    return composeBlock(
        DETAILS_WORDS.bonusesTabHeading,
        `${formatCountedNoun(firings.length, COUNTED_NOUN_WORDS.firings)}${ROW_SEPARATOR}` +
            DETAILS_WORDS.bonusesTabSub,
        {
            choosers: [
                presentFiringChooser(reading, FIRING_END.giver),
                presentFiringChooser(reading, FIRING_END.receiver),
            ],
            table: rows.length === 0 ? null : {
                heading: DETAILS_WORDS.firingKind,
                columns: FIRING_COLUMN_WORDS.map((label) => ({
                    label,
                    isChosen: false,
                    figure: null,
                })),
                rows,
                isCompact: true,
            },
            note: rows.length === 0
                ? DETAILS_NOTES.noFirings
                : held.length === 0
                ? null
                : `${DETAILS_WORDS.heldBonuses}: ${held.join(", ")}.`,
            legend: rows.length === 0 ? [] : BONUSES_LEGEND,
        },
    );
}

/** One line of controls choosing whose firings count, by one end: anybody, a side, a person. */
function presentFiringChooser(
    reading: Readonly<DetailsReading>,
    end: FiringEnd,
): DetailsChooser {
    const chosen = end === FIRING_END.giver
        ? reading.choice.giverScope
        : reading.choice.receiverScope;
    const scopes: [FiringScope, string][] = [
        ...SIDE_CHOICES.map((side): [FiringScope, string] => [side, FIRING_SCOPE_WORDS[side]]),
        ...reading.visible.map((combatant): [FiringScope, string] => [
            combatant.id,
            combatant.name,
        ]),
    ];
    return {
        label: end === FIRING_END.giver ? DETAILS_WORDS.firingGiver : DETAILS_WORDS.firingReceiver,
        controls: scopes.map(([scope, label]) => ({
            label,
            isChosen: scope === chosen,
            mark: DETAILS_MARK.scope,
            stated: encodeFiringFilter(end, scope),
        })),
    };
}

/** The bonuses held for the whole fight, each with whoever holds it, as the table names them. */
function presentHeldBonuses(reading: Readonly<DetailsReading>): string[] {
    const held: string[] = [];
    for (const [holderId, countByKey] of reading.fight.statistics.legendaryBonuses.byHolderId) {
        for (const key of countByKey.keys()) {
            if (lookupLegendaryBonus(key)?.showing !== LEGENDARY_BONUS_SHOWING.held) continue;
            held.push(`${getWordsForLegendaryBonus(key)} (${reading.names.get(holderId) ?? ""})`);
        }
    }
    return held;
}

/**
 * Every kind the fight fired, in the table's order: the legendary bonuses, then the statuses that
 * cost a turn, then the wounds, then the turns lost, each group in the order it first fired.
 */
function lookupFiringKinds(reading: Readonly<DetailsReading>): FiringKind[] {
    const kinds: FiringKind[] = [];
    for (const firing of lookupFirings(reading)) {
        if (kinds.some((kind) => kind.firingKind === firing.firingKind)) continue;
        kinds.push({ firingKind: firing.firingKind, group: firing.group, word: firing.word });
    }
    const lookupGroupIndex = (kind: Readonly<FiringKind>) => FIRING_GROUPS.indexOf(kind.group);
    return kinds.sort((left, right) => lookupGroupIndex(left) - lookupGroupIndex(right));
}

/** The firings the two filters and the side shown keep: one end must be somebody shown. */
function lookupScopedFirings(reading: Readonly<DetailsReading>): Firing[] {
    const roster = reading.fight.view.roster.byId;
    const oursSide = reading.fight.view.readerSide ?? reading.combatants[0]?.side ?? null;
    const isKept = (combatantId: number | null, scope: FiringScope) => {
        if (scope === SIDE_CHOICE.everyone) return true;
        if (combatantId === null) return false;
        if (typeof scope === "number") return combatantId === scope;
        const isOurs = roster.get(combatantId)?.side === oursSide;
        return isOurs === (scope === SIDE_CHOICE.reader);
    };
    const visibleIds = new Set(reading.visible.map((combatant) => combatant.id));
    return lookupFirings(reading).filter((firing) => {
        if (!isKept(firing.giverId, reading.choice.giverScope)) return false;
        if (!isKept(firing.receiverId, reading.choice.receiverScope)) return false;
        if (visibleIds.has(firing.giverId ?? Number.NaN)) return true;
        return visibleIds.has(firing.receiverId ?? Number.NaN);
    });
}

/** Every firing of the fight, turn by turn: bonuses fired, statuses given, then the turn lost. */
function lookupFirings(reading: Readonly<DetailsReading>): Firing[] {
    const firings: Firing[] = [];
    for (const [turnIndex, detail] of reading.fight.turnDetails.entries()) {
        for (const bonus of detail.bonuses) {
            firings.push({
                firingKind: bonus.key,
                group: FIRING_GROUP.bonus,
                word: getWordsForLegendaryBonus(bonus.key),
                turnIndex,
                giverId: bonus.holderId,
                receiverId: bonus.reachedId ?? bonus.holderId,
                isSelf: bonus.reachedId === null,
                lostTo: null,
            });
        }
        for (const given of detail.statuses) {
            const isStun = STUN_STATUSES.includes(given.status);
            firings.push({
                firingKind: given.status,
                group: isStun ? FIRING_GROUP.stun : FIRING_GROUP.wound,
                word: GIVEN_STATUS_WORDS[given.status],
                turnIndex,
                giverId: given.giverId,
                receiverId: given.receiverId,
                isSelf: given.giverId !== null ? given.giverId === given.receiverId : false,
                lostTo: null,
            });
        }
        const lostTo = reading.turns[turnIndex]?.lostTo ?? null;
        const loserId = reading.turns[turnIndex]?.combatantId ?? null;
        if (lostTo === null) continue;
        firings.push({
            firingKind: FIRING_GROUP.lost,
            group: FIRING_GROUP.lost,
            word: DETAILS_WORDS.turnsLost,
            turnIndex,
            giverId: lostTo.giverId,
            receiverId: loserId,
            isSelf: false,
            lostTo,
        });
    }
    return firings;
}

/** One person over the whole fight, on their own turns: figures, then everything on one axis. */
function presentPersonBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const choosers = presentPersonChoosers(reading, reading.visible);
    const combatant = reading.combatants.find((candidate) => candidate.id === reading.chosenId);
    if (combatant === undefined) {
        return composeBlock(DETAILS_WORDS.tabPerson, "", { choosers });
    }
    const figures = reading.fight.statistics.byCombatantId.get(combatant.id);
    const turnIndexes = reading.turnIndexesByCombatantId.get(combatant.id) ?? [];
    const lost = turnIndexes.filter((turnIndex) =>
        reading.turns[turnIndex]?.kind === TURN_KIND.lost
    );
    const lanes = reading.fight.fightTurns.cooldownLanes.filter((lane) =>
        lane.combatantId === combatant.id
    );
    const statuses = reading.fight.fightTurns.statusLanes.filter((lane) =>
        lane.combatantId === combatant.id
    );
    const uses = lanes.reduce(
        (total, lane) =>
            total + lane.stretches.filter((stretch) =>
                stretch.part !== COOLDOWN_PART.ready &&
                stretch.part !== COOLDOWN_PART.waiting
            ).length,
        0,
    );
    const readyTurns = lanes.reduce(
        (total, lane) =>
            total + lane.stretches.filter((stretch) => stretch.part === COOLDOWN_PART.ready)
                .reduce((sum, stretch) => sum + calculateSpanLength(stretch), 0),
        0,
    );
    const tiles: DetailsTile[] = [
        {
            label: DETAILS_WORDS.turnsTaken,
            figure: formatFigure(turnIndexes.length),
            sub: `${DETAILS_WORDS.lostTurns} ${lost.length}`,
        },
        {
            label: DETAILS_WORDS.skillUses,
            figure: formatFigure(uses),
            sub: `${lanes.length} ${DETAILS_WORDS.distinct}`,
        },
        {
            label: DETAILS_WORDS.dealt,
            figure: formatFigure(figures?.damageDealt ?? 0),
            sub: DETAILS_WORDS.wholeFight,
        },
        {
            label: DETAILS_WORDS.given,
            figure: formatFigure(figures?.healthGiven ?? 0),
            sub: DETAILS_WORDS.wholeFight,
        },
        {
            label: DETAILS_WORDS.readyUnused,
            figure: formatCountedNoun(readyTurns, COUNTED_NOUN_WORDS.turns),
            sub: DETAILS_WORDS.readyUnusedSub,
        },
        {
            label: DETAILS_WORDS.statusesOn,
            figure: formatFigure(statuses.length),
            sub: statuses.map((lane) => presentStatusWord(reading, lane.bit)).join(", "),
        },
    ];
    const rows: ChartRow[] = [
        presentOwnHealthRow(reading, combatant),
        presentOwnTurnsRow(reading, combatant),
    ];
    for (const lane of lanes) rows.push(presentLaneRow(reading, combatant, lane, true));
    const stated = lanes.filter((lane) => lane.statementsRead > 0);
    if (stated.length > 0) rows.push(presentStatedRow(reading, combatant, stated));
    for (const lane of statuses) rows.push(presentStatusRow(reading, combatant, lane, true));
    // A run keys only rows the tab draws: one swatch is a skill turn and a status standing.
    const legend: LegendGroup[] = [PERSON_LEGEND.health, PERSON_LEGEND.turns];
    if (lanes.length > 0) legend.push(PERSON_LEGEND.cooldowns);
    if (stated.length > 0) legend.push(PERSON_LEGEND.stated);
    if (statuses.length > 0) legend.push(PERSON_LEGEND.statuses);
    let note: string;
    if (lanes.length === 0) note = DETAILS_NOTES.noCooldowns;
    else if (stated.length > 0) note = DETAILS_NOTES.statedTrack;
    else note = DETAILS_NOTES.computedTrack;
    return composeBlock(presentPersonTitle(reading, combatant), DETAILS_WORDS.personSub, {
        choosers,
        tiles,
        chart: composeOwnChart(reading, combatant, rows),
        legend,
        note,
    });
}

function presentPersonTitle(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
): string {
    const parts = [combatant.name];
    const profession = combatant.profession === null
        ? undefined
        : PROFESSION_WORD_BY_KEY.get(combatant.profession);
    if (profession !== undefined) parts.push(profession);
    if (combatant.level !== null) parts.push(`${DETAILS_WORDS.level} ${combatant.level}`);
    const side = combatant.side === reading.fight.view.readerSide
        ? DETAILS_WORDS.sideReader
        : DETAILS_WORDS.sideOpposing;
    parts.push(side);
    return parts.join(ROW_SEPARATOR);
}

/** The people the person tab can show, a line of controls a side, each choosing one. */
function presentPersonChoosers(
    reading: Readonly<DetailsReading>,
    combatants: readonly Combatant[],
): DetailsChooser[] {
    const choosers: DetailsChooser[] = [];
    for (const side of reading.sides) {
        const controls = combatants
            .filter((combatant) => combatant.side === side)
            .map((combatant) => ({
                label: combatant.name,
                isChosen: combatant.id === reading.chosenId,
                mark: DETAILS_MARK.person,
                stated: `${combatant.id}`,
            }));
        if (controls.length === 0) continue;
        choosers.push({ label: presentSideWord(reading, side), controls });
    }
    return choosers;
}

/** The axis of one person's own turns, a column each, each pinning the turn it was. */
function composeOwnChart(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
    rows: readonly ChartRow[],
): DetailsChart {
    const turnIndexes = reading.turnIndexesByCombatantId.get(combatant.id) ?? [];
    const pinned = reading.choice.turnIndex;
    const pinnedColumn = pinned === null ? -1 : turnIndexes.indexOf(pinned);
    return {
        ticks: composeTicks(
            turnIndexes.length,
            (index) => `${DETAILS_WORDS.ownTurn} ${index + 1}`,
        ),
        rows,
        columns: turnIndexes,
        pinnedColumn: pinnedColumn === -1 ? null : pinnedColumn,
        doesFollowPointer: false,
    };
}

function presentOwnHealthRow(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
): ChartRow {
    const turnIndexes = reading.turnIndexesByCombatantId.get(combatant.id) ?? [];
    const healths = reading.healthsByCombatantId.get(combatant.id) ?? [];
    const colour = lookupColourForProfession(combatant.profession);
    const marks: ChartMark[] = [];
    const whole = Math.max(1, turnIndexes.length);
    for (const [ownIndex, turnIndex] of turnIndexes.entries()) {
        const healthPercent = healths.filter(([readAt]) => readAt <= turnIndex).at(-1)?.[1] ?? null;
        if (healthPercent === null) continue;
        marks.push({
            ...composeSpanMark(
                calculatePercent(ownIndex, whole),
                calculatePercent(1, whole),
                MARK_TONE.faint,
                colour,
                null,
            ),
            heightPercent: Math.min(PERCENT_WHOLE, Math.max(0, healthPercent)),
        });
    }
    return {
        label: DETAILS_WORDS.health,
        sub: "",
        colour,
        isHeading: false,
        isIndented: false,
        size: ROW_SIZE.tall,
        inspect: null,
        figure: null,
        marks,
        lines: [],
    };
}

function presentOwnTurnsRow(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
): ChartRow {
    const turnIndexes = reading.turnIndexesByCombatantId.get(combatant.id) ?? [];
    const colour = lookupColourForProfession(combatant.profession);
    const whole = Math.max(1, turnIndexes.length);
    const marks: ChartMark[] = [];
    for (const [ownIndex, turnIndex] of turnIndexes.entries()) {
        const turn = reading.turns[turnIndex];
        if (turn === undefined) continue;
        marks.push({
            ...composeSpanMark(
                calculatePercent(ownIndex, whole),
                calculatePercent(1, whole),
                TURN_KIND_TONES[turn.kind],
                colour,
                null,
            ),
            turnIndex,
        });
    }
    return {
        label: DETAILS_WORDS.ownTurns,
        sub: formatCountedNoun(turnIndexes.length, COUNTED_NOUN_WORDS.turns),
        colour,
        isHeading: false,
        isIndented: false,
        size: ROW_SIZE.regular,
        inspect: null,
        figure: null,
        marks,
        lines: [],
    };
}

/** A dot on each own turn the game stated a cooldown of this person's at. */
function presentStatedRow(
    reading: Readonly<DetailsReading>,
    combatant: Readonly<Combatant>,
    lanes: readonly CooldownLane[],
): ChartRow {
    const whole = Math.max(1, reading.turnIndexesByCombatantId.get(combatant.id)?.length ?? 0);
    const marks: ChartMark[] = [];
    const ownTurns = new Set(
        lanes.flatMap((lane) => lane.statements.map((statement) => statement.ownTurn)),
    );
    for (const ownTurn of ownTurns) {
        if (ownTurn <= 0) continue;
        marks.push({
            ...composeSpanMark(
                calculatePercent(ownTurn - 1, whole),
                calculatePercent(1, whole),
                MARK_TONE.solid,
                SIGNAL.ours,
                null,
            ),
            shape: MARK_SHAPE.dot,
        });
    }
    return {
        label: DETAILS_WORDS.gameStated,
        sub: "",
        colour: SIGNAL.ours,
        isHeading: false,
        isIndented: false,
        size: ROW_SIZE.regular,
        inspect: null,
        figure: null,
        marks,
        lines: [],
    };
}

/** What hovering each turn says: its place, who, their own count, what, at whom, and damage. */
function presentReadouts(reading: Readonly<DetailsReading>): Map<number, string> {
    const readouts = new Map<number, string>();
    for (const [turnIndex, turn] of reading.turns.entries()) {
        const figures = calculateTurnFigures(reading, turnIndex);
        const tip = presentTurnTip(reading, turn, turnIndex, figures);
        const pinned = turnIndex === reading.choice.turnIndex
            ? `${DETAILS_WORDS.pinned}${ROW_SEPARATOR}`
            : "";
        readouts.set(turnIndex, `${pinned}${tip.join(ROW_SEPARATOR)}`);
    }
    return readouts;
}

/** The inspector, pointed where the reader pointed it last: a target, a pinned turn, or a person. */
function presentInspector(reading: Readonly<DetailsReading>): InspectorContent {
    const inspector = lookupInspector(reading);
    const tab = reading.choice.tab;
    if (tab === DETAILS_TAB.course) {
        if (reading.choice.courseShape === COURSE_SHAPE.people) return inspector;
        const rankings = COURSE_CHART_FIGURES.map((figure) =>
            presentRankingSection(reading, figure)
        );
        return { ...inspector, sections: [...rankings, ...inspector.sections] };
    }
    if (tab === DETAILS_TAB.ranking) {
        return { ...inspector, sections: [presentLifeSection(reading), ...inspector.sections] };
    }
    return inspector;
}

/** Everybody shown ranked by one figure after the pinned turn, with what that turn added. */
function presentRankingSection(
    reading: Readonly<DetailsReading>,
    figure: CourseFigure,
): InspectorSection {
    const pinned = reading.pinnedIndex;
    const course = reading.fight.course;
    const ranked = [...reading.visible].sort((left, right) =>
        calculateFigureOrder(course, figure, pinned, left.id, right.id)
    );
    const rows = ranked.map((combatant) => {
        const added = calculateFigureAdded(course, figure, combatant.id, pinned);
        const after = formatFigure(getFigureAfter(course, figure, combatant.id, pinned));
        return {
            text: combatant.name,
            figure: added > 0 ? `${after} +${formatFigure(added)}` : after,
            inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
            turnIndex: null,
            note: null,
        };
    });
    return {
        heading: `${DETAILS_WORDS.rankingHeading} #${pinned + 1}: ${FIGURE_WORDS[figure]}`,
        rows,
        figure,
    };
}

/** Everybody shown, and the health each last read at by the pinned turn, or the turn they fell. */
function presentLifeSection(reading: Readonly<DetailsReading>): InspectorSection {
    const pinned = reading.pinnedIndex;
    const rows = reading.visible.map((combatant) => {
        const deathTurnIndex = reading.fight.fightTurns.deathTurnIndexByCombatantId.get(
            combatant.id,
        );
        const healths = reading.healthsByCombatantId.get(combatant.id) ?? [];
        const healthPercent = healths.filter(([readAt]) => readAt <= pinned).at(-1)?.[1] ?? null;
        let said = healthPercent === null ? "—" : `${Math.round(healthPercent)}%`;
        if (deathTurnIndex !== undefined) {
            if (deathTurnIndex <= pinned) said = `✕ #${deathTurnIndex + 1}`;
        }
        return {
            text: combatant.name,
            figure: said,
            inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
            turnIndex: null,
            note: null,
        };
    });
    return { heading: `${DETAILS_WORDS.lifeAfter} #${pinned + 1}`, rows, figure: null };
}

/** The inspector, pointed where the reader pointed it last. */
function lookupInspector(reading: Readonly<DetailsReading>): InspectorContent {
    const inspected = reading.choice.inspected;
    if (inspected?.kind === INSPECTED.skill) {
        return presentSkillInspector(reading, inspected.skillName);
    }
    if (inspected?.kind === INSPECTED.status) return presentStatusInspector(reading, inspected);
    if (inspected?.kind === INSPECTED.cooldown) return presentCooldownInspector(reading, inspected);
    if (inspected?.kind === INSPECTED.firing) {
        return presentFiringInspector(reading, inspected.firingKind);
    }
    if (inspected?.kind === INSPECTED.person) {
        return presentPersonInspector(reading, inspected.combatantId);
    }
    const turnIndex = reading.choice.turnIndex;
    const turn = turnIndex === null ? undefined : reading.turns[turnIndex];
    if (turn !== undefined) return presentTurnInspector(reading, turn, turnIndex ?? 0);
    if (reading.chosenId !== null) return presentPersonInspector(reading, reading.chosenId);
    return composeInspector(DETAILS_WORDS.inspector, "", "", null, {
        note: DETAILS_NOTES.pickHint,
    });
}

function composeInspector(
    kind: string,
    title: string,
    subtitle: string,
    colour: Colour | null,
    parts: Readonly<Partial<InspectorContent>>,
): InspectorContent {
    return {
        kind,
        title,
        subtitle,
        colour,
        facts: parts.facts ?? [],
        sections: parts.sections ?? [],
        note: parts.note ?? null,
        actions: parts.actions ?? [],
    };
}

function presentTurnInspector(
    reading: Readonly<DetailsReading>,
    turn: Readonly<FightTurn>,
    turnIndex: number,
): InspectorContent {
    const combatant = reading.fight.view.roster.byId.get(turn.combatantId);
    const name = reading.names.get(turn.combatantId) ?? "";
    const target = turn.targetId === null ? undefined : reading.names.get(turn.targetId);
    const healths = reading.healthsByCombatantId.get(turn.combatantId) ?? [];
    const healthPercent = healths.filter(([readAt]) => readAt <= turnIndex).at(-1)?.[1] ?? null;
    const facts: [string, string][] = [
        [DETAILS_WORDS.did, turn.skillName ?? TURN_KIND_WORDS[turn.kind]],
        [DETAILS_WORDS.target, target ?? "—"],
        [DETAILS_WORDS.damage, formatFigure(turn.damageDealt)],
        [DETAILS_WORDS.healthAfter, healthPercent === null ? "—" : `${Math.round(healthPercent)}%`],
    ];
    const onHer: InspectorRow[] = [];
    for (const lane of reading.fight.fightTurns.statusLanes) {
        if (lane.combatantId !== turn.combatantId) continue;
        const mark = lane.marks[turn.ownTurn - 1];
        if (mark === undefined) continue;
        if (mark === STATUS_MARK.absent) continue;
        onHer.push({
            text: presentStatusWord(reading, lane.bit),
            figure: mark === STATUS_MARK.stood
                ? DETAILS_WORDS.legendStood
                : DETAILS_WORDS.legendShifted,
            inspect: encodeInspected({
                kind: INSPECTED.status,
                combatantId: lane.combatantId,
                bit: lane.bit,
                ownTurn: turn.ownTurn,
            }),
            turnIndex: null,
            note: null,
        });
    }
    const cooldowns: InspectorRow[] = [];
    for (const lane of reading.fight.fightTurns.cooldownLanes) {
        if (lane.combatantId !== turn.combatantId) continue;
        const stretch = lane.stretches.find((candidate) =>
            candidate.fromOwnTurn <= turn.ownTurn && turn.ownTurn <= candidate.toOwnTurn
        );
        if (stretch === undefined) continue;
        cooldowns.push({
            text: lane.skillName,
            figure: presentStretchState(stretch, turn.ownTurn),
            inspect: encodeInspected({
                kind: INSPECTED.cooldown,
                combatantId: lane.combatantId,
                skillName: lane.skillName,
                ownTurn: stretch.fromOwnTurn,
            }),
            turnIndex: null,
            note: null,
        });
    }
    // Why the turn was lost, and the turn the key came in, which a click pins.
    const lostSections: InspectorSection[] = [];
    if (turn.lostTo !== null) {
        const givenTurnIndex = turn.lostTo.givenTurnIndex;
        const figure = givenTurnIndex === null
            ? ""
            : `${DETAILS_WORDS.givenInTurn} #${givenTurnIndex + 1}`;
        lostSections.push({
            heading: DETAILS_WORDS.lostHeading,
            rows: [{
                text: presentLostCause(reading, turn.lostTo),
                figure,
                inspect: null,
                turnIndex: givenTurnIndex,
                note: null,
            }],
            figure: null,
        });
    }
    const card = presentTurnCard(reading, turn, turnIndex);
    const isQuiet = card.every((section) => section.rows.length === 0);
    return composeInspector(
        DETAILS_WORDS.inspectTurn,
        `#${turnIndex + 1}${ROW_SEPARATOR}${name}`,
        `${DETAILS_WORDS.ownTurn} ${turn.ownTurn}`,
        lookupColourForProfession(combatant?.profession ?? null),
        {
            facts,
            sections: [
                ...lostSections,
                ...card,
                { heading: DETAILS_WORDS.onHer, rows: onHer, figure: null },
                { heading: DETAILS_WORDS.herCooldowns, rows: cooldowns, figure: null },
            ],
            note: isQuiet ? DETAILS_NOTES.turnQuiet : null,
            actions: [
                {
                    label: DETAILS_WORDS.showTrack,
                    isChosen: false,
                    mark: DETAILS_MARK.person,
                    stated: `${turn.combatantId}`,
                },
                {
                    label: DETAILS_WORDS.showLog,
                    isChosen: false,
                    mark: DETAILS_MARK.tab,
                    stated: DETAILS_TAB.turns,
                },
            ],
        },
    );
}

/**
 * The whole of one turn, item by item: its blows and what each was made of, its heals with their
 * givers, the legendary bonuses it fired and the statuses it left, and who fell (ADR 0070). Rows
 * saying the same thing stand once, counted.
 */
function presentTurnCard(
    reading: Readonly<DetailsReading>,
    turn: Readonly<FightTurn>,
    turnIndex: number,
): InspectorSection[] {
    const detail = reading.fight.turnDetails[turnIndex];
    if (detail === undefined) return [];
    const presentName = (combatantId: number | null) =>
        combatantId === null
            ? DETAILS_WORDS.nobody
            : reading.names.get(combatantId) ?? DETAILS_WORDS.nobody;
    // A blow by the turn's taker says only whom it struck: the heading names who struck.
    const presentEnds = (fromId: number | null, toId: number | null) =>
        fromId === turn.combatantId
            ? `→ ${presentName(toId)}`
            : `${presentName(fromId)} → ${presentName(toId)}`;
    const blows = detail.blows.map((blow) => {
        // An element the blow landed nothing in says nothing: the record states it at zero.
        const parts = blow.elements.filter((landed) => landed.amount > 0).map((landed) =>
            `${formatDamageKind(landed.element)} ${formatFigure(landed.amount)}`
        );
        if (blow.raw === null) parts.push(DETAILS_WORDS.besideBlow);
        else parts.push(`${DETAILS_WORDS.rawPart} ${formatFigure(blow.raw)}`);
        if ((blow.absorbed ?? 0) > 0) {
            parts.push(`${DETAILS_WORDS.absorbedPart} ${formatFigure(blow.absorbed ?? 0)}`);
        }
        if ((blow.prevented ?? 0) > 0) {
            parts.push(`${DETAILS_WORDS.preventedPart} ${formatFigure(blow.prevented ?? 0)}`);
        }
        if (blow.isCritical) parts.push(DETAILS_WORDS.criticalBlow);
        return createCardRow(
            presentEnds(blow.actorId, blow.targetId),
            formatFigure(blow.amount),
            parts.join(ROW_SEPARATOR),
        );
    });
    const heals = detail.heals.map((heal) => {
        let giver: string;
        if (heal.giverId === null) giver = DETAILS_WORDS.healGiverUnknown;
        else if (heal.giverId === heal.receiverId) giver = DETAILS_WORDS.healOwn;
        else giver = `${DETAILS_WORDS.healFrom} ${presentName(heal.giverId)}`;
        return createCardRow(
            presentName(heal.receiverId),
            `+${formatFigure(heal.amount)}`,
            `${getWordsForHealthSource(heal.source)}${ROW_SEPARATOR}${giver}`,
        );
    });
    const bonuses = detail.bonuses.map((firing) =>
        createCardRow(
            getWordsForLegendaryBonus(firing.key),
            "",
            firing.reachedId === null
                ? presentName(firing.holderId)
                : `${presentName(firing.holderId)} → ${presentName(firing.reachedId)}`,
        )
    );
    const statuses = detail.statuses.map((given) =>
        createCardRow(
            GIVEN_STATUS_WORDS[given.status],
            "",
            `${presentName(given.giverId)} → ${presentName(given.receiverId)}`,
        )
    );
    const fallen = lookupFallenIds(reading, turnIndex).map((combatantId) =>
        createCardRow(presentName(combatantId), "", null)
    );
    return [
        { heading: DETAILS_WORDS.blowsHeading, rows: countCardRows(blows), figure: null },
        { heading: DETAILS_WORDS.healsHeading, rows: countCardRows(heals), figure: null },
        { heading: DETAILS_WORDS.bonusesHeading, rows: countCardRows(bonuses), figure: null },
        { heading: DETAILS_WORDS.statusesHeading, rows: countCardRows(statuses), figure: null },
        { heading: DETAILS_WORDS.fallenHeading, rows: fallen, figure: null },
    ];
}

function createCardRow(text: string, figure: string, note: string | null): InspectorRow {
    return { text, figure, inspect: null, turnIndex: null, note };
}

/** Rows saying the same thing, once each, with how many times it was said after the first. */
function countCardRows(rows: readonly InspectorRow[]): InspectorRow[] {
    const countByRow = new Map<string, number>();
    const firstByRow = new Map<string, InspectorRow>();
    for (const row of rows) {
        const said = `${row.text}\n${row.figure}\n${row.note ?? ""}`;
        countByRow.set(said, (countByRow.get(said) ?? 0) + 1);
        if (!firstByRow.has(said)) firstByRow.set(said, row);
    }
    return [...firstByRow].map(([said, row]) => {
        const count = countByRow.get(said) ?? 1;
        return count === 1 ? row : { ...row, text: `${row.text} ×${count}` };
    });
}

/** Where one stretch of a cooldown stands at one of its user's turns. */
function presentStretchState(
    stretch: Readonly<{ part: CooldownPart; toOwnTurn: number }>,
    ownTurn: number,
): string {
    if (stretch.part === COOLDOWN_PART.waiting) {
        return `${DETAILS_WORDS.readyIn} ${stretch.toOwnTurn - ownTurn + 1}`;
    }
    if (stretch.part === COOLDOWN_PART.ready) return DETAILS_WORDS.ready;
    return DETAILS_WORDS.usedNow;
}

function presentPersonInspector(
    reading: Readonly<DetailsReading>,
    combatantId: number,
): InspectorContent {
    const combatant = reading.fight.view.roster.byId.get(combatantId);
    if (combatant === undefined) {
        return composeInspector(DETAILS_WORDS.inspectPerson, "", "", null, {
            note: DETAILS_NOTES.pickHint,
        });
    }
    const figures = reading.fight.statistics.byCombatantId.get(combatantId);
    const turnIndexes = reading.turnIndexesByCombatantId.get(combatantId) ?? [];
    const lost = turnIndexes.filter((turnIndex) =>
        reading.turns[turnIndex]?.kind === TURN_KIND.lost
    );
    const deathTurnIndex = reading.fight.fightTurns.deathTurnIndexByCombatantId.get(combatantId);
    const facts: [string, string][] = [
        [
            DETAILS_WORDS.turnsTaken,
            `${turnIndexes.length}${ROW_SEPARATOR}${DETAILS_WORDS.lostTurns} ${lost.length}`,
        ],
        [DETAILS_WORDS.dealt, formatFigure(figures?.damageDealt ?? 0)],
        [DETAILS_WORDS.taken, formatFigure(figures?.damageTaken ?? 0)],
        [DETAILS_WORDS.given, formatFigure(figures?.healthGiven ?? 0)],
        [
            DETAILS_WORDS.fell,
            deathTurnIndex === undefined ? DETAILS_WORDS.no : `#${deathTurnIndex + 1}`,
        ],
    ];
    const skills: InspectorRow[] = reading.fight.fightTurns.skillUses
        .filter((skillUses) => skillUses.combatantId === combatantId)
        .map((skillUses) => ({
            text: skillUses.skillName,
            figure: formatCountedNoun(skillUses.ownTurns.length, COUNTED_NOUN_WORDS.uses),
            inspect: encodeInspected({ kind: INSPECTED.skill, skillName: skillUses.skillName }),
            turnIndex: null,
            note: null,
        }));
    const carried: InspectorRow[] = reading.fight.fightTurns.statusLanes
        .filter((lane) => lane.combatantId === combatantId)
        .map((lane) => ({
            text: presentStatusWord(reading, lane.bit),
            figure: `${lane.marks.filter((mark) => mark === STATUS_MARK.stood).length} ` +
                `${DETAILS_WORDS.of} ${lane.marks.length}`,
            inspect: null,
            turnIndex: null,
            note: null,
        }));
    return composeInspector(
        DETAILS_WORDS.inspectPerson,
        combatant.name,
        presentPersonTitle(reading, combatant),
        lookupColourForProfession(combatant.profession),
        {
            facts,
            sections: [
                { heading: DETAILS_WORDS.herSkills, rows: skills, figure: null },
                { heading: DETAILS_WORDS.carried, rows: carried, figure: null },
            ],
            actions: [{
                label: DETAILS_WORDS.openPerson,
                isChosen: false,
                mark: DETAILS_MARK.person,
                stated: `${combatantId}`,
            }],
        },
    );
}

/** Every firing of one kind the filters keep, in the fight's order, each a turn to pin. */
function presentFiringInspector(
    reading: Readonly<DetailsReading>,
    firingKind: string,
): InspectorContent {
    const kind = lookupFiringKinds(reading).find((candidate) =>
        candidate.firingKind === firingKind
    );
    const firings = lookupScopedFirings(reading).filter((firing) =>
        firing.firingKind === firingKind
    );
    const presentName = (combatantId: number | null) =>
        combatantId === null
            ? DETAILS_WORDS.nobody
            : reading.names.get(combatantId) ?? DETAILS_WORDS.nobody;
    const rows: InspectorRow[] = firings.map((firing) => {
        let text: string;
        if (firing.lostTo !== null) {
            text = `${presentName(firing.receiverId)}${ROW_SEPARATOR}${
                presentLostCause(reading, firing.lostTo)
            }`;
        } else if (firing.isSelf) {
            text = `${presentName(firing.giverId)}, ${DETAILS_WORDS.firingsOnSelf}`;
        } else text = `${presentName(firing.giverId)} → ${presentName(firing.receiverId)}`;
        return {
            text,
            figure: `#${firing.turnIndex + 1}`,
            inspect: null,
            turnIndex: firing.turnIndex,
            note: null,
        };
    });
    return composeInspector(
        DETAILS_WORDS.inspectFirings,
        kind === undefined ? "" : `${FIRING_GLYPH_BY_GROUP[kind.group]} ${kind.word}`,
        `${formatCountedNoun(rows.length, COUNTED_NOUN_WORDS.firings)}${ROW_SEPARATOR}` +
            DETAILS_WORDS.firingsInOrder,
        null,
        {
            sections: [{ heading: DETAILS_WORDS.firingsHeading, rows, figure: null }],
            note: rows.length === 0 ? DETAILS_NOTES.noFirings : null,
        },
    );
}

function presentSkillInspector(
    reading: Readonly<DetailsReading>,
    skillName: string,
): InspectorContent {
    const users = lookupSkillUsers(reading, skillName);
    const lane =
        reading.fight.fightTurns.cooldownLanes.find((cooldownLane) =>
            cooldownLane.skillName === skillName
        ) ?? null;
    const rows: InspectorRow[] = users.map((user) => {
        const uses = reading.fight.fightTurns.skillUses.find((skillUses) =>
            skillUses.combatantId === user.id && skillUses.skillName === skillName
        );
        return {
            text: user.name,
            figure: formatCountedNoun(uses?.ownTurns.length ?? 0, COUNTED_NOUN_WORDS.uses),
            inspect: encodeInspected({ kind: INSPECTED.person, combatantId: user.id }),
            turnIndex: null,
            note: null,
        };
    });
    const unused: InspectorRow[] = lookupSkillNonUsers(reading, users).map((combatant) => ({
        text: combatant.name,
        figure: DETAILS_WORDS.notUsed,
        inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
        turnIndex: null,
        note: null,
    }));
    return composeInspector(
        DETAILS_WORDS.inspectSkill,
        skillName,
        formatCountedNoun(users.length, COUNTED_NOUN_WORDS.combatants),
        null,
        {
            facts: [[
                DETAILS_WORDS.tableCooldown,
                presentCooldownWords(lane) || DETAILS_WORDS.tableSilent,
            ]],
            sections: [
                { heading: DETAILS_WORDS.users, rows, figure: null },
                { heading: DETAILS_WORDS.sameProfessionUnused, rows: unused, figure: null },
            ],
            note: lane?.isLevelDependent === true ? DETAILS_NOTES.byLevel : null,
            actions: [{
                label: DETAILS_WORDS.showSkill,
                isChosen: false,
                mark: DETAILS_MARK.tab,
                stated: DETAILS_TAB.skills,
            }],
        },
    );
}

function presentStatusInspector(
    reading: Readonly<DetailsReading>,
    inspected: Readonly<{ combatantId: number; bit: number; ownTurn: number }>,
): InspectorContent {
    const lane = reading.fight.fightTurns.statusLanes.find((statusLane) =>
        statusLane.combatantId === inspected.combatantId && statusLane.bit === inspected.bit
    );
    const name = reading.names.get(inspected.combatantId) ?? "";
    const bearer = reading.fight.view.roster.byId.get(inspected.combatantId);
    const colour = bearer === undefined ? null : lookupColourForProfession(bearer.profession);
    const word = presentStatusWord(reading, inspected.bit);
    if (lane === undefined) {
        return composeInspector(DETAILS_WORDS.inspectStatus, word, name, colour, {});
    }
    const gap = lane.gaps.find((candidate) =>
        candidate.fromOwnTurn <= inspected.ownTurn && inspected.ownTurn <= candidate.toOwnTurn
    );
    const run = composeStatusRuns(lane.marks).find((candidate) =>
        candidate.fromOwnTurn <= inspected.ownTurn && inspected.ownTurn <= candidate.toOwnTurn
    );
    const span = gap ?? run ?? { fromOwnTurn: inspected.ownTurn, toOwnTurn: inspected.ownTurn };
    const length = formatCountedNoun(calculateSpanLength(span), COUNTED_NOUN_WORDS.turns);
    const stood = lane.marks.filter((mark) => mark === STATUS_MARK.stood).length;
    return composeInspector(
        gap === undefined ? DETAILS_WORDS.inspectStatus : DETAILS_WORDS.inspectGap,
        gap === undefined ? word : `${DETAILS_WORDS.without}: ${word}`,
        `${name}${ROW_SEPARATOR}${formatOwnSpan(span)}`,
        colour,
        {
            facts: [
                [gap === undefined ? DETAILS_WORDS.stood : DETAILS_WORDS.absent, length],
                [DETAILS_WORDS.carried, `${stood} ${DETAILS_WORDS.of} ${lane.marks.length}`],
            ],
            note: DETAILS_NOTES.perOwnTurn,
        },
    );
}

function presentCooldownInspector(
    reading: Readonly<DetailsReading>,
    inspected: Readonly<{ combatantId: number; skillName: string; ownTurn: number }>,
): InspectorContent {
    const lane = reading.fight.fightTurns.cooldownLanes.find((cooldownLane) =>
        cooldownLane.combatantId === inspected.combatantId &&
        cooldownLane.skillName === inspected.skillName
    );
    const name = reading.names.get(inspected.combatantId) ?? "";
    if (lane === undefined) {
        return composeInspector(DETAILS_WORDS.inspectCooldown, inspected.skillName, name, null, {});
    }
    const stretch = lane.stretches.find((candidate) =>
        candidate.fromOwnTurn <= inspected.ownTurn && inspected.ownTurn <= candidate.toOwnTurn
    );
    const span = stretch ?? { fromOwnTurn: inspected.ownTurn, toOwnTurn: inspected.ownTurn };
    const uses = reading.fight.fightTurns.skillUses.find((skillUses) =>
        skillUses.combatantId === inspected.combatantId &&
        skillUses.skillName === inspected.skillName
    );
    const usedTurns = uses?.ownTurns ?? [];
    const priorUse = usedTurns.filter((usedTurn) => usedTurn < span.fromOwnTurn).at(-1) ?? null;
    const facts: [string, string][] = [
        [
            DETAILS_WORDS.span,
            formatCountedNoun(calculateSpanLength(span), COUNTED_NOUN_WORDS.turns),
        ],
        [DETAILS_WORDS.tableCooldown, presentCooldownWords(lane) || DETAILS_WORDS.tableSilent],
        [
            DETAILS_WORDS.sinceUse,
            priorUse === null
                ? DETAILS_WORDS.firstUse
                : formatCountedNoun(span.fromOwnTurn - priorUse, COUNTED_NOUN_WORDS.turns),
        ],
    ];
    if (lane.statementsRead > 0) {
        facts.push([
            DETAILS_WORDS.gameAgrees,
            `${lane.statementsAgreeing} ${DETAILS_WORDS.of} ${lane.statementsRead}`,
        ]);
    }
    const all: InspectorRow[] = (uses?.turnIndexes ?? []).map((turnIndex, index) => ({
        text: `${DETAILS_WORDS.ownTurn} ${usedTurns[index] ?? ""}`,
        figure: `#${turnIndex + 1}`,
        inspect: null,
        turnIndex,
        note: null,
    }));
    let note: string | null = null;
    if (stretch?.part === COOLDOWN_PART.early) note = DETAILS_NOTES.earlyUse;
    else if (lane.isLevelDependent) note = DETAILS_NOTES.byLevel;
    return composeInspector(
        DETAILS_WORDS.inspectCooldown,
        `${lane.skillName}: ${COOLDOWN_PART_WORDS[stretch?.part ?? COOLDOWN_PART.used]}`,
        `${name}${ROW_SEPARATOR}${formatOwnSpan(span)}`,
        null,
        {
            facts,
            sections: [{ heading: DETAILS_WORDS.allSkills, rows: all, figure: null }],
            note,
            actions: [{
                label: DETAILS_WORDS.showTrack,
                isChosen: false,
                mark: DETAILS_MARK.person,
                stated: `${inspected.combatantId}`,
            }],
        },
    );
}

/** What an inspector target is written as on the mark a press reads it back from. */
export function encodeInspected(inspected: Readonly<Inspected>): string {
    if (inspected.kind === INSPECTED.person) {
        return [inspected.kind, inspected.combatantId].join(INSPECT_SEPARATOR);
    }
    if (inspected.kind === INSPECTED.skill) {
        return [inspected.kind, inspected.skillName].join(INSPECT_SEPARATOR);
    }
    if (inspected.kind === INSPECTED.status) {
        return [inspected.kind, inspected.combatantId, inspected.bit, inspected.ownTurn]
            .join(INSPECT_SEPARATOR);
    }
    if (inspected.kind === INSPECTED.firing) {
        return [inspected.kind, inspected.firingKind].join(INSPECT_SEPARATOR);
    }
    // A skill's name comes last, because it is the one field that may hold the separator.
    return [inspected.kind, inspected.combatantId, inspected.ownTurn, inspected.skillName]
        .join(INSPECT_SEPARATOR);
}

/** The target a mark states, or null where it states none `encodeInspected` writes. */
export function parseInspected(text: string): Inspected | null {
    const separatorAt = text.indexOf(INSPECT_SEPARATOR);
    if (separatorAt === -1) return null;
    const kind = text.slice(0, separatorAt);
    const rest = text.slice(separatorAt + 1);
    if (!INSPECTED_KINDS.some((inspectedKind) => inspectedKind === kind)) return null;
    if (kind === INSPECTED.skill) {
        if (rest.length === 0) return null;
        return { kind: INSPECTED.skill, skillName: rest };
    }
    if (kind === INSPECTED.firing) {
        if (rest.length === 0) return null;
        return { kind: INSPECTED.firing, firingKind: rest };
    }
    const fields = rest.split(INSPECT_SEPARATOR);
    const combatantId = parseInteger(fields[0] ?? "");
    if (combatantId === null) return null;
    if (kind === INSPECTED.person) return { kind: INSPECTED.person, combatantId };
    const second = parseInteger(fields[1] ?? "");
    if (second === null) return null;
    if (kind === INSPECTED.status) {
        const ownTurn = parseInteger(fields[2] ?? "");
        if (ownTurn === null) return null;
        return { kind: INSPECTED.status, combatantId, bit: second, ownTurn };
    }
    const skillName = fields.slice(2).join(INSPECT_SEPARATOR);
    if (skillName.length === 0) return null;
    return { kind: INSPECTED.cooldown, combatantId, ownTurn: second, skillName };
}

/** A filter as the control that sets it writes it: the end, then the side or the person. */
export function encodeFiringFilter(end: FiringEnd, scope: FiringScope): string {
    return [end, scope].join(INSPECT_SEPARATOR);
}

/** The filter a mark states, or null where it states none `encodeFiringFilter` writes. */
export function parseFiringFilter(text: string): [FiringEnd, FiringScope] | null {
    const separatorAt = text.indexOf(INSPECT_SEPARATOR);
    if (separatorAt === -1) return null;
    const end = text.slice(0, separatorAt);
    const stated = text.slice(separatorAt + 1);
    if (!isOneOf(FIRING_ENDS, end)) return null;
    if (isOneOf(SIDE_CHOICES, stated)) return [end, stated];
    const combatantId = parseInteger(stated);
    if (combatantId === null) return null;
    return [end, combatantId];
}

/** The screen of the panel a figure ranks as, which the ranking's drills open on. */
export function lookupRankingMetric(figure: CourseFigure): PanelMetric {
    return RANKING_METRIC_BY_FIGURE[figure];
}

/**
 * What a drill step is written as on the mark a press reads it back from. A part is written as the
 * panel names it, its kind before its name, because a name may hold the separator.
 */
export function encodeDrillStep(step: Readonly<DrillStep>): string {
    if (step.kind === DRILL_STEP.row) return [step.kind, step.combatantId].join(INSPECT_SEPARATOR);
    if (step.kind === DRILL_STEP.unnamed) return [step.kind, step.end].join(INSPECT_SEPARATOR);
    const openedPart = step.part;
    if (openedPart.kind === OPENED_PART.skill) {
        return [step.kind, openedPart.kind, openedPart.name].join(INSPECT_SEPARATOR);
    }
    if (openedPart.kind === OPENED_PART.source) {
        return [step.kind, openedPart.kind, openedPart.source].join(INSPECT_SEPARATOR);
    }
    if (openedPart.kind === OPENED_PART.element) {
        return [step.kind, openedPart.kind, openedPart.element].join(INSPECT_SEPARATOR);
    }
    return [step.kind, openedPart.kind, ""].join(INSPECT_SEPARATOR);
}

/** The step a mark states, or null where it states none `encodeDrillStep` writes. */
export function parseDrillStep(text: string): DrillStep | null {
    const separatorAt = text.indexOf(INSPECT_SEPARATOR);
    if (separatorAt === -1) return null;
    const kind = text.slice(0, separatorAt);
    const rest = text.slice(separatorAt + 1);
    if (!isOneOf(DRILL_STEPS, kind)) return null;
    if (kind === DRILL_STEP.row) {
        const combatantId = parseInteger(rest);
        if (combatantId === null) return null;
        return { kind: DRILL_STEP.row, combatantId };
    }
    if (kind === DRILL_STEP.unnamed) {
        if (!isOneOf(UNNAMED_ENDS, rest)) return null;
        return { kind: DRILL_STEP.unnamed, end: rest };
    }
    const partAt = rest.indexOf(INSPECT_SEPARATOR);
    if (partAt === -1) return null;
    const partKind = rest.slice(0, partAt);
    const named = rest.slice(partAt + 1);
    if (!isOneOf(OPENED_PARTS, partKind)) return null;
    if (partKind === OPENED_PART.plain) {
        if (named.length > 0) return null;
        return { kind: DRILL_STEP.part, part: { kind: OPENED_PART.plain } };
    }
    // A part the game named names something: a game's own keys and names are open sets.
    if (named.length === 0) return null;
    if (partKind === OPENED_PART.skill) {
        return { kind: DRILL_STEP.part, part: { kind: OPENED_PART.skill, name: named } };
    }
    if (partKind === OPENED_PART.source) {
        return { kind: DRILL_STEP.part, part: { kind: OPENED_PART.source, source: named } };
    }
    return { kind: DRILL_STEP.part, part: { kind: OPENED_PART.element, element: named } };
}

/**
 * Whether a fight opens its details: kept, read and over, the one just ended among them. One going
 * on has no turns finished to show, and one nobody kept has nothing to read.
 */
export function isDetailsOffered(shelfRow: Readonly<ShelfRow>): boolean {
    if (!shelfRow.isPinnable) return false;
    if (shelfRow.card.isUnread) return false;
    return shelfRow.outcome !== null;
}
