/**
 * What the round's canvas draws: three recordings walked through the shipped chain — the turns
 * `replayFightTurns` walks off the marks the kept-fight replay leaves, and after every turn the four
 * figures the panel ranks, tallied by `tallyFightStatistics` over the events up to that turn's end
 * with the casts sized over the whole fight, as the panel sizes them. Written to `measured.json`,
 * which the canvas loads. Run by hand; it overwrites the dated snapshot, so take a copy first.
 *
 *     deno run --no-lock -A design/linia-tur/measure.ts
 */
import { assert, assertStrictEquals } from "@std/assert";
import { readRecordingFile, replayRecordedSteps } from "#/tools/recorded-material.ts";
import { indexCooldownsBySkillId, replayFightTurns } from "#/src/core/fight-turns.ts";
import { tallyFightStatistics } from "#/src/core/fight-statistics.ts";
import { addEventTurns, lookupTurnOpener, NO_TURN_STANDING } from "#/src/core/turn-clock.ts";
import { BATTLE_EVENT } from "#/src/core/battle-event.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { PROFESSION_WORD_BY_KEY } from "#/src/ui/panel-words.ts";

const ROOT = new URL("../../", import.meta.url).pathname;
const FIGHTS = [
    {
        key: "hildur",
        label: "Grupa vs Hildur · 2026-08-06",
        file: "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json",
    },
    {
        key: "amaimon",
        label: "Grupa vs Amaimon · 2026-09-21",
        file: "captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json",
    },
    {
        key: "pvp",
        label: "PvP tancerz vs wojownik · 2026-08-12",
        file: "captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json",
    },
];
const METRICS = ["damageDealt", "damageTaken", "healthGiven", "healthRestored"] as const;
const tables = {
    cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
    statusNames: FROZEN_STATUS_BITS.bits,
};
const out: Record<string, unknown> = {};

