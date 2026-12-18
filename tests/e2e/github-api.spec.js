// Repository Insights: GitHub REST API data in the "Technologien" tab
// (Chromium only). Every answer comes from the mock in fixtures.js; each test
// sets the answers it needs. Displayed values are compared with values
// computed here from the same input.
import { test, expect, REPOSITORIES, cacheKey, openProject, openInsights } from "./fixtures.js";

const SAFESTEPS = "Gideon-py/safe-steps";
const PORTFOLIO = "loris-12345/web-engineering-portfolio";
// A fixed clock makes "Abgerufen" times and rate-limit times predictable.
const NOW = new Date("2026-12-13T10:30:00+01:00");
const RESET = Math.floor(NOW.getTime() / 1000) + 30 * 60; // 11:00
const RATE_LIMITED = { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(RESET) } };

const status = (insights) => insights.getByRole("status");
const retry = (insights) => insights.getByRole("button", { name: "Erneut versuchen" });
const items = (insights) => insights.getByRole("listitem");
const languagesAnswer = (json) => (path) => (path.endsWith("/languages") ? { json } : undefined);
const repositoryAnswer = (changes) => (path) => (path.endsWith("/languages") ? undefined : { json: { ...REPOSITORIES[SAFESTEPS].repository, ...changes } });

/** Reads the language list as [{ name, share, percent }], "12.3%" -> 12.3. */
const readLanguages = (insights) =>
    items(insights).evaluateAll((list) =>
        list.map((item) => {
            const share = item.querySelector(".repo-insights__share").textContent;
            return { name: item.querySelector(".repo-insights__name").textContent, share, percent: Number.parseFloat(share.replace(",", ".").replace(/[^\d.]/g, "")) };
        }),
    );

/** Stores a cache entry before the page loads, as an earlier visit would have. */
async function seedCache(page, fullName, { ageMinutes = 0, languages = REPOSITORIES[fullName].languages, raw } = {}) {
    const data = { fullName, url: `https://github.com/${fullName}`, pushedAt: REPOSITORIES[fullName].repository.pushed_at, languages };
    await page.addInitScript(
        ({ key, raw, data, ageMinutes }) => {
            localStorage.setItem(key, raw ?? JSON.stringify({ data, fetchedAt: Date.now() - ageMinutes * 60_000 }));
        },
        { key: cacheKey(fullName), raw: raw === undefined ? null : typeof raw === "string" ? raw : JSON.stringify(raw), data, ageMinutes },
    );
}

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
});

/* --- Requests and display ------------------------------------------------------ */

test("before scrolling to the comparison, only dialogs with repositories request public data", async ({ page, github }) => {
    const requests = [];
    page.on("request", (request) => requests.push(request));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(github.requests).toEqual([]);

    await openProject(page, "AareBuddies"); // no repository, no request
    await page.keyboard.press("Escape");
    expect(github.requests).toEqual([]);

    await expect(items(await openInsights(page))).toHaveCount(5);
    expect(github.requests.map(({ path }) => path).sort()).toEqual([`/repos/${SAFESTEPS}`, `/repos/${SAFESTEPS}/languages`]);

    const api = requests.filter((request) => request.url().startsWith("https://api.github.com"));
    expect(api).toHaveLength(2);
    for (const request of api) {
        const headers = await request.allHeaders();
        expect(request.method()).toBe("GET");
        expect(new URL(request.url()).search, "no query parameters").toBe("");
        expect(headers.accept).toBe("application/vnd.github+json");
        expect(headers.authorization, "no token").toBeUndefined();
        expect(headers.cookie, "no cookies").toBeUndefined();
        if (headers.referer) {
            expect(new URL(headers.referer).pathname, "at most the origin is sent").toBe("/");
        }
    }

    // localStorage holds only the reduced public data.
    const stored = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
    expect(Object.keys(stored)).toEqual([cacheKey(SAFESTEPS)]);
    const entry = JSON.parse(stored[cacheKey(SAFESTEPS)]);
    expect(Object.keys(entry).sort()).toEqual(["data", "fetchedAt"]);
    expect(Object.keys(entry.data).sort()).toEqual(["fullName", "languages", "pushedAt", "url"]);
});

