/**
 * The details window a kept fight opens from its shelf row (ADR 0058): what a reader chose in it,
 * and what each tab and the inspector beside them show, composed out of the fight's turns. Every
 * chart stands on one axis of turns in the order the record holds them, or on one person's own
 * turns, and nothing here divides by turns or sums the turns of a whole fight (`CONTEXT.md`,
 * _Turn_). Drawing it is `panel-element.ts`'s; this decides what is drawn.
 */

import { parseInteger } from "#/libs/number-text.ts";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import type { Combatant } from "#/src/core/combatant-roster.ts";
import type { FightView } from "#/src/core/fight-session.ts";
import type { FightStatistics } from "#/src/core/fight-statistics.ts";
import {
    COOLDOWN_PART,
    type CooldownLane,
    type CooldownPart,
    type FightTurn,
    type FightTurns,
    type OwnTurnSpan,
    STATUS_MARK,
    type StatusLane,
    type StatusMark,
    TURN_KIND,
    type TurnKind,
} from "#/src/core/fight-turns.ts";
import type { ShelfRow } from "./panel-content.ts";
import { type Colour, lookupColourForProfession, SIGNAL } from "./panel-palette.ts";
import { type PanelSideChoice, SIDE_CHOICE } from "./panel-screen.ts";
import {
    COUNTED_NOUN_WORDS,
    DETAILS_NOTES,
    DETAILS_WORDS,
    formatCountedNoun,
    formatFigure,
    PROFESSION_WORD_BY_KEY,
    STATUS_WORD_BY_KEY,
} from "./panel-words.ts";

export const DETAILS_TAB = {
    overview: "overview",
    skills: "skills",
    effects: "effects",
    cooldowns: "cooldowns",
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
} as const;

export type Inspected =
    | { kind: typeof INSPECTED.person; combatantId: number }
    | { kind: typeof INSPECTED.skill; skillName: string }
    | { kind: typeof INSPECTED.status; combatantId: number; bit: number; ownTurn: number }
    | { kind: typeof INSPECTED.cooldown; combatantId: number; skillName: string; ownTurn: number };

/** The marks the window's controls wear, spelled once here and read by `panel-intent.ts`. */
export const DETAILS_MARK = {
    open: "data-details",
    close: "data-details-close",
    tab: "data-details-tab",
    side: "data-details-side",
    turn: "data-details-turn",
    person: "data-details-person",
    inspect: "data-details-inspect",
} as const;
export type DetailsMark = VocabularyWord<typeof DETAILS_MARK>;

