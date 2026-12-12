/**
 * The one drawing, once per frame (`docs/design.md` §10.4): the game's tooltips, the window beside
 * the panel, then the panel, each step under its own guard, so a step that breaks costs that step
 * and a defect, and the rest of the frame goes on (`develop ADR 0051`).
 *
 * The defects a panel states are the ledger as it stood before the panel was drawn: a defect the
 * drawing itself records is said at the next frame, and nothing a defect does asks for one.
 */

import { assert } from "@std/assert/assert";
import * as errors from "#/libs/errors.ts";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import { type CombatantRoster, COMBATANTS_MAXIMUM } from "#/src/core/combatant-roster.ts";
import { replayAuraStandings } from "#/src/core/aura-standing.ts";
import type { OutcomeResult } from "#/src/core/battle-event.ts";
import type { DecoderTables } from "#/src/core/fight-decoder.ts";
import { composeFightView, type FightView, type SessionOptions } from "#/src/core/fight-session.ts";
import {
    COURSE_FIGURES,
    type FightStatistics,
    type FigureCourse,
    replayFigureCourse,
    tallyFightStatistics,
    verifyFightStatistics,
    verifyFigureCourse,
} from "#/src/core/fight-statistics.ts";
import {
    type FightTurns,
    type FightTurnTables,
    replayFightTurns,
    verifyFightTurns,
} from "#/src/core/fight-turns.ts";
import { replayTurnDetails, type TurnDetail, verifyTurnDetails } from "#/src/core/turn-detail.ts";
import type { MargonemEngineTooltipPort } from "#/src/ports/margonem-engine-tooltip.ts";
import type { FightPlace } from "#/src/ports/fight-place.ts";
import type { BrowserClock } from "#/src/ports/browser-time.ts";
import type { CapturedCall } from "#/src/ports/fight-capture.ts";
import { type TooltipTables, writeCarriedTooltips } from "./carried-tooltip.ts";
import { DEFECT_KIND, type DefectLedger } from "./defect-ledger.ts";
import {
    type FightState,
    type KeptFightState,
    lookupShownFight,
    lookupShownKeptFight,
    type ReplayFailure,
    replayFightPayloads,
    type ShownFight,
    tallyFightState,
} from "./fight-state.ts";
import type { LiveFight } from "./live-fight.ts";
import type { RuntimeFailure } from "./failure-fate.ts";
import { SHELF_ANSWERS_MAXIMUM, type ShelfAnswers, type ShelfKeeper } from "./shelf-keeper.ts";
import { KEPT_MAXIMUM, type KeptFight } from "./shelf.ts";
import type {
    OptionsContent,
    PanelDefect,
    PanelView,
    ShownScreen,
} from "#/src/ui/panel-element.ts";
import type { RenderReport } from "#/src/ui/view-failure.ts";
import {
    composeHeadcount,
    type FightCardContent,
    type FightReader,
    type FightSuspicions,
    formatFightSuspicions,
    getEndForPinned,
    getOutcomeForReaderSide,
    HALF_NAMED_OPENED,
    type HalfNamedOpened,
    lookupPinnedCase,
    NOTHING_SUSPECT,
    type OpenedLevelContent,
    type OpenedLevels,
    presentOpenedLevel,
    presentPairLevel,
    presentPartLevel,
    presentScreen,
    presentUnnamedCutLevel,
    presentUnnamedLevel,
    presentUnnamedPairLevel,
    type ScreenContent,
    type ShelfRow,
    type UnnamedCutLevelContent,
    type UnnamedLevelContent,
} from "#/src/ui/panel-content.ts";
import {
    composeListName,
    OPENED_PART,
    type RankingRungs,
    type ScreenState,
} from "#/src/ui/panel-screen.ts";
import {
    DETAILS_TAB,
    type DetailsAbsence,
    type DetailsChoice,
    type DetailsContent,
    type DetailsRanking,
    isDetailsOffered,
    lookupRankingMetric,
    presentDetails,
} from "#/src/ui/panel-details.ts";
import {
    HELPER_ABSENCE,
    type HelperAbsence,
    type HelperContent,
    presentHelper,
} from "#/src/ui/panel-helper.ts";
import {
    CHOICE_REFUSED_ANSWER,
    DETAILS_NOTES,
    DETAILS_WORDS,
    EVERY_SLOT_PINNED_ANSWER,
    formatPlace,
    formatPlaceWords,
    formatShelfTime,
    MOVE_REFUSED_ANSWER,
    PIN_REFUSED_ANSWER,
    type PlaceWords,
    STORE_MADE_ROOM_ANSWER,
    STORE_REFUSED_ANSWER,
    type TranslateLabel,
} from "#/src/ui/panel-words.ts";

/** Which level of the panel two counts of one figure came out different on. */
export const FIGURES_CUT = {
    screen: "screen",
    drill: "drill",
    pair: "pair",
    part: "part",
    helper: "helper",
} as const;
export type FiguresCut = VocabularyWord<typeof FIGURES_CUT>;

export class FiguresDisagreed extends Error {
    override readonly name = "FiguresDisagreed";
    readonly cut: FiguresCut;

    constructor(cut: FiguresCut) {
        super();
        this.cut = cut;
    }
}

/** Drawn fighters whose tooltip the client would not let a block onto: a method gone or renamed. */
export class MargonemEngineTooltipRefused extends Error {
    override readonly name = "MargonemEngineTooltipRefused";
    readonly refused: number;

    constructor(refused: number) {
        super();
        this.refused = refused;
    }
}

