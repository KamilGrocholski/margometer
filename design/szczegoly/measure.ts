/**
 * What the round's canvas draws: three recordings walked through the shipped chain — turns on the
 * core's clock, skill uses, the status mask per bearer's own turn, the published table's cooldown
 * and the game's own statement of the reader's cooldowns — written to `measured.json`, which the
 * canvas loads. Run by hand; it overwrites the dated snapshot, so take a copy first.
 *
 *     deno run --no-lock -A design/szczegoly/measure.ts
 */
import { assert, assertStrictEquals } from "@std/assert";
import { readRecordingFile, replayRecordedSteps } from "#/tools/recorded-material.ts";
import { tallyFightState } from "#/src/runtime/fight-state.ts";
import { addEventTurns, lookupTurnOpener, NO_TURN_STANDING } from "#/src/core/turn-clock.ts";
import { BATTLE_EVENT } from "#/src/core/battle-event.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { FROZEN_AURA_TURNS } from "#/frozen/aura-turns.ts";
import { CACHE_ROOT, requireSkillsOfMargonemApi } from "#/tools/margonem-skill-table.ts";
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

// Cooldown by skill id, level by level, from the published table in the cache.
const skillTable = requireSkillsOfMargonemApi(
    Deno.readTextFileSync(ROOT + CACHE_ROOT + "skills.html"),
);
const cooldownById = new Map<number, number[]>();
for (const skill of skillTable) {
    for (const effect of skill.effects) {
        if (effect.key === "cooldown") {
            cooldownById.set(skill.id, [...effect.values]);
        }
    }
}
const auraTurnsById = new Map<number, number>(
    FROZEN_AURA_TURNS.skills.map((s) => [s.id, s.turns]),
);
const findings: string[] = [];
const out: Record<string, unknown> = {};