test("shows the correct language shares, bar, date and source", async ({ page }) => {
    await page.goto("/");
    const insights = await openInsights(page);
    const { languages, repository } = REPOSITORIES[SAFESTEPS];
    const total = Object.values(languages).reduce((sum, bytes) => sum + bytes, 0);
    const sorted = Object.entries(languages).sort(([, a], [, b]) => b - a);

    await expect(items(insights)).toHaveCount(5);
    const shown = (await readLanguages(insights)).map(({ name, percent }) => ({ name, percent }));
    expect(shown).toEqual(sorted.map(([name, bytes]) => ({ name, percent: Math.round((bytes / total) * 1000) / 10 })));

    // Bar: one segment per language, sized by its share.
    const segments = insights.locator(".repo-insights__segment");
    const grow = await segments.evaluateAll((list) => list.map((item) => Number(item.style.flexGrow)));
    expect(grow).toHaveLength(5);
    grow.forEach((value, index) => expect(value).toBeCloseTo(sorted[index][1] / total, 5));
    const widths = await segments.evaluateAll((list) => list.map((item) => item.getBoundingClientRect().width));
    const bar = await insights.locator(".repo-insights__bar").evaluate((element) => element.getBoundingClientRect().width);
    expect(widths[0] / bar).toBeCloseTo(grow[0], 1);
    await expect(insights.locator(".repo-insights__bar"), "the bar is decoration; the list carries the data").toHaveAttribute("aria-hidden", "true");

    await expect(insights.getByRole("link", { name: SAFESTEPS })).toHaveAttribute("href", `https://github.com/${SAFESTEPS}`);
    await expect(insights.locator("time")).toHaveAttribute("datetime", new Date(repository.pushed_at).toISOString());
    await expect(insights.locator("time")).toHaveText("29. Mai 2026");
    await expect(insights.locator(".repo-insights__source")).toHaveText(/^Datenquelle: GitHub REST API · Abgerufen: 13\.12\.2026,? 10:30$/);
    await expect(insights.locator('[role="status"]')).toBeEmpty();
    await expect(retry(insights)).toBeHidden();
});

test("more than five languages: the smallest are grouped as 'Weitere'", async ({ page, github }) => {
    github.use(languagesAnswer({ TypeScript: 5000, JavaScript: 3000, CSS: 1000, HTML: 500, Shell: 300, Dockerfile: 150, Makefile: 50 }));
    await page.goto("/");
    const shown = await readLanguages(await openInsights(page));

    expect(shown.map(({ name }) => name)).toEqual(["TypeScript", "JavaScript", "CSS", "HTML", "Weitere"]);
    expect(shown[4].percent).toBe(5); // (300 + 150 + 50) / 10000
    expect(shown.reduce((sum, { percent }) => sum + percent, 0)).toBeCloseTo(100, 0);
});

test("tiny shares and very long language names stay readable on a narrow screen", async ({ page, github }) => {
    const longName = "Extraordinarily-Long-Language-Name-Without-Any-Breaks";
    github.use(languagesAnswer({ JavaScript: 999_000, [longName]: 1_000, Tiny: 5 }));
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");
    const insights = await openInsights(page);

    await expect(insights.getByText(longName)).toBeVisible();
    expect((await readLanguages(insights)).find(({ name }) => name === "Tiny").share).toMatch(/^< 0[.,]1\s?%$/);
    const overflow = await insights.evaluate((section) => {
        const limit = section.getBoundingClientRect().right + 0.5;
        return [...section.querySelectorAll("*")].filter((element) => element.getBoundingClientRect().right > limit).map((element) => element.className);
    });
    expect(overflow, "elements wider than the insights section").toEqual([]);
});

test("loading state is announced and replaced by the data", async ({ page, github }) => {
    const release = github.hold();
    await page.goto("/");
    const insights = await openInsights(page);

    await expect(status(insights)).toHaveText("Daten werden von GitHub geladen …");
    await expect(insights).toHaveAttribute("aria-busy", "true");
    await expect(insights.locator(".repo-insights__bar--loading")).toBeVisible();

    release();
    await expect(items(insights)).toHaveCount(5);
    await expect(insights).not.toHaveAttribute("aria-busy", /.*/);
    await expect(insights.locator('[role="status"]')).toBeEmpty();
});

