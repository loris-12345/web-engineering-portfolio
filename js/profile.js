export function initProfile() {
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const icon = (name) => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
    const clock = new Intl.DateTimeFormat("de-CH", {
        timeZone: "Europe/Zurich",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    });
    const time = document.createElement("time");
    time.id = "zeit";
    function showTime() {
        const value = clock.format(new Date());
        time.dateTime = value;
        time.textContent = value + " Uhr";
    }
    showTime();
    $(".skyline .location").append(time);
    setInterval(showTime, 15000);
    // Die einzelnen Kompetenzbereiche lassen sich auch ohne JavaScript öffnen.
    const areas = $$("#skill-groups details");
    const bulk = $(".show-all");
    const allOpen = () => areas.every((section) => section.open);
    function updateSkills() {
        bulk.innerHTML = allOpen() ? "Alle schliessen " + icon("minus") : "Alle öffnen " + icon("plus");
    }
    areas.forEach((section) => section.addEventListener("toggle", updateSkills));
    bulk.addEventListener("click", () => {
        const open = !allOpen();
        areas.forEach((section) => (section.open = open));
        updateSkills();
    });
    bulk.hidden = false;
}
