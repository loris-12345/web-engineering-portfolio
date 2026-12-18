// Functional checks across screen sizes (Chromium only). No pixel
// comparisons: nothing may overflow, controls must be visible, large enough
// and not covered, and every dialog's content must be reachable.
import { test, expect, PROJECTS, openProject, isMobileLayout, insideViewport, dialogLayout } from "./fixtures.js";

const VIEWPORTS = [
    { width: 320, height: 640 },
    { width: 360, height: 740 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1920, height: 1080 },
    // phone landscape and a low laptop screen
    { width: 667, height: 375 },
    { width: 844, height: 390 },
    { width: 1280, height: 600 },
];

// Controls that are not inline text links (WCAG 2.5.8 exempts those).
const CONTROLS = "button, .navbar__link, .navbar__brand, summary, .mail, .source, .skill-jump, .work-jump";

const horizontalOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const viewport of VIEWPORTS) {
    test.describe(`${viewport.width}x${viewport.height}`, () => {
        test.use({ viewport });

        test.beforeEach(async ({ page }) => {
            await page.goto("/");
        });

        test("page: no horizontal overflow, navigation usable, controls large enough and not covered", async ({ page }) => {
            expect(await horizontalOverflow(page), "horizontal overflow in px").toBeLessThanOrEqual(0);

            const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
            if (isMobileLayout(page)) {
                await nav.getByRole("button", { name: "Navigation öffnen" }).click();
            }
            for (const link of await nav.getByRole("link").all()) {
                await expect(link).toBeInViewport({ ratio: 1 });
            }
            if (isMobileLayout(page)) {
                await nav.getByRole("button", { name: "Navigation schliessen" }).click();
            }

            const problems = await page.evaluate((selector) => {
                const found = [];
                for (const element of document.querySelectorAll(selector)) {
                    if (!element.checkVisibility() || element.closest("dialog, .navbar__menu:not(.is-open)")) {
                        continue;
                    }
                    element.scrollIntoView({ block: "center", behavior: "instant" });
                    const rect = element.getBoundingClientRect();
                    const name = `${element.tagName.toLowerCase()} "${element.textContent.trim().replace(/\s+/g, " ").slice(0, 40)}"`;
                    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
                    if (rect.width < 24 || rect.height < 24) found.push(`${name} is ${Math.round(rect.width)}x${Math.round(rect.height)} px`);
                    if (!(element === hit || element.contains(hit))) found.push(`${name} is covered by ${hit?.className || hit?.tagName}`);
                    if (rect.left < 0 || rect.right > innerWidth + 0.5) found.push(`${name} sticks out horizontally`);
                }
                return found;
            }, CONTROLS);
            expect(problems).toEqual([]);
        });

        test("Regression: dialogs fit the viewport, tab bar and close button visible, all content reachable", async ({ page }) => {
            for (const project of PROJECTS) {
                const dialog = await openProject(page, project.name);
                const close = dialog.getByRole("button", { name: "Projektfenster schliessen" });
                await expect.poll(() => insideViewport(dialog), { message: `${project.name} inside the viewport` }).toBe(true);
                await expect(close).toBeInViewport({ ratio: 1 });

                // Check before clicking. Playwright can scroll an off-screen tab into view.
                const tablist = dialog.getByRole("tablist");
                await expect(tablist.getByRole("tab")).toHaveCount(3);
                const fits = await tablist.evaluate((list) => {
                    const bounds = list.getBoundingClientRect();
                    return list.scrollWidth === list.clientWidth && [...list.children].every((tab) => {
                        const rect = tab.getBoundingClientRect();
                        return rect.left >= bounds.left && rect.right <= bounds.right && tab.scrollWidth <= tab.clientWidth;
                    });
                });
                expect(fits, `${project.name}: all three tabs fit without horizontal scrolling`).toBe(true);

                for (const name of project.tabs) {
                    await dialog.getByRole("tab", { name, exact: true }).click();
                    await expect(dialog.getByRole("tablist")).toBeInViewport({ ratio: 1 });
                    await expect(dialog.getByRole("tabpanel").locator('[aria-busy="true"]')).toHaveCount(0);

                    const label = `${project.name} / ${name}`;
                    const layout = await dialogLayout(dialog);
                    expect(layout.clippedTabs, `${label}: tabs cut off`).toBe(0);
                    expect(layout.outerScroll, `${label}: only the panel scrolls`).toBe(false);
                    expect(layout.visiblePanelHeight, `${label}: visible content height`).toBeGreaterThanOrEqual(100);
                    expect(layout.lastVisible, `${label}: end of the panel reachable`).toBe(true);
                    expect(layout.tooWide, `${label}: elements wider than the panel`).toBe(0);
                }

                const insights = dialog.getByRole("region", { name: "Repository Insights" });
                if (await insights.count()) {
                    await expect(insights.getByRole("listitem").first()).toBeVisible();
                    // Fixed bug: the insights were a card nested in the dialog card.
                    const style = await insights.evaluate((element) => {
                        const css = getComputedStyle(element);
                        return [css.backgroundColor, css.boxShadow, css.borderTopLeftRadius];
                    });
                    expect(style).toEqual(["rgba(0, 0, 0, 0)", "none", "0px"]);
                }

                await close.click();
                await expect(dialog).toBeHidden();
            }
        });
    });
}

