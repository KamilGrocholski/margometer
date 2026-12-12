/**
 * The turn register, held against the recordings both ways.
 *
 * A guard that only refused a verdict the document does not name would stay green while the
 * document kept rows for recordings nobody has any more; one that only refused an unnamed
 * recording would stay green while every verdict in it went stale. So the two lists are compared
 * as sets, and each reader is proved by a sample it must flag and a sample it must not.
 */

import {
    assert,
    assertArrayIncludes,
    assertEquals,
    assertInstanceOf,
    assertStrictEquals,
    assertStringIncludes,
} from "@std/assert";
import { parseTableCells, parseUnwrappedText } from "#/tests/markdown-document.ts";
import {
    lookupRecordedFight,
    readRecordedFights,
    tallyRecordedFight,
} from "#/tests/recorded-fights.ts";
import { CARD_WORDS } from "#/src/ui/panel-words.ts";
import { isOneOf } from "#/libs/vocabulary.ts";
import {
    calculateTurnVerdict,
    COMMAND_LINE,
    composeTurnBoundaries,
    composeTurnGrades,
    decodeTurnOutcome,
    decodeTurnPlacing,
    formatCaseReport,
    NO_STRETCH,
    TURN_OUTCOME,
    TURN_OUTCOMES,
    TURN_PLACING,
    TURN_PLACINGS,
    TURN_VERDICT,
    TURN_VERDICTS,
    type TurnGrade,
} from "#/tools/fight-turns-taken.ts";
import { RECORDINGS_MAXIMUM, replayRecordedSteps } from "#/tools/recorded-material.ts";
import { ENVELOPE_KEYS } from "#/src/ports/payload-envelope.ts";
import { CommandLineError, hasCommandFlag, parseCommandLine } from "#/tools/command-line.ts";

interface RegisterRow {
    name: string;
    verdict: string;
    steps: string;
    agreed: string;
    granted: string;
    taken: string;
    short: string;
    lost: string;
    opened: string;
}

const REGISTER_PATH = "docs/turns-taken.md";
const REGISTER_HEADING = "## The register";
const SECTION_OPENER = "## ";
/**
 * The one recording `a01bf11` left a figure for, which is the only number this reading can be
 * argued with from outside. Its commit body reports 8 / 3 / 1 for a reading it then deleted.
 */
const BOAR = "captures/2026-08-04-tempest-lowca-vs-odyncze-1785244275300-none.json";
/** The one recording whose message numbering breaks, which is the one stretch nobody was told. */
const UNNARRATED = "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json";
/**
 * The five variants the client spells are `+stun2` and four suffixed by element, beside the plain
 * `+stun` (`docs/protocol-keys.md`).
 */
const STUN_OPENER = "+stun";
let gradesHeld: TurnGrade[] | null = null;

Deno.test("the register reader finds the register, and nothing else in the file", () => {
    const sample = "## The register\n\n| recording | the game agrees | steps | agreed | granted " +
        "| taken | short | lost | opened |\n| - | - | - | - | - | - | - | - | - |\n" +
        "| 2026-08-04-tempest-lowca-vs-odyncze | `in a lump` | — | — | — | — | — | — | 1 |\n";
    assertEquals(
        parseRegisterRows(sample).map(formatRegisterKey),
        ["2026-08-04-tempest-lowca-vs-odyncze | in a lump | — | — | — | — | — | — | 1"],
        "the reader works",
    );
    // The sample it must not flag: a register row standing before the heading, and a row of the
    // vocabulary tables, whose second cell is a sentence rather than a verdict.
    const elsewhere = "| 2026-08-04-lowca | `in a lump` | — | — | — | — | — | — | 1 |\n" +
        "## The register\n" +
        "| `always` | the game's numbering agreed at every step it could be asked |\n" +
        "| recording | the game agrees | steps | agreed | granted | taken | short | lost | opened |\n";
    assertEquals(parseRegisterRows(elsewhere), [], "a table outside the register is not one");
});

