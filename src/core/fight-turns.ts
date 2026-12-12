/**
 * A fight turn by turn, as far as it has gone: who opened each turn and with what, what a lost one
 * was lost to, where each status stood on its bearer's own turns, and when each skill was waiting
 * on its cooldown. Walked once a reading, over the events of a replayed fight and a mark the replay
 * left after each payload (ADR 0058, ADR 0075).
 *
 * Every length here is counted on one combatant's own turns, never on the fight's: `CONTEXT.md`,
 * _Turn_. A cooldown is drawn only where it is known: from the game's own statement, or from the
 * published table where that states one value for every level.
 */

import { assert } from "@std/assert/assert";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import { BATTLE_EVENT, type BattleEvent } from "./battle-event.ts";
import { HASTE_BIT_NAME } from "./carried-figure.ts";
import { STATUS_BITS_MAXIMUM } from "./carried-status.ts";
import { COMBATANTS_MAXIMUM } from "./combatant-roster.ts";
import type { FightView, StatedCooldown } from "./fight-session.ts";
import { type FightStatistics, tallyBlowFigures } from "./fight-statistics.ts";
import { lookupBlockingKey, LOST_CAUSE, type LostCause, PROC_END } from "./protocol-key.ts";
import { addEventTurns, lookupTurnOpener, NO_TURN_STANDING } from "./turn-clock.ts";

/** What opened a turn: a skill, a blow, a step, or nothing, where the turn was lost. */
export const TURN_KIND = { skill: "skill", blow: "blow", step: "step", lost: "lost" } as const;
export type TurnKind = VocabularyWord<typeof TURN_KIND>;

/** Where a status stood in one of its bearer's turns. */
export const STATUS_MARK = { stood: "stood", shifted: "shifted", absent: "absent" } as const;
export type StatusMark = VocabularyWord<typeof STATUS_MARK>;

/** What a skill was doing over a run of its user's own turns. */
export const COOLDOWN_PART = {
    ready: "ready",
    used: "used",
    early: "early",
    waiting: "waiting",
} as const;
export type CooldownPart = VocabularyWord<typeof COOLDOWN_PART>;

/** Where a skill's cooldown came from, where it came from anywhere. */
export const COOLDOWN_SOURCE = { table: "table", game: "game" } as const;
export type CooldownSource = VocabularyWord<typeof COOLDOWN_SOURCE>;

/** What a replay left after one payload: how far the events ran, the clock, and the masks. */
export interface PayloadMark {
    eventsEnd: number;
    turnsByCombatantId: ReadonlyMap<number, number>;
    statusBitsByCombatantId: ReadonlyMap<number, readonly number[]>;
    statedCooldowns: readonly StatedCooldown[];
}

export interface FightTurn {
    combatantId: number;
    /** The combatant's own count, from one: their first turn is 1. */
    ownTurn: number;
    kind: TurnKind;
    skillName: string | null;
    skillId: number | null;
    targetId: number | null;
    /** What their blows dealt in this turn, the way the figures count damage dealt. */
    damageDealt: number;
    payloadIndex: number;
    /** The event that opened the turn, as its place among the fight's events. */
    eventIndex: number;
    /**
     * The turn's first event: its opener, or what its taker met ahead of it (`docs/reading-a-turn.md`,
     * _What comes ahead of an opener_). The turn runs from here to the next turn's.
     */
    eventsStart: number;
    /** Why a turn lost was lost, and `null` on a turn taken. */
    lostTo: LostTurnCause | null;
}

/**
 * What a turn lost was lost to, by ADR 0069: the one key standing on its loser, with whoever gave
 * it; else the stun the sentence states, given by nobody known; else nothing.
 */
export interface LostTurnCause {
    cause: LostCause | null;
    giverId: number | null;
    /** The turn the key was given in, where it was given inside one. */
    givenTurnIndex: number | null;
    stunReductionPercent: number | null;
}

/** A health percent read during a turn, kept only where it moved. */
export interface HealthReading {
    turnIndex: number;
    combatantId: number;
    healthPercent: number;
}

/** A run of one combatant's own turns, both ends counted. */
export interface OwnTurnSpan {
    fromOwnTurn: number;
    toOwnTurn: number;
}

export interface SkillUses {
    combatantId: number;
    skillName: string;
    skillId: number | null;
    ownTurns: readonly number[];
    turnIndexes: readonly number[];
}

export interface StatusLane {
    combatantId: number;
    bit: number;
    /** One a turn of the bearer's own, from their first. */
    marks: readonly StatusMark[];
    /** Absent between two stretches of standing, where the bearer's side wanted it standing. */
    gaps: readonly OwnTurnSpan[];
}

