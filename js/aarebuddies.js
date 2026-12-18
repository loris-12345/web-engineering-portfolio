/** The demo uses three fictional meetups already present in the HTML. */
export function initAareBuddies() {
    const buttons = document.querySelectorAll(".aare-options button");
    for (const button of buttons) {
        button.addEventListener("click", () => {
            for (const option of buttons) {
                const selected = button === option;
                option.setAttribute("aria-pressed", String(selected));
                document.getElementById(option.getAttribute("aria-controls")).hidden = !selected;
            }
        });
    }
}
