import { test, expect, openProject } from "./fixtures.js";

test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
    await page.goto("/#projects");
});

test("SafeSteps compares routes and supports playback, seeking and reset", async ({ page }) => {
    await expect(page.locator('[data-choice="0"]')).toHaveAttribute("aria-pressed", "true");
    await page.locator('[data-choice="1"]').click();
    await expect(page.locator("#status")).toContainText("13 Minuten, 850 Meter");
    await expect(page.locator(".map-svg .active")).toHaveAttribute("data-path", "1");
    await page.locator("#play").click();
    await expect(page.locator("#play")).toContainText("Pause");
    await expect(page.locator("#scrub")).not.toHaveValue("0");
    await page.locator("#play").click();
    await page.locator("#scrub").press("End");
    await expect(page.locator("#elapsed")).toHaveText("13:00");
    await expect(page.locator("#play")).toContainText("Nochmal");
    await page.locator('[data-choice="0"]').click();
    await expect(page.locator("#scrub")).toBeHidden();
    await expect(page.locator(".traveller")).toBeHidden();
    await expect(page.locator("#status")).toContainText("17 Minuten, 1170 Meter");
});

test("SafeSteps points, zoom and enlarged map work with the keyboard", async ({ page }) => {
    const viewport = page.locator(".viewport");
    await viewport.press("=");
    await expect(page.locator("#minus")).toBeEnabled();
    await viewport.press("Home");
    await expect(page.locator("#minus")).toBeDisabled();
    await page.getByRole("button", { name: "Kramgasse – Details" }).click();
    await expect(page.locator(".map-info")).toContainText("Querung");
    await page.locator(".next").click();
    await expect(page.locator(".map-info strong")).toHaveText("Gerechtigkeitsgasse");
    await page.keyboard.press("Escape");
    await expect(page.locator(".map-info")).toBeHidden();
    await page.locator("#expand").click();
    const large = page.locator("#bigmap");
    await expect(large).toBeVisible();
    await large.locator('[data-choice="1"]').click();
    await large.getByRole("button", { name: "Fricktreppe", exact: true }).click();
    await expect(large.locator(".map-info strong")).toHaveText("Fricktreppe");
    await page.keyboard.press("Escape");
    await expect(large).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(large).toBeHidden();
    await expect(page.locator("#expand")).toBeFocused();
    await expect(page.locator('#projects [data-choice="1"]')).toHaveAttribute("aria-pressed", "true");
});

test("AareBuddies filters fictional meetups by activity", async ({ page }) => {
    const dialog = await openProject(page, "AareBuddies");
    for (const [activity, place] of [
        ["Spazieren", "Marzili"],
        ["Picknicken", "Altenberg"],
        ["Grillieren", "Eichholz"],
    ]) {
        const button = dialog.getByRole("button", { name: activity });
        await button.click();
        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(dialog.locator(".aare-result p:visible")).toHaveCount(1);
        await expect(dialog.locator(".aare-result p:visible")).toContainText(place);
    }
});
