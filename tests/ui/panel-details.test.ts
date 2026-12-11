/**
 * What the details window of a kept fight shows (ADR 0058), presented over a recording whose
 * reader the game stated cooldowns for: every tab draws, the side chosen narrows who is drawn,
 * the reader's own track is the one opened first, a pinned turn is what the inspector says, and an
 * inspector target written on a mark reads back as itself.
 */

import {
    assert,
    assertArrayIncludes,
    assertEquals,
    assertExists,
    assertStrictEquals,
    assertStringIncludes,
} from "@std/assert";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { COURSE_FIGURE, type CourseFigure } from "#/src/core/fight-statistics.ts";
import { COOLDOWN_SOURCE, indexCooldownsBySkillId, TURN_KIND } from "#/src/core/fight-turns.ts";
import type { KeptFightState } from "#/src/runtime/fight-state.ts";
import {
    type DetailsWalk,
    presentDetailsRanking,
    replayDetailsStatistics,
    replayDetailsWalk,
} from "#/src/runtime/panel-frame.ts";
import {
    COURSE_SHAPE,
    COURSE_SHAPES,
    DETAILS_MARK,
    DETAILS_TAB,
    DETAILS_TABS,
    type DetailsBlock,
    type DetailsChoice,
    type DetailsContent,
    type DetailsFight,
    DRILL_NONE,
    DRILL_STEP,
    type DrillStep,
    encodeDrillStep,
    encodeFiringFilter,
    encodeInspected,
    FIRING_END,
    type FiringEnd,
    type FiringScope,
    INSPECTED,
    type Inspected,
    LEGEND_KIND,
    parseDrillStep,
    parseFiringFilter,
    parseInspected,
    presentDetails,
    ROW_SIZE,
    TURN_GLYPH,
    TURN_PART_TONE,
    type TurnPartTone,
} from "#/src/ui/panel-details.ts";
import { type Colour, SIGNAL } from "#/src/ui/panel-palette.ts";
import {
    NOTHING_SUSPECT,
    presentOpenedLevel,
    presentScreen,
    UNNAMED_END,
} from "#/src/ui/panel-content.ts";
import {
    getWordsForHalfNamedCut,
    getWordsForUnnamedRow,
    OPENED_PART,
    PANEL_METRIC,
    SCREEN_ORDER,
    SIDE_CHOICE,
} from "#/src/ui/panel-screen.ts";
import {
    DETAILS_NOTES,
    DETAILS_WORDS,
    formatFigure,
    getWordsForNothing,
    GIVEN_STATUS_WORDS,
    LOST_CAUSE_WORDS,
} from "#/src/ui/panel-words.ts";
import { readRecordingFile, replayRecordedMaterial } from "#/tools/recorded-material.ts";

interface DetailsMaterial {
    fight: DetailsFight;
    reading: KeptFightState;
    walk: DetailsWalk;
}

const AMAIMON = "captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json";
/** The preview's landing fight, where a side's heal stood in the turn before its cast. */
const AMAIMON_LANDING = "captures/2026-09-11-luvia-grupa-vs-amaimon-Cl9U89Zr-0.15.0.json";
const SIDE_HEAL_SKILL = "Zdrowa atmosfera";
/** An earlier Amaimon, one of whose people carries no status for the whole fight. */
const AMAIMON_EARLY = "captures/2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0.json";
/** The one recording a turn of which repeats an item: two blows alike in its 226th. */
const DRAUGR = "captures/2026-08-26-luvia-grupa-vs-draugr-53XkBRxF-0.8.1.json";
const HILDUR = "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json";
const DUEL = "captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json";
const TABLES = {
    cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
    statusNames: FROZEN_STATUS_BITS.bits,
};
const OPENED: DetailsChoice = {
    openedAt: 1,
    tab: DETAILS_TAB.overview,
    side: SIDE_CHOICE.everyone,
    turnIndex: null,
    inspected: null,
    combatantId: null,
    skillName: null,
    figure: COURSE_FIGURE.damageDealt,
    courseShape: COURSE_SHAPE.turns,
    isSplit: false,
    giverScope: SIDE_CHOICE.everyone,
    receiverScope: SIDE_CHOICE.everyone,
    isOnOptions: false,
    drill: DRILL_NONE,
};
const RANKING: DetailsChoice = { ...OPENED, tab: DETAILS_TAB.ranking };

Deno.test("every tab draws a block, and says nothing a reader should never read", () => {
    const fight = readDetailsFight(AMAIMON);
    for (const tab of DETAILS_TABS) {
        const details = presentDetails(fight, { ...OPENED, tab });
        assert(details.blocks.length > 0, `${tab}: a tab draws something`);
        assertStrictEquals(
            details.tabs.filter((control) => control.isChosen).length,
            1,
            `${tab}: one tab is the chosen one`,
        );
        const said = JSON.stringify(details);
        for (const never of ["undefined", "NaN", "[object"]) {
            assert(!said.includes(never), `${tab}: says ${never}`);
        }
    }
});

function readDetailsFight(path: string): DetailsFight {
    return readDetailsMaterial(path).fight;
}

/** A recording replayed and walked, with what the runtime tallies the ranking tab from. */
function readDetailsMaterial(path: string): DetailsMaterial {
    const [replayed] = replayRecordedMaterial({
        material: path,
        fights: [readRecordingFile(path)],
    });
    assertExists(replayed, "the recording replays");
    const reading = replayed.reading;
    const walk = replayDetailsWalk(reading, TABLES);
    const fight = {
        view: reading.view,
        statistics: reading.figures.statistics,
        fightTurns: walk.fightTurns,
        course: walk.course,
        turnDetails: walk.turnDetails,
        statusNames: TABLES.statusNames,
        heading: "",
        ranking: null,
    };
    return { fight, reading, walk };
}

Deno.test("the overview draws one course row a person shown, and the side narrows them", () => {
    const fight = readDetailsFight(AMAIMON);
    const readerSide = fight.view.readerSide;
    assert(readerSide !== null, "the recording states the reader's side");
    const sides = new Map([...fight.view.roster.byId.values()].map((person) => [
        person.name,
        person.side,
    ]));
    const courseRows = (side: DetailsChoice["side"]) => {
        const blocks = presentDetails(fight, { ...OPENED, side }).blocks;
        const course = blocks.find((block) => block.title === DETAILS_WORDS.courseHeading);
        assertExists(course?.chart, "the overview draws the course");
        return course.chart.rows.map((row) => row.label);
    };
    assertStrictEquals(courseRows(SIDE_CHOICE.everyone).length, sides.size, "everyone");
    const ours = courseRows(SIDE_CHOICE.reader);
    const theirs = courseRows(SIDE_CHOICE.opposing);
    assert(ours.length > 0, "the reader's side has somebody");
    assert(theirs.length > 0, "and so has the other");
    assertStrictEquals(ours.length + theirs.length, sides.size, "the two sides are everyone");
    assert(ours.every((name) => sides.get(name) === readerSide), "ours are the reader's");
    assert(theirs.every((name) => sides.get(name) !== readerSide), "theirs are not");
});

