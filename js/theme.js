// Run before the first paint. A saved choice takes priority over the OS.
(() => {
    const key = "portfolio-theme";
    const system = matchMedia("(prefers-color-scheme: dark)");
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    let preference;
    let toggle;
    try {
        preference = localStorage.getItem(key);
    } catch {
        // Storage may be blocked. The switch still works on the current page.
    }

    function apply() {
        const dark = preference === "dark" || (preference !== "light" && system.matches);
        root.dataset.theme = dark ? "dark" : "light";
        meta.content = dark ? "#191a19" : "#fbfaf7";
        if (toggle) {
            toggle.title = dark ? "Hellmodus aktivieren" : "Dunkelmodus aktivieren";
            toggle.setAttribute("aria-label", toggle.title);
        }
    }

    apply();
    system.addEventListener("change", apply);
    document.addEventListener("DOMContentLoaded", () => {
        toggle = document.getElementById("theme-toggle");
        toggle.addEventListener("click", () => {
            preference = root.dataset.theme === "dark" ? "light" : "dark";
            apply();
            try {
                localStorage.setItem(key, preference);
            } catch {
                // The in-memory setting remains active.
            }
        });
        apply();
        toggle.hidden = false;
    });
})();