/**
 * The register's own table and no other in the file. Read by the heading it sits under, because
 * the document carries vocabulary tables too, and a reader taking those would compare a word
 * against a recording.
 */
function parseRegisterRows(text: string): RegisterRow[] {
    const rows: RegisterRow[] = [];
    let isInside = false;
    for (const line of text.split("\n")) {
        if (line.startsWith(REGISTER_HEADING)) isInside = true;
        else if (line.startsWith(SECTION_OPENER)) {
            if (isInside) break;
        }
        if (!isInside) continue;
        if (!line.startsWith("| ")) continue;
        const [name, verdict, steps, agreed, granted, taken, short, lost, opened] = parseTableCells(
            line,
        );
        if (opened === undefined) continue;
        if (!isOneOf(TURN_VERDICTS, verdict)) continue;
        rows.push({
            name: name!,
            verdict,
            steps: steps!,
            agreed: agreed!,
            granted: granted!,
            taken: taken!,
            short: short!,
            lost: lost!,
            opened,
        });
    }
    return rows;
}

function formatRegisterKey(registerRow: RegisterRow): string {
    return `${registerRow.name} | ${registerRow.verdict} | ${registerRow.steps} | ${registerRow.agreed} | ${registerRow.granted} | ` +
        `${registerRow.taken} | ${registerRow.short} | ${registerRow.lost} | ${registerRow.opened}`;
}

Deno.test("the register names every recording graded, and no recording that is not", () => {
    const measured = new Set(getGrades().map(formatMeasuredKey));
    const written = new Set(
        parseRegisterRows(Deno.readTextFileSync(REGISTER_PATH)).map(formatRegisterKey),
    );
    assert(written.size > 0, "the register carries rows");
    const unwritten = [...measured].filter((gradeKey) => !written.has(gradeKey)).sort();
    assertEquals(unwritten, [], `${REGISTER_PATH}: a recording is graded that the register omits`);
    const ungraded = [...written].filter((gradeKey) => !measured.has(gradeKey)).sort();
    assertEquals(ungraded, [], `${REGISTER_PATH}: the register names a grade nothing produces`);
});

/** Every recording graded once for every case that reads the whole of them. */
function getGrades(): TurnGrade[] {
    if (gradesHeld === null) gradesHeld = composeTurnGrades(readRecordedFights());
    return gradesHeld;
}

/** The same line off the tree rather than off the document, so the two can be compared as sets. */
function formatMeasuredKey(grade: TurnGrade): string {
    const stretch = grade.stretch;
    const bounded = grade.bounded === 0
        ? [NO_STRETCH, NO_STRETCH]
        : [`${grade.bounded}`, `${grade.exact}`];
    const wider = stretch === null
        ? [NO_STRETCH, NO_STRETCH, NO_STRETCH, NO_STRETCH]
        : [`${stretch.granted}`, `${stretch.taken}`, `${stretch.short}`, `${stretch.lost}`];
    const opened = grade.openedAt === null ? NO_STRETCH : `${grade.openedAt}`;
    return `${grade.name} | ${grade.verdict} | ${[...bounded, ...wider, opened].join(" | ")}`;
}

/**
 * The sharp claim, and the one that is unbeaten: where the game numbered exactly one turn, that
 * turn is charged to the combatant the game names. `elsewhere` is the reading naming the wrong
 * person, a worse failure than miscounting, which is why it is held at zero on its own.
 */
Deno.test("a turn the game numbered on its own goes onto the row the game named", () => {
    let placed = 0;
    for (const grade of getGrades()) {
        assertArrayIncludes(TURN_VERDICTS, [grade.verdict], `${grade.verdict} is a verdict`);
        assert(grade.turns >= 0, `${grade.name} holds no less than no turn`);
        assert(grade.placed <= grade.bounded, `${grade.name}: a boundary placed is one graded`);
        placed += grade.placed;
        assertStrictEquals(grade.elsewhere, 0, `${grade.name}: a turn went onto the wrong row`);
    }
    assertStrictEquals(placed, 633, "the boundaries narrow enough to ask it of, 2026-10-04");
});

