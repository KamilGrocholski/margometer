/**
 * The figures after every turn, walked once: each finished recording's course ends on its figures,
 * a turn's totals are what tallying the events up to its end gives, and the legendary bonuses the
 * turns showed add up to the fight's. The prefix tally is the design round `design/linia-tur/`'s
 * method, kept here as the oracle the one walk answers to.
 */

import { assert, assertEquals, assertStrictEquals, assertThrows } from "@std/assert";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import {
    COURSE_FIGURE,
    COURSE_FIGURES,
    type FigureCourse,
    replayFigureCourse,
    tallyFightStatistics,
    verifyFigureCourse,
} from "#/src/core/fight-statistics.ts";
import { countLegendaryBonuses } from "#/src/core/legendary-standing.ts";
import {
    type FightTurns,
    indexCooldownsBySkillId,
    replayFightTurns,
} from "#/src/core/fight-turns.ts";
import type { KeptFightState } from "#/src/runtime/fight-state.ts";
import { readRecordedFights } from "#/tests/recorded-fights.ts";
import { readRecordingFile, replayRecordedMaterial } from "#/tools/recorded-material.ts";

interface WalkedRecording {
    reading: KeptFightState;
    fightTurns: FightTurns;
    course: FigureCourse;
}

const HILDUR = "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json";
const DUEL = "captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json";
const TABLES = {
    cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
    statusNames: FROZEN_STATUS_BITS.bits,
};

Deno.test("every finished recording's course ends on the figures of its whole fight", () => {
    let walked = 0;
    for (const { path } of readRecordedFights()) {
        const recording = replayRecordingCourse(path);
        if (recording === null) continue;
        const { reading, fightTurns, course } = recording;
        verifyFigureCourse(course, reading.figures.statistics);
        for (const figure of COURSE_FIGURES) {
            for (const totals of course.totalsByFigure[figure].values()) {
                assertStrictEquals(totals.length, fightTurns.turns.length, `${path}: a turn each`);
            }
        }
        walked += 1;
    }
    assert(walked > 0, "the recordings hold a finished fight to walk");
});

function replayRecordingCourse(path: string): WalkedRecording | null {
    const [replayed] = replayRecordedMaterial({
        material: path,
        fights: [readRecordingFile(path)],
    });
    assert(replayed !== undefined, "the recording replays");
    const reading = replayed.reading;
    if (!reading.view.isOver) return null;
    const fightTurns = replayFightTurns(reading.view, reading.payloadMarks, TABLES);
    const course = replayFigureCourse(
        reading.view.events,
        reading.figures.sideHealByEvent,
        fightTurns.turns.map((turn) => turn.eventIndex),
        [...reading.view.roster.byId.keys()],
    );
    return { reading, fightTurns, course };
}

Deno.test("a turn's totals are what tallying the events up to its end gives", () => {
    for (const path of [HILDUR, DUEL]) {
        const recording = replayRecordingCourse(path);
        assert(recording !== null, `${path} is a finished fight`);
        const { reading, fightTurns, course } = recording;
        const events = reading.view.events;
        for (const [turnIndex] of fightTurns.turns.entries()) {
            const eventsEnd = fightTurns.turns[turnIndex + 1]?.eventIndex ?? events.length;
            const tallied = tallyFightStatistics(
                events.slice(0, eventsEnd),
                reading.figures.sideHealByEvent,
            );
            for (const figure of COURSE_FIGURES) {
                for (const [combatantId, totals] of course.totalsByFigure[figure]) {
                    assertStrictEquals(
                        totals[turnIndex],
                        tallied.byCombatantId.get(combatantId)?.[figure] ?? 0,
                        `${path}: ${figure} of ${combatantId} after turn ${turnIndex}`,
                    );
                }
            }
        }
    }
});