for (const spec of FIGHTS) {
    const started = performance.now();
    const fight = readRecordingFile(ROOT + spec.file);
    const steps = replayRecordedSteps(fight);
    const final = steps[steps.length - 1]!.reading;
    const view = final.view;
    const events = view.events;
    assert(view.isOver, `${spec.key} is a finished fight`);
    const fightTurns = replayFightTurns(view, final.payloadMarks, tables);
    const turns = fightTurns.turns;

    // Where each turn starts in the events, on the core's own clock, checked against its walk.
    const turnStarts: number[] = [];
    {
        const turnsBy = new Map<number, number>();
        let standing = NO_TURN_STANDING;
        for (const [index, event] of events.entries()) {
            const opener = lookupTurnOpener(event, standing);
            standing = addEventTurns(turnsBy, event, standing);
            const taker = event.kind === BATTLE_EVENT.turnLost ? event.combatantId : opener;
            if (taker === null) continue;
            const turn = turns[turnStarts.length]!;
            assertStrictEquals(taker, turn.combatantId, `turn ${turnStarts.length}: who`);
            assertStrictEquals(turnsBy.get(taker), turn.ownTurn, `turn ${turnStarts.length}: own`);
            turnStarts.push(index);
        }
    }
    assertStrictEquals(turnStarts.length, turns.length, "every turn of the walk has its start");

    // Which call brought each event, and the game's own turn number standing at that call.
    const stepOfEvent: number[] = [];
    {
        let before = 0;
        for (const [index, step] of steps.entries()) {
            const count = step.reading.view.events.length;
            assert(count >= before, "events only grow call by call");
            for (let e = before; e < count; e += 1) stepOfEvent.push(index);
            before = count;
        }
    }
    assertStrictEquals(stepOfEvent.length, events.length, "every event came with a call");
    const gameTurnByStep = steps.map((step) => step.reading.view.turnStatement?.ordinal ?? null);

    // The ranking after every turn: the events up to the next turn's start, casts sized whole.
    const sideHeals = final.figures.sideHealByEvent;
    const combatants = [...view.roster.byId.values()];
    const cumulative: Record<string, number[][]> = {};
    for (const metric of METRICS) cumulative[metric] = combatants.map(() => []);
    const beforeFirst = tallyFightStatistics(events.slice(0, turnStarts[0] ?? 0), sideHeals);
    for (const [turnIndex] of turns.entries()) {
        const end = turnStarts[turnIndex + 1] ?? events.length;
        const statistics = tallyFightStatistics(events.slice(0, end), sideHeals);
        for (const [c, combatant] of combatants.entries()) {
            const figures = statistics.byCombatantId.get(combatant.id);
            for (const metric of METRICS) {
                const figure = figures?.[metric] ?? 0;
                const row = cumulative[metric]![c]!;
                const previous = row[row.length - 1] ?? 0;
                assert(figure >= previous, `${metric} of ${combatant.id} never falls`);
                row.push(figure);
            }
        }
    }
    // The last turn's ranking is the panel's: the figures of the whole fight.
    for (const [c, combatant] of combatants.entries()) {
        const figures = final.figures.statistics.byCombatantId.get(combatant.id);
        for (const metric of METRICS) {
            assertStrictEquals(
                cumulative[metric]![c]!.at(-1) ?? 0,
                figures?.[metric] ?? 0,
                `${spec.key}: ${metric} of ${combatant.id} after the last turn is the panel's`,
            );
        }
    }
    // A turn's own damage against the opener's growth over it: where they differ, what else moved.
    let openerAgrees = 0;
    for (const [turnIndex, turn] of turns.entries()) {
        const c = combatants.findIndex((combatant) => combatant.id === turn.combatantId);
        const row = cumulative.damageDealt![c]!;
        const before = turnIndex === 0
            ? beforeFirst.byCombatantId.get(turn.combatantId)?.damageDealt ?? 0
            : row[turnIndex - 1]!;
        if (row[turnIndex]! - before === turn.damageDealt) openerAgrees += 1;
    }
    const beforeFirstDealt = [...beforeFirst.byCombatantId.values()]
        .reduce((total, figures) => total + figures.damageDealt + figures.healthGiven, 0);

    out[spec.key] = {
        label: spec.label,
        file: spec.file,
        readerSide: view.readerSide,
        calls: steps.length,
        combatants: combatants.map((combatant) => ({
            id: combatant.id,
            name: combatant.name,
            side: combatant.side,
            letter: combatant.profession,
            prof: combatant.profession === null
                ? null
                : PROFESSION_WORD_BY_KEY.get(combatant.profession) ?? combatant.profession,
            level: combatant.level,
            turns: view.turnsByCombatantId.get(combatant.id) ?? 0,
        })),
        // [who, ownTurn, kind, skill, target, damage, call, gameTurn]
        turns: turns.map((turn, turnIndex) => {
            const step = stepOfEvent[turnStarts[turnIndex]!]!;
            return [
                turn.combatantId,
                turn.ownTurn,
                turn.kind,
                turn.skillName,
                turn.targetId,
                turn.damageDealt,
                step,
                gameTurnByStep[step],
            ];
        }),
        cumulative,
        health: fightTurns.healthReadings.map((
            reading,
        ) => [reading.turnIndex, reading.combatantId, reading.healthPercent]),
        deaths: Object.fromEntries(fightTurns.deathTurnIndexByCombatantId),
        statuses: fightTurns.statusLanes.map((lane) => [
            lane.combatantId,
            FROZEN_STATUS_BITS.bits[lane.bit] ?? `${lane.bit}`,
            lane.marks.map((mark) => mark === "stood" ? 2 : mark === "shifted" ? 1 : 0).join(""),
        ]),
        cooldowns: fightTurns.cooldownLanes.map((lane) => [
            lane.combatantId,
            lane.skillName,
            lane.cooldownTurns,
            lane.stretches.map((stretch) => [stretch.part, stretch.fromOwnTurn, stretch.toOwnTurn]),
        ]),
    };
    console.log(
        spec.key,
        "calls",
        steps.length,
        "turns",
        turns.length,
        "combatants",
        combatants.length,
        "events",
        events.length,
        "turn's own damage = opener's growth",
        `${openerAgrees}/${turns.length}`,
        "figures before the first turn",
        beforeFirstDealt,
        "calls with a game turn",
        gameTurnByStep.filter((ordinal) => ordinal !== null).length,
        "ms",
        Math.round(performance.now() - started),
    );
}
Deno.writeTextFileSync(new URL("./measured.json", import.meta.url), JSON.stringify(out));