/**
 * And the wide claim, which is most of the evidence and is not unbeaten. The totals are pinned
 * with the date they were measured on: a change to what opens a turn moves them, and the register
 * beside this test is where the movement has to be argued for (**W8**).
 */
Deno.test("the count agrees with the numbering at all but three boundaries", () => {
    const total = { bounded: 0, exact: 0, over: 0, under: 0, untold: 0 };
    for (const grade of getGrades()) {
        total.bounded += grade.bounded;
        total.exact += grade.exact;
        total.over += grade.over;
        total.under += grade.under;
        total.untold += grade.untold;
        assertStrictEquals(
            grade.exact + grade.over + grade.under,
            grade.bounded,
            `${grade.name}: every boundary graded came to one of the three`,
        );
    }
    assertStrictEquals(
        total.bounded,
        1335,
        "the boundaries the game numbered and told, 2026-10-04",
    );
    assertStrictEquals(total.exact, 1332, "and the ones the count agreed with, 2026-10-04");
    assertStrictEquals(total.over, 0, "no turn is opened where the game numbered none");
    assertStrictEquals(total.under, 3, "and three the game numbered opened nothing");
    assertStrictEquals(total.untold, 1, "one stretch the game numbered and never narrated");
    assertStrictEquals(TURN_OUTCOMES.length, 3, "the outcomes a count can come to");
    assertStrictEquals(TURN_PLACINGS.length, 2, "and the ones a placing can");
});

/**
 * The refusal, on the one boundary that earns it. The game numbers thirteen turns across it, sends
 * one message for them, and skips 26 of its own message indices, so grading it would charge this
 * reading with turns nobody was told about.
 */
Deno.test("a stretch the game never narrated is counted apart and graded by nothing", () => {
    const boundaries = composeTurnBoundaries(replayRecordedSteps(lookupRecordedFight(UNNARRATED)));
    const untold = boundaries.filter((boundary) => !boundary.isNarrated);
    assertStrictEquals(untold.length, 1, "one stretch of this recording went untold, 2026-09-25");
    const only = untold[0]!;
    assertEquals(
        [only.from, only.to, only.counted],
        [235, 248, 1],
        "the ordinals it spans, and the one message the game sent across them",
    );
    assert(boundaries.every((boundary) => boundary.advance > 0), "a boundary runs forwards");
});

Deno.test("a message index that is no whole count numbers nothing, and a whole one numbers", () => {
    const steps = replayRecordedSteps(lookupRecordedFight(UNNARRATED));
    const restating = (indices: readonly unknown[] | null) =>
        composeTurnBoundaries(steps.map((step, position) => {
            if (position !== 2) return step;
            const update = { ...(step.update as Record<string, unknown>) };
            if (indices === null) delete update[ENVELOPE_KEYS.messagesStated];
            else update[ENVELOPE_KEYS.messagesStated] = indices;
            return { ...step, update };
        }));
    const unnumbered = restating(null);
    assertEquals(restating([3.5, 4, 5, 6]), unnumbered, "a fraction is read as no numbering");
    assertEquals(restating([-3, 4, 5, 6]), unnumbered, "and so is an index before the fight");
    const numbered = restating([3, 4, 5, 6]);
    assertEquals(numbered, composeTurnBoundaries(steps), "while the whole one stated is read");
    assert(
        numbered.filter((boundary) => !boundary.isNarrated).length <
            unnumbered.filter((boundary) => !boundary.isNarrated).length,
        "and it narrates what the payloads after it carry",
    );
});

