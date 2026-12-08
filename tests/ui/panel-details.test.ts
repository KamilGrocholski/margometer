/**
 * What the details window of a kept fight shows (ADR 0058), presented over a recording whose
 * reader the game stated cooldowns for: every tab draws, the side chosen narrows who is drawn,
 * the reader's own track is the one opened first, a pinned turn is what the inspector says, and an
 * inspector target written on a mark reads back as itself.
 */

import { assert, assertEquals, assertExists, assertStrictEquals } from "@std/assert";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import {
    COOLDOWN_SOURCE,
    indexCooldownsBySkillId,
    replayFightTurns,
} from "#/src/core/fight-turns.ts";
import {
    DETAILS_TAB,
    DETAILS_TABS,
    type DetailsChoice,
    type DetailsFight,
    encodeInspected,
    INSPECTED,
    type Inspected,
    parseInspected,
    presentDetails,
} from "#/src/ui/panel-details.ts";
import { SIDE_CHOICE } from "#/src/ui/panel-screen.ts";
import { DETAILS_NOTES, DETAILS_WORDS } from "#/src/ui/panel-words.ts";
import { readRecordingFile, replayRecordedMaterial } from "#/tools/recorded-material.ts";

const AMAIMON = "captures/2026-09-21-luvia-grupa-vs-amaimon-Bb28FQty-0.17.0.json";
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
};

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
    return {
        view: reading.view,
        statistics: reading.figures.statistics,
        fightTurns: replayFightTurns(reading.view, reading.payloadMarks, TABLES),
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

Deno.test("the cooldown tab opens on the reader, whose track the game's statements set", () => {
    const fight = readDetailsFight(AMAIMON);
    const stated = fight.fightTurns.cooldownLanes.filter((lane) => lane.statementsRead > 0);
    const readerIds = new Set(stated.map((lane) => lane.combatantId));
    assertStrictEquals(readerIds.size, 1, "the game states one person's cooldowns, the reader's");
    const [readerId] = readerIds;
    const details = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.cooldowns });
    const [block] = details.blocks;
    assertExists(block, "the tab draws its block");
    const chosen = block.controls.filter((control) => control.isChosen);
    assertEquals(chosen.map((control) => control.stated), [`${readerId}`], "the reader first");
    assertStrictEquals(block.note, DETAILS_NOTES.statedTrack, "and says the game set it");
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
        tab: DETAILS_TAB.cooldowns,
        combatantId: elsewhereLane.combatantId,
    });
    assertStrictEquals(elsewhere.blocks[0]?.note, DETAILS_NOTES.computedTrack, "anyone else's");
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
    const [turnsBlock] = presentDetails(fight, { ...OPENED, tab: DETAILS_TAB.turns, turnIndex: 0 })
        .blocks;
    assertStrictEquals(turnsBlock?.chart?.pinnedColumn, 0, "the strip marks the pinned column");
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