export interface FrameParts {
    screen: ScreenState;
    keeper: ShelfKeeper;
    live: LiveFight;
    defects: DefectLedger;
    view: PanelView;
    clock: BrowserClock;
    tooltip: MargonemEngineTooltipPort;
    tables: TooltipTables;
    translate: TranslateLabel;
    /**
     * The world the page is on, which is every kept fight's: a world is read off the page's host
     * (`src/ports/browser-surroundings.ts`), and a store belongs to the page's origin (the HTML
     * Standard, §12.2.2 and §12.2.3, the storage getters; read 2026-10-12).
     */
    world: string | null;
    /** What the details window is read with, and what it drew last (ADR 0058). */
    detailsTables: FightTurnTables;
    detailsMemo: DetailsMemo;
    /** What the live fight's capture is replayed with, as the shelf replays a kept fight (ADR 0075). */
    decoderTables: DecoderTables;
    sessionOptions: SessionOptions;
}

/**
 * The details window's last reading, and what it was read from: a frame whose choice and kept
 * fight are the ones read last hands the same reading on, which the view draws nothing for.
 */
export interface DetailsMemo {
    choice: DetailsChoice | null;
    fightState: KeptFightState | null;
    drawn: DetailsContent | DetailsAbsence | null;
    /** The last kept fight walked, which a pin, a tab or a side chosen on it does not walk again. */
    walk: DetailsWalk | null;
    /** Its figures after the turn the ranking last stood on, which a drill does not tally again. */
    tally: DetailsTally | null;
    /** The live fight's capture as last replayed, which a frame with no call kept since reuses. */
    live: DetailsLiveReplay | null;
}

/** The live fight read off its capture as it stood: null where it would not read whole. */
export interface DetailsLiveReplay {
    calls: readonly CapturedCall[];
    callsCount: number;
    fightState: KeptFightState | null;
}

/** A fight's figures once one turn was over, or the whole fight's where none is pinned. */
export interface DetailsTally {
    fightState: Readonly<KeptFightState>;
    turnIndex: number | null;
    statistics: FightStatistics;
}

/** A fight replayed from its payloads, walked turn by turn and figure by figure. */
export interface DetailsWalk {
    fightState: Readonly<KeptFightState>;
    fightTurns: FightTurns;
    course: FigureCourse;
    turnDetails: readonly TurnDetail[];
}

interface LiveRow {
    fightState: FightState;
    place: FightPlace | null;
    readerId: number | null;
    openedAt: number | null;
}

/** What a fight's card is read from, whichever of the live fight or a kept one it is. */
interface FightCardSource {
    sizes: readonly number[];
    unplaced: number;
    outcome: OutcomeResult | null;
    isLive: boolean;
    openedAt: number | null;
    place: FightPlace | null;
    readerId: number | null;
    roster: CombatantRoster;
    suspicions: string[];
}