Deno.test("the person tab opens on the reader, whose track the game's statements set", () => {
    const fight = readDetailsFight(AMAIMON);
    const stated = fight.fightTurns.cooldownLanes.filter((lane) => lane.statementsRead > 0);
    const readerIds = new Set(stated.map((lane) => lane.combatantId));
    assertStrictEquals(readerIds.size, 1, "the game states one person's cooldowns, the reader's");
    const [readerId] = readerIds;
    const details = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.person });
    const [block] = details.blocks;
    assertExists(block, "the tab draws its block");
    const chosen = block.choosers.flatMap((chooser) => chooser.controls)
        .filter((control) => control.isChosen);
    assertEquals(chosen.map((control) => control.stated), [`${readerId}`], "the reader first");
    assertStrictEquals(block.note, DETAILS_NOTES.statedTrack, "and says the game set it");
    const readerLabels = block.chart?.rows.map((row) => row.label) ?? [];
    assertArrayIncludes(readerLabels, [DETAILS_WORDS.gameStated], "with a row of where it did");
    assert(
        stated.some((lane) => lane.source === COOLDOWN_SOURCE.game),
        "where the game's statement stood for the table",
    );
    const elsewhereLane = fight.fightTurns.cooldownLanes.find((lane) =>
        lane.combatantId !== readerId
    );
    assertExists(elsewhereLane, "somebody else used a skill");
    const elsewhere = presentDetails(fight, {
        ...OPENED,
        tab: DETAILS_TAB.person,
        combatantId: elsewhereLane.combatantId,
    });
    assertStrictEquals(elsewhere.blocks[0]?.note, DETAILS_NOTES.computedTrack, "anyone else's");
    const elsewhereLabels = elsewhere.blocks[0]?.chart?.rows.map((row) => row.label) ?? [];
    assert(elsewhereLabels.length > 0, "is drawn");
    assert(!elsewhereLabels.includes(DETAILS_WORDS.gameStated), "with nothing the game stated");
});

Deno.test("a pinned turn is what the inspector says, and every turn has its line", () => {
    const fight = readDetailsFight(AMAIMON);
    const turnCount = fight.fightTurns.turns.length;
    const idle = presentDetails(fight, OPENED);
    assertStrictEquals(idle.readouts.size, turnCount, "a line for every turn");
    assertStrictEquals(idle.inspector.kind, DETAILS_WORDS.inspectPerson, "unpinned, a person");
    // **W5**: the first turn and the last both pin, and the inspector names each.
    for (const turnIndex of [0, turnCount - 1]) {
        const pinned = presentDetails(fight, { ...OPENED, turnIndex });
        assertStrictEquals(pinned.inspector.kind, DETAILS_WORDS.inspectTurn, `#${turnIndex + 1}`);
        assert(pinned.inspector.title.startsWith(`#${turnIndex + 1} `), "named by its place");
        assert(
            pinned.readouts.get(turnIndex)?.includes(DETAILS_WORDS.pinned) === true,
            "and its line says it is pinned",
        );
    }
    for (const tab of DETAILS_TABS) {
        const line = presentDetails(fight, { ...OPENED, tab, turnIndex: 0 }).turnLine;
        assertStrictEquals(line.chart?.pinnedColumn, 0, `${tab}: the line marks the pinned column`);
    }
});

Deno.test("an inspector target written on a mark reads back as itself, and nothing else does", () => {
    const targets: Inspected[] = [
        { kind: INSPECTED.person, combatantId: 0 },
        { kind: INSPECTED.person, combatantId: -12 },
        { kind: INSPECTED.skill, skillName: "Cios: z dwóch stron" },
        { kind: INSPECTED.status, combatantId: 7, bit: 6, ownTurn: 1 },
        { kind: INSPECTED.cooldown, combatantId: 7, ownTurn: 3, skillName: "A: B: C" },
        { kind: INSPECTED.firing, firingKind: "-legbon_glare" },
    ];
    for (const target of targets) {
        assertEquals(parseInspected(encodeInspected(target)), target, encodeInspected(target));
    }
    for (
        const stray of [
            "",
            "skill",
            "skill:",
            "person:",
            "person:x",
            "status:1:2",
            "seat:1",
            "firing:",
        ]
    ) {
        assertStrictEquals(parseInspected(stray), null, `"${stray}"`);
    }
});

Deno.test("the ranking after the last turn is the fight's own figures, row by row", () => {
    const material = readDetailsMaterial(AMAIMON);
    const fight = material.fight;
    const ranked = [
        COURSE_FIGURE.damageDealt,
        COURSE_FIGURE.damageTaken,
        COURSE_FIGURE.healthGiven,
        COURSE_FIGURE.healthRestored,
    ] as const;
    const table = presentRanked(material, RANKING).blocks[0]?.table;
    assertExists(table, "the ranking draws a table");
    assertEquals(table.columns.map((column) => column.figure), [...ranked]);
    let people = 0;
    for (const row of table.rows) {
        if (row.isHeading) continue;
        if (row.isHalfNamed) continue;
        const inspected = parseInspected(row.inspect ?? "");
        assert(inspected?.kind === INSPECTED.person, "a person's row inspects the person");
        const figures = fight.statistics.byCombatantId.get(inspected.combatantId);
        for (const [column, figure] of ranked.entries()) {
            assertStrictEquals(
                row.cells[column]?.figure,
                formatFigure(figures?.[figure] ?? 0),
                `${row.label}: ${figure}`,
            );
        }
        people += 1;
    }
    assertStrictEquals(people, fight.view.roster.byId.size, "everybody is ranked");
});

/** The window over the ranking tab as the frame reads it: tallied after the turn pinned. */
function presentRanked(material: DetailsMaterial, choice: DetailsChoice): DetailsContent {
    const statistics = replayDetailsStatistics(material.reading, material.walk, choice.turnIndex);
    const ranking = presentDetailsRanking(statistics, material.reading.view, choice);
    return presentDetails({ ...material.fight, ranking }, choice);
}

Deno.test("a turn's ranking adds what the turn dealt to whoever took it, and sorts by the figure", () => {
    const material = readDetailsMaterial(AMAIMON);
    const fight = material.fight;
    // **W5**: the first turn, which holds whatever came before it, and the one after it.
    for (const turnIndex of [0, 1]) {
        const turn = fight.fightTurns.turns[turnIndex];
        assertExists(turn, "the fight has its first turns");
        const table = presentRanked(material, { ...RANKING, turnIndex }).blocks[0]?.table;
        const taker = table?.rows.find((row) =>
            row.inspect ===
                encodeInspected({ kind: INSPECTED.person, combatantId: turn.combatantId })
        );
        assertExists(taker, "the turn's taker is ranked");
        const said = taker.cells[0]?.added ?? "";
        assertStrictEquals(said, turn.damageDealt > 0 ? `+${formatFigure(turn.damageDealt)}` : "");
    }
    const sorted = presentRanked(material, { ...RANKING, figure: COURSE_FIGURE.damageTaken });
    const table = sorted.blocks[0]?.table;
    assertExists(table, "the ranking draws a table");
    assertStrictEquals(table.columns.find((column) => column.isChosen)?.figure, "damageTaken");
});

Deno.test("the side chosen narrows the ranking, the line and the course to its people", () => {
    const fight = readDetailsFight(AMAIMON);
    const readerSide = fight.view.readerSide;
    assert(readerSide !== null, "the recording names its reader's side");
    for (const tab of [DETAILS_TAB.ranking, DETAILS_TAB.course]) {
        const everyone = presentDetails(fight, { ...OPENED, tab });
        const ours = presentDetails(fight, { ...OPENED, tab, side: SIDE_CHOICE.reader });
        assertStrictEquals(everyone.turnLine.chart?.rows.length, 3, `${tab}: two sides and steps`);
        assertStrictEquals(ours.turnLine.chart?.rows.length, 2, `${tab}: one side and steps`);
        const everyoneRows = everyone.blocks[0]?.chart?.rows ?? everyone.blocks[0]?.table?.rows;
        const ourRows = ours.blocks[0]?.chart?.rows ?? ours.blocks[0]?.table?.rows;
        assert((ourRows?.length ?? 0) < (everyoneRows?.length ?? 0), `${tab}: fewer rows`);
    }
    const table = presentDetails(fight, { ...RANKING, side: SIDE_CHOICE.reader }).blocks[0]?.table;
    for (const row of table?.rows ?? []) {
        assert(!row.isHeading, "one side shown needs no side's heading");
        if (row.isHalfNamed) continue;
        const inspected = parseInspected(row.inspect ?? "");
        assert(inspected?.kind === INSPECTED.person, "every row is a person");
        const side = fight.view.roster.byId.get(inspected.combatantId)?.side;
        assertStrictEquals(side, readerSide, `${row.label} is on the reader's side`);
    }
});

