/**
 * What the round's canvas draws: four recordings walked through the shipped chain, and inside every
 * turn of each — the slice `replayFightTurns` gives it, from its `eventsStart` to the next one's —
 * where each heal came from, what each blow was made of, which legendary bonuses fired from whom to
 * whom, which statuses a blow stated, and, for a turn lost, the verdict the round proposes. Written
 * to `measured.json`, which the canvas loads. Run by hand; it overwrites the dated snapshot.
 *
 *     deno run --no-lock -A design/bonusy-tury/measure.ts
 *     deno run --no-lock -A design/bonusy-tury/measure.ts --corpus   # every recording, no file
 */
import { assert, assertEquals, assertStrictEquals } from "@std/assert";
import { readRecordingFile, replayRecordedSteps } from "#/tools/recorded-material.ts";
import { indexCooldownsBySkillId, replayFightTurns, TURN_KIND } from "#/src/core/fight-turns.ts";
import { tallyBlowFigures, tallyFightStatistics } from "#/src/core/fight-statistics.ts";
import { addEventTurns, lookupTurnOpener, NO_TURN_STANDING } from "#/src/core/turn-clock.ts";
import { type BattleEvent, BATTLE_EVENT } from "#/src/core/battle-event.ts";
import { countLegendaryBonuses } from "#/src/core/legendary-standing.ts";
import {
    CRITICAL_PROC_KEYS,
    LEGENDARY_BONUS_SHOWING,
    lookupLegendaryBonus,
    PROC_END,
    WOUND_ANNOUNCEMENT_KEY,
} from "#/src/core/protocol-key.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import {
    ELEMENT_WORD_BY_KEY,
    HEALTH_SOURCE_WORD_BY_KEY,
    LEGENDARY_BONUS_WORD_BY_KEY,
    PROC_WORD_BY_KEY,
    PROFESSION_WORD_BY_KEY,
} from "#/src/ui/panel-words.ts";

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
        key: "umibozu",
        label: "Grupa vs Umibozu · 2026-10-04",
        file: "captures/2026-10-04-tempest-grupa-vs-umibozu-DHSqC3Uh-0.22.0.json",
    },
    {
        key: "pvp",
        label: "PvP tancerz vs wojownik · 2026-08-12",
        file: "captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json",
    },
];
/** What a blow states it put on its target, by the key: the giver is its actor, the receiver its target. */
const STATUS_KEYS = [
    "+stun",
    "+stun2",
    "+stun2-c",
    "+stun2-d",
    "+stun2-f",
    "+stun2-l",
    "+freeze",
    "+wound",
    "+of_wound",
    "+woundpoison",
    "+woundfrost",
    "+woundmagic",
    "+of_woundpoison",
    "+of_woundmagic",
];
/** The keys that cost their receiver a turn, and how many; glare costs the striker, not the struck. */
const BLOCKING_TURNS_BY_KEY: ReadonlyMap<string, number> = new Map([
    ["+stun", 1],
    ["+stun2", 2],
    ["+stun2-c", 2],
    ["+stun2-d", 2],
    ["+stun2-f", 2],
    ["+stun2-l", 2],
    ["+freeze", 1],
    ["+legbon_curse", 1],
    ["-legbon_glare", 1],
]);
const CAUSE_BY_KEY: ReadonlyMap<string, string> = new Map([
    ["+stun", "stun"],
    ["+stun2", "stun"],
    ["+stun2-c", "stun"],
    ["+stun2-d", "stun"],
    ["+stun2-f", "stun"],
    ["+stun2-l", "stun"],
    ["+freeze", "freeze"],
    ["+legbon_curse", "curse"],
    ["-legbon_glare", "glare"],
]);
const VERDICT = { stated: "stated", suffix: "suffix", unknown: "unknown" } as const;
const TEXT_PREFIX = "txt=";
const LOST_SEPARATOR = " - ";
const SUFFIX_OPENER = " (";
const SUFFIX_CLOSER = "%)";
const tables = {
    cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
    statusNames: FROZEN_STATUS_BITS.bits,
};

interface Pending {
    key: string;
    giverId: number | null;
    turnsLeft: number;
}

const out: Record<string, unknown> = {};
const corpus = { stated: 0, suffix: 0, unknown: 0, statedWithSuffix: 0, curseWithSuffix: 0 };

/** `--corpus` walks every recording under `captures/`, asserts the same and writes nothing. */
const isCorpus = Deno.args.includes("--corpus");
const walked = isCorpus
    ? [...Deno.readDirSync(ROOT + "captures")]
        .filter((entry) => entry.name.endsWith(".json"))
        .map((entry) => ({ key: entry.name, label: entry.name, file: `captures/${entry.name}` }))
    : FIGHTS;