export function renderFrame(parts: FrameParts): void {
    assert(
        parts.keeper.getFights().length <= KEPT_MAXIMUM,
        "a frame draws a shelf inside its bound",
    );
    // Write the carried tooltips, after the engine's own call, where a frame falls: the game
    // rebuilt its tooltips there.
    const tooltips = errors.attempt(() => {
        const view = composeFightView(parts.live.session);
        if (view === null) return;
        const written = writeCarriedTooltips(view, parts.tables, parts.translate, parts.tooltip);
        if (written instanceof Error) addRegionDefect(parts, written);
        else if (written.refused > 0) {
            addRegionDefect(parts, new MargonemEngineTooltipRefused(written.refused));
        } else assert(written.refused === 0, "a frame whose blocks all landed marks nothing");
    });
    if (tooltips instanceof Error) addRegionDefect(parts, tooltips);
    // Draw the window beside the panel, before the panel.
    {
        // A fight the panel cannot read is not a fight the window has nothing to say about. A
        // reading that will not compose is said as a fight that would not read, and never as no
        // fight.
        const isShelfEmpty = parts.keeper.getFights().length === 0;
        const helperRead = errors.attempt(() =>
            presentHelperForFrame(parts.live, parts.tables, isShelfEmpty)
        );
        let helper: HelperContent | HelperAbsence;
        if (helperRead instanceof Error) {
            parts.defects.add({ kind: DEFECT_KIND.reading, region: null, failure: helperRead });
            helper = HELPER_ABSENCE.fightUnread;
        } else {
            helper = helperRead;
            if (isHelperFiguresDisagreed(helperRead)) {
                parts.defects.add({
                    kind: DEFECT_KIND.figures,
                    region: null,
                    failure: new FiguresDisagreed(FIGURES_CUT.helper),
                });
            }
        }
        addUndrawnDefects(
            parts.defects,
            parts.view.renderHelper(helper, parts.screen.isHelperCollapsed),
        );
    }
    // Draw the details window a fight opened, kept or live, over both windows and before the panel.
    {
        const memo = parts.detailsMemo;
        const choice = parts.screen.details;
        const isLive = isDetailsOnLiveFight(parts, choice);
        if (isLive) {
            const replayed = errors.attempt(() =>
                setDetailsLiveReplay(memo, parts.live, parts.decoderTables, parts.sessionOptions)
            );
            if (replayed instanceof Error) {
                parts.defects.add({ kind: DEFECT_KIND.reading, region: null, failure: replayed });
            }
        }
        let fightState: KeptFightState | null;
        if (choice === null) fightState = null;
        else if (isLive) fightState = memo.live?.fightState ?? null;
        else fightState = parts.keeper.getKeptFightStates().get(choice.openedAt) ?? null;
        const isSame = choice === memo.choice && fightState === memo.fightState;
        if (!isSame) {
            const detailsRead = errors.attempt(() => {
                if (fightState !== null) {
                    setDetailsWalk(memo, fightState, choice, parts.detailsTables);
                }
                const ranking = lookupDetailsRanking(memo, fightState, choice);
                if (ranking !== null) {
                    addFiguresDisagreed(parts.defects, ranking.screen, ranking.levels);
                }
                return presentDetailsForFrame(
                    parts,
                    choice,
                    isLive,
                    fightState,
                    memo.walk,
                    ranking,
                );
            });
            if (detailsRead instanceof Error) {
                parts.defects.add({
                    kind: DEFECT_KIND.reading,
                    region: null,
                    failure: detailsRead,
                });
                memo.drawn = { title: DETAILS_WORDS.title, note: DETAILS_NOTES.unread };
            } else memo.drawn = detailsRead;
            memo.choice = choice;
            memo.fightState = fightState;
        }
        addUndrawnDefects(
            parts.defects,
            parts.view.renderDetails(memo.drawn, parts.screen.detailsTypeStep),
        );
    }
    const defects = getPanelDefects(parts.defects);
    // Draw the panel, or waiting where there is nothing to stand on — no fight and an empty shelf —
    // because a panel of zeroes over a game that has not started is a claim.
    const rendered = errors.attempt(() => {
        const { screen, keeper, live: liveFight } = parts;
        const liveView = composeFightView(liveFight.session);
        const shownFight = lookupShownFight(
            liveView,
            screen.chosenFightOpenedAt,
            keeper.getFights(),
            keeper.getKeptFightStates(),
        );
        if (shownFight === null) {
            // A kept fight chosen and still none shown is a fight that no longer reads, and the
            // reader is told which one rather than that there has been none.
            const unreadKeptFight = lookupShownKeptFight(
                liveView !== null,
                screen.chosenFightOpenedAt,
                keeper.getFights(),
            );
            const keptUnread = unreadKeptFight === undefined ? null : {
                at: parts.clock.readMoment(unreadKeptFight.openedAt),
                place: formatFightPlace(unreadKeptFight.place),
            };
            // A file is written from a fight's reading, so one that does not read has none.
            const waiting = {
                isMeterCollapsed: screen.isMeterCollapsed,
                defects,
                hasFightToSave: false,
                detailsOpenedAt: null,
                // Before any fight, the chart waits for one; on a kept fight unread, it never opens.
                areDetailsAhead: unreadKeptFight === undefined,
                detailsShownAt: screen.details?.openedAt ?? null,
            };
            const renderedWaiting = parts.view.renderWaiting({
                ...waiting,
                isFightUnread: false,
                keptUnread,
                options: presentOptions(parts),
                typeStep: screen.typeStep,
                windowSizes: screen.windowSizes,
            });
            addUndrawnDefects(parts.defects, renderedWaiting);
            return;
        }
        assert(
            shownFight.fightState.view.payloadsApplied > 0,
            "a fight stood on was read from something",
        );
        let liveFightState: FightState | null;
        // Tally the live fight for its shelf row where a kept one is shown, under a guard of its
        // own: a live fight that will not tally costs its row, and never the fight the reader chose.
        if (shownFight.keptFight === null) liveFightState = shownFight.fightState;
        else if (liveView === null) liveFightState = null;
        else {
            const tallied = errors.attempt(() => tallyFightState(liveView));
            if (tallied instanceof Error) {
                parts.defects.add({ kind: DEFECT_KIND.reading, region: null, failure: tallied });
                liveFightState = null;
            } else liveFightState = tallied;
        }
        const shownScreen = presentFrameScreen(
            parts,
            shownFight,
            liveFightState,
            defects,
        );
        addFiguresDisagreed(parts.defects, shownScreen.ranking, shownScreen);
        addUndrawnDefects(parts.defects, parts.view.render(shownScreen));
    });
    if (!(rendered instanceof Error)) return;
    parts.defects.add({ kind: DEFECT_KIND.reading, region: null, failure: rendered });
    // A panel that threw while drawn may stand on a fight that reads, and the file is how it is
    // handed over: asked without decoding anything again.
    const hasFightToSave = parts.live.capture.calls.length > 0 ||
        parts.keeper.getFights().length > 0;
    const waiting = {
        isMeterCollapsed: parts.screen.isMeterCollapsed,
        defects: getPanelDefects(parts.defects),
        hasFightToSave,
        detailsOpenedAt: null,
        areDetailsAhead: false,
        detailsShownAt: parts.screen.details?.openedAt ?? null,
        isFightUnread: true,
        keptUnread: null,
        options: presentOptions(parts),
        typeStep: parts.screen.typeStep,
        windowSizes: parts.screen.windowSizes,
    };
    assert(waiting.defects.length > 0, "a panel that could not be drawn says why");
    addUndrawnDefects(parts.defects, parts.view.renderWaiting(waiting));
}

/**
 * True where the window stands open on the live fight: the moment it names is the live fight's,
 * and no kept fight holds it. The fight closing keeps it under that moment, and the window reads
 * it off the shelf from then on.
 */
function isDetailsOnLiveFight(parts: FrameParts, choice: Readonly<DetailsChoice> | null): boolean {
    if (choice === null) return false;
    if (choice.openedAt !== parts.live.openedAt) return false;
    return !parts.keeper.getKeptFightStates().has(choice.openedAt);
}

/**
 * Replay the live fight's capture where a call was kept since it was last replayed, through the
 * chain the shelf replays a kept fight with (ADR 0075). A fight with a gap, or past the capture's
 * ceiling, is not replayed: its live reading already marked why, and its walk would look whole.
 */