/**
 * The control. `a01bf11` reports 8 / 3 / 1 over this recording for the reading it deleted, and
 * reproducing it says the reading recovered here is that one rather than a near neighbour. The
 * game numbers this fight once, so nothing else can check it.
 */
Deno.test("the boar recording reproduces the figures the deleted reading left behind", () => {
    const taken = [...tallyRecordedFight(BOAR).statistics.byCombatantId.values()]
        .map((figures) => figures.turnsTaken)
        .filter((turns) => turns > 0)
        .sort((left, right) => right - left);
    assertEquals(taken, [8, 3, 1], "the split the deleted reading reported");
});

/**
 * ⚠️ **The alarm for the one failure `develop ADR 0049` named and could not see.** A lost turn is
 * read by the shape of a sentence, so a world wording the announcement otherwise reads nought for
 * everybody, which is indistinguishable from a fight nobody was stunned in. The protocol's stun
 * keys say nothing in anybody's language, so a stun stated with nothing heard is this reading
 * having stopped working.
 *
 * **It licenses no figure**: a turn goes missing for more reasons than this key, and a red here is
 * a question about that recording, never a licence to bend either figure.
 */
Deno.test("no recording states a stun while reading no lost turn at all", () => {
    // The key reader first, on a sample it must take and one it must refuse: without the second a
    // reader answering true to everything would walk the recordings and find nothing to report.
    assert(isStunKey("+stun"), "the plain key the help names");
    assert(isStunKey("+stun2-d"), "and the element-shaped variant a monster carries");
    assert(!isStunKey("+stunning"), "a key that only opens with those letters is not one");
    assert(!isStunKey("-stun"), "and neither is an end this key never takes");
    const silent: string[] = [];
    let stunned = 0;
    let heard = 0;
    for (const fight of readRecordedFights()) {
        let lost = 0;
        let stuns = 0;
        for (const figures of tallyRecordedFight(fight.path).statistics.byCombatantId.values()) {
            lost += figures.turnsLost;
            for (const [key, count] of figures.procsWhenStriking) {
                if (isStunKey(key)) stuns += count;
            }
        }
        if (lost > 0) heard += 1;
        if (stuns === 0) continue;
        stunned += 1;
        if (lost > 0) continue;
        silent.push(`${fight.path}: ${stuns} stuns and no lost turn read`);
    }
    assertEquals(silent, [], "a stun the protocol states and an announcement nobody heard");
    // Both ways, so a reader that had stopped finding either half cannot pass on the empty list.
    assert(stunned > 0, "some recording states a stun, or the key reader found nothing");
    assert(heard > 0, "and some recording reads a lost turn, or the shape reader found nothing");
    const total = readRecordedFights().length;
    assertStringIncludes(
        parseUnwrappedText(Deno.readTextFileSync(REGISTER_PATH)),
        `${total - heard} of the ${total} recordings are quiet that way`,
        `${REGISTER_PATH}: the fights reading no lost turn, as the tree counts them`,
    );
});

/** Walked rather than matched (C7), and opened at the plus so the letters elsewhere are not one. */
function isStunKey(key: string): boolean {
    if (!key.startsWith(STUN_OPENER)) return false;
    if (key === STUN_OPENER) return true;
    return key.startsWith(`${STUN_OPENER}2`);
}

Deno.test("the cases state a line for every recording, and the heading above them", () => {
    const grades = composeTurnGrades([lookupRecordedFight(BOAR)]);
    const cases = formatCaseReport(grades);
    assertStrictEquals(cases.length, grades.length + 1, "a heading and a line per recording");
    assertStringIncludes(cases[1]!, TURN_VERDICT.inLump, "the boar recording is numbered once");
});

