/**
 * The frame asked directly, for what the runtime cannot reach through a page: a ranking whose two
 * counts of one figure disagree. Core checks the figures before the panel sees them, so only a
 * `presentScreen` that broke could draw one, and the frame is handed such a reading here instead.
 */

import {
    assert,
    assertEquals,
    assertExists,
    assertInstanceOf,
    assertStrictEquals,
} from "@std/assert";
import * as errors from "#/libs/errors.ts";
import { parseInteger } from "#/libs/number-text.ts";
import type { StatedSkills } from "#/src/core/aura-standing.ts";
import { BATTLE_EVENT } from "#/src/core/battle-event.ts";
import { CHARGED_SKILL_STATE } from "#/src/core/charged-skill.ts";
import { createFightSession, SESSION_OPTIONS } from "#/src/core/fight-session.ts";
import {
    commitCapture,
    createFightCapture,
    type FightCapture,
    prepareCapture,
} from "#/src/ports/fight-capture.ts";
import { PayloadNotRecord, readPayloadEnvelope } from "#/src/ports/payload-envelope.ts";
import { type Defect, DEFECT_KIND, initDefectLedger } from "#/src/runtime/defect-ledger.ts";
import { type KeptFightState, replayKeptFight } from "#/src/runtime/fight-state.ts";
import {
    FIGURES_CUT,
    FiguresDisagreed,
    type FrameParts,
    renderFrame,
    replayDetailsWalk,
} from "#/src/runtime/panel-frame.ts";
import type { KeptFight } from "#/src/runtime/shelf.ts";
import { COURSE_FIGURE } from "#/src/core/fight-statistics.ts";
import {
    COURSE_SHAPE,
    DETAILS_TAB,
    type DetailsChoice,
    DRILL_NONE,
} from "#/src/ui/panel-details.ts";
import {
    DETAILS_TYPE_STEP_DEFAULT,
    NO_WINDOW_SIZES,
    STORAGE_CHOICE,
    TYPE_STEP_DEFAULT,
} from "#/src/ui/panel-choice.ts";
import type { ShownScreen, WaitingContent } from "#/src/ui/panel-element.ts";
import {
    createScreenState,
    OPENED_PART,
    PANEL_METRIC,
    type ScreenState,
    SIDE_CHOICE,
} from "#/src/ui/panel-screen.ts";
import { HELPER_ABSENCE, type HelperAbsence, type HelperContent } from "#/src/ui/panel-helper.ts";
import {
    DETAILS_NOTES,
    DETAILS_WORDS,
    EVERY_SLOT_PINNED_ANSWER,
    formatJoinedInProgressSuspicion,
    MOVE_REFUSED_ANSWER,
    PIN_REFUSED_ANSWER,
    STORE_REFUSED_ANSWER,
} from "#/src/ui/panel-words.ts";
import { composeFakeDocument } from "#/tests/fake-document.ts";
import {
    lookupRecordedFight,
    readRecordedFights,
    replayRecordedFight,
} from "#/tests/recorded-fights.ts";
import { RUNTIME_TABLES } from "#/tests/runtime-world.ts";

const HILDUR = "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json";
/** The moment the live fight a test opens the details of was given: no kept fight's. */
const LIVE_OPENED_AT = 2;
/** Enough of a recording for its fight to be under way and nowhere near its end. */
const CALLS_UNDER_WAY = 5;

Deno.test("a ranking whose two counts disagree is drawn, and said as the screen's", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const whole = composeFrameWorld(fight, replayed);
    renderFrame(whole.parts);
    assertStrictEquals(whole.shown.length, 1, "a fight whose counts agree is drawn");
    assertEquals(whole.readFiguresSaid(), [], "and says nothing of its figures");

    // The screen's own count taken to nothing, so the rows hold more than it: the one way a
    // drawn figure is wrong rather than short, which `presentScreen` owns.
    const { statistics } = replayed.figures;
    const broken = composeFrameWorld(fight, {
        ...replayed,
        figures: {
            ...replayed.figures,
            statistics: {
                ...statistics,
                totals: { ...statistics.totals, [PANEL_METRIC.damageDealt]: 0 },
                damageDealtByNobody: 0,
            },
        },
    });
    renderFrame(broken.parts);
    assertStrictEquals(
        broken.shown.length,
        1,
        "a fight whose counts disagree is drawn all the same",
    );
    assertEquals(
        broken.readFiguresSaid(),
        [FIGURES_CUT.screen],
        "and the disagreement is said, once, as the screen's",
    );
});

