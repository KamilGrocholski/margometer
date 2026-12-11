/**
 * What each turn of a finished fight did, item by item: every blow and what it was made of, every
 * heal with its key and its giver, every legendary bonus fired from whom to whom, and every status a
 * blow left, with both its ends. Read off each turn's own events, from its `eventsStart` to the
 * next turn's, through the core's own tallies, so the items add up to the figures (ADR 0070).
 */

import { assert } from "@std/assert/assert";
import { parseInteger } from "#/libs/number-text.ts";
import { BATTLE_EVENT, type BattleEvent, type DamageFigure } from "./battle-event.ts";
import type { SideHeal } from "./combatant-health.ts";
import { COMBATANTS_MAXIMUM } from "./combatant-roster.ts";
import { MESSAGE_PARTS_MAXIMUM } from "./fight-decoder.ts";
import { tallyBlowFigures, tallyFightStatistics } from "./fight-statistics.ts";
import type { FightTurn } from "./fight-turns.ts";
import { countLegendaryBonuses } from "./legendary-standing.ts";
import {
    CRITICAL_PROC_KEYS,
    type GivenStatus,
    LEGENDARY_BONUS_SHOWING,
    lookupGivenStatus,
    lookupLegendaryBonus,
    PROC_END,
} from "./protocol-key.ts";

export interface TurnDetail {
    blows: readonly TurnBlow[];
    heals: readonly TurnHeal[];
    bonuses: readonly BonusFiring[];
    statuses: readonly StatusGiven[];
}

export interface TurnBlow {
    actorId: number | null;
    targetId: number | null;
    /** What it spent on its target, applied and absorbed together, as the figures count it. */
    amount: number;
    /** The elements it landed in, after reduction. */
    elements: readonly DamageFigure[];
    /** `null` on damage stated by name beside a blow, which states its kind and amount alone. */
    raw: number | null;
    absorbed: number | null;
    prevented: number | null;
    isCritical: boolean;
}

export interface TurnHeal {
    receiverId: number;
    /** `null` where nothing names who gave it. */
    giverId: number | null;
    /** The key the health moved under. */
    source: string;
    amount: number;
}

/** A legendary bonus that fired: whose it is, and whom it reached where it acts on somebody else. */
export interface BonusFiring {
    key: string;
    holderId: number;
    reachedId: number | null;
}

export interface StatusGiven {
    status: GivenStatus;
    giverId: number | null;
    receiverId: number | null;
}

/** Every turn's items, one detail a turn, in the turns' order. */
export function replayTurnDetails(
    events: readonly BattleEvent[],
    sideHealByEvent: ReadonlyMap<BattleEvent, SideHeal>,
    turns: readonly FightTurn[],
): TurnDetail[] {
    assert(turns.length <= events.length, "an event opens one turn at most");
    const details: TurnDetail[] = [];
    for (const [turnIndex, turn] of turns.entries()) {
        const eventsEnd = turns[turnIndex + 1]?.eventsStart ?? events.length;
        assert(turn.eventsStart <= eventsEnd, "a turn runs forward to the next one's start");
        details.push(decodeTurnDetail(events.slice(turn.eventsStart, eventsEnd), sideHealByEvent));
    }
    assert(details.length === turns.length, "a detail a turn");
    return details;
}

/** One turn's events, item by item. */
function decodeTurnDetail(
    events: readonly BattleEvent[],
    sideHealByEvent: ReadonlyMap<BattleEvent, SideHeal>,
): TurnDetail {
    const blows: TurnBlow[] = [];
    const heals: TurnHeal[] = [];
    const bonuses: BonusFiring[] = [];
    const statuses: StatusGiven[] = [];
    for (const event of events) {
        if (event.kind === BATTLE_EVENT.attack) {
            const figures = tallyBlowFigures(event);
            blows.push({
                actorId: event.actorId,
                targetId: event.targetId,
                amount: figures.amount,
                elements: event.applied.map((figure) => ({
                    element: figure.element,
                    amount: figure.amount,
                })),
                raw: figures.raw,
                absorbed: figures.absorbed,
                prevented: figures.preventedParts.reduce(
                    (total, prevented) => total + prevented.amount,
                    0,
                ),
                isCritical: event.procs.some((key) => CRITICAL_PROC_KEYS.includes(key)),
            });
            // One status of a kind a blow: a blow names one stun by two keys at times.
            const keys = [...event.procs, ...event.declared.map((declared) => declared.effect)];
            const given = new Set<GivenStatus>();
            for (const key of keys) {
                const status = lookupGivenStatus(key);
                if (status === null) continue;
                given.add(status);
            }
            for (const status of given) {
                statuses.push({ status, giverId: event.actorId, receiverId: event.targetId });
            }
        } else if (event.kind === BATTLE_EVENT.damageToNamedCombatant) {
            blows.push({
                actorId: event.actorId,
                targetId: event.targetId,
                amount: event.damage.amount,
                elements: [{ element: event.damage.element, amount: event.damage.amount }],
                raw: null,
                absorbed: null,
                prevented: null,
                isCritical: false,
            });
        }
        // Each movement of health tallied alone, which gives its receivers, its key and its giver.
        if (isHealthMoving(event)) {
            const tallied = tallyFightStatistics([event], sideHealByEvent);
            for (const [receiverId, figures] of tallied.byCombatantId) {
                if (figures.healthRestored === 0) continue;
                const givers = [...figures.healthRestoredByGiver.keys()];
                assert(givers.length <= 1, "one movement has one giver at most");
                const giverId = givers[0] === undefined ? null : parseInteger(givers[0]);
                for (const [source, amount] of figures.healthRestoredByKey) {
                    heals.push({ receiverId, giverId, source, amount });
                }
            }
        }
        // Each legendary bonus that fired, paired holder to reached as the core counts them.
        for (const firing of decodeBonusFirings(event)) bonuses.push(firing);
    }
    assert(blows.length <= events.length, "a blow an event");
    assert(heals.length <= events.length * COMBATANTS_MAXIMUM, "an event heals the cast at most");
    assert(bonuses.length <= events.length * MESSAGE_PARTS_MAXIMUM, "a bonus a part at most");
    assert(statuses.length <= events.length * MESSAGE_PARTS_MAXIMUM, "a status a part at most");
    return { blows, heals, bonuses, statuses };
}

