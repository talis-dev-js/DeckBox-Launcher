/* WIZARD-050 · мастер первой настройки.
   Шаги: приветствие (один раз), язык, устройство, тема, вид и звук, Мяво, источник загрузок, подготовка, итог.
   API прежний: render, next, previous, restart, handle, active, move. */
window.DeckGenesis = (() => {
    "use strict";

    const version = "2.0.0";
    const routes = ["intro", "lang", "device", "theme", "feel", "mascot", "source", "prepare", "done"];
    const FIRST = 1;
    const GREETINGS = ["Привет", "Hello", "Привіт", "Hola", "Bonjour", "Hallo", "こんにちは"];
    const FINAL = "Добро пожаловать в DeckBox";
    const SELECTABLE = ["lang", "device", "theme", "source"];

    const devices = [
        ["tv", "Телевизор", "Играю с дивана", "tv"],
        ["monitor", "Монитор", "Сижу за столом", "monitor"],
        ["portable", "Портатив", "Небольшой экран", "gamepad-2"]
    ];

    const state = { started: false, preview: null, page: "", timers: [], langBusy: false, langAt: 0 };

    function current() {
        return routes[setupStep] || routes[0];
    }

    function active() {
        return !config.configured && !$("setup").classList.contains("hidden");
    }

    function keep() {
        config.genesisStep = setupStep;
        config.genesisVersion = version;
        save();
    }

    function motionOff() {
        const media = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const body = document.body && document.body.classList.contains("reduced");
        return Boolean(media) || Boolean(body) || config.animations === false;
    }

    function tr(text) {
        try { return window.DeckI18n ? window.DeckI18n.t(text) : text; } catch (e) { return text; }
    }

    /* ---------- первая анимация ---------- */

    function at(ms, fn) {
        state.timers.push(setTimeout(fn, ms));
    }

    function stopIntro() {
        state.timers.forEach(id => clearTimeout(id));
        state.timers = [];
    }

    function show(el, text) {
        el.textContent = text;
        if (el.animate) {
            el.animate(
                [{ opacity: 0, transform: "translateY(16px) scale(.96)" }, { opacity: 1, transform: "none" }],
                { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }
            );
        }
    }

    function startIntro(root) {
        const hello = root.querySelector("#wzHello");
        const start = root.querySelector("#wzStart");
        const mochiEl = root.querySelector(".wz-mochi .mochi");
        if (!hello || !start) return;

        const reveal = () => {
            hello.classList.add("wz-final");
            start.classList.add("wz-in");
            if (active() && current() === "intro") setFocus(0);
        };

        if (motionOff()) {
            hello.textContent = tr(FINAL);
            reveal();
            return;
        }

        if (mochiEl) mochiEl.classList.add("sleeping");
        at(900, () => { if (mochiEl) mochiEl.classList.remove("sleeping"); });
        GREETINGS.forEach((word, i) => at(1300 + i * 480, () => show(hello, word)));
        at(1300 + GREETINGS.length * 480 + 250, () => {
            show(hello, tr(FINAL));
            reveal();
        });
    }

    /* ---------- темы ---------- */

    function pretty(text) {
        return text.charAt(0).toUpperCase() + text.slice(1);
    }

    function themeSnapshot() {
        return {
            theme: config.theme,
            customHue: config.customHue,
            customSaturation: config.customSaturation,
            customLightness: config.customLightness,
            customDark: config.customDark
        };
    }

    function setPalette(id) {
        if (id.startsWith("extra-")) {
            const palette = extraPalettes[id.slice(6)];
            if (!palette) return;
            config.theme = 11;
            config.customHue = palette.hue;
            config.customSaturation = palette.saturation;
            config.customLightness = palette.lightness;
            config.customDark = palette.dark;
            return;
        }
        const index = Number(id);
        if (Number.isInteger(index) && index >= 0 && index < themes.length) {
            config.theme = index;
        }
    }

    function themeName() {
        if (config.theme === 11) {
            const match = Object.entries(extraPalettes).find(([key, p]) =>
                p.hue === config.customHue &&
                p.saturation === config.customSaturation &&
                p.lightness === config.customLightness &&
                p.dark === config.customDark
            );
            return match ? pretty(match[0]) : "Своя тема";
        }
        return themes[config.theme]?.name || "Своя тема";
    }

    function themeList() {
        const regular = themes.map((t, i) => ({
            id: String(i),
            name: t.name,
            bg: t.colors[0],
            fg: t.colors[3],
            a: t.colors[5],
            b: t.colors[4]
        }));
        const extras = Object.entries(extraPalettes).map(([key, p]) => {
            const c = l => `hsl(${p.hue} ${p.saturation}% ${l}%)`;
            return {
                id: "extra-" + key,
                name: pretty(key),
                bg: c(p.dark ? 12 : p.lightness),
                fg: c(p.dark ? 92 : 20),
                a: c(p.dark ? 72 : 48),
                b: c(p.dark ? 70 : 45)
            };
        });
        return [...regular, ...extras];
    }

    function previewTheme(id) {
        if (!active() || current() !== "theme") return;
        if (state.preview === id) return;

        const original = themeSnapshot();
        try {
            setPalette(id);
            applyTheme();
            state.preview = id;
        } finally {
            Object.assign(config, original);
        }

        const item = themeList().find(t => t.id === id);
        const cap = document.getElementById("wzThemeName");
        if (item && cap) cap.textContent = item.name;
    }

    function clearPreview() {
        if (state.preview !== null) {
            state.preview = null;
            applyTheme();
        }
        const cap = document.getElementById("wzThemeName");
        if (cap) cap.textContent = themeName();
    }

    /* ---------- разметка ---------- */

    function btn(action, label, ico, cls = "") {
        return `<button class="wz-btn ${cls}" data-action="${esc(action)}">` +
            `<span>${esc(label)}</span>${ico ? icon(ico) : ""}</button>`;
    }

    function mochiSvg() {
        let s = "";
        try { s = mochi("wz-mochi-svg"); } catch (e) { s = ""; }
        const q = String.fromCharCode(34);
        return s.replace("viewBox=" + q + "0 0 32 22" + q, "viewBox=" + q + "1 3 29 17" + q);
    }

    function copy(title, text) {
        return `<div class="wz-copy"><h1>${esc(title)}</h1><p>${esc(text)}</p></div>`;
    }

    function deviceCard(id, title, text, ico) {
        const sel = config.displayMode === id;
        return `<button class="wz-card ${sel ? "wz-sel" : ""}" data-action="gx:set:displayMode:${id}" aria-pressed="${sel}">` +
            `${icon(ico)}<b>${esc(title)}</b><span>${esc(text)}</span></button>`;
    }

    function rowToggle(key, title, text, ico) {
        return `<button class="wz-row" data-action="gx:toggle:${key}">` +
            `<span class="wz-ico">${icon(ico)}</span>` +
            `<span class="wz-txt"><b>${esc(title)}</b><small>${esc(text)}</small></span>` +
            `<span class="wz-switch ${config[key] ? "on" : ""}"><i></i></span></button>`;
    }

    function rowCycle(key, title, value, ico) {
        return `<button class="wz-row" data-action="gx:cat:${key}">` +
            `<span class="wz-ico">${icon(ico)}</span>` +
            `<span class="wz-txt"><b>${esc(title)}</b></span>` +
            `<span class="wz-val">${esc(value)}</span></button>`;
    }

    function themeChips() {
        const now = themeName();
        return themeList().map(t =>
            `<button class="wz-theme ${now === t.name ? "wz-sel" : ""}" ` +
            `data-action="gx:theme:${esc(t.id)}" data-gx-theme="${esc(t.id)}" aria-label="${esc(t.name)}">` +
            `<span class="wz-orb" style="background:${t.bg};color:${t.fg}">` +
            `<i style="background:${t.a}"></i><b style="background:${t.b}"></b></span>` +
            `<em>${esc(t.name)}</em></button>`
        ).join("");
    }

    function padLine() {
        const pad = Array.from(navigator.getGamepads?.() || []).find(Boolean);
        return pad
            ? `${icon("gamepad-2")}<b>Геймпад подключён</b><span>${esc(String(pad.id).slice(0, 48))}</span>`
            : `${icon("keyboard")}<b>Геймпад не найден</b><span>Можно управлять с клавиатуры</span>`;
    }

    function deviceName() {
        return (devices.find(d => d[0] === config.displayMode) || devices[0])[1];
    }

    const SCALES = [85, 90, 95, 100, 105, 110, 115];
    const FLIPS = ["sound", "vibration", "animations"];

    function langCodes() {
        const api = window.DeckI18n;
        if (!api) return ["ru"];
        const raw = api.list;
        let list = [];
        if (Array.isArray(raw)) {
            list = raw.map(x => typeof x === "string" ? x : (x && (x.code || x.id || x.lang)));
        } else if (raw && typeof raw === "object") {
            list = Object.keys(raw);
        }
        list = list.filter(x => typeof x === "string" && /^[a-z]{2,3}$/.test(x));
        return list.length ? list : ["ru", "en"];
    }

    function langName() {
        return window.DeckI18n ? window.DeckI18n.name(window.DeckI18n.lang()) : "Русский";
    }

    function langCard(code) {
        const sel = window.DeckI18n && window.DeckI18n.lang() === code;
        const name = window.DeckI18n ? window.DeckI18n.name(code) : code;
        return `<button class="wz-card ${sel ? "wz-sel" : ""}" data-action="gx:lang:${esc(code)}" aria-pressed="${Boolean(sel)}">` +
            `${icon("languages")}<b>${esc(name)}</b><span>${esc(code.toUpperCase())}</span></button>`;
    }

    function shapeText() {
        const value = config.appShape || "auto";
        try { return typeof shapeLabel === "function" ? shapeLabel(value) : String(value); } catch (e) { return String(value); }
    }

    function sourceName() {
        return config.downloadSource === "steam" ? "Steam" : "Торренты";
    }

    function rowOpt(key, title, value, ico) {
        return `<button class="wz-row" data-action="gx:opt:${key}">` +
            `<span class="wz-ico">${icon(ico)}</span>` +
            `<span class="wz-txt"><b>${esc(title)}</b></span>` +
            `<span class="wz-val">${esc(value)}</span></button>`;
    }

    function rowFlip(key, title, text, ico) {
        return `<button class="wz-row" data-action="gx:flip:${key}">` +
            `<span class="wz-ico">${icon(ico)}</span>` +
            `<span class="wz-txt"><b>${esc(title)}</b><small>${esc(text)}</small></span>` +
            `<span class="wz-switch ${config[key] ? "on" : ""}"><i></i></span></button>`;
    }

    function sourceCard(id, title, text, ico) {
        const sel = (config.downloadSource === "steam" ? "steam" : "torrent") === id;

        return `<button class="wz-card ${sel ? "wz-sel" : ""}" data-action="gx:pick:downloadSource:${id}" aria-pressed="${sel}">` +
            `${icon(ico)}<b>${esc(title)}</b><span>${esc(text)}</span></button>`;
    }

    const screens = {
        intro() {
            return `<div class="wz-intro">
                <div class="wz-mochi wz-big">${mochiSvg()}</div>
                <div class="wz-hello" id="wzHello"></div>
                <div class="wz-actions wz-late" id="wzStart">${btn("gx:next", "Начать", "arrow-right")}</div>
            </div>`;
        },

        lang() {
            return `<div class="wz-scene">
                <div class="wz-copy"><h1>Language · Язык</h1></div>
                <div class="wz-cards wz-two">
                    ${langCodes().map(langCard).join("")}
                </div>
                <div class="wz-actions">${btn("gx:next", "Продолжить", "arrow-right")}</div>
            </div>`;
        },

        device() {
            return `<div class="wz-scene">
                ${copy("Как будешь играть?", "Выбери основное устройство.")}
                <div class="wz-cards">
                    ${devices.map(d => deviceCard(d[0], d[1], d[2], d[3])).join("")}
                </div>
                <div class="wz-pad" id="wzPad">${padLine()}</div>
                <div class="wz-actions">
                    ${btn("gx:next", "Продолжить", "arrow-right")}
                    ${btn("test-vibration", "Проверить вибрацию", "vibrate", "ghost")}
                </div>
            </div>`;
        },

        theme() {
            return `<div class="wz-scene wz-wide">
                ${copy("Выбери настроение", "Нажми на тему, чтобы применить её.")}
                <div class="wz-themes">${themeChips()}</div>
                <h2 class="wz-caption" id="wzThemeName">${esc(themeName())}</h2>
                <div class="wz-actions">${btn("gx:next", "Продолжить", "arrow-right")}</div>
            </div>`;
        },

        feel() {
            return `<div class="wz-split">
                <div class="wz-side">
                    <div class="wz-mochi">${mochiSvg()}</div>
                    ${copy("Вид и звук", "Подгони DeckBox под свой экран.")}
                </div>
                <div class="wz-side">
                    <div class="wz-list">
                        ${rowOpt("scale", "Масштаб", String(config.scale || 100) + "%", "monitor")}
                        ${rowOpt("shape", "Форма плиток", shapeText(), "palette")}
                        ${rowFlip("animations", "Анимации", "Плавные переходы и живой Мяво", "sparkles")}
                        ${rowFlip("sound", "Звуки интерфейса", "Щелчки при навигации", "volume-2")}
                        ${rowFlip("vibration", "Вибрация геймпада", "Отклик на нажатия", "vibrate")}
                    </div>
                    <div class="wz-actions">${btn("gx:next", "Продолжить", "arrow-right")}</div>
                </div>
            </div>`;
        },

        mascot() {
            return `<div class="wz-split">
                <div class="wz-side">
                    <div class="wz-mochi">${mochiSvg()}</div>
                    ${copy("Это Мяво", "Живёт в динамическом острове.")}
                </div>
                <div class="wz-side">
                    <div class="wz-list">
                        ${rowToggle("mascot", "Показывать Мяво", "Помощник в динамическом острове", "cat")}
                        ${rowCycle("coat", "Расцветка", deckMascotLabel("coat"), "palette")}
                        ${rowCycle("behavior", "Поведение", deckMascotLabel("behavior"), "sparkles")}
                    </div>
                    <div class="wz-actions">${btn("gx:next", "Продолжить", "arrow-right")}</div>
                </div>
            </div>`;
        },

        source() {
            return `<div class="wz-scene">
                ${copy("Откуда качать игры?", "Это можно поменять в настройках.")}
                <div class="wz-cards">
                    ${sourceCard("steam", "Steam", "Каталог Steam, установка через клиент", "gamepad-2")}
                    ${sourceCard("torrent", "Торренты", "Свои magnet-ссылки на бесплатные игры", "download")}
                </div>
                <div class="wz-actions">${btn("gx:next", "Продолжить", "arrow-right")}</div>
            </div>`;
        },

        prepare() {
            return window.DeckPrepare ? DeckPrepare.screen() : "";
        },

        done() {
            return `<div class="wz-split">
                <div class="wz-side">
                    <div class="wz-mochi">${mochiSvg()}</div>
                    ${copy("Всё готово", "Устраивайся поудобнее.")}
                </div>
                <div class="wz-side">
                    <div class="wz-sum">
                        <div><span>Тема</span><strong>${esc(themeName())}</strong></div>
                        <div><span>Устройство</span><strong>${esc(deviceName())}</strong></div>
                        <div><span>Язык</span><strong>${esc(langName())}</strong></div>
                        <div><span>Загрузки</span><strong>${esc(sourceName())}</strong></div>
                        <div><span>Мяво</span><strong>${config.mascot ? esc(deckMascotLabel("coat")) : "Отключён"}</strong></div>
                    </div>
                    <div class="wz-actions">${btn("gx:finish", "На главный экран", "house")}</div>
                </div>
            </div>`;
        }
    };

    /* ---------- отрисовка и переходы ---------- */

    function render(index = 0) {
        const root = $("setup");

        stopIntro();

        if (!state.started) {
            state.started = true;
            const stored = Number(config.genesisStep);
            if (config.genesisVersion === version &&
                Number.isInteger(stored) && stored >= FIRST && stored < routes.length) {
                setupStep = stored;
            } else {
                setupStep = 0;
            }
        }

        setupStep = Math.max(0, Math.min(routes.length - 1, setupStep));

        clearPreview();

        const page = current();
        const changed = state.page !== page;
        state.page = page;

        if (changed && page === "prepare") window.DeckPrepare?.enter();

        root.classList.remove("hidden", "gx-native");
        root.classList.add("wz");
        document.body.classList.add("gx-running");

        const dots = page === "intro" ? "" : routes.slice(FIRST).map((n, i) => {
            const at = i + FIRST;
            return `<i class="${at < setupStep ? "done" : at === setupStep ? "now" : ""}"></i>`;
        }).join("");

        const bottom = page === "intro"
            ? `<div class="wz-bottom"><span></span><span></span><span></span></div>`
            : `<div class="wz-bottom">
                    ${setupStep > FIRST ? btn("gx:back", "Назад", "arrow-left", "ghost small") : "<span></span>"}
                    <div class="wz-hints"><span>Ⓐ Выбрать</span><span>Ⓑ Назад</span></div>
                    <span></span>
                </div>`;

        root.innerHTML = `
            <div class="wz-frame">
                <div class="wz-dots">${dots}</div>
                <div class="wz-stage ${changed ? "wz-enter" : ""}" id="wzStage">${screens[page]()}</div>
                ${bottom}
            </div>`;

        icons();
        if (typeof updateIsland === "function") updateIsland();

        if (changed && SELECTABLE.includes(page)) {
            const sel = root.querySelector(".wz-sel");
            if (sel) index = Math.max(0, Array.from(focusable()).indexOf(sel));
        }

        if (page === "intro") startIntro(root);

        setFocus(index);
        keep();
    }

    function next() {
        if (window.DeckPrepare?.busy()) return;
        clearPreview();
        setupStep = Math.min(routes.length - 1, setupStep + 1);
        render();
    }

    function previous() {
        if (window.DeckPrepare?.busy()) return;
        if (setupStep <= FIRST) return;
        clearPreview();
        setupStep = setupStep - 1;
        render();
    }

    function restart() {
        stopIntro();
        clearPreview();
        setupStep = 0;
        config.genesisStep = 0;
        state.started = false;
        state.page = "";
    }

    function finish() {
        if (window.DeckPrepare?.busy()) return;
        stopIntro();
        clearPreview();
        state.started = false;
        state.page = "";

        delete config.genesisStep;
        config.genesisVersion = version;

        document.body.classList.remove("gx-running");
        $("setup").classList.remove("wz");

        return action("setup-finish");
    }

    /* ---------- навигация геймпадом ---------- */

    function moveNative(direction) {
        const list = Array.from(focusable());
        if (!list.length) return;

        const source = list[focusIndex] || list[0];
        const a = source.getBoundingClientRect();
        const x = a.left + a.width / 2;
        const y = a.top + a.height / 2;

        const axes = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
        const axis = axes[direction];
        if (!axis) return;

        let best = -1;
        let bestScore = Infinity;

        list.forEach((element, index) => {
            if (element === source) return;
            const b = element.getBoundingClientRect();
            const dx = b.left + b.width / 2 - x;
            const dy = b.top + b.height / 2 - y;
            const forward = dx * axis[0] + dy * axis[1];
            if (forward < 3) return;
            const sideways = Math.abs(dx * axis[1] - dy * axis[0]);
            const score = forward + sideways * 2.6;
            if (score < bestScore) {
                bestScore = score;
                best = index;
            }
        });

        if (best < 0) {
            best = (direction === "right" || direction === "down")
                ? Math.min(list.length - 1, focusIndex + 1)
                : Math.max(0, focusIndex - 1);
        }

        setFocus(best);

        const target = list[best];
        if (target) {
            target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        }
    }

    /* ---------- действия ---------- */

    async function handle(value) {
        const [, name, key, id] = value.split(":");

        if (!active()) return;

        if (name.startsWith("prep-")) {
            await window.DeckPrepare?.handle(name, key);
            return;
        }

        const index = focusIndex;

        switch (name) {
            case "next":
                next();
                return;

            case "back":
                previous();
                return;

            case "finish":
                await finish();
                return;

            case "lang":
                if (!window.DeckI18n || typeof window.DeckI18n.set !== "function") return;
                if (!langCodes().includes(key)) return;
                state.langBusy = true;
                try { window.DeckI18n.set(key); } finally { state.langBusy = false; }
                break;

            case "theme":
                clearPreview();
                setPalette(key);
                applyTheme();
                break;

            case "opt":
                if (key === "scale") {
                    const at = SCALES.indexOf(Number(config.scale));
                    config.scale = SCALES[(at + 1) % SCALES.length];
                    applyTheme();
                    break;
                }
                if (key === "shape") {
                    if (typeof cycleShape !== "function") return;
                    cycleShape("appShape");
                    break;
                }
                return;

            case "flip":
                if (!FLIPS.includes(key)) return;
                config[key] = !config[key];
                applyTheme();
                break;

            case "pick":
                if (key !== "downloadSource") return;
                if (id !== "steam" && id !== "torrent") return;
                config.downloadSource = id;
                break;

            case "set":
                if (key !== "displayMode") return;
                if (!devices.some(d => d[0] === id)) return;
                config.displayMode = id;
                config.scale = id === "tv" ? 110 : id === "portable" ? 95 : 100;
                applyTheme();
                break;

            case "toggle":
                if (key !== "mascot") return;
                config.mascot = !config.mascot;
                applyTheme();
                break;

            case "cat":
                if (!["coat", "behavior"].includes(key)) return;
                deckMascotCycle(key);
                break;

            default:
                return;
        }

        keep();
        render(index);
    }

    function padRefresh() {
        if (!active() || current() !== "device") return;
        const el = document.getElementById("wzPad");
        if (el) {
            el.innerHTML = padLine();
            icons();
        }
    }

    window.addEventListener("gamepadconnected", padRefresh);
    window.addEventListener("gamepaddisconnected", padRefresh);

    /* смена языка снаружи (Ctrl+Shift+L и т.п.): перерисовываем мастер сразу */
    function onLang() {
        if (state.langBusy || !active()) return;
        const now = Date.now();
        if (now - state.langAt < 80) return;
        state.langAt = now;
        render(focusIndex);
    }

    document.addEventListener("deck-lang", onLang);
    window.addEventListener("deck-lang", onLang);

    return {
        render,
        next,
        previous,
        restart,
        handle,
        active,
        move: moveNative
    };
})();