test("a repository without languages shows a notice and the date", async ({ page, github }) => {
    github.use(languagesAnswer({}));
    await page.goto("/");
    const insights = await openInsights(page);

    await expect(status(insights)).toHaveText("GitHub meldet für dieses Repository keine Programmiersprachen.");
    await expect(insights.locator(".repo-insights__bar")).toHaveCount(0);
    await expect(insights.locator("time")).toHaveText("29. Mai 2026");
});

test("manipulated API data is shown as text and never executed", async ({ page, github }) => {
    const payloads = ['<img src=x onerror="window.__xss=1">', "<script>window.__xss=2</script>"];
    github.use(languagesAnswer({ [payloads[0]]: 600, [payloads[1]]: 400 }));
    page.on("dialog", (dialog) => {
        throw new Error(`unexpected browser dialog: ${dialog.message()}`);
    });
    await page.goto("/");
    const insights = await openInsights(page);

    for (const payload of payloads) {
        await expect(insights.getByText(payload, { exact: true })).toBeVisible();
    }
    await expect(insights.locator("img, script")).toHaveCount(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

/* --- Errors ----------------------------------------------------------------------- */

test("invalid answers are rejected without retry, the static content stays", async ({ page, github }) => {
    const invalid = {
        "no JSON": () => ({ body: "<html>Bad gateway</html>", headers: { "content-type": "text/html" } }),
        "languages as an array": languagesAnswer(["JavaScript"]),
        "another repository": repositoryAnswer({ full_name: "someone/else" }),
        "a non-GitHub URL": repositoryAnswer({ html_url: "javascript:alert(1)" }),
        "negative byte counts": languagesAnswer({ JavaScript: -5 }),
    };
    for (const [name, handler] of Object.entries(invalid)) {
        github.use(handler);
        await page.goto("/");
        const insights = await openInsights(page);

        await expect(status(insights), name).toHaveText("GitHub hat unerwartete Daten geliefert.");
        await expect(items(insights), name).toHaveCount(0);
        await expect(retry(insights), `${name}: the same answer would come again`).toBeHidden();
        await expect(page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: "React" }), name).toBeVisible();
    }
});

test("HTTP errors are explained to the visitor, retry only where it can help", async ({ page, github }) => {
    const errors = [
        { response: { status: 403, headers: { "x-ratelimit-remaining": "42" } }, message: "GitHub ist momentan nicht erreichbar (HTTP 403).", retry: false },
        { response: { status: 404, json: { message: "Not Found" } }, message: "Das Repository wurde auf GitHub nicht gefunden.", retry: false },
        { response: { status: 500 }, message: "GitHub ist momentan nicht erreichbar (HTTP 500).", retry: true },
        { response: RATE_LIMITED, message: "Das Abfragelimit der GitHub API ist erreicht. Ein neuer Versuch ist ab 11:00 Uhr möglich.", retry: true },
        { response: { status: 429, headers: { "retry-after": "120" } }, message: "Das Abfragelimit der GitHub API ist erreicht. Ein neuer Versuch ist ab 10:32 Uhr möglich.", retry: true },
    ];
    for (const { response, message, retry: retryable } of errors) {
        github.use(() => response);
        await page.goto("/");
        await page.evaluate(() => localStorage.clear()); // forget an earlier rate limit
        const insights = await openInsights(page);

        await expect(status(insights)).toHaveText(message);
        await expect(insights.locator(".repo-insights__source")).toHaveText("Datenquelle: GitHub REST API");
        await expect(retry(insights), message).toBeVisible({ visible: retryable });
        await expect(page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: "React" })).toBeVisible();
    }
});