Deno.test("an outcome says which of the three a count came to", () => {
    assertStrictEquals(
        decodeTurnOutcome(1, 1),
        TURN_OUTCOME.exact,
        "one where the game numbered one",
    );
    assertStrictEquals(decodeTurnOutcome(0, 1), TURN_OUTCOME.under, "none where it numbered one");
    assertStrictEquals(decodeTurnOutcome(2, 1), TURN_OUTCOME.over, "two where one passed");
    // Zero is a boundary and so is one (W5), and a wide advance is graded the same way.
    assertStrictEquals(decodeTurnOutcome(13, 13), TURN_OUTCOME.exact, "thirteen where it said so");
    assertStrictEquals(decodeTurnOutcome(12, 13), TURN_OUTCOME.under, "and twelve is one short");
});

Deno.test("a placing is asked only of one turn the game numbered on its own", () => {
    assertStrictEquals(decodeTurnPlacing(1, 1, 1), TURN_PLACING.exact, "the named one's own");
    assertStrictEquals(decodeTurnPlacing(1, 0, 1), TURN_PLACING.elsewhere, "and somebody else's");
    assertStrictEquals(
        decodeTurnPlacing(0, 0, 1),
        null,
        "nothing counted says nothing about whose",
    );
    assertStrictEquals(
        decodeTurnPlacing(2, 1, 1),
        null,
        "two turns say nothing of which was theirs",
    );
    // The condition the recordings cannot show, because nothing in them counts one turn across a
    // wider advance: the queue names who held the **first** of several ordinals.
    assertStrictEquals(
        decodeTurnPlacing(1, 1, 3),
        null,
        "one turn across three is placed by nothing",
    );
    assertStrictEquals(decodeTurnPlacing(1, 0, 2), null, "and so is one across two");
});

Deno.test("a verdict says what the steps under it came to", () => {
    assertStrictEquals(calculateTurnVerdict([]), TURN_VERDICT.inLump, "nothing graded");
    assertStrictEquals(
        calculateTurnVerdict([TURN_OUTCOME.exact]),
        TURN_VERDICT.always,
        "one, agreed",
    );
    const mixed = [TURN_OUTCOME.exact, TURN_OUTCOME.over];
    assertStrictEquals(calculateTurnVerdict(mixed), TURN_VERDICT.sometimes, "one of each");
    assertStrictEquals(
        calculateTurnVerdict([TURN_OUTCOME.under]),
        TURN_VERDICT.never,
        "none agreed",
    );
});

/**
 * The shortfall is never negative, which is the half the register cannot say by itself: a positive
 * one is a turn granted and spent on nothing, which the game announces; a negative one would be a
 * turn counted that the game never numbered, and there is no such thing to count.
 */
Deno.test("no recording counts a turn the game did not grant", () => {
    let stretches = 0;
    for (const grade of getGrades()) {
        const stretch = grade.stretch;
        if (stretch === null) continue;
        stretches += 1;
        assertStrictEquals(
            stretch.short,
            stretch.granted - stretch.taken,
            `${grade.name}: the shortfall is the difference it says it is`,
        );
        assert(stretch.short >= 0, `${grade.name}: more turns counted than the game granted`);
        assert(stretch.lost >= 0, `${grade.name}: a turn was unlost`);
        assert(stretch.lost <= stretch.granted, `${grade.name}: more lost than the game granted`);
        assert(stretch.taken > 0, `${grade.name}: a numbered stretch was acted in`);
    }
    assert(stretches > 0, "the recordings state a stretch to measure over");
});

/**
 * ⚠️ **The register's prose carried the same measurement as the guard, and the two drifted**, so
 * the figures are composed here and the document is asked to carry them word for word (V5).
 */
