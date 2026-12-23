
(() => {
    "use strict";

    if (window.DeckEvolution) return;

    const bus = new EventTarget();

    const defaults = {
        background: true,
        notifications: true,
        achievements: true,
        ambient: true,
        ambientMinutes: 5,
        boot: true
    };

    function read(key, fallback) {
        try {
            const raw = localStorage.getItem("deckbox.evo." + key);
            return raw === null ? fallback : JSON.parse(raw);
        } catch {
            return fallback;
        }
    }

    function write(key, value) {
        try {
            localStorage.setItem(
                "deckbox.evo." + key,
                JSON.stringify(value)
            );
            return true;
        } catch {
            return false;
        }
    }

    const settings = {
        ...defaults,
        ...read("settings", {})
    };

    function setupActive() {
        const setup = document.getElementById("setup");

        return document.body.classList.contains("gx-running") ||
            Boolean(setup && !setup.classList.contains("hidden"));
    }

    function mediaActive() {
        return document.body.classList.contains("deck-media-open") ||
            Array.from(document.querySelectorAll("video, audio"))
                .some(el => !el.paused && !el.ended);
    }

    function islandActive() {
        return Boolean(
            document.getElementById("island")?.classList.contains("open")
        );
    }

    function available() {
        return !document.hidden &&
            document.hasFocus() &&
            !setupActive() &&
            !mediaActive() &&
            !islandActive() &&
            !document.body.classList.contains("evo-booting");
    }

    function on(name, callback) {
        bus.addEventListener(name, event => callback(event.detail));
    }

    function emit(name, detail = {}) {
        bus.dispatchEvent(new CustomEvent(name, { detail }));
    }

    function element(tag, className, text) {
        const node = document.createElement(tag);

        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;

        return node;
    }

    function configure(key, value) {
        if (!Object.hasOwn(defaults, key)) return;

        if (key === "ambientMinutes") {
            const n = Number(value);
            if (!Number.isFinite(n)) return;
            value = Math.max(1, Math.min(120, n));
        } else {
            value = Boolean(value);
        }

        settings[key] = value;
        write("settings", settings);
        emit("settings", settings);
    }

    window.DeckEvolution = {
        version: "1.0",
        settings,
        configure,
        read,
        write,
        emit,
        on,
        element,
        available,
        setupActive,
        mediaActive,
        islandActive
    };

    console.info("[DeckBox] Evolution Foundation 1.0 loaded");
})();