/** Every part of a frame over one kept fight standing, with a view that keeps what it is handed. */
function composeFrameWorld(fight: KeptFight, reading: KeptFightState | null) {
    const shown: ShownScreen[] = [];
    const waited: WaitingContent[] = [];
    const standings: (HelperContent | HelperAbsence)[] = [];
    const defects = initDefectLedger({ console: { writeBrandedLine: () => {} } });
    // The ledger keeps the first failure of a kind, so every one added is kept here as well.
    const added: Defect[] = [];
    const parts: FrameParts = {
        screen: createScreenState(
            false,
            false,
            TYPE_STEP_DEFAULT,
            DETAILS_TYPE_STEP_DEFAULT,
            NO_WINDOW_SIZES,
        ),
        keeper: {
            getFights: () => [fight],
            getChoice: () => STORAGE_CHOICE.local,
            getAnswers: () => ({
                isEverySlotPinned: false,
                hasStoreRefused: false,
                hasStoreMadeRoom: false,
                hasChoiceRefused: false,
                hasMoveRefused: false,
                hasPinRefused: false,
            }),
            getKeptFightStates: () => new Map([[fight.openedAt, reading]]),
            keep: () => {},
            pin: () => {},
            moveShelf: () => {},
        },
        live: {
            session: createFightSession(SESSION_OPTIONS),
            capture: createFightCapture(),
            snapshotBefore: null,
            place: null,
            readerId: null,
            openedAt: 0,
            openedAtRefusal: null,
            payloadRefusal: null,
            margonemEngineBattle: null,
        },
        defects: {
            add: (defect) => {
                added.push(defect);
                defects.add(defect);
            },
            getCounts: () => defects.getCounts(),
        },
        view: {
            element: composeFakeDocument().createElement("div"),
            render: (screen) => {
                shown.push(screen);
                return { undrawn: [] };
            },
            renderWaiting: (waiting) => {
                waited.push(waiting);
                return { undrawn: [] };
            },
            renderHelper: (standing) => {
                standings.push(standing);
                return { undrawn: [] };
            },
            renderDetails: () => ({ undrawn: [] }),
        },
        clock: {
            readNowMilliseconds: () => 1,
            readMoment: () => null,
            readTimestampText: () => "",
        },
        tooltip: { writeRows: () => ({ written: 0, refused: 0 }) },
        tables: RUNTIME_TABLES.tooltip,
        translate: () => null,
        world: null,
        detailsTables: RUNTIME_TABLES.details,
        detailsMemo: {
            choice: null,
            fightState: null,
            drawn: null,
            walk: null,
            tally: null,
            live: null,
        },
        decoderTables: RUNTIME_TABLES.decoder,
        sessionOptions: SESSION_OPTIONS,
    };
    /** The cut each disagreement was said as, or the class of anything else said under figures. */
    const readFiguresSaid = () =>
        defects.getCounts().filter((defectCount) => defectCount.kind === DEFECT_KIND.figures).map((
            defectCount,
        ) => defectCount.first instanceof FiguresDisagreed
            ? defectCount.first.cut
            : defectCount.first.name
        );
    /** The cut of every disagreement added, in the order the frame added them. */
    const readFiguresCutsAdded = () =>
        added.flatMap((defect) =>
            defect.failure instanceof FiguresDisagreed ? [defect.failure.cut] : []
        );
    return { parts, shown, waited, standings, defects, readFiguresSaid, readFiguresCutsAdded };
}

