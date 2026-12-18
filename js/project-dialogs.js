/**
 * Project dialogs: buttons with data-dialog-open="<id>" open the matching
 * native <dialog> as a modal. The browser then handles the focus trap,
 * the Escape key and making the page behind it inert.
 *
 * Page scrolling behind an open dialog is locked in CSS
 * (html:has(.project-dialog[open]) in css/components.css).
 */
export function initProjectDialogs() {
    const openers = new WeakMap();
    document.querySelectorAll("[data-dialog-open]").forEach((trigger) => {
        const dialog = document.getElementById(trigger.dataset.dialogOpen);

        if (!dialog || typeof dialog.showModal !== "function") {
            return;
        }

        trigger.addEventListener("click", () => {
            // A skill can link directly to a specific tab. Reopening the same
            // project from the list keeps the visitor's most recent selection.
            if (trigger.dataset.tab) {
                document.getElementById(trigger.dataset.tab)?.click();
            } else if (openers.get(dialog) !== trigger) {
                dialog.querySelector('[role="tab"]')?.click();
            }
            openers.set(dialog, trigger);
            dialog.showModal();
        });

        // Progressive enhancement: the button is hidden in the HTML and only
        // shown once the dialog is ready to use.
        trigger.hidden = false;
    });

    document.querySelectorAll("dialog").forEach((dialog) => {
        dialog.addEventListener("close", () => openers.get(dialog)?.focus({ preventScroll: true }));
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
