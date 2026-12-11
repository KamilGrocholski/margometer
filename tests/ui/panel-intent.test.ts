/**
 * What a press asks for, read off the marks the panel writes: every mark to the intent it states,
 * and a mark of ours stating a value nothing of ours writes to a failure rather than a guess.
 */

import { assertEquals, assertInstanceOf, assertStrictEquals } from "@std/assert";
import { COURSE_FIGURE } from "#/src/core/fight-statistics.ts";
import { PANEL_WINDOW, STORAGE_CHOICE, TYPE_STEP } from "#/src/ui/panel-choice.ts";
import type { PanelTarget } from "#/src/ui/panel-document.ts";
import {
    LIVE_FIGHT_MARK,
    MarkValueUnknown,
    PANEL_INTENT,
    PANEL_MARK,
    PLAIN_MARK,
    readPanelIntent,
} from "#/src/ui/panel-intent.ts";
import { UNNAMED_END } from "#/src/ui/panel-content.ts";
import { COURSE_SHAPE, DETAILS_TAB, DRILL_STEP, INSPECTED } from "#/src/ui/panel-details.ts";
import { OPENED_PART, PANEL_METRIC, SIDE_CHOICE } from "#/src/ui/panel-screen.ts";

Deno.test("every mark the panel writes states the intent the runtime is handed", () => {
    const cases = [
        [PANEL_MARK.screen, PANEL_METRIC.healthGiven, {
            kind: PANEL_INTENT.metric,
            metric: PANEL_METRIC.healthGiven,
        }],
        [PANEL_MARK.side, SIDE_CHOICE.opposing, {
            kind: PANEL_INTENT.side,
            side: SIDE_CHOICE.opposing,
        }],
        [PANEL_MARK.row, "-255967", { kind: PANEL_INTENT.openRow, combatantId: -255967 }],
        [PANEL_MARK.unnamed, UNNAMED_END.target, {
            kind: PANEL_INTENT.openUnnamed,
            end: UNNAMED_END.target,
        }],
        [PANEL_MARK.skill, "Dotyk anioła", {
            kind: PANEL_INTENT.openPart,
            part: { kind: OPENED_PART.skill, name: "Dotyk anioła" },
        }],
        [PANEL_MARK.source, "poison", {
            kind: PANEL_INTENT.openPart,
            part: { kind: OPENED_PART.source, source: "poison" },
        }],
        [PANEL_MARK.kind, "fire", {
            kind: PANEL_INTENT.openPart,
            part: { kind: OPENED_PART.element, element: "fire" },
        }],
        [PANEL_MARK.plain, PLAIN_MARK, {
            kind: PANEL_INTENT.openPart,
            part: { kind: OPENED_PART.plain },
        }],
        [PANEL_MARK.fight, LIVE_FIGHT_MARK, { kind: PANEL_INTENT.showLive }],
        [PANEL_MARK.fight, "1790000000000", {
            kind: PANEL_INTENT.showKept,
            openedAt: 1790000000000,
        }],
        [PANEL_MARK.pin, "1790000000000", { kind: PANEL_INTENT.pin, openedAt: 1790000000000 }],
        [PANEL_MARK.storage, STORAGE_CHOICE.session, {
            kind: PANEL_INTENT.storage,
            choice: STORAGE_CHOICE.session,
        }],
        [PANEL_MARK.typeStep, TYPE_STEP.medium, {
            kind: PANEL_INTENT.typeStep,
            step: TYPE_STEP.medium,
        }],
        [PANEL_MARK.resetSize, PANEL_WINDOW.helper, {
            kind: PANEL_INTENT.resetSize,
            window: PANEL_WINDOW.helper,
        }],
        [PANEL_MARK.helperFold, "", { kind: PANEL_INTENT.fold, window: PANEL_WINDOW.helper }],
        [PANEL_MARK.save, "", { kind: PANEL_INTENT.saveFile }],
        [PANEL_MARK.shelf, "", { kind: PANEL_INTENT.shelf }],
        [PANEL_MARK.options, "", { kind: PANEL_INTENT.options }],
        [PANEL_MARK.fold, "", { kind: PANEL_INTENT.fold, window: PANEL_WINDOW.meter }],
        [PANEL_MARK.back, "", { kind: PANEL_INTENT.close }],
        [PANEL_MARK.detailsOpen, "1786000000000", {
            kind: PANEL_INTENT.openDetails,
            openedAt: 1786000000000,
        }],
        [PANEL_MARK.detailsClose, "", { kind: PANEL_INTENT.closeDetails }],
        [PANEL_MARK.detailsTab, DETAILS_TAB.effects, {
            kind: PANEL_INTENT.detailsTab,
            tab: DETAILS_TAB.effects,
        }],
        [PANEL_MARK.detailsSide, SIDE_CHOICE.opposing, {
            kind: PANEL_INTENT.detailsSide,
            side: SIDE_CHOICE.opposing,
        }],
        [PANEL_MARK.detailsTurn, "0", { kind: PANEL_INTENT.pinTurn, turnIndex: 0 }],
        [PANEL_MARK.detailsPerson, "-7", { kind: PANEL_INTENT.choosePerson, combatantId: -7 }],
        [PANEL_MARK.detailsInspect, "skill:Szarża", {
            kind: PANEL_INTENT.inspect,
            inspected: { kind: INSPECTED.skill, skillName: "Szarża" },
        }],
        [PANEL_MARK.detailsFigure, COURSE_FIGURE.blowsCritical, {
            kind: PANEL_INTENT.detailsFigure,
            figure: COURSE_FIGURE.blowsCritical,
        }],
        [PANEL_MARK.detailsShape, COURSE_SHAPE.cumulative, {
            kind: PANEL_INTENT.detailsShape,
            shape: COURSE_SHAPE.cumulative,
        }],
        [PANEL_MARK.detailsDrill, "unnamed:target", {
            kind: PANEL_INTENT.detailsDrill,
            step: { kind: DRILL_STEP.unnamed, end: UNNAMED_END.target },
        }],
        [PANEL_MARK.detailsBack, "", { kind: PANEL_INTENT.detailsBack }],
        [PANEL_MARK.detailsSplit, "", { kind: PANEL_INTENT.detailsSplit }],
        [PANEL_MARK.detailsOptions, "", { kind: PANEL_INTENT.detailsOptions }],
        [PANEL_MARK.detailsTypeStep, TYPE_STEP.large, {
            kind: PANEL_INTENT.detailsTypeStep,
            step: TYPE_STEP.large,
        }],
    ] as const;
    for (const [mark, markValue, intent] of cases) {
        assertEquals(readMark(mark, markValue), intent, `${mark}="${markValue}"`);
    }
    // **W5**: the first id there is reads as one, and is not taken for nothing.
    assertEquals(readMark(PANEL_MARK.row, "0"), { kind: PANEL_INTENT.openRow, combatantId: 0 });
});