Deno.test("the legendary bonuses the turns showed add up to the fight's, holder by holder", () => {
    for (const path of [HILDUR, DUEL]) {
        const recording = replayRecordingCourse(path);
        assert(recording !== null, `${path} is a finished fight`);
        const { reading, course } = recording;
        const counted = new Map<string, number>();
        for (const firing of course.legendaryFirings) {
            const key = `${firing.holderId}:${firing.key}`;
            counted.set(key, (counted.get(key) ?? 0) + firing.count);
        }
        const whole = new Map<string, number>();
        for (
            const [holderId, countByKey] of countLegendaryBonuses(reading.view.events).byHolderId
        ) {
            for (const [key, count] of countByKey) whole.set(`${holderId}:${key}`, count);
        }
        assert(whole.size > 0, `${path} shows a legendary bonus`);
        assertEquals(counted, whole);
    }
});

Deno.test("no turn walks no event, and one turn holds every event before and after it", () => {
    const recording = replayRecordingCourse(DUEL);
    assert(recording !== null, "the duel is a finished fight");
    const { reading } = recording;
    const events = reading.view.events;
    const ids = [...reading.view.roster.byId.keys()];
    const none = replayFigureCourse(events, reading.figures.sideHealByEvent, [], ids);
    for (const figure of COURSE_FIGURES) {
        for (const totals of none.totalsByFigure[figure].values()) assertEquals(totals, []);
    }
    assertEquals(none.legendaryFirings, []);
    const single = replayFigureCourse(events, reading.figures.sideHealByEvent, [5], ids);
    verifyFigureCourse(single, reading.figures.statistics);
    for (const figure of COURSE_FIGURES) {
        for (const totals of single.totalsByFigure[figure].values()) {
            assertStrictEquals(totals.length, 1);
        }
    }
});

Deno.test("a course that is short, or leaves a figure out, is refused", () => {
    const recording = replayRecordingCourse(DUEL);
    assert(recording !== null, "the duel is a finished fight");
    const { reading, fightTurns } = recording;
    const shortened = replayFigureCourse(
        reading.view.events.slice(0, -40),
        reading.figures.sideHealByEvent,
        fightTurns.turns.map((turn) => turn.eventIndex).filter((index) =>
            index < reading.view.events.length - 40
        ),
        [...reading.view.roster.byId.keys()],
    );
    assertThrows(() => verifyFigureCourse(shortened, reading.figures.statistics));
    const course = replayFigureCourse(
        reading.view.events,
        reading.figures.sideHealByEvent,
        fightTurns.turns.map((turn) => turn.eventIndex),
        [...reading.view.roster.byId.keys()],
    );
    verifyFigureCourse(course, reading.figures.statistics);
    const missing = {
        ...course,
        totalsByFigure: { ...course.totalsByFigure, [COURSE_FIGURE.blowsCritical]: new Map() },
    };
    assertThrows(
        () => verifyFigureCourse(missing, reading.figures.statistics),
        "a figure the course left out is refused, though nothing it holds disagrees",
    );
});

Deno.test("what a turn adds to its taker's damage dealt is what the turn itself dealt", () => {
    // 285 of Hildur's 289 turns agree, measured by `design/linia-tur/measure.ts` on 2026-12-09. In
    // the other four, health lost inside the turn to a wound its taker laid is charged to them by
    // the figures, and a turn counts only its blows.
    const recording = replayRecordingCourse(HILDUR);
    assert(recording !== null, "Hildur's fight is finished");
    const { fightTurns, course } = recording;
    let agreeing = 0;
    for (const [turnIndex, turn] of fightTurns.turns.entries()) {
        const totals = course.totalsByFigure.damageDealt.get(turn.combatantId);
        assert(totals !== undefined, "a turn's taker has a course");
        const added = (totals[turnIndex] ?? 0) - (totals[turnIndex - 1] ?? 0);
        if (added === turn.damageDealt) agreeing += 1;
    }
    assertStrictEquals(agreeing, 285);
});