/** A broken invariant the reader's layer passes over is carried out, and the frame says it. */
Deno.test("a nameless charge and a part cut by no id are said as the helper's and the part's", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    const { statistics } = replayed.figures;
    const [combatantId, figures] =
        [...statistics.byCombatantId].find(([, held]) =>
            held.damageDealtWithoutSkillByOpponent.size > 0
        ) ?? [];
    assert(combatantId !== undefined, "somebody struck under no announcement");
    assert(figures !== undefined, "and is tallied");
    const world = composeFrameWorld(fight, {
        ...replayed,
        figures: {
            ...replayed.figures,
            statistics: {
                ...statistics,
                byCombatantId: new Map([...statistics.byCombatantId, [combatantId, {
                    ...figures,
                    damageDealtWithoutSkillByOpponent: new Map([
                        ...figures.damageDealtWithoutSkillByOpponent,
                        ["nobody", 1],
                    ]),
                }]]),
            },
        },
    });
    world.parts.screen.openedCombatantId = combatantId;
    world.parts.screen.openPart = { kind: OPENED_PART.plain };
    const live = replayRecordedFight(lookupRecordedFight(HILDUR));
    const state = live.state;
    assert(state !== null, "the live fight stands");
    live.state = {
        ...state,
        chargedSkills: [{
            combatantId,
            skillName: "",
            turnsElapsed: 0,
            turnsStated: 1,
            state: CHARGED_SKILL_STATE.charging,
            endedAtOrdinal: null,
        }],
    };
    world.parts.live.session = live;
    world.parts.screen.chosenFightOpenedAt = fight.openedAt;
    renderFrame(world.parts);
    // The ledger keeps one row a kind, so the two stand as its count and its first.
    const said = world.defects.getCounts().filter((row) => row.kind === DEFECT_KIND.figures);
    assertStrictEquals(said.length, 1, "one row for the figures");
    assertStrictEquals(said[0]?.count, 2, "holding both, the helper's and the part's");
    assertEquals(world.readFiguresSaid(), [FIGURES_CUT.helper], "the window's said first");
    assertEquals(
        world.readFiguresCutsAdded(),
        [FIGURES_CUT.helper, FIGURES_CUT.part],
        "and the part's after it, as the part's",
    );
    assertStrictEquals(
        world.shown[0]?.part?.hasFiguresDisagreed,
        true,
        "and the part carries its own",
    );
});

/**
 * Each level an opened row draws counts its figure twice, and a disagreement on one is said as that
 * level's: an opponent keyed by no id under the person, kinds under the pair that come to less than
 * its parts, and a part keyed by no id under a person's plain blows.
 */
Deno.test("a person, a pair and a part whose counts disagree are each said as their own", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const { statistics } = replayed.figures;
    const [combatantId, figures] =
        [...statistics.byCombatantId].find(([, held]) =>
            held.damageDealtWithoutSkillByOpponent.size > 0
        ) ?? [];
    assert(combatantId !== undefined, "somebody struck under no announcement");
    assert(figures !== undefined, "and is tallied");
    const [opponentKey] = [...figures.damageDealtByOpponentAndKind.keys()];
    assertExists(opponentKey, "and struck somebody");
    const opponentId = parseInteger(opponentKey);
    assert(opponentId !== null, "who is keyed by their id");
    const readCutsAdded = (
        brokenFigures: typeof figures,
        screen: Pick<ScreenState, "pairCombatantId" | "openPart">,
    ) => {
        const world = composeFrameWorld(fight, {
            ...replayed,
            figures: {
                ...replayed.figures,
                statistics: {
                    ...statistics,
                    byCombatantId: new Map([
                        ...statistics.byCombatantId,
                        [combatantId, brokenFigures],
                    ]),
                },
            },
        });
        world.parts.screen.openedCombatantId = combatantId;
        world.parts.screen.pairCombatantId = screen.pairCombatantId;
        world.parts.screen.openPart = screen.openPart;
        renderFrame(world.parts);
        assertStrictEquals(world.shown.length, 1, "the level is drawn all the same");
        return world.readFiguresCutsAdded();
    };
    assertEquals(
        readCutsAdded(figures, { pairCombatantId: opponentId, openPart: null }),
        [],
        "a person and a pair core tallied say nothing",
    );
    assertEquals(
        readCutsAdded({
            ...figures,
            damageDealtByOpponent: new Map([...figures.damageDealtByOpponent, ["nobody", 1]]),
        }, { pairCombatantId: null, openPart: null }),
        [FIGURES_CUT.drill],
        "an opponent keyed by no id is said as the person's",
    );
    assertEquals(
        readCutsAdded({
            ...figures,
            damageDealtByOpponentAndKind: new Map([
                ...figures.damageDealtByOpponentAndKind,
                [opponentKey, new Map([["dmg", 1]])],
            ]),
        }, { pairCombatantId: opponentId, openPart: null }),
        [FIGURES_CUT.pair],
        "parts coming to more than the pair's figure are said as the pair's",
    );
    assertEquals(
        readCutsAdded({
            ...figures,
            damageDealtWithoutSkillByOpponent: new Map([
                ...figures.damageDealtWithoutSkillByOpponent,
                ["nobody", 1],
            ]),
        }, { pairCombatantId: null, openPart: { kind: OPENED_PART.plain } }),
        [FIGURES_CUT.part],
        "a part keyed by no id is said as the part's",
    );
});

