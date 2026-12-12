/**
 * Where a press leaves the panel's screen, rung by rung: into a person's figure, onto the end it
 * left out, and back out one rung at a time to the ranking — and the same rungs in the details
 * window's ranking, which never move the panel's own.
 */

import { AssertionError, assertStrictEquals, assertThrows } from "@std/assert";
import { executeScreenIntent } from "#/src/runtime/margometer-runtime.ts";
import { COURSE_FIGURE } from "#/src/core/fight-statistics.ts";
import { COURSE_SHAPE, DETAILS_TAB, DRILL_STEP, INSPECTED } from "#/src/ui/panel-details.ts";
import { PANEL_INTENT } from "#/src/ui/panel-intent.ts";
import { UNNAMED_END } from "#/src/ui/panel-content.ts";
import {
    DETAILS_TYPE_STEP_DEFAULT,
    NO_WINDOW_SIZES,
    TYPE_STEP,
    TYPE_STEP_DEFAULT,
} from "#/src/ui/panel-choice.ts";
import {
    createScreenState,
    OPENED_PART,
    PANEL_METRIC,
    SIDE_CHOICE,
} from "#/src/ui/panel-screen.ts";

const PERSON = 469658;
const OTHER = 469659;
const KEPT = 1786000000000;

Deno.test("the end a person's figure left out opens under them, and closes before they do", () => {
    const screen = {
        ...createScreenState(
            false,
            false,
            TYPE_STEP_DEFAULT,
            DETAILS_TYPE_STEP_DEFAULT,
            NO_WINDOW_SIZES,
        ),
        metric: PANEL_METRIC.damageTaken,
    };
    executeScreenIntent(screen, { kind: PANEL_INTENT.openRow, combatantId: PERSON });
    const opened = executeScreenIntent(screen, {
        kind: PANEL_INTENT.openUnnamed,
        end: UNNAMED_END.actor,
    });
    assertStrictEquals(opened, true, "the press moves the screen");
    assertStrictEquals(screen.openedCombatantId, PERSON, "the person stays open");
    assertStrictEquals(screen.openUnnamedEnd, UNNAMED_END.actor, "with the end under them");

    assertStrictEquals(executeScreenIntent(screen, { kind: PANEL_INTENT.close }), true, "back");
    assertStrictEquals(screen.openUnnamedEnd, null, "the end closes first");
    assertStrictEquals(
        screen.openedCombatantId,
        PERSON,
        "and the person is where the reader returns to",
    );

    assertStrictEquals(executeScreenIntent(screen, { kind: PANEL_INTENT.close }), true, "back");
    assertStrictEquals(screen.openedCombatantId, null, "then the person closes");
    assertStrictEquals(
        executeScreenIntent(screen, { kind: PANEL_INTENT.close }),
        false,
        "and on the ranking there is no rung left to leave",
    );
});

Deno.test("a pinned row still opens from the ranking and closes in one step", () => {
    const screen = createScreenState(
        false,
        false,
        TYPE_STEP_DEFAULT,
        DETAILS_TYPE_STEP_DEFAULT,
        NO_WINDOW_SIZES,
    );
    executeScreenIntent(screen, { kind: PANEL_INTENT.openUnnamed, end: UNNAMED_END.actor });
    assertStrictEquals(screen.openedCombatantId, null, "nobody's row is open under a pinned one");
    assertStrictEquals(screen.openUnnamedEnd, UNNAMED_END.actor, "the pinned row is");
    executeScreenIntent(screen, { kind: PANEL_INTENT.close });
    assertStrictEquals(screen.openUnnamedEnd, null, "and one step back is the ranking");
});

