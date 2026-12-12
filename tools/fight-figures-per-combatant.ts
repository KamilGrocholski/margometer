/**
 * What a recording adds up to, per combatant, as a terminal table: `develop:tools/fight-figures.ts`
 * at `DEVELOP_REVISION`, written line for line, so `tools/fight-compare-with-develop.ts` can hold the two
 * branches to one text (`docs/design.md` §12). The material and the add-on's reading of it are
 * `tools/recorded-material.ts`'s; what is this file's own is the text.
 */

import { assert, assertStrictEquals } from "@std/assert";
import { formatInteger, parseInteger } from "#/libs/number-text.ts";
import { type CombatantRoster, COMBATANTS_MAXIMUM } from "#/src/core/combatant-roster.ts";
import {
    type CombatantFigures,
    CUT_MAXIMUM,
    type FightStatistics,
    type FightTotals,
    type FigureCut,
    type SkillFigures,
    SKILLS_MAXIMUM,
} from "#/src/core/fight-statistics.ts";
import { calculateRankedOrder } from "#/src/ui/ranked-order.ts";
import {
    formatRecordingName,
    readRecordedMaterial,
    type RecordedMaterial,
    RECORDING_OPERANDS,
    type ReplayedFight,
    replayRecordedMaterial,
} from "./recorded-material.ts";
import { type CommandLine, readCommandLine } from "./command-line.ts";

const NAME_WIDTH = 26;
const NUMBER_WIDTH = 10;
/** Past the longest caption below, so the column of figures is a column. */
const CAPTION_WIDTH = 24;
const COUNT_WIDTH = 6;
/** What a cut with nothing in it says, so an empty line is never read as a missing one. */
const NOTHING = "—";
const HEADINGS = ["raw(blow)", "applied", "taken", "prevented", "restored", "given"];
const DETAIL_INDENT = "      ";

export const COMMAND_LINE = {
    task: "fight:figures-per-combatant",
    summary:
        "What each combatant's figures add up to over a recording, as a table in the text develop prints.",
    commands: [],
    flags: [],
    operands: RECORDING_OPERANDS,
    examples: [
        "deno task fight:figures-per-combatant",
        "deno task fight:figures-per-combatant captures/<file>.json",
    ],
} as const satisfies CommandLine;

/** The whole report over material already chosen, which is how `fight:compare-with-develop` narrows it. */
export function formatMaterialFigures(material: RecordedMaterial): string {
    const replayed = replayRecordedMaterial(material);
    const lines = [`material ${material.material}`, ...replayed.flatMap(formatFigureReport)];
    assert(lines.length > replayed.length, "every recording read is reported");
    return `${lines.join("\n")}\n`;
}

/** The lines `develop` prints for one recording, from the blank line over its heading down. */
export function formatFigureReport(replayed: ReplayedFight): string[] {
    const { view, figures } = replayed.reading;
    const statistics = figures.statistics;
    const side = view.readerSide;
    const lines = [
        "",
        `=== ${formatRecordingName(replayed.fight.path)} ===`,
        `  payloads ${formatInteger(view.payloadsApplied)}` +
        `   reader's side ${side === null ? "(the client never said)" : formatInteger(side)}` +
        `   ${view.isOver ? "over" : "still going"}` +
        `${view.hasJoinedInProgress ? "   joined in progress" : ""}`,
        `    ${"combatant".padEnd(NAME_WIDTH)}` +
        HEADINGS.map((heading) => heading.padStart(NUMBER_WIDTH)).join(""),
        ...formatSideLines(statistics, view.roster),
        "  —— the fight together ——",
        formatColumnsLine("everybody", statistics.totals),
        ...formatReadingLines(statistics, view.messagesLost),
        ...formatOutcomeLines(statistics),
    ];
    assert(view.payloadsApplied > 0, "a report stands over a fight built from something");
    return lines;
}

/**
 * The sides in their own order, and **neither is called ours**: which one the reader was on is
 * stated once in the heading, and no verdict is drawn from it (`CONTEXT.md`, _Side_).
 */