export interface CooldownStretch extends OwnTurnSpan {
    part: CooldownPart;
}

export interface CooldownLane {
    combatantId: number;
    skillName: string;
    skillId: number | null;
    /** The table's one value, or null where it states none or one per level that differ. */
    cooldownTurns: number | null;
    /** True where the table states a cooldown that depends on the level nobody stated. */
    isLevelDependent: boolean;
    source: CooldownSource | null;
    stretches: readonly CooldownStretch[];
    /** What the game stated of it, each on the user's own turn count it was stated at. */
    statements: readonly CooldownStatement[];
    statementsRead: number;
    /** Of those, the ones the table's reading agrees with. */
    statementsAgreeing: number;
}

export interface CooldownStatement {
    ownTurn: number;
    turnsLeft: number;
}

export interface FightTurns {
    turns: readonly FightTurn[];
    healthReadings: readonly HealthReading[];
    deathTurnIndexByCombatantId: ReadonlyMap<number, number>;
    skillUses: readonly SkillUses[];
    statusLanes: readonly StatusLane[];
    cooldownLanes: readonly CooldownLane[];
}

/** Turns a key has yet to cost its loser, from one giver, last given at one event. */
interface TurnBlock {
    readonly cause: LostCause;
    readonly giverId: number | null;
    readonly turnsLeft: number;
    readonly eventIndex: number;
}

export interface FightTurnTables {
    cooldownsBySkillId: ReadonlyMap<number, readonly number[]>;
    /** The client's name of each status, at the position that is its bit in the mask. */
    statusNames: readonly string[];
}

/** Past the 53 skills the published table stated a cooldown for on 2026-12-08. */
export const SKILLS_COOLING_MAXIMUM = 128;
/** Past the 16 turns the longest cooldown in that table runs. */
export const COOLDOWN_TURNS_MAXIMUM = 64;
/** The marks a replay leaves, one a payload; the replay is bounded by the calls a capture keeps. */
export const PAYLOAD_MARKS_MAXIMUM = 2000;
/** What the game states of one combatant's skills in one payload: 3 at most in `captures/`, 2026-12-08. */
export const STATED_COOLDOWNS_MAXIMUM = 64;
/** A percent read twice a blow at most: the striker's and the target's. */
const READINGS_PER_EVENT_MAXIMUM = 2;
const LOST_CAUSES = Object.values(LOST_CAUSE);
/** One block a cause and a giver, the giver being anybody or nobody named. */
const BLOCKS_STANDING_MAXIMUM = LOST_CAUSES.length * (COMBATANTS_MAXIMUM + 1);

/** What one payload leaves behind for the walk: read off the view the payload was committed into. */
export function composePayloadMark(
    view: Readonly<FightView>,
    statedCooldowns: readonly StatedCooldown[],
): PayloadMark {
    assert(statedCooldowns.length <= STATED_COOLDOWNS_MAXIMUM, "a payload states a bounded set");
    const statusBitsByCombatantId = new Map<number, number[]>();
    for (const carried of view.carriedStatuses) {
        const bits = statusBitsByCombatantId.get(carried.combatantId) ?? [];
        bits.push(carried.bit);
        statusBitsByCombatantId.set(carried.combatantId, bits);
    }
    assert(statusBitsByCombatantId.size <= COMBATANTS_MAXIMUM, "one carrier a combatant");
    return {
        eventsEnd: view.events.length,
        turnsByCombatantId: view.turnsByCombatantId,
        statusBitsByCombatantId,
        statedCooldowns,
    };
}

/** The table as the frozen reading states it, one list of values per skill. */
export function indexCooldownsBySkillId(
    skills: readonly { readonly id: number; readonly cooldowns: readonly number[] }[],
): ReadonlyMap<number, readonly number[]> {
    assert(skills.length <= SKILLS_COOLING_MAXIMUM, "the table stays inside what is read");
    const cooldownsBySkillId = new Map<number, readonly number[]>();
    for (const skill of skills) {
        assert(skill.cooldowns.length > 0, "a skill named here states a cooldown");
        for (const turns of skill.cooldowns) {
            assert(Number.isSafeInteger(turns), "a cooldown is a whole count of turns");
            assert(turns >= 0, "and never below none");
            assert(turns <= COOLDOWN_TURNS_MAXIMUM, "and inside what the add-on reads");
        }
        cooldownsBySkillId.set(skill.id, skill.cooldowns);
    }
    assert(cooldownsBySkillId.size === skills.length, "each skill is named once");
    return cooldownsBySkillId;
}