Deno.test("the window beside the panel says which reason leaves it nothing live to read", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const waiting = composeFrameWorld(fight, replayed);
    waiting.parts.keeper = { ...waiting.parts.keeper, getFights: () => [] };
    renderFrame(waiting.parts);
    assertEquals(
        waiting.standings,
        [HELPER_ABSENCE.noFightYet],
        "no payload over an empty shelf is no fight yet",
    );

    const between = composeFrameWorld(fight, replayed);
    renderFrame(between.parts);
    assertEquals(
        between.standings,
        [HELPER_ABSENCE.betweenFights],
        "and over a kept fight the panel draws, never no fight at all",
    );

    const broken = composeFrameWorld(fight, replayed);
    broken.parts.live.session = replayRecordedFight(lookupRecordedFight(HILDUR));
    broken.parts.tables = {
        ...RUNTIME_TABLES.tooltip,
        get statedSkills(): StatedSkills {
            throw new Error("a reading that will not compose");
        },
    };
    renderFrame(broken.parts);
    assertEquals(
        broken.standings,
        [HELPER_ABSENCE.fightUnread],
        "a fight that arrived and would not read is never said to be no fight",
    );
    const readings = broken.defects.getCounts().filter((defectCount) =>
        defectCount.kind === DEFECT_KIND.reading
    );
    assertStrictEquals(readings.length, 1, "and what would not compose is a defect");
});

Deno.test("a kept fight that reads has its save, and one that does not read has none", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const legible = composeFrameWorld(fight, replayed);
    renderFrame(legible.parts);
    assertStrictEquals(
        legible.shown[0]?.hasFightToSave,
        true,
        "a file is written from its reading",
    );

    const illegible = composeFrameWorld(fight, null);
    renderFrame(illegible.parts);
    assertStrictEquals(illegible.shown.length, 0, "a fight that does not read is not drawn");
    assertStrictEquals(illegible.waited[0]?.hasFightToSave, false, "and has no file to hand over");
});

Deno.test("a kept fight is walked once, and a turn pinned on it is only presented", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const world = composeFrameWorld(fight, replayed);
    const opened: DetailsChoice = {
        openedAt: fight.openedAt,
        tab: DETAILS_TAB.overview,
        side: SIDE_CHOICE.everyone,
        turnIndex: null,
        inspected: null,
        combatantId: null,
        skillName: null,
        figure: COURSE_FIGURE.damageDealt,
        courseShape: COURSE_SHAPE.turns,
        isSplit: false,
        giverScope: SIDE_CHOICE.everyone,
        receiverScope: SIDE_CHOICE.everyone,
        isOnOptions: false,
        drill: DRILL_NONE,
    };
    world.parts.screen.details = opened;
    renderFrame(world.parts);
    const walk = world.parts.detailsMemo.walk;
    assertExists(walk, "a fight that is over is walked when its window opens");
    const drawn = world.parts.detailsMemo.drawn;
    world.parts.screen.details = { ...opened, turnIndex: 5 };
    renderFrame(world.parts);
    assertStrictEquals(world.parts.detailsMemo.walk, walk, "a pin does not walk the fight again");
    assert(world.parts.detailsMemo.drawn !== drawn, "and the window is presented anew");

    const again = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(again instanceof Error), "the recording replays again");
    assert(again !== null, "into a fight of its own");
    world.parts.keeper.getKeptFightStates = () => new Map([[fight.openedAt, again]]);
    renderFrame(world.parts);
    assert(world.parts.detailsMemo.walk !== walk, "a fight read anew is walked anew");
    assertStrictEquals(world.parts.detailsMemo.walk?.fightState, again, "as itself");
});

