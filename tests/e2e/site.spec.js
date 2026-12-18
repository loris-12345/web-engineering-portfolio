// Page structure, navigation (desktop and mobile), links, skills and
// the project dialogs. Runs in every browser project. "Regression" marks
// tests for fixed bugs.
import { test, expect, PROJECTS, REPOSITORIES, projectButton, projectDialog, openProject, isMobileLayout, box, insideViewport, dialogLayout } from "./fixtures.js";

const SECTIONS = [
    { id: "about", link: "Über mich", heading: "Über mich" },
    { id: "skills", link: "Kompetenzen", heading: "Kompetenzen" },
    { id: "projects", link: "Projekte", heading: "Projekte" },
    { id: "goals", link: "Ziele", heading: "Ziele" },
    { id: "contact", link: "Kontakt", heading: "Kontakt" },
];

const nav = (page) => page.getByRole("navigation", { name: "Hauptnavigation" });
const navLink = (page, name) => nav(page).getByRole("link", { name, exact: true });
const toggle = (page) => page.getByRole("button", { name: /Navigation (öffnen|schliessen)/ });
const closeButton = (dialog) => dialog.getByRole("button", { name: "Projektfenster schliessen" });
const pageOverflow = (page) => page.evaluate(() => getComputedStyle(document.documentElement).overflow);

/** True if the element's centre is not covered by another element. */
const isOnTop = (locator) =>
    locator.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return element === hit || element.contains(hit);
    });

test.beforeEach(async ({ page }) => {
    await page.goto("/");
});

/* --- Page and navigation ---------------------------------------------------- */

test("start page loads with all sections", async ({ page }) => {
    await expect(page).toHaveTitle("Loris Yaw | Portfolio");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Business. Technology.");
    for (const { id, heading } of SECTIONS) {
        await expect(page.locator(`#${id}`).getByRole("heading", { level: 2 })).toHaveText(heading);
    }
    await expect(page.getByRole("contentinfo")).toContainText("Loris Yaw");
});

test.describe("with instant scrolling", () => {
    // Reduced motion makes the end position measurable without waiting for smooth scrolling.
    test.use({ reducedMotion: "reduce" });

    test("navigation links show their section below the sticky header and mark the link", async ({ page }) => {
        for (const { id, link, heading } of SECTIONS) {
            if (isMobileLayout(page)) {
                await toggle(page).click();
            }
            await navLink(page, link).click();

            await expect(page).toHaveURL(new RegExp(`#${id}$`));
            const title = page.locator(`#${id}`).getByRole("heading", { name: heading, exact: true });
            await expect(title).toBeInViewport();
            expect((await box(title)).top, `${heading} not hidden behind the header`).toBeGreaterThanOrEqual((await box(page.locator(".site-header"))).bottom);

            // By href: on phones the link is hidden again once the menu closes.
            await expect(page.locator(`.navbar__link[href="#${id}"]`)).toHaveAttribute("aria-current", "true");
            await expect(page.locator(".navbar__link[aria-current]")).toHaveCount(1);
            if (isMobileLayout(page)) {
                await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
            }
        }
    });

    test("hero link leads to the skills section", async ({ page }) => {
        await page.locator("#home").getByRole("link", { name: "Kompetenzen ansehen" }).click();
        await expect(page).toHaveURL(/#skills$/);
        await expect(page.locator("#skills-title")).toBeInViewport();
    });
});

test("mobile menu: toggle and Escape close it, collapsed links are not focusable", async ({ page }) => {
    test.skip(!isMobileLayout(page), "the menu collapses only below 768px");
    const about = navLink(page, "Über mich");
    await expect(about).toBeHidden();

    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(toggle(page)).toHaveAccessibleName("Navigation schliessen");
    await expect(about).toBeVisible();
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(about).toBeHidden();

    // Collapsed: Tab skips the menu links.
    await toggle(page).focus();
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("#navMenu"))).toBe(false);

    // Escape closes the menu and returns focus to the toggle.
    await toggle(page).click();
    await navLink(page, "Kompetenzen").focus();
    await page.keyboard.press("Escape");
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(toggle(page)).toBeFocused();
});

