/**
 * Shared test setup. Import { test, expect } from this file instead of
 * @playwright/test:
 *
 * - `github`: every test talks to a mocked GitHub API (no network, no rate
 *   limit). By default it answers with REPOSITORIES below; tests can
 *   replace single answers.
 * - `page`: fails the test on JavaScript errors, console errors, failed or
 *   4xx/5xx requests for the site's own files and on requests to any other
 *   external host.
 */
import { test as base, expect } from "@playwright/test";

const API = "https://api.github.com";

/* --- Test data -------------------------------------------------------------- */

/** Snapshot of the real repositories (December 2026), reduced to the fields the site reads. */
export const REPOSITORIES = {
    "Gideon-py/safe-steps": {
        repository: { full_name: "Gideon-py/safe-steps", html_url: "https://github.com/Gideon-py/safe-steps", pushed_at: "2026-05-29T17:39:39Z" },
        languages: { JavaScript: 150784, Python: 65706, CSS: 6627, Dockerfile: 790, HTML: 749 },
    },
    "loris-12345/web-engineering-portfolio": {
        repository: { full_name: "loris-12345/web-engineering-portfolio", html_url: "https://github.com/loris-12345/web-engineering-portfolio", pushed_at: "2026-12-12T01:23:00Z" },
        languages: { HTML: 61948, CSS: 35965, JavaScript: 8187 },
    },
};

/** The four project dialogs with their tabs, as visitors see them. */
export const PROJECTS = [
    { name: "SafeSteps", tabs: ["Übersicht", "Mein Beitrag", "Technologien"] },
    { name: "AareBuddies", tabs: ["Übersicht", "Mein Beitrag", "Schwerpunkte"] },
    { name: "Social Cooking App", tabs: ["Übersicht", "Mein Beitrag", "Design & Prototyping"] },
    { name: "Portfolio Website", tabs: ["Übersicht", "Umsetzung", "Technologien"] },
];

/** localStorage key the site uses for a repository (lower case). */
export const cacheKey = (fullName) => `github-insights:v1:${fullName.toLowerCase()}`;

/* --- GitHub API mock -------------------------------------------------------- */

// GitHub exposes these headers to cross-origin JavaScript; the mock does the same.
const API_HEADERS = {
    "access-control-allow-origin": "*",
    "access-control-expose-headers": "Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset",
    "content-type": "application/json; charset=utf-8",
};

function defaultResponse(path) {
    const match = path.match(/^\/repos\/([^/]+\/[^/]+)(\/languages)?$/);
    const repository = match && REPOSITORIES[match[1]];
    if (!repository) {
        return { status: 404, json: { message: "Not Found" } };
    }
    return { json: match[2] ? repository.languages : repository.repository };
}

class GitHubMock {
    /** Every request the page sent to the API: { path, headers }. */
    requests = [];
    #handler = () => undefined;
    #gate = null;

    /**
     * Replaces the answers. `handler(path)` returns undefined for the default
     * answer, or { status, json, body, headers }, { abort: true } for a
     * network error or { hang: true } for a server that never answers.
     */
    use(handler) {
        this.#handler = handler;
    }

    /** Holds all answers back until the returned release function is called. */
    hold() {
        let release;
        this.#gate = new Promise((resolve) => (release = resolve));
        return () => {
            this.#gate = null;
            release();
        };
    }

    requestsFor(fullName) {
        return this.requests.filter(({ path }) => path.startsWith(`/repos/${fullName}`));
    }

    async handle(route) {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        this.requests.push({ path, headers: request.headers() });

        const response = this.#handler(path) ?? defaultResponse(path);
        await this.#gate;
        if (response.hang) {
            return; // never fulfilled: the page's own timeout has to end it
        }
        if (response.abort) {
            return route.abort("failed");
        }
        return route.fulfill({
            status: response.status ?? 200,
            headers: { ...API_HEADERS, ...response.headers },
            body: response.body ?? JSON.stringify(response.json ?? {}),
        });
    }
}

/* --- Fixtures --------------------------------------------------------------- */