/**
 * The live fight's details follow its capture (ADR 0075): over every recording, the window reads at
 * every call its capture keeps, each such call replays and walks the fight once, and a frame with
 * no call kept since reuses both. A frame a call adds turns to takes none back.
 */
Deno.test("every recorded fight is followed in its details call by call, as its capture grows", () => {
    const recordings = readRecordedFights();
    let followed = 0;
    for (const recorded of recordings) {
        const world = composeLiveDetailsWorld();
        const memo = world.parts.detailsMemo;
        let turnsBefore = 0;
        for (const [callIndex, payload] of recorded.updates.entries()) {
            const said = `${recorded.path}, call ${callIndex + 1}`;
            addCapturedCall(world.parts.live.capture, payload);
            const replayBefore = memo.live;
            renderFrame(world.parts);
            assertExists(memo.drawn, `${said}: the window is drawn`);
            assert(!("note" in memo.drawn), `${said}: and reads`);
            const walk = memo.walk;
            assertExists(walk, `${said}: over a walk`);
            assertStrictEquals(walk.fightState, memo.live?.fightState, `${said}: of the replay`);
            assert(walk.fightTurns.turns.length >= turnsBefore, `${said}: taking no turn back`);
            turnsBefore = walk.fightTurns.turns.length;
            if (memo.live?.callsCount === replayBefore?.callsCount) {
                assertStrictEquals(
                    memo.live,
                    replayBefore,
                    `${said}: a call thinned out replays nothing`,
                );
            }
        }
        const { live, walk } = memo;
        renderFrame(world.parts);
        assertStrictEquals(
            memo.live,
            live,
            `${recorded.path}: a frame with no call replays nothing`,
        );
        assertStrictEquals(memo.walk, walk, `${recorded.path}: and walks nothing`);
        assertEquals(world.defects.getCounts(), [], `${recorded.path}: nothing of ours failed`);
        assert(turnsBefore > 0, `${recorded.path}: over a fight that took turns`);
        followed += 1;
    }
    assertStrictEquals(followed, recordings.length, "every recording is followed to its last call");
});

