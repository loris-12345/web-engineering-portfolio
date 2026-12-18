// @ts-check
/**
 * Playwright configuration for the browser tests in tests/e2e/.
 *
 * A small Node server (tests/e2e/static-server.mjs) serves the site; the
 * GitHub API is mocked in every test (tests/e2e/fixtures.js), so runs need
 * no network.
 *
 * Chromium runs every spec. Firefox, WebKit and a phone (WebKit with touch)
 * run the specs whose behaviour can differ between browsers; the API logic
 * and the viewport matrix do not.
 */
import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const CROSS_BROWSER = ["site.spec.js", "accessibility.spec.js", "demos.spec.js"];

export default defineConfig({
    testDir: "tests/e2e",
    fullyParallel: true,
    // Assertions finish as soon as they pass; the margin helps a busy machine.
    expect: { timeout: 10_000 },
    reporter: [["list"], ["html", { open: "never" }]],

    use: {
        baseURL: `http://127.0.0.1:${PORT}`,
        locale: "de-CH",
        timezoneId: "Europe/Zurich",
        trace: "retain-on-failure",
    },

    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
        { name: "firefox", use: { ...devices["Desktop Firefox"] }, testMatch: CROSS_BROWSER },
        { name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: CROSS_BROWSER },
        { name: "mobile", use: { ...devices["iPhone 15"] }, testMatch: CROSS_BROWSER },
    ],

    webServer: {
        command: `node tests/e2e/static-server.mjs ${PORT}`,
        url: `http://127.0.0.1:${PORT}/index.html`,
        reuseExistingServer: true,
    },
});