function readMark(name: string, markValue: string) {
    return readPanelIntent(composeTarget({ [name]: markValue }));
}

function composeTarget(marks: Record<string, string>): PanelTarget {
    return { getAttribute: (name) => marks[name] ?? null };
}

Deno.test("a value no mark of ours writes is a failure naming the mark, never a default", () => {
    const strays = [
        [PANEL_MARK.screen, "damage"],
        [PANEL_MARK.side, "ours"],
        [PANEL_MARK.row, "Gracz 1"],
        [PANEL_MARK.unnamed, "both"],
        [PANEL_MARK.fight, "yesterday"],
        [PANEL_MARK.pin, ""],
        [PANEL_MARK.storage, "disk"],
        [PANEL_MARK.typeStep, "12"],
        [PANEL_MARK.resetSize, "standing"],
        [PANEL_MARK.detailsOpen, "now"],
        [PANEL_MARK.detailsTab, "graph"],
        [PANEL_MARK.detailsSide, "ours"],
        [PANEL_MARK.detailsTurn, ""],
        [PANEL_MARK.detailsPerson, "Gracz 1"],
        [PANEL_MARK.detailsInspect, "holder:1"],
        [PANEL_MARK.detailsFigure, "turnsTaken"],
        [PANEL_MARK.detailsShape, "lines"],
        [PANEL_MARK.detailsDrill, "row:Gracz 1"],
        [PANEL_MARK.detailsTypeStep, "14"],
    ] as const;
    for (const [mark, markValue] of strays) {
        const failure = readMark(mark, markValue);
        assertInstanceOf(failure, MarkValueUnknown, `${mark}="${markValue}"`);
        assertStrictEquals(failure.mark, mark, `${mark}="${markValue}" names the mark`);
    }
});

Deno.test("a press on nothing of ours asks for nothing; marks are read in develop's order", () => {
    assertStrictEquals(readPanelIntent(composeTarget({})), null, "an unmarked element");
    const bareTarget = { getAttribute: undefined } as unknown as PanelTarget;
    assertStrictEquals(
        readPanelIntent(bareTarget),
        null,
        "and a node that states no attributes at all",
    );
    // Two marks on one node are read in `develop`'s order: the row before the way back.
    const both = composeTarget({ [PANEL_MARK.row]: "7", [PANEL_MARK.back]: "" });
    assertEquals(readPanelIntent(both), { kind: PANEL_INTENT.openRow, combatantId: 7 });
    // A ranking row of the details window is entered, and pointing at it is what inspects.
    const entered = composeTarget({
        [PANEL_MARK.detailsDrill]: "row:7",
        [PANEL_MARK.detailsInspect]: "person:7",
    });
    assertEquals(readPanelIntent(entered), {
        kind: PANEL_INTENT.detailsDrill,
        step: { kind: DRILL_STEP.row, combatantId: 7 },
    });
});
