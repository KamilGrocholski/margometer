/**
 * The details window a fight opens from its shelf row (ADR 0058), the live one followed to its end
 * from the bar (ADR 0075): it opens over the game on its ranking, every tab draws, a turn pressed is
 * pinned and inspected, the line under it says the turn pointed at, which is centred on without the
 * inspector moving (ADR 0061), the log tells every turn on a card (ADR 0065), the ranking is entered
 * as the panel's is and split a side at a time (ADR 0066), a lost turn says what took it (ADR 0069),
 * and the window closes on its control and not on a press of the other button (ADR 0062).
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
    await expect(tabs, "the window stands with a tab for each view").toHaveCount(8);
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
    // The line's band of the same turn stands over its column, and takes the pointer for it.
    const column = panel.at(TURN_COLUMN).nth(3);
    await column.hover({ force: true });
    await expect(panel.at(READOUT), "the line under the window says the turn").toContainText("#4");
    await column.click({ force: true });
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

test("a press anywhere on a chart pins the turn under it, selects nothing, and the place stays", async ({ panel }) => {
    await openDetails(panel);
    await panel.at(`${WINDOW} [data-details-tab="overview"]`).click();
    const main = panel.at(`${WINDOW} .details-main`);
    await main.hover();
    await panel.page.mouse.wheel(0, 600);
    await expect.poll(() => main.evaluate((element) => element.scrollTop), "scrolled down")
        .toBeGreaterThan(0);
    const scrolled = await main.evaluate((element) => element.scrollTop);
    const track = panel.at(
        `${WINDOW} .details-main .details-row:not(.details-axis):not(.details-row-bare) .details-track`,
    )
        .nth(6);
    const box = await track.boundingBox();
    expect(box, "a track stands to press").not.toBeNull();
    // Pressed over the top edge of a person's row, where no bar reaches, and slid along it.
    await panel.page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 4, (box?.y ?? 0) + 2);
    await panel.page.mouse.down();
    await panel.page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + 2, {
        steps: 6,
    });
    await panel.page.mouse.up();
    await expect(panel.at(`${TURN_COLUMN}.details-chosen`), "a turn is pinned").not.toHaveCount(0);
    expect(await main.evaluate((element) => element.scrollTop), "and the column stayed put")
        .toBe(scrolled);
    // A slide begun on a row's name, across the names under it and into the chart.
    const label = panel.at(`${WINDOW} .details-main .details-row:not(.details-axis) .details-label`)
        .nth(6);
    const named = await label.boundingBox();
    await panel.page.mouse.move((named?.x ?? 0) + 2, (named?.y ?? 0) + 4);
    await panel.page.mouse.down();
    await panel.page.mouse.move((named?.x ?? 0) + 40, (named?.y ?? 0) + 120, { steps: 8 });
    await panel.page.mouse.up();
    // The panel stands in a shadow root, whose selection the document does not report.
    const selected = await panel.at(WINDOW).evaluate((element) => {
        const root = element.getRootNode();
        return "getSelection" in root && typeof root.getSelection === "function"
            ? String(root.getSelection())
            : String(document.getSelection());
    });
    expect(selected, "nothing was selected on the way").toBe("");
    await panel.expectHonest("a turn pinned off the bars");
});

test("the course pins the turn under the pointer with no press", async ({ panel }) => {
    await openDetails(panel);
    await panel.at(`${WINDOW} [data-details-tab="course"]`).click();
    // A figure's heading draws nothing of its own, and stands as a line of words over its sides.
    const bare = await panel.at(`${WINDOW} .details-main .details-row-bare`).first().boundingBox();
    const side = await panel.at(`${WINDOW} .details-main .details-row-indented`).first()
        .boundingBox();
    expect(bare?.height ?? 0, "a heading is shorter than a side's row").toBeLessThan(
        (side?.height ?? 0) / 2,
    );
    const heading = panel.at(`${WINDOW} .details-line .details-heading`).first();
    const track = panel.at(
        `${WINDOW} .details-main .details-row:not(.details-axis):not(.details-row-bare) .details-track`,
    )
        .first();
    const box = await track.boundingBox();
    expect(box, "a track stands to point at").not.toBeNull();
    await panel.page.mouse.move((box?.x ?? 0) + 1, (box?.y ?? 0) + 2);
    await expect(heading, "the first turn, pointed at").toHaveText("Po turze #1");
    await panel.page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) - 2, (box?.y ?? 0) + 2, {
        steps: 4,
    });
    await expect(heading, "and the last, as the pointer reaches it").toHaveText("Po turze #275");
    await panel.expectHonest("the course following the pointer");
});

test("a heading pressed sorts the ranking by its figure, and no heading changes its width", async ({ panel }) => {
    await openDetails(panel);
    const headings = panel.at(`${WINDOW} .details-table-head .details-press`);
    await expect(headings, "a heading a figure").toHaveCount(4);
    const count = await headings.count();
    const readWidths = () =>
        headings.evaluateAll((cells) =>
            cells.map((cell) => [Math.round(cell.getBoundingClientRect().width), cell.scrollWidth])
        );
    const standing = await readWidths();
    for (let index = 0; index < count; index += 1) {
        await headings.nth(index).click();
        await expect(panel.at(`${WINDOW} .details-table-head .details-chosen`), "one is chosen")
            .toHaveCount(1);
        expect(await headings.nth(index).getAttribute("class"), "the heading pressed")
            .toContain("details-chosen");
        expect(await readWidths(), "and every heading keeps its width, its words inside it")
            .toEqual(standing);
        const figures = await panel.at(`${WINDOW} ${RANKING_ROW}`).evaluateAll(
            (rows, place) =>
                rows.map((row) => {
                    const cell = row.querySelectorAll(".details-table-cell")[place];
                    const digits = [...(cell?.lastChild?.textContent ?? "")]
                        .filter((character) => character >= "0" && character <= "9");
                    return Number(digits.join(""));
                }),
            index,
        );
        expect(figures[0] ?? 0, "the first row ranks highest by it").toBeGreaterThanOrEqual(
            Math.max(...figures.slice(1, 5)),
        );
    }
    await panel.expectHonest("the ranking sorted by every heading");
});

test("the log holds every turn, a pin on the line scrolls to it, and a row tells its turn on a card", async ({ panel }) => {
    await openDetails(panel);
    await panel.at(`${WINDOW} [data-details-tab="turns"]`).click();
    const rows = panel.at(`${WINDOW} .details-log-row`);
    const columns = panel.at(`${WINDOW} .details-line ${TURN_COLUMN}`);
    const turnCount = await columns.count();
    await expect(rows, "a row a turn of the line").toHaveCount(turnCount);
    // A part the row has no room for is hidden whole and counted, never cut at the edge.
    const cut = await panel.at(`${WINDOW} .details-log-parts`).evaluateAll((all) =>
        all.filter((parts) => {
            const edge = parts.getBoundingClientRect().right;
            return [...parts.children].some((cell) =>
                getComputedStyle(cell).display !== "none" &&
                cell.getBoundingClientRect().right > edge + 1
            );
        }).length
    );
    expect(cut, "no row shows a part past its edge").toBe(0);

    await columns.nth(turnCount - 3).click({ force: true });
    const pinned = panel.at(`${WINDOW} .details-log-row.details-chosen`);
    await expect(pinned, "the turn pinned on the line is marked in the log").toHaveCount(1);
    const main = await panel.at(`${WINDOW} .details-main`).boundingBox();
    const row = await pinned.boundingBox();
    expect(main, "the main column stands").not.toBeNull();
    expect(row, "and the pinned row in it").not.toBeNull();
    const [column, shown] = [main ?? { y: 0, height: 0 }, row ?? { y: 0, height: 0 }];
    expect(shown.y, "the log scrolled down to the pinned row").toBeGreaterThanOrEqual(column.y);
    expect(shown.y + shown.height, "and holds it whole").toBeLessThanOrEqual(
        column.y + column.height + 1,
    );
    // ADR 0072: a pin above the view brings its row in under the key, which stays over the column.
    await columns.nth(1).click({ force: true });
    const key = await panel.at(`${WINDOW} .details-main .details-legend`).boundingBox();
    const early = await pinned.boundingBox();
    expect(key, "the log draws its key").not.toBeNull();
    expect(early, "and the row pinned near the start").not.toBeNull();
    const [keyed, risen] = [key ?? { y: 0, height: 0 }, early ?? { y: 0, height: 0 }];
    expect(keyed.y, "the key stands at the column's top").toBeGreaterThanOrEqual(column.y - 1);
    expect(risen.y, "and the row stands under it, not behind it").toBeGreaterThanOrEqual(
        keyed.y + keyed.height - 1,
    );

    await rows.first().hover();
    await expect(panel.at(`${WINDOW} .details-tip.details-tip-shown`), "the card tells the turn")
        .toContainText("#1 ");
    await panel.at(`${WINDOW} .details-bar`).hover();
    await expect(panel.at(`${WINDOW} .details-tip.details-tip-shown`), "and goes off the log")
        .toHaveCount(0);
    await panel.expectHonest("the log of turns");
});

test("a tab's key stands over its chart, and stays in view as the column scrolls to its end", async ({ panel }) => {
    await openDetails(panel);
    const main = panel.at(`${WINDOW} .details-main`);
    let scrolledCount = 0;
    for (const tab of ["skills", "effects", "person", "course"]) {
        await panel.at(`${WINDOW} [data-details-tab="${tab}"]`).click();
        const key = panel.at(`${WINDOW} .details-main .details-legend`).first();
        await expect(key, `${tab}: the tab keys its signs`).toBeVisible();
        const scrolled = await main.evaluate((element) => {
            element.scrollTop = element.scrollHeight;
            return element.scrollTop;
        });
        if (scrolled > 0) scrolledCount += 1;
        const column = await main.boundingBox();
        const shown = await key.boundingBox();
        expect(column, `${tab}: the main column stands`).not.toBeNull();
        expect(shown, `${tab}: and its key`).not.toBeNull();
        const [area, box] = [column ?? { y: 0, height: 0 }, shown ?? { y: 0, height: 0 }];
        expect(box.y, `${tab}: the key is not scrolled off the top`).toBeGreaterThanOrEqual(
            area.y - 1,
        );
        expect(box.y + box.height, `${tab}: nor below the bottom`).toBeLessThanOrEqual(
            area.y + area.height + 1,
        );
    }
    expect(scrolledCount, "a tab ran past the column, so the key was held through a scroll")
        .toBeGreaterThan(0);
    await panel.expectHonest("the keys of the tabs");
});

/**
 * A key reads level: every word as far from its sign, every sign at the middle of a room of one
 * height, every mark on that room's foot, a lost turn's stub included, and every line of the key starting at its
 * edge, a run it wrapped to as well.
 */
