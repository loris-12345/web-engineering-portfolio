/**
 * The overview and project dialogs share the same GitHub response.
 * Only the downloadable preview may embed a dated, offline snapshot.
 */
const numberFormat = new Intl.NumberFormat("de-CH");
const languageColours = new Map([
    ["JavaScript", "var(--red)"],
    ["HTML", "var(--html-colour)"],
    ["CSS", "var(--css-colour)"],
    ["Python", "var(--python-colour)"],
    ["Dockerfile", "var(--docker-colour)"],
]);

export function languageColour(name, index) {
    return languageColours.get(name) ?? "hsl(" + ((index * 137 + 197) % 360) + " 49% 50%)";
}

function drawChart(root, entries, formatShare) {
    const list = document.createElement("ul");
    list.className = "language-rows";
    const chart = document.createElement("div");
    chart.className = "distribution";
    chart.setAttribute("aria-hidden", "true");
    const total = entries.reduce((sum, item) => sum + item.bytes, 0);
    const centre = document.createElement("strong");
    const caption = document.createElement("span");
    centre.textContent = String(entries.length);
    caption.textContent = entries.length === 1 ? "Sprache" : "Sprachen";
    chart.append(centre, caption);
    chart.title = numberFormat.format(total) + " Bytes";

    let angle = 0;
    const slices = [];
    entries.forEach(({ name, share, bytes }, i) => {
        const colour = languageColour(name, i);
        const next = angle + share * 360;
        slices.push(colour + " " + angle + "deg " + next + "deg");
        angle = next;

        const item = document.createElement("li");
        item.style.setProperty("--swatch", colour);
        const label = document.createElement("span");
        label.textContent = name;
        const percent = document.createElement("strong");
        percent.className = "share-percent";
        percent.textContent = formatShare(share);
        const size = document.createElement("strong");
        size.className = "share-bytes";
        size.textContent = numberFormat.format(bytes);
        item.append(label, percent, size);
        list.append(item);
    });
    if (!entries.length) {
        root.replaceChildren("Für dieses Repository liegen keine Sprachdaten vor.");
        return;
    }
    chart.style.setProperty("--distribution", "conic-gradient(" + slices.join(",") + ")");
    root.replaceChildren(chart, list);
}

export function initLanguageUnits() {
    const container = document.getElementById("languages");
    const group = container.querySelector(".units");
    const choices = group.querySelectorAll("button");
    for (const choice of choices) {
        choice.addEventListener("click", () => {
            for (const button of choices) button.setAttribute("aria-pressed", String(button === choice));
            container.dataset.unit = choice.dataset.unit;
        });
    }
    group.hidden = false;
}

export function languageChart(config, load, calculate, formatShare, dateFormat, describeError) {
    const root = document.getElementById(config.chartId);
    const data = root.querySelector(".language-data");
    const status = root.querySelector(".language-status");
    const retry = root.querySelector(".language-retry");
    const snapshot = document.getElementById("language-snapshot");
    const saved = snapshot && JSON.parse(snapshot.textContent)[config.owner + "/" + config.repo];
    let lastUpdate;
    function render(languages, timestamp, cached = false) {
        lastUpdate = dateFormat.format(timestamp);
        drawChart(data, calculate(languages, Infinity), formatShare);
        status.textContent = (cached ? "Gespeicherter Stand · " : "Abgerufen · ") + lastUpdate;
    }
    if (saved) render(saved.languages, saved.fetchedAt, true);
    else status.textContent = "Sprachdaten von GitHub";
    retry.addEventListener("click", () => load({ fromChart: true }));

    // Avoid fetching both projects when users just scroll past to the contact link.
    if ("IntersectionObserver" in window) {
        let timer;
        let visible = false;
        function schedule() {
            clearTimeout(timer);
            if (!visible) return;
            timer = setTimeout(() => {
                const dialog = document.querySelector("dialog[open]");
                if (dialog) dialog.addEventListener("close", schedule, { once: true });
                else load();
            }, 300);
        }
        const observer = new IntersectionObserver(
            ([entry]) => {
                visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
                schedule();
            },
            { threshold: 0.2 },
        );
        observer.observe(root);
    } else queueMicrotask(load);

    return {
        pending() {
            root.setAttribute("aria-busy", "true");
            retry.disabled = true;
            if (!lastUpdate) data.replaceChildren();
            status.textContent = lastUpdate ? "Aktualisiere · Stand " + lastUpdate : "Lade Sprachdaten …";
        },
        update(result, error, fromChart) {
            if (result) render(result.data.languages, result.fetchedAt, result.stale);
            if (error)
                status.textContent =
                    describeError(error) + (lastUpdate ? " Gespeicherter Stand · " + lastUpdate : "");
            if (!lastUpdate) data.textContent = "Keine Sprachdaten verfügbar.";
            retry.hidden = !error?.retryable;
            retry.disabled = false;
            root.removeAttribute("aria-busy");
            if (fromChart && retry.hidden) root.querySelector("a").focus({ preventScroll: true });
        },
    };
}