/** What a reader chose in the window, which the runtime holds beside the panel's own screen. */
export interface DetailsChoice {
    openedAt: number;
    tab: DetailsTab;
    side: PanelSideChoice;
    /** The turn pinned, as its place in the record's order, from none. */
    turnIndex: number | null;
    inspected: Inspected | null;
    /** Whose track the cooldown and person tabs show; null is the inspector's default person. */
    combatantId: number | null;
    /** The skill opened onto its users on the skills tab. */
    skillName: string | null;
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
    isTall: boolean;
    inspect: string | null;
    marks: readonly ChartMark[];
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

export interface LegendEntry {
    shape: MarkShape;
    tone: MarkTone;
    label: string;
}

export interface DetailsBlock {
    title: string;
    subtitle: string;
    controls: readonly DetailsControl[];
    tiles: readonly DetailsTile[];
    chart: DetailsChart | null;
    list: readonly DetailsListRow[];
    legend: readonly LegendEntry[];
    note: string | null;
}

export interface InspectorRow {
    text: string;
    figure: string;
    inspect: string | null;
    turnIndex: number | null;
}

export interface InspectorSection {
    heading: string;
    rows: readonly InspectorRow[];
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

export interface DetailsContent {
    title: string;
    subtitle: string;
    tabs: readonly DetailsControl[];
    sides: readonly DetailsControl[];
    blocks: readonly DetailsBlock[];
    inspector: InspectorContent;
    /** What hovering a turn says, by the turn's place in the record. */
    readouts: ReadonlyMap<number, string>;
    readoutIdle: string;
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
    /** The client's name of each status, at the position that is its bit in the mask. */
    statusNames: readonly string[];
    heading: string;
}

/** Everything the presenter works out once, before any tab reads it. */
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
}

export const DETAILS_TABS = Object.values(DETAILS_TAB);
const INSPECTED_KINDS = Object.values(INSPECTED);
const INSPECT_SEPARATOR = ":";
const PERCENT_WHOLE = 100;
const LOG_ROWS = 18;
const LOG_ROWS_BEFORE = 6;
const STANDOUT_ROWS = 4;
const TURNS_STEP_LONG = 10;
/** The tick spacing by the turns an axis holds: past each bound, the next spacing. */
const TICK_SPACINGS: readonly (readonly [number, number])[] = [[30, 5], [80, 10], [200, 20]];
const TICK_SPACING_WIDEST = 50;
const ROW_SEPARATOR = " · ";
const TAB_WORDS: Record<DetailsTab, string> = {
    overview: DETAILS_WORDS.tabOverview,
    skills: DETAILS_WORDS.tabSkills,
    effects: DETAILS_WORDS.tabEffects,
    cooldowns: DETAILS_WORDS.tabCooldowns,
    turns: DETAILS_WORDS.tabTurns,
    person: DETAILS_WORDS.tabPerson,
};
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
const TURN_KIND_TONES: Record<TurnKind, MarkTone> = {
    skill: MARK_TONE.solid,
    blow: MARK_TONE.faint,
    step: MARK_TONE.faint,
    lost: MARK_TONE.lost,
};
const COOLDOWN_LEGEND: readonly LegendEntry[] = [
    { shape: MARK_SHAPE.diamond, tone: MARK_TONE.solid, label: DETAILS_WORDS.legendUsed },
    { shape: MARK_SHAPE.diamond, tone: MARK_TONE.early, label: DETAILS_WORDS.legendEarly },
    { shape: MARK_SHAPE.band, tone: MARK_TONE.faint, label: DETAILS_WORDS.legendWaiting },
    { shape: MARK_SHAPE.band, tone: MARK_TONE.ready, label: DETAILS_WORDS.legendReady },
];
const STATUS_LEGEND: readonly LegendEntry[] = [
    { shape: MARK_SHAPE.band, tone: MARK_TONE.solid, label: DETAILS_WORDS.legendStood },
    { shape: MARK_SHAPE.band, tone: MARK_TONE.stripes, label: DETAILS_WORDS.legendShifted },
    { shape: MARK_SHAPE.band, tone: MARK_TONE.gap, label: DETAILS_WORDS.legendGap },
];
/** The colour a status is drawn in, which never stands alone: every lane is labelled. */
const STATUS_COLOUR: Colour = SIGNAL.caveat;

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
    return {
        title: DETAILS_WORDS.title,
        subtitle: fight.heading,
        tabs,
        sides,
        blocks: presentDetailsBlocks(reading),
        inspector: presentInspector(reading),
        readouts: presentReadouts(reading),
        readoutIdle: DETAILS_WORDS.readoutIdle,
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
    };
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

/** Whose track a person's tabs show: the one chosen, else the reader, else their side's busiest. */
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

function presentDetailsBlocks(reading: Readonly<DetailsReading>): DetailsBlock[] {
    const tab = reading.choice.tab;
    if (tab === DETAILS_TAB.overview) return presentOverviewBlocks(reading);
    if (tab === DETAILS_TAB.skills) return [presentSkillsBlock(reading)];
    if (tab === DETAILS_TAB.effects) return [presentEffectsBlock(reading)];
    if (tab === DETAILS_TAB.cooldowns) return [presentCooldownsBlock(reading)];
    if (tab === DETAILS_TAB.turns) return presentTurnsBlocks(reading);
    return [presentPersonBlock(reading)];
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
        tiles: parts.tiles ?? [],
        chart: parts.chart ?? null,
        list: parts.list ?? [],
        legend: parts.legend ?? [],
        note: parts.note ?? null,
    };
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
        // A lost turn is drawn in the signal's own ink, which the profession's would hide.
        if (turn.kind === TURN_KIND.lost) {
            marks.push(
                composeGlobalMark(reading, MARK_SHAPE.tick, MARK_TONE.lost, turnIndex, null),
            );
        } else {
            marks.push(
                composeGlobalMark(reading, MARK_SHAPE.tick, MARK_TONE.solid, turnIndex, colour),
            );
        }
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
        isTall: true,
        inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
        marks,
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
    };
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
            isTall: false,
            inspect: encodeInspected({ kind: INSPECTED.skill, skillName }),
            marks,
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
                isTall: false,
                inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
                marks: [composeSpanMark(0, PERCENT_WHOLE, MARK_TONE.quiet, null, null)],
            });
        }
    }
    return composeBlock(DETAILS_WORDS.skillsHeading, DETAILS_WORDS.skillsSub, {
        chart: composeGlobalChart(reading, rows),
        legend: COOLDOWN_LEGEND,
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
        isTall: false,
        inspect: encodeInspected({ kind: INSPECTED.skill, skillName: lane.skillName }),
        marks,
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
            isTall: false,
            inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
            marks: [],
        });
        for (const lane of lanes) rows.push(presentStatusRow(reading, combatant, lane, false));
    }
    return composeBlock(DETAILS_WORDS.effectsHeading, DETAILS_WORDS.effectsSub, {
        chart: composeGlobalChart(reading, rows),
        legend: STATUS_LEGEND,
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
        marks.push(composeSpanMark(span[0], span[1], tone, STATUS_COLOUR, inspect));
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
        colour: STATUS_COLOUR,
        isHeading: false,
        isIndented: !isOwnAxis,
        isTall: false,
        inspect: null,
        marks,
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

/** One person's cooldowns on their own turns, with what the game itself stated beside them. */
function presentCooldownsBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const lanes = reading.fight.fightTurns.cooldownLanes;
    const casters = reading.visible.filter((combatant) =>
        lanes.some((lane) => lane.combatantId === combatant.id)
    );
    const controls = presentPersonControls(reading, casters);
    const combatant = reading.combatants.find((candidate) => candidate.id === reading.chosenId);
    if (combatant === undefined) {
        return composeBlock(DETAILS_WORDS.cooldownsHeading, DETAILS_WORDS.cooldownsSub, {
            controls,
            note: DETAILS_NOTES.noCooldowns,
        });
    }
    const ownLanes = lanes.filter((lane) => lane.combatantId === combatant.id);
    const rows: ChartRow[] = [
        presentOwnHealthRow(reading, combatant),
        presentOwnTurnsRow(reading, combatant),
    ];
    for (const lane of ownLanes) rows.push(presentLaneRow(reading, combatant, lane, true));
    const stated = ownLanes.filter((lane) => lane.statementsRead > 0);
    if (stated.length > 0) rows.push(presentStatedRow(reading, combatant, stated));
    let note: string;
    if (ownLanes.length === 0) note = DETAILS_NOTES.noCooldowns;
    else if (stated.length > 0) note = DETAILS_NOTES.statedTrack;
    else note = DETAILS_NOTES.computedTrack;
    return composeBlock(
        `${combatant.name}: ${DETAILS_WORDS.cooldownsHeading}`,
        DETAILS_WORDS.cooldownsSub,
        {
            controls,
            chart: composeOwnChart(reading, combatant, rows),
            legend: COOLDOWN_LEGEND,
            note,
        },
    );
}

/** The people a person's tabs can show, as controls choosing one. */
function presentPersonControls(
    reading: Readonly<DetailsReading>,
    combatants: readonly Combatant[],
): DetailsControl[] {
    return combatants.map((combatant) => ({
        label: combatant.name,
        isChosen: combatant.id === reading.chosenId,
        mark: DETAILS_MARK.person,
        stated: `${combatant.id}`,
    }));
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
        isTall: true,
        inspect: null,
        marks,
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
        isTall: false,
        inspect: null,
        marks,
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
        isTall: false,
        inspect: null,
        marks,
    };
}