/** A frame over no fight on the panel, the details window open on the live fight's moment. */
function composeLiveDetailsWorld() {
    const unread: KeptFight = {
        openedAt: 1,
        payloads: [{}],
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const world = composeFrameWorld(unread, null);
    assert(world.parts.live.openedAt !== unread.openedAt, "the live fight is not the kept one");
    world.parts.live.openedAt = LIVE_OPENED_AT;
    world.parts.screen.details = composeDetailsChoice(LIVE_OPENED_AT);
    return world;
}

/** One call into the live fight's capture, as the live fight takes it, snapshots aside. */
function addCapturedCall(capture: FightCapture, payload: unknown): void {
    const record = readPayloadEnvelope(payload);
    assert(!(record instanceof Error), "a recorded call is read by the envelope");
    const call = {
        payload,
        messages: record.messages,
        wasRefused: false,
        combatantsBefore: null,
        combatantsAfter: null,
    };
    commitCapture(capture, prepareCapture(capture, call, record.isInit));
}

function composeDetailsChoice(openedAt: number): DetailsChoice {
    return {
        openedAt,
        tab: DETAILS_TAB.ranking,
        side: SIDE_CHOICE.everyone,
        turnIndex: null,
        inspected: null,
        combatantId: null,
        skillName: null,
        figure: COURSE_FIGURE.damageDealt,
        courseShape: COURSE_SHAPE.turns,
        isSplit: false,
        giverScope: SIDE_CHOICE.everyone,
        receiverScope: SIDE_CHOICE.everyone,
        isOnOptions: false,
        drill: DRILL_NONE,
    };
}

/**
 * The fight closing is kept under the moment the window names, and from then on the window reads
 * the keeper's reading of it rather than replaying the capture the keeper was handed (ADR 0075).
 */
Deno.test("a live fight kept under the window's moment is read off the shelf from then on", () => {
    const updates = lookupRecordedFight(HILDUR).updates;
    const world = composeLiveDetailsWorld();
    for (const payload of updates) addCapturedCall(world.parts.live.capture, payload);
    renderFrame(world.parts);
    const memo = world.parts.detailsMemo;
    const replayed = memo.live?.fightState;
    assertExists(replayed, "the live fight is replayed off its capture");
    const keptFight: KeptFight = {
        openedAt: LIVE_OPENED_AT,
        payloads: world.parts.live.capture.calls.map((call) => call.payload),
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const kept = replayKeptFight(keptFight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(kept instanceof Error), "the capture kept replays");
    world.parts.keeper.getFights = () => [keptFight];
    world.parts.keeper.getKeptFightStates = () => new Map([[LIVE_OPENED_AT, kept]]);
    renderFrame(world.parts);
    assertStrictEquals(memo.fightState, kept, "the window reads the keeper's reading");
    assertStrictEquals(memo.walk?.fightState, kept, "and walks it");
    assertStrictEquals(
        memo.walk?.fightTurns.turns.length,
        replayFightTurnsCount(replayed),
        "to the turns the live replay walked",
    );
});

/** The turns a reading walks to, as the window's walk walks it. */
function replayFightTurnsCount(reading: KeptFightState): number {
    return replayDetailsWalk(reading, RUNTIME_TABLES.details).fightTurns.turns.length;
}

/**
 * A live fight read past a refused call, or past its capture's ceiling, is never replayed: its
 * window says the fight does not read, and the live reading has already marked why (ADR 0075).
 */
Deno.test("a live fight with a gap, or cut at its ceiling, says in its window that it does not read", () => {
    const updates = lookupRecordedFight(HILDUR).updates;
    const gapped = composeLiveDetailsWorld();
    const truncated = composeLiveDetailsWorld();
    for (const world of [gapped, truncated]) {
        for (const payload of updates) addCapturedCall(world.parts.live.capture, payload);
    }
    gapped.parts.live.payloadRefusal = new PayloadNotRecord();
    truncated.parts.live.capture.isTruncated = true;
    for (const [world, said] of [[gapped, "a gap"], [truncated, "a ceiling"]] as const) {
        renderFrame(world.parts);
        const memo = world.parts.detailsMemo;
        assertEquals(
            memo.drawn,
            { title: DETAILS_WORDS.title, note: DETAILS_NOTES.unread },
            `${said}: the window says the fight does not read`,
        );
        assertStrictEquals(memo.live?.fightState, null, `${said}: and nothing was replayed`);
        assertStrictEquals(memo.walk, null, `${said}: or walked`);
        assertEquals(world.defects.getCounts(), [], `${said}: and the frame marks nothing again`);
    }
    const whole = composeLiveDetailsWorld();
    for (const payload of updates) addCapturedCall(whole.parts.live.capture, payload);
    renderFrame(whole.parts);
    assert(whole.parts.detailsMemo.walk !== null, "the same fight read whole is walked");
});

/**
 * A kept fight the reader chose is drawn whatever the live fight does: the live one is tallied for
 * its shelf row alone, under a guard of its own, so one that breaks an invariant costs that row.
 */
Deno.test("a live fight that will not tally costs its row, and not the kept fight chosen", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const world = composeFrameWorld(fight, replayed);
    const live = replayRecordedFight(lookupRecordedFight(HILDUR));
    // Healing below nothing, which the figures assert never happens: the live fight alone broken.
    live.events.push({
        kind: BATTLE_EVENT.healingToNamedCombatant,
        targetName: "nobody",
        targetId: null,
        targetHealthPercent: null,
        amount: -1,
        source: "heal=-1",
    });
    world.parts.live.session = live;
    world.parts.live.openedAt = null;
    world.parts.screen.chosenFightOpenedAt = fight.openedAt;
    renderFrame(world.parts);
    assertStrictEquals(world.waited.length, 0, "the panel does not wait");
    const shown = world.shown[0];
    assertExists(shown, "it draws the kept fight chosen");
    assertEquals(
        shown.shelf.map((shelfRow) => [shelfRow.openedAt, shelfRow.isLive]),
        [[fight.openedAt, false]],
        "beside no row for the live fight that would not tally",
    );
    const reading = world.defects.getCounts().find((defectCount) =>
        defectCount.kind === DEFECT_KIND.reading
    );
    assertExists(reading, "and the live fight's failure is a reading defect");
    assertInstanceOf(reading.first, errors.Caught, "carrying what its tally threw");
});

/**
 * The live fight is a shelf row whether or not the clock gave it a moment. Given one that a kept
 * fight carries, the two are one row with a pin; given none, the live row states none and has
 * nothing to pin, and the kept fight stands beside it.
 */
Deno.test("the live row carries the moment it was given, and none where the clock gave none", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const readShelf = (openedAt: number | null) => {
        const world = composeFrameWorld(fight, replayed);
        world.parts.live.session = replayRecordedFight(lookupRecordedFight(HILDUR));
        world.parts.live.openedAt = openedAt;
        renderFrame(world.parts);
        return (world.shown[0]?.shelf ?? []).map((shelfRow) => ({
            openedAt: shelfRow.openedAt,
            isLive: shelfRow.isLive,
            isPinnable: shelfRow.isPinnable,
        }));
    };
    assertEquals(
        readShelf(fight.openedAt),
        [{ openedAt: fight.openedAt, isLive: true, isPinnable: true }],
        "the live fight a kept one shares a moment with is one row, pinned by that moment",
    );
    assertEquals(
        readShelf(null),
        [
            { openedAt: null, isLive: true, isPinnable: false },
            { openedAt: fight.openedAt, isLive: false, isPinnable: true },
        ],
        "and one with no moment states none, has nothing to pin, and stands beside the kept one",
    );
});