/** The fight so far, turn by turn, off its events and the marks its replay left. */
export function replayFightTurns(
    view: FightView,
    marks: readonly PayloadMark[],
    tables: FightTurnTables,
): FightTurns {
    assert(marks.length <= PAYLOAD_MARKS_MAXIMUM, "one mark a payload, inside the calls kept");
    assert(marks.length <= view.payloadsApplied, "a mark is left by a payload the view applied");
    const walked = replayTurnList(view.events, marks);
    const skillUses = indexSkillUses(walked.turns);
    const statusLanes = replayStatusLanes(view, marks, tables.statusNames);
    const cooldownLanes = composeCooldownLanes(
        skillUses,
        marks,
        view.turnsByCombatantId,
        tables.cooldownsBySkillId,
    );
    return { ...walked, skillUses, statusLanes, cooldownLanes };
}

/** The turns, the health percents that moved and the turn each combatant fell in. */
function replayTurnList(
    events: readonly BattleEvent[],
    marks: readonly PayloadMark[],
): Pick<FightTurns, "turns" | "healthReadings" | "deathTurnIndexByCombatantId"> {
    const turns: FightTurn[] = [];
    const healthReadings: HealthReading[] = [];
    const healthPercentByCombatantId = new Map<number, number>();
    const deathTurnIndexByCombatantId = new Map<number, number>();
    const turnsByCombatantId = new Map<number, number>();
    const blocksByLoserId = new Map<number, readonly TurnBlock[]>();
    let turnStanding = NO_TURN_STANDING;
    let payloadIndex = 0;
    for (const [eventIndex, event] of events.entries()) {
        // Which payload brought the event: the first whose events run past it.
        for (let look = payloadIndex; look < marks.length; look += 1) {
            const mark = marks[look];
            if (mark === undefined) break;
            if (eventIndex < mark.eventsEnd) break;
            payloadIndex = look + 1;
        }
        const openerId = lookupTurnOpener(event, turnStanding);
        turnStanding = addEventTurns(turnsByCombatantId, event, turnStanding);
        const turnTakerId = event.kind === BATTLE_EVENT.turnLost ? event.combatantId : openerId;
        if (turnTakerId !== null) {
            const eventsStart = calculateTurnEventsStart(
                events,
                eventIndex,
                turnTakerId,
                turns.at(-1)?.eventIndex ?? -1,
            );
            const blocks = blocksByLoserId.get(turnTakerId) ?? [];
            const lostTo = event.kind === BATTLE_EVENT.turnLost
                ? decodeLostTurnCause(blocks, event.stunReductionPercent, turns)
                : null;
            turns.push(
                createFightTurn(event, turnTakerId, turnsByCombatantId, payloadIndex, {
                    eventIndex,
                    eventsStart,
                    lostTo,
                }),
            );
            // A turn lost spends the block standing first, and a turn taken ends them all, ahead of
            // the blows it strikes: a glare it strikes into stands for the turn after. ⚠️ A block a
            // lead-in gave ahead of the opener ends too, and that turn is said unknown; over
            // `captures/` on 2026-12-11 three blows stand in a lead-in, and none blocks.
            if (event.kind === BATTLE_EVENT.turnLost) {
                blocksByLoserId.set(
                    turnTakerId,
                    blocks
                        .map((block, index) =>
                            index === 0 ? { ...block, turnsLeft: block.turnsLeft - 1 } : block
                        )
                        .filter((block) => block.turnsLeft > 0),
                );
            } else blocksByLoserId.delete(turnTakerId);
        }
        // What the blow costs a turn to come, one block a cause and a giver.
        if (event.kind === BATTLE_EVENT.attack) {
            for (const key of event.procs) {
                const blocking = lookupBlockingKey(key);
                if (blocking === null) continue;
                const isActorLoser = blocking.end === PROC_END.actor;
                const loserId = isActorLoser ? event.actorId : event.targetId;
                const giverId = isActorLoser ? event.targetId : event.actorId;
                if (loserId === null) continue;
                const standing = blocksByLoserId.get(loserId) ?? [];
                const same = standing.find((block) =>
                    block.cause === blocking.cause && block.giverId === giverId
                );
                const given = {
                    cause: blocking.cause,
                    giverId,
                    turnsLeft: blocking.turnsCost + (same?.turnsLeft ?? 0),
                    eventIndex,
                };
                const kept = same === undefined
                    ? [...standing, given]
                    : standing.map((block) => block === same ? given : block);
                assert(kept.length <= BLOCKS_STANDING_MAXIMUM, "one block a cause and a giver");
                blocksByLoserId.set(loserId, kept);
            }
        }
    }
    // What each event did in the turn it stands in, and the percents it read.
    let turnIndex = -1;
    for (const [eventIndex, event] of events.entries()) {
        for (; turnIndex + 1 < turns.length; turnIndex += 1) {
            const following = turns[turnIndex + 1];
            assert(following !== undefined, "an index below the length reads a turn");
            if (eventIndex < following.eventsStart) break;
        }
        const turn = turns[turnIndex];
        if (turn !== undefined) turn.damageDealt += calculateTurnDamage(event, turn);
        for (const [combatantId, healthPercent] of lookupHealthPercents(event)) {
            if (healthPercentByCombatantId.get(combatantId) === healthPercent) continue;
            healthPercentByCombatantId.set(combatantId, healthPercent);
            healthReadings.push({ turnIndex, combatantId, healthPercent });
            if (healthPercent !== 0) continue;
            if (deathTurnIndexByCombatantId.has(combatantId)) continue;
            deathTurnIndexByCombatantId.set(combatantId, Math.max(0, turnIndex));
        }
    }
    assert(turns.length <= events.length, "an event opens one turn at most");
    assert(
        healthReadings.length <= events.length * READINGS_PER_EVENT_MAXIMUM,
        "a reading is kept only off an event",
    );
    return { turns, healthReadings, deathTurnIndexByCombatantId };
}