Deno.test("an end left out is pressed from the level over it, never beside a pair or a part", () => {
    const paired = {
        ...createScreenState(
            false,
            false,
            TYPE_STEP_DEFAULT,
            DETAILS_TYPE_STEP_DEFAULT,
            NO_WINDOW_SIZES,
        ),
        openedCombatantId: PERSON,
        pairCombatantId: OTHER,
    };
    assertThrows(
        () =>
            executeScreenIntent(paired, { kind: PANEL_INTENT.openUnnamed, end: UNNAMED_END.actor }),
        AssertionError,
        "pressed from the level over it",
    );
    const parted = {
        ...createScreenState(
            false,
            false,
            TYPE_STEP_DEFAULT,
            DETAILS_TYPE_STEP_DEFAULT,
            NO_WINDOW_SIZES,
        ),
        openedCombatantId: PERSON,
        openPart: { kind: OPENED_PART.plain },
    };
    assertThrows(
        () =>
            executeScreenIntent(parted, { kind: PANEL_INTENT.openUnnamed, end: UNNAMED_END.actor }),
        AssertionError,
        "never from a part's level",
    );
    const opened = {
        ...createScreenState(
            false,
            false,
            TYPE_STEP_DEFAULT,
            DETAILS_TYPE_STEP_DEFAULT,
            NO_WINDOW_SIZES,
        ),
        openedCombatantId: PERSON,
        openUnnamedEnd: UNNAMED_END.actor,
    };
    assertThrows(
        () => executeScreenIntent(opened, { kind: PANEL_INTENT.openRow, combatantId: OTHER }),
        AssertionError,
        "not a pair with somebody",
    );
    assertStrictEquals(opened.pairCombatantId, null, "and the press refused moved nothing");
});

Deno.test("the details window opens on a fight's ranking, and every choice in it moves only it", () => {
    const screen = createScreenState(
        false,
        false,
        TYPE_STEP_DEFAULT,
        DETAILS_TYPE_STEP_DEFAULT,
        NO_WINDOW_SIZES,
    );
    assertStrictEquals(
        executeScreenIntent(screen, { kind: PANEL_INTENT.detailsTab, tab: DETAILS_TAB.turns }),
        false,
        "a choice landing after the window closed moves nothing",
    );
    executeScreenIntent(screen, { kind: PANEL_INTENT.shelf });
    executeScreenIntent(screen, { kind: PANEL_INTENT.openDetails, openedAt: KEPT });
    assertStrictEquals(screen.details?.openedAt, KEPT, "the window opens on the fight pressed");
    assertStrictEquals(screen.details?.tab, DETAILS_TAB.ranking, "on its ranking");
    assertStrictEquals(screen.details?.figure, COURSE_FIGURE.damageDealt, "sorted by damage dealt");
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.detailsFigure,
        figure: COURSE_FIGURE.healthGiven,
    });
    assertStrictEquals(screen.details?.figure, COURSE_FIGURE.healthGiven, "a figure pressed sorts");
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.detailsShape,
        shape: COURSE_SHAPE.cumulative,
    });
    assertStrictEquals(screen.details?.courseShape, COURSE_SHAPE.cumulative, "a shape is chosen");
    const person = { kind: INSPECTED.person, combatantId: PERSON } as const;
    executeScreenIntent(screen, { kind: PANEL_INTENT.inspect, inspected: person });
    assertStrictEquals(screen.details?.inspected?.kind, INSPECTED.person, "a person is centred on");
    executeScreenIntent(screen, { kind: PANEL_INTENT.inspect, inspected: person });
    assertStrictEquals(screen.details?.inspected, null, "and let go of when pressed again");
    assertStrictEquals(screen.isOnShelf, true, "over the shelf, which stays where it was");

    executeScreenIntent(screen, { kind: PANEL_INTENT.pinTurn, turnIndex: 0 });
    assertStrictEquals(screen.details?.turnIndex, 0, "the first turn pins");
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.inspect,
        inspected: { kind: INSPECTED.skill, skillName: "Szarża" },
    });
    assertStrictEquals(
        screen.details?.skillName,
        "Szarża",
        "a skill inspected is the one unfolded",
    );
    assertStrictEquals(screen.details?.turnIndex, 0, "and leaves the pin where it was");
    executeScreenIntent(screen, { kind: PANEL_INTENT.pinTurn, turnIndex: 1 });
    assertStrictEquals(screen.details?.inspected, null, "a turn pinned is what is inspected");

    executeScreenIntent(screen, { kind: PANEL_INTENT.choosePerson, combatantId: PERSON });
    assertStrictEquals(screen.details?.tab, DETAILS_TAB.person, "a person goes to their tab");
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsTab, tab: DETAILS_TAB.effects });
    executeScreenIntent(screen, { kind: PANEL_INTENT.choosePerson, combatantId: OTHER });
    assertStrictEquals(screen.details?.tab, DETAILS_TAB.person, "from whichever tab they were in");
    assertStrictEquals(screen.details?.combatantId, OTHER, "on whoever was chosen");

    assertStrictEquals(executeScreenIntent(screen, { kind: PANEL_INTENT.closeDetails }), true, "x");
    assertStrictEquals(screen.details, null, "the window closes");
    assertStrictEquals(screen.isOnShelf, true, "and the shelf under it stands");
    assertStrictEquals(
        executeScreenIntent(screen, { kind: PANEL_INTENT.closeDetails }),
        false,
        "a window closed twice moves nothing the second time",
    );
});

