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
import { replayDetailsWalk } from "#/src/runtime/panel-frame.ts";
import {
    COURSE_SHAPE,
    COURSE_SHAPES,
    DETAILS_TAB,
    DETAILS_TABS,
    type DetailsChoice,
    type DetailsFight,
    encodeInspected,
    INSPECTED,
    type Inspected,
    parseInspected,
    presentDetails,
    ROW_SIZE,
    TURN_PART_TONE,
    type TurnPartTone,
} from "#/src/ui/panel-details.ts";
import { type Colour, SIGNAL } from "#/src/ui/panel-palette.ts";
import { SIDE_CHOICE } from "#/src/ui/panel-screen.ts";
import { DETAILS_NOTES, DETAILS_WORDS, formatFigure } from "#/src/ui/panel-words.ts";
import { readRecordingFile, replayRecordedMaterial } from "#/tools/recorded-material.ts";

const AMAIMON = "captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json";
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
    const [replayed] = replayRecordedMaterial({
        material: path,
        fights: [readRecordingFile(path)],
    });
    assertExists(replayed, "the recording replays");
    const reading = replayed.reading;
    const walk = replayDetailsWalk(reading, TABLES);
    return {
        view: reading.view,
        statistics: reading.figures.statistics,
        fightTurns: walk.fightTurns,
        course: walk.course,
        statusNames: TABLES.statusNames,
        heading: "",
    };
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
    ];
    for (const target of targets) {
        assertEquals(parseInspected(encodeInspected(target)), target, encodeInspected(target));
    }
    for (const stray of ["", "skill", "skill:", "person:", "person:x", "status:1:2", "seat:1"]) {
        assertStrictEquals(parseInspected(stray), null, `"${stray}"`);
    }
});

Deno.test("the ranking after the last turn is the fight's own figures, row by row", () => {
    const fight = readDetailsFight(AMAIMON);
    const ranked = [
        COURSE_FIGURE.damageDealt,
        COURSE_FIGURE.damageTaken,
        COURSE_FIGURE.healthGiven,
        COURSE_FIGURE.healthRestored,
    ] as const;
    const table = presentDetails(fight, RANKING).blocks[0]?.table;
    assertExists(table, "the ranking draws a table");
    assertEquals(table.columns.map((column) => column.stated), [...ranked]);
    let people = 0;
    for (const row of table.rows) {
        if (row.isHeading) continue;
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

Deno.test("a turn's ranking adds what the turn dealt to whoever took it, and sorts by the figure", () => {
    const fight = readDetailsFight(AMAIMON);
    // **W5**: the first turn, which holds whatever came before it, and the one after it.
    for (const turnIndex of [0, 1]) {
        const turn = fight.fightTurns.turns[turnIndex];
        assertExists(turn, "the fight has its first turns");
        const table = presentDetails(fight, { ...RANKING, turnIndex }).blocks[0]?.table;
        const taker = table?.rows.find((row) =>
            row.inspect ===
                encodeInspected({ kind: INSPECTED.person, combatantId: turn.combatantId })
        );
        assertExists(taker, "the turn's taker is ranked");
        const said = taker.cells[0]?.added ?? "";
        assertStrictEquals(said, turn.damageDealt > 0 ? `+${formatFigure(turn.damageDealt)}` : "");
    }
    const sorted = presentDetails(fight, { ...RANKING, figure: COURSE_FIGURE.damageTaken });
    const table = sorted.blocks[0]?.table;
    assertExists(table, "the ranking draws a table");
    assertStrictEquals(table.columns.find((column) => column.isChosen)?.stated, "damageTaken");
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
            for (const legendEntry of block.legend) {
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
    const coloured = line.legend.filter((legendEntry) => legendEntry.colour !== null);
    assert(coloured.length > 2, "the turn line's key stands in its takers' inks");
    const steps = line.chart?.rows.at(-1);
    assertStrictEquals(steps?.label, DETAILS_WORDS.steps, "the game's steps close the line");
    assertStrictEquals(steps?.size, ROW_SIZE.thin, "as a strip");
});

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
    assertStrictEquals(lost.what, DETAILS_WORDS.turnLost, "and its row says so in words");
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
