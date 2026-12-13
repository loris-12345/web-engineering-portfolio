/**
 * Accessible tabs following the WAI-ARIA Authoring Practices:
 * only the selected tab is in the tab order (roving tabindex);
 * arrow keys, Home and End move between tabs and select them.
 *
 * Works for every [role="tablist"] on the page, independent of where it
 * sits (currently inside the project dialogs).
 */
export function initTabs() {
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

            // Arrow keys wrap around at both ends (modulo arithmetic).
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