/** True where an event can move somebody's health outside a blow. */
function isHealthMoving(event: BattleEvent): boolean {
    if (event.kind === BATTLE_EVENT.healthChange) return true;
    if (event.kind === BATTLE_EVENT.unaccountedHealth) return true;
    return event.kind === BATTLE_EVENT.healingToNamedCombatant;
}

/**
 * The bonuses one event fired, as `countLegendaryBonuses` reads them: a blow's procs and
 * declarations, and the heal stated by name. A bonus held for the whole fight fires nothing.
 */
function decodeBonusFirings(event: BattleEvent): BonusFiring[] {
    let keys: readonly string[];
    let actorId: number | null;
    if (event.kind === BATTLE_EVENT.attack) {
        keys = [...event.procs, ...event.declared.map((declared) => declared.effect)];
        actorId = event.actorId;
    } else if (event.kind === BATTLE_EVENT.healingToNamedCombatant) {
        keys = [event.source];
        actorId = null;
    } else {
        return [];
    }
    const targetId = event.targetId;
    const firings: BonusFiring[] = [];
    for (const key of keys) {
        const bonus = lookupLegendaryBonus(key);
        if (bonus === null) continue;
        if (bonus.showing === LEGENDARY_BONUS_SHOWING.held) continue;
        const isActorHolder = bonus.end === PROC_END.actor;
        const holderId = isActorHolder ? actorId : targetId;
        if (holderId === null) continue;
        const otherId = isActorHolder ? targetId : actorId;
        firings.push({ key, holderId, reachedId: bonus.doesReachOtherEnd ? otherId : null });
    }
    assert(firings.length <= keys.length, "a key fires one bonus at most");
    return firings;
}

/**
 * The items add up to what the core counts over the same events: the heals to each receiver's
 * health restored, the critical blows to each striker's, and the firings to the bonuses counted
 * less the ones held for the whole fight.
 */
export function verifyTurnDetails(
    details: readonly TurnDetail[],
    events: readonly BattleEvent[],
    sideHealByEvent: ReadonlyMap<BattleEvent, SideHeal>,
    turns: readonly FightTurn[],
): void {
    assert(details.length === turns.length, "a detail a turn");
    const walked = events.slice(turns[0]?.eventsStart ?? events.length);
    const statistics = tallyFightStatistics(walked, sideHealByEvent);
    const restoredById = new Map<number, number>();
    const criticalById = new Map<number, number>();
    let firings = 0;
    for (const detail of details) {
        for (const heal of detail.heals) {
            restoredById.set(
                heal.receiverId,
                (restoredById.get(heal.receiverId) ?? 0) + heal.amount,
            );
        }
        for (const blow of detail.blows) {
            if (!blow.isCritical) continue;
            if (blow.actorId === null) continue;
            criticalById.set(blow.actorId, (criticalById.get(blow.actorId) ?? 0) + 1);
        }
        firings += detail.bonuses.length;
    }
    for (const [combatantId, figures] of statistics.byCombatantId) {
        assert(
            (restoredById.get(combatantId) ?? 0) === figures.healthRestored,
            "the heals of the turns are the health each restored",
        );
        assert(
            (criticalById.get(combatantId) ?? 0) === figures.blowsCritical,
            "and the critical blows each struck",
        );
    }
    let counted = 0;
    for (const countByKey of countLegendaryBonuses(walked).byHolderId.values()) {
        for (const [key, count] of countByKey) {
            const bonus = lookupLegendaryBonus(key);
            if (bonus?.showing === LEGENDARY_BONUS_SHOWING.fired) counted += count;
        }
    }
    assert(firings === counted, "the firings of the turns are the bonuses fired");
}