test("Regression: switching between mobile and desktop layout keeps the navigation usable", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "phones do not change between both layouts");
    const about = navLink(page, "Über mich");

    await page.setViewportSize({ width: 375, height: 800 });
    await toggle(page).click();
    await expect(about).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(toggle(page)).toBeHidden();
    for (const { link } of SECTIONS) {
        await expect(navLink(page, link)).toBeInViewport({ ratio: 1 });
    }

    // Back on a narrow screen, the menu state matches the toggle state.
    await page.setViewportSize({ width: 375, height: 800 });
    const expanded = (await toggle(page).getAttribute("aria-expanded")) === "true";
    await (expanded ? expect(about).toBeVisible() : expect(about).toBeHidden());
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute("aria-expanded", String(!expanded));
});

test("links: in-page targets exist, external links are HTTPS and safe, key targets are correct", async ({ page }) => {
    const links = await page.evaluate(() =>
        [...document.querySelectorAll("a[href]")].map((link) => ({
            href: link.getAttribute("href"),
            target: link.target,
            rel: link.rel.split(/\s+/),
            exists: !link.getAttribute("href").startsWith("#") || !!document.getElementById(link.getAttribute("href").slice(1)),
        })),
    );
    expect(links.filter((link) => !link.exists).map((link) => link.href), "in-page links without target").toEqual([]);
    for (const link of links.filter(({ href }) => /^https?:/.test(href))) {
        expect(link.href).toMatch(/^https:\/\//);
        if (link.target === "_blank") {
            expect(link.rel, link.href).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
        }
    }

    await expect(page.locator("#safesteps-panel-overview a")).toHaveAttribute("href", "https://github.com/loris-12345/safe-steps");
    await expect(page.locator("#portfolio-panel-overview a")).toHaveAttribute("href", "https://github.com/loris-12345/web-engineering-portfolio");
    await expect(page.locator("#contact a[href^='mailto:']")).toHaveAttribute("href", /^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/);
    await expect(page.locator("#contact").getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", "https://github.com/loris-12345");
});

test("skill groups open individually or together and links restore focus", async ({ page }) => {
    const skills = page.locator("#skills");
    const open = skills.locator("details[open]");
    await skills.locator("summary").first().click();
    await expect(open).toHaveCount(1);
    await skills.getByRole("button", { name: "Alle öffnen" }).click();
    await expect(open).toHaveCount(12);
    const example = skills.getByRole("button", { name: /Mein Beitrag zu SafeSteps/ });
    await example.click();
    await expect(projectDialog(page, "SafeSteps")).toBeVisible();
    await expect(page.locator("#safesteps-panel-role")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(example).toBeFocused();
    await skills.getByRole("button", { name: "Alle schliessen" }).click();
    await expect(open).toHaveCount(0);
});

/* --- Project dialogs ---------------------------------------------------------- */

for (const project of PROJECTS) {
    test(`Regression: ${project.name} dialog: modal, every tab fits and scrolls on its own, close returns focus`, async ({ page }) => {
        const dialog = await openProject(page, project.name);
        expect(await dialog.evaluate((element) => element.matches(":modal"))).toBe(true);
        expect(await dialog.evaluate((element) => element.contains(document.activeElement)), "focus moves into the dialog").toBe(true);
        await expect(dialog.getByRole("tab")).toHaveText(project.tabs);
        const scrollBefore = await page.evaluate(() => scrollY);
        const heights = [];

        for (const name of project.tabs) {
            const tab = dialog.getByRole("tab", { name, exact: true });
            await tab.click();
            await expect(tab).toHaveAttribute("aria-selected", "true");
            const panel = dialog.getByRole("tabpanel");
            await expect(panel).toHaveCount(1);
            await expect(panel).toHaveAccessibleName(name);
            await expect(panel.locator('[aria-busy="true"]')).toHaveCount(0); // insights loaded

            expect(await insideViewport(dialog), `dialog inside the viewport (${name})`).toBe(true);
            await expect(dialog.getByRole("tablist")).toBeInViewport({ ratio: 1 });
            expect(await isOnTop(closeButton(dialog)), `close button not covered (${name})`).toBe(true);
            const layout = await dialogLayout(dialog);
            expect(layout.clippedTabs, `tabs cut off (${name})`).toBe(0);
            expect(layout.outerScroll, `only the panel of "${name}" scrolls`).toBe(false);
            expect(layout.lastVisible, `end of "${name}" reachable`).toBe(true);
            expect(layout.emptyBelow, `no empty scroll area in "${name}"`).toBeLessThanOrEqual(40);
            heights.push(Math.round((await box(dialog)).height));
        }

        // Switching tabs must not resize the dialog; the page behind stays locked.
        expect(Math.max(...heights) - Math.min(...heights), `dialog heights per tab: ${heights}`).toBeLessThanOrEqual(1);
        expect(await pageOverflow(page)).toBe("hidden");
        expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);

        await closeButton(dialog).click();
        await expect(dialog).toBeHidden();
        await expect(projectButton(page, project.name)).toBeFocused();
    });
}

test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });

    test("Regression: tapping the tabs of every project shows each panel fully, repeatedly, at phone widths", async ({ page, browserName }) => {
        test.skip(browserName === "firefox", "Firefox has no mobile touch emulation");
        test.slow(); // 4 widths x 4 projects x 5 taps
        for (const width of [320, 375, 390, 430]) {
            await page.setViewportSize({ width, height: 740 });
            for (const project of PROJECTS) {
                const dialog = await openProject(page, project.name);
                // Every tab twice, in a changing order, as a visitor would switch.
                for (const name of [...project.tabs.slice(1), project.tabs[0], ...project.tabs.slice().reverse()]) {
                    const label = `${width}px ${project.name} "${name}"`;
                    const tab = dialog.getByRole("tab", { name, exact: true });
                    await tab.tap();
                    await expect(tab, label).toHaveAttribute("aria-selected", "true");
                    const panel = dialog.getByRole("tabpanel", { name, exact: true });
                    await expect(panel, label).toBeVisible();
                    await expect(dialog.getByRole("tabpanel"), label).toHaveCount(1);

                    // The content is really on screen: its first element right after
                    // the tap, its last one after scrolling to the end. What lies at
                    // both points belongs to this panel and not to another one.
                    const shown = await panel.evaluate((element) => {
                        const scroller = getComputedStyle(element).overflowY === "visible" ? element.parentElement : element;
                        const onScreen = (child) => {
                            const box = child.getBoundingClientRect();
                            const area = scroller.getBoundingClientRect();
                            const sheet = element.closest("dialog").getBoundingClientRect();
                            const bottom = Math.min(area.bottom, sheet.bottom, innerHeight);
                            const y = Math.min(box.top + 8, box.bottom - 1);
                            const hit = document.elementFromPoint(box.left + 4, y);
                            return box.height > 0 && box.top >= area.top - 1 && box.bottom <= bottom + 1 && element.contains(hit);
                        };
                        scroller.scrollTop = 0;
                        const first = onScreen(element.firstElementChild);
                        scroller.scrollTop = scroller.scrollHeight;
                        return { first, last: onScreen(element.lastElementChild) };
                    });
                    expect(shown, label).toEqual({ first: true, last: true });

                    // On phones only the selected panel is part of the layout.
                    const hidden = await dialog.locator(".project-dialog__panel[hidden]").evaluateAll((panels) =>
                        panels.map((element) => getComputedStyle(element).display));
                    expect(hidden, label).toEqual(["none", "none"]);
                }
                await closeButton(dialog).tap();
                await expect(dialog).toBeHidden();
            }
        }
    });
});