function setDetailsLiveReplay(
    memo: DetailsMemo,
    liveFight: Readonly<LiveFight>,
    tables: DecoderTables,
    options: SessionOptions,
): ReplayFailure | null {
    const calls = liveFight.capture.calls;
    const replay = memo.live;
    if (replay !== null) {
        if (replay.calls === calls) {
            if (replay.callsCount === calls.length) return null;
        }
    }
    // Held before the replay, so a replay that breaks is not run again until another call comes.
    memo.live = { calls, callsCount: calls.length, fightState: null };
    if (liveFight.payloadRefusal !== null) return null;
    if (liveFight.capture.isTruncated) return null;
    const replayed = replayFightPayloads(calls.map((call) => call.payload), tables, options);
    if (replayed instanceof Error) return replayed;
    if (replayed !== null) {
        assert(replayed.messagesByPayload.length === calls.length, "replayed call by call");
    } else assert(calls.length === 0, "only a capture holding nothing replays to no fight");
    memo.live = { calls, callsCount: calls.length, fightState: replayed };
    return null;
}

/**
 * A fight walked turn by turn, and its figures checked against the walk, or the absence that says
 * it does not read: a fight off the shelf, one that never read, or a live one with a gap.
 */
function presentDetailsForFrame(
    parts: FrameParts,
    choice: DetailsChoice | null,
    isLive: boolean,
    fightState: KeptFightState | null,
    walk: Readonly<DetailsWalk> | null,
    ranking: DetailsRanking | null,
): DetailsContent | DetailsAbsence | null {
    if (choice === null) return null;
    let place: FightPlace | null;
    if (isLive) place = parts.live.place;
    else {
        const keptFight = parts.keeper.getFights().find((kept) =>
            kept.openedAt === choice.openedAt
        );
        if (keptFight === undefined) {
            return { title: DETAILS_WORDS.title, note: DETAILS_NOTES.unread };
        }
        place = keptFight.place;
    }
    if (fightState === null) return { title: DETAILS_WORDS.title, note: DETAILS_NOTES.unread };
    assert(walk !== null, "a fight that reads was walked before it is presented");
    assert(walk.fightState === fightState, "and the walk is the fight's own");
    const moment = parts.clock.readMoment(choice.openedAt);
    const heading = [formatFightPlace(place), formatShelfTime(moment, isLive)]
        .filter((said) => said !== null && said.length > 0)
        .join(" · ");
    return presentDetails({
        view: fightState.view,
        statistics: fightState.figures.statistics,
        fightTurns: walk.fightTurns,
        course: walk.course,
        turnDetails: walk.turnDetails,
        statusNames: parts.detailsTables.statusNames,
        heading,
        ranking,
    }, choice);
}

/**
 * Walk a fight once a reading, for every choice made on it, and tally its figures after the pinned
 * turn once a turn, while the ranking tab stands open.
 */
function setDetailsWalk(
    memo: DetailsMemo,
    fightState: Readonly<KeptFightState>,
    choice: Readonly<DetailsChoice> | null,
    tables: Readonly<FightTurnTables>,
): void {
    if (memo.walk?.fightState !== fightState) memo.walk = replayDetailsWalk(fightState, tables);
    if (choice?.tab !== DETAILS_TAB.ranking) return;
    const tally = memo.tally;
    if (tally !== null) {
        if (tally.fightState === fightState) {
            if (tally.turnIndex === choice.turnIndex) return;
        }
    }
    const statistics = replayDetailsStatistics(fightState, memo.walk, choice.turnIndex);
    memo.tally = { fightState, turnIndex: choice.turnIndex, statistics };
}

/**
 * The ranking tab's reading, where it stands open on the fight tallied last: the panel's screen of
 * the figure sorted by, over the figures after the pinned turn, and the levels entered under it.
 */
function lookupDetailsRanking(
    memo: Readonly<DetailsMemo>,
    fightState: Readonly<KeptFightState> | null,
    choice: Readonly<DetailsChoice> | null,
): DetailsRanking | null {
    if (choice?.tab !== DETAILS_TAB.ranking) return null;
    const tally = memo.tally;
    if (tally === null) return null;
    if (fightState === null) return null;
    if (tally.fightState !== fightState) return null;
    if (tally.turnIndex !== choice.turnIndex) return null;
    return presentDetailsRanking(tally.statistics, fightState.view, choice);
}

/**
 * Say where two counts of one figure came out different: the one thing a ranking can say about a
 * drawn figure being wrong rather than short, and a defect rather than an assertion
 * (`develop ADR 0051`).
 */
function addFiguresDisagreed(
    ledger: DefectLedger,
    screen: Readonly<ScreenContent>,
    levels: Readonly<Pick<OpenedLevels, "opened" | "pair" | "part">>,
): void {
    const cuts: FiguresCut[] = [];
    if (screen.hasFiguresDisagreed) cuts.push(FIGURES_CUT.screen);
    if (levels.opened?.hasFiguresDisagreed === true) cuts.push(FIGURES_CUT.drill);
    if (levels.pair?.hasFiguresDisagreed === true) cuts.push(FIGURES_CUT.pair);
    if (levels.part?.hasFiguresDisagreed === true) cuts.push(FIGURES_CUT.part);
    for (const cut of cuts) {
        ledger.add({ kind: DEFECT_KIND.figures, region: null, failure: new FiguresDisagreed(cut) });
    }
}

function addRegionDefect(parts: FrameParts, failure: RuntimeFailure): void {
    parts.defects.add({ kind: DEFECT_KIND.region, region: null, failure });
}