Deno.test("every turn of a duel pins, and the line steps from it to the next", () => {
    const fight = readDetailsFight(DUEL);
    const lastIndex = fight.fightTurns.turns.length - 1;
    assertStrictEquals(lastIndex, 42, "the duel takes 43 turns");
    for (let turnIndex = 0; turnIndex <= lastIndex; turnIndex += 1) {
        const line = presentDetails(fight, { ...OPENED, turnIndex }).turnLine;
        assert(line.title.startsWith(`${DETAILS_WORDS.afterTurn} #${turnIndex + 1}`), "said");
        const stepper = line.controls.find((control) => control.label === DETAILS_WORDS.next);
        assertStrictEquals(
            stepper?.stated,
            `${Math.min(lastIndex, turnIndex + 1)}`,
            "and steps on",
        );
    }
    const end = presentDetails(fight, RANKING).turnLine;
    assert(end.title.endsWith(DETAILS_WORDS.fightEnd), "unpinned, the line stands at the end");
});

Deno.test("the course draws each figure against its tallest, and ranks the inspector by each", () => {
    const fight = readDetailsFight(AMAIMON);
    const sideShapes = COURSE_SHAPES.filter((courseShape) => courseShape !== COURSE_SHAPE.people);
    assertStrictEquals(sideShapes.length, 2, "two shapes draw a row a side");
    for (const courseShape of sideShapes) {
        const details = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.course, courseShape });
        const rows = details.blocks[0]?.chart?.rows ?? [];
        const dealt = rows.filter((row) =>
            row.figure === COURSE_FIGURE.damageDealt && !row.isHeading
        );
        assertStrictEquals(dealt.length, 2, `${courseShape}: a row a side`);
        const heights = dealt.flatMap((row) => row.marks.map((mark) => mark.heightPercent ?? 0));
        assertStrictEquals(Math.max(...heights), 100, `${courseShape}: the tallest is whole`);
        assert(heights.every((height) => height > 0), `${courseShape}: no band stands for nothing`);
        const figured = details.inspector.sections.filter((section) => section.figure !== null);
        assertStrictEquals(figured.length, 6, `${courseShape}: a ranking a figure drawn`);
    }
    const ranking = presentDetails(fight, RANKING);
    assert(
        ranking.inspector.sections[0]?.heading.startsWith(DETAILS_WORDS.lifeAfter) === true,
        "the ranking's inspector says everybody's health after the turn first",
    );
});

Deno.test("each person's figure is a line of their own, and the list under it ranks them", () => {
    const fight = readDetailsFight(AMAIMON);
    const turnCount = fight.fightTurns.turns.length;
    const readerSide = fight.view.readerSide;
    assertExists(readerSide, "the recording names the reader's side");
    for (const figure of [COURSE_FIGURE.damageDealt, COURSE_FIGURE.damageTaken]) {
        const choice: DetailsChoice = {
            ...OPENED,
            tab: DETAILS_TAB.course,
            courseShape: COURSE_SHAPE.people,
            figure,
        };
        const details = presentDetails(fight, choice);
        const block = details.blocks[0];
        const rankings = details.inspector.sections.filter((section) => section.figure !== null);
        assertStrictEquals(rankings.length, 0, `${figure}: the list is the one ranking`);
        const rows = block?.chart?.rows ?? [];
        assertStrictEquals(rows.length, 1, `${figure}: one plot for everybody`);
        const lines = rows[0]?.lines ?? [];
        assertStrictEquals(rows[0]?.figure, figure, `${figure}: the plot is the figure chosen`);
        assertStrictEquals(lines.length, block?.list.length, `${figure}: a line a person listed`);
        assert(lines.length > 2, `${figure}: more people than sides`);
        for (const line of lines) {
            assertStrictEquals(line.heightsPercent.length, turnCount, "a point a turn");
            const side = fight.view.roster.byId.get(line.combatantId)?.side;
            assertStrictEquals(line.isBroken, side !== readerSide, "the other side is broken");
        }
        const heights = lines.flatMap((line) => line.heightsPercent);
        assertStrictEquals(Math.max(...heights), 100, `${figure}: the highest reaches the top`);
        assert(heights.every((height) => height >= 0), `${figure}: no line runs under nothing`);
        // A figure is grouped by a space the words module chooses, so its digits are what is read.
        const totals = (block?.list ?? []).map((row) =>
            Number(
                [...row.amount].filter((character) => character >= "0" && character <= "9")
                    .join(""),
            )
        );
        assert(totals.some((total) => total > 0), `${figure}: somebody stood above nothing`);
        const ranked = [...totals].sort((left, right) => right - left);
        assertEquals(totals, ranked, `${figure}: the list ranks by where each stood`);
    }
});

Deno.test("the line jumps either way to a fall and to a lost turn, worded as its steps are", () => {
    const fight = readDetailsFight(AMAIMON);
    const deaths = [...fight.fightTurns.deathTurnIndexByCombatantId.values()]
        .sort((left, right) => left - right);
    const losses = [...fight.fightTurns.turns.keys()]
        .filter((turnIndex) => fight.fightTurns.turns[turnIndex]?.kind === TURN_KIND.lost);
    const jumps = [[DETAILS_WORDS.death, deaths], [DETAILS_WORDS.lost, losses]] as const;
    for (const [word, turnIndexes] of jumps) {
        // Two apart at least, so a turn stands between them to pin.
        const spacedIndex = turnIndexes.findIndex((turnIndex, index) =>
            (turnIndexes[index + 1] ?? turnIndex) - turnIndex > 1
        );
        const before = turnIndexes[spacedIndex];
        const after = turnIndexes[spacedIndex + 1];
        assertExists(before, `${word}: the recording holds one`);
        assertExists(after, `${word}: and a later one`);
        const pinned = presentDetails(fight, { ...RANKING, turnIndex: before + 1 }).turnLine;
        const backward = pinned.controls.filter((control) =>
            control.label.startsWith(`${DETAILS_WORDS.previous} ${word} #`)
        );
        const forward = pinned.controls.filter((control) =>
            control.label.endsWith(` ${DETAILS_WORDS.next}`)
        ).filter((control) => control.label.startsWith(`${word} #`));
        assertStrictEquals(backward[0]?.stated, `${before}`, `${word}: back to the one passed`);
        assertStrictEquals(forward[0]?.stated, `${after}`, `${word}: on to the next`);
        assertStrictEquals(backward[0]?.label, `${DETAILS_WORDS.previous} ${word} #${before + 1}`);
        assertStrictEquals(forward[0]?.label, `${word} #${after + 1} ${DETAILS_WORDS.next}`);
    }
});

Deno.test("no mark is inked in a signal about a figure or the panel, and the key looks as its marks do", () => {
    const fight = readDetailsFight(AMAIMON);
    const signals: readonly Colour[] = [SIGNAL.caveat, SIGNAL.defect, SIGNAL.suspect];
    for (const tab of DETAILS_TABS) {
        const details = presentDetails(fight, { ...OPENED, tab });
        for (const block of [details.turnLine, ...details.blocks]) {
            const marks = (block.chart?.rows ?? []).flatMap((row) => row.marks);
            for (const mark of marks) {
                assert(!signals.includes(mark.colour ?? SIGNAL.ours), `${tab}: ${mark.tone}`);
            }
            for (const legendEntry of block.legend.flatMap((group) => group.entries)) {
                if (legendEntry.kind !== LEGEND_KIND.mark) continue;
                const drawn = marks.find((mark) =>
                    mark.shape === legendEntry.shape &&
                    mark.tone === legendEntry.tone &&
                    mark.colour !== null
                );
                assertStrictEquals(
                    legendEntry.colour,
                    drawn?.colour ?? null,
                    `${tab}: ${legendEntry.label} in the ink of its first mark`,
                );
            }
        }
    }
    const line = presentDetails(fight, RANKING).turnLine;
    const coloured = line.legend.flatMap((group) => group.entries).filter((legendEntry) =>
        legendEntry.kind === LEGEND_KIND.mark ? legendEntry.colour !== null : false
    );
    assert(coloured.length > 2, "the turn line's key stands in its takers' inks");
    const steps = line.chart?.rows.at(-1);
    assertStrictEquals(steps?.label, DETAILS_WORDS.steps, "the game's steps close the line");
    assertStrictEquals(steps?.size, ROW_SIZE.thin, "as a strip");
});