Deno.test("the sentences summing the register carry the figures the tree produces", () => {
    const total = { bounded: 0, exact: 0, short: 0, lost: 0, asked: 0, level: 0 };
    for (const grade of getGrades()) {
        total.bounded += grade.bounded;
        total.exact += grade.exact;
        const stretch = grade.stretch;
        if (stretch === null) continue;
        total.asked += 1;
        total.short += stretch.short;
        total.lost += stretch.lost;
        if (stretch.short === stretch.lost) total.level += 1;
    }
    assert(total.asked > 0, "there are recordings the whole-fight reading can be asked of");
    assert(total.level <= total.asked, "no more agree than were asked");
    const register = parseUnwrappedText(Deno.readTextFileSync(REGISTER_PATH));
    assertStringIncludes(
        register,
        `${total.exact} of the ${total.bounded} graded agree`,
        `${REGISTER_PATH}: the boundaries that agree, as the tree counts them`,
    );
    assertStringIncludes(
        register,
        `the ordinal says ${total.short} turns went missing where the game announces ${total.lost}`,
        `${REGISTER_PATH}: the two columns, summed`,
    );
    assertStringIncludes(
        register,
        `exact on ${total.level} of the ${total.asked} recordings that can be asked`,
        `${REGISTER_PATH}: how many of them meet`,
    );
    const opened = getGrades().flatMap((grade) => grade.openedAt === null ? [] : [grade.openedAt]);
    const late = opened.filter((ordinal) => ordinal > 1);
    assertStringIncludes(
        register,
        `${late.length} of the ${opened.length} recordings the game numbered open on an ordinal ` +
            `past 1, as far as ${Math.max(...opened)}`,
        `${REGISTER_PATH}: how many recordings miss turns before the first ordinal, and how many`,
    );
});

/**
 * The label is the whole of what tells a reader **which** turns are counted, so it is held against
 * the document that argues for it: this register measures the gap between the turns a combatant
 * took and the turns the game granted them, and names the label that gap justifies.
 */
Deno.test("the card's turn labels are the ones this register argues for", () => {
    const register = Deno.readTextFileSync(REGISTER_PATH);
    assertStringIncludes(
        register,
        `\`${CARD_WORDS.turns}\``,
        `${REGISTER_PATH}: the label the card draws is the one the register names`,
    );
    // ⚠️ **Both, and the backticks make it two checks rather than one.** The longer label opens
    // with the shorter, so a register carrying only the longer would satisfy a bare search for the
    // shorter, and the card draws each on a different fight (`develop ADR 0110`).
    assertStringIncludes(
        register,
        `\`${CARD_WORDS.turnsWithLost}\``,
        `${REGISTER_PATH}: the label a fight with a lost turn draws is named as well`,
    );
});

Deno.test("the command line takes its flag and recordings, and refuses a misspelt flag", () => {
    const flagged = parseCommandLine(COMMAND_LINE, ["--cases"]);
    assert(!(flagged instanceof CommandLineError), "the flag alone is understood");
    assertStrictEquals(hasCommandFlag(flagged, "cases"), true, "and read as given");
    assertEquals(flagged.operands, [], "with no recording named");
    const named = parseCommandLine(COMMAND_LINE, [BOAR]);
    assert(!(named instanceof CommandLineError), "a recording alone is understood");
    assertStrictEquals(hasCommandFlag(named, "cases"), false, "with the flag not given");
    assertEquals(named.operands, [BOAR], "and the path as named");
    const misspelt = parseCommandLine(COMMAND_LINE, ["--case", BOAR]);
    assertInstanceOf(misspelt, CommandLineError, "a misspelt flag is refused");
    assertStringIncludes(misspelt.message, "--case is not a flag this reads");
});

Deno.test("a command line names recordings up to their bound, and is refused one past it", () => {
    const naming = (count: number) => Array.from({ length: count }, () => BOAR);
    const atBound = parseCommandLine(COMMAND_LINE, naming(RECORDINGS_MAXIMUM));
    assert(!(atBound instanceof CommandLineError), "every path, at the bound");
    assertStrictEquals(atBound.operands.length, RECORDINGS_MAXIMUM, "each one kept");
    assertInstanceOf(
        parseCommandLine(COMMAND_LINE, naming(RECORDINGS_MAXIMUM + 1)),
        CommandLineError,
        "one past it",
    );
});