// All dialogs share the same code, so the shared behaviour is tested on SafeSteps.

test("Regression: dialog keyboard use: Enter opens, arrow keys switch tabs, Enter/Space keep it open, Escape closes", async ({ page }) => {
    await projectButton(page, "SafeSteps").focus();
    await page.keyboard.press("Enter");
    const dialog = projectDialog(page, "SafeSteps");
    await expect(dialog).toBeVisible();
    const tabs = dialog.getByRole("tab");

    await tabs.first().focus();
    await page.keyboard.press("ArrowLeft"); // wraps around to the end
    await expect(tabs.last()).toBeFocused();
    await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight"); // and back to the start
    await expect(tabs.first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Home");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await expect(dialog.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);

    // Fixed bug: Enter or Space on a tab closed the dialog.
    await tabs.nth(1).focus();
    await page.keyboard.press("Enter");
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await tabs.first().focus();
    await page.keyboard.press("Space");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(projectButton(page, "SafeSteps")).toBeFocused();
});

test("dialog closes on a backdrop click, not on clicks inside; the wheel does not scroll the page", async ({ page }, testInfo) => {
    const dialog = await openProject(page, "SafeSteps");
    await dialog.getByRole("heading", { name: "SafeSteps" }).click();
    await expect(dialog).toBeVisible();

    if (!testInfo.project.use.hasTouch) {
        const scrollBefore = await page.evaluate(() => scrollY);
        await page.mouse.move(4, 4);
        await page.mouse.wheel(0, 800);
        expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
    }

    // The top left corner is backdrop in every layout (centred dialog or bottom sheet).
    await page.mouse.click(4, 4);
    await expect(dialog).toBeHidden();
});

test("dialogs can be opened repeatedly and one after another", async ({ page }) => {
    for (let round = 0; round < 2; round++) {
        for (const { name } of PROJECTS) {
            const dialog = await openProject(page, name);
            await expect(page.getByRole("dialog")).toHaveCount(1);
            await page.keyboard.press("Escape");
            await expect(dialog).toBeHidden();
        }
    }
    expect(await pageOverflow(page)).not.toBe("hidden");
});

test("an open dialog adapts when the window size changes", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "phones do not resize freely");
    const dialog = await openProject(page, "SafeSteps");

    for (const size of [{ width: 375, height: 667 }, { width: 812, height: 375 }, { width: 1024, height: 600 }, { width: 1440, height: 900 }]) {
        await page.setViewportSize(size);
        const label = `${size.width}x${size.height}`;
        // The switch to the bottom sheet layout is animated; wait for its end.
        await expect.poll(() => insideViewport(dialog), { message: `dialog inside the viewport at ${label}` }).toBe(true);
        await expect(dialog.getByRole("tablist")).toBeInViewport({ ratio: 1 });
        expect(await isOnTop(closeButton(dialog)), `close button not covered at ${label}`).toBe(true);
    }
});