Deno.test("every sign a block draws is keyed in its block, and the key names nothing not drawn", () => {
    // Amaimon's turn line keys the pin; the landing fight wounds somebody, which Amaimon's does
    // not; and in the earlier one somebody carries no status.
    let unstatused = 0;
    for (const path of [AMAIMON, AMAIMON_LANDING, AMAIMON_EARLY]) {
        unstatused += expectFightKeyed(readDetailsMaterial(path));
    }
    assert(unstatused > 0, "somebody carries no status, so the run's absence is checked");
});

/**
 * Fails unless every tab of a fight, in every shape and on every side, keys what it draws; answers
 * how many of its people carry no status.
 */
function expectFightKeyed(material: DetailsMaterial): number {
    const fight = material.fight;
    const pinnedIndex = Math.floor(fight.fightTurns.turns.length / 2);
    const skillName = fight.fightTurns.cooldownLanes[0]?.skillName ?? null;
    assertExists(skillName, "the fight has a skill with a cooldown, to open onto its users");
    const sides = new Set([...fight.view.roster.byId.values()].map((combatant) => combatant.side));
    const choices: DetailsChoice[] = [];
    for (const tab of DETAILS_TABS) {
        for (const turnIndex of [null, pinnedIndex]) choices.push({ ...OPENED, tab, turnIndex });
    }
    for (const courseShape of COURSE_SHAPES) {
        choices.push({ ...OPENED, tab: DETAILS_TAB.course, courseShape });
    }
    choices.push({ ...OPENED, tab: DETAILS_TAB.skills, skillName });
    for (const combatant of fight.view.roster.byId.values()) {
        if (!sides.delete(combatant.side)) continue;
        choices.push({ ...OPENED, tab: DETAILS_TAB.person, combatantId: combatant.id });
    }
    // A person's key runs under the statuses only where a status stood on them: a skill turn's
    // band is a standing status's swatch, so a run keyed by the swatch alone would name both.
    let unstatused = 0;
    for (const combatant of fight.view.roster.byId.values()) {
        const choice = { ...OPENED, tab: DETAILS_TAB.person, combatantId: combatant.id };
        const headings = presentDetails(fight, choice).blocks[0]?.legend.map((group) =>
            group.heading
        );
        const hasStatuses = fight.fightTurns.statusLanes.some((lane) =>
            lane.combatantId === combatant.id
        );
        if (!hasStatuses) unstatused += 1;
        assertStrictEquals(
            headings?.includes(DETAILS_WORDS.keyStatuses),
            hasStatuses,
            `${combatant.id}: the statuses are keyed where they stand`,
        );
    }
    let keyed = 0;
    for (const choice of choices) {
        const details = choice.tab === DETAILS_TAB.ranking
            ? presentRanked(material, choice)
            : presentDetails(fight, choice);
        for (const block of [details.turnLine, ...details.blocks]) {
            keyed += expectBlockKeyed(block, `${choice.tab} ${choice.courseShape}`);
        }
    }
    assert(keyed > choices.length, "the blocks draw signs to key");
    const line = presentDetails(fight, { ...OPENED, turnIndex: pinnedIndex }).turnLine.legend;
    const pins = line.flatMap((group) => group.entries).filter((legendEntry) =>
        legendEntry.kind === LEGEND_KIND.pin
    );
    assertStrictEquals(pins.length, 1, "a pinned turn's line keys its pin");
    const unpinned = presentDetails(fight, OPENED).turnLine.legend;
    assert(
        !unpinned.flatMap((group) => group.entries).some((legendEntry) =>
            legendEntry.kind === LEGEND_KIND.pin
        ),
        "and with nothing pinned there is no pin to key",
    );
    return unstatused;
}

/**
 * Fails unless every mark, line and sign a block draws has its entry in the block's key, every
 * mark the key names is drawn, and no subtitle keys a sign itself; answers the signs it checked.
 */
function expectBlockKeyed(block: DetailsBlock, context: string): number {
    const entries = block.legend.flatMap((group) => group.entries);
    const rows = block.chart?.rows ?? [];
    const marks = rows.flatMap((row) => row.marks);
    for (const mark of marks) {
        const isKeyed = entries.some((legendEntry) =>
            legendEntry.kind === LEGEND_KIND.mark
                ? legendEntry.shape === mark.shape && legendEntry.tone === mark.tone
                : false
        );
        assert(isKeyed, `${context}: a ${mark.tone} ${mark.shape} on "${block.title}" is keyed`);
    }
    for (const legendEntry of entries) {
        if (legendEntry.kind !== LEGEND_KIND.mark) continue;
        const isDrawn = marks.some((mark) =>
            mark.shape === legendEntry.shape && mark.tone === legendEntry.tone
        );
        assert(isDrawn, `${context}: "${legendEntry.label}" is keyed only where it is drawn`);
    }
    for (const chartLine of rows.flatMap((row) => row.lines)) {
        const isKeyed = entries.some((legendEntry) =>
            legendEntry.kind === LEGEND_KIND.line
                ? legendEntry.isBroken === chartLine.isBroken
                : false
        );
        assert(isKeyed, `${context}: a line broken ${chartLine.isBroken} is keyed`);
    }
    const texts = [
        ...block.turnLog.flatMap((row) => row.parts.map((turnPart) => turnPart.text)),
        ...(block.table?.rows ?? []).flatMap((row) => [
            row.label,
            ...row.cells.map((cell) => cell.added),
        ]),
        ...block.list.map((row) => row.tag),
    ];
    const glyphs = entries.flatMap((legendEntry) =>
        legendEntry.kind === LEGEND_KIND.glyph ? [legendEntry.glyph] : []
    );
    let signs = marks.length;
    for (const glyph of Object.values(TURN_GLYPH)) {
        assert(!block.subtitle.includes(glyph), `${context}: "${block.title}" keys ${glyph} once`);
        if (!texts.some((text) => text.includes(glyph))) continue;
        assertArrayIncludes(glyphs, [glyph], `${context}: ${glyph} on "${block.title}" is keyed`);
        signs += 1;
    }
    if (block.turnLog.some((row) => row.isLost)) {
        const isKeyed = entries.some((legendEntry) =>
            legendEntry.kind === LEGEND_KIND.glyph
                ? legendEntry.label === DETAILS_WORDS.turnLost
                : false
        );
        assert(isKeyed, `${context}: the log keys a lost turn's row`);
    }
    return signs;
}

Deno.test("the course alone pins the turn under the pointer, in each of its shapes", () => {
    const fight = readDetailsFight(AMAIMON);
    for (const tab of DETAILS_TABS) {
        for (const courseShape of COURSE_SHAPES) {
            const details = presentDetails(fight, { ...OPENED, tab, courseShape });
            assert(
                !details.turnLine.chart?.doesFollowPointer,
                `${tab}: the line waits for a press`,
            );
            for (const block of details.blocks) {
                const isFollowing = block.chart?.doesFollowPointer ?? false;
                assertStrictEquals(
                    isFollowing,
                    tab === DETAILS_TAB.course,
                    `${tab}: ${courseShape}`,
                );
            }
        }
    }
});