function formatSideLines(statistics: FightStatistics, roster: CombatantRoster): string[] {
    const lines: string[] = [];
    const sides = [...indexMembersBySide(statistics, roster)].sort(
        (sideGroup, otherSideGroup) =>
            (sideGroup[0] ?? Number.MAX_SAFE_INTEGER) -
            (otherSideGroup[0] ?? Number.MAX_SAFE_INTEGER),
    );
    const getDealt = (id: number): number =>
        statistics.byCombatantId.get(id)?.damageDealtApplied ?? 0;
    for (const [side, members] of sides) {
        const caption = side === null ? "no side the roster gives" : `side ${side}`;
        lines.push(`  —— ${caption} (${formatInteger(members.length)}) ——`);
        const ranked = [...members].sort((id, otherId) => getDealt(otherId) - getDealt(id));
        for (const id of ranked) {
            const figures = statistics.byCombatantId.get(id);
            const label = roster.byId.get(id)?.name ?? `id ${formatInteger(id)}`;
            if (figures === undefined) {
                lines.push(`    ${label.padEnd(NAME_WIDTH)}${NOTHING.padStart(NUMBER_WIDTH)}`);
            } else lines.push(...formatRowLines(label, figures, roster));
        }
    }
    assert(lines.length >= sides.length, "every side stated has a heading of its own");
    return lines;
}

/** Every combatant a row could be drawn for: the roster's, so nobody is left off at zero. */
function indexMembersBySide(
    statistics: FightStatistics,
    roster: CombatantRoster,
): Map<number | null, number[]> {
    const bySide = new Map<number | null, number[]>();
    for (const combatant of roster.byId.values()) {
        bySide.set(combatant.side, [...(bySide.get(combatant.side) ?? []), combatant.id]);
    }
    for (const id of statistics.byCombatantId.keys()) {
        if (roster.byId.has(id)) continue;
        bySide.set(null, [...(bySide.get(null) ?? []), id]);
    }
    assert(bySide.size <= roster.byId.size + 1, "and on no more than one side each");
    return bySide;
}

function formatRowLines(
    label: string,
    figures: CombatantFigures,
    roster: CombatantRoster,
): string[] {
    return [
        formatColumnsLine(label, figures),
        ...formatDetailLines(figures, roster),
        ...formatBlowLines(figures),
    ];
}

/** The columns alone, which is all a fight's totals hold: its cuts and counts are its combatants'. */
function formatColumnsLine(label: string, figures: FightTotals): string {
    assert(label.length > 0, "a row is drawn under a label");
    assert(figures.damageDealtRaw >= 0, "and never below nothing");
    const columns = [
        figures.damageDealtRaw,
        figures.damageDealtApplied,
        figures.damageTakenApplied,
        figures.damagePrevented,
        figures.healthRestored,
        figures.healthGiven,
    ].map((amount) => formatInteger(amount).padStart(NUMBER_WIDTH)).join("");
    return `    ${label.slice(0, NAME_WIDTH).padEnd(NAME_WIDTH)}${columns}`;
}

/** Kept off the numeric columns: these are not in one unit, and a column would say they were. */
function formatDetailLines(figures: CombatantFigures, roster: CombatantRoster): string[] {
    const details: [string, string][] = [
        // `develop`'s caption, kept so a recording no pool stood in holds to its report; a pool
        // stands in this cut under the defence's name (ADR 0012).
        ["dealt by element", formatCutText(figures.damageDealtByKind, null)],
        ["taken by element", formatCutText(figures.damageTakenByKind, null)],
        ["dealt to", formatCutText(figures.damageDealtByOpponent, roster)],
        ["taken from", formatCutText(figures.damageTakenByOpponent, roster)],
        ["restored by", formatCutText(figures.healthRestoredByGiver, roster)],
        ["given to", formatCutText(figures.healthGivenByReceiver, roster)],
        ["restored under", formatCutText(figures.healthRestoredByKey, null)],
        ["prevented by", formatCutText(figures.damagePreventedByDefence, null)],
        ["absorbed dealing", formatCutText(figures.damageDealtAbsorbedByDefence, null)],
        ["absorbed struck", formatCutText(figures.damageTakenAbsorbedByDefence, null)],
        ["destroyed", formatCutText(figures.statisticsDestroyed, null)],
        ["procs striking", formatCutText(figures.procsWhenStriking, null)],
        ["procs struck", formatCutText(figures.procsWhenStruck, null)],
        ["skills announced", formatSkillText(figures.skills)],
    ];
    const lines = details
        .filter(([, text]) => text !== NOTHING)
        .map(([caption, text]) => `${DETAIL_INDENT}${caption}: ${text}`);
    assert(lines.length <= details.length, "a detail is written at most once");
    return lines;
}

function formatSkillText(skills: ReadonlyMap<string, SkillFigures>): string {
    assert(skills.size <= SKILLS_MAXIMUM, "a combatant announces no more than it is bounded to");
    if (skills.size === 0) return NOTHING;
    const written = [...skills.values()]
        .sort((skill, otherSkill) => otherSkill.uses - skill.uses)
        .map((skill) => `${skill.name} ×${formatInteger(skill.uses)}`);
    assertStrictEquals(written.length, skills.size, "every skill announced is written down");
    return written.join("  ");
}