for (const spec of walked) {
    const fight = readRecordingFile(ROOT + spec.file);
    const steps = replayRecordedSteps(fight);
    const final = steps[steps.length - 1]!.reading;
    const view = final.view;
    const events = view.events;
    const sideHeals = final.figures.sideHealByEvent;
    assert(view.isOver, `${spec.key} is a finished fight`);
    const fightTurns = replayFightTurns(view, final.payloadMarks, tables);
    const turns = fightTurns.turns;

    // Whether the game's sentence for each turn lost carried the stun reduction, by shape: the
    // k-th lost-shaped line of a call is the k-th turn lost the call's events hold.
    const suffixByEvent = new Map<BattleEvent, boolean>();
    {
        let before = 0;
        for (const step of steps) {
            const count = step.reading.view.events.length;
            // The final view's own events, so the verdicts below find them by identity.
            const lostEvents = events.slice(before, count)
                .filter((event) => event.kind === BATTLE_EVENT.turnLost);
            const lostLines = step.record.messages
                .filter((message) => message.includes(TEXT_PREFIX))
                .map((message) => message.slice(message.indexOf(TEXT_PREFIX) + TEXT_PREFIX.length))
                .filter((text) => text.includes(LOST_SEPARATOR))
                .filter((text) => !text.endsWith("."))
                .filter((text) => !text.includes(":"));
            assertStrictEquals(lostLines.length, lostEvents.length, "each line is one turn lost");
            for (const [index, event] of lostEvents.entries()) {
                const text = lostLines[index]!;
                const hasSuffix = text.endsWith(SUFFIX_CLOSER) && text.includes(SUFFIX_OPENER);
                suffixByEvent.set(event, hasSuffix);
            }
            before = count;
        }
    }

    // The verdict on every turn lost: one blocking key from one giver since the loser's own last
    // turn names both; else the game's suffix names a stun; else nothing is known.
    const verdictByEvent = new Map<BattleEvent, [string, string | null, number | null, boolean]>();
    {
        const pendingById = new Map<number, Pending[]>();
        let standing = NO_TURN_STANDING;
        const turnsBy = new Map<number, number>();
        for (const event of events) {
            const opener = lookupTurnOpener(event, standing);
            standing = addEventTurns(turnsBy, event, standing);
            if (event.kind === BATTLE_EVENT.attack) {
                for (const key of event.procs) {
                    const turnsCost = BLOCKING_TURNS_BY_KEY.get(key);
                    if (turnsCost === undefined) continue;
                    const isGlare = CAUSE_BY_KEY.get(key) === "glare";
                    const loserId = isGlare ? event.actorId : event.targetId;
                    const giverId = isGlare ? event.targetId : event.actorId;
                    if (loserId === null) continue;
                    const pending = pendingById.get(loserId) ?? [];
                    pending.push({ key, giverId, turnsLeft: turnsCost });
                    pendingById.set(loserId, pending);
                }
            }
            if (event.kind === BATTLE_EVENT.turnLost) {
                const hasSuffix = suffixByEvent.get(event);
                assert(hasSuffix !== undefined, "every turn lost met its line");
                const loserId = event.combatantId;
                const pending = (loserId === null ? [] : pendingById.get(loserId) ?? [])
                    .filter((entry) => entry.turnsLeft > 0);
                const pairs = new Set(
                    pending.map((entry) => `${CAUSE_BY_KEY.get(entry.key)} ${entry.giverId}`),
                );
                if (pairs.size === 1) {
                    const first = pending[0]!;
                    const cause = CAUSE_BY_KEY.get(first.key)!;
                    verdictByEvent.set(event, [VERDICT.stated, cause, first.giverId, hasSuffix]);
                    corpus.stated += 1;
                    if (hasSuffix) corpus.statedWithSuffix += 1;
                    if (hasSuffix && (cause === "curse" || cause === "glare")) corpus.curseWithSuffix += 1;
                } else if (hasSuffix) {
                    verdictByEvent.set(event, [VERDICT.suffix, "stun", null, true]);
                    corpus.suffix += 1;
                } else {
                    verdictByEvent.set(event, [VERDICT.unknown, null, null, false]);
                    corpus.unknown += 1;
                }
                if (pending.length > 0) pending[0]!.turnsLeft -= 1;
                continue;
            }
            if (opener !== null) pendingById.set(opener, []);
        }
    }

    // Each turn's own detail, read off its slice through the core.
    const details = turns.map((turn, turnIndex) => {
        const start = turn.eventsStart;
        const end = turns[turnIndex + 1]?.eventsStart ?? events.length;
        const slice = events.slice(start, end);
        const heals: [number, number | null, string, number][] = [];
        const blows: [
            number | null,
            number | null,
            [string, number][],
            [string, number][],
            number,
            [string, number][],
            string[],
            string | null,
        ][] = [];
        const named: [number | null, number | null, string, number][] = [];
        const legendary: [string, number, number | null][] = [];
        const statuses: [string, number | null, number | null][] = [];
        let lost: [string, string | null, number | null, boolean] | null = null;
        for (const event of slice) {
            if (
                event.kind === BATTLE_EVENT.healthChange ||
                event.kind === BATTLE_EVENT.unaccountedHealth ||
                event.kind === BATTLE_EVENT.healingToNamedCombatant
            ) {
                // One movement, tallied alone by the core: its receiver, giver, key and amount.
                const tally = tallyFightStatistics([event], sideHeals);
                for (const [receiverId, figures] of tally.byCombatantId) {
                    if (figures.healthRestored === 0) continue;
                    for (const [key, amount] of figures.healthRestoredByKey) {
                        const givers = [...figures.healthRestoredByGiver.keys()];
                        assert(givers.length <= 1, "one movement has at most one giver");
                        const giverId = givers.length === 0 ? null : Number(givers[0]);
                        heals.push([receiverId, giverId, key, amount]);
                    }
                }
            }
            if (event.kind === BATTLE_EVENT.attack) {
                const figures = tallyBlowFigures(event);
                const flags = event.procs.filter((key) =>
                    CRITICAL_PROC_KEYS.includes(key) || key === "+legbon_verycrit"
                );
                blows.push([
                    event.actorId,
                    event.targetId,
                    event.raw.map((figure) => [figure.element, figure.amount]),
                    event.applied.map((figure) => [figure.element, figure.amount]),
                    figures.absorbed,
                    figures.preventedParts.map((part) => [part.defence, part.amount]),
                    flags,
                    event.announced?.skillName ?? null,
                ]);
                for (const key of event.procs) {
                    if (STATUS_KEYS.includes(key)) statuses.push([key, event.actorId, event.targetId]);
                }
                for (const declared of event.declared) {
                    if (declared.effect === WOUND_ANNOUNCEMENT_KEY) {
                        statuses.push([declared.effect, event.actorId, event.targetId]);
                    }
                }
            }
            if (event.kind === BATTLE_EVENT.damageToNamedCombatant) {
                named.push([event.actorId, event.targetId, event.damage.element, event.damage.amount]);
            }
            if (event.kind === BATTLE_EVENT.attack || event.kind === BATTLE_EVENT.healingToNamedCombatant) {
                const keys = event.kind === BATTLE_EVENT.attack
                    ? [...event.procs, ...event.declared.map((declared) => declared.effect)]
                    : [event.source];
                const actorId = event.kind === BATTLE_EVENT.attack ? event.actorId : null;
                const targetId = event.targetId;
                for (const key of keys) {
                    const bonus = lookupLegendaryBonus(key);
                    if (bonus === null) continue;
                    const holderId = bonus.end === PROC_END.actor ? actorId : targetId;
                    if (holderId === null) continue;
                    const reachedId = bonus.doesReachOtherEnd
                        ? (bonus.end === PROC_END.actor ? targetId : actorId)
                        : null;
                    const isHeld = bonus.showing === LEGENDARY_BONUS_SHOWING.held;
                    legendary.push([key, holderId, isHeld ? null : reachedId]);
                }
            }
            if (event.kind === BATTLE_EVENT.turnLost) {
                lost = verdictByEvent.get(event) ?? null;
                assert(lost !== null, "a turn lost has its verdict");
            }
        }
        // The core's count over the same slice is what the pairs add up to.
        const tally = countLegendaryBonuses(slice);
        let holderCount = 0;
        for (const countByKey of tally.byHolderId.values()) {
            for (const count of countByKey.values()) holderCount += count;
        }
        assertStrictEquals(legendary.length, holderCount, "every firing has its holder");
        let reachedCount = 0;
        for (const countByKey of tally.byReachedId.values()) {
            for (const count of countByKey.values()) reachedCount += count;
        }
        assertStrictEquals(
            legendary.filter((firing) => firing[2] !== null).length,
            reachedCount,
            "and every firing that reached somebody, its receiver",
        );
        // Heals itemised add up to what the core restores over the slice, receiver by receiver.
        const sliceTally = tallyFightStatistics(slice, sideHeals);
        for (const [receiverId, figures] of sliceTally.byCombatantId) {
            const itemised = heals.filter((heal) => heal[0] === receiverId)
                .reduce((total, heal) => total + heal[3], 0);
            assertStrictEquals(itemised, figures.healthRestored, `${receiverId} restored in turn`);
        }
        if (turn.kind === TURN_KIND.lost) assert(lost !== null, "a lost turn holds its sentence");
        return { h: heals, b: blows, n: named, l: legendary, s: statuses, x: lost };
    });

    // The whole fight, as the core counts it, against the turns added up.
    const statistics = final.figures.statistics;
    for (const [combatantId, figures] of statistics.byCombatantId) {
        const critical = details.flatMap((detail) => detail.b)
            .filter((blow) => blow[0] === combatantId)
            .filter((blow) => blow[6].some((key) => CRITICAL_PROC_KEYS.includes(key))).length;
        const before = events.slice(0, turns[0]?.eventsStart ?? 0)
            .filter((event) => event.kind === BATTLE_EVENT.attack)
            .filter((event) => event.actorId === combatantId)
            .filter((event) => event.procs.some((key) => CRITICAL_PROC_KEYS.includes(key))).length;
        assertStrictEquals(critical + before, figures.blowsCritical, `${combatantId} crits`);
    }
    {
        const whole = countLegendaryBonuses(events.slice(turns[0]?.eventsStart ?? 0));
        const byPair = new Map<string, number>();
        for (const firing of details.flatMap((detail) => detail.l)) {
            const pair = `${firing[1]} ${firing[0]}`;
            byPair.set(pair, (byPair.get(pair) ?? 0) + 1);
        }
        const expected = new Map<string, number>();
        for (const [holderId, countByKey] of whole.byHolderId) {
            for (const [key, count] of countByKey) expected.set(`${holderId} ${key}`, count);
        }
        assertEquals(byPair, expected, "the firings by turn are the fight's");
    }
    const lostTurns = turns.filter((turn) => turn.kind === TURN_KIND.lost).length;
    assertStrictEquals(verdictByEvent.size, lostTurns, "every lost turn has exactly one verdict");

    const keysSeen = new Set<string>();
    for (const detail of details) {
        for (const heal of detail.h) keysSeen.add(heal[2]);
        for (const status of detail.s) keysSeen.add(status[0]);
        for (const firing of detail.l) keysSeen.add(firing[0]);
        for (const blow of detail.b) {
            for (const [element] of [...blow[2], ...blow[3]]) keysSeen.add(element);
            for (const flag of blow[6]) keysSeen.add(flag);
        }
    }
    out[spec.key] = {
        label: spec.label,
        file: spec.file,
        readerSide: view.readerSide,
        combatants: [...view.roster.byId.values()].map((combatant) => ({
            id: combatant.id,
            name: combatant.name,
            side: combatant.side,
            letter: combatant.profession,
            prof: combatant.profession === null
                ? null
                : PROFESSION_WORD_BY_KEY.get(combatant.profession) ?? combatant.profession,
            level: combatant.level,
        })),
        // [who, ownTurn, kind, skill, target, damage]
        turns: turns.map((turn) => [
            turn.combatantId,
            turn.ownTurn,
            turn.kind,
            turn.skillName,
            turn.targetId,
            turn.damageDealt,
        ]),
        details,
        deaths: Object.fromEntries(fightTurns.deathTurnIndexByCombatantId),
        words: Object.fromEntries(
            [...keysSeen].map((key) => [
                key,
                LEGENDARY_BONUS_WORD_BY_KEY.get(key) ?? PROC_WORD_BY_KEY.get(key) ??
                    ELEMENT_WORD_BY_KEY.get(key) ?? HEALTH_SOURCE_WORD_BY_KEY.get(key) ?? null,
            ]),
        ),
    };
    const verdicts = [...verdictByEvent.values()];
    console.log(
        spec.key,
        "turns",
        turns.length,
        "lost",
        lostTurns,
        "stated",
        verdicts.filter((verdict) => verdict[0] === VERDICT.stated).length,
        "suffix",
        verdicts.filter((verdict) => verdict[0] === VERDICT.suffix).length,
        "unknown",
        verdicts.filter((verdict) => verdict[0] === VERDICT.unknown).length,
        "firings",
        details.reduce((total, detail) => total + detail.l.length, 0),
        "statuses",
        details.reduce((total, detail) => total + detail.s.length, 0),
        "heals",
        details.reduce((total, detail) => total + detail.h.length, 0),
        "blows",
        details.reduce((total, detail) => total + detail.b.length, 0),
    );
}
console.log(isCorpus ? "every recording" : "the four fights", corpus);
if (!isCorpus) {
    Deno.writeTextFileSync(new URL("./measured.json", import.meta.url), JSON.stringify(out));
}