Deno.test("a person is chosen under their side's word, a line a side", () => {
    const fight = readDetailsFight(AMAIMON);
    const tab = DETAILS_TAB.person;
    const choosers = presentDetails(fight, { ...OPENED, tab }).blocks[0]?.choosers ?? [];
    assertStrictEquals(choosers.length, 2, "a line a side");
    for (const chooser of choosers) {
        const sides = new Set(
            chooser.controls.map((control) =>
                fight.view.roster.byId.get(Number(control.stated))?.side
            ),
        );
        assertStrictEquals(sides.size, 1, `${chooser.label} holds one side`);
    }
    const ours = presentDetails(fight, { ...OPENED, tab, side: SIDE_CHOICE.reader });
    assertStrictEquals(ours.blocks[0]?.choosers.length, 1, "one side shown, one line");
});

Deno.test("the log holds every turn of the fight, in its order, and marks the pinned one alone", () => {
    const fight = readDetailsFight(AMAIMON);
    const turnCount = fight.fightTurns.turns.length;
    const middle = Math.floor(turnCount / 2);
    const log = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns, turnIndex: middle })
        .blocks[0]?.turnLog ?? [];
    assertStrictEquals(log.length, turnCount, "a row a turn, from the first to the last");
    for (const [place, row] of log.entries()) {
        assertStrictEquals(row.turnIndex, place, "each row stands at its turn's place");
    }
    const chosen = log.filter((row) => row.isChosen);
    assertStrictEquals(chosen.length, 1, "one row is the pinned one");
    assertStrictEquals(chosen[0]?.turnIndex, middle, "and it is the turn pinned");
    const unpinned = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns }).blocks[0];
    assertStrictEquals(
        unpinned?.turnLog.filter((row) => row.isChosen).length,
        0,
        "with nothing pinned, no row is",
    );
});

Deno.test("a log row says each thing its turn moved, each in its own tone", () => {
    const fight = readDetailsFight(AMAIMON);
    const log = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns }).blocks[0]?.turnLog ??
        [];
    const totals = fight.course.totalsByFigure;
    const lookupMoved = (figure: CourseFigure, turnIndex: number) =>
        [...totals[figure]].filter(([, after]) =>
            (after[turnIndex] ?? 0) > (turnIndex > 0 ? after[turnIndex - 1] ?? 0 : 0)
        ).map(([combatantId]) => combatantId);
    const countMoved = (figure: CourseFigure, turnIndex: number) =>
        lookupMoved(figure, turnIndex).length;
    for (const row of log) {
        const turnIndex = row.turnIndex;
        const healedIds = lookupMoved(COURSE_FIGURE.healthRestored, turnIndex);
        // Health somebody gave themselves is said once, as health they were given.
        const giverCount = lookupMoved(COURSE_FIGURE.healthGiven, turnIndex)
            .filter((combatantId) => !healedIds.includes(combatantId)).length;
        const fallen = [...fight.fightTurns.deathTurnIndexByCombatantId.values()]
            .filter((deathTurnIndex) => deathTurnIndex === turnIndex).length;
        const expected = new Map<TurnPartTone, number>([
            [
                TURN_PART_TONE.damage,
                countMoved(COURSE_FIGURE.damageDealt, turnIndex) +
                countMoved(COURSE_FIGURE.damageTaken, turnIndex),
            ],
            [
                TURN_PART_TONE.heal,
                giverCount + healedIds.length,
            ],
            [TURN_PART_TONE.critical, countMoved(COURSE_FIGURE.blowsCritical, turnIndex)],
            [TURN_PART_TONE.death, fallen],
        ]);
        for (const [tone, count] of expected) {
            assertStrictEquals(
                row.parts.filter((turnPart) => turnPart.tone === tone).length,
                count,
                `#${turnIndex + 1}: ${tone}`,
            );
        }
    }
    assert(log.some((row) => row.parts.length === 0), "a turn moved nothing, and says nothing");
});

/**
 * ADR 0069: the row says what a turn was lost to as far as it is known, and the inspector which
 * turn the key came in. The Amaimon recording holds all three verdicts, and every cause.
 */
Deno.test("a lost turn names its cause and giver, the cause alone, or that neither is known", () => {
    const fight = readDetailsFight(AMAIMON);
    const log = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns }).blocks[0]?.turnLog ??
        [];
    const verdicts = new Set<string>();
    const causes = new Set<string>();
    for (const row of log) {
        const lostTo = fight.fightTurns.turns[row.turnIndex]?.lostTo ?? null;
        if (lostTo === null) {
            assert(!row.what.startsWith(DETAILS_WORDS.turnLost), `#${row.turnIndex + 1}: taken`);
            continue;
        }
        let said: string;
        if (lostTo.cause === null) {
            said = DETAILS_WORDS.causeUnknown;
            verdicts.add("neither");
        } else if (lostTo.giverId === null) {
            said = `${LOST_CAUSE_WORDS[lostTo.cause]}, ${DETAILS_WORDS.giverUnknown}`;
            verdicts.add("cause");
        } else {
            const giver = fight.view.roster.byId.get(lostTo.giverId)?.name;
            assertExists(giver, "a giver is somebody in the fight");
            said = `${LOST_CAUSE_WORDS[lostTo.cause]} ${DETAILS_WORDS.lostFrom} ${giver}`;
            verdicts.add("both");
            causes.add(lostTo.cause);
        }
        assertStrictEquals(
            row.what,
            `${DETAILS_WORDS.turnLost} · ${said}`,
            `#${row.turnIndex + 1}`,
        );
        const inspector = presentDetails(fight, { ...OPENED, turnIndex: row.turnIndex }).inspector;
        const [section] = inspector.sections;
        assertStrictEquals(section?.heading, DETAILS_WORDS.lostHeading, "the inspector says why");
        assertStrictEquals(section.rows[0]?.text, said, "in the row's words");
        assertStrictEquals(section.rows[0].turnIndex, lostTo.givenTurnIndex, "and pins the turn");
    }
    assertEquals([...verdicts].sort(), ["both", "cause", "neither"], "every verdict is drawn");
    assertEquals(causes.size, 4, "and every cause");
    const taken = presentDetails(fight, { ...OPENED, turnIndex: 0 }).inspector;
    assert(
        taken.sections.every((section) => section.heading !== DETAILS_WORDS.lostHeading),
        "a turn taken says nothing of a loss",
    );
});

Deno.test("a turn's inspector states the whole turn, as the design round drew Amaimon's 292nd", () => {
    const fight = readDetailsFight(AMAIMON);
    const turnIndex = 291;
    const amaimon = fight.view.roster.byId.get(fight.fightTurns.turns[turnIndex]?.combatantId ?? 0);
    const struck = fight.view.roster.byId.get(
        fight.turnDetails[turnIndex]?.blows[0]?.targetId ?? 0,
    );
    assertExists(amaimon, "the turn is somebody's");
    assertExists(struck, "and strikes somebody");
    const inspector = presentDetails(fight, { ...OPENED, turnIndex }).inspector;
    const card = inspector.sections.slice(0, 5).map((section) => ({
        heading: section.heading,
        rows: section.rows.map((row) => [row.text, row.figure, row.note]),
    }));
    assertEquals(card, [
        {
            heading: DETAILS_WORDS.blowsHeading,
            rows: [[
                `→ ${struck.name}`,
                formatFigure(2623),
                `fizyczne ${formatFigure(555)} · zimno ${formatFigure(2068)} · ` +
                `${DETAILS_WORDS.rawPart} ${formatFigure(3914)}`,
            ]],
        },
        {
            heading: DETAILS_WORDS.healsHeading,
            rows: [[
                amaimon.name,
                `+${formatFigure(400)}`,
                `przywracanie życia · ${DETAILS_WORDS.healOwn}`,
            ]],
        },
        {
            heading: DETAILS_WORDS.bonusesHeading,
            rows: [["Oślepienie", "", `${struck.name} → ${amaimon.name}`]],
        },
        {
            heading: DETAILS_WORDS.statusesHeading,
            rows: [[GIVEN_STATUS_WORDS.stun, "", `${amaimon.name} → ${struck.name}`]],
        },
        { heading: DETAILS_WORDS.fallenHeading, rows: [] },
    ]);
    assertStrictEquals(inspector.note, null, "a turn with items says no more");
    const log = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns }).blocks[0]?.turnLog ??
        [];
    const parts = log.find((row) => row.turnIndex === turnIndex)?.parts.map((said) => said.text);
    assertExists(parts, "the turn has its row");
    assertArrayIncludes(parts, ["★ 1", "⊘ 1"], "and the row counts the bonus and the stun");
    assert(!parts.some((text) => text.startsWith("◆")), "and no wound it did not leave");
});