/**
 * Where a turn starts: its opener, stepped back over what its taker met ahead of it, and never past
 * the turn before.
 */
function calculateTurnEventsStart(
    events: readonly BattleEvent[],
    openerIndex: number,
    takerId: number,
    previousOpenerIndex: number,
): number {
    assert(previousOpenerIndex < openerIndex, "turns open in the events' order");
    const opener = events[openerIndex];
    assert(opener !== undefined, "a turn opens on an event of the fight");
    let eventsStart = openerIndex;
    for (; eventsStart - 1 > previousOpenerIndex; eventsStart -= 1) {
        const ahead = events[eventsStart - 1];
        assert(ahead !== undefined, "an index above the turn before reads an event");
        if (!isTurnLeadIn(ahead, opener, takerId)) break;
    }
    assert(eventsStart <= openerIndex, "a turn starts at its opener or ahead of it");
    assert(eventsStart > previousOpenerIndex, "and after the turn before opened");
    return eventsStart;
}

/**
 * True where an event ahead of an opener is its taker's: what the opener's skill announced in its
 * own message, which the decoder stands ahead of the skill, or a change of the taker's health that
 * no skill announced, which the game sends before their move.
 */
function isTurnLeadIn(event: BattleEvent, opener: BattleEvent, takerId: number): boolean {
    const announced = "announced" in event ? event.announced : null;
    if (announced === null) {
        if (event.kind !== BATTLE_EVENT.healthChange) return false;
        return event.combatantId === takerId;
    }
    if (opener.kind !== BATTLE_EVENT.skillUsed) return false;
    if (announced.actorId !== takerId) return false;
    return announced.skillName === opener.skillName;
}

/**
 * Why a turn was lost: the one block standing on its loser names the cause and the giver; failing
 * that, the stun reduction the sentence closes on names a stun; failing that, nothing is known.
 */
function decodeLostTurnCause(
    blocks: readonly TurnBlock[],
    stunReductionPercent: number | null,
    turns: readonly FightTurn[],
): LostTurnCause {
    assert(blocks.length <= BLOCKS_STANDING_MAXIMUM, "one block a cause and a giver");
    const block = blocks.length === 1 ? blocks[0] : undefined;
    if (block !== undefined) {
        let givenTurnIndex: number | null = null;
        for (let turnIndex = turns.length - 1; turnIndex >= 0; turnIndex -= 1) {
            const turn = turns[turnIndex];
            assert(turn !== undefined, "an index below the length reads a turn");
            if (turn.eventsStart > block.eventIndex) continue;
            givenTurnIndex = turnIndex;
            break;
        }
        return { cause: block.cause, giverId: block.giverId, givenTurnIndex, stunReductionPercent };
    }
    if (stunReductionPercent !== null) {
        return {
            cause: LOST_CAUSE.stun,
            giverId: null,
            givenTurnIndex: null,
            stunReductionPercent,
        };
    }
    return { cause: null, giverId: null, givenTurnIndex: null, stunReductionPercent: null };
}

