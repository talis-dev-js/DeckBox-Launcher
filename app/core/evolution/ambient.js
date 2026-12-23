
/* DECKBOX_AMBIENT_NATIVE_V2 */

(() => {
    "use strict";

    const E = window.DeckEvolution;

    if (!E) {
        console.error("[Ambient] Evolution Core unavailable");
        return;
    }

    const el = (tag, cls, text) => E.element(tag, cls, text);

    const defaults = {
        style: "minimal",
        position: 4,
        size: 100,
        weight: 400,
        format: 24,
        seconds: false,
        date: true,
        weekday: true,
        mascot: false,
        background: "system",
        dim: 0,
        motion: true,
        oled: true
    };

    const styles = [
        ["minimal", "Minimal"],
        ["modern", "Modern"],
        ["vertical", "Vertical"],
        ["analog", "Analog"],
        ["flip", "Flip Clock"],
        ["mochi", "Mewo"]
    ];

    const backgrounds = [
        ["system", "Системный"],
        ["wallpaper", "Текущие обои"],
        ["plain", "Однотонный"],
        ["atmosphere", "Атмосферный"],
        ["dark", "Затемнённый"],
        ["black", "OLED · Чёрный"]
    ];

    const positions = [
        "Слева вверху",
        "Сверху",
        "Справа вверху",
        "Слева",
        "По центру",
        "Справа",
        "Слева внизу",
        "Снизу",
        "Справа внизу"
    ];

    const pageNames = [
        "Основные",
        "Часы",
        "Оформление",
        "Экран"
    ];

    const values = {
        ambientMinutes: [1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120],
        style: styles.map(x => x[0]),
        position: positions.map((_, i) => i),
        size: [60, 75, 90, 100, 115, 130, 150],
        weight: [200, 300, 400, 500, 600, 700, 800],
        format: [24, 12],
        background: backgrounds.map(x => x[0]),
        dim: [0, 10, 20, 30, 40, 50, 60, 70, 80]
    };

    const pages = [
        [
            ["ambient", "Режим ожидания"],
            ["ambientMinutes", "Включать через"],
            ["style", "Стиль часов"],
            ["position", "Положение"]
        ],
        [
            ["size", "Размер часов"],
            ["weight", "Толщина шрифта"],
            ["format", "Формат времени"],
            ["seconds", "Секунды"]
        ],
        [
            ["background", "Фон"],
            ["mascot", "Показывать Мяво"],
            ["date", "Дата"],
            ["weekday", "День недели"]
        ],
        [
            ["dim", "Затемнение"],
            ["oled", "Смещение · OLED"],
            ["motion", "Анимации"],
            ["reset", "Восстановить настройки"]
        ]
    ];

    let prefs = { ...defaults };
    const saved = E.read("ambientNativeV2", {});

    if (saved && typeof saved === "object") {
        for (const key of Object.keys(defaults)) {
            const value = saved[key];

            if (values[key]?.includes(value)) {
                prefs[key] = value;
            } else if (
                typeof defaults[key] === "boolean" &&
                typeof value === "boolean"
            ) {
                prefs[key] = value;
            }
        }
    }

    function get(key) {
        if (key === "ambient" || key === "ambientMinutes") {
            return E.settings[key];
        }

        return prefs[key];
    }

    function persist() {
        if (!E.write("ambientNativeV2", prefs)) {
            console.warn("[Ambient] Settings could not be saved");

            if (editor) {
                editor.note.textContent =
                    "Не удалось сохранить настройки";
            }
        }
    }

    function set(key, value) {
        if (key === "ambient" || key === "ambientMinutes") {
            E.configure(key, value);
        } else {
            prefs[key] = value;
            persist();
        }

        lastInput = performance.now();
    }

    function reset() {
        prefs = { ...defaults };

        E.configure("ambient", true);
        E.configure("ambientMinutes", 5);

        persist();
    }

    function label(key) {
        const v = get(key);

        if (key === "style") {
            return styles.find(x => x[0] === v)?.[1] || "Minimal";
        }

        if (key === "background") {
            return backgrounds.find(x => x[0] === v)?.[1] ||
                "Системный";
        }

        if (key === "position") return positions[v];
        if (key === "ambientMinutes") return `${v} мин`;
        if (key === "format") return `${v} ч`;

        if (key === "dim" || key === "size") {
            return `${v}%`;
        }

        if (key === "weight") {
            return ({
                200: "Тонкий",
                300: "Лёгкий",
                400: "Обычный",
                500: "Средний",
                600: "Полужирный",
                700: "Жирный",
                800: "Очень жирный"
            })[v];
        }

        if (key === "reset") return "Вернуть";

        return v ? "Вкл." : "Выкл.";
    }

    function cycle(key, dir) {
        const current = get(key);
        const list = values[key];

        if (list) {
            const index = list.indexOf(current);

            const next = index < 0
                ? 0
                : (index + dir + list.length) % list.length;

            set(key, list[next]);
        } else if (typeof current === "boolean") {
            set(key, !current);
        }
    }

    function motionAllowed() {
        return prefs.motion &&
            !document.body.classList.contains("reduced") &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    const pad2 = n => String(n).padStart(2, "0");

    let active = false;
    let previewing = false;
    let editor = null;
    let lastInput = performance.now();
    let padBlocked = false;
    let previousCommand = "";
    let nextRepeat = 0;
    let suppressedKey = "";
    let suppressClickUntil = 0;
    let sceneNumber = 0;

    function createScene() {
        const root = el("div", "av-scene");
        const wall = el("div", "av-wall");
        const picture = el("div", "av-picture");
        const shade = el("div", "av-shade");
        const area = el("div", "av-area");
        const group = el("div", "av-group");
        const time = el("div", "av-time");
        const date = el("div", "av-date");
        const cat = el("div", "av-cat");

        wall.append(
            el("div", "ambient ambient-a"),
            el("div", "ambient ambient-b")
        );

        group.append(cat, time, date);
        area.append(group);
        root.append(wall, picture, shade, area);

        return {
            root, wall, picture, shade, area,
            group, time, date, cat,
            token: ++sceneNumber,
            previous: "",
            style: "",
            minute: -1
        };
    }

    const scene = createScene();

    scene.root.id = "evoAmbient";
    scene.root.hidden = true;
    scene.root.setAttribute("aria-hidden", "true");

    const hint = el(
        "div",
        "av-hint",
        "Нажмите любую кнопку, чтобы вернуться"
    );

    scene.root.append(hint);
    document.body.append(scene.root);

    function renderMascot(s) {
        s.cat.replaceChildren();

        const enabled = prefs.mascot || prefs.style === "mochi";

        s.cat.hidden = !enabled;

        if (!enabled) return;

        try {
            const source =
                document.querySelector("#mascot .mochi");

            if (source) {
                s.cat.append(source.cloneNode(true));
            } else if (typeof mochi === "function") {
                s.cat.innerHTML = mochi();
            }

            const original = document.getElementById("mascot");

            s.cat.dataset.coat = original?.dataset.coat || "0";
            s.cat.dataset.behavior =
                original?.dataset.behavior || "0";

            const svg = s.cat.querySelector(".mochi");

            if (svg) {
                svg.classList.remove("happy");
                svg.classList.add("sleeping");
            }

            // Avoid duplicate SVG identifiers.
            const ids = new Map();

            for (const item of s.cat.querySelectorAll("[id]")) {
                const old = item.id;
                const next = `av-${s.token}-${old}`;

                ids.set(old, next);
                item.id = next;
            }

            for (const item of s.cat.querySelectorAll("*")) {
                for (const a of Array.from(item.attributes)) {
                    let value = a.value;

                    for (const [old, next] of ids) {
                        value = value.replaceAll(
                            `url(#${old})`,
                            `url(#${next})`
                        );

                        if (
                            (a.name === "href" ||
                             a.name === "xlink:href") &&
                            value === `#${old}`
                        ) {
                            value = `#${next}`;
                        }
                    }

                    if (value !== a.value) {
                        item.setAttribute(a.name, value);
                    }
                }
            }
        } catch (error) {
            console.warn("[Ambient] Mochi:", error);
            s.cat.hidden = true;
        }
    }

    function buildAnalog(s) {
        const face = el("div", "av-face");

        for (let i = 0; i < 60; i++) {
            const mark = el(
                "i",
                i % 5 === 0 ? "av-mark major" : "av-mark"
            );

            mark.style.transform = `rotate(${i * 6}deg)`;
            face.append(mark);
        }

        for (const n of [12, 3, 6, 9]) {
            const number = el("span", "av-number", String(n));
            number.dataset.n = String(n);
            face.append(number);
        }

        s.hourHand = el("i", "av-hand hour");
        s.minuteHand = el("i", "av-hand minute");
        s.secondHand = el("i", "av-hand second");

        face.append(
            s.hourHand,
            s.minuteHand,
            s.secondHand,
            el("i", "av-pin")
        );

        s.time.append(face);

        s.period = el("span", "av-period");
        s.time.append(s.period);
    }

    function buildTime(s) {
        s.time.replaceChildren();

        if (prefs.style === "analog") {
            buildAnalog(s);
            return;
        }

        s.hours = el("span", "av-hours");
        s.minutes = el("span", "av-minutes");
        s.separator = el("span", "av-separator", ":");
        s.seconds = el("span", "av-seconds");
        s.period = el("span", "av-period");

        s.time.append(
            s.hours,
            s.separator,
            s.minutes,
            s.seconds,
            s.period
        );
    }

    function updateUnit(node, value, flip) {
        if (node.textContent === value) return;

        const old = node.textContent;
        node.textContent = value;

        if (flip && old && motionAllowed()) {
            node.animate(
                [
                    {
                        transform: "perspective(500px) rotateX(-75deg)",
                        opacity: .3
                    },
                    {
                        transform: "perspective(500px) rotateX(0deg)",
                        opacity: 1
                    }
                ],
                {
                    duration: 310,
                    easing: "cubic-bezier(.22,.8,.25,1)"
                }
            );
        }
    }

    function updateClock(s, force = false) {
        const now = new Date();

        const hour = now.getHours();
        const minute = now.getMinutes();
        const second = now.getSeconds();

        const stamp = [
            hour, minute,
            prefs.seconds ? second : 0,
            now.getDate(),
            now.getMonth()
        ].join(":");

        if (stamp === s.previous && !force) return;

        s.previous = stamp;

        const h = prefs.format === 12
            ? hour % 12 || 12
            : hour;

        if (prefs.style === "analog") {
            s.hourHand.style.transform =
                `rotate(${(hour % 12) * 30 + minute * .5}deg)`;

            s.minuteHand.style.transform =
                `rotate(${minute * 6 +
                    (prefs.seconds ? second * .1 : 0)}deg)`;

            s.secondHand.hidden = !prefs.seconds;

            s.secondHand.style.transform =
                `rotate(${second * 6}deg)`;
        } else {
            const flip = prefs.style === "flip";

            updateUnit(s.hours, pad2(h), flip);
            updateUnit(s.minutes, pad2(minute), flip);

            s.seconds.hidden = !prefs.seconds;

            if (prefs.seconds) {
                updateUnit(s.seconds, pad2(second), flip);
            }
        }

        s.period.hidden = prefs.format !== 12;
        s.period.textContent = hour < 12 ? "AM" : "PM";

        if (force || s.minute !== minute) {
            s.minute = minute;

            const parts = [];

            if (prefs.weekday) {
                parts.push(
                    now.toLocaleDateString(
                        "ru-RU",
                        { weekday: "long" }
                    )
                );
            }

            if (prefs.date) {
                parts.push(
                    now.toLocaleDateString(
                        "ru-RU",
                        { day: "numeric", month: "long" }
                    )
                );
            }

            const text = parts.join(", ");

            s.date.hidden = !text;

            s.date.textContent = text
                ? text[0].toUpperCase() + text.slice(1)
                : "";

            if (prefs.oled && s === scene) {
                const phase = Math.floor(Date.now() / 60000);

                const x = Math.sin(phase * 2.17) * 1.45;
                const y = Math.cos(phase * 1.71) * 1.45;

                s.group.style.setProperty("--dx", `${x}vw`);
                s.group.style.setProperty("--dy", `${y}vh`);
            } else {
                s.group.style.setProperty("--dx", "0px");
                s.group.style.setProperty("--dy", "0px");
            }
        }

        fitScene(s);
    }

    function fitScene(s) {
        if (!s.root.isConnected) return;

        const w = s.group.offsetWidth;
        const h = s.group.offsetHeight;

        if (!w || !h) return;

        const scale = Math.min(
            1,
            innerWidth * .83 / w,
            innerHeight * .75 / h
        );

        s.group.style.setProperty("--fit", String(scale));

        const x = ["left", "center", "right"][prefs.position % 3];

        const y = ["top", "center", "bottom"][
            Math.floor(prefs.position / 3)
        ];

        s.group.style.transformOrigin = `${x} ${y}`;
    }

    function wallpaper(s) {
        s.picture.style.backgroundImage = "";

        if (prefs.background !== "wallpaper") return;

        const candidates = [
            ...document.querySelectorAll(
                "#lhWallpaper .lh-bg-image"
            )
        ];

        const visible = candidates
            .map(node => ({
                node,
                css: getComputedStyle(node)
            }))
            .filter(item =>
                item.css.display !== "none" &&
                item.css.visibility !== "hidden" &&
                Number(item.css.opacity) > .1
            )
            .sort((a, b) =>
                Number(b.css.opacity) - Number(a.css.opacity)
            )[0];

        if (!visible) return;

        let image = visible.css.backgroundImage;

        if (
            (!image || image === "none") &&
            visible.node instanceof HTMLImageElement
        ) {
            const src = visible.node.currentSrc || visible.node.src;

            if (src) {
                image = `url(${JSON.stringify(src)})`;
            }
        }

        if (image && image !== "none") {
            s.picture.style.backgroundImage = image;
            s.root.classList.add("av-has-picture");
        }
    }

    function configureScene(s) {
        const r = s.root;

        r.dataset.style = prefs.style;
        r.dataset.bg = prefs.background;
        r.dataset.pos = String(prefs.position);

        r.classList.remove("av-has-picture");

        r.classList.toggle("av-still", !motionAllowed());

        r.style.setProperty("--av-size", prefs.size / 100);
        r.style.setProperty("--av-weight", prefs.weight);

        const place = ["flex-start", "center", "flex-end"];

        s.area.style.justifyContent = place[prefs.position % 3];
        s.area.style.alignItems =
            place[Math.floor(prefs.position / 3)];

        wallpaper(s);

        const picture = r.classList.contains("av-has-picture");

        const baseDim =
            prefs.background === "dark" ? .65 :
            picture ? .5 : 0;

        const dim = Math.min(
            .92,
            baseDim + prefs.dim / 100 * (1 - baseDim)
        );

        r.style.setProperty("--av-dim", dim);

        r.classList.toggle(
            "av-dark",
            dim >= .45 || prefs.background === "black"
        );

        s.previous = "";
        s.minute = -1;

        renderMascot(s);
        buildTime(s);
        updateClock(s, true);
    }

    function canStart(manual = false) {
        if (!E.available()) return false;
        if (window.deckMediaActive) return false;
        if (window.deckMediaBlockInput) return false;

        if (typeof busy !== "undefined" && busy) return false;

        if (
            typeof config !== "undefined" &&
            !config.configured
        ) return false;

        if (
            typeof keyboardActive !== "undefined" &&
            keyboardActive
        ) return false;

        if (!manual && !E.settings.ambient) return false;
        if (!manual && editor) return false;

        if (document.querySelector(
            "dialog[open], [aria-modal=true]:not(.hidden)"
        )) return false;

        if (document.activeElement?.matches(
            "input,textarea,select,[contenteditable=true]"
        )) return false;

        return true;
    }

    let hintTimer = 0;

    function enter(manual = false) {
        if (active || !canStart(manual)) return false;

        previewing = manual;
        active = true;

        scene.root.hidden = false;
        scene.root.setAttribute("aria-hidden", "false");

        configureScene(scene);

        scene.root.classList.add("active");

        document.body.classList.add("evo-ambient-active");

        hint.hidden = false;

        clearTimeout(hintTimer);

        hintTimer = setTimeout(() => {
            hint.hidden = true;
        }, 3500);

        E.emit("ambient", {
            active: true,
            preview: manual
        });

        return true;
    }

    function exit() {
        lastInput = performance.now();

        if (!active) return;

        active = false;
        previewing = false;

        clearTimeout(hintTimer);

        scene.root.classList.remove("active");
        scene.root.setAttribute("aria-hidden", "true");
        scene.root.hidden = true;

        document.body.classList.remove("evo-ambient-active");

        E.emit("ambient", { active: false });

        if (editor) refreshEditor();
    }

    function openEditor() {
        if (editor || active || !E.available()) return;

        const content = document.getElementById("content");
        const grid = content?.querySelector(".se-page, .settings-grid");

        if (!grid) {
            console.warn("[Ambient] Settings grid unavailable");
            return;
        }

        const panel = el("div", "av-editor");
        const list = el("div", "av-options");
        const side = el("div", "av-side");
        const preview = el("div", "av-preview");
        const note = el("div", "av-note");

        const miniature = createScene();

        const oldDisplay = grid.style.display;
        const oldFocus = document.activeElement;

        const returnIndex =
            typeof focusIndex !== "undefined" ? focusIndex : 0;

        grid.style.display = "none";

        preview.append(miniature.root);
        side.append(
            el("div", "av-caption", "Предпросмотр"),
            preview,
            note
        );

        panel.append(list, side);

        grid.before(panel);

        editor = {
            grid,
            panel,
            list,
            side,
            note,
            preview,
            miniature,
            oldDisplay,
            oldFocus,
            returnIndex,
            page: 0,
            row: 0,
            picker: false,
            originalPosition: prefs.position,
            resetConfirm: false
        };

        document.body.classList.add("av-editing");

        renderEditor();
    }

    function closeEditor() {
        if (!editor) return;

        const ed = editor;
        editor = null;

        ed.panel.remove();
        ed.grid.style.display = ed.oldDisplay;

        document.body.classList.remove("av-editing");

        if (ed.grid.isConnected) {
            if (typeof setFocus === "function") {
                setFocus(ed.returnIndex);
            } else {
                ed.oldFocus?.focus?.();
            }
        }

        lastInput = performance.now();
    }

    function scalePreview() {
        if (!editor) return;

        const box = editor.preview;

        box.style.aspectRatio = `${innerWidth}/${innerHeight}`;

        const scale = Math.min(
            box.clientWidth / innerWidth,
            box.clientHeight / innerHeight
        );

        if (scale > 0) {
            editor.miniature.root.style.transform =
                `scale(${scale})`;
        }

        fitScene(editor.miniature);
    }

    function refreshEditor() {
        if (!editor) return;

        configureScene(editor.miniature);

        requestAnimationFrame(scalePreview);
    }

    function editorButton(text, value, index, callback) {
        const b = el("button", "av-option");

        b.type = "button";
        b.tabIndex = -1;

        b.classList.toggle("focused", index === editor.row);

        b.append(
            el("span", "av-option-name", text),
            el("strong", "av-option-value", value)
        );

        b.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            if (!editor || active) return;

            editor.row = index;
            callback();
        });

        return b;
    }

    function renderPicker() {
        const ed = editor;

        const matrix = el("div", "av-matrix");

        for (let i = 0; i < 9; i++) {
            const b = el("button", "av-cell");

            b.type = "button";
            b.tabIndex = -1;

            b.classList.toggle(
                "focused",
                i === prefs.position
            );

            b.setAttribute("aria-label", positions[i]);

            b.append(el("i", "av-dot"));

            b.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();

                set("position", i);

                ed.picker = false;

                renderEditor();
            });

            matrix.append(b);
        }

        ed.list.append(
            el("h2", "av-heading", "Положение часов"),
            matrix,
            el("div", "av-position-label", positions[prefs.position])
        );

        ed.note.textContent =
            "Крестовина — перемещение · A — выбрать · B — отмена";
    }

    function renderEditor() {
        const ed = editor;

        if (!ed) return;

        ed.list.replaceChildren();

        if (ed.picker) {
            renderPicker();
            refreshEditor();
            return;
        }

        const head = el("div", "av-editor-head");

        head.append(
            el("h2", "av-heading", "Режим ожидания"),
            el(
                "span",
                "av-counter",
                `${ed.page + 1} / ${pages.length}`
            )
        );

        ed.list.append(head);

        ed.list.append(
            editorButton(
                "Раздел",
                `‹ ${pageNames[ed.page]} ›`,
                0,
                () => changePage(1)
            )
        );

        pages[ed.page].forEach(([key, title], i) => {
            const value =
                key === "reset" && ed.resetConfirm
                    ? "Подтвердить?"
                    : label(key);

            ed.list.append(
                editorButton(
                    title,
                    value,
                    i + 1,
                    () => editCommand("a")
                )
            );
        });

        const footer = el("div", "av-editor-footer");

        footer.append(
            editorButton(
                "Предпросмотр",
                "X",
                5,
                () => editCommand("x")
            ),
            editorButton(
                "Назад",
                "B",
                6,
                closeEditor
            )
        );

        ed.list.append(footer);

        ed.note.textContent =
            "LB / RB — разделы · ← → — изменить · A — выбрать";

        refreshEditor();
    }

    function changePage(dir) {
        if (!editor) return;

        editor.page =
            (editor.page + dir + pages.length) %
            pages.length;

        editor.resetConfirm = false;

        renderEditor();
    }

    function editCommand(cmd) {
        const ed = editor;

        if (!ed) return;

        lastInput = performance.now();

        if (ed.picker) {
            let p = prefs.position;

            if (cmd === "up" && p >= 3) p -= 3;
            if (cmd === "down" && p <= 5) p += 3;
            if (cmd === "left" && p % 3 > 0) p--;
            if (cmd === "right" && p % 3 < 2) p++;

            if (cmd === "a") {
                ed.picker = false;
            } else if (cmd === "b") {
                p = ed.originalPosition;
                ed.picker = false;
            }

            set("position", p);

            renderEditor();
            return;
        }

        if (cmd === "b") {
            if (ed.resetConfirm) {
                ed.resetConfirm = false;
                renderEditor();
            } else {
                closeEditor();
            }

            return;
        }

        if (cmd === "x") {
            enter(true);
            return;
        }

        if (cmd === "lb" || cmd === "rb") {
            changePage(cmd === "lb" ? -1 : 1);
            return;
        }

        if (cmd === "up" || cmd === "down") {
            ed.row = (ed.row + (cmd === "up" ? -1 : 1) + 7) % 7;

            ed.resetConfirm = false;

            renderEditor();
            return;
        }

        if (!["left", "right", "a"].includes(cmd)) return;

        const dir = cmd === "left" ? -1 : 1;

        if (ed.row === 0) {
            changePage(dir);
            return;
        }

        if (ed.row >= 5) {
            if (cmd === "a") {
                if (ed.row === 5) enter(true);
                else closeEditor();
            } else {
                ed.row = ed.row === 5 ? 6 : 5;
                renderEditor();
            }

            return;
        }

        const key = pages[ed.page][ed.row - 1][0];

        if (key === "position" && cmd === "a") {
            ed.picker = true;
            ed.originalPosition = prefs.position;
        } else if (key === "reset") {
            if (cmd !== "a") return;

            if (ed.resetConfirm) {
                reset();
                ed.resetConfirm = false;
            } else {
                ed.resetConfirm = true;
            }
        } else {
            cycle(key, dir);
        }

        renderEditor();
    }

    function padCommand(pad, threshold) {
        if (!pad) return "";

        const down = i => Boolean(pad.buttons[i]?.pressed);

        if (down(1)) return "b";
        if (down(0)) return "a";
        if (down(2)) return "x";
        if (down(4)) return "lb";
        if (down(5)) return "rb";

        if (down(12)) return "up";
        if (down(13)) return "down";
        if (down(14)) return "left";
        if (down(15)) return "right";

        const x = pad.axes[0] || 0;
        const y = pad.axes[1] || 0;

        if (Math.max(Math.abs(x), Math.abs(y)) > threshold) {
            return Math.abs(x) > Math.abs(y)
                ? x > 0 ? "right" : "left"
                : y > 0 ? "down" : "up";
        }

        return "";
    }

    function consumePads(pads) {
        if (!document.hasFocus() || document.hidden) {
            previousCommand = "";
            return false;
        }

        const threshold = typeof config !== "undefined"
            ? Math.max(.15, Number(config.deadzone) / 100 || .45)
            : .45;

        let input = false;
        let command = "";

        for (const pad of pads) {
            if (!pad?.connected) continue;

            const buttons = pad.buttons.some(b => b.pressed);

            const axes = pad.axes.some((v, i) =>
                i < 4 &&
                Math.abs(v) > (i >= 2 ? .25 : threshold)
            );

            if (buttons || axes) {
                input = true;

                if (!command) {
                    command = padCommand(pad, threshold);
                }
            }
        }

        if (input) lastInput = performance.now();

        if (padBlocked) {
            if (!input) {
                padBlocked = false;
                previousCommand = "";
            }

            return true;
        }

        if (active) {
            if (input) {
                padBlocked = true;
                exit();
            }

            return true;
        }

        if (!editor) {
            previousCommand = "";
            return false;
        }

        if (!editor.panel.isConnected) {
            closeEditor();
            return false;
        }

        const now = performance.now();

        if (!command) {
            previousCommand = "";
            return true;
        }

        const repeatable = [
            "up", "down", "left", "right"
        ].includes(command);

        if (
            command !== previousCommand ||
            (repeatable && now >= nextRepeat)
        ) {
            const first = command !== previousCommand;

            previousCommand = command;

            nextRepeat = now + (first ? 370 : 165);

            editCommand(command);

            if (active || !editor) {
                padBlocked = true;
            }
        }

        return true;
    }

    function stop(event) {
        if (event.cancelable) event.preventDefault();
        event.stopImmediatePropagation();
    }

    window.addEventListener("keydown", event => {
        lastInput = performance.now();

        if (event.code === suppressedKey) {
            stop(event);
            return;
        }

        if (active) {
            suppressedKey = event.code;
            stop(event);
            exit();
            return;
        }

        if (event.ctrlKey && event.key === "F9") {
            stop(event);

            if (!event.repeat && enter(true)) {
                suppressedKey = event.code;
            }

            return;
        }

        if (!editor) return;

        const map = {
            ArrowUp: "up",
            ArrowDown: "down",
            ArrowLeft: "left",
            ArrowRight: "right",
            Enter: "a",
            " ": "a",
            Escape: "b",
            Backspace: "b",
            PageUp: "lb",
            PageDown: "rb",
            x: "x",
            X: "x"
        };

        const cmd = map[event.key];

        stop(event);

        if (!cmd) return;

        if (
            event.repeat &&
            !["up", "down", "left", "right"].includes(cmd)
        ) return;

        editCommand(cmd);

        if (active || !editor) {
            suppressedKey = event.code;
        }
    }, true);

    window.addEventListener("keyup", event => {
        if (event.code === suppressedKey) {
            suppressedKey = "";
            stop(event);
        } else if (active || editor) {
            stop(event);
        }
    }, true);

    for (const type of [
        "pointerdown", "touchstart", "wheel"
    ]) {
        window.addEventListener(type, event => {
            lastInput = performance.now();

            if (!active) return;

            stop(event);

            suppressClickUntil = performance.now() + 550;

            exit();
        }, { capture: true, passive: false });
    }

    for (const type of [
        "click", "dblclick", "contextmenu", "pointerup"
    ]) {
        window.addEventListener(type, event => {
            if (
                active ||
                performance.now() < suppressClickUntil
            ) {
                stop(event);

                if (active) exit();
            }
        }, true);
    }

    window.addEventListener("pointermove", event => {
        if (
            Math.abs(event.movementX) +
            Math.abs(event.movementY) > 2
        ) {
            lastInput = performance.now();

            if (active) {
                stop(event);
                exit();
            }
        }
    }, true);

    function interrupt() {
        suppressedKey = "";
        previousCommand = "";
        lastInput = performance.now();

        exit();
    }

    window.addEventListener("blur", interrupt);
    window.addEventListener("focus", interrupt);
    window.addEventListener("gamepadconnected", interrupt);
    window.addEventListener("gamepaddisconnected", interrupt);

    document.addEventListener("visibilitychange", interrupt);

    window.addEventListener("resize", () => {
        if (active) configureScene(scene);
        if (editor) refreshEditor();
    });

    E.on("settings", () => {
        if (!E.settings.ambient && !previewing) exit();
    });

    function tick() {
        if (editor && !editor.panel.isConnected) {
            closeEditor();
        }

        if (active) {
            if (!canStart(previewing)) {
                exit();
                return;
            }

            updateClock(scene);
            return;
        }

        if (editor) {
            lastInput = performance.now();

            if (!document.hidden) {
                updateClock(editor.miniature);
            }

            return;
        }

        if (!canStart()) {
            lastInput = performance.now();
            return;
        }

        const timeout = Math.max(
            1,
            Number(E.settings.ambientMinutes) || 5
        ) * 60000;

        if (performance.now() - lastInput >= timeout) {
            enter();
        }
    }

    setInterval(tick, 1000);

    E.ambient = {
        version: "2.0",
        enter: () => enter(false),
        preview: () => enter(true),
        exit,
        activity: exit,
        active: () => active,
        editing: () => Boolean(editor),
        openSettings: () => {
            padBlocked = true;
            openEditor();
        },
        consumePads,
        preferences: () => ({ ...prefs })
    };

    console.info(
        "[DeckBox] Ambient Mode 2.0 Native Edition loaded"
    );
})();