export const test = base.extend({
    github: [
        async ({ page }, use) => {
            const mock = new GitHubMock();
            await page.route(`${API}/**`, (route) => mock.handle(route));
            await use(mock);
        },
        { auto: true },
    ],

    page: async ({ page, baseURL }, use) => {
        const problems = [];
        const isOwn = (url) => url.startsWith(baseURL);

        page.on("pageerror", (error) => problems.push(`JavaScript error: ${error.message}`));
        page.on("console", (message) => {
            // Some browsers log failed API calls; the error tests expect those.
            const fromApi = message.location().url?.startsWith(API) || message.text().includes(API);
            if (message.type() === "error" && !fromApi) {
                problems.push(`Console error: ${message.text()}`);
            }
        });
        page.on("requestfailed", (request) => {
            if (isOwn(request.url())) {
                problems.push(`Request failed: ${request.url()} (${request.failure()?.errorText})`);
            }
        });
        page.on("response", (response) => {
            if (isOwn(response.url()) && response.status() >= 400) {
                problems.push(`HTTP ${response.status()}: ${response.url()}`);
            }
        });
        // Anything that is neither the site nor the GitHub API is unexpected.
        await page.route(
            (url) => !isOwn(url.href) && !url.href.startsWith(API),
            (route) => {
                problems.push(`Unexpected external request: ${route.request().url()}`);
                return route.abort("blockedbyclient");
            },
        );

        await use(page);
        expect(problems, "errors or unexpected requests during the test").toEqual([]);
    },
});

export { expect };

/* --- Helpers ---------------------------------------------------------------- */

/**
 * The "Projekt entdecken" button of a project card. Its name ends with a
 * visually hidden ": <project>"; Chromium adds a space before the colon.
 */
export const projectButton = (page, project) =>
    page.locator("#projects article").filter({ has: page.getByRole("heading", { name: project }) }).locator("[data-dialog-open]");

export const projectDialog = (page, project) => page.getByRole("dialog", { name: project });

/** Opens a project dialog with a click (or tap on touch devices) and waits for its opening transition. */
export async function openProject(page, project) {
    const button = projectButton(page, project);
    const hasTouch = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
    await (hasTouch ? button.tap() : button.click());
    const dialog = projectDialog(page, project);
    await expect(dialog).toBeVisible();
    await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    return dialog;
}

/** Opens a project's "Technologien" tab and returns its insights region. */
export async function openInsights(page, project = "SafeSteps") {
    const dialog = await openProject(page, project);
    await dialog.getByRole("tab", { name: "Technologien" }).click();
    return dialog.getByRole("region", { name: "Repository Insights" });
}

/** True below the 768px breakpoint, where the navigation collapses. */
export const isMobileLayout = (page) => page.viewportSize().width < 768;

export const box = (locator) => locator.evaluate((element) => element.getBoundingClientRect().toJSON());

/** True if the element lies completely inside the viewport. */
export const insideViewport = (locator) =>
    locator.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return rect.top >= 0 && rect.left >= 0 && rect.bottom <= innerHeight + 0.5 && rect.right <= innerWidth + 0.5;
    });

/**
 * Layout of the open dialog's visible tab, for the regression tests of the
 * fixed dialog bugs:
 * - clippedTabs: tabs cut off by a squeezed tab bar
 * - outerScroll: the dialog or panel container scrolls instead of the panel
 * - visiblePanelHeight: panel content actually visible (landscape banner bug)
 * - lastVisible / emptyBelow: after scrolling the panel to its end, the last
 *   element is visible and no large empty scroll area remains
 * - tooWide: elements wider than the panel
 */
export const dialogLayout = (dialog) =>
    dialog.evaluate((element) => {
        const rect = (node) => node.getBoundingClientRect();
        const tablist = rect(element.querySelector('[role="tablist"]'));
        const panel = element.querySelector('[role="tabpanel"]:not([hidden])');
        const container = panel.parentElement;
        // Wider screens: each panel scrolls on its own. Phones: the panel
        // container scrolls the selected panel (css/components.css).
        const scroller = getComputedStyle(panel).overflowY === "visible" ? container : panel;
        const scrolls = (node) => node.scrollHeight > node.clientHeight + 1;
        scroller.scrollTop = scroller.scrollHeight;
        const [p, s, c, d, last] = [rect(panel), rect(scroller), rect(container), rect(element), rect(panel.lastElementChild)];
        return {
            clippedTabs: [...element.querySelectorAll('[role="tab"]')].filter((tab) => rect(tab).top < tablist.top - 0.5 || rect(tab).bottom > tablist.bottom + 0.5).length,
            outerScroll: (scroller === panel && scrolls(container)) || scrolls(element),
            visiblePanelHeight: Math.round(Math.min(s.bottom, c.bottom, d.bottom) - Math.max(s.top, c.top, d.top)),
            lastVisible: last.bottom <= s.bottom + 0.5,
            emptyBelow: scrolls(scroller) ? s.bottom - last.bottom : 0,
            tooWide: [...panel.querySelectorAll("*")].filter((child) => rect(child).right > p.right + 0.5).length,
        };
    });