function createFightTurn(
    event: BattleEvent,
    combatantId: number,
    turnsByCombatantId: ReadonlyMap<number, number>,
    payloadIndex: number,
    span: Readonly<{ eventIndex: number; eventsStart: number; lostTo: LostTurnCause | null }>,
): FightTurn {
    const ownTurn = turnsByCombatantId.get(combatantId) ?? 0;
    assert(ownTurn > 0, "a turn opened is a turn counted on its taker's clock");
    assert(span.eventsStart <= span.eventIndex, "a turn starts no later than its opener");
    const turn: FightTurn = {
        combatantId,
        ownTurn,
        kind: TURN_KIND.blow,
        skillName: null,
        skillId: null,
        targetId: null,
        damageDealt: 0,
        payloadIndex,
        eventIndex: span.eventIndex,
        eventsStart: span.eventsStart,
        lostTo: span.lostTo,
    };
    if (event.kind === BATTLE_EVENT.turnLost) {
        assert(span.lostTo !== null, "a turn lost says what it was lost to");
    } else assert(span.lostTo === null, "and a turn taken says nothing of it");
    if (event.kind === BATTLE_EVENT.turnLost) turn.kind = TURN_KIND.lost;
    else if (event.kind === BATTLE_EVENT.skillUsed) {
        turn.kind = TURN_KIND.skill;
        turn.skillName = event.skillName;
        turn.skillId = event.skillId;
        turn.targetId = event.targetId;
    } else if (event.kind === BATTLE_EVENT.declaration) turn.kind = TURN_KIND.step;
    else if (event.kind === BATTLE_EVENT.attack) turn.targetId = event.targetId;
    else assert(false, "a turn is opened by a skill, a blow, a step or a turn lost");
    return turn;
}

/** The damage an event adds to the turn standing: only the turn taker's own. */
function calculateTurnDamage(event: BattleEvent, turn: Readonly<FightTurn>): number {
    if (event.kind === BATTLE_EVENT.attack) {
        if (event.actorId !== turn.combatantId) return 0;
        return tallyBlowFigures(event).amount;
    }
    if (event.kind === BATTLE_EVENT.damageToNamedCombatant) {
        if (event.actorId !== turn.combatantId) return 0;
        assert(event.damage.amount >= 0, "a blow deals no less than nothing");
        return event.damage.amount;
    }
    return 0;
}

/** The percents an event states, by whom they are of. */
function lookupHealthPercents(event: BattleEvent): [number, number][] {
    const stated: [number | null, number | null][] = [];
    if (event.kind === BATTLE_EVENT.attack) {
        stated.push([event.actorId, event.actorHealthPercent]);
        stated.push([event.targetId, event.targetHealthPercent]);
    } else if (event.kind === BATTLE_EVENT.skillUsed) {
        stated.push([event.actorId, event.actorHealthPercent]);
        stated.push([event.targetId, event.targetHealthPercent]);
    } else if (event.kind === BATTLE_EVENT.healthChange) {
        stated.push([event.combatantId, event.healthPercent]);
    } else if (event.kind === BATTLE_EVENT.healingToNamedCombatant) {
        stated.push([event.targetId, event.targetHealthPercent]);
    } else if (event.kind === BATTLE_EVENT.damageToNamedCombatant) {
        stated.push([event.targetId, event.targetHealthPercent]);
    } else assert(stated.length === 0, "an event of any other kind states no percent");
    const percents: [number, number][] = [];
    for (const [combatantId, healthPercent] of stated) {
        if (combatantId === null) continue;
        if (healthPercent === null) continue;
        percents.push([combatantId, healthPercent]);
    }
    assert(percents.length <= READINGS_PER_EVENT_MAXIMUM, "an event reads two percents at most");
    return percents;
}

/** Each combatant's uses of each skill, keyed by its name, as the figures key them. */
function indexSkillUses(turns: readonly FightTurn[]): SkillUses[] {
    const usesByKey = new Map<
        string,
        { uses: SkillUses; ownTurns: number[]; turnIndexes: number[] }
    >();
    for (const [turnIndex, turn] of turns.entries()) {
        if (turn.skillName === null) continue;
        const key = `${turn.combatantId}\u0000${turn.skillName}`;
        const known = usesByKey.get(key);
        const ownTurns = known?.ownTurns ?? [];
        const turnIndexes = known?.turnIndexes ?? [];
        ownTurns.push(turn.ownTurn);
        turnIndexes.push(turnIndex);
        if (known !== undefined) continue;
        const uses: SkillUses = {
            combatantId: turn.combatantId,
            skillName: turn.skillName,
            skillId: turn.skillId,
            ownTurns,
            turnIndexes,
        };
        usesByKey.set(key, { uses, ownTurns, turnIndexes });
    }
    assert(usesByKey.size <= turns.length, "a skill used is used in a turn");
    return [...usesByKey.values()].map((indexed) => indexed.uses);
}

