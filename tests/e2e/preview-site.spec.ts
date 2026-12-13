/**
 * The page GitHub Pages publishes, as `deno task preview:build-site` writes it, opened in Chrome:
 * the column of the game's tooltips stands beside the live fight on the two screens a reader most
 * often has, and a phone gets the picture instead. Only this page runs the script that places the
 * column, so a column it cannot find ships hidden with every other test green (ADR 0080).
 */

import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { getRepositoryRoot, readBuiltVersion } from "./build-once.ts";
import { HOST_SELECTOR } from "./margonem-page.ts";

/** `tools/preview-page.ts` owns both ids, and `tests/tools/preview-page.test.ts` holds them level. */
const TIPS_ID = "preview-tips";
const TIPS_LIST_ID = "preview-tips-list";
const PICTURE_SELECTOR = ".preview-picture img";
const SITE_PAGE = ["dist", "preview", "index.html"];
/** The screens `docs/releasing.md` names, and a phone, which the page answers with a picture. */
const WIDE_SCREENS = [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }];
const PHONE_SCREEN = { width: 390, height: 844 };

for (const screen of WIDE_SCREENS) {
    test(`at ${screen.width} wide the tooltips stand beside the live fight`, async ({ page }) => {
        const said = await openSitePage(page, screen);
        const tips = page.locator(`#${TIPS_ID}`);
        await expect(tips, "the script found its column and stood it up").toBeVisible();
        await expect(page.locator(`#${TIPS_LIST_ID} > *`), "and fighters fill it").not.toHaveCount(
            0,
        );
        const column = await tips.boundingBox();
        const panel = await page.locator(HOST_SELECTOR).boundingBox();
        expect(column, "the column has a place on the screen").not.toBeNull();
        expect(panel, "and so does the panel").not.toBeNull();
        const columnBox = column ?? { x: 0, y: 0, width: 0, height: 0 };
        const panelBox = panel ?? { x: 0, y: 0, width: 0, height: 0 };
        expect(columnBox.x + columnBox.width, "inside the screen").toBeLessThanOrEqual(
            screen.width,
        );
        expect(columnBox.y + columnBox.height).toBeLessThanOrEqual(screen.height);
        const isBeside = columnBox.x >= panelBox.x + panelBox.width;
        const isUnder = columnBox.y >= panelBox.y + panelBox.height;
        expect(isBeside || isUnder, "beside the panel or under it, never over it").toBe(true);
        await expect(page.locator("body"), "the band names the build it offers")
            .toContainText(readBuiltVersion(getRepositoryRoot(test.info().config)));
        expect(said, "and the page said nothing to its console").toEqual([]);
    });
}

test("on a phone the picture stands where the live fight would", async ({ page }) => {
    const said = await openSitePage(page, PHONE_SCREEN);
    await expect(page.locator(PICTURE_SELECTOR), "the picture of the panel is shown").toBeVisible();
    await expect(page.locator(HOST_SELECTOR), "and the live panel is not").toBeHidden();
    await expect(page.locator(`#${TIPS_ID}`), "nor its column").toBeHidden();
    expect(said, "and the page said nothing to its console").toEqual([]);
});

/** The published page at a screen's size, and every warning, error and throw it says on the way. */
async function openSitePage(
    page: Page,
    screen: { width: number; height: number },
): Promise<string[]> {
    const said: string[] = [];
    page.on("console", (message) => {
        if (message.type() === "warning") said.push(message.text());
        if (message.type() === "error") said.push(message.text());
    });
    page.on("pageerror", (failure) => said.push(failure.message));
    await page.setViewportSize(screen);
    const root = getRepositoryRoot(test.info().config);
    await page.goto(pathToFileURL(join(root, ...SITE_PAGE)).href);
    return said;
}
