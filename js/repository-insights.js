/**
 * Repository Insights: live data from the GitHub API in the "Technologien"
 * tab of the project dialogs listed below.
 *
 * Data loads on demand for a visible chart or an open project dialog.
 * All external text is written with textContent, never as HTML.
 */
import { initLanguageUnits, languageChart, languageColour } from "./language-chart.js?v=f8b43c56";
import { getRepositoryInsights } from "./github-api.js?v=5196ea27";

/**
 * Projects with a public repository (verified 12.12.2026). SafeSteps uses
 * the team's original repository; loris-12345/safe-steps is only a fork.
 * AareBuddies and Social Cooking App have no public repository.
 * panelId: the "Technologien" tab panel; label: shown to visitors.
 */
const PROJECT_REPOSITORIES = [
    { chartId: "safesteps-languages", panelId: "safesteps-panel-tech", owner: "Gideon-py", repo: "safe-steps", label: "Team-Repository" },
    { chartId: "portfolio-languages", panelId: "portfolio-panel-tech", owner: "loris-12345", repo: "web-engineering-portfolio", label: "Repository" },
];

// Up to this many languages get their own bar segment; with more, the
// smallest ones are grouped as "Weitere".
const MAX_SEGMENTS = 5;

const percentFormat = new Intl.NumberFormat("de-CH", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});
const dateFormat = new Intl.DateTimeFormat("de-CH", { dateStyle: "long" });
const dateTimeFormat = new Intl.DateTimeFormat("de-CH", { dateStyle: "medium", timeStyle: "short" });
const timeFormat = new Intl.DateTimeFormat("de-CH", { timeStyle: "short" });

/**
 * Turns GitHub's { language: bytes } object into shares of the total code
 * size, sorted from largest to smallest.
 * Example: { JavaScript: 300, CSS: 100 } -> JavaScript 0.75, CSS 0.25
 */
function calculateLanguageShares(languages, maxSegments = MAX_SEGMENTS) {
    const entries = Object.entries(languages).filter(([, bytes]) => bytes > 0);
    const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);

    if (total === 0) {
        return [];
    }

    const shares = entries
        .map(([name, bytes]) => ({ name, bytes, share: bytes / total }))
        .sort((a, b) => b.bytes - a.bytes);

    if (shares.length <= maxSegments) {
        return shares;
    }

    const visible = shares.slice(0, maxSegments - 1);
    const rest = shares.slice(maxSegments - 1);
    const restBytes = rest.reduce((sum, item) => sum + item.bytes, 0);
    return [...visible, { name: "Weitere", bytes: restBytes, share: restBytes / total }];
}

function formatShare(share) {
    return share < 0.001 ? `< ${percentFormat.format(0.001)}` : percentFormat.format(share);
}

/** Small helper for safe element creation: text is always set as text. */
function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}

const ERROR_MESSAGES = {
    "network": () => "Keine Verbindung zu GitHub.",
    "timeout": () => "GitHub hat nicht rechtzeitig geantwortet.",
    "not-found": () => "Das Repository wurde auf GitHub nicht gefunden.",
    "invalid-data": () => "GitHub hat unerwartete Daten geliefert.",
    "http": (error) => `GitHub ist momentan nicht erreichbar (HTTP ${error.status}).`,
    "rate-limit": (error) =>
        `Das Abfragelimit der GitHub API ist erreicht. Ein neuer Versuch ist ab ${timeFormat.format(error.resetAt)} Uhr möglich.`,
};

function describeError(error) {
    return (ERROR_MESSAGES[error?.kind] ?? ERROR_MESSAGES.network)(error);
}

/**
 * Builds the static frame of one insights block. The placeholder content
 * reserves roughly the final height, so loaded data barely moves the layout.
 */
function createInsightsBlock({ owner, repo, label, panelId }) {
    const titleId = `${panelId}-insights-title`;
    const section = createElement("section", "repo-insights");
    section.setAttribute("aria-labelledby", titleId);

    const header = createElement("div", "repo-insights__header");
    const title = createElement("h4", "repo-insights__title", "Repository Insights");
    title.id = titleId;
    title.tabIndex = -1; // focus target after a successful retry

    const repoLine = createElement("p", "repo-insights__repo", `${label}: `);
    const link = createElement("a", "project-card__link", `${owner}/${repo}`);
    link.href = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    repoLine.append(link);
    header.append(title, repoLine);

    const content = createElement("div", "repo-insights__content");

    // role="status" announces loading, error and stale messages politely.
    const status = createElement("p", "repo-insights__status");
    status.setAttribute("role", "status");

    const retry = createElement("button", "btn btn--secondary repo-insights__retry", "Erneut versuchen");
    retry.type = "button";
    retry.hidden = true;

    const source = createElement("p", "repo-insights__source");

    section.append(header, content, status, retry, source);
    return { section, title, content, status, retry, source };
}