/**
 * Each status on each bearer, on the bearer's own turns. A mask arrives once a payload, so a status
 * that came or went inside a payload holding several of the bearer's turns is `shifted` on the
 * turns before the last, where nothing says which of them it changed in.
 */
function replayStatusLanes(
    view: FightView,
    marks: readonly PayloadMark[],
    statusNames: readonly string[],
): StatusLane[] {
    const statusLanes: StatusLane[] = [];
    for (const [combatantId, turnsTaken] of view.turnsByCombatantId) {
        const marksByBit = new Map<number, StatusMark[]>();
        let turnsBefore = 0;
        let bitsBefore = new Set<number>();
        for (const mark of marks) {
            const turnsNow = mark.turnsByCombatantId.get(combatantId) ?? 0;
            const bitsNow = new Set(mark.statusBitsByCombatantId.get(combatantId) ?? []);
            for (let ownTurn = turnsBefore + 1; ownTurn <= turnsNow; ownTurn += 1) {
                for (const bit of new Set([...bitsNow, ...bitsBefore])) {
                    const laneMarks = marksByBit.get(bit) ??
                        new Array<StatusMark>(turnsTaken).fill(STATUS_MARK.absent);
                    marksByBit.set(bit, laneMarks);
                    laneMarks[ownTurn - 1] = lookupStatusMark(
                        bitsBefore.has(bit),
                        bitsNow.has(bit),
                        ownTurn === turnsNow,
                    );
                }
            }
            assert(turnsNow >= turnsBefore, "a clock never runs back");
            turnsBefore = turnsNow;
            bitsBefore = bitsNow;
        }
        assert(marksByBit.size <= STATUS_BITS_MAXIMUM, "a bearer holds no more bits than a mask");
        const side = view.roster.byId.get(combatantId)?.side ?? null;
        for (const [bit, laneMarks] of [...marksByBit].sort(([left], [right]) => left - right)) {
            assert(laneMarks.length === turnsTaken, "a lane is one mark a turn");
            const isWanted = statusNames[bit] === HASTE_BIT_NAME ||
                isOnOtherSide(side, view.readerSide);
            const gaps = isWanted ? lookupStatusGaps(laneMarks) : [];
            statusLanes.push({ combatantId, bit, marks: laneMarks, gaps });
        }
    }
    assert(
        statusLanes.length <= COMBATANTS_MAXIMUM * STATUS_BITS_MAXIMUM,
        "one lane a bit a bearer",
    );
    return statusLanes;
}

function lookupStatusMark(wasStanding: boolean, isStanding: boolean, isLast: boolean): StatusMark {
    if (isLast) return isStanding ? STATUS_MARK.stood : STATUS_MARK.absent;
    if (wasStanding === isStanding) return isStanding ? STATUS_MARK.stood : STATUS_MARK.absent;
    return STATUS_MARK.shifted;
}

/** True where the bearer is on the side the reader is not, which is where a hindrance is wanted. */
function isOnOtherSide(side: number | null, readerSide: number | null): boolean {
    if (side === null) return false;
    if (readerSide === null) return false;
    return side !== readerSide;
}

/** The runs of absence with a run of the status on each side of them. */
function lookupStatusGaps(marks: readonly StatusMark[]): OwnTurnSpan[] {
    const gaps: OwnTurnSpan[] = [];
    let hasStood = false;
    let absentFrom: number | null = null;
    for (const [index, mark] of marks.entries()) {
        const ownTurn = index + 1;
        if (mark === STATUS_MARK.absent) {
            if (absentFrom === null) absentFrom = ownTurn;
            continue;
        }
        if (absentFrom !== null) {
            if (hasStood) gaps.push({ fromOwnTurn: absentFrom, toOwnTurn: ownTurn - 1 });
            absentFrom = null;
        }
        hasStood = true;
    }
    assert(gaps.length <= marks.length, "a gap holds a turn at least");
    return gaps;
}

/**
 * Each skill used, on its user's own turns: a use, the turns it waited, and the turns it stood
 * ready and unused. A use comes `early` where it falls before the turn the cooldown read allows.
 */