/**
 * What opened a fight's details closes them where the window stands open on that fight, and moves
 * the window onto its own fight where it stands on another (ADR 0076). The first moment there is
 * toggles as any other, and is not taken for no window (**W5**).
 */
Deno.test("a press on what opened a fight's details closes them, and opens another fight's", () => {
    const screen = createScreenState(
        false,
        false,
        TYPE_STEP_DEFAULT,
        DETAILS_TYPE_STEP_DEFAULT,
        NO_WINDOW_SIZES,
    );
    const pressOpener = (openedAt: number) =>
        executeScreenIntent(screen, { kind: PANEL_INTENT.openDetails, openedAt });
    for (const openedAt of [0, KEPT]) {
        assertStrictEquals(pressOpener(openedAt), true, `${openedAt}: a press opens the window`);
        assertStrictEquals(screen.details?.openedAt, openedAt, `${openedAt}: on its fight`);
        assertStrictEquals(pressOpener(openedAt), true, `${openedAt}: the same press again`);
        assertStrictEquals(screen.details, null, `${openedAt}: closes it`);
    }
    pressOpener(KEPT);
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsTab, tab: DETAILS_TAB.turns });
    assertStrictEquals(pressOpener(KEPT + 1), true, "another fight's opener pressed");
    assertStrictEquals(screen.details?.openedAt, KEPT + 1, "moves the window onto its fight");
    assertStrictEquals(screen.details?.tab, DETAILS_TAB.ranking, "opened afresh on its ranking");
});