test("Repository Insights render the repository's languages", async ({ page }) => {
    // The API scenarios run in Chromium (github-api.spec.js); this checks the rendering in every engine.
    const dialog = await openProject(page, "SafeSteps");
    await dialog.getByRole("tab", { name: "Technologien" }).click();
    const insights = dialog.getByRole("region", { name: "Repository Insights" });
    const names = Object.keys(REPOSITORIES["Gideon-py/safe-steps"].languages);
    await expect(insights.locator(".repo-insights__name")).toHaveText(names);
    await expect(insights.locator(".repo-insights__share").first()).toHaveText(/^67[.,]1\s?%$/);
    await expect(insights.locator(".repo-insights__segment")).toHaveCount(names.length);
});

test("education, Medtronic responsibilities and study skills lead to the language comparison", async ({ page }) => {
    const education = page.getByRole("list", { name: "Ausbildung" });
    await expect(education).toContainText("Digital Business & AI");
    await expect(education).toContainText("Kaufmännische Grundausbildung EFZ");
    await page.locator(".work-details summary").click();
    await expect(page.locator(".work-list h4")).toHaveCount(5);
    await expect(page.locator(".work-list")).toBeVisible();
    await page.locator(".work-details summary").click();
    const skills = page.locator("#skills");
    await skills.getByRole("button", { name: "Alle öffnen" }).click();
    await expect(skills.getByText("VSCodium", { exact: true })).toBeVisible();
    await expect(skills.getByText("KI-gestützte Projektarbeit", { exact: true })).toBeVisible();
    await skills.getByRole("link", { name: "Sprachanteile vergleichen" }).click();
    await expect(page).toHaveURL(/#languages$/);
    const stats = page.locator("#languages");
    await expect(stats.locator(".language-rows")).toHaveCount(2);
    await stats.getByRole("button", { name: "Bytes" }).click();
    await expect(stats.locator(".share-bytes").first()).toBeVisible();
    await stats.getByRole("button", { name: "Prozent" }).click();
    await expect(stats.locator(".share-percent").first()).toBeVisible();
});
