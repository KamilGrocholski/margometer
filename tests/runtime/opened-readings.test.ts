/**
 * What stands under the rows a reader opened, asked with screens built by hand: a person's row
 * and an end left out open at once, which is the rung under that person's figure, and the same
 * pair with a mark naming the other end, which no row of that screen writes.
 */

import { assert, assertExists, assertStrictEquals } from "@std/assert";
import { composeFightView } from "#/src/core/fight-session.ts";
import { tallyFightState } from "#/src/runtime/fight-state.ts";
import { presentOpenedLevels } from "#/src/runtime/panel-frame.ts";
import { lookupPinnedCase, presentOpenedLevel, UNNAMED_END } from "#/src/ui/panel-content.ts";
import {
    DETAILS_TYPE_STEP_DEFAULT,
    NO_WINDOW_SIZES,
    TYPE_STEP_DEFAULT,
} from "#/src/ui/panel-choice.ts";
import { createScreenState, PANEL_METRIC } from "#/src/ui/panel-screen.ts";
import { lookupRecordedFight, replayRecordedFight } from "#/tests/recorded-fights.ts";

const HILDUR = "captures/2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json";

Deno.test("a person's row and the end their figure left out open at once are the rung under it", () => {
    const view = composeFightView(replayRecordedFight(lookupRecordedFight(HILDUR)));
    assertExists(view, "the recording opens a fight");
    const reading = tallyFightState(view);
    const metric = PANEL_METRIC.damageTaken;
    const end = UNNAMED_END.actor;
    assertExists(lookupPinnedCase(metric, end), "this screen has a pinned row to open");
    const { statistics } = reading.figures;
    const person = [...view.roster.byId.keys()].find((combatantId) =>
        presentOpenedLevel(statistics, view.roster, metric, combatantId)?.byOtherEnd.halfNamed
            ?.doesOpenPair
    );
    assertExists(person, "and somebody whose figure left that end out");
    const screen = {
        ...createScreenState(
            false,
            false,
            TYPE_STEP_DEFAULT,
            DETAILS_TYPE_STEP_DEFAULT,
            NO_WINDOW_SIZES,
        ),
        metric: metric,
    };

    const pinned = presentOpenedLevels(statistics, view, { ...screen, openUnnamedEnd: end });
    assert(pinned.unnamed !== null, "a pinned row alone opens");
    const row = presentOpenedLevels(statistics, view, { ...screen, openedCombatantId: person });
    assert(row.opened !== null, "and so does a person's row alone");
    assertStrictEquals(row.unnamedCut, null, "with nothing under it until the end is pressed");

    const both = presentOpenedLevels(statistics, view, {
        ...screen,
        openUnnamedEnd: end,
        openedCombatantId: person,
    });
    assert(both.opened !== null, "the two open at once keep the person's figure");
    assertStrictEquals(both.unnamed, null, "and draw no pinned level beside it");
    assertExists(both.unnamedCut, "but the rung under it");
    assertStrictEquals(both.unnamedCut.opened, "person", "which is that person's own keys");
    assertStrictEquals(both.unnamedCut.row.combatantId, person, "and nobody else's");
    assertStrictEquals(
        both.unnamedCut.total,
        both.opened.byOtherEnd.halfNamed?.figure,
        "totalling the row it was opened from",
    );

    const otherEnd = UNNAMED_END.target;
    const stray = presentOpenedLevels(statistics, view, {
        ...screen,
        openUnnamedEnd: otherEnd,
        openedCombatantId: person,
    });
    assertStrictEquals(stray.unnamedCut, null, "a mark naming the other end opens nothing here");
});

/**
 * The keys are kept beside the figure and asserted to balance over the fight, not per person, so
 * a row they fall short of is built here by moving one point: the row stays shut, and a press left
 * over on it draws no level that would not add up to it.
 */
Deno.test("an end left out whose keys fall short of it opens nothing", () => {
    const view = composeFightView(replayRecordedFight(lookupRecordedFight(HILDUR)));
    assertExists(view, "the recording opens a fight");
    const reading = tallyFightState(view);
    const metric = PANEL_METRIC.damageTaken;
    const { statistics } = reading.figures;
    const person = [...view.roster.byId.keys()].find((combatantId) =>
        presentOpenedLevel(statistics, view.roster, metric, combatantId)?.byOtherEnd.halfNamed
            ?.doesOpenPair
    );
    assertExists(person, "somebody's figure left the striker out");
    const figures = statistics.byCombatantId.get(person);
    assertExists(figures, "and their figures are kept");
    figures.damageTakenFromNobody -= 1;
    const drill = presentOpenedLevel(statistics, view.roster, metric, person);
    assertStrictEquals(drill?.byOtherEnd.halfNamed?.doesOpenPair, false, "the row no longer opens");
    const screen = {
        ...createScreenState(
            false,
            false,
            TYPE_STEP_DEFAULT,
            DETAILS_TYPE_STEP_DEFAULT,
            NO_WINDOW_SIZES,
        ),
        metric: metric,
    };
    const both = presentOpenedLevels(statistics, view, {
        ...screen,
        openUnnamedEnd: UNNAMED_END.actor,
        openedCombatantId: person,
    });
    assertStrictEquals(both.unnamedCut, null, "and a press left over on it draws nothing");
});