Deno.test("a turn's inspector counts every item once, and says so where a turn has none", () => {
    const headings = [
        DETAILS_WORDS.blowsHeading,
        DETAILS_WORDS.healsHeading,
        DETAILS_WORDS.bonusesHeading,
        DETAILS_WORDS.statusesHeading,
    ];
    const verdicts = { counted: 0, quiet: 0 };
    for (const [turnIndex, detail, fight] of readCardedTurns([AMAIMON, HILDUR, DUEL, DRAUGR])) {
        const inspector = presentDetails(fight, { ...OPENED, turnIndex }).inspector;
        const items = [detail.blows, detail.heals, detail.bonuses, detail.statuses];
        for (const [index, heading] of headings.entries()) {
            const rows = inspector.sections.find((section) => section.heading === heading)?.rows ??
                [];
            const said = rows.reduce((total, row) => {
                const times = row.text.lastIndexOf(" ×");
                if (times === -1) return total + 1;
                verdicts.counted += 1;
                return total + Number(row.text.slice(times + 2));
            }, 0);
            assertStrictEquals(said, items[index]?.length, `#${turnIndex + 1}: ${heading}`);
        }
        const isEmpty = items.every((listed) => listed.length === 0);
        const fell = fight.fightTurns.deathTurnIndexByCombatantId;
        const hasFallen = [...fell.values()].includes(turnIndex);
        const isQuiet = isEmpty ? !hasFallen : false;
        assertStrictEquals(
            inspector.note,
            isQuiet ? DETAILS_NOTES.turnQuiet : null,
            `#${turnIndex + 1}: quiet`,
        );
        if (isQuiet) verdicts.quiet += 1;
    }
    // Over `captures/` on 2026-12-11 one turn repeats an item, a blow in the Draugr's 226th.
    assertStrictEquals(verdicts.counted, 1, "the recordings repeat one item within a turn");
    assert(verdicts.quiet > 0, "and holds a turn with nothing in it");
});

function readCardedTurns(paths: readonly string[]) {
    return paths.flatMap((path) => {
        const fight = readDetailsFight(path);
        return fight.turnDetails.map((detail, turnIndex) => [turnIndex, detail, fight] as const);
    });
}

Deno.test("a lost turn says so, and a turn that healed names whom it healed", () => {
    const fight = readDetailsFight(AMAIMON);
    const log = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns }).blocks[0]?.turnLog ??
        [];
    const turns = fight.fightTurns.turns;
    for (const row of log) {
        const isLost = turns[row.turnIndex]?.kind === TURN_KIND.lost;
        assertStrictEquals(row.isLost, isLost, `#${row.turnIndex + 1}: lost as the record says`);
    }
    const lost = log.find((row) => row.isLost);
    assertExists(lost, "the recording holds a lost turn");
    assert(lost.what.startsWith(`${DETAILS_WORDS.turnLost} · `), "and its row says so in words");
    const restored = fight.course.totalsByFigure[COURSE_FIGURE.healthRestored];
    const healedRow = log.find((row) =>
        row.turnIndex > 0 &&
        [...restored.values()].some((after) =>
            (after[row.turnIndex] ?? 0) > (after[row.turnIndex - 1] ?? 0)
        )
    );
    assertExists(healedRow, "a turn after the first heals somebody");
    const healedNames = [...restored]
        .filter(([, after]) =>
            (after[healedRow.turnIndex] ?? 0) > (after[healedRow.turnIndex - 1] ?? 0)
        )
        .map(([combatantId]) => fight.view.roster.byId.get(combatantId)?.name ?? "");
    const healParts = healedRow.parts
        .filter((turnPart) => turnPart.tone === TURN_PART_TONE.heal)
        .map((turnPart) => turnPart.text)
        .join(" ");
    for (const name of healedNames) {
        assertStringIncludes(healParts, `${name} +`, "the healed is named in health's ink");
    }
});

Deno.test("a skill's heal of its side stands in its caster's turn, and none in the turn before", () => {
    const { fight, reading, walk } = readDetailsMaterial(AMAIMON_LANDING);
    const log = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns }).blocks[0]?.turnLog ??
        [];
    const given = fight.course.totalsByFigure[COURSE_FIGURE.healthGiven];
    const casts = [...fight.fightTurns.turns.entries()].filter(([, turn]) =>
        turn.skillName === SIDE_HEAL_SKILL
    );
    assertStrictEquals(casts.length, 2, "the recording casts it twice");
    for (const [turnIndex, turn] of casts) {
        const casterGiven = given.get(turn.combatantId);
        assertExists(casterGiven, "the caster has a course");
        const before = (casterGiven[turnIndex - 1] ?? 0) - (casterGiven[turnIndex - 2] ?? 0);
        const during = (casterGiven[turnIndex] ?? 0) - (casterGiven[turnIndex - 1] ?? 0);
        assertStrictEquals(before, 0, `#${turnIndex}: nothing given in the turn before`);
        assert(during > 0, `#${turnIndex + 1}: the side is healed in the cast's own turn`);
        const isHealInk = (row: (typeof log)[number] | undefined) =>
            row?.parts.some((turnPart) => turnPart.tone === TURN_PART_TONE.heal) ?? false;
        assert(isHealInk(log[turnIndex]), `#${turnIndex + 1}: its row inks the heal`);
        const statistics = replayDetailsStatistics(reading, walk, turnIndex - 1);
        assertStrictEquals(
            statistics.byCombatantId.get(turn.combatantId)?.healthGiven ?? 0,
            casterGiven[turnIndex - 1] ?? 0,
            "the figures after the turn before hold none of the cast",
        );
    }
});

Deno.test("a row's card tells the whole turn, and the readout says it on one line", () => {
    const fight = readDetailsFight(AMAIMON);
    const details = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns });
    const log = details.blocks[0]?.turnLog ?? [];
    const crowded = log.find((row) => row.parts.length > 7);
    assertExists(crowded, "a turn moves more than a row's width holds");
    const taken = fight.course.totalsByFigure[COURSE_FIGURE.damageTaken];
    const turnIndex = crowded.turnIndex;
    const hurt = [...taken]
        .filter(([, after]) => (after[turnIndex] ?? 0) > (after[turnIndex - 1] ?? 0))
        .map(([combatantId]) => fight.view.roster.byId.get(combatantId)?.name ?? "");
    const line = crowded.tip.find((tipLine) => tipLine.startsWith(`${DETAILS_WORDS.taken}:`));
    assertExists(line, "the card has a line for damage taken");
    for (const name of hurt) assertStringIncludes(line, name, "naming everybody hurt");
    for (const row of log) {
        assertStrictEquals(
            details.readouts.get(row.turnIndex),
            row.tip.join(" · "),
            `#${row.turnIndex + 1}: the readout is the card on one line`,
        );
    }
});

