/**
 * The details window a kept fight opens from its shelf row (ADR 0058): it opens over the game and
 * not over the panel's own screen, every tab draws, a turn pressed is pinned and inspected, the line
 * under it says the turn the pointer is over, and the window closes on its control and on a press
 * of the other button inside it, leaving the panel where it was.
 */

import { expect, type PanelHandle, test } from "./panel-fixture.ts";

/** A recording whose fight reaches its end, which is where a fight is kept. */
const ENDING = "captures/2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0.json";
const WINDOW = ".MargoMeter-details";
const OPEN = "[data-details]";
const TAB = "[data-details-tab]";
const TURN_COLUMN = ".details-column[data-details-turn]";
const INSPECTOR = ".details-inspector";
const READOUT = ".details-readout";

test.use({ recording: ENDING });

test("a fight that ended opens its details from the shelf, over the game", async ({ panel }) => {
    await openDetails(panel);
    const window = panel.at(WINDOW);
    await expect(window, "the window stands").toBeVisible();
    await expect(panel.at(`${WINDOW} ${TAB}`), "with a tab for each view").toHaveCount(6);
    await expect(panel.at(`${WINDOW} .details-tile`), "the overview opens on its figures")
        .not.toHaveCount(0);
    await expect(panel.at(INSPECTOR), "and the inspector stands beside it").toBeVisible();
    await expect(panel.at(".list .row[data-fight]"), "the shelf under it stays where it was")
        .not.toHaveCount(0);
    await panel.expectHonest("the details window opened");
});

/** The shelf, and the first row on it that offers its details. */
async function openDetails(panel: PanelHandle): Promise<void> {
    await panel.at("[data-shelf]").click();
    const offered = panel.at(`.list .row ${OPEN}`);
    await expect(offered, "a fight that ended offers its details").not.toHaveCount(0);
    await offered.first().click();
}

test("every tab draws, and none gives way", async ({ panel }) => {
    await openDetails(panel);
    const tabs = panel.at(`${WINDOW} .details-bar ${TAB}`);
    const count = await tabs.count();
    for (let index = 0; index < count; index += 1) {
        const tab = tabs.nth(index);
        const name = await tab.getAttribute("data-details-tab");
        await tab.click();
        const chosen = panel.at(
            `${WINDOW} .details-bar .details-chosen[data-details-tab="${name}"]`,
        );
        await expect(chosen, `${name}: the tab pressed is the one chosen`).toHaveCount(1);
        await expect(panel.at(`${WINDOW} .details-block`), `${name}: it draws`).not.toHaveCount(0);
        await panel.expectHonest(`the ${name} tab`);
    }
});

test("a turn pressed is pinned and inspected, and the line says the turn pointed at", async ({ panel }) => {
    await openDetails(panel);
    const column = panel.at(TURN_COLUMN).nth(3);
    await column.hover();
    await expect(panel.at(READOUT), "the line under the window says the turn").toContainText("#4");
    await column.click();
    await expect(panel.at(`${TURN_COLUMN}.details-chosen`), "the turn is pinned").toHaveCount(1);
    await expect(panel.at(`${INSPECTOR} .details-heading`).first(), "and inspected")
        .toContainText("#4");
    await panel.expectHonest("a turn pinned");
});

test("the window closes on its control, and on the other button inside it", async ({ panel }) => {
    await openDetails(panel);
    await panel.at("[data-details-close]").click();
    await expect(panel.at(WINDOW), "the control closes it").toBeHidden();
    await expect(panel.at(".list .row[data-fight]"), "and the shelf stays open").not.toHaveCount(0);

    await panel.at(`.list .row ${OPEN}`).first().click();
    await expect(panel.at(WINDOW), "it opens again").toBeVisible();
    await panel.at(`${WINDOW} .details-main`).click({ button: "right" });
    await expect(panel.at(WINDOW), "the other button inside it closes it").toBeHidden();
    await expect(panel.at(".list .row[data-fight]"), "and leaves the shelf where it was")
        .not.toHaveCount(0);
});