test("every key reads level, a word as far from each sign and a wrapped run at its edge", async ({ panel }) => {
    await openDetails(panel);
    const tabs = panel.at(`${WINDOW} .details-bar ${TAB}`);
    await expect(tabs, "the window stands with a tab for each view").toHaveCount(8);
    const count = await tabs.count();
    let wrappedCount = 0;
    for (let index = 0; index < count; index += 1) {
        const tab = tabs.nth(index);
        const name = await tab.getAttribute("data-details-tab");
        await tab.click();
        const keys = panel.at(`${WINDOW} .details-legend`);
        const measured = await keys.evaluateAll((elements) =>
            elements.map((key) => {
                const edge = key.getBoundingClientRect().left;
                const gaps: number[] = [];
                const heights: number[] = [];
                const strays: number[] = [];
                const offsets: number[] = [];
                const indents: number[] = [];
                let lineTop = Number.NEGATIVE_INFINITY;
                let wrapped = 0;
                for (const run of key.children) {
                    const head = run.firstElementChild?.getBoundingClientRect();
                    if (head === undefined) continue;
                    if (head.top > lineTop + 1) {
                        if (lineTop > Number.NEGATIVE_INFINITY) wrapped += 1;
                        indents.push(head.left - edge);
                    }
                    lineTop = head.top;
                    for (const said of run.querySelectorAll(":scope > * > .details-legend-slot")) {
                        const room = said.getBoundingClientRect();
                        const word = said.nextElementSibling?.getBoundingClientRect();
                        const sign = said.firstElementChild?.getBoundingClientRect();
                        if (sign !== undefined) {
                            const calculateCentre = (box: DOMRect) => box.left + box.width / 2;
                            offsets.push(Math.abs(calculateCentre(sign) - calculateCentre(room)));
                        }
                        const mark = said.querySelector(":scope > .details-mark");
                        if (word !== undefined) gaps.push(word.left - room.right);
                        heights.push(room.height);
                        const foot = mark?.getBoundingClientRect().bottom;
                        if (foot !== undefined) strays.push(Math.abs(foot - room.bottom));
                    }
                }
                return { gaps, heights, strays, offsets, indents, wrapped };
            })
        );
        expect(measured.length, `${name}: the tab draws a key`).toBeGreaterThan(0);
        for (const key of measured) {
            expect(key.gaps.length, `${name}: the key keys something`).toBeGreaterThan(0);
            const spread = (figures: number[]) => Math.max(...figures) - Math.min(...figures);
            expect(spread(key.gaps), `${name}: every word as far from its sign`)
                .toBeLessThanOrEqual(0.5);
            expect(spread(key.heights), `${name}: every sign in a room of one height`)
                .toBeLessThanOrEqual(0.5);
            expect(Math.max(0, ...key.offsets), `${name}: every sign at its room's middle`)
                .toBeLessThanOrEqual(0.5);
            expect(Math.max(0, ...key.strays), `${name}: every mark on its room's foot`)
                .toBeLessThanOrEqual(0.5);
            expect(key.indents.map(Math.round), `${name}: every line of the key from its edge`)
                .toEqual(key.indents.map(() => 0));
            wrappedCount += key.wrapped;
        }
    }
    expect(wrappedCount, "a key ran onto a second line, so a wrapped run was measured")
        .toBeGreaterThan(0);
    await panel.expectHonest("the keys, level");
});