function composeCooldownLanes(
    skillUses: readonly SkillUses[],
    marks: readonly PayloadMark[],
    turnsByCombatantId: ReadonlyMap<number, number>,
    cooldownsBySkillId: ReadonlyMap<number, readonly number[]>,
): CooldownLane[] {
    const cooldownLanes: CooldownLane[] = [];
    for (const uses of skillUses) {
        const turnsTaken = turnsByCombatantId.get(uses.combatantId) ?? 0;
        const tableCooldowns = uses.skillId === null
            ? []
            : cooldownsBySkillId.get(uses.skillId) ?? [];
        const cooldownTurns = new Set(tableCooldowns).size === 1 ? tableCooldowns[0] ?? null : null;
        const statements = lookupStatedCooldowns(marks, uses);
        const readyTurns: (number | null)[] = [];
        for (const [useIndex, usedTurn] of uses.ownTurns.entries()) {
            const nextUsedTurn = uses.ownTurns[useIndex + 1] ?? turnsTaken + 1;
            readyTurns.push(
                calculateReadyTurn(usedTurn, nextUsedTurn, cooldownTurns, statements),
            );
        }
        const isKnown = readyTurns.some((readyTurn) => readyTurn !== null);
        const agreeing = statements.filter((statement) =>
            cooldownTurns !== null &&
            calculateTurnsLeft(statement.ownTurn, uses.ownTurns, cooldownTurns) ===
                statement.turnsLeft
        ).length;
        cooldownLanes.push({
            combatantId: uses.combatantId,
            skillName: uses.skillName,
            skillId: uses.skillId,
            cooldownTurns,
            isLevelDependent: tableCooldowns.length > 0 ? cooldownTurns === null : false,
            source: lookupCooldownSource(statements.length, cooldownTurns),
            stretches: composeCooldownStretches(uses.ownTurns, readyTurns, turnsTaken, isKnown),
            statements,
            statementsRead: statements.length,
            statementsAgreeing: agreeing,
        });
    }
    assert(cooldownLanes.length === skillUses.length, "one lane a skill used");
    return cooldownLanes;
}

/** The game's statements of one skill of one combatant, each on the turn count it was made at. */
function lookupStatedCooldowns(
    marks: readonly PayloadMark[],
    uses: Readonly<SkillUses>,
): CooldownStatement[] {
    const statements: CooldownStatement[] = [];
    if (uses.skillId === null) return statements;
    for (const mark of marks) {
        assert(
            mark.statedCooldowns.length <= STATED_COOLDOWNS_MAXIMUM,
            "a payload states a bounded set",
        );
        for (const stated of mark.statedCooldowns) {
            if (stated.combatantId !== uses.combatantId) continue;
            if (stated.skillId !== uses.skillId) continue;
            const ownTurn = mark.turnsByCombatantId.get(uses.combatantId) ?? 0;
            statements.push({ ownTurn, turnsLeft: stated.turnsLeft });
        }
    }
    return statements;
}

/**
 * The own turn a use is ready again from: the game's latest statement between this use and the
 * next where it made one, the table's reading otherwise, and null where neither says.
 */
function calculateReadyTurn(
    usedTurn: number,
    nextUsedTurn: number,
    cooldownTurns: number | null,
    statements: readonly CooldownStatement[],
): number | null {
    assert(usedTurn < nextUsedTurn, "a skill is used once a turn at most");
    let readyTurn = cooldownTurns === null ? null : usedTurn + cooldownTurns + 1;
    for (const statement of statements) {
        if (statement.ownTurn < usedTurn) continue;
        if (statement.ownTurn >= nextUsedTurn) continue;
        readyTurn = statement.ownTurn + statement.turnsLeft + 1;
    }
    if (readyTurn !== null) assert(readyTurn > usedTurn, "a skill is ready again after its use");
    return readyTurn;
}

/** What the table's reading says is left after a number of the user's own turns. */
function calculateTurnsLeft(
    ownTurn: number,
    usedTurns: readonly number[],
    cooldownTurns: number,
): number {
    assert(ownTurn >= 0, "a statement is made on a count of turns from none");
    assert(cooldownTurns >= 0, "and read against a cooldown of none or more");
    const latestUsedTurn = usedTurns.filter((usedTurn) => usedTurn <= ownTurn).at(-1) ?? null;
    if (latestUsedTurn === null) return 0;
    return Math.max(0, cooldownTurns - (ownTurn - latestUsedTurn));
}

