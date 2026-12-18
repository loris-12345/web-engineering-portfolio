export function initSafeSteps() {
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const icon = (name) => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
    const large = $("#bigmap");
    $("#kartenplatz").hidden = false;
    $(".note").hidden = false;
    $(".chooser").hidden = false;
    // Die Grundkarte ist lokal eingebettet. Ein Kartenpunkt entspricht hier rund 0,41 m.
    // Routen und Hinweise sind für die Demo vorbereitet. Es werden keine Daten abgefragt.
    const routes = [
        [
            [-110, 619],
            [-95, 622],
            [73, 629],
            [330, 625],
            [464, 628],
            [567, 623],
            [662, 611],
            [819, 587],
            [867, 578],
            [918, 562],
            [976, 541],
            [1082, 509],
            [1213, 461],
            [1325, 435],
            [1312, 417],
            [1347, 409],
            [1390, 408],
            [1445, 397],
            [1462, 391],
            [1483, 375],
            [1490, 367],
            [1520, 307],
            [1543, 275],
            [1554, 264],
            [1573, 251],
            [1589, 245],
            [1610, 243],
            [1672, 253],
            [1708, 327],
            [1714, 360],
            [1715, 402],
            [1711, 442],
            [1699, 488],
            [1688, 516],
            [1673, 550],
            [1647, 596],
            [1614, 636],
            [1592, 659],
            [1531, 713],
            [1369, 842],
            [1273, 914],
            [1219, 955],
            [1232, 977],
        ],
        [
            [-110, 619],
            [-119, 644],
            [-121, 654],
            [-116, 771],
            [-117, 809],
            [-117, 862],
            [85, 862],
            [122, 869],
            [172, 876],
            [321, 883],
            [320, 892],
            [318, 910],
            [323, 956],
            [322, 958],
            [282, 988],
            [265, 1006],
            [235, 1033],
            [216, 1057],
            [211, 1064],
            [204, 1074],
            [219, 1084],
            [243, 1088],
            [271, 1086],
            [342, 1082],
            [477, 1068],
            [707, 1051],
            [740, 1040],
            [770, 1038],
            [779, 1043],
            [781, 1047],
            [795, 1132],
            [816, 1126],
            [960, 1101],
            [1005, 1088],
            [1042, 1073],
            [1083, 1052],
            [1114, 1032],
            [1219, 955],
            [1232, 977],
        ],
    ];
    const meta = [
        {
            name: "Via Nydegg",
            minutes: 17,
            metres: 1170,
            points: [
                [
                    330,
                    625,
                    "crossing",
                    "Kramgasse",
                    "Hier liegt im Beispiel eine Querung. Auf diesem Abschnitt führt der Weg geradeaus durch die Altstadt.",
                ],
                [
                    918,
                    562,
                    "warning",
                    "Gerechtigkeitsgasse",
                    "In der Demo teilen sich Fussgänger und Lieferfahrzeuge am Morgen den Platz in der Gasse.",
                ],
                [
                    1699,
                    488,
                    "bridge",
                    "Nydeggbrücke",
                    "Der Weg führt unter der Brücke hindurch. Von hier geht es durch die Gerberngasse in die Matte.",
                ],
            ],
        },
        {
            name: "Via Fricktreppe",
            minutes: 13,
            metres: 850,
            points: [
                [
                    -117,
                    862,
                    "crossing",
                    "Herrengasse",
                    "Der direkte Weg führt über die Hotelgasse in die Herrengasse. Hier ist im Beispiel eine Strasse zu queren.",
                ],
                [
                    318,
                    910,
                    "steps",
                    "Fricktreppe",
                    "Über die Treppe geht es von der oberen Altstadt hinunter in die Matte. Wer diese Stufen meiden möchte, kann die Variante über die Nydegg vergleichen.",
                ],
                [
                    795,
                    1132,
                    "warning",
                    "Schifflaube",
                    "Der letzte Abschnitt führt an der Aare entlang. Im Beispiel wird der Weg hier schmaler.",
                ],
            ],
        },
    ];
    const start = [
        -110,
        619,
        "clock",
        "Zytglogge",
        "Beide Wege starten beim Berner Zeitglockenturm. An der Kramgasse trennen sie sich.",
    ];
    const finish = [
        1232,
        977,
        "school",
        "Schule Matte",
        "Beide Varianten enden an der Schule Matte. Im Beispiel ist der Weg über die Fricktreppe 320 Meter kürzer und dauert vier Minuten weniger.",
    ];
    const captions = [
        [504, 370, "Altstadt", 0, "district"],
        [541, 132, "Aare", 4, "river"],
        [744, 1337, "Aare", -4, "river"],
        [1895, 630, "Aare", -77, "river", 0.31],
        [-27, 1290, "Kirchenfeldbrücke", 82, "", 0.25],
        [492, 790, "Münster", 0, "", 0.28],
        [520, 945, "Plattform", -5, "park", 0.44],
        [1210, 296, "Postgasse", -10, "", 0.225],
        [620, 547, "Kramgasse", -2, "", 0.26],
        [1475, 618, "Nydegg", 0, "", 0.235],
        [1390, 1120, "Mühlenplatz", -20, "", 0.32],
        [473, 1158, "Badgasse", -4, "", 0.325],
        [919, 636, "Gerechtigkeitsgasse", -16, "", 0.51],
        [-479, 1049, "Bundesterrasse", 0, "", 0.19],
        [2105, 885, "Bärenpark", -67, "park", 0.26],
        [1700, -300, "Rosengarten", 0, "park", 0.19],
        [646, 1804, "Kirchenfeld", 0, "district"],
        [90, -350, "Altenberg", 0, "district"],
    ];
    const viewport = $(".viewport"),
        svg = $(".map-svg");
    const tiles = $(".tiles"),
        pins = $(".markers"),
        notice = $(".map-info");
    const statusLine = $("#status"),
        play = $("#play"),
        timeline = $(".timeline");
    const scrub = $("#scrub"),
        dot = $(".traveller");
    const groups = [0, 1].map((i) => $('[data-path="' + i + '"]'));
    const paths = groups.map((group, i) => {
        const line = routes[i].map(([x, y]) => x + 1540 + "," + (y + 1100)).join(" ");
        $$("path", group).forEach((path) => path.setAttribute("d", "M" + line));
        $(".target", group).addEventListener("click", () => choose(i));
        return $(".trace", group);
    });
    const lengths = paths.map((line) => line.getTotalLength());
    const labels = captions.map(([x, y, title, angle, kind, min = 0]) => {
        const el = document.createElement("span");
        el.textContent = title;
        el.className = kind || "";
        el.style.transform = "translate(-50%,-50%) rotate(" + angle + "deg)";
        $(".labels").append(el);
        return { el, x, y, min };
    });
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let active = 0,
        markers = [],
        selected = -1;
    let width = 0,
        height = 0,
        cx = 0,
        cy = 0,
        zoom = 1,
        base = 1,
        scale = 1;
    let progress = 0,
        running = false,
        frame = 0,
        stamp = 0,
        lastSecond = -1;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const screen = (x, y) => [(x - cx) * scale + width / 2, (y - cy) * scale + height / 2];
    const place = (el, x, y) => {
        const [px, py] = screen(x, y);
        el.style.left = px + "px";
        el.style.top = py + "px";
    };
    /* Labels are secondary to the two pins, route stops and playback controls.
       Measure once per map update, then hide only captions that lack room. */
    function fitCaptions() {
        const frame = viewport.getBoundingClientRect();
        const obstacles = [
            ...pins.querySelectorAll(".point, .pin span"),
            $(".map-controls"),
            $(".player"),
            $(".credits"),
        ].map((item) => item.getBoundingClientRect());
        const gap = 5;
        const visible = labels.filter(({ el }) => !el.hidden);
        const positions = visible.map(({ el }) => el.getBoundingClientRect());
        visible.forEach(({ el }, index) => {
            const box = positions[index];
            const overlaps = obstacles.some(
                (other) =>
                    box.left < other.right + gap &&
                    box.right > other.left - gap &&
                    box.top < other.bottom + gap &&
                    box.bottom > other.top - gap,
            );
            el.hidden =
                overlaps ||
                box.left < frame.left + gap ||
                box.right > frame.right - gap ||
                box.top < frame.top + gap ||
                box.bottom > frame.bottom - gap;
            if (!el.hidden) obstacles.push(box);
        });
    }

    function updateView() {
        scale = base * zoom;
        cx = clamp(cx, -1540 + width / (2 * scale), 3060 - width / (2 * scale));
        cy = clamp(cy, -1100 + height / (2 * scale), 2500 - height / (2 * scale));
        const [left, top] = screen(-1540, -1100);
        for (const layer of [tiles, svg]) {
            layer.style.width = 4600 * scale + "px";
            layer.style.height = 3600 * scale + "px";
            layer.style.transform = "translate(" + left + "px," + top + "px)";
        }
        for (const l of labels) {
            const [x, y] = screen(l.x, l.y);
            const margin = l.el.textContent.length * (l.el.classList.contains("district") ? 5 : 3);
            const nearControls = x > width - 60 - margin && y < 206;
            const nearPlayer = x < 185 + margin && y > height - 68;
            l.el.hidden =
                scale < l.min ||
                x < margin ||
                x > width - margin ||
                y < 12 ||
                y > height - 13 ||
                nearControls ||
                nearPlayer;
            if (!l.el.hidden) place(l.el, l.x, l.y);
        }
        markers.forEach(({ el, point }) => place(el, point[0], point[1]));
        fitCaptions();
        $("#minus").disabled = zoom <= 1.001;
        $("#plus").disabled = zoom >= 3.999;
        if (!dot.hidden) drawProgress();
    }
    function centre() {
        width = viewport.clientWidth;
        height = viewport.clientHeight;
        if (!width || !height) return;
        cx = width < 330 ? 930 : width < 540 ? 895 : 820;
        cy = width < 550 ? 680 : 682;
        zoom = 1;
        base = Math.max(width / 4600, height / 3600, Math.min(Math.max(width / 3000, 0.107), height / 1660));
        updateView();
    }
    function zoomTo(value, x = width / 2, y = height / 2) {
        const next = clamp(value, 1, 4);
        if (next === zoom) return;
        if (running) stop();
        dismiss();
        if (next === 1) {
            centre();
            return;
        }
        cx += (x - width / 2) * (1 / scale - 1 / (base * next));
        cy += (y - height / 2) * (1 / scale - 1 / (base * next));
        zoom = next;
        updateView();
    }
    $("#plus").onclick = () => zoomTo(zoom * 1.4);
    $("#minus").onclick = () => zoomTo(zoom / 1.4);
    $("#reset").onclick = () => {
        dismiss();
        centre();
        statusLine.textContent = "Karte zentriert.";
    };
    $(".note").addEventListener("click", () => viewport.focus({ preventScroll: true }));
    $("#expand").onclick = () => {
        stop();
        dismiss();
        $("#bigchooser").append($(".chooser"));
        $("#bigview").append($("#mapblock"));
        large.showModal();
        centre();
    };
    large.addEventListener("close", () => {
        stop();
        dismiss();
        $("#chooser-home").append($(".chooser"));
        $("#kartenplatz").append($("#mapblock"));
        centre();
        $("#expand").focus({ preventScroll: true });
    });
    large.addEventListener("cancel", (event) => {
        if (selected >= 0) {
            event.preventDefault();
            dismiss(true);
        }
    });

    // Alle Stationen sind echte Schaltflächen. Die Linien sind eine zusätzliche Auswahlmöglichkeit.
    function choose(i) {
        if (i === active && markers.length) {
            dismiss();
            centre();
            return;
        }
        stop();
        progress = 0;
        lastSecond = -1;
        timeline.hidden = true;
        dot.hidden = true;
        dismiss();
        active = i;
        playLabel();
        $$(".option").forEach((button, n) => button.setAttribute("aria-pressed", String(i === n)));
        groups.forEach((group, n) => group.classList.toggle("active", i === n));
        svg.append(groups[i]);
        markers = [start, ...meta[i].points, finish].map((point, index) => {
            const [, , kind, title] = point;
            const el = document.createElement("button");
            const pin = kind === "clock" || kind === "school";
            el.className = "point " + kind + (pin ? " pin" : "");
            el.type = "button";
            el.setAttribute("aria-label", title + " – Details");
            el.setAttribute("aria-expanded", "false");
            el.title = title;
            el.innerHTML =
                icon(kind) +
                (pin ? "<span>" + (kind === "clock" ? "Zytglogge" : "Schule Matte") + "</span>" : "");
            el.onclick = () => (selected === index ? dismiss() : showPoint(index));
            el.onfocus = () => {
                const [x, y] = screen(...point);
                if (x < 25 || x > width - 57 || y < 53 || y > height - 65) {
                    cx = point[0];
                    cy = point[1];
                    updateView();
                }
            };
            return { el, point };
        });
        pins.replaceChildren(...markers.map((marker) => marker.el));
        $(".stations").replaceChildren(
            ...meta[i].points.map(([, , kind, title], index) => {
                const button = document.createElement("button");
                button.innerHTML = icon(kind);
                button.append(title);
                button.setAttribute("aria-pressed", "false");
                button.onclick = () => (selected === index + 1 ? dismiss() : showPoint(index + 1));
                return button;
            }),
        );
        centre();
        const route = meta[i];
        statusLine.textContent = route.name + ", " + route.minutes + " Minuten, " + route.metres + " Meter.";
    }
    $$(".option").forEach((button) => (button.onclick = () => choose(+button.dataset.choice)));
    function stationState() {
        $$(".stations button").forEach((button, n) =>
            button.setAttribute("aria-pressed", String(selected === n + 1)),
        );
    }
    function dismiss(returnFocus = false) {
        if (selected < 0) return;
        const { el } = markers[selected];
        el.setAttribute("aria-expanded", "false");
        selected = -1;
        stationState();
        notice.hidden = true;
        if (returnFocus) el.focus({ preventScroll: true });
    }
    function showPoint(index, keyboard = false) {
        stop();
        dismiss();
        selected = index;
        stationState();
        const { point, el } = markers[index];
        const [x, y, , title, copy] = point;
        const [px, py] = screen(x, y);
        if (px < 31 || px > width - 57 || py < 60 || py > height - 68) {
            cx = x;
            cy = y;
            updateView();
        }
        $(".map-info strong").textContent = title;
        $(".map-info p").textContent = copy;
        $(".next").innerHTML = (index === markers.length - 1 ? "Zum Start" : "Nächster Punkt") + icon("right");
        el.setAttribute("aria-expanded", "true");
        notice.hidden = false;
        notice.scrollIntoView({ block: "nearest", behavior: "instant" });
        statusLine.textContent = title + ". " + copy;
        if (keyboard || el.matches(":focus-visible")) $(".dismiss").focus({ preventScroll: true });
    }
    $(".next").onclick = () => showPoint((selected + 1) % markers.length, true);
    $(".dismiss").onclick = () => dismiss(true);
    viewport.addEventListener("pointerdown", (event) => {
        if (!event.target.closest(".point")) dismiss();
    });
    document.addEventListener("keydown", (event) => {
        if (!document.querySelector(".project-dialog[open]") && event.key === "Escape" && selected >= 0) {
            event.preventDefault();
            dismiss(true);
        }
    });

    // Die Laufzeit wird für die Vorschau auf etwa eine Sekunde pro Gehminute verkürzt.
    function playLabel() {
        play.innerHTML = running
            ? icon("pause") + "Pause"
            : progress >= 1
              ? icon("replay") + "Nochmal"
              : progress > 0
                ? icon("play") + "Weiter"
                : icon("play") + "Route abspielen";
    }
    function stop() {
        running = false;
        cancelAnimationFrame(frame);
        playLabel();
    }
    function drawProgress() {
        const pt = paths[active].getPointAtLength(progress * lengths[active]);
        place(dot, pt.x - 1540, pt.y - 1100);
        const sec = Math.round(meta[active].minutes * 60 * progress);
        if (sec !== lastSecond) {
            lastSecond = sec;
            $("#elapsed").textContent =
                String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
            scrub.value = Math.round(progress * 1000);
            scrub.setAttribute(
                "aria-valuetext",
                Math.floor(sec / 60) + " Minuten, " + Math.round(progress * meta[active].metres) + " Meter",
            );
        }
    }
    function tick(now) {
        if (!running) return;
        const dt = Math.max(0, now - stamp);
        if (!reduced.matches || dt >= 250) {
            stamp = now;
            progress = Math.min(1, progress + dt / (1000 * meta[active].minutes));
            drawProgress();
        }
        if (progress >= 1) {
            stop();
            dot.hidden = true;
            showPoint(markers.length - 1);
            statusLine.textContent = "Angekommen. " + meta[active].minutes + " Minuten bis zur Schule.";
        } else frame = requestAnimationFrame(tick);
    }
    play.onclick = () => {
        if (running) {
            stop();
            return;
        }
        dismiss();
        if (progress >= 1) progress = 0;
        centre();
        running = true;
        dot.hidden = timeline.hidden = false;
        drawProgress();
        playLabel();
        stamp = performance.now();
        frame = requestAnimationFrame(tick);
    };
    scrub.addEventListener("input", () => {
        stop();
        dismiss();
        progress = Number(scrub.value) / 1000;
        dot.hidden = false;
        drawProgress();
        playLabel();
    });
    document.addEventListener("visibilitychange", () => {
        if (document.hidden && running) stop();
    });

    // Verschieben, Doppelklick, Pinch-Zoom und Tastatur. Normales Scrollen bleibt Seitenscrollen.
    let touches = new Map(),
        gesture = null,
        suppressClick = false;
    function touchState() {
        const p = [...touches.values()],
            a = p[0],
            b = p[1] || p[0];
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    }
    function local(event) {
        const box = viewport.getBoundingClientRect();
        return { x: event.clientX - box.left, y: event.clientY - box.top };
    }
    viewport.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || event.target.closest("button")) return;
        if (!touches.size) suppressClick = false;
        touches.set(event.pointerId, local(event));
        gesture = touchState();
    });
    viewport.addEventListener("pointermove", (event) => {
        if (!touches.has(event.pointerId)) return;
        touches.set(event.pointerId, local(event));
        const cur = touchState(),
            dx = cur.x - gesture.x,
            dy = cur.y - gesture.y;
        if (!suppressClick && Math.hypot(dx, dy) < 4 && Math.abs(cur.d - gesture.d) < 4) return;
        suppressClick = true;
        viewport.setPointerCapture(event.pointerId);
        viewport.classList.add("drag");
        if (running) stop();
        if (gesture.d && cur.d) zoomTo((zoom * cur.d) / gesture.d, cur.x, cur.y);
        cx -= dx / scale;
        cy -= dy / scale;
        updateView();
        gesture = cur;
    });
    function lift(event) {
        touches.delete(event.pointerId);
        if (!touches.size) viewport.classList.remove("drag");
        else gesture = touchState();
    }
    viewport.addEventListener("pointerup", lift);
    viewport.addEventListener("pointercancel", lift);
    viewport.addEventListener(
        "click",
        (event) => {
            if (suppressClick && event.detail && !event.target.closest("button")) {
                event.stopPropagation();
                suppressClick = false;
            }
        },
        true,
    );
    viewport.addEventListener("dblclick", (event) => {
        if (event.target.closest("button,.target")) return;
        const { x, y } = local(event);
        zoomTo(zoom * 1.6, x, y);
    });
    viewport.addEventListener(
        "wheel",
        (event) => {
            if (!event.ctrlKey && !large.open) return;
            event.preventDefault();
            const { x, y } = local(event);
            zoomTo(zoom * Math.exp(-event.deltaY * 0.004), x, y);
        },
        { passive: false },
    );
    viewport.onkeydown = (event) => {
        if (event.target !== viewport) return;
        const shift = 64 / scale;
        switch (event.key) {
            case "ArrowLeft":
                cx -= shift;
                break;
            case "ArrowRight":
                cx += shift;
                break;
            case "ArrowUp":
                cy -= shift;
                break;
            case "ArrowDown":
                cy += shift;
                break;
            case "+":
            case "=":
                zoomTo(zoom * 1.4);
                break;
            case "-":
                zoomTo(zoom / 1.4);
                break;
            case "Home":
                centre();
                break;
            default:
                return;
        }
        event.preventDefault();
        dismiss();
        updateView();
    };
    choose(0);
    new ResizeObserver(centre).observe(viewport);

    document.querySelectorAll("[data-dialog-open]").forEach((button) =>
        button.addEventListener("click", () => {
            stop();
            dismiss();
        }),
    );
}