for (const spec of FIGHTS) {
    const fight = readRecordingFile(ROOT + spec.file);
    const steps = replayRecordedSteps(fight);
    const last = steps[steps.length - 1]!.reading;
    const view = last.view;
    const events = view.events;
    const state = tallyFightState(view);

    // Which step brought each event.
    const stepOfEvent: number[] = [];
    let before = 0;
    for (const [index, step] of steps.entries()) {
        const count = step.reading.view.events.length;
        assert(count >= before, "events only grow step by step");
        for (let e = before; e < count; e += 1) stepOfEvent.push(index);
        before = count;
    }
    assertStrictEquals(stepOfEvent.length, events.length);

    // Turns, one pass over the events on the core's own clock.
    const turnsBy = new Map<number, number>();
    let standing = NO_TURN_STANDING;
    type Turn = {
        seq: number;
        who: number;
        own: number;
        kind: string;
        skill: string | null;
        skillId: number | null;
        target: number | null;
        dmg: number;
        heal: number;
        step: number;
        hits: number;
        crit: boolean;
    };
    const turns: Turn[] = [];
    const hp = new Map<number, number>();
    const hpByTurn: Record<number, number>[] = [];
    const deathSeq = new Map<number, number>();
    let current: Turn | null = null;
    const notePercent = (id: number | null, percent: number | null) => {
        if (id === null || percent === null) return;
        hp.set(id, percent);
        if (percent === 0 && !deathSeq.has(id)) {
            deathSeq.set(id, Math.max(0, turns.length - 1));
        }
    };
    for (const [index, event] of events.entries()) {
        const opener = lookupTurnOpener(event, standing);
        standing = addEventTurns(turnsBy, event, standing);
        if (opener !== null) {
            let kind = "cios";
            if (event.kind === BATTLE_EVENT.skillUsed) kind = "umiejetnosc";
            else if (event.kind === BATTLE_EVENT.declaration) kind = "krok";
            current = {
                seq: turns.length,
                who: opener,
                own: turnsBy.get(opener)!,
                kind,
                skill: event.kind === BATTLE_EVENT.skillUsed ? event.skillName : null,
                skillId: event.kind === BATTLE_EVENT.skillUsed ? event.skillId : null,
                target: "targetId" in event ? (event.targetId as number | null) : null,
                dmg: 0,
                heal: 0,
                step: stepOfEvent[index]!,
                hits: 0,
                crit: false,
            };
            turns.push(current);
        }
        if (event.kind === BATTLE_EVENT.turnLost && event.combatantId !== null) {
            current = {
                seq: turns.length,
                who: event.combatantId,
                own: turnsBy.get(event.combatantId)!,
                kind: "utracona",
                skill: null,
                skillId: null,
                target: null,
                dmg: 0,
                heal: 0,
                step: stepOfEvent[index]!,
                hits: 0,
                crit: false,
            };
            turns.push(current);
        }
        if (event.kind === BATTLE_EVENT.attack) {
            notePercent(event.actorId, event.actorHealthPercent);
            notePercent(event.targetId, event.targetHealthPercent);
            if (current !== null && event.actorId === current.who) {
                current.dmg += event.applied.reduce(
                    (sum, figure) => sum + figure.amount,
                    0,
                );
                current.hits += 1;
                if (current.target === null) current.target = event.targetId;
            }
        }
        if (event.kind === BATTLE_EVENT.skillUsed) {
            notePercent(event.actorId, event.actorHealthPercent);
            notePercent(event.targetId, event.targetHealthPercent);
        }
        if (event.kind === BATTLE_EVENT.healthChange) {
            notePercent(event.combatantId, event.healthPercent);
            if (current !== null && event.amount > 0) current.heal += event.amount;
        }
        if (event.kind === BATTLE_EVENT.healingToNamedCombatant) {
            notePercent(event.targetId, event.targetHealthPercent);
            if (current !== null) current.heal += event.amount;
        }
        if (event.kind === BATTLE_EVENT.damageToNamedCombatant) {
            if (current !== null && event.actorId === current.who) {
                current.dmg += event.damage.amount;
            }
        }
        if (turns.length > 0) hpByTurn[turns.length - 1] = Object.fromEntries(hp);
    }
    for (const [id, count] of view.turnsByCombatantId) {
        assertStrictEquals(
            turnsBy.get(id),
            count,
            `turns of ${id} agree with the core`,
        );
    }

    // Skill uses per combatant, against the core's cut.
    const skillsBy = new Map<
        number,
        Map<
            string,
            { name: string; id: number | null; own: number[]; seq: number[] }
        >
    >();
    for (const turn of turns) {
        if (turn.skill === null) continue;
        const byName = skillsBy.get(turn.who) ?? new Map();
        skillsBy.set(turn.who, byName);
        const entry = byName.get(turn.skill) ??
            { name: turn.skill, id: turn.skillId, own: [], seq: [] };
        entry.own.push(turn.own);
        entry.seq.push(turn.seq);
        if (entry.id === null) entry.id = turn.skillId;
        byName.set(turn.skill, entry);
    }
    for (const [id, figures] of state.figures.statistics.byCombatantId) {
        for (const [name, skill] of figures.skills) {
            assertStrictEquals(
                skillsBy.get(id)?.get(name)?.own.length ?? 0,
                skill.uses,
                `uses of ${name}`,
            );
        }
    }

    // Statuses on each bearer, per own turn: 2 stood, 0 did not, 1 changed somewhere inside one payload.
    const statuses: Record<number, Record<string, string>> = {};
    for (const [id] of view.turnsByCombatantId) {
        const total = view.turnsByCombatantId.get(id)!;
        const perBit: Record<string, number[]> = {};
        let previousCount = 0;
        let previousBits = new Set<number>();
        for (const step of steps) {
            const count = step.reading.view.turnsByCombatantId.get(id) ?? 0;
            const bits = new Set(
                step.reading.view.carriedStatuses.filter((s) => s.combatantId === id)
                    .map((s) => s.bit),
            );
            for (let t = previousCount + 1; t <= count; t += 1) {
                for (const bit of new Set([...bits, ...previousBits])) {
                    const name = FROZEN_STATUS_BITS.bits[bit];
                    if (name === undefined) continue;
                    perBit[name] ??= new Array(total).fill(0);
                    let mark = 0;
                    if (t === count) mark = bits.has(bit) ? 2 : 0;
                    else if (bits.has(bit) && previousBits.has(bit)) mark = 2;
                    else if (bits.has(bit) || previousBits.has(bit)) mark = 1;
                    perBit[name]![t - 1] = mark;
                }
            }
            previousCount = count;
            previousBits = bits;
        }
        statuses[id] = Object.fromEntries(
            Object.entries(perBit).map(([k, v]) => [k, v.join("")]),
        );
    }

    // The snapshot's own cooldown field: does any call carry one?
    let cooldownFieldFilled = 0;
    const raw = JSON.stringify(fight.updates);
    for (
        let at = raw.indexOf('"cooldowns":[');
        at !== -1;
        at = raw.indexOf('"cooldowns":[', at + 1)
    ) {
        if (raw[at + 13] !== "]") cooldownFieldFilled += 1;
    }

    const stated: { step: number; id: number; left: [number, number][] }[] = [];
    const walk = (node: unknown, step: number): void => {
        if (Array.isArray(node)) {
            for (const n of node) walk(n, step);
            return;
        }
        if (typeof node === "string" && node.startsWith("{")) {
            try {
                walk(JSON.parse(node), step);
            } catch { /* not json */ }
            return;
        }
        if (node === null || typeof node !== "object") return;
        const r = node as Record<string, unknown>;
        if (Array.isArray(r.cooldowns) && typeof r.id === "number") {
            stated.push({ step, id: r.id, left: r.cooldowns as [number, number][] });
        }
        for (const v of Object.values(r)) walk(v, step);
    };
    fight.updates.forEach((u, i) => walk(u, i));
    const combatants = [...view.roster.byId.values()].map((c) => ({
        id: c.id,
        name: c.name,
        side: c.side,
        letter: c.profession,
        dealt: state.figures.statistics.byCombatantId.get(c.id)?.damageDealt ?? 0,
        taken: state.figures.statistics.byCombatantId.get(c.id)?.damageTaken ?? 0,
        given: state.figures.statistics.byCombatantId.get(c.id)?.healthGiven ?? 0,
        prof: c.profession === null
            ? null
            : PROFESSION_WORD_BY_KEY.get(c.profession) ?? c.profession,
        level: c.level,
        turns: view.turnsByCombatantId.get(c.id) ?? 0,
        deathSeq: deathSeq.get(c.id) ?? null,
        skills: [...(skillsBy.get(c.id)?.values() ?? [])].map((s) => {
            const levels = s.id === null ? undefined : cooldownById.get(s.id);
            const cooldown = levels === undefined || levels.length === 0
                ? null
                : [Math.min(...levels), Math.max(...levels)];
            const gaps = s.own.slice(1).map((own, i) => own - s.own[i]!);
            if (cooldown !== null) {
                for (const [i, gap] of gaps.entries()) {
                    if (gap <= cooldown[0]!) {
                        findings.push(
                            `${spec.key}: ${c.name} ${s.name} (id ${s.id}, cd ${
                                cooldown.join("–")
                            }) reused after ${gap} own turns (own ${s.own[i]} → ${s.own[i + 1]})`,
                        );
                    }
                }
            }
            return {
                name: s.name,
                id: s.id,
                own: s.own,
                seq: s.seq,
                cooldown,
                aura: s.id === null ? null : auraTurnsById.get(s.id) ?? null,
            };
        }),
    }));
    out[spec.key] = {
        label: spec.label,
        file: spec.file,
        readerSide: view.readerSide,
        steps: steps.length,
        cooldownFieldFilled,
        combatants,
        statuses,
        stated: stated.filter((x) => x.left.length > 0).map((
            x,
        ) => [x.step, x.id, steps[x.step]!.reading.view.turnsByCombatantId.get(x.id) ?? 0, x.left]),
        turns: turns.map((
            t,
        ) => [
            t.seq,
            t.who,
            t.own,
            t.kind,
            t.skill,
            t.target,
            t.dmg,
            t.heal,
            t.step,
            t.hits,
        ]),
        hp: hpByTurn,
    };
    console.log(
        spec.key,
        "steps",
        steps.length,
        "turns",
        turns.length,
        "combatants",
        combatants.length,
        "skills used",
        combatants.reduce((n, c) => n + c.skills.length, 0),
        "cooldown field filled",
        cooldownFieldFilled,
    );
}
console.log("findings", findings.length);
for (const line of findings.slice(0, 40)) console.log(" ", line);
Deno.writeTextFileSync(
    new URL("./measured.json", import.meta.url),
    JSON.stringify(out),
);