/**
 * An absence where no payload has arrived: a fight nobody has seen has nothing standing on it, and
 * where the shelf keeps one the panel draws it, so "no fight yet" is said only over an empty shelf.
 */
function presentHelperForFrame(
    liveFight: LiveFight,
    tables: TooltipTables,
    isShelfEmpty: boolean,
): HelperContent | HelperAbsence {
    const view = composeFightView(liveFight.session);
    if (view === null) {
        return isShelfEmpty ? HELPER_ABSENCE.noFightYet : HELPER_ABSENCE.betweenFights;
    }
    const standings = replayAuraStandings(view, tables.statedSkills);
    assert(
        standings.provocations.length <= COMBATANTS_MAXIMUM,
        "a shout holds people of this fight",
    );
    const turn = { statement: view.turnStatement, isOver: view.isOver, isOnAuto: view.isOnAuto };
    return presentHelper(
        standings.provocations,
        view.chargedSkills,
        view.roster,
        view.readerSide,
        turn,
    );
}

/** Whether the window's reading carried out a broken invariant; a window with no fight carries none. */
function isHelperFiguresDisagreed(helper: HelperContent | HelperAbsence): boolean {
    if (typeof helper === "string") return false;
    return helper.hasFiguresDisagreed;
}

function addUndrawnDefects(defects: DefectLedger, report: RenderReport): void {
    for (const failure of report.undrawn) {
        defects.add({ kind: DEFECT_KIND.region, region: failure.region, failure });
    }
}

function formatFightPlace(place: FightPlace | null): string | null {
    if (place === null) return null;
    return formatPlace(place.mapName, place.x, place.y);
}

function presentFrameScreen(
    parts: FrameParts,
    shownFight: ShownFight,
    liveFightState: FightState | null,
    defects: readonly PanelDefect[],
): ShownScreen {
    const { screen, keeper, live: liveFight } = parts;
    const { view, figures } = shownFight.fightState;
    const ranking = presentScreen(
        figures.statistics,
        view.roster,
        screen.metric,
        screen.side,
        view.readerSide,
        getFightSuspicions(view),
    );
    const openedLevels = presentOpenedLevels(figures.statistics, view, screen);
    // The row the panel is drawing: the kept one wherever there is no live fight to mark instead.
    const chosenFightOpenedAt = screen.chosenFightOpenedAt ?? shownFight.keptFight?.openedAt ??
        null;
    if (shownFight.keptFight !== null) {
        assert(chosenFightOpenedAt !== null, "a kept fight on screen is one named");
    }
    assert(ranking.rows.length <= COMBATANTS_MAXIMUM, "a ranking holds the fight's cast at most");
    const liveRow = liveFightState === null ? null : {
        fightState: liveFightState,
        place: liveFight.place,
        readerId: liveFight.readerId,
        openedAt: liveFight.openedAt,
    };
    const shelf = presentShelfRows(parts, liveRow, chosenFightOpenedAt);
    // The chart on the bar opens the fight drawn, where its shelf row would: the row chosen is it.
    const shownRow = shelf.find((shelfRow) => shelfRow.isChosen);
    const detailsOpenedAt = shownRow !== undefined && isDetailsOffered(shownRow)
        ? shownRow.openedAt
        : null;
    return {
        ranking,
        listName: composeListName(screen, chosenFightOpenedAt ?? liveFight.openedAt),
        metric: screen.metric,
        side: screen.side,
        readerSide: view.readerSide,
        // A fight already over numbers nobody's turn, and one read off the shelf has passed.
        turnHolderId: view.isOver ? null : view.turnStatement?.combatantId ?? null,
        shelf,
        options: presentOptions(parts),
        typeStep: screen.typeStep,
        windowSizes: screen.windowSizes,
        hasFightToSave: true,
        detailsOpenedAt,
        // A fight drawn opens its details or never will: only a panel before any fight waits.
        areDetailsAhead: false,
        detailsShownAt: screen.details?.openedAt ?? null,
        shelfAnswers: presentShelfAnswers(keeper.getAnswers()),
        defects,
        isOnShelf: screen.isOnShelf,
        ...openedLevels,
        fightPlace: formatFightPlaceWords(
            shownFight.keptFight === null ? liveFight.place : shownFight.keptFight.place,
        ),
        card: presentFightCardContent(parts, {
            sizes: ranking.sizes,
            unplaced: ranking.unplaced,
            outcome: ranking.outcome,
            isLive: shownFight.keptFight === null,
            openedAt: shownFight.keptFight?.openedAt ?? liveFight.openedAt,
            place: shownFight.keptFight === null ? liveFight.place : shownFight.keptFight.place,
            readerId: shownFight.keptFight === null
                ? liveFight.readerId
                : shownFight.keptFight.readerId,
            roster: view.roster,
            suspicions: composeSuspicionsOfReading(shownFight.fightState),
        }),
        isMeterCollapsed: screen.isMeterCollapsed,
    };
}

function formatFightPlaceWords(place: FightPlace | null): PlaceWords | null {
    if (place === null) return null;
    return formatPlaceWords(place.mapName, place.x, place.y);
}

/** The card a fight's line or its shelf row opens (ADR 0014). */
function presentFightCardContent(parts: FrameParts, source: FightCardSource): FightCardContent {
    assert(source.unplaced >= 0, "a card counts nobody fewer than none unplaced");
    return {
        sizes: source.sizes,
        unplaced: source.unplaced,
        outcome: source.outcome,
        isLive: source.isLive,
        at: source.openedAt === null ? null : parts.clock.readMoment(source.openedAt),
        place: formatFightPlace(source.place),
        world: parts.world,
        reader: lookupFightReader(source.roster, source.readerId),
        suspicions: source.suspicions,
        isUnread: false,
    };
}

