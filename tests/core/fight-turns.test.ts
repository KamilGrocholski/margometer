/**
 * A finished fight turn by turn, walked over three recordings through the chain a kept fight takes:
 * the turns the session counts, the statuses on each bearer's own turns, and each skill's cooldown
 * from the published table and from the game's own statements (ADR 0058). The figures were first
 * taken by the design round `design/szczegoly/measure.ts` on 2026-12-08, and agree with it.
 */

import { assert, assertEquals, assertStrictEquals, assertThrows } from "@std/assert";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { BATTLE_EVENT, type BattleEvent } from "#/src/core/battle-event.ts";
import { SESSION_OPTIONS } from "#/src/core/fight-session.ts";
import { HASTE_BIT_NAME } from "#/src/core/carried-figure.ts";
import { LOST_CAUSE } from "#/src/core/protocol-key.ts";
import {
    COOLDOWN_PART,
    COOLDOWN_SOURCE,
    COOLDOWN_TURNS_MAXIMUM,
    type CooldownLane,
    type FightTurn,
    type FightTurns,
    indexCooldownsBySkillId,
    replayFightTurns,
    STATUS_MARK,
    TURN_KIND,
    verifyFightTurns,
} from "#/src/core/fight-turns.ts";
import { type KeptFightState, replayFightPayloads } from "#/src/runtime/fight-state.ts";
import {
    DECODER_TABLES,
    readRecordingFile,
    replayRecordedMaterial,
} from "#/tools/recorded-material.ts";
import { readRecordedFights } from "#/tests/recorded-fights.ts";

const HILDUR = "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json";
const AMAIMON = "captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json";
const DUEL = "captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json";
const AMAIMON_LANDING = "captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json";
const DRAUGR = "captures/2026-08-25-luvia-grupa-vs-draugr-none-none.json";
const CENTAUR = "captures/2026-08-24-tempest-tropiciel-vs-centaur-1786514810315-none.json";
const GLARED_DUET = "captures/2026-09-09-tempest-duet-vs-wojownik-ne0iTNdg-0.14.0.json";
/** What the published help says a stun's reduction does not shorten (article view,372, 2026-12-08). */
const UNREDUCED_CAUSES: readonly (string | null)[] = [LOST_CAUSE.curse, LOST_CAUSE.glare];
/** Gracz 9 of the landing fight, whose poison ticks between Gracz 1's cast and his own move. */
const LANDING_POISONED_ID = 53867;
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

Deno.test("a turn starts with what its taker met ahead of its opener, and nothing else", () => {
    const { reading, fightTurns } = replayRecordingTurns(AMAIMON_LANDING);
    const events = reading.view.events;
    const turns = fightTurns.turns;
    // Turn 190 is Gracz 1's cast; the heal it states of the side stands ahead of it.
    const cast = turns[189];
    assert(cast !== undefined, "the landing fight runs past turn 190");
    assertStrictEquals(cast.skillName, "Zdrowa atmosfera");
    assertEquals(
        events.slice(cast.eventsStart, cast.eventIndex).map((event) => event.kind),
        [BATTLE_EVENT.unaccountedHealth],
        "the share its own message states",
    );
    // Turn 191 is Gracz 9's, and the poison ticking on him before his move is its first event.
    const poisoned = turns[190];
    assert(poisoned !== undefined, "and past turn 191");
    assertStrictEquals(poisoned.combatantId, LANDING_POISONED_ID);
    const leadIn = events.slice(poisoned.eventsStart, poisoned.eventIndex);
    assertStrictEquals(leadIn.length, 1, "one tick ahead of his move");
    assert(leadIn[0]?.kind === BATTLE_EVENT.healthChange, "a change of health");
    assertStrictEquals(leadIn[0].combatantId, LANDING_POISONED_ID, "on him");
    assertStrictEquals(cast.eventIndex + 1, poisoned.eventsStart, "and none of the cast's");
    for (const path of [AMAIMON_LANDING, HILDUR, AMAIMON, DUEL, DRAUGR]) {
        const walked = replayRecordingTurns(path);
        for (const turn of walked.fightTurns.turns) {
            const ahead = walked.reading.view.events.slice(turn.eventsStart, turn.eventIndex);
            const opener = walked.reading.view.events[turn.eventIndex];
            assert(opener !== undefined, "a turn opens on an event");
            for (const event of ahead) {
                assert(
                    isTakersLeadIn(event, opener, turn),
                    `${path}: ${event.kind} is the taker's`,
                );
            }
        }
    }
});

