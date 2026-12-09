/**
 * The centre of the details window, set by the pointer with no frame (ADR 0061): a person pointed
 * at keeps their rows and their turns, a turn keeps whoever took it and whom it went at, a figure's
 * row ranks the inspector by that figure, and the pointer leaving the window stands it on what was
 * pinned again. The ranking's rows hold one line whatever turn is pinned, so none of it moves.
 */

import { assert, assertExists, assertNotStrictEquals, assertStrictEquals } from "@std/assert";
import { FROZEN_SKILL_COOLDOWNS } from "#/frozen/skill-cooldowns.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { COURSE_FIGURE } from "#/src/core/fight-statistics.ts";
import { indexCooldownsBySkillId } from "#/src/core/fight-turns.ts";
import { replayDetailsWalk } from "#/src/runtime/panel-frame.ts";
import {
    COURSE_SHAPE,
    DETAILS_MARK,
    DETAILS_TAB,
    type DetailsChoice,
    type DetailsFight,
    encodeInspected,
    INSPECTED,
    presentDetails,
} from "#/src/ui/panel-details.ts";
import { CLASS, DETAILS_FOCUS, FOCUS_ROLE } from "#/src/ui/panel-look.ts";
import { SIDE_CHOICE } from "#/src/ui/panel-screen.ts";
import { DETAILS_WORDS } from "#/src/ui/panel-words.ts";
import {
    composeFakeDocument,
    type FakeElement,
    getElementsWithin,
    pointAtElement,
} from "#/tests/fake-document.ts";
import { initTestView } from "#/tests/panel-view.ts";
import { readRecordingFile, replayRecordedMaterial } from "#/tools/recorded-material.ts";

const DUEL = "captures/2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json";
const TABLES = {
    cooldownsBySkillId: indexCooldownsBySkillId(FROZEN_SKILL_COOLDOWNS.skills),
    statusNames: FROZEN_STATUS_BITS.bits,
};
const RANKING: DetailsChoice = {
    openedAt: 1,
    tab: DETAILS_TAB.ranking,
    side: SIDE_CHOICE.everyone,
    turnIndex: null,
    inspected: null,
    combatantId: null,
    skillName: null,
    figure: COURSE_FIGURE.damageDealt,
    courseShape: COURSE_SHAPE.turns,
};
const MOVE = "pointermove";
const LEAVE = "pointerout";
const SOMEWHERE = 100;

