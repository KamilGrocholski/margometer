/**
 * What each turn did, item by item (ADR 0070), held turn by turn against the core's own tallies
 * over every recording, and on the one turn the design round `design/bonusy-tury/` drew its card
 * on: Amaimon's 292nd.
 */

import { assert, assertEquals, assertStrictEquals } from "@std/assert";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { BATTLE_EVENT } from "#/src/core/battle-event.ts";
import { tallyFightStatistics } from "#/src/core/fight-statistics.ts";
import { indexCooldownsBySkillId, replayFightTurns } from "#/src/core/fight-turns.ts";
import { countLegendaryBonuses } from "#/src/core/legendary-standing.ts";
import {
    GIVEN_STATUS,
    LEGENDARY_BONUS_SHOWING,
    lookupLegendaryBonus,
} from "#/src/core/protocol-key.ts";
import { replayTurnDetails, verifyTurnDetails } from "#/src/core/turn-detail.ts";
import type { KeptFightState } from "#/src/runtime/fight-state.ts";
import { readRecordedFights } from "#/tests/recorded-fights.ts";
import { readRecordingFile, replayRecordedMaterial } from "#/tools/recorded-material.ts";

const AMAIMON = "captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json";
const AMAIMON_ID = -10006119;
/** Gracz 1 of that fight, whom the 292nd turn strikes and stuns, and whose glare blinds Amaimon. */
const AMAIMON_STRUCK_ID = 25690;
const TABLES = {
    cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
    statusNames: FROZEN_STATUS_BITS.bits,
};

Deno.test("every turn's items add up to what the core counts over the same events", () => {
    const counts = { blows: 0, named: 0, heals: 0, bonuses: 0, statuses: 0 };
    for (const { path } of readRecordedFights()) {
        const { reading, details, turns } = replayRecordingDetails(path);
        const events = reading.view.events;
        const sideHealByEvent = reading.figures.sideHealByEvent;
        verifyTurnDetails(details, events, sideHealByEvent, turns);
        for (const [turnIndex, detail] of details.entries()) {
            const turn = turns[turnIndex];
            assert(turn !== undefined, "a detail a turn");
            const slice = events.slice(turn.eventsStart, turns[turnIndex + 1]?.eventsStart);
            const tallied = tallyFightStatistics(slice, sideHealByEvent);
            for (const [combatantId, figures] of tallied.byCombatantId) {
                const itemised = detail.heals
                    .filter((heal) => heal.receiverId === combatantId)
                    .reduce((total, heal) => total + heal.amount, 0);
                assertStrictEquals(itemised, figures.healthRestored, `${path} #${turnIndex + 1}`);
            }
            let fired = 0;
            for (const countByKey of countLegendaryBonuses(slice).byHolderId.values()) {
                for (const [key, count] of countByKey) {
                    const isFired = lookupLegendaryBonus(key)?.showing ===
                        LEGENDARY_BONUS_SHOWING.fired;
                    if (isFired) fired += count;
                }
            }
            assertStrictEquals(detail.bonuses.length, fired, `${path} #${turnIndex + 1}: fired`);
            const struck = slice.filter((event) =>
                event.kind === BATTLE_EVENT.attack ||
                event.kind === BATTLE_EVENT.damageToNamedCombatant
            ).length;
            assertStrictEquals(detail.blows.length, struck, `${path} #${turnIndex + 1}: blows`);
            const named = slice.flatMap((event) =>
                event.kind === BATTLE_EVENT.damageToNamedCombatant ? [event.damage.amount] : []
            );
            const besideBlow = detail.blows.filter((blow) => blow.raw === null);
            assertEquals(
                besideBlow.map((blow) => blow.amount),
                named,
                `${path} #${turnIndex + 1}: damage stated by name`,
            );
            counts.named += named.length;
            counts.blows += detail.blows.length;
            counts.heals += detail.heals.length;
            counts.bonuses += detail.bonuses.length;
            counts.statuses += detail.statuses.length;
        }
    }
    assertEquals(
        counts,
        { blows: 6294, named: 1430, heals: 3547, bonuses: 210, statuses: 352 },
        "the recordings, 2026-12-11",
    );
});

function replayRecordingDetails(path: string) {
    const [replayed] = replayRecordedMaterial({
        material: path,
        fights: [readRecordingFile(path)],
    });
    assert(replayed !== undefined, "the recording replays");
    const reading: KeptFightState = replayed.reading;
    const turns = replayFightTurns(reading.view, reading.payloadMarks, TABLES).turns;
    const details = replayTurnDetails(reading.view.events, reading.figures.sideHealByEvent, turns);
    return { reading, details, turns };
}

Deno.test("Amaimon's 292nd turn: one blow, its own heal, a glare struck into, and one stun", () => {
    const { details, turns } = replayRecordingDetails(AMAIMON);
    assertStrictEquals(turns[291]?.combatantId, AMAIMON_ID, "the turn is Amaimon's");
    assertEquals(
        details[291],
        {
            blows: [{
                actorId: AMAIMON_ID,
                targetId: AMAIMON_STRUCK_ID,
                amount: 2623,
                elements: [{ element: "dmg", amount: 555 }, { element: "dmgc", amount: 2068 }],
                raw: 3914,
                absorbed: 0,
                prevented: 0,
                isCritical: false,
            }],
            heals: [{ receiverId: AMAIMON_ID, giverId: AMAIMON_ID, source: "heal", amount: 400 }],
            bonuses: [{ key: "-legbon_glare", holderId: AMAIMON_STRUCK_ID, reachedId: AMAIMON_ID }],
            // The blow names its stun by two keys, `+stun` and `+stun2-c`, and it is one stun.
            statuses: [{
                status: GIVEN_STATUS.stun,
                giverId: AMAIMON_ID,
                receiverId: AMAIMON_STRUCK_ID,
            }],
        },
        "as the design round drew it",
    );
});
