"use strict";

/**
 * Mobile navigation: toggles the menu open/closed and keeps the
 * aria-expanded state in sync for screen readers.
 */
function initMobileNav() {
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
 * in view while the user scrolls.
 */
function initActiveNavHighlighting() {
    const sections = document.querySelectorAll("main section[id]");
    const links = document.querySelectorAll(".navbar__link");

    if (!sections.length || !links.length) {
        return;
    }

    const setActiveLink = (id) => {
        links.forEach((link) => {
            const isMatch = link.getAttribute("href") === `#${id}`;
            link.classList.toggle("is-active", isMatch);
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

/**
 * Project dialogs: buttons with data-dialog-open="<id>" open the matching
 * native <dialog> as a modal. The browser then handles the focus trap,
 * the Escape key and making the page behind it inert.
 */
function initProjectDialogs() {
    document.querySelectorAll("[data-dialog-open]").forEach((trigger) => {
        const dialog = document.getElementById(trigger.dataset.dialogOpen);

        if (!dialog || typeof dialog.showModal !== "function") {
            return;
        }

        // Reuse the card's SVG motif as the dialog banner, so every motif
        // exists only once in the HTML. CSS replays its animation on open.
        const banner = dialog.querySelector("[data-dialog-media]");
        const motif = trigger.closest(".project-card")?.querySelector(".card-motif");

        if (banner && motif && !banner.hasChildNodes()) {
            banner.append(motif.cloneNode(true));
        }

        trigger.addEventListener("click", () => dialog.showModal());

        // The button is hidden in the HTML until the dialog is ready to use.
        trigger.hidden = false;

        // Return keyboard focus to the button that opened the dialog.
        dialog.addEventListener("close", () => trigger.focus());
    });

    document.querySelectorAll("dialog").forEach((dialog) => {
        dialog.querySelectorAll("[data-dialog-close]").forEach((button) => {
            button.addEventListener("click", () => dialog.close());
        });

        // Close when clicking the dimmed backdrop (outside the dialog box).
        dialog.addEventListener("click", (event) => {
            const box = dialog.getBoundingClientRect();
            const isOutside =
                event.clientX < box.left ||
                event.clientX > box.right ||
                event.clientY < box.top ||
                event.clientY > box.bottom;

            if (isOutside) {
                dialog.close();
            }
        });
    });
}

/**
 * Accessible tabs following the WAI-ARIA Authoring Practices:
 * only the selected tab is in the tab order (roving tabindex);
 * arrow keys, Home and End move between tabs and select them.
 */
function initTabs() {
    document.querySelectorAll('[role="tablist"]').forEach((tablist) => {
        const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));

        const selectTab = (selectedTab, moveFocus) => {
            tabs.forEach((tab) => {
                const isSelected = tab === selectedTab;
                const panel = document.getElementById(tab.getAttribute("aria-controls"));

                tab.setAttribute("aria-selected", String(isSelected));
                tab.tabIndex = isSelected ? 0 : -1;

                if (panel) {
                    panel.hidden = !isSelected;
                }
            });

            if (moveFocus) {
                selectedTab.focus();
            }
        };

        tabs.forEach((tab, index) => {
            tab.addEventListener("click", () => selectTab(tab, false));

            tab.addEventListener("keydown", (event) => {
                const keyTargets = {
                    ArrowRight: tabs[(index + 1) % tabs.length],
                    ArrowLeft: tabs[(index - 1 + tabs.length) % tabs.length],
                    Home: tabs[0],
                    End: tabs[tabs.length - 1],
                };
                const target = keyTargets[event.key];

                if (target) {
                    event.preventDefault();
                    selectTab(target, true);
                }
            });
        });
    });
}

/**
 * Hero network: its CSS animations only run while the hero is visible,
 * which saves CPU and battery once the visitor has scrolled on.
 */
function initHeroNetwork() {
    const network = document.querySelector(".hero__network");

    if (!network || !("IntersectionObserver" in window)) {
        return;
    }

    const observer = new IntersectionObserver(([entry]) => {
        network.classList.toggle("is-paused", !entry.isIntersecting);
    });

    observer.observe(network);
}

document.addEventListener("DOMContentLoaded", () => {
    initMobileNav();
    initActiveNavHighlighting();
    initProjectDialogs();
    initTabs();
    initHeroNetwork();
});
