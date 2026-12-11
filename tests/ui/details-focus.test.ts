/**
 * The centre of the details window, set by the pointer with no frame (ADR 0061): a person pointed
 * at keeps their rows and their turns, a turn keeps whoever took it and whom it went at, a figure's
 * row ranks the inspector by that figure, and the pointer leaving the window stands it on what was
 * pinned again. The ranking's rows hold one line whatever turn is pinned, so none of it moves.
 */

import {
    assert,
    assertEquals,
    assertExists,
    assertNotStrictEquals,
    assertStrictEquals,
} from "@std/assert";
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
    type DetailsTypeStep,
    DRILL_NONE,
    encodeInspected,
    INSPECTED,
    presentDetails,
} from "#/src/ui/panel-details.ts";
import { TYPE_STEP_DEFAULT } from "#/src/ui/panel-choice.ts";
import type { PanelDocument } from "#/src/ui/panel-document.ts";
import {
    calculatePartsShown,
    calculateTipPlace,
    calculateTopShowingRow,
} from "#/src/ui/panel-element.ts";
import { CLASS, DETAILS_FOCUS, FOCUS_ROLE, PLACE, TURN_PART_CLASSES } from "#/src/ui/panel-look.ts";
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
    isSplit: false,
    giverScope: SIDE_CHOICE.everyone,
    receiverScope: SIDE_CHOICE.everyone,
    isOnOptions: false,
    drill: DRILL_NONE,
};
/** The window at the panel's step, which is what a reader who chose none of its own reads. */
const FOLLOWED_STEP: DetailsTypeStep = { step: TYPE_STEP_DEFAULT, isOwn: false };
const MOVE = "pointermove";
const LEAVE = "pointerout";
const SOMEWHERE = 100;
/** How many parts the narrow document's row holds whole, and how wide each part stands in it. */
const NARROW_PARTS = 2;
const NARROW_PART_PIXELS = 100;
/** How far down each element of the laid-out document stands from the one drawn before it. */
const ROW_PITCH_PIXELS = 10;
/** How tall every scrolling column of it is: a few rows of a duel's log. */
const VIEW_HEIGHT_PIXELS = 50;
/** Further down than anything a duel's window lays out, so every row stands above it. */
const SCROLLED_PAST_PIXELS = 1_000_000;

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
        turnDetails: walk.turnDetails,
        statusNames: TABLES.statusNames,
        heading: "",
        ranking: null,
    };
}