/**
 * The chart on the bar opens the live fight it draws while the fight goes on, by its moment, and
 * where the clock gave none it says it does not open rather than that it waits (ADR 0075). The
 * panel is told which fight the window stands open on, so the chart can say it closes it.
 */
Deno.test("the chart opens the live fight drawn, and never waits where the clock gave no moment", () => {
    const recorded = lookupRecordedFight(HILDUR);
    const readChart = (openedAt: number | null, isWindowOpen = false) => {
        const world = composeLiveDetailsWorld();
        if (!isWindowOpen) world.parts.screen.details = null;
        world.parts.live.session = replayRecordedFight({
            ...recorded,
            updates: recorded.updates.slice(0, CALLS_UNDER_WAY),
        });
        world.parts.live.openedAt = openedAt;
        renderFrame(world.parts);
        const shown = world.shown[0];
        assertExists(shown, "the live fight is drawn");
        assert(shown.turnHolderId !== null, "while it goes on");
        return {
            detailsOpenedAt: shown.detailsOpenedAt,
            areDetailsAhead: shown.areDetailsAhead,
            detailsShownAt: shown.detailsShownAt,
        };
    };
    assertEquals(
        readChart(LIVE_OPENED_AT),
        { detailsOpenedAt: LIVE_OPENED_AT, areDetailsAhead: false, detailsShownAt: null },
        "a live fight with a moment opens by it",
    );
    assertEquals(
        readChart(LIVE_OPENED_AT, true),
        { detailsOpenedAt: LIVE_OPENED_AT, areDetailsAhead: false, detailsShownAt: LIVE_OPENED_AT },
        "and the window standing open on it is named to the panel, whose chart closes it (ADR 0076)",
    );
    assertEquals(
        readChart(null),
        { detailsOpenedAt: null, areDetailsAhead: false, detailsShownAt: null },
        "and one with none opens nothing, and waits for nothing",
    );
});