Deno.test("the ranking says which way it sorts, and the course says it follows the pointer", () => {
    const fight = readDetailsFight(AMAIMON);
    const ranking = presentDetails(fight, RANKING);
    const marked = (ranking.blocks[0]?.table?.columns ?? []).filter((column) =>
        column.label.endsWith(DETAILS_WORDS.sortedDown)
    );
    assertStrictEquals(marked.length, 1, "one column carries the arrow");
    assert(marked[0]?.isChosen, "the column sorted by");
    assertStrictEquals(ranking.readoutIdle, DETAILS_WORDS.readoutIdle, "a press pins elsewhere");
    const course = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.course });
    assertStrictEquals(course.readoutIdle, DETAILS_WORDS.readoutFollowing, "the course follows");
});

Deno.test("the ranking stands the ends the game left out where the panel's screen stands them", () => {
    const material = readDetailsMaterial(HILDUR);
    const view = material.reading.view;
    let pinnedSeen = 0;
    for (const metric of SCREEN_ORDER) {
        const table = presentRanked(material, { ...RANKING, figure: metric }).blocks[0]?.table;
        assertExists(table, `${metric}: the ranking draws a table`);
        const screen = presentScreen(
            material.fight.statistics,
            view.roster,
            metric,
            SIDE_CHOICE.everyone,
            view.readerSide,
            NOTHING_SUSPECT,
        );
        const halfNamed = table.rows.filter((row) => row.isHalfNamed);
        assertEquals(
            halfNamed.map((row) => row.label),
            screen.pinned.map((pinnedRow) => getWordsForUnnamedRow(pinnedRow.end)),
            `${metric}: the panel's ends, in its order`,
        );
        const column = SCREEN_ORDER.indexOf(metric);
        for (const [rowIndex, pinnedRow] of screen.pinned.entries()) {
            const row = halfNamed[rowIndex];
            assertStrictEquals(row?.cells[column]?.figure, formatFigure(pinnedRow.figure), metric);
            assertEquals(
                parseDrillStep(row?.drill ?? ""),
                { kind: DRILL_STEP.unnamed, end: pinnedRow.end },
                `${metric}: an end left out enters its own level`,
            );
        }
        pinnedSeen += screen.pinned.length;
    }
    assert(pinnedSeen > 0, "the recording leaves an end out somewhere");
});

Deno.test("everyone is one list until split, and split stands a side at a time", () => {
    const material = readDetailsMaterial(AMAIMON);
    const people = (block: DetailsBlock | undefined) =>
        (block?.table?.rows ?? [])
            .filter((row) => !row.isHeading)
            .filter((row) => !row.isHalfNamed)
            .map((row) => row.label);
    const oneList = presentRanked(material, RANKING).blocks[0];
    assertStrictEquals(oneList?.table?.rows.filter((row) => row.isHeading).length, 0, "no heading");
    const split = oneList?.controls.find((control) => control.mark === DETAILS_MARK.split);
    assertStrictEquals(split?.isChosen, false, "a split is offered, and not chosen");
    const sided = presentRanked(material, { ...RANKING, isSplit: true }).blocks[0];
    const sideHeadings = (sided?.table?.rows ?? [])
        .filter((row) => row.isHeading)
        .filter((row) => row.label !== DETAILS_WORDS.outsideSides);
    assertStrictEquals(sideHeadings.length, 2, "two sides");
    const halfNamed = (sided?.table?.rows ?? []).filter((row) => row.isHalfNamed).length;
    assert(halfNamed > 0, "the recording leaves an end out");
    const outside = sided?.table?.rows.filter((row) => row.label === DETAILS_WORDS.outsideSides);
    assertStrictEquals(outside?.length, 1, "and what no side did stands apart");
    assertEquals(new Set(people(sided)), new Set(people(oneList)), "the same people either way");
    const ours = presentRanked(material, { ...RANKING, side: SIDE_CHOICE.reader, isSplit: true });
    const oursBlock = ours.blocks[0];
    const offered = oursBlock?.controls.filter((control) => control.mark === DETAILS_MARK.split);
    assertStrictEquals(offered?.length, 0, "one side shown has nothing to split");
    const headings = oursBlock?.table?.rows.filter((row) => row.isHeading);
    assertStrictEquals(headings?.length, 0, "and draws no heading whatever was chosen");
});

Deno.test("a person entered stands the panel's level of them, after the turn pinned", () => {
    const material = readDetailsMaterial(HILDUR);
    const view = material.reading.view;
    const metric = PANEL_METRIC.damageDealt;
    const ranking = presentRanked(material, RANKING).blocks[0]?.table;
    const topStep = parseDrillStep(ranking?.rows[0]?.drill ?? "");
    assert(topStep?.kind === DRILL_STEP.row, "the first row of the ranking enters a person");
    const person = topStep.combatantId;
    const drill = { ...DRILL_NONE, openedCombatantId: person };
    // **W5**: the first turn, which holds whatever came before it, the one after it, and the end.
    for (const turnIndex of [0, 1, null]) {
        const block = presentRanked(material, { ...RANKING, turnIndex, drill }).blocks[0];
        assertExists(block?.table, `${turnIndex}: the level draws a table`);
        assertStrictEquals(block.controls[0]?.mark, DETAILS_MARK.back, "under the way back");
        const pinned = turnIndex ?? material.fight.fightTurns.turns.length - 1;
        const total = material.walk.course.totalsByFigure[metric].get(person)?.[pinned] ?? 0;
        const sections = block.table.rows.filter((row) => row.isHeading);
        if (total === 0) assertStrictEquals(block.note, getWordsForNothing(metric), "nothing");
        else {
            assert(sections.length > 0, `${turnIndex}: a figure draws its cuts`);
            for (const section of sections) {
                assertStrictEquals(section.cells[0]?.figure, formatFigure(total), section.label);
            }
        }
    }
    const opened = presentOpenedLevel(material.fight.statistics, view.roster, metric, person);
    assertExists(opened, "the panel opens the same person");
    const block = presentRanked(material, { ...RANKING, drill }).blocks[0];
    const rows = (block?.table?.rows ?? []).filter((row) => !row.isHeading);
    const cut = opened.byOtherEnd;
    const kinds = opened.byElement;
    const expected = cut.rows.length + (cut.halfNamed === null ? 0 : 1) +
        opened.bySkill.rows.length + (opened.bySkill.closing === null ? 0 : 1) +
        (opened.bySkill.rest === null ? 0 : 1) + kinds.rows.length +
        (kinds.rest === null ? 0 : 1) + (kinds.noKind === null ? 0 : 1);
    assertStrictEquals(rows.length, expected, "a row for every row the panel draws");
    assert(block?.title.includes(opened.name ?? ""), "the way down names the person");
    const pairs = cut.rows.filter((row) => row.doesOpenPair).length;
    const entered = rows.filter((row) => parseDrillStep(row.drill ?? "")?.kind === DRILL_STEP.row);
    assertStrictEquals(entered.length, pairs, "and a person under them enters where theirs does");
});

Deno.test("an end left out entered stands whom the game did name, under its heading", () => {
    const material = readDetailsMaterial(HILDUR);
    const drill = { ...DRILL_NONE, openUnnamedEnd: UNNAMED_END.actor };
    const choice = { ...RANKING, figure: COURSE_FIGURE.damageTaken, drill };
    const block = presentRanked(material, choice).blocks[0];
    assertExists(block?.table, "the level draws a table");
    assertStringIncludes(block.title, getWordsForUnnamedRow(UNNAMED_END.actor), "named its end");
    assertStrictEquals(
        block.table.rows[0]?.label,
        getWordsForHalfNamedCut(UNNAMED_END.actor),
        "headed by whom it reached",
    );
    const back = presentRanked(material, { ...choice, drill: DRILL_NONE }).blocks[0];
    assertStrictEquals(back?.table?.columns.length, 4, "and the ranking stands under it");
});