/**
 * ADR 0069: every lost turn's row says what it was lost to, or that nothing is known, and where one
 * key is the cause the inspector names the turn it came in, which a press pins.
 */
test("a lost turn says what it was lost to, and the inspector pins the turn the key came in", async ({ panel }) => {
    await openDetails(panel);
    await panel.at(`${WINDOW} [data-details-tab="turns"]`).click();
    const lost = panel.at(`${WINDOW} .details-log-row.details-log-lost`);
    const lostCount = await lost.count();
    expect(lostCount, "the fight lost turns").toBeGreaterThan(0);
    const said = await panel.at(`${WINDOW} .details-log-lost .details-log-what`).allTextContents();
    expect(said.filter((what) => !what.includes(" · ")), "each row says why after its kind")
        .toEqual([]);
    const keyed = panel.at(`${INSPECTOR} .details-facts [data-details-turn]`);
    let lostIndex = 0;
    for (; lostIndex < lostCount; lostIndex += 1) {
        await lost.nth(lostIndex).click();
        await expect(panel.at(`${WINDOW} .details-log-lost.details-chosen`), "pinned")
            .toHaveCount(1);
        if (await keyed.count() > 0) break;
    }
    expect(lostIndex, "a key standing named one of them").toBeLessThan(lostCount);
    const lostTurn = Number(await lost.nth(lostIndex).getAttribute("data-details-turn"));
    const givenTurn = Number(await keyed.first().getAttribute("data-details-turn"));
    expect(givenTurn, "the key came in a turn before").toBeLessThan(lostTurn);
    await keyed.first().click();
    await expect(
        panel.at(`${WINDOW} .details-log-row.details-chosen[data-details-turn="${givenTurn}"]`),
        "and a press pins that turn",
    ).toHaveCount(1);
    await panel.expectHonest("a lost turn, and the turn its key came in");
});