function renderDetailsWindow(fight: DetailsFight, choice: DetailsChoice) {
    const panel = initTestView(composeFakeDocument());
    panel.renderDetails(presentDetails(fight, choice), FOLLOWED_STEP);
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

Deno.test("a row of the log pointed at shows its whole turn on a card, and nothing else does", () => {
    const fight = readDetailsFight(DUEL);
    const choice = { ...RANKING, tab: DETAILS_TAB.turns };
    const { host, elements } = renderDetailsWindow(fight, choice);
    const log = presentDetails(fight, choice).blocks[0]?.turnLog ?? [];
    const told = log.find((row) => row.tip.length > 1);
    assertExists(told, "a turn of the duel moved something");
    const row = elements.find((element) =>
        element.className.startsWith(CLASS.detailsLogRow) &&
        element.attributes.get(DETAILS_MARK.tip) === `${told.turnIndex}`
    );
    assertExists(row, "the log draws the turn's row");
    const tip = lookupTip(elements);
    assertStrictEquals(tip.className, CLASS.detailsTip, "hidden before anything is pointed at");

    pointAtElement(host, MOVE, row.children[0] ?? row, SOMEWHERE);
    assertStrictEquals(tip.className, `${CLASS.detailsTip} ${CLASS.detailsTipShown}`, "shown");
    assertEquals(tip.children.map((line) => line.textContent), [...told.tip], "the whole turn");

    pointAtElement(host, MOVE, lookupWindow(elements), SOMEWHERE);
    assertStrictEquals(tip.className, CLASS.detailsTip, "hidden off the log's rows");
    pointAtElement(host, MOVE, row, SOMEWHERE);
    pointAtElement(host, LEAVE, row, SOMEWHERE, null);
    assertStrictEquals(tip.className, CLASS.detailsTip, "and out of the window");
});

function lookupTip(elements: readonly FakeElement[]): FakeElement {
    const tip = elements.find((element) => element.className.startsWith(CLASS.detailsTip));
    assertExists(tip, "the window holds its card");
    return tip;
}

Deno.test("a pin that moves brings its row into view, and a redraw on the same pin leaves the place", () => {
    const fight = readDetailsFight(DUEL);
    const panel = initTestView(composeLaidOutDocument());
    const host = panel.element as FakeElement;
    const lastIndex = fight.fightTurns.turns.length - 1;
    const pinned = { ...RANKING, tab: DETAILS_TAB.turns, turnIndex: lastIndex };
    panel.renderDetails(presentDetails(fight, pinned), FOLLOWED_STEP);
    const opened = lookupLaidOut(host);
    assert(opened.row.offsetTop > VIEW_HEIGHT_PIXELS, "the last turn's row is laid out below");
    assertStrictEquals(
        opened.main.scrollTop,
        opened.row.offsetTop + ROW_PITCH_PIXELS - VIEW_HEIGHT_PIXELS,
        "the tab opens with the pinned row whole at the bottom",
    );

    opened.main.scrollTop = 0;
    panel.renderDetails(
        presentDetails(fight, { ...pinned, side: SIDE_CHOICE.reader }),
        FOLLOWED_STEP,
    );
    assertStrictEquals(
        lookupLaidOut(host).main.scrollTop,
        0,
        "the same pin keeps the reader's place",
    );

    panel.renderDetails(
        presentDetails(fight, { ...pinned, turnIndex: lastIndex - 1 }),
        FOLLOWED_STEP,
    );
    const moved = lookupLaidOut(host);
    assertStrictEquals(
        moved.main.scrollTop,
        moved.row.offsetTop + ROW_PITCH_PIXELS - VIEW_HEIGHT_PIXELS,
        "a pin moved scrolls to its row",
    );

    // The laid-out document draws every redraw further down, so the column is scrolled past it.
    moved.main.scrollTop = SCROLLED_PAST_PIXELS;
    panel.renderDetails(presentDetails(fight, { ...pinned, turnIndex: 0 }), FOLLOWED_STEP);
    const above = lookupLaidOut(host);
    assert(above.row.offsetTop < SCROLLED_PAST_PIXELS, "the first turn's row stands above");
    assertStrictEquals(
        above.main.scrollTop,
        above.row.offsetTop - ROW_PITCH_PIXELS,
        "a pin above scrolls its row to just under the key standing over the column",
    );
});

/** A document that lays every element out a pitch under the one drawn before it. */
function composeLaidOutDocument(): PanelDocument {
    const document = composeFakeDocument();
    let drawnCount = 0;
    return {
        createElement(tag: string): FakeElement {
            const created = document.createElement(tag) as FakeElement;
            drawnCount += 1;
            created.offsetTop = drawnCount * ROW_PITCH_PIXELS;
            created.offsetHeight = ROW_PITCH_PIXELS;
            created.clientHeight = VIEW_HEIGHT_PIXELS;
            return created;
        },
    };
}

function lookupLaidOut(host: FakeElement): { main: FakeElement; row: FakeElement } {
    const elements = getElementsWithin(host);
    const main = elements.find((element) => element.className === CLASS.detailsMain);
    assertExists(main, "the window draws its main column");
    const row = elements.find((element) =>
        element.className.startsWith(CLASS.detailsLogRow) &&
        element.className.includes(CLASS.detailsChosen)
    );
    assertExists(row, "the log draws the pinned row");
    return { main, row };
}

Deno.test("a block's key stands under its heading, before everything it keys", () => {
    const fight = readDetailsFight(DUEL);
    let keyed = 0;
    for (const tab of [DETAILS_TAB.effects, DETAILS_TAB.turns, DETAILS_TAB.person]) {
        const { elements } = renderDetailsWindow(fight, { ...RANKING, tab, turnIndex: 1 });
        const blocks = elements.filter((element) => element.className === CLASS.detailsBlock);
        for (const block of blocks) {
            const keyIndex = block.children.findIndex((child) =>
                child.className === CLASS.detailsLegend
            );
            if (keyIndex === -1) continue;
            assertStrictEquals(keyIndex, 1, `${tab}: the key is the block's second part`);
            assertStrictEquals(
                block.children[0]?.className,
                CLASS.detailsHeading,
                "after its heading",
            );
            keyed += 1;
        }
    }
    assert(keyed > 3, "the line and each tab's block draw a key");
});

Deno.test("a row of the log keeps the parts it holds whole, and counts the rest at its end", () => {
    const fight = readDetailsFight(DUEL);
    const panel = initTestView(composeNarrowDocument());
    const host = panel.element as FakeElement;
    const choice = { ...RANKING, tab: DETAILS_TAB.turns };
    panel.renderDetails(presentDetails(fight, choice), FOLLOWED_STEP);
    const log = presentDetails(fight, choice).blocks[0]?.turnLog ?? [];
    const elements = getElementsWithin(host);
    const rows = elements.filter((element) => element.className.startsWith(CLASS.detailsLogRow));
    assertStrictEquals(rows.length, log.length, "a row a turn");
    let crowded = 0;
    for (const [place, row] of rows.entries()) {
        const parts = row.children.find((cell) => cell.className === CLASS.detailsLogParts);
        const more = row.children.find((cell) => cell.className === CLASS.detailsLogMore);
        assertExists(parts, "the row draws its parts");
        assertExists(more, "and the cell counting what it has no room for");
        const whole = log[place]?.parts.length ?? 0;
        const hidden = parts.children.filter((cell) =>
            cell.className.endsWith(CLASS.detailsLogHidden)
        );
        assertStrictEquals(hidden.length, Math.max(0, whole - NARROW_PARTS), `#${place + 1}`);
        assertStrictEquals(
            more.textContent,
            whole > NARROW_PARTS ? `+${whole - NARROW_PARTS} ${DETAILS_WORDS.more}` : "",
            `#${place + 1}: the count says how many`,
        );
        if (whole > NARROW_PARTS) crowded += 1;
    }
    assert(crowded > 0, "a turn of the duel runs past the narrow row");
});

/** A document whose every part of the log is laid out side by side, a few to a row's room. */
function composeNarrowDocument(): PanelDocument {
    const document = composeFakeDocument();
    return {
        createElement(tag: string): FakeElement {
            const created = document.createElement(tag) as FakeElement;
            const isPart = () => Object.values(TURN_PART_CLASSES).includes(created.className);
            Object.defineProperty(created, "offsetWidth", {
                get: () => {
                    if (created.className === CLASS.detailsLogParts) {
                        return NARROW_PARTS * NARROW_PART_PIXELS + NARROW_PART_PIXELS / 2;
                    }
                    return isPart() ? NARROW_PART_PIXELS : 0;
                },
            });
            Object.defineProperty(created, "offsetLeft", {
                get: () =>
                    isPart() ? lookupPlace(document.created, created) * NARROW_PART_PIXELS : 0,
            });
            return created;
        },
    };
}

/** Where a part stands among its row's parts, counted from none. */
function lookupPlace(created: readonly FakeElement[], turnPart: FakeElement): number {
    const row = created.find((element) => element.children.includes(turnPart));
    assertExists(row, "a part is drawn inside its row's parts");
    return row.children.indexOf(turnPart);
}

Deno.test("a row shows its parts up to the first past its edge, and a part on the edge is whole", () => {
    assertStrictEquals(calculatePartsShown([100, 200, 300], 300), 3, "on the edge, whole");
    assertStrictEquals(calculatePartsShown([100, 200, 301], 300), 2, "a pixel past, hidden");
    assertStrictEquals(calculatePartsShown([100, 301, 200], 300), 1, "and every one after it");
    assertStrictEquals(calculatePartsShown([], 300), 0, "none drawn, none shown");
});

Deno.test("a row is brought into view by the least, and one whole in view is not moved", () => {
    const view = { left: 0, top: 100, width: 0, height: 50 };
    const rowAt = (top: number) => ({ left: 0, top, width: 0, height: 10 });
    assertStrictEquals(calculateTopShowingRow(view, rowAt(100)), 100, "on the top edge, unmoved");
    assertStrictEquals(calculateTopShowingRow(view, rowAt(99)), 99, "a pixel above, up by one");
    assertStrictEquals(
        calculateTopShowingRow(view, rowAt(140)),
        100,
        "on the bottom edge, unmoved",
    );
    assertStrictEquals(calculateTopShowingRow(view, rowAt(141)), 101, "a pixel below, down by one");
    const tall = { left: 0, top: 120, width: 0, height: 80 };
    assertStrictEquals(calculateTopShowingRow(view, tall), 120, "a taller row shows its top");
});

Deno.test("the card stands off the pointer toward the window's middle on both axes", () => {
    const window = { left: 100, top: 50, width: 400, height: 200 };
    const gap = 2 * PLACE.insetPixels;
    const upperLeft = calculateTipPlace({ x: 299, y: 149 }, window);
    assertEquals(upperLeft, {
        left: 299 + gap,
        top: 149 + gap,
        shiftAcrossPercent: 0,
        shiftDownPercent: 0,
    });
    const middle = calculateTipPlace({ x: 300, y: 150 }, window);
    assertEquals(middle, {
        left: 300 - gap,
        top: 150 - gap,
        shiftAcrossPercent: -100,
        shiftDownPercent: -100,
    }, "from the middle on, it turns back");
});
