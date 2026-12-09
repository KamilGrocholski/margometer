/**
 * The details window a kept fight opens from its shelf row (ADR 0058): it opens over the game on
 * its ranking, every tab draws, a turn pressed is pinned and inspected, the line under it says the
 * turn the pointer is over, what the pointer is over is centred on without the inspector moving
 * (ADR 0061), and the window closes on its control and on a press of the other button inside it.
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
const RANKING_ROW = ".details-table-row[data-details-inspect]";
const TURN_BAND = "[data-details-turn][data-details-focused]";
const FOCUSED = "data-details-focused";

test.use({ recording: ENDING });

test("a fight that ended opens its details from the shelf, over the game", async ({ panel }) => {
    await openDetails(panel);
    const window = panel.at(WINDOW);
    await expect(window, "the window stands").toBeVisible();
    await expect(panel.at(`${WINDOW} ${TAB}`), "with a tab for each view").toHaveCount(8);
    await expect(panel.at(`${WINDOW} .details-chosen${TAB}`), "opened on the ranking")
        .toHaveAttribute("data-details-tab", "ranking");
    await expect(panel.at(`${WINDOW} ${RANKING_ROW}`), "which ranks everybody").not.toHaveCount(0);
    await expect(panel.at(`${WINDOW} .details-line ${TURN_BAND}`), "under the line of turns")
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
    await panel.at(`${WINDOW} [data-details-tab="ranking"]`).click();
    await expect(panel.at(`${WINDOW} .details-added`).filter({ hasText: "+" }), "the turn added")
        .not.toHaveCount(0);
    const heights = await panel.at(RANKING_ROW).evaluateAll((rows) =>
        rows.map((row) => Math.round(row.getBoundingClientRect().height))
    );
    expect(new Set(heights).size, "and every row of the ranking keeps one height").toBe(1);
    await panel.expectHonest("a turn pinned");
});

test("what the pointer is over is centred on, and the inspector stays where it stood", async ({ panel }) => {
    await openDetails(panel);
    const inspector = panel.at(INSPECTOR);
    const standing = await inspector.boundingBox();
    const row = panel.at(RANKING_ROW).first();
    await row.hover();
    await expect(row, "a person pointed at is centred on").toHaveAttribute(FOCUSED, "person");
    await expect(panel.at(WINDOW), "and the window says so").toHaveAttribute(
        "data-details-focus",
        "on",
    );
    const band = panel.at(`${WINDOW} .details-line ${TURN_BAND}`).nth(2);
    await band.hover();
    await expect(band, "a turn pointed at is its taker's").toHaveAttribute(FOCUSED, "source");
    await expect(panel.at(`[${FOCUSED}="source"]${RANKING_ROW}`), "and so is the taker's row")
        .toHaveCount(1);
    await panel.at(`${WINDOW} [data-details-tab="course"]`).click();
    const before = await panel.at(`${INSPECTOR} .details-heading:visible`).allTextContents();
    await panel.at(`${WINDOW} .details-label[data-details-figure="damageTaken"]`).first().hover();
    const after = await panel.at(`${INSPECTOR} .details-heading:visible`).allTextContents();
    expect(after, "a figure pointed at ranks the inspector by it").not.toEqual(before);
    expect(await inspector.boundingBox(), "and the inspector never moved").toEqual(standing);
    await panel.expectHonest("the window centred on what the pointer is over");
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

test.describe("the chart on the panel's bar", () => {
    /** Enough of the recording for the fight to be under way and nowhere near its end. */
    const FED_THROUGH = 5;
    const CHART = ".MargoMeter-titlebar .titlebar-button-details";
    const CARD_OPEN = ".MargoMeter-card:not(.card-hidden)";
    /** What the chart says on its card while the fight goes on, and once it can open it. */
    const AHEAD = "Szczegóły walki otworzą się, gdy walka się skończy";
    const OFFERED = "Szczegóły tej walki: tura po turze, umiejętności, efekty i odnowienia";
    test.use({ fedThrough: FED_THROUGH });

    test("stands from the fight's start, and opens its details once it has ended", async ({ panel }) => {
        const chart = panel.at(CHART);
        await expect(chart, "the chart stands while the fight goes on").toBeVisible();
        await expect(chart, "stating no fight to open").not.toHaveAttribute("data-details");
        await chart.hover();
        await expect(panel.at(CARD_OPEN), "and says it waits for the end").toContainText(AHEAD);
        await chart.click();
        await expect(panel.at(WINDOW), "a press on it opens nothing").toBeHidden();

        await panel.feed(await panel.remaining());
        await expect(chart, "the fight over and kept, it states the fight").toHaveAttribute(
            "data-details",
        );
        await panel.at(".MargoMeter-titlebar").hover({ position: { x: 4, y: 4 } });
        await chart.hover();
        await expect(panel.at(CARD_OPEN), "and says what it opens").toContainText(OFFERED);
        await chart.click();
        await expect(panel.at(WINDOW), "a press opens the details, no shelf needed").toBeVisible();
        await expect(panel.at(".list .row[data-fight]"), "and the shelf stays shut").toHaveCount(0);
        await panel.expectHonest("the details opened from the bar");
    });
});