/**
 * A kept fight its payloads no longer read is a row beside the live one rather than a gap in the
 * shelf (ADR 0046): when it was and its pin, and nothing a reading would have said.
 */
Deno.test("a kept fight that does not read stands on the shelf, saying only what was kept", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: true,
    };
    const world = composeFrameWorld(fight, null);
    world.parts.live.session = replayRecordedFight(lookupRecordedFight(HILDUR));
    world.parts.live.openedAt = null;
    renderFrame(world.parts);
    const shelf = world.shown[0]?.shelf ?? [];
    assertEquals(
        shelf.map((shelfRow) => [shelfRow.isLive, shelfRow.card.isUnread]),
        [[true, false], [false, true]],
        "the live fight, read, and the kept one beside it, unread",
    );
    const unread = shelf[1];
    assertExists(unread, "the kept fight is a row");
    assertEquals(
        {
            openedAt: unread.openedAt,
            sizes: unread.sizes,
            outcome: unread.outcome,
            isPinned: unread.isPinned,
            isPinnable: unread.isPinnable,
            suspicions: unread.card.suspicions,
            reader: unread.card.reader,
        },
        {
            openedAt: fight.openedAt,
            sizes: [],
            outcome: null,
            isPinned: true,
            isPinnable: true,
            suspicions: [],
            reader: null,
        },
        "its moment and its pin, and no headcount, ending, suspicion or character",
    );
});

/**
 * Each row's card says what is short about its own fight (ADR 0046): the mark on a kept row is
 * read off the kept reading, never off the fight the panel stands on.
 */
Deno.test("a kept row and the live one each say what is short about their own fight", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const joined = { ...replayed, view: { ...replayed.view, hasJoinedInProgress: true } };
    const world = composeFrameWorld(fight, joined);
    world.parts.live.session = replayRecordedFight(lookupRecordedFight(HILDUR));
    world.parts.live.openedAt = null;
    renderFrame(world.parts);
    assertEquals(
        (world.shown[0]?.shelf ?? []).map((
            shelfRow,
        ) => [shelfRow.isLive, shelfRow.card.suspicions]),
        [[true, []], [false, [formatJoinedInProgressSuspicion()]]],
        "the live fight read whole says nothing, and the kept one read from its middle says so",
    );
});

/** The bound on answers is the most that can stand together, and two answers to one move cannot. */
Deno.test("every shelf answer that can stand at once is drawn, and two answers to a move are not", () => {
    const fight: KeptFight = {
        openedAt: 1,
        payloads: lookupRecordedFight(HILDUR).updates,
        place: null,
        readerId: null,
        margonemClientBuild: null,
        isPinned: false,
    };
    const replayed = replayKeptFight(fight, RUNTIME_TABLES.decoder, SESSION_OPTIONS);
    assert(!(replayed instanceof Error), "the recording replays");
    assert(replayed !== null, "into a fight");
    const answered = {
        isEverySlotPinned: true,
        hasStoreRefused: true,
        hasStoreMadeRoom: false,
        hasChoiceRefused: false,
        hasMoveRefused: true,
        hasPinRefused: true,
    };
    const crowded = composeFrameWorld(fight, replayed);
    crowded.parts.keeper = { ...crowded.parts.keeper, getAnswers: () => answered };
    renderFrame(crowded.parts);
    assertEquals(
        crowded.shown[0]?.shelfAnswers,
        [EVERY_SLOT_PINNED_ANSWER, STORE_REFUSED_ANSWER, MOVE_REFUSED_ANSWER, PIN_REFUSED_ANSWER],
        "one of each kind, in the order the shelf says them",
    );
    const torn = composeFrameWorld(fight, replayed);
    const twice = { ...answered, isEverySlotPinned: false, hasChoiceRefused: true };
    assertStrictEquals(Object.values(twice).filter(Boolean).length, 4, "inside the bound");
    torn.parts.keeper = { ...torn.parts.keeper, getAnswers: () => twice };
    renderFrame(torn.parts);
    assertStrictEquals(torn.shown.length, 0, "a move refused and its choice refused is a bug");
});