test("a turn's inspector states its blows, each with what it was made of under it", async ({ panel }) => {
    await openDetails(panel);
    await panel.at(`${WINDOW} [data-details-tab="turns"]`).click();
    const taken = panel.at(`${WINDOW} .details-log-row:not(.details-log-lost)`);
    await taken.nth(2).click();
    const notes = panel.at(`${INSPECTOR} .details-facts > .details-fact-note`);
    await expect(notes.first(), "a blow's note stands under its row").toBeVisible();
    const noteBox = await notes.first().boundingBox();
    const rowBox = await notes.first().locator("xpath=preceding-sibling::*[1]").boundingBox();
    expect(noteBox, "the note is drawn").not.toBeNull();
    expect(rowBox, "and so is its row").not.toBeNull();
    expect(noteBox?.y ?? 0, "under it, not beside it").toBeGreaterThanOrEqual(
        (rowBox?.y ?? 0) + (rowBox?.height ?? 0) - 1,
    );
    const parts = await panel.at(`${WINDOW} .details-log-parts`).allTextContents();
    expect(parts.some((said) => said.includes("★") || said.includes("⊘")), "a row counts marks")
        .toBe(true);
    await panel.expectHonest("a turn's whole card in the inspector");
});

test("the bonuses tab counts a row a kind, and a row lists its firings, each a turn", async ({ panel }) => {
    await openDetails(panel);
    await panel.at(`${WINDOW} [data-details-tab="bonuses"]`).click();
    const rows = panel.at(
        `${WINDOW} .details-table-compact .details-table-row[data-details-inspect]`,
    );
    await expect(rows.first(), "the fight fired something").toBeVisible();
    const name = await rows.first().locator(".details-table-name").first().evaluate((element) =>
        element.scrollWidth <= element.clientWidth
    );
    expect(name, "a kind's name stands whole").toBe(true);
    await expect(panel.at(`${WINDOW} .details-note`), "a bonus held all fight is named apart")
        .toContainText("Przeszywająca skuteczność");
    await rows.first().click();
    const listed = panel.at(`${INSPECTOR} .details-facts [data-details-turn]`);
    await expect(listed.first(), "the inspector lists the firings").toBeVisible();
    const turn = await listed.first().getAttribute("data-details-turn");
    await listed.first().click();
    await expect(panel.at(`${TURN_COLUMN}.details-chosen`), "and a firing pins its turn")
        .toHaveAttribute("data-details-turn", turn ?? "");
    await panel.at(`${WINDOW} [data-details-scope="giver:reader"]`).click();
    await expect(
        panel.at(`${WINDOW} .details-chosen[data-details-scope="giver:reader"]`),
        "a filter stands chosen",
    ).toHaveCount(1);
    await panel.expectHonest("the bonuses tab, a kind's firings, and a filter");
});

