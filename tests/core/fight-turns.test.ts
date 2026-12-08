/**
 * A finished fight turn by turn, walked over three recordings through the chain a kept fight takes:
 * the turns the session counts, the statuses on each bearer's own turns, and each skill's cooldown
 * from the published table and from the game's own statements (ADR 0058). The figures were first
 * taken by the design round `design/szczegoly/measure.ts` on 2026-12-08, and agree with it.
 */

import { assert, assertEquals, assertStrictEquals, assertThrows } from "@std/assert";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { HASTE_BIT_NAME } from "#/src/core/carried-figure.ts";
import {
    COOLDOWN_PART,
    COOLDOWN_SOURCE,
    COOLDOWN_TURNS_MAXIMUM,
    type CooldownLane,
    type FightTurns,
    indexCooldownsBySkillId,
    replayFightTurns,
    STATUS_MARK,
    TURN_KIND,
    verifyFightTurns,
} from "#/src/core/fight-turns.ts";
import type { KeptFightState } from "#/src/runtime/fight-state.ts";
import { readRecordingFile, replayRecordedMaterial } from "#/tools/recorded-material.ts";

const HILDUR = "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json";
const AMAIMON = "captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json";
const DUEL = "captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json";
const TABLES = {
    cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
    statusNames: FROZEN_STATUS_BITS.bits,
};
/** Gracz 2 of the Hildur recording, whose one reuse comes before the table allows it. */
const HILDUR_EARLY_CASTER_ID = 441390;
const DOUBLE_BREATH = "Podwójny dech";

Deno.test("every turn the session counts is walked, in order, and the uses are the figures'", () => {
    for (
        const [path, turnsTaken, deaths] of [[HILDUR, 289, 1], [AMAIMON, 331, 3], [
            DUEL,
            43,
            1,
        ]] as const
    ) {
        const { reading, fightTurns } = replayRecordingTurns(path);
        assertStrictEquals(fightTurns.turns.length, turnsTaken, `${path}: every turn`);
        assertStrictEquals(fightTurns.deathTurnIndexByCombatantId.size, deaths, `${path}: falls`);
        verifyFightTurns(fightTurns, reading.view, reading.figures.statistics);
    }
});

function replayRecordingTurns(path: string): { reading: KeptFightState; fightTurns: FightTurns } {
    const [replayed] = replayRecordedMaterial({
        material: path,
        fights: [readRecordingFile(path)],
    });
    assert(replayed !== undefined, "the recording replays");
    const reading = replayed.reading;
    return { reading, fightTurns: replayFightTurns(reading.view, reading.payloadMarks, TABLES) };
}

Deno.test("a turn is opened by what opened it: a skill names itself, and a lost turn is lost", () => {
    const { fightTurns } = replayRecordingTurns(HILDUR);
    const kinds = new Map<string, number>();
    for (const turn of fightTurns.turns) kinds.set(turn.kind, (kinds.get(turn.kind) ?? 0) + 1);
    assertEquals(
        Object.fromEntries(kinds),
        {
            [TURN_KIND.skill]: 197,
            [TURN_KIND.blow]: 55,
            [TURN_KIND.step]: 26,
            [TURN_KIND.lost]: 11,
        },
        "as the design round counted them",
    );
    for (const turn of fightTurns.turns) {
        assertStrictEquals(
            turn.skillName !== null,
            turn.kind === TURN_KIND.skill,
            "a name a skill",
        );
    }
});

Deno.test("the walk refuses a fight that has not finished", () => {
    const { reading } = replayRecordingTurns(DUEL);
    const going = { ...reading.view, isOver: false };
    assertThrows(() => replayFightTurns(going, reading.payloadMarks, TABLES), Error, "finished");
});

Deno.test("a status is marked on each of its bearer's turns, and a gap only where it was wanted", () => {
    const { reading, fightTurns } = replayRecordingTurns(HILDUR);
    const gaps = fightTurns.statusLanes.reduce((count, lane) => count + lane.gaps.length, 0);
    // The round's own rule over its own reading of this recording, `design/szczegoly/measured.json`
    // (2026-12-08), counts 28: haste wanted on anyone, every other status only facing the reader.
    assertStrictEquals(gaps, 28, "the gaps the design round drew");
    for (const lane of fightTurns.statusLanes) {
        const turnsTaken = reading.view.turnsByCombatantId.get(lane.combatantId);
        assertStrictEquals(lane.marks.length, turnsTaken, "one mark a turn of the bearer's");
        const side = reading.view.roster.byId.get(lane.combatantId)?.side;
        const isHaste = TABLES.statusNames[lane.bit] === HASTE_BIT_NAME;
        if (!isHaste) {
            if (side === reading.view.readerSide) {
                assertEquals(lane.gaps, [], "a hindrance gone from the reader's side is no gap");
            }
        }
        for (const gap of lane.gaps) {
            assert(gap.fromOwnTurn > 1, "a gap has the status before it");
            assert(gap.toOwnTurn < lane.marks.length, "and after it");
            const inside = lane.marks.slice(gap.fromOwnTurn - 1, gap.toOwnTurn);
            assert(inside.every((mark) => mark === STATUS_MARK.absent), "and none inside it");
            assert(lane.marks[gap.fromOwnTurn - 2] !== STATUS_MARK.absent, "right before it");
            assert(lane.marks[gap.toOwnTurn] !== STATUS_MARK.absent, "and right after it");
        }
    }
});