function lookupCooldownSource(
    statementsRead: number,
    cooldownTurns: number | null,
): CooldownSource | null {
    assert(statementsRead >= 0, "statements are counted from none");
    if (statementsRead > 0) return COOLDOWN_SOURCE.game;
    if (cooldownTurns !== null) return COOLDOWN_SOURCE.table;
    return null;
}

/** The lane's stretches in order, from the first own turn to the last. */
function composeCooldownStretches(
    usedTurns: readonly number[],
    readyTurns: readonly (number | null)[],
    turnsTaken: number,
    isKnown: boolean,
): CooldownStretch[] {
    assert(usedTurns.length === readyTurns.length, "a turn it is ready again, a use");
    assert(usedTurns.length <= turnsTaken, "used no more often than its user took turns");
    const stretches: CooldownStretch[] = [];
    const firstUsedTurn = usedTurns[0] ?? turnsTaken + 1;
    if (isKnown) addCooldownStretch(stretches, COOLDOWN_PART.ready, 1, firstUsedTurn - 1);
    let readySince: number | null = 1;
    for (const [useIndex, usedTurn] of usedTurns.entries()) {
        const isEarly = readySince === null ? false : usedTurn < readySince;
        const usePart = isEarly ? COOLDOWN_PART.early : COOLDOWN_PART.used;
        addCooldownStretch(stretches, usePart, usedTurn, usedTurn);
        const nextUsedTurn = usedTurns[useIndex + 1] ?? turnsTaken + 1;
        readySince = readyTurns[useIndex] ?? null;
        if (readySince === null) continue;
        const waitingTo = Math.min(readySince - 1, nextUsedTurn - 1);
        addCooldownStretch(stretches, COOLDOWN_PART.waiting, usedTurn + 1, waitingTo);
        addCooldownStretch(stretches, COOLDOWN_PART.ready, readySince, nextUsedTurn - 1);
    }
    assert(stretches.length <= usedTurns.length * 3 + 1, "a use opens three stretches at most");
    return stretches;
}

function addCooldownStretch(
    stretches: CooldownStretch[],
    stretchPart: CooldownPart,
    fromOwnTurn: number,
    toOwnTurn: number,
): void {
    assert(fromOwnTurn > 0, "a stretch starts on an own turn");
    if (toOwnTurn < fromOwnTurn) return;
    stretches.push({ part: stretchPart, fromOwnTurn, toOwnTurn });
}

/** The walk against the figures: the same turns on every clock, and the same uses of each skill. */
export function verifyFightTurns(
    fightTurns: FightTurns,
    view: FightView,
    statistics: FightStatistics,
): void {
    const turnsByCombatantId = new Map<number, number>();
    let previousOpenerIndex = -1;
    for (const [turnIndex, turn] of fightTurns.turns.entries()) {
        if (turn.kind === TURN_KIND.lost) assert(turn.lostTo !== null, "a turn lost says why");
        else assert(turn.lostTo === null, "a turn taken was lost to nothing");
        const givenTurnIndex = turn.lostTo?.givenTurnIndex ?? null;
        if (givenTurnIndex !== null) {
            assert(givenTurnIndex < turnIndex, "a key costs a turn after the one it came in");
            assert(turn.lostTo?.cause !== null, "and a key is a cause");
        }
        if (turn.lostTo?.cause === null) {
            assert(turn.lostTo.giverId === null, "nobody gave what is not known");
            assert(turn.lostTo.stunReductionPercent === null, "and the sentence named no stun");
        }
        assert(turn.eventsStart <= turn.eventIndex, "a turn starts no later than its opener");
        assert(turn.eventsStart > previousOpenerIndex, "turns never share an event");
        previousOpenerIndex = turn.eventIndex;
        const turnsTaken = (turnsByCombatantId.get(turn.combatantId) ?? 0) + 1;
        assert(turn.ownTurn === turnsTaken, "a combatant's turns are numbered in order");
        turnsByCombatantId.set(turn.combatantId, turnsTaken);
    }
    for (const [combatantId, turnsTaken] of view.turnsByCombatantId) {
        assert(
            turnsByCombatantId.get(combatantId) === turnsTaken,
            "the walk counts the turns the session's clock counts",
        );
    }
    for (const [combatantId, figures] of statistics.byCombatantId) {
        for (const [skillName, skill] of figures.skills) {
            const uses = fightTurns.skillUses.find((counted) =>
                counted.combatantId === combatantId && counted.skillName === skillName
            );
            assert(
                (uses?.ownTurns.length ?? 0) === skill.uses,
                "the walk counts the uses the figures count",
            );
        }
    }
}