/**
 * The combatant the client keys by its hero's id, and nobody where the id matches nobody: a
 * reader watching somebody else's fight is in none of its sides.
 */
function lookupFightReader(roster: CombatantRoster, readerId: number | null): FightReader | null {
    if (readerId === null) return null;
    const combatant = roster.byId.get(readerId);
    if (combatant === undefined) return null;
    assert(combatant.id === readerId, "a combatant found by an id is the one it names");
    return { name: combatant.name, profession: combatant.profession, level: combatant.level };
}

/** What a card says is short about a whole fight, read off the fight a row or the line stands on. */
function composeSuspicionsOfReading(fightState: FightState): string[] {
    const { view, figures } = fightState;
    return formatFightSuspicions(figures.statistics, view.roster, getFightSuspicions(view));
}

/** What is short about the reading itself, which the session states and the figures cannot. */
function getFightSuspicions(view: FightView): FightSuspicions {
    assert(view.messagesLost >= 0, "a reading lost no fewer than none of what it was handed");
    assert(view.messagesRead >= 0, "and read no fewer than none");
    return {
        messagesLost: view.messagesLost,
        hasJoinedInProgress: view.hasJoinedInProgress,
        messagesRead: view.messagesRead,
    };
}

/**
 * The live fight is always a row, because a shelf that hid it would answer *which fight am I
 * reading* with a list the answer is not on. The fight that has just ended is both until the next
 * begins: one row, with the live row's wording and the kept row's pin.
 */
function presentShelfRows(
    parts: FrameParts,
    liveRow: LiveRow | null,
    chosenFightOpenedAt: number | null,
): ShelfRow[] {
    const keptFights = parts.keeper.getFights();
    const keptFightStatesByOpenedAt = parts.keeper.getKeptFightStates();
    const rows: ShelfRow[] = [];
    const alsoKept = liveRow === null
        ? undefined
        : keptFights.find((keptFight) => keptFight.openedAt === liveRow.openedAt);
    if (liveRow !== null) {
        const { sizes, unplaced } = presentShelfHeadcount(liveRow.fightState);
        const outcome = getOutcomeOfReading(liveRow.fightState);
        const liveOpenedAt = liveRow.openedAt;
        rows.push({
            openedAt: liveOpenedAt,
            at: liveOpenedAt === null ? null : parts.clock.readMoment(liveOpenedAt),
            sizes,
            place: formatFightPlace(liveRow.place),
            outcome,
            isLive: true,
            // Nothing chosen is the live fight: a kept row's moment is never the live one's.
            isChosen: chosenFightOpenedAt === null,
            isPinned: alsoKept?.isPinned ?? false,
            isPinnable: alsoKept !== undefined,
            card: presentFightCardContent(parts, {
                sizes,
                unplaced,
                outcome,
                isLive: true,
                openedAt: liveRow.openedAt,
                place: liveRow.place,
                readerId: liveRow.readerId,
                roster: liveRow.fightState.view.roster,
                suspicions: composeSuspicionsOfReading(liveRow.fightState),
            }),
        });
    }
    const keptFightsNewestFirst = [...keptFights].sort((leftFight, rightFight) =>
        rightFight.openedAt - leftFight.openedAt
    );
    for (const keptFight of keptFightsNewestFirst) {
        if (keptFight.openedAt === alsoKept?.openedAt) continue;
        const fightState = keptFightStatesByOpenedAt.get(keptFight.openedAt);
        assert(fightState !== undefined, "a kept fight's reading is held while it is kept");
        // A fight nothing can be read out of keeps its row, since a shelf it quietly left would
        // hold a pin nobody can take back, but states no headcount it does not have (ADR 0046).
        if (fightState === null) {
            rows.push(presentUnreadShelfRow(parts, keptFight, chosenFightOpenedAt));
        } else {
            rows.push(presentKeptShelfRow(parts, keptFight, fightState, chosenFightOpenedAt));
        }
    }
    assert(rows.length <= KEPT_MAXIMUM + 1, "a row per kept fight, and one for the live one");
    assert(rows.filter((shelfRow) => shelfRow.isLive).length <= 1, "and one live fight at most");
    return rows;
}

/** Counted as the fight's line counts it, so a row's card says what the line's card says. */
function presentShelfHeadcount(fightState: FightState): { sizes: number[]; unplaced: number } {
    const { roster, readerSide } = fightState.view;
    const headcount = composeHeadcount(fightState.figures.statistics, roster, readerSide);
    const counted = headcount.sizes.reduce((sum, count) => sum + count, 0);
    assert(headcount.sizes.every((count) => count > 0), "a side on the shelf holds somebody");
    assert(counted === roster.byId.size, "everybody the roster seats, once");
    return headcount;
}

function presentUnreadShelfRow(
    parts: FrameParts,
    fight: KeptFight,
    chosenFightOpenedAt: number | null,
): ShelfRow {
    assert(fight.payloads.length > 0, "a kept row was kept from something, read or not");
    const moment = parts.clock.readMoment(fight.openedAt);
    const place = formatFightPlace(fight.place);
    return {
        openedAt: fight.openedAt,
        at: moment,
        sizes: [],
        place,
        outcome: null,
        isLive: false,
        isChosen: chosenFightOpenedAt === fight.openedAt,
        isPinned: fight.isPinned,
        isPinnable: true,
        card: {
            sizes: [],
            unplaced: 0,
            outcome: null,
            isLive: false,
            at: moment,
            place,
            world: parts.world,
            reader: null,
            suspicions: [],
            isUnread: true,
        },
    };
}