/** The whole fight as a strip of turns, and the log of the turns around the one pinned. */
function presentTurnsBlocks(reading: Readonly<DetailsReading>): DetailsBlock[] {
    const marks: ChartMark[] = [];
    for (const [turnIndex, turn] of reading.turns.entries()) {
        const combatant = reading.fight.view.roster.byId.get(turn.combatantId);
        const colour = lookupColourForProfession(combatant?.profession ?? null);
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
    const strip: ChartRow = {
        label: "",
        sub: "",
        colour: null,
        isHeading: false,
        isIndented: false,
        isTall: true,
        inspect: null,
        marks,
    };
    const pinned = reading.choice.turnIndex ?? 0;
    const lastIndex = Math.max(0, reading.turns.length - 1);
    const controls: DetailsControl[] = [
        composeTurnControl(DETAILS_WORDS.backTen, Math.max(0, pinned - TURNS_STEP_LONG)),
        composeTurnControl(DETAILS_WORDS.previous, Math.max(0, pinned - 1)),
        composeTurnControl(DETAILS_WORDS.next, Math.min(lastIndex, pinned + 1)),
        composeTurnControl(DETAILS_WORDS.forwardTen, Math.min(lastIndex, pinned + TURNS_STEP_LONG)),
    ];
    const nextLost = reading.turns.findIndex((turn, turnIndex) =>
        turnIndex > pinned && turn.kind === TURN_KIND.lost
    );
    if (nextLost !== -1) {
        controls.push(composeTurnControl(`${DETAILS_WORDS.nextLost}: #${nextLost + 1}`, nextLost));
    }
    const deaths = [...reading.fight.fightTurns.deathTurnIndexByCombatantId.values()]
        .filter((turnIndex) => turnIndex > pinned)
        .sort((left, right) => left - right);
    const nextDeath = deaths[0];
    if (nextDeath !== undefined) {
        controls.push(
            composeTurnControl(`${DETAILS_WORDS.nextDeath}: #${nextDeath + 1}`, nextDeath),
        );
    }
    const fromIndex = Math.max(
        0,
        Math.min(pinned - LOG_ROWS_BEFORE, reading.turns.length - LOG_ROWS),
    );
    const log: DetailsListRow[] = [];
    for (const [offset, turn] of reading.turns.slice(fromIndex, fromIndex + LOG_ROWS).entries()) {
        const turnIndex = fromIndex + offset;
        const combatant = reading.fight.view.roster.byId.get(turn.combatantId);
        log.push({
            who: `#${turnIndex + 1} ${reading.names.get(turn.combatantId) ?? ""}`,
            what: `${DETAILS_WORDS.ownTurn} ${turn.ownTurn}${ROW_SEPARATOR}${
                presentTurnWhat(reading, turn)
            }`,
            amount: turn.damageDealt > 0 ? formatFigure(turn.damageDealt) : "",
            tag: presentDeathTag(reading, turnIndex),
            colour: lookupColourForProfession(combatant?.profession ?? null),
            inspect: null,
            turnIndex,
            isChosen: turnIndex === reading.choice.turnIndex,
        });
    }
    return [
        composeBlock(DETAILS_WORDS.turnsHeading, DETAILS_WORDS.turnsSub, {
            controls,
            chart: composeGlobalChart(reading, [strip]),
        }),
        composeBlock(DETAILS_WORDS.logHeading, DETAILS_WORDS.logSub, { list: log }),
    ];
}

function composeTurnControl(label: string, turnIndex: number): DetailsControl {
    return { label, isChosen: false, mark: DETAILS_MARK.turn, stated: `${turnIndex}` };
}

/** What a turn was, and at whom, in a phrase. */
function presentTurnWhat(reading: Readonly<DetailsReading>, turn: Readonly<FightTurn>): string {
    const what = turn.skillName === null ? TURN_KIND_WORDS[turn.kind] : `„${turn.skillName}”`;
    if (turn.targetId === null) return what;
    const target = reading.names.get(turn.targetId);
    if (target === undefined) return what;
    return `${what} → ${target}`;
}

function presentDeathTag(reading: Readonly<DetailsReading>, turnIndex: number): string {
    const fallen: string[] = [];
    for (
        const [combatantId, deathTurnIndex] of reading.fight.fightTurns.deathTurnIndexByCombatantId
    ) {
        if (deathTurnIndex !== turnIndex) continue;
        fallen.push(`✕ ${reading.names.get(combatantId) ?? ""}`);
    }
    return fallen.join(ROW_SEPARATOR);
}

/** One person over the whole fight, on their own turns: figures, then everything on one axis. */
function presentPersonBlock(reading: Readonly<DetailsReading>): DetailsBlock {
    const controls = presentPersonControls(reading, reading.visible);
    const combatant = reading.combatants.find((candidate) => candidate.id === reading.chosenId);
    if (combatant === undefined) {
        return composeBlock(DETAILS_WORDS.tabPerson, "", { controls });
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
    for (const lane of statuses) rows.push(presentStatusRow(reading, combatant, lane, true));
    return composeBlock(presentPersonTitle(reading, combatant), DETAILS_WORDS.personSub, {
        controls,
        tiles,
        chart: composeOwnChart(reading, combatant, rows),
        legend: [...COOLDOWN_LEGEND, ...STATUS_LEGEND],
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

/** What hovering each turn says: its place, who, their own count, what, at whom, and damage. */
function presentReadouts(reading: Readonly<DetailsReading>): Map<number, string> {
    const readouts = new Map<number, string>();
    for (const [turnIndex, turn] of reading.turns.entries()) {
        const damage = turn.damageDealt > 0
            ? `${ROW_SEPARATOR}${formatFigure(turn.damageDealt)}`
            : "";
        const pinned = turnIndex === reading.choice.turnIndex
            ? `${ROW_SEPARATOR}${DETAILS_WORDS.pinned}`
            : "";
        readouts.set(
            turnIndex,
            `#${turnIndex + 1}${pinned}${ROW_SEPARATOR}${
                reading.names.get(turn.combatantId) ?? ""
            }` +
                `${ROW_SEPARATOR}${DETAILS_WORDS.ownTurn} ${turn.ownTurn}${ROW_SEPARATOR}` +
                `${presentTurnWhat(reading, turn)}${damage}`,
        );
    }
    return readouts;
}

/** The inspector, pointed where the reader pointed it last: a target, a pinned turn, or a person. */
function presentInspector(reading: Readonly<DetailsReading>): InspectorContent {
    const inspected = reading.choice.inspected;
    if (inspected?.kind === INSPECTED.skill) {
        return presentSkillInspector(reading, inspected.skillName);
    }
    if (inspected?.kind === INSPECTED.status) return presentStatusInspector(reading, inspected);
    if (inspected?.kind === INSPECTED.cooldown) return presentCooldownInspector(reading, inspected);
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
        });
    }
    return composeInspector(
        DETAILS_WORDS.inspectTurn,
        `#${turnIndex + 1}${ROW_SEPARATOR}${name}`,
        `${DETAILS_WORDS.ownTurn} ${turn.ownTurn}`,
        lookupColourForProfession(combatant?.profession ?? null),
        {
            facts,
            sections: [
                { heading: DETAILS_WORDS.onHer, rows: onHer },
                { heading: DETAILS_WORDS.herCooldowns, rows: cooldowns },
            ],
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
        }));
    const carried: InspectorRow[] = reading.fight.fightTurns.statusLanes
        .filter((lane) => lane.combatantId === combatantId)
        .map((lane) => ({
            text: presentStatusWord(reading, lane.bit),
            figure: `${lane.marks.filter((mark) => mark === STATUS_MARK.stood).length} ` +
                `${DETAILS_WORDS.of} ${lane.marks.length}`,
            inspect: null,
            turnIndex: null,
        }));
    return composeInspector(
        DETAILS_WORDS.inspectPerson,
        combatant.name,
        presentPersonTitle(reading, combatant),
        lookupColourForProfession(combatant.profession),
        {
            facts,
            sections: [
                { heading: DETAILS_WORDS.herSkills, rows: skills },
                { heading: DETAILS_WORDS.carried, rows: carried },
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
        };
    });
    const unused: InspectorRow[] = lookupSkillNonUsers(reading, users).map((combatant) => ({
        text: combatant.name,
        figure: DETAILS_WORDS.notUsed,
        inspect: encodeInspected({ kind: INSPECTED.person, combatantId: combatant.id }),
        turnIndex: null,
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
                { heading: DETAILS_WORDS.users, rows },
                { heading: DETAILS_WORDS.sameProfessionUnused, rows: unused },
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
    const word = presentStatusWord(reading, inspected.bit);
    if (lane === undefined) {
        return composeInspector(DETAILS_WORDS.inspectStatus, word, name, STATUS_COLOUR, {});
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
        STATUS_COLOUR,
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
            sections: [{ heading: DETAILS_WORDS.allSkills, rows: all }],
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

/**
 * Whether a fight opens its details: kept, read and over, the one just ended among them. One going
 * on has no turns finished to show, and one nobody kept has nothing to read.
 */
export function isDetailsOffered(shelfRow: Readonly<ShelfRow>): boolean {
    if (!shelfRow.isPinnable) return false;
    if (shelfRow.card.isUnread) return false;
    return shelfRow.outcome !== null;
}