test("after a rate limit, no further requests are sent until the reset", async ({ page, github }) => {
    github.use(() => RATE_LIMITED);
    await page.goto("/");
    await expect(status(await openInsights(page))).toContainText("Abfragelimit");
    await page.keyboard.press("Escape");
    const sent = github.requests.length;

    await expect(status(await openInsights(page, "Portfolio Website"))).toHaveText("Das Abfragelimit der GitHub API ist erreicht. Ein neuer Versuch ist ab 11:00 Uhr möglich.");
    expect(github.requests.length).toBe(sent);
});

test("network error: retry loads the data and moves focus to the heading", async ({ page, github }) => {
    github.use(() => ({ abort: true }));
    await page.goto("/");
    const insights = await openInsights(page);
    await expect(status(insights)).toHaveText("Keine Verbindung zu GitHub.");

    github.use(() => undefined); // GitHub is reachable again
    await retry(insights).click();
    await expect(items(insights)).toHaveCount(5);
    await expect(retry(insights)).toBeHidden();
    await expect(insights.getByRole("heading", { name: "Repository Insights" })).toBeFocused();
});

test("timeout: a request without answer is cancelled after 8 seconds", async ({ page, github }) => {
    await page.clock.install({ time: NOW });
    github.use(() => ({ hang: true }));
    await page.goto("/");
    // Do not let time spent opening the dialog count towards the 8s timeout.
    await page.clock.pauseAt(new Date(NOW.getTime() + 60_000));
    const insights = await openInsights(page);

    await page.clock.runFor(7_999);
    await expect(status(insights)).toHaveText("Daten werden von GitHub geladen …");
    await page.clock.runFor(1);
    await expect(status(insights)).toHaveText("GitHub hat nicht rechtzeitig geantwortet.");
    await expect(retry(insights)).toBeVisible();
});

/* --- Cache ------------------------------------------------------------------------ */

test("cache: a fresh entry is used without any request", async ({ page, github }) => {
    await seedCache(page, SAFESTEPS, { ageMinutes: 5 });
    await page.goto("/");
    const insights = await openInsights(page);

    await expect(items(insights)).toHaveCount(5);
    await expect(insights.locator(".repo-insights__source")).toHaveText(/Abgerufen: 13\.12\.2026,? 10:25$/);
    expect(github.requestsFor(SAFESTEPS)).toEqual([]);
});

test("cache: an entry older than 15 minutes is replaced by fresh data", async ({ page, github }) => {
    await seedCache(page, SAFESTEPS, { ageMinutes: 16, languages: { Go: 1 } });
    await page.goto("/");
    const insights = await openInsights(page);

    await expect(items(insights)).toHaveCount(5);
    await expect(insights.getByText("Go", { exact: true })).toHaveCount(0);
    expect(github.requestsFor(SAFESTEPS)).toHaveLength(2);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), cacheKey(SAFESTEPS));
    expect(stored.fetchedAt).toBe(NOW.getTime());
    expect(stored.data.languages).toEqual(REPOSITORIES[SAFESTEPS].languages);
});

test("cache: outdated data is shown when GitHub fails, then refreshed by retry", async ({ page, github }) => {
    await seedCache(page, SAFESTEPS, { ageMinutes: 60, languages: { JavaScript: 3, Python: 1 } });
    github.use(() => ({ status: 500 }));
    await page.goto("/");
    const insights = await openInsights(page);

    await expect(status(insights)).toHaveText("GitHub ist momentan nicht erreichbar (HTTP 500). Angezeigt werden gespeicherte Daten.");
    expect((await readLanguages(insights)).map(({ name, percent }) => ({ name, percent }))).toEqual([
        { name: "JavaScript", percent: 75 },
        { name: "Python", percent: 25 },
    ]);
    await expect(insights.locator(".repo-insights__source")).toHaveText(/Abgerufen: 13\.12\.2026,? 09:30 \(veraltet\)$/);
    await expect(insights).toHaveClass(/repo-insights--stale/);

    github.use(() => undefined);
    await retry(insights).click();
    await expect(items(insights)).toHaveCount(5);
    await expect(insights).not.toHaveClass(/repo-insights--stale/);
    await expect(insights.locator('[role="status"]')).toBeEmpty();
});