test("the window closes on its control, and not on the other button inside it", async ({ panel }) => {
    await openDetails(panel);
    await panel.at(TURN_COLUMN).nth(3).click({ force: true });
    await panel.at(`${WINDOW} .details-main`).click({ button: "right" });
    await expect(panel.at(WINDOW), "the other button inside it leaves it open").toBeVisible();
    await expect(panel.at(`${TURN_COLUMN}.details-chosen`), "on the turn pinned").toHaveCount(1);
    await expect(panel.at(".list .row[data-fight]"), "and the panel under it where it was")
        .not.toHaveCount(0);

    await panel.at("[data-details-close]").click();
    await expect(panel.at(WINDOW), "the control closes it").toBeHidden();
    await expect(panel.at(".list .row[data-fight]"), "and the shelf stays open").not.toHaveCount(0);
});

test.describe("the chart on the panel's bar", () => {
    /** Enough of the recording for the fight to be under way and nowhere near its end. */
    const FED_THROUGH = 5;
    const CHART = ".MargoMeter-titlebar .titlebar-button-details";
    const CARD_OPEN = ".MargoMeter-card:not(.card-hidden)";
    /** What the chart says on its card once it can open the fight drawn. */
    const OFFERED = "Szczegóły tej walki: tura po turze, umiejętności, efekty i odnowienia";
    test.use({ fedThrough: FED_THROUGH });

    test("opens the live fight's details, which follow the fight to its end", async ({ panel }) => {
        const chart = panel.at(CHART);
        await expect(chart, "the chart states the fight going on").toHaveAttribute("data-details");
        await chart.hover();
        await expect(panel.at(CARD_OPEN), "and says what it opens").toContainText(OFFERED);
        await chart.click();
        await expect(panel.at(WINDOW), "a press opens the details, no shelf needed").toBeVisible();
        await expect(panel.at(".list .row[data-fight]"), "and the shelf stays shut").toHaveCount(0);
        await panel.expectHonest("the live fight's details opened from the bar");
        const turnsOpened = await panel.at(TURN_COLUMN).count();

        await panel.feed(await panel.remaining());
        await expect(panel.at(WINDOW), "the window stands as the fight ends").toBeVisible();
        await expect
            .poll(() => panel.at(TURN_COLUMN).count(), { message: "drawing the turns that came" })
            .toBeGreaterThan(turnsOpened);
        await expect(panel.at(`${WINDOW} ${RANKING_ROW}`), "and the fight kept reads on in it")
            .not.toHaveCount(0);
        await expect(
            panel.at(`${WINDOW} .details-note`).filter({ hasText: "nie da się" }),
            "saying nowhere that it does not read",
        ).toHaveCount(0);
        await panel.expectHonest("the details followed from the bar to the fight's end");
    });
});