/** Blows and the largest of them, which no sum can be read back out of. */
function formatBlowLines(figures: CombatantFigures): string[] {
    assert(figures.blowsWithoutSkill <= figures.blowsStruck, "a blow is one of the blows struck");
    assert(figures.blowsCritical <= figures.blowsStruck, "and so is a critical one");
    if (figures.blowsStruck === 0) return [];
    return [
        `${DETAIL_INDENT}blows: ${formatInteger(figures.blowsStruck)} struck, ` +
        `${formatInteger(figures.blowsWithoutSkill)} behind no announcement, ` +
        `${formatInteger(figures.blowsCritical)} critical`,
        `${DETAIL_INDENT}largest blow: ${formatInteger(figures.damageDealtBlowLargest)} dealt, ` +
        `${formatInteger(figures.damageTakenBlowLargest)} taken`,
    ];
}

/**
 * What the reading could not do, **printed at zero**: most of the corpus reads zero on all of
 * these, and a report silent about one looks exactly like one that never learned to state it.
 */
function formatReadingLines(statistics: FightStatistics, messagesLost: number): string[] {
    assert(messagesLost >= 0, "a reading states what never reached it, even as none");
    const counts: [string, number][] = [
        ["unread, key unknown", statistics.unreadMessagesUnknownKey],
        ["unread, no parameter", statistics.unreadMessagesNoParameter],
        ["unread, grammar refused", statistics.unreadMessagesGrammarRefused],
        ["casts unplaced", statistics.sideHealsUnsized],
        ["casts stated", statistics.sideHealsStated],
        ["dealt by nobody", statistics.damageDealtByNobody],
        ["taken by nobody", statistics.damageTakenByNobody],
        ["given by nobody", statistics.healthGivenByNobody],
        ["named neither end", statistics.damageByNeitherEnd],
        ["messages lost", messagesLost],
    ];
    for (const [caption, count] of counts) {
        assert(Number.isSafeInteger(count), `${caption}: a count printed is a whole number`);
    }
    return [
        "  —— what the reading could not do ——",
        ...counts.map(([caption, count]) =>
            `    ${caption.padEnd(CAPTION_WIDTH)}${formatInteger(count).padStart(COUNT_WIDTH)}`
        ),
    ];
}

/** Both sides by name and no verdict: a recording does not record who recorded it. */
function formatOutcomeLines(statistics: FightStatistics): string[] {
    const outcome = statistics.outcome;
    if (outcome === null) return ["  —— the fight states no outcome ——"];
    assert(outcome.wonNames.length <= COMBATANTS_MAXIMUM, "an outcome names a bounded cast");
    assert(outcome.lostNames.length <= COMBATANTS_MAXIMUM, "at either end of it");
    return [
        "  —— how it ended ——",
        ...(outcome.isDrawn ? ["    drawn: nobody won this fight"] : []),
        ...(outcome.isFled ? ["    fled:  an escape broke this fight off"] : []),
        `    won:  ${outcome.wonNames.join(", ") || "(nobody stated)"}`,
        `    lost: ${outcome.lostNames.join(", ") || "(nobody stated)"}`,
    ];
}

/**
 * A cut on one line, largest first and ties by key. The keys of the cuts taken by the other end of
 * a blow are combatant ids, put back through the roster: an id nobody can read places nothing.
 */
export function formatCutText(cut: FigureCut, roster: CombatantRoster | null): string {
    assert(cut.size <= CUT_MAXIMUM, "a cut stays inside the parts the figures keep");
    if (cut.size === 0) return NOTHING;
    const written = [...cut]
        .sort((cutPart, otherCutPart) =>
            calculateRankedOrder(cutPart[1], otherCutPart[1], cutPart[0], otherCutPart[0])
        )
        .map(([key, amount]) => {
            // Through the reader rather than `Number`: a key that is not an id reads as nothing
            // rather than as `NaN` asking the roster a question.
            const id = parseInteger(key);
            const named = roster === null ? null : id === null ? null : roster.byId.get(id);
            return `${named?.name ?? key} ${formatInteger(amount)}`;
        });
    assertStrictEquals(written.length, cut.size, "every member of the cut is written down");
    return written.join("  ");
}

if (import.meta.main) {
    const asked = readCommandLine(COMMAND_LINE);
    const text = formatMaterialFigures(readRecordedMaterial(asked.operands));
    assert(text.endsWith("\n"), "a report ends its last line");
    console.log(text.slice(0, -1));
}