test("cache: reopening while loading sends no duplicate requests; later opens use the cache", async ({ page, github }) => {
    const release = github.hold();
    await page.goto("/");
    await openInsights(page);
    for (let i = 0; i < 2; i++) {
        await page.keyboard.press("Escape");
        await openProject(page, "SafeSteps");
    }
    release();
    await expect(items(page.getByRole("region", { name: "Repository Insights" }))).toHaveCount(5);

    await page.keyboard.press("Escape");
    await openProject(page, "SafeSteps");
    expect(github.requestsFor(SAFESTEPS)).toHaveLength(2);
});

test("cache: without localStorage the data still loads and is kept for the page view", async ({ page, github }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, "localStorage", {
            get() {
                throw new DOMException("Storage is blocked", "SecurityError");
            },
        });
    });
    await page.goto("/");
    await expect(items(await openInsights(page))).toHaveCount(5);

    await page.keyboard.press("Escape");
    await openProject(page, "SafeSteps");
    expect(github.requestsFor(SAFESTEPS)).toHaveLength(2);
});

test("cache: a full but readable store does not trigger duplicate GitHub requests", async ({ page, github }) => {
    await page.goto("/");
    await page.evaluate(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException("Storage quota exceeded", "QuotaExceededError");
        };
    });
    await expect(items(await openInsights(page))).toHaveCount(5);
    await page.keyboard.press("Escape");
    const insights = await openInsights(page);
    await expect(insights).not.toHaveAttribute("aria-busy", "true");
    expect(github.requestsFor(SAFESTEPS)).toHaveLength(2);
});

test("cache: damaged entries are ignored and replaced", async ({ page, github }) => {
    await seedCache(page, SAFESTEPS, { raw: "{not json" });
    await seedCache(page, PORTFOLIO, { raw: { data: { fullName: 42, languages: "many" }, fetchedAt: Date.now() } });
    await page.goto("/");

    await expect(items(await openInsights(page))).toHaveCount(5);
    await page.keyboard.press("Escape");
    await expect(items(await openInsights(page, "Portfolio Website"))).toHaveCount(3);
    expect(github.requests).toHaveLength(4);
});

test("language comparison uses the full byte totals and shares its cache with project dialogs", async ({ page, github }) => {
    github.use(languagesAnswer({ Java: 105, HTML: 60, CSS: 35, Empty: 0 }));
    await page.goto("/#languages");
    const chart = page.locator("#portfolio-languages");
    await expect(chart.locator(".language-rows li span")).toHaveText(["Java", "HTML", "CSS"]);
    await expect(chart.locator(".share-percent")).toHaveText([/^52[.,]5\s?%$/, /^30[.,]0\s?%$/, /^17[.,]5\s?%$/]);
    await expect(page.locator("#safesteps-languages .language-rows")).toBeVisible();
    await expect(chart.locator(".share-bytes").first()).toBeHidden();
    const bytes = page.locator("#languages [data-unit=bytes]");
    await bytes.click();
    await expect(bytes).toHaveAttribute("aria-pressed", "true");
    for (const id of ["portfolio", "safesteps"]) {
        const project = page.locator("#" + id + "-languages");
        await expect(project.locator(".share-percent").first()).toBeHidden();
        await expect(project.locator(".share-bytes")).toHaveText(["105", "60", "35"]);
        await expect(project.locator(".share-bytes").first()).toBeVisible();
    }
    await expect(items(await openInsights(page, "Portfolio Website"))).toHaveCount(3);
    expect(github.requests).toHaveLength(4);
});

test("language comparison offers a keyboard retry for a failed request", async ({ page, github }) => {
    github.use(() => ({ abort: true }));
    await page.goto("/#languages");
    const chart = page.locator("#portfolio-languages");
    await expect(status(chart)).toContainText("Keine Verbindung");
    await expect(retry(chart)).toBeVisible();
    github.use(() => undefined);
    await retry(chart).press("Enter");
    await expect(chart.locator(".language-rows li")).toHaveCount(3);
    await expect(chart.getByRole("link")).toBeFocused();
    await expect(retry(chart)).toBeHidden();
});