/** The rule the walk keeps, spelled again here as the oracle it answers to. */
function isTakersLeadIn(event: BattleEvent, opener: BattleEvent, turn: FightTurn): boolean {
    if (!("announced" in event)) return false;
    if (event.announced === null) {
        if (event.kind !== BATTLE_EVENT.healthChange) return false;
        return event.combatantId === turn.combatantId;
    }
    if (opener.kind !== BATTLE_EVENT.skillUsed) return false;
    if (event.announced.actorId !== turn.combatantId) return false;
    return event.announced.skillName === opener.skillName;
}

Deno.test("damage a skill's own message deals by name is that skill's turn's, and counted in it", () => {
    const { reading, fightTurns } = replayRecordingTurns(HILDUR);
    let named = 0;
    for (const turn of fightTurns.turns) {
        const ahead = reading.view.events.slice(turn.eventsStart, turn.eventIndex);
        let dealt = 0;
        for (const event of ahead) {
            if (event.kind !== BATTLE_EVENT.damageToNamedCombatant) continue;
            assertStrictEquals(event.actorId, turn.combatantId, "dealt by the turn's taker");
            assertStrictEquals(turn.kind, TURN_KIND.skill, "in a turn a skill opened");
            dealt += event.damage.amount;
            named += 1;
        }
        assert(turn.damageDealt >= dealt, "and counted in what the turn dealt");
    }
    // Measured over this recording on 2026-12-11.
    assertStrictEquals(named, 24);
});

Deno.test("a change of somebody else's health ahead of an opener stays in the turn before", () => {
    // The one such change in `captures/` on 2026-12-11: a regeneration on a combatant who does
    // not move next. A heal another's skill stated is the skill's, and moves with it.
    const { reading, fightTurns } = replayRecordingTurns(DRAUGR);
    const events = reading.view.events;
    const kept = fightTurns.turns.filter((turn) => {
        const before = events[turn.eventsStart - 1];
        if (before?.kind !== BATTLE_EVENT.healthChange) return false;
        return before.combatantId !== turn.combatantId;
    });
    assertStrictEquals(kept.length, 1, "one turn has somebody else's change right before it");
    const [turn] = kept;
    assert(turn !== undefined, "and it is walked");
    assertStrictEquals(turn.eventsStart, turn.eventIndex, "which it never takes");
    const healed = fightTurns.turns.filter((walked) =>
        events.slice(walked.eventsStart, walked.eventIndex).some((event) =>
            event.kind === BATTLE_EVENT.healthChange &&
            event.combatantId !== walked.combatantId
        )
    );
    assertStrictEquals(healed.length, 7, "seven heals the opener's skill stated of another");
});

Deno.test("a combatant felled by a tick ahead of their move falls in their own turn", () => {
    const { reading } = replayRecordingTurns(AMAIMON_LANDING);
    const tickIndex = reading.view.events.findIndex((event, eventIndex) =>
        eventIndex > 400 &&
        event.kind === BATTLE_EVENT.healthChange &&
        event.combatantId === LANDING_POISONED_ID
    );
    const tick = reading.view.events[tickIndex];
    assert(tick?.kind === BATTLE_EVENT.healthChange, "Gracz 9 is poisoned late in the fight");
    const events = reading.view.events.with(tickIndex, { ...tick, healthPercent: 0 });
    const fightTurns = replayFightTurns(
        { ...reading.view, events },
        reading.payloadMarks,
        TABLES,
    );
    const fallen = fightTurns.deathTurnIndexByCombatantId.get(LANDING_POISONED_ID);
    assert(fallen !== undefined, "the tick fells him");
    const turn = fightTurns.turns[fallen];
    assertStrictEquals(turn?.combatantId, LANDING_POISONED_ID, "in his own turn");
    assert(turn.eventsStart <= tickIndex, "which the tick is part of");
    assert(tickIndex < turn.eventIndex, "ahead of his move");
});

/**
 * ADR 0069 over every recording: the one key standing names cause and giver, else the sentence's
 * stun reduction names a stun, else nothing is known — and the reduction never follows a curse or a
 * glare, which the published help says it does not shorten.
 */