Deno.test("the window's ranking is entered rung by rung, and its side and figure close what they name", () => {
    const screen = createScreenState(
        false,
        false,
        TYPE_STEP_DEFAULT,
        DETAILS_TYPE_STEP_DEFAULT,
        NO_WINDOW_SIZES,
    );
    executeScreenIntent(screen, { kind: PANEL_INTENT.openDetails, openedAt: KEPT });
    assertStrictEquals(screen.details?.isSplit, false, "everyone opens as one list");
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsSplit });
    assertStrictEquals(screen.details?.isSplit, true, "and splits a side at a time when asked");
    const row = { kind: DRILL_STEP.row, combatantId: PERSON } as const;
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsDrill, step: row });
    assertStrictEquals(screen.details?.drill.openedCombatantId, PERSON, "a row pressed opens");
    assertStrictEquals(screen.details?.inspected?.kind, INSPECTED.person, "and is centred on");
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.detailsDrill,
        step: { kind: DRILL_STEP.row, combatantId: OTHER },
    });
    assertStrictEquals(screen.details?.drill.pairCombatantId, OTHER, "a row under it is a pair");
    assertStrictEquals(screen.openedCombatantId, null, "and the panel's own screen never moves");
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.detailsFigure,
        figure: COURSE_FIGURE.damageTaken,
    });
    assertStrictEquals(screen.details?.drill.pairCombatantId, null, "a figure closes the pair");
    assertStrictEquals(screen.details?.drill.openedCombatantId, PERSON, "and keeps the person");
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.detailsDrill,
        step: { kind: DRILL_STEP.unnamed, end: UNNAMED_END.actor },
    });
    assertStrictEquals(screen.details?.drill.openUnnamedEnd, UNNAMED_END.actor, "the end opens");
    assertStrictEquals(executeScreenIntent(screen, { kind: PANEL_INTENT.detailsBack }), true);
    assertStrictEquals(screen.details?.drill.openUnnamedEnd, null, "back closes the end first");
    assertStrictEquals(
        screen.details?.drill.openedCombatantId,
        PERSON,
        "then stands on the person",
    );
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.detailsDrill,
        step: { kind: DRILL_STEP.part, part: { kind: OPENED_PART.plain } },
    });
    assertStrictEquals(screen.details?.drill.openPart?.kind, OPENED_PART.plain, "a part opens");
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsSide, side: SIDE_CHOICE.reader });
    assertStrictEquals(screen.details?.drill.openedCombatantId, null, "a side closes everything");
    assertStrictEquals(screen.details?.drill.openPart, null, "to the last rung");
    assertStrictEquals(
        executeScreenIntent(screen, { kind: PANEL_INTENT.detailsBack }),
        false,
        "and on the ranking there is no rung left to leave",
    );
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsDrill, step: row });
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsBack });
    assertStrictEquals(
        screen.details?.inspected?.kind,
        INSPECTED.person,
        "the person stays centred",
    );
    executeScreenIntent(screen, {
        kind: PANEL_INTENT.detailsDrill,
        step: { kind: DRILL_STEP.unnamed, end: UNNAMED_END.target },
    });
    assertStrictEquals(screen.details?.inspected, null, "until an end nobody stands behind opens");
});

Deno.test("the window's options cover its tabs, and a step chosen there is the window's alone", () => {
    const screen = createScreenState(
        false,
        false,
        TYPE_STEP_DEFAULT,
        DETAILS_TYPE_STEP_DEFAULT,
        NO_WINDOW_SIZES,
    );
    const small = { kind: PANEL_INTENT.detailsTypeStep, step: TYPE_STEP.small } as const;
    assertStrictEquals(executeScreenIntent(screen, small), false, "no window, no choice");
    assertStrictEquals(screen.detailsTypeStep, DETAILS_TYPE_STEP_DEFAULT, "and nothing chosen");
    executeScreenIntent(screen, { kind: PANEL_INTENT.openDetails, openedAt: KEPT });
    assertStrictEquals(screen.details?.isOnOptions, false, "the window opens on its tabs");
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsOptions });
    assertStrictEquals(screen.details?.isOnOptions, true, "its options cover them when asked");
    assertStrictEquals(executeScreenIntent(screen, small), true, "a step chosen moves the window");
    assertStrictEquals(screen.detailsTypeStep, TYPE_STEP.small, "to that step");
    assertStrictEquals(screen.typeStep, TYPE_STEP_DEFAULT, "and never the panel's");
    assertStrictEquals(executeScreenIntent(screen, small), false, "the same step again is none");
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsOptions });
    assertStrictEquals(screen.details?.isOnOptions, false, "the control puts them away again");
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsOptions });
    executeScreenIntent(screen, { kind: PANEL_INTENT.detailsTab, tab: DETAILS_TAB.turns });
    assertStrictEquals(screen.details?.isOnOptions, false, "and so does a tab pressed over them");
    assertStrictEquals(screen.details?.tab, DETAILS_TAB.turns, "which opens");
});