function getOutcomeOfReading(fightState: FightState): OutcomeResult | null {
    const outcome = fightState.figures.statistics.outcome;
    if (outcome === null) return null;
    return getOutcomeForReaderSide(outcome, fightState.view.roster, fightState.view.readerSide);
}

function presentKeptShelfRow(
    parts: FrameParts,
    fight: KeptFight,
    fightState: FightState,
    chosenFightOpenedAt: number | null,
): ShelfRow {
    assert(fightState.view.payloadsApplied > 0, "a kept row states a fight read from something");
    assert(fight.payloads.length > 0, "and kept from something");
    const { sizes, unplaced } = presentShelfHeadcount(fightState);
    const outcome = getOutcomeOfReading(fightState);
    return {
        openedAt: fight.openedAt,
        at: parts.clock.readMoment(fight.openedAt),
        sizes,
        place: formatFightPlace(fight.place),
        outcome,
        isLive: false,
        isChosen: chosenFightOpenedAt === fight.openedAt,
        isPinned: fight.isPinned,
        isPinnable: true,
        card: presentFightCardContent(parts, {
            sizes,
            unplaced,
            outcome,
            isLive: false,
            openedAt: fight.openedAt,
            place: fight.place,
            readerId: fight.readerId,
            roster: fightState.view.roster,
            suspicions: composeSuspicionsOfReading(fightState),
        }),
    };
}

/** The options where the reader has them open, and null on every other screen. */
function presentOptions(parts: FrameParts): OptionsContent | null {
    if (!parts.screen.isOnOptions) return null;
    return {
        storage: parts.keeper.getChoice(),
        answers: presentShelfAnswers(parts.keeper.getAnswers()),
    };
}

/** A refusal is an answer, and the figures it stands beside are whole. */
function presentShelfAnswers(shelfAnswers: ShelfAnswers): string[] {
    const answers: string[] = [];
    if (shelfAnswers.isEverySlotPinned) answers.push(EVERY_SLOT_PINNED_ANSWER);
    if (shelfAnswers.hasStoreRefused) answers.push(STORE_REFUSED_ANSWER);
    if (shelfAnswers.hasStoreMadeRoom) answers.push(STORE_MADE_ROOM_ANSWER);
    if (shelfAnswers.hasChoiceRefused) answers.push(CHOICE_REFUSED_ANSWER);
    if (shelfAnswers.hasMoveRefused) answers.push(MOVE_REFUSED_ANSWER);
    if (shelfAnswers.hasPinRefused) answers.push(PIN_REFUSED_ANSWER);
    // A refusal and room made are answers to one write, so the two never stand together.
    if (shelfAnswers.hasStoreRefused) {
        assert(!shelfAnswers.hasStoreMadeRoom, "a store refused, or made room");
    }
    if (shelfAnswers.hasMoveRefused) {
        assert(!shelfAnswers.hasChoiceRefused, "a move is refused, or its choice is");
    }
    assert(
        answers.length <= SHELF_ANSWERS_MAXIMUM,
        "a shelf states only answers that hold together",
    );
    return answers;
}

function getPanelDefects(defects: DefectLedger): PanelDefect[] {
    return defects.getCounts().map(({ kind, region, count }) => ({ kind, region, count }));
}

/** A fight replayed from its payloads, walked turn by turn and figure by figure, each walk checked. */
export function replayDetailsWalk(
    fightState: Readonly<KeptFightState>,
    tables: Readonly<FightTurnTables>,
): DetailsWalk {
    const view = fightState.view;
    const statistics = fightState.figures.statistics;
    const fightTurns = replayFightTurns(view, fightState.payloadMarks, tables);
    verifyFightTurns(fightTurns, view, statistics);
    const course = replayFigureCourse(
        view.events,
        fightState.figures.sideHealByEvent,
        fightTurns.turns.map((turn) => turn.eventsStart),
        [...view.roster.byId.keys()],
    );
    verifyFigureCourse(course, statistics);
    const sideHealByEvent = fightState.figures.sideHealByEvent;
    const turnDetails = replayTurnDetails(view.events, sideHealByEvent, fightTurns.turns);
    verifyTurnDetails(turnDetails, view.events, sideHealByEvent, fightTurns.turns);
    return { fightState, fightTurns, course, turnDetails };
}

/**
 * A fight's figures as they stood once a turn was over: the events up to the next turn, tallied as
 * the whole fight is, and checked against the course, which keeps the same figures turn by turn.
 * No turn pinned, or the last, is the whole fight's own.
 */
export function replayDetailsStatistics(
    fightState: Readonly<KeptFightState>,
    walk: Readonly<DetailsWalk>,
    turnIndex: number | null,
): FightStatistics {
    assert(walk.fightState === fightState, "a fight is tallied by its own walk");
    const view = fightState.view;
    const turns = walk.fightTurns.turns;
    if (turnIndex === null) return fightState.figures.statistics;
    assert(turnIndex >= 0, "a turn is pinned by its place in the record, from none");
    const nextTurn = turns[turnIndex + 1];
    if (nextTurn === undefined) return fightState.figures.statistics;
    const statistics = tallyFightStatistics(
        view.events.slice(0, nextTurn.eventsStart),
        fightState.figures.sideHealByEvent,
    );
    verifyFightStatistics(statistics);
    for (const figure of COURSE_FIGURES) {
        for (const [combatantId, totals] of walk.course.totalsByFigure[figure]) {
            const figures = statistics.byCombatantId.get(combatantId);
            assert(
                totals[turnIndex] === (figures?.[figure] ?? 0),
                "the figures after a turn are the course's at that turn",
            );
        }
    }
    return statistics;
}