Deno.test("a turn lost is charged to one key standing, to the game's stun, or to nothing", () => {
    const verdicts = { both: 0, cause: 0, neither: 0, bothReduced: 0, curseOrGlareReduced: 0 };
    for (const { path } of readRecordedFights()) {
        const { reading, fightTurns } = replayRecordingTurns(path);
        verifyFightTurns(fightTurns, reading.view, reading.figures.statistics);
        for (const turn of fightTurns.turns) {
            const lostTo = turn.lostTo;
            if (lostTo === null) continue;
            if (lostTo.givenTurnIndex !== null) verdicts.both += 1;
            else if (lostTo.cause !== null) verdicts.cause += 1;
            else verdicts.neither += 1;
            if (lostTo.stunReductionPercent === null) continue;
            if (lostTo.givenTurnIndex !== null) verdicts.bothReduced += 1;
            if (UNREDUCED_CAUSES.includes(lostTo.cause)) verdicts.curseOrGlareReduced += 1;
        }
    }
    assertEquals(
        verdicts,
        { both: 239, cause: 85, neither: 144, bothReduced: 201, curseOrGlareReduced: 0 },
        "the recordings, 2026-12-11",
    );
});

Deno.test("a stun of the kind costing two charges both turns to its giver", () => {
    const { fightTurns } = replayRecordingTurns(CENTAUR);
    const given = fightTurns.turns[12];
    assert(given !== undefined, "the centaur strikes in turn 13");
    for (const turnIndex of [13, 15]) {
        const lost = fightTurns.turns[turnIndex];
        assertStrictEquals(lost?.kind, TURN_KIND.lost, `turn ${turnIndex + 1} is lost`);
        assertEquals(
            lost.lostTo,
            {
                cause: LOST_CAUSE.stun,
                giverId: given.combatantId,
                givenTurnIndex: 12,
                stunReductionPercent: null,
            },
            `turn ${turnIndex + 1} to the stun turn 13 gave`,
        );
    }
});

/**
 * The glare blinds whoever struck its holder, inside the striker's own turn: a turn taken ends the
 * keys standing before its blows are read, so this one stands to cost the next.
 */
Deno.test("a glare struck into in the striker's own turn costs them their next", () => {
    const { fightTurns } = replayRecordingTurns(GLARED_DUET);
    for (const [lostIndex, givenIndex] of [[12, 10], [21, 19]] as const) {
        const lost = fightTurns.turns[lostIndex];
        const given = fightTurns.turns[givenIndex];
        assertStrictEquals(lost?.lostTo?.cause, LOST_CAUSE.glare, `turn ${lostIndex + 1}: a glare`);
        assertStrictEquals(given?.combatantId, lost.combatantId, "given in the striker's turn");
        assertStrictEquals(lost.lostTo.givenTurnIndex, givenIndex, "that turn");
        assert(lost.lostTo.giverId !== lost.combatantId, "by the one struck");
    }
});

/**
 * A fight cut off at any call is walked as far as it went (ADR 0075): its walk holds every check
 * the whole fight's does, and the turns it has opened are the whole fight's first ones.
 */
Deno.test("a fight cut off at any call is walked as far as it went, as the whole one begins", () => {
    const recorded = readRecordingFile(HILDUR);
    const { fightTurns: whole } = replayRecordingTurns(HILDUR);
    let turnsBefore = 0;
    for (let count = 1; count <= recorded.updates.length; count += 1) {
        const reading = replayFightPayloads(
            recorded.updates.slice(0, count),
            DECODER_TABLES,
            SESSION_OPTIONS,
        );
        assert(!(reading instanceof Error), `call ${count}: the recording's calls replay`);
        assert(reading !== null, `call ${count}: into a fight`);
        const fightTurns = replayFightTurns(reading.view, reading.payloadMarks, TABLES);
        verifyFightTurns(fightTurns, reading.view, reading.figures.statistics);
        assert(fightTurns.turns.length >= turnsBefore, `call ${count}: no turn taken back`);
        turnsBefore = fightTurns.turns.length;
        for (const [turnIndex, turn] of fightTurns.turns.entries()) {
            const wholeTurn = whole.turns[turnIndex];
            assertStrictEquals(turn.combatantId, wholeTurn?.combatantId, `call ${count}: who`);
            assertStrictEquals(turn.ownTurn, wholeTurn?.ownTurn, `call ${count}: their turn`);
            assertStrictEquals(turn.kind, wholeTurn?.kind, `call ${count}: and what opened it`);
        }
    }
    assertStrictEquals(turnsBefore, whole.turns.length, "the last call walks the whole fight");
    assert(whole.turns.length > 0, "which took turns");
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