function renderPlaceholder(view) {
    const bar = createElement("div", "repo-insights__bar repo-insights__bar--loading");
    bar.setAttribute("aria-hidden", "true");
    const lines = createElement("div", "repo-insights__placeholder");
    lines.setAttribute("aria-hidden", "true");
    view.content.replaceChildren(bar, lines);
}

function renderLanguages(languages) {
    const shares = calculateLanguageShares(languages);
    if (!shares.length) {
        return null;
    }

    // The bar is a visual summary only; the list below carries the same
    // information as text for screen readers and without relying on colour.
    const bar = createElement("div", "repo-insights__bar");
    bar.setAttribute("aria-hidden", "true");

    const list = createElement("ul", "repo-insights__languages");
    list.setAttribute("aria-label", "Programmiersprachen nach Codeumfang");

    shares.forEach(({ name, share }, index) => {
        const colour = languageColour(name, index);

        const segment = createElement("span", "repo-insights__segment");
        segment.style.backgroundColor = colour;
        segment.style.flexGrow = String(share);
        bar.append(segment);

        const item = createElement("li", "repo-insights__language");
        const swatch = createElement("span", "repo-insights__swatch");
        swatch.style.backgroundColor = colour;
        swatch.setAttribute("aria-hidden", "true");
        item.append(swatch, createElement("span", "repo-insights__name", name), createElement("span", "repo-insights__share", formatShare(share)));
        list.append(item);
    });

    const fragment = document.createDocumentFragment();
    fragment.append(bar, list);
    return fragment;
}

function renderData(view, { data, fetchedAt, stale, error }) {
    const parts = [];
    const languages = renderLanguages(data.languages);

    if (languages) {
        parts.push(languages);
    }

    const meta = createElement("dl", "repo-insights__meta");
    const updated = createElement("time", "", dateFormat.format(new Date(data.pushedAt)));
    updated.dateTime = data.pushedAt;
    const dd = createElement("dd");
    dd.append(updated);
    meta.append(createElement("dt", "", "Letzte Code-Aktualisierung"), dd);
    parts.push(meta);

    view.content.replaceChildren(...parts);
    view.section.classList.toggle("repo-insights--stale", stale);

    if (stale) {
        view.status.textContent = `${describeError(error)} Angezeigt werden gespeicherte Daten.`;
    } else if (!languages) {
        view.status.textContent = "GitHub meldet für dieses Repository keine Programmiersprachen.";
    } else {
        view.status.textContent = "";
    }

    view.source.textContent =
        `Datenquelle: GitHub REST API · Abgerufen: ${dateTimeFormat.format(fetchedAt)}` + (stale ? " (veraltet)" : "");
    view.retry.hidden = !(stale && error?.retryable);
}

function renderError(view, error) {
    view.content.replaceChildren();
    view.section.classList.remove("repo-insights--stale");
    view.status.textContent = describeError(error);
    view.source.textContent = "Datenquelle: GitHub REST API";
    view.retry.hidden = !error?.retryable;
}

/** Connects one configured repository with its dialog panel. */
function setUpRepository(config) {
    const panel = document.getElementById(config.panelId);
    const dialog = panel?.closest("dialog");

    if (!panel || !dialog) {
        return;
    }

    const view = createInsightsBlock(config);
    renderPlaceholder(view);
    view.source.textContent = "Datenquelle: GitHub REST API";
    panel.append(view.section);

    let chart;
    let hasData = false;
    let isLoading = false;

    const load = async ({ fromRetry = false, fromChart = false } = {}) => {
        if (isLoading) {
            return;
        }
        isLoading = true;
        chart.pending();
        view.section.setAttribute("aria-busy", "true");

        if (!hasData) {
            renderPlaceholder(view);
            view.status.textContent = "Daten werden von GitHub geladen …";
        }

        try {
            const result = await getRepositoryInsights(config.owner, config.repo);
            renderData(view, result);
            chart.update(result, result.error, fromChart);
            hasData = true;
            if (fromRetry && view.retry.hidden) {
                view.title.focus();
            }
        } catch (error) {
            chart.update(null, error, fromChart);
            if (!hasData) {
                renderError(view, error);
            }
        } finally {
            isLoading = false;
            view.section.removeAttribute("aria-busy");
        }
    };

    chart = languageChart(config, load, calculateLanguageShares, formatShare, dateTimeFormat, describeError);
    view.retry.addEventListener("click", () => load({ fromRetry: true }));

    // Load when the dialog opens, however it was opened. The service answers
    // from its cache for 15 minutes, so reopening causes no new request.
    new MutationObserver(() => {
        if (dialog.open) {
            load();
        }
    }).observe(dialog, { attributes: true, attributeFilter: ["open"] });
}

export function initRepositoryInsights() {
    initLanguageUnits();
    PROJECT_REPOSITORIES.forEach(setUpRepository);
}