test("every CSS breakpoint: no overflow, navigation matches the layout, dialog tab bar visible", async ({ page }) => {
    // Just below and at each breakpoint (see css/base.css), plus the dialog's max-height 560.
    const sizes = [599, 600, 699, 700, 767, 768, 899, 900, 1023, 1024].map((width) => ({ width, height: 800 }));
    sizes.push({ width: 1280, height: 560 }, { width: 1280, height: 561 });
    await page.goto("/");

    for (const size of sizes) {
        const label = `${size.width}x${size.height}`;
        await page.setViewportSize(size);
        expect(await horizontalOverflow(page), label).toBeLessThanOrEqual(0);
        await expect(page.getByRole("button", { name: "Navigation öffnen" }), label).toBeVisible({ visible: size.width < 768 });

        const dialog = await openProject(page, "SafeSteps");
        await expect(dialog.getByRole("tablist"), label).toBeInViewport({ ratio: 1 });
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
    }
});

test("responsive profile and SafeSteps keep links, columns and route labels clear", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const sizes = [...VIEWPORTS, { width: 541, height: 960 }, { width: 741, height: 890 }, { width: 910, height: 725 }];
    for (const size of sizes) {
        await page.setViewportSize(size);
        const issues = await page.evaluate(async () => {
            // Let ResizeObserver reposition the markers after the viewport changes.
            await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
            const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
            const errors = [];
            if (Math.abs(rect(".skill-jump").top - rect(".work-jump").top) > 1) errors.push("hero links wrap");
            const [first, second] = [...document.querySelectorAll(".skill-list")].map((el) => el.getBoundingClientRect());
            if (second.left > first.right && Math.abs(first.top - second.top) > 1) errors.push("skill columns misaligned");

            for (const choice of document.querySelectorAll(".option[data-choice]")) {
                choice.click();
                const controls = [...document.querySelectorAll(".point, .pin span, .labels span, .tool, .player, .credits")]
                    .filter((el) => el.checkVisibility())
                    .map((el) => el.getBoundingClientRect());
                for (const [i, a] of controls.entries()) {
                    const covered = controls.slice(i + 1).some((b) =>
                        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
                        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
                    );
                    if (covered) errors.push("map overlap on route " + choice.dataset.choice);
                }
            }
            document.querySelector(".point").click();
            if (rect(".map-info").top < rect("#karte").bottom) errors.push("details cover the map");
            document.querySelector(".map-info .dismiss").click();
            return errors;
        });
        expect(issues, `${size.width}x${size.height}`).toEqual([]);
    }
});
