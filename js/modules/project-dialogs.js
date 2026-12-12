/**
 * Project dialogs: buttons with data-dialog-open="<id>" open the matching
 * native <dialog> as a modal. The browser then handles the focus trap,
 * the Escape key and making the page behind it inert.
 *
 * Page scrolling behind an open dialog is locked in CSS
 * (html:has(.project-dialog[open]) in css/components/project-dialog.css).
 */
export function initProjectDialogs() {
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

        // Progressive enhancement: the button is hidden in the HTML and only
        // shown once the dialog is ready to use.
        trigger.hidden = false;

        // Return keyboard focus to the button that opened the dialog.
        dialog.addEventListener("close", () => trigger.focus());
    });

    document.querySelectorAll("dialog").forEach((dialog) => {
        dialog.querySelectorAll("[data-dialog-close]").forEach((button) => {
            button.addEventListener("click", () => dialog.close());
        });

        // Close when clicking the dimmed backdrop. A click on the backdrop
        // reports the dialog itself as target, so the click position is
        // compared with the dialog box to tell outside from inside.
        // Clicks on content (target is a child) never count: buttons
        // activated with Enter or Space fire a click at position 0/0, which
        // would otherwise look like a click outside and close the dialog.
        dialog.addEventListener("click", (event) => {
            if (event.target !== dialog) {
                return;
            }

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