test("a ranking row pressed is entered as the panel's is, and the way back leaves it", async ({ panel }) => {
    await openDetails(panel);
    const heading = panel.at(`${WINDOW} .details-main .details-heading`).first();
    const ranking = await heading.textContent();
    await expect(panel.at(`${WINDOW} .details-table-heading`), "everyone stands on one list")
        .toHaveCount(0);
    await panel.at(`${WINDOW} [data-details-split]`).click();
    const sides = panel.at(`${WINDOW} .details-table-heading`).filter({ hasNotText: "Bez strony" });
    await expect(sides, "and split, a side at a time").toHaveCount(2);
    const row = panel.at(`${WINDOW} ${RANKING_ROW}[data-details-drill]`).first();
    const name = await row.locator(".details-table-name > span").first().textContent();
    await row.click();
    await expect(heading, "a row pressed is entered, the way down named").toContainText(name ?? "");
    await expect(panel.at(`${WINDOW} [data-details-back]`), "under the way back").toHaveCount(1);
    await expect(panel.at(`${WINDOW} .details-table-heading`), "headed a cut at a time")
        .not.toHaveCount(0);
    await panel.expectHonest("a ranking row entered");
    await panel.at(`${WINDOW} [data-details-back]`).click();
    await expect(heading, "and back is the ranking it was entered from").toHaveText(ranking ?? "");
    await expect(panel.at(`${WINDOW} [data-details-back]`), "with no way back left").toHaveCount(0);
});

test("the window's own size of type is chosen in its options, and comes back after a reload", async ({ panel }) => {
    await openDetails(panel);
    const window = panel.at(WINDOW);
    await expect(window, "the window opens large").toHaveCSS("font-size", "14px");
    await expect(panel.at(".meter"), "over a panel at its own step").toHaveCSS("font-size", "13px");
    await panel.at(`${WINDOW} [data-details-options]`).click();
    const steps = panel.at(`${WINDOW} [data-details-type-step]`);
    await expect(steps, "its options ask the size of its type").toHaveCount(3);
    await expect(panel.at(`${WINDOW} .details-options-view .details-note`), "and say nothing more")
        .toHaveCount(0);
    await panel.expectHonest("the details window's options");
    await panel.at(`${WINDOW} [data-details-type-step="small"]`).click();
    await expect(window, "the window takes the step chosen").toHaveCSS("font-size", "12px");
    await expect(panel.at(".meter"), "and the panel keeps its own").toHaveCSS("font-size", "13px");
    expect(await panel.stored("MargoMeter-details-type-step"), "which is kept").toBe("small");
    // The inset `PLACE` keeps the window from each edge of the browser, twice.
    const bound = await panel.page.evaluate(() => globalThis.innerWidth - 16);
    const box = await window.boundingBox();
    expect(box?.width, "as wide as its own step, or the browser").toBe(Math.min(1256, bound));
    await panel.at(`${WINDOW} [data-details-tab="turns"]`).click();
    await expect(panel.at(`${WINDOW} .details-options-view`), "a tab puts the options away")
        .toHaveCount(0);
    await panel.page.reload();
    await openDetails(panel);
    await expect(window, "a reader who comes back reads it at that step")
        .toHaveCSS("font-size", "12px");
});
