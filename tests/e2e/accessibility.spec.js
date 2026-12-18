// Accessibility checks, run in every browser project. axe-core finds only
// the WCAG rule violations it can detect in the DOM; screen reader output,
// wording and contrast on gradients still need manual checks.
import AxeBuilder from "@axe-core/playwright";
import { test, expect, PROJECTS, openProject, isMobileLayout } from "./fixtures.js";

/** Runs axe-core (WCAG 2.2 AA) and fails with a readable list of violations. */
async function expectNoViolations(page, include) {
    let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
    if (include) {
        builder = builder.include(include);
    }
    const { violations } = await builder.analyze();
    const summary = violations.map((v) => `${v.id} (${v.impact}): ${v.help} -> ${v.nodes.map((node) => node.target.join(" ")).join(", ")}`);
    expect(summary, "axe-core violations").toEqual([]);
}

/** WebKit, like Safari by default, moves focus to links only with Option+Tab. */
const tabKey = (browserName) => (browserName === "webkit" ? "Alt+Tab" : "Tab");

test.beforeEach(async ({ page }) => {
    await page.goto("/");
});

test.describe("axe-core", () => {
    // A full scan is the slowest step of the suite, especially in WebKit.
    test.slow();

    test("start page and open mobile navigation", async ({ page }) => {
        await expectNoViolations(page);
        if (isMobileLayout(page)) {
            await page.getByRole("button", { name: "Navigation öffnen" }).click();
            await expectNoViolations(page, ".site-header");
        }
    });

    for (const project of PROJECTS) {
        test(`${project.name} dialog, every tab`, async ({ page }) => {
            const dialog = await openProject(page, project.name);
            for (const name of project.tabs) {
                await dialog.getByRole("tab", { name, exact: true }).click();
                await expect(dialog.locator('[aria-busy="true"]')).toHaveCount(0);
                await expectNoViolations(page, `#${await dialog.getAttribute("id")}`);
            }
        });
    }

    test("Repository Insights error state with retry button", async ({ page, github }) => {
        github.use(() => ({ status: 500 }));
        const dialog = await openProject(page, "SafeSteps");
        await dialog.getByRole("tab", { name: "Technologien" }).click();
        await expect(dialog.getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
        await expectNoViolations(page, "#safesteps-dialog");
    });
});

test("Tab order follows the page and every focused control shows a visible focus ring", async ({ page, browserName }) => {
    const expected = isMobileLayout(page)
        ? ["Zum Hauptinhalt springen", "Loris Yaw", "Navigation öffnen", "Dunkelmodus aktivieren", "Kompetenzen ansehen"]
        : ["Zum Hauptinhalt springen", "Loris Yaw", "Über mich", "Kompetenzen", "Projekte", "Ziele", "Kontakt", "GitHub", "Dunkelmodus aktivieren", "Kompetenzen ansehen"];

    for (const label of expected) {
        await page.keyboard.press(tabKey(browserName));
        // Polled: the skip link slides in with a short transition.
        const focusState = () =>
            page.evaluate(() => {
                const element = document.activeElement;
                const style = getComputedStyle(element);
                const rect = element.getBoundingClientRect();
                const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
                return {
                    label: (element.getAttribute("aria-label") || element.textContent).trim().replace(/\s+/g, " "),
                    ring: (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none",
                    inView: rect.bottom > 0 && rect.top < innerHeight,
                    covered: !(element === hit || element.contains(hit)),
                };
            });
        await expect.poll(focusState, { message: `focus on "${label}"` }).toEqual({ label, ring: true, inView: true, covered: false });
    }
});

test("skip link becomes visible on focus and jumps to the main content", async ({ page, browserName }) => {
    await page.keyboard.press(tabKey(browserName));
    const skip = page.getByRole("link", { name: "Zum Hauptinhalt springen" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    await page.keyboard.press(tabKey(browserName));
    expect(await page.evaluate(() => !!document.activeElement.closest("main")), "next stop is in the main content").toBe(true);
});

test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("no animation runs and scrolling is instant", async ({ page }) => {
        // CSS animations are motion; short colour transitions stay allowed.
        const runningAnimations = () =>
            page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running").length);

        expect(await runningAnimations()).toBe(0);
        expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
        await openProject(page, "AareBuddies");
        expect(await runningAnimations()).toBe(0);
    });
});

test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("all sections and project information are readable", async ({ page }) => {
        for (const heading of ["Über mich", "Kompetenzen", "Projekte", "Ziele", "Kontakt"]) {
            await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
        }
        for (const { name } of PROJECTS) {
            await expect(page.getByRole("heading", { name, level: 3 })).toBeVisible();
        }
        await expect(page.locator("[data-dialog-open]:visible")).toHaveCount(0);
    });

    test("Regression: navigation links are visible on a phone, the useless toggle is hidden", async ({ page }) => {
        // Fixed bug: below 768px the links were hidden behind a toggle that needs JavaScript.
        if (!isMobileLayout(page)) {
            await page.setViewportSize({ width: 375, height: 800 });
        }
        const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
        await expect(nav.locator("button:visible")).toHaveCount(0);
        // toBeVisible, not toBeInViewport: the latter needs JavaScript in WebKit.
        for (const link of await nav.getByRole("link").all()) {
            await expect(link).toBeVisible();
        }
    });
});

test.describe("theme preference", () => {
    test.use({ colorScheme: "dark" });

    test("adopts the OS preference and remembers an explicit choice", async ({ page }) => {
        const root = page.locator("html");
        await expect(root).toHaveAttribute("data-theme", "dark");
        await page.emulateMedia({ colorScheme: "light" });
        await expect(root).toHaveAttribute("data-theme", "light");
        await page.getByRole("button", { name: "Dunkelmodus aktivieren" }).click();
        await page.reload();
        await expect(root).toHaveAttribute("data-theme", "dark");
        await page.getByRole("button", { name: "Hellmodus aktivieren" }).click();
        await page.emulateMedia({ colorScheme: "dark" });
        await expect(root).toHaveAttribute("data-theme", "light");
    });

    test("still toggles when storage is blocked", async ({ page }) => {
        await page.addInitScript(() => {
            Object.defineProperty(window, "localStorage", {
                get() { throw new DOMException("Storage unavailable", "SecurityError"); },
            });
        });
        await page.reload();
        await page.getByRole("button", { name: "Hellmodus aktivieren" }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    });

    test("dark page, expanded skills, map and project dialog pass axe-core", async ({ page }) => {
        test.slow();
        await page.locator(".show-all").click();
        await expectNoViolations(page);
        await page.locator("#expand").click();
        await expectNoViolations(page, "#bigmap");
        await page.keyboard.press("Escape");
        await openProject(page, "AareBuddies");
        await expectNoViolations(page, "#aarebuddies-dialog");
    });
});

test("axe-core checks the language comparison in both themes", async ({ page }) => {
    await page.locator("#languages").scrollIntoViewIfNeeded();
    await expect(page.locator("#languages .language-rows")).toHaveCount(2);
    await expectNoViolations(page, "#languages");
    await page.locator("#theme-toggle").click();
    await page.locator("#languages [data-unit=bytes]").click();
    await expectNoViolations(page, "#languages");
});