Deno.test("a person pointed at is centred on, and whoever else is drawn is not", () => {
    const fight = readDetailsFight(DUEL);
    const { host, elements } = renderDetailsWindow(fight, RANKING);
    const [pointedId, besideId] = [...fight.view.roster.byId.keys()];
    assertExists(pointedId, "the duel has the fighter pointed at");
    assertExists(besideId, "and the one beside");
    const pointed = lookupPersonRow(elements, pointedId);
    const beside = lookupPersonRow(elements, besideId);
    const window = lookupWindow(elements);
    assertStrictEquals(pointed.attributes.get(DETAILS_FOCUS.element), FOCUS_ROLE.none, "unpointed");
    assertStrictEquals(window.attributes.get(DETAILS_FOCUS.window), "", "nothing centred on");

    pointAtElement(host, MOVE, pointed, SOMEWHERE);
    assertStrictEquals(pointed.attributes.get(DETAILS_FOCUS.element), FOCUS_ROLE.person);
    assertStrictEquals(beside.attributes.get(DETAILS_FOCUS.element), FOCUS_ROLE.none);
    assertStrictEquals(window.attributes.get(DETAILS_FOCUS.window), "on", "the window says so");
    const turns = elements.filter((element) =>
        element.attributes.get(DETAILS_FOCUS.element) === FOCUS_ROLE.person &&
        element.attributes.has(DETAILS_MARK.turn)
    );
    const taken = fight.fightTurns.turns.filter((turn) => turn.combatantId === pointedId);
    assertStrictEquals(turns.length, taken.length, "every turn they took on the line is centred");

    pointAtElement(host, LEAVE, pointed, SOMEWHERE, null);
    assertStrictEquals(pointed.attributes.get(DETAILS_FOCUS.element), FOCUS_ROLE.none, "let go");
    assertStrictEquals(window.attributes.get(DETAILS_FOCUS.window), "", "out of the window");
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

function renderDetailsWindow(fight: DetailsFight, choice: DetailsChoice) {
    const panel = initTestView(composeFakeDocument());
    panel.renderDetails(presentDetails(fight, choice));
    const host = panel.element as FakeElement;
    return { host, elements: getElementsWithin(host) };
}

function lookupPersonRow(elements: readonly FakeElement[], combatantId: number): FakeElement {
    const inspect = encodeInspected({ kind: INSPECTED.person, combatantId });
    const row = elements.find((element) =>
        element.className.startsWith(CLASS.detailsTableRow) &&
        element.attributes.get(DETAILS_MARK.inspect) === inspect
    );
    assertExists(row, `the ranking draws ${combatantId}'s row`);
    return row;
}

function lookupWindow(elements: readonly FakeElement[]): FakeElement {
    const window = elements.find((element) => element.className === CLASS.details);
    assertExists(window, "the details window stands");
    return window;
}

Deno.test("a turn pointed at centres on who took it and, apart, on whom it went at", () => {
    const fight = readDetailsFight(DUEL);
    const { host, elements } = renderDetailsWindow(fight, RANKING);
    const turnIndex = fight.fightTurns.turns.findIndex((turn) =>
        turn.targetId !== null && turn.targetId !== turn.combatantId
    );
    const turn = fight.fightTurns.turns[turnIndex];
    assertExists(turn, "the duel has a turn aimed at the other fighter");
    const band = elements.find((element) =>
        element.attributes.get(DETAILS_MARK.turn) === `${turnIndex}` &&
        element.attributes.has(DETAILS_FOCUS.element)
    );
    assertExists(band, "the line draws the turn");
    pointAtElement(host, MOVE, band, SOMEWHERE);
    const source = lookupPersonRow(elements, turn.combatantId);
    const target = lookupPersonRow(elements, turn.targetId ?? -1);
    assertStrictEquals(source.attributes.get(DETAILS_FOCUS.element), FOCUS_ROLE.source);
    assertStrictEquals(target.attributes.get(DETAILS_FOCUS.element), FOCUS_ROLE.target);
    assertStrictEquals(band.attributes.get(DETAILS_FOCUS.element), FOCUS_ROLE.source, "the turn");
});

Deno.test("a figure's row pointed at ranks the inspector by it, until another is", () => {
    const fight = readDetailsFight(DUEL);
    const { host, elements } = renderDetailsWindow(fight, { ...RANKING, tab: DETAILS_TAB.course });
    const rankings = readRankings(elements);
    const charted = new Set(elements.map((element) => element.attributes.get(DETAILS_MARK.figure)));
    charted.delete(undefined);
    assertStrictEquals(rankings.length, charted.size, "a ranking a figure the course draws");
    const label = elements.find((element) =>
        element.attributes.get(DETAILS_MARK.figure) === COURSE_FIGURE.damageTaken &&
        element.className.startsWith(CLASS.detailsLabel)
    );
    assertExists(label, "the course labels the row of damage taken");
    const shownBefore = rankings.filter(isShown);
    assertStrictEquals(shownBefore.length, 1, "one ranking stands at a time");
    pointAtElement(host, MOVE, label, SOMEWHERE);
    const shownAfter = rankings.filter(isShown);
    assertStrictEquals(shownAfter.length, 1, "and still one once another is pointed at");
    assertNotStrictEquals(shownAfter[0], shownBefore[0], "the one pointed at");
    pointAtElement(host, MOVE, lookupWindow(elements), SOMEWHERE);
    assertStrictEquals(rankings.filter(isShown)[0], shownAfter[0], "kept between the rows");
    pointAtElement(host, LEAVE, label, SOMEWHERE, null);
    assertStrictEquals(rankings.filter(isShown)[0], shownBefore[0], "the pinned one again");
});

/** The inspector's rankings, one a figure, shown or not. */
function readRankings(elements: readonly FakeElement[]): FakeElement[] {
    const inspector = elements.find((element) => element.className === CLASS.detailsInspector);
    assertExists(inspector, "the window draws its inspector");
    return inspector.children.filter((section) =>
        section.children[0]?.textContent.startsWith(DETAILS_WORDS.rankingHeading) ?? false
    );
}

function isShown(section: FakeElement): boolean {
    return section.className !== CLASS.detailsSectionHidden;
}

Deno.test("what a turn added stands before its figure, on the figure's own line", () => {
    const fight = readDetailsFight(DUEL);
    const turnIndex = fight.fightTurns.turns.findIndex((turn) => turn.damageDealt > 0);
    assert(turnIndex >= 0, "the duel has a turn that dealt damage");
    const { elements } = renderDetailsWindow(fight, { ...RANKING, turnIndex });
    const cells = elements.filter((element) =>
        element.className.startsWith(CLASS.detailsTableCell) &&
        element.children.length > 0
    );
    assert(cells.length > 0, "the table draws its figures");
    for (const cell of cells) {
        assertStrictEquals(cell.children.length, 2, "a figure and what the turn added");
        assertStrictEquals(cell.children[0]?.className, CLASS.detailsAdded, "added first");
        assertStrictEquals(cell.children[1]?.className, "", "the figure last, at the edge");
    }
    const added = cells.filter((cell) => (cell.children[0]?.textContent ?? "").length > 0);
    assert(added.length > 0, "and the turn added something somewhere");
});
