/**
 * Whether a skill gives the status the published table's effect keys tie it to, over every
 * recording under `captures/`, through the shipped chain. Each time a status appears on a bearer, it
 * asks which turn brought it, and how many of the bearer's own turns had passed since the latest
 * linked cast toward that bearer's side. Each linked cast is asked whether the status then appears,
 * already stood, or never came. Prints only; the figures the round cites are in its README.
 *
 *     deno run --no-lock -A design/szczegoly/links.ts
 */
import { assert } from "@std/assert";
import { readRecordingFile, replayRecordedSteps } from "#/tools/recorded-material.ts";
import { addEventTurns, lookupTurnOpener, NO_TURN_STANDING } from "#/src/core/turn-clock.ts";
import { BATTLE_EVENT } from "#/src/core/battle-event.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";

interface Link {
    ids: readonly number[];
    isSameSide: boolean;
}

interface Turn {
    actor: number;
    skillId: number | null;
    targets: Set<number>;
}

// The table's effect keys: aura-sa_per, allslow_per, poisonbon_poison-perw, adddmg_fire-perw.
const LINKS: Readonly<Record<string, Link>> = {
    speed_up: { ids: [89], isSameSide: true },
    swow_down: { ids: [123, 298], isSameSide: false },
    poisoned: { ids: [232, 82], isSameSide: false },
    fire: { ids: [26, 21, 99, 299], isSameSide: false },
};
const ROOT = new URL("../../", import.meta.url).pathname;

const counts = new Map<string, number>();
const tally = (key: string): void => {
    counts.set(key, (counts.get(key) ?? 0) + 1);
};
const files = [...Deno.readDirSync(ROOT + "captures")]
    .filter((found) => found.name.endsWith(".json"))
    .map((found) => `${ROOT}captures/${found.name}`)
    .sort();
for (const file of files) {
    const steps = replayRecordedSteps(readRecordingFile(file));
    const roster = steps[steps.length - 1]!.reading.view.roster;
    const sideById = new Map([...roster.byId.values()].map((combatant) => [combatant.id, combatant.side]));
    const turnsById = new Map<number, number>();
    const turnsAtStep: Map<number, number>[] = [];
    const linkedStepBySide = new Map<string, number>();
    let standing = NO_TURN_STANDING;
    let eventsBefore = 0;
    let carriedBefore = new Set<string>();
    for (const [stepIndex, step] of steps.entries()) {
        // The turns this step brought, each with its skill and whom it struck.
        const events = step.reading.view.events;
        const turns: Turn[] = [];
        let current: Turn | null = null;
        for (let index = eventsBefore; index < events.length; index += 1) {
            const event = events[index]!;
            const opener = lookupTurnOpener(event, standing);
            standing = addEventTurns(turnsById, event, standing);
            if (opener !== null) {
                const skillId = event.kind === BATTLE_EVENT.skillUsed ? event.skillId : null;
                current = { actor: opener, skillId, targets: new Set() };
                turns.push(current);
            }
            if (current === null || !("targetId" in event) || !("actorId" in event)) continue;
            if (event.actorId === current.actor && typeof event.targetId === "number") {
                current.targets.add(event.targetId);
            }
        }
        eventsBefore = events.length;
        turnsAtStep.push(new Map(turnsById));
        const carried = new Set(
            step.reading.view.carriedStatuses.map((status) =>
                `${status.combatantId}:${FROZEN_STATUS_BITS.bits[status.bit]}`
            ),
        );
        // Every linked cast: on which side it should stand, and what the mask then shows.
        for (const turn of turns) {
            for (const [bit, link] of Object.entries(LINKS)) {
                if (turn.skillId === null || !link.ids.includes(turn.skillId)) continue;
                const actorSide = sideById.get(turn.actor);
                const bearers = [...sideById]
                    .filter(([, side]) => (side === actorSide) === link.isSameSide)
                    .map(([id]) => id);
                linkedStepBySide.set(`${bit}:${sideById.get(bearers[0]!)}`, stepIndex);
                tally(`${bit} cast`);
                if (turns.length !== 1) continue;
                const appeared = bearers.some((id) =>
                    carried.has(`${id}:${bit}`) && !carriedBefore.has(`${id}:${bit}`)
                );
                const stood = bearers.some((id) => carriedBefore.has(`${id}:${bit}`));
                tally(`${bit} cast alone → ${appeared ? "appears" : stood ? "already stood" : "never came"}`);
            }
        }
        // Every status that appears: what brought it, and how long since a linked cast.
        for (const key of carried) {
            if (carriedBefore.has(key)) continue;
            const [idText, bit] = key.split(":") as [string, string];
            const bearer = Number(idText);
            tally(`${bit} appears`);
            const link = LINKS[bit];
            if (link !== undefined) {
                const at = linkedStepBySide.get(`${bit}:${sideById.get(bearer)}`);
                let since = "no linked cast before it";
                if (at === stepIndex) since = "a linked cast in the same step";
                else if (at !== undefined) {
                    const own = (turnsById.get(bearer) ?? 0) - (turnsAtStep[at]!.get(bearer) ?? 0);
                    since = own <= 1 ? "0–1 own turns after one" : own <= 3 ? "2–3" : own <= 8 ? "4–8" : "9+";
                }
                tally(`${bit} appears, ${since}`);
            }
            if (turns.length !== 1) continue;
            const turn = turns[0]!;
            const relation = turn.actor === bearer
                ? "the bearer's own turn"
                : turn.targets.has(bearer)
                ? "the bearer struck"
                : "the bearer aside";
            const source = turn.skillId === null ? "no skill" : `skill ${turn.skillId}`;
            tally(`${bit} appears alone, ${relation}`);
            tally(`${bit} appears alone, by ${source}`);
        }
        carriedBefore = carried;
    }
    assert(turnsById.size > 0, "every recording has somebody taking a turn");
}
console.log(`${files.length} recordings`);
for (const [key, count] of [...counts].sort((left, right) => left[0].localeCompare(right[0]))) {
    console.log(`${String(count).padStart(5)}  ${key}`);
}