Deno.test("a use before the table's cooldown allows it is drawn early, and the waiting goes on", () => {
    const lane = lookupCooldownLane(replayRecordingTurns(HILDUR).fightTurns, DOUBLE_BREATH);
    assertStrictEquals(lane.cooldownTurns, 6, "the table's one value");
    assertStrictEquals(lane.source, COOLDOWN_SOURCE.table, "nobody's statement but the table's");
    assertEquals(lane.stretches, [
        { part: COOLDOWN_PART.used, fromOwnTurn: 1, toOwnTurn: 1 },
        { part: COOLDOWN_PART.waiting, fromOwnTurn: 2, toOwnTurn: 7 },
        { part: COOLDOWN_PART.used, fromOwnTurn: 8, toOwnTurn: 8 },
        { part: COOLDOWN_PART.waiting, fromOwnTurn: 9, toOwnTurn: 14 },
        { part: COOLDOWN_PART.used, fromOwnTurn: 15, toOwnTurn: 15 },
        { part: COOLDOWN_PART.waiting, fromOwnTurn: 16, toOwnTurn: 20 },
        { part: COOLDOWN_PART.early, fromOwnTurn: 21, toOwnTurn: 21 },
        { part: COOLDOWN_PART.waiting, fromOwnTurn: 22, toOwnTurn: 22 },
    ], "ready again in u + N + 1, which turn 21 is not");
});

function lookupCooldownLane(fightTurns: FightTurns, skillName: string): CooldownLane {
    const lane = fightTurns.cooldownLanes.find((cooldownLane) =>
        cooldownLane.combatantId === HILDUR_EARLY_CASTER_ID &&
        cooldownLane.skillName === skillName
    );
    assert(lane !== undefined, "the caster used the skill");
    return lane;
}

Deno.test("the game's statements of the reader's cooldowns agree with the table, 85 of 85", () => {
    const { fightTurns } = replayRecordingTurns(AMAIMON);
    const stated = fightTurns.cooldownLanes.filter((lane) => lane.statementsRead > 0);
    assertEquals(
        stated.map((lane) => [lane.skillName, lane.statementsAgreeing, lane.statementsRead]),
        [["Podwójny dech", 43, 43], ["Podwójne trafienie", 42, 42]],
        "every statement where the table says the same",
    );
    for (const lane of stated) assertStrictEquals(lane.source, COOLDOWN_SOURCE.game, "the game's");
});

Deno.test("a cooldown that depends on a level nobody stated is drawn as nothing but its uses", () => {
    const { fightTurns } = replayRecordingTurns(AMAIMON);
    const dependent = fightTurns.cooldownLanes.filter((lane) => lane.isLevelDependent);
    assertStrictEquals(dependent.length, 2, "Ogłuszający cios and Kula ognia");
    for (const lane of dependent) {
        assertStrictEquals(lane.cooldownTurns, null, "no one value");
        assertStrictEquals(lane.source, null, "and no source to draw a wait from");
        assert(
            lane.stretches.every((stretch) => stretch.part === COOLDOWN_PART.used),
            "only the uses stand on its lane",
        );
    }
});

Deno.test("the table is held to the bounds the add-on asserts, from none to its maximum", () => {
    assertStrictEquals(indexCooldownsBySkillId([{ id: 1, cooldowns: [0] }]).get(1)?.[0], 0, "none");
    assertStrictEquals(indexCooldownsBySkillId([{ id: 1, cooldowns: [1] }]).get(1)?.[0], 1, "one");
    const longest = indexCooldownsBySkillId([{ id: 1, cooldowns: [COOLDOWN_TURNS_MAXIMUM] }]);
    assertStrictEquals(longest.get(1)?.[0], COOLDOWN_TURNS_MAXIMUM, "as long as it reads");
    assertThrows(
        () => indexCooldownsBySkillId([{ id: 1, cooldowns: [COOLDOWN_TURNS_MAXIMUM + 1] }]),
        Error,
        "inside what the add-on reads",
    );
    assertThrows(() => indexCooldownsBySkillId([{ id: 1, cooldowns: [-1] }]), Error, "below none");
    assertThrows(
        () => indexCooldownsBySkillId([{ id: 1, cooldowns: [1] }, { id: 1, cooldowns: [2] }]),
        Error,
        "named once",
    );
});
