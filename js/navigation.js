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
    menu.querySelectorAll(".navbar__link").forEach((link) => {
        link.addEventListener("click", closeMenu);
    });

    // Escape closes the open menu and returns focus to the toggle button.
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && menu.classList.contains("is-open")) {
            closeMenu();
            toggle.focus();
        }
    });
}

/**
 * Highlights the navigation link matching the section currently
 * in view while the user scrolls. aria-current tells screen readers which
 * link is the current one; the CSS uses the same attribute for the
 * highlight, so both always agree.
 *
 * The rootMargin shrinks the observed area to a band between 40% and 50%
 * of the viewport height: a section counts as "in view" once it crosses
 * that band, so exactly one link is active at a time.
 */
export function initActiveNavHighlighting() {
    const sections = document.querySelectorAll("main section[id]");
    const links = document.querySelectorAll(".navbar__link");

    if (!sections.length || !links.length) {
        return;
    }

    const setActiveLink = (id) => {
        links.forEach((link) => {
            if (link.getAttribute("href") === `#${id}`) {
                link.setAttribute("aria-current", "true");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    };

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    setActiveLink(entry.target.id);
                }
            });
        },
        { rootMargin: "-40% 0px -50% 0px" }
    );

    sections.forEach((section) => observer.observe(section));
}
