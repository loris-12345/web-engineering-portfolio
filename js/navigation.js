/**
 * Navigation: the collapsible mobile menu and the highlighting of the
 * link that belongs to the section currently in view.
 */

/**
 * Mobile navigation: toggles the menu open/closed and keeps the
 * aria-expanded state in sync for screen readers.
 */
export function initMobileNav() {
    const toggle = document.getElementById("navToggle");
    const menu = document.getElementById("navMenu");

    if (!toggle || !menu) {
        return;
    }

    toggle.hidden = false;
    const closeMenu = () => {
        menu.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Navigation öffnen");
    };

    const openMenu = () => {
        menu.classList.add("is-open");
        toggle.setAttribute("aria-expanded", "true");
        toggle.setAttribute("aria-label", "Navigation schliessen");
    };

    toggle.addEventListener("click", () => {
        const isOpen = menu.classList.contains("is-open");
        isOpen ? closeMenu() : openMenu();
    });

    // Close the menu after a link is chosen (mobile UX).
    menu.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", closeMenu);
    });

    document.addEventListener("click", (event) => {
        if (!menu.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    matchMedia("(min-width: 768px)").addEventListener("change", closeMenu);

    // Escape closes the open menu and returns focus to the toggle button.
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && menu.classList.contains("is-open")) {
            closeMenu();
            toggle.focus();
        }
    });
}

// Track the last section to reach the header. At the bottom the final
// sections can share a scroll position, so prefer the link just followed.
export function initActiveNavHighlighting() {
    const links = Array.from(document.querySelectorAll(".navbar__link"));
    const sections = links.map((link) => document.querySelector(link.hash));
    const header = document.querySelector(".site-header");
    let queued = false;
    function update() {
        queued = false;
        const top = header.getBoundingClientRect().bottom;
        const reachedEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
        let index = sections.findLastIndex((section) => section.getBoundingClientRect().top <= top + 50);
        if (reachedEnd) {
            const target = sections.findIndex(
                (section) =>
                    location.hash === "#" + section.id && section.getBoundingClientRect().top >= top - 2,
            );
            index = target < 0 ? sections.length - 1 : target;
        }
        links.forEach((link, i) => {
            if (i === index) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
        });
    }
    function refresh() {
        if (!queued) requestAnimationFrame(update);
        queued = true;
    }
    for (const name of ["hashchange", "resize", "scroll"]) window.addEventListener(name, refresh);
    new ResizeObserver(refresh).observe(document.querySelector("main"));
    update();
}