/** The screen and the levels of the ranking tab, over figures the caller tallied. */
export function presentDetailsRanking(
    statistics: FightStatistics,
    view: Readonly<FightView>,
    choice: Readonly<DetailsChoice>,
): DetailsRanking {
    const metric = lookupRankingMetric(choice.figure);
    const screen = presentScreen(
        statistics,
        view.roster,
        metric,
        choice.side,
        view.readerSide,
        NOTHING_SUSPECT,
    );
    const rungs = { ...choice.drill, metric, side: choice.side };
    return { statistics, screen, levels: presentOpenedLevels(statistics, view, rungs) };
}

/**
 * What stands under the rows a reader opened (`docs/design.md` §9): a person's figure, the pair of
 * two people, the part a figure was made of, and what nobody was named for, under a pinned row or
 * under the person whose figure left it out. A mark that names no figure on this screen opens
 * nothing, which is the answer a mark left over from another screen deserves.
 */
export function presentOpenedLevels(
    statistics: FightStatistics,
    view: Readonly<FightView>,
    screen: Readonly<RankingRungs>,
): OpenedLevels {
    const roster = view.roster;
    if (screen.openedCombatantId === null) {
        const unnamed = lookupUnnamedLevel(statistics, view, screen);
        const unnamedCut = lookupUnnamedCutLevel(statistics, view, screen);
        return { opened: null, pair: null, part: null, unnamed, unnamedCut };
    }
    const opened = presentOpenedLevel(statistics, roster, screen.metric, screen.openedCombatantId);
    // A row nobody in the fight is on opens nothing, and nothing under it stands either.
    if (opened === null) {
        return { opened: null, pair: null, part: null, unnamed: null, unnamedCut: null };
    }
    assert(opened.combatantId === screen.openedCombatantId, "the row drawn open is the row opened");
    const pair = screen.pairCombatantId === null ? null : presentPairLevel(
        statistics,
        roster,
        screen.metric,
        opened.combatantId,
        screen.pairCombatantId,
    );
    const partLevel = screen.openPart === null
        ? null
        : presentPartLevel(statistics, roster, screen.metric, opened.combatantId, screen.openPart);
    const unnamedCut = lookupUnnamedPairLevel(statistics, roster, screen, opened);
    return { opened, pair, part: partLevel, unnamed: null, unnamedCut };
}

/**
 * The end the opened figure left out, where that row opens: the reading composes the level only
 * behind a row that says it opens, so a mark left over from another screen draws nothing.
 */
function lookupUnnamedPairLevel(
    statistics: FightStatistics,
    roster: CombatantRoster,
    screen: Readonly<RankingRungs>,
    drill: OpenedLevelContent,
): UnnamedCutLevelContent | null {
    assert(screen.openedCombatantId === drill.combatantId, "the rung is under the row drawn open");
    if (screen.openUnnamedEnd === null) return null;
    const unnamed = drill.byOtherEnd.halfNamed;
    if (unnamed === null) return null;
    if (!unnamed.doesOpenPair) return null;
    const unnamedPair = presentUnnamedPairLevel(
        statistics,
        roster,
        screen.metric,
        drill.combatantId,
    );
    if (unnamedPair === null) return null;
    return getEndForPinned(unnamedPair.case) === screen.openUnnamedEnd ? unnamedPair : null;
}

function lookupUnnamedLevel(
    statistics: FightStatistics,
    view: Readonly<FightView>,
    screen: Readonly<RankingRungs>,
): UnnamedLevelContent | null {
    if (screen.openUnnamedEnd === null) return null;
    const pinnedCase = lookupPinnedCase(screen.metric, screen.openUnnamedEnd);
    if (pinnedCase === null) return null;
    const { roster, readerSide } = view;
    return presentUnnamedLevel(statistics, roster, pinnedCase, screen.side, readerSide);
}

function lookupUnnamedCutLevel(
    statistics: FightStatistics,
    view: Readonly<FightView>,
    screen: Readonly<RankingRungs>,
): UnnamedCutLevelContent | null {
    if (screen.openUnnamedEnd === null) return null;
    const pinnedCase = lookupPinnedCase(screen.metric, screen.openUnnamedEnd);
    if (pinnedCase === null) return null;
    const halfNamedOpened = lookupUnnamedCutPress(screen);
    if (halfNamedOpened === null) return null;
    const { roster, readerSide } = view;
    return presentUnnamedCutLevel(
        statistics,
        roster,
        pinnedCase,
        screen.side,
        readerSide,
        halfNamedOpened,
    );
}

/** A person or a key, and never both: the way back closes the key first, so one of them is null. */
function lookupUnnamedCutPress(screen: Readonly<RankingRungs>): HalfNamedOpened | null {
    assert(screen.openUnnamedEnd !== null, "a pinned row's rung is asked of an open pinned row");
    assert(
        screen.openedCombatantId === null,
        "a person's row and a pinned row are never open at once",
    );
    if (screen.openPart !== null) {
        if (screen.openPart.kind !== OPENED_PART.element) return null;
        return { kind: HALF_NAMED_OPENED.element, element: screen.openPart.element };
    }
    if (screen.pairCombatantId === null) return null;
    return { kind: HALF_NAMED_OPENED.person, combatantId: screen.pairCombatantId };
}
