/* BOOT_M3_001 · заставка: подписи этапов, зимняя шапка, вылет Мяво в остров */
(function () {
    "use strict";

    const STEPS = [
        [200, "Просыпаемся"],
        [800, "Подключаем геймпады"],
        [1450, "Читаем библиотеку"],
        [2100, "Почти готово"]
    ];
    const HAT_RED = "M24 2h4v1h-4ZM23 3h5v1h-5ZM22 4h8v2h-8Z";
    const HAT_WHITE = "M28 2h2v2h-2ZM21 6h9v2h-9Z";
    let timers = [];
    let finished = false;

    function tr(text) {
        try { return window.DeckI18n ? window.DeckI18n.t(text) : text; } catch { return text; }
    }

    function boot() { return document.getElementById("boot"); }

    function motionOff() {
        let animations = true;
        try { animations = config.animations !== false; } catch {}
        const media = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const body = document.body && document.body.classList.contains("reduced");
        return !animations || Boolean(media) || Boolean(body);
    }

    function caption(text) {
        const el = boot() && boot().querySelector("small");
        if (!el) return;
        el.textContent = tr(text);
        if (!motionOff() && el.animate) {
            el.animate(
                [{ opacity: .2, transform: "translateY(5px)" }, { opacity: .85, transform: "none" }],
                { duration: 260, easing: "ease-out" }
            );
        }
    }

    function addHat() {
        const el = boot();
        const svg = el && el.querySelector(".boot-mochi svg");
        if (!svg) return;
        const ns = "http://www.w3.org/2000/svg";
        [["boot-hat-red", HAT_RED], ["boot-hat-white", HAT_WHITE]].forEach(function (pair) {
            const p = document.createElementNS(ns, "path");
            p.setAttribute("class", pair[0]);
            p.setAttribute("d", pair[1]);
            svg.appendChild(p);
        });
    }

    function finish() {
        const el = boot();
        if (!el || finished) return 700;
        finished = true;
        timers.forEach(function (id) { clearTimeout(id); });
        timers = [];

        if (motionOff()) {
            el.classList.add("done");
            return 150;
        }

        caption("Готово");

        const mochiEl = el.querySelector(".boot-mochi");
        const mascot = document.getElementById("mascot");
        let box = mascot ? mascot.getBoundingClientRect() : null;
        if (!box || box.width < 4) {
            const trigger = document.getElementById("islandTrigger");
            box = trigger ? trigger.getBoundingClientRect() : null;
        }

        let result = 700;
        if (mochiEl && mochiEl.animate && box && box.width > 4) {
            const from = mochiEl.getBoundingClientRect();
            const scale = Math.max(.02, (box.width * .9) / from.width);
            const dx = box.left + box.width / 2 - (from.left + from.width / 2);
            const dy = box.top + box.height / 2 - (from.top + from.height / 2);
            const end = "translate(" + dx + "px, " + dy + "px) scale(" + scale + ")";
            el.classList.add("fly");
            mochiEl.animate([
                { transform: "none", opacity: 1 },
                { transform: "scale(1.06)", opacity: 1, offset: .18 },
                { transform: end, opacity: 1, offset: .88 },
                { transform: end, opacity: 0 }
            ], { duration: 760, easing: "cubic-bezier(.5, 0, .2, 1)", fill: "forwards" });
            result = 820;
        }
        el.classList.add("done");
        return result;
    }

    if (boot()) {
        addHat();
        STEPS.forEach(function (step) {
            timers.push(setTimeout(function () { caption(step[1]); }, step[0]));
        });
    }

    window.deckBoot = Object.freeze({ finish: finish, caption: caption });
})();