Deno.test("a drill step written on a mark reads back as itself, and a stray as none", () => {
    const steps: DrillStep[] = [
        { kind: DRILL_STEP.row, combatantId: 469658 },
        { kind: DRILL_STEP.unnamed, end: UNNAMED_END.target },
        { kind: DRILL_STEP.part, part: { kind: OPENED_PART.skill, name: "Cios: z ukosa" } },
        { kind: DRILL_STEP.part, part: { kind: OPENED_PART.source, source: "heal" } },
        { kind: DRILL_STEP.part, part: { kind: OPENED_PART.element, element: "fire" } },
        { kind: DRILL_STEP.part, part: { kind: OPENED_PART.plain } },
    ];
    for (const step of steps) assertEquals(parseDrillStep(encodeDrillStep(step)), step);
    const strays = ["", "row", "row:", "row:x", "unnamed:nobody", "part:skill:", "part:plain:x"];
    for (const stray of [...strays, "part:seat:1", "seat:1"]) {
        assertStrictEquals(parseDrillStep(stray), null, `"${stray}"`);
    }
});

Deno.test("a filter of the bonuses tab written on a mark reads back as itself, and nothing else does", () => {
    const filters: [FiringEnd, FiringScope][] = [
        [FIRING_END.giver, SIDE_CHOICE.everyone],
        [FIRING_END.receiver, SIDE_CHOICE.reader],
        [FIRING_END.giver, SIDE_CHOICE.opposing],
        [FIRING_END.receiver, 0],
        [FIRING_END.giver, -10006119],
    ];
    for (const [end, scope] of filters) {
        const written = encodeFiringFilter(end, scope);
        assertEquals(parseFiringFilter(written), [end, scope], written);
    }
    for (const stray of ["", "giver", "giver:", "giver:x", "seat:reader", "receiver:1.5"]) {
        assertStrictEquals(parseFiringFilter(stray), null, `"${stray}"`);
    }
});

Deno.test("the bonuses tab counts every firing once, by the way it went, and lists each", () => {
    const fight = readDetailsFight(AMAIMON);
    const choice: DetailsChoice = { ...OPENED, tab: DETAILS_TAB.bonuses };
    const table = presentDetails(fight, choice).blocks[0]?.table;
    assertExists(table, "the tab stands a table");
    const details = fight.turnDetails;
    const expected = new Map<string, number>();
    for (const detail of details) {
        for (const bonus of detail.bonuses) {
            expected.set(bonus.key, (expected.get(bonus.key) ?? 0) + 1);
        }
        for (const given of detail.statuses) {
            expected.set(given.status, (expected.get(given.status) ?? 0) + 1);
        }
    }
    const lost = fight.fightTurns.turns.filter((turn) => turn.lostTo !== null);
    const readCount = (figure: string) =>
        figure === "" ? 0 : Number(figure.replaceAll("\u00a0", ""));
    const totals: number[] = [];
    for (const row of table.rows) {
        const inspected = parseInspected(row.inspect ?? "");
        assert(inspected?.kind === INSPECTED.firing, `${row.label}: a row inspects its kind`);
        const [total, oursToTheirs, theirsToOurs, within, self] = row.cells.map((cell) =>
            readCount(cell.figure)
        );
        const isLost = inspected.firingKind === "lost";
        const onSelf = details.flatMap((detail) =>
            detail.bonuses
        ).filter((bonus) => bonus.key === inspected.firingKind).filter((bonus) =>
            bonus.reachedId === null
        ).length;
        assertStrictEquals(self, onSelf, `${row.label}: a bonus on its holder alone is on self`);
        const unknown = isLost ? lost.filter((turn) => turn.lostTo?.giverId === null).length : 0;
        assertStrictEquals(
            total,
            isLost ? lost.length : expected.get(inspected.firingKind),
            `${row.label}: every firing`,
        );
        assertStrictEquals(
            (oursToTheirs ?? 0) + (theirsToOurs ?? 0) + (within ?? 0) + (self ?? 0) + unknown,
            total,
            `${row.label}: each counted one way, or with nobody to count it from`,
        );
        assertStrictEquals(
            row.sub,
            unknown === 0 ? "" : `(${unknown} ${DETAILS_WORDS.withoutGiver})`,
            `${row.label}: the firings with no giver are said`,
        );
        const inspector = presentDetails(fight, { ...choice, inspected }).inspector;
        const listed = inspector.sections[0]?.rows ?? [];
        assertStrictEquals(listed.length, total, `${row.label}: the inspector lists each`);
        const turnIndexes = listed.map((listedRow) => listedRow.turnIndex ?? -1);
        assertEquals(turnIndexes, [...turnIndexes].sort((left, right) => left - right), "in order");
        totals.push(total ?? 0);
    }
    assertStrictEquals(
        expected.size + (lost.length > 0 ? 1 : 0),
        table.rows.length,
        "a row a kind",
    );
    const glyphs = table.rows.map((row) => row.label.split(" ")[0]);
    assertEquals(
        glyphs,
        [
            ...glyphs.filter((glyph) => glyph === "★"),
            ...glyphs.slice(0, -1).filter((glyph) => glyph === "⊘"),
            ...glyphs.filter((glyph) => glyph === "◆"),
            "⊘",
        ],
        "the bonuses, then what costs a turn, then the wounds, then the turns lost",
    );
    assert(totals.every((total) => total > 0), "and no kind stands empty");
});

Deno.test("the bonuses tab's filters keep a side or a person, by who gave and on whom", () => {
    const fight = readDetailsFight(AMAIMON);
    const base: DetailsChoice = { ...OPENED, tab: DETAILS_TAB.bonuses };
    const readColumns = (choice: DetailsChoice) =>
        (presentDetails(fight, choice).blocks[0]?.table?.rows ?? []).map((row) =>
            row.cells.map((cell) => cell.figure)
        );
    for (const columns of readColumns({ ...base, giverScope: SIDE_CHOICE.reader })) {
        assertStrictEquals(columns[2], "", "nothing the other side gave");
    }
    for (const columns of readColumns({ ...base, receiverScope: SIDE_CHOICE.reader })) {
        assertStrictEquals(columns[1], "", "nothing landed on the other side");
    }
    // Shown the other side alone, what one side did to itself has no end in sight.
    const ours = { giverScope: SIDE_CHOICE.reader, receiverScope: SIDE_CHOICE.reader };
    const hidden = presentDetails(fight, { ...base, ...ours, side: SIDE_CHOICE.opposing });
    assertStrictEquals(hidden.blocks[0]?.table, null, "nothing stands");
    assertStrictEquals(hidden.blocks[0]?.note, DETAILS_NOTES.noFirings, "and the tab says so");
    assert(readColumns({ ...base, ...ours }).length > 0, "where the side shown is everyone's");
    const amaimonId = fight.fightTurns.turns[291]?.combatantId;
    assertExists(amaimonId, "the boss takes turns");
    const amaimon = fight.view.roster.byId.get(amaimonId)?.name ?? "";
    const scoped = { ...base, giverScope: amaimonId };
    for (const row of presentDetails(fight, scoped).blocks[0]?.table?.rows ?? []) {
        const inspected = parseInspected(row.inspect ?? "");
        assertExists(inspected, "a row inspects its kind");
        const listed =
            presentDetails(fight, { ...scoped, inspected }).inspector.sections[0]?.rows ?? [];
        assert(listed.length > 0, `${row.label}: the boss gave some`);
        for (const listedRow of listed) {
            assert(
                listedRow.text.startsWith(amaimon) || listedRow.text.includes(` od ${amaimon}`),
                `${row.label}: ${listedRow.text} is the boss's`,
            );
        }
    }
});
