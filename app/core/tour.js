/* TOUR-001 · экскурсия: Мяво показывает, что где находится */
(function () {
    "use strict";

    const STEPS = [
        {
            sel: "",
            title: "Привет, я Мяво!",
            text: "Сейчас быстро покажу, что где находится. Это займёт меньше минуты."
        },
        {
            sel: "#islandTrigger",
            round: true,
            title: "Остров",
            text: "Здесь уведомления, звук, сеть и питание. Он открывается клавишей Home или кнопкой ⌂ в подсказках внизу."
        },
        {
            sel: ".status",
            round: true,
            title: "Состояние",
            text: "Заряд батареи, сеть и подключённые геймпады. Если играет несколько человек, здесь загорятся точки."
        },
        {
            sel: "#tabs",
            round: true,
            title: "Разделы",
            text: "Главная, DeckStore, Библиотека, Приложения, Загрузки и Настройки. Переключай их кнопками LB и RB или клавишей E."
        },
        {
            sel: "#content",
            title: "Главный экран",
            text: "Двигайся крестовиной или стрелками. A открывает игру, X показывает действия, Y включает поиск."
        },
        {
            sel: "footer",
            title: "Подсказки",
            text: "Внизу всегда видно, что делает каждая кнопка в том месте, где ты находишься."
        },
        {
            sel: "",
            title: "Выход",
            text: "Чтобы выйти из DeckBox, удерживай Start + Select или нажми Ctrl+Q. Кнопка B из приложения не выходит. Экскурсию можно повторить в Настройках."
        }
    ];

    const LABELS = ["Назад", "Пропустить", "Дальше", "Готово"];

    let on = false;
    let index = 0;
    let root = null;
    let raf = 0;
    let placeTimer = 0;
    let startTimer = 0;
    let first = true;
    let prev = [];
    let prevStick = "";
    let padMode = false;

    const t = text => {
        try {
            const out = window.DeckI18n && window.DeckI18n.t
                ? window.DeckI18n.t(text)
                : text;

            return typeof out === "string" && out ? out : text;
        } catch (error) {
            return text;
        }
    };

    function el(tag, className, text) {
        const node = document.createElement(tag);

        if (className) node.className = className;
        if (text) node.textContent = text;

        return node;
    }

    function build() {
        root = el("div", "");
        root.id = "tour";
        root.setAttribute("role", "dialog");
        root.setAttribute("aria-modal", "true");

        const card = el("div", "tn-card tn-hidden");
        const body = el("div", "tn-body");

        body.append(el("h2", "tn-title"), el("p", "tn-text"));
        card.append(el("div", "tn-face"), body, el("div", "tn-foot"));
        root.append(el("div", "tn-hole tn-none"), card);

        root.addEventListener("mousedown", event => event.preventDefault());

        root.addEventListener("click", event => {
            const button = event.target.closest("[data-tn]");

            if (button) act(button.dataset.tn);
        });

        document.body.appendChild(root);
    }

    function updateCaps() {
        if (!root) return;

        root.querySelectorAll(".tn-k").forEach(key => {
            key.textContent = padMode ? key.dataset.pad : key.dataset.kb;
        });
    }

    function button(action, label, pad, keyboard, main) {
        const node = el("button", "tn-btn" + (main ? " main" : ""));
        const key = el("b", "tn-k");

        node.type = "button";
        node.tabIndex = -1;
        node.dataset.tn = action;
        key.dataset.pad = pad;
        key.dataset.kb = keyboard;

        node.append(key, el("span", "", t(label)));

        return node;
    }

    function fillFoot() {
        const foot = root.querySelector(".tn-foot");
        const dots = el("span", "tn-dots");
        const last = index === STEPS.length - 1;

        foot.textContent = "";

        STEPS.forEach((step, number) => {
            dots.appendChild(el("i", number === index ? "on" : ""));
        });

        foot.appendChild(dots);

        if (!last) foot.appendChild(button("skip", "Пропустить", "X", "Esc", false));
        if (index > 0) foot.appendChild(button("back", "Назад", "B", "←", false));

        foot.appendChild(
            button("next", last ? "Готово" : "Дальше", "A", "Enter", true)
        );

        updateCaps();
    }

    function fillFace() {
        const face = root.querySelector(".tn-face");
        const source = document.getElementById("mascot");

        face.textContent = "";

        if (source && source.outerHTML) {
            face.innerHTML = source.outerHTML;
        } else {
            face.textContent = "М";
        }
    }

    function place() {
        if (!on || !root) return;

        const step = STEPS[index];
        const hole = root.querySelector(".tn-hole");
        const card = root.querySelector(".tn-card");
        const W = window.innerWidth;
        const H = window.innerHeight;
        const gap = 18;
        const target = step.sel ? document.querySelector(step.sel) : null;

        let rect = null;

        if (target) {
            const box = target.getBoundingClientRect();

            if (box.width > 4 && box.height > 4) {
                rect = {
                    left: box.left - 8,
                    top: box.top - 8,
                    width: box.width + 16,
                    height: box.height + 16,
                    bottom: box.bottom + 8
                };
            }
        }

        if (rect) {
            hole.classList.remove("tn-none");
            hole.style.left = rect.left + "px";
            hole.style.top = rect.top + "px";
            hole.style.width = rect.width + "px";
            hole.style.height = rect.height + "px";
            hole.style.borderRadius = step.round ? "999px" : "1.4rem";
        } else {
            hole.classList.add("tn-none");
            hole.style.left = W / 2 + "px";
            hole.style.top = H / 2 + "px";
            hole.style.width = "0px";
            hole.style.height = "0px";
            hole.style.borderRadius = "1.4rem";
        }

        const cw = card.offsetWidth;
        const ch = card.offsetHeight;

        let top;
        let left;

        if (!rect) {
            top = (H - ch) / 2;
            left = (W - cw) / 2;
        } else if (H - rect.bottom >= ch + gap * 2) {
            top = rect.bottom + gap;
            left = rect.left + rect.width / 2 - cw / 2;
        } else if (rect.top >= ch + gap * 2) {
            top = rect.top - ch - gap;
            left = rect.left + rect.width / 2 - cw / 2;
        } else {
            top = H - ch - gap * 2;
            left = (W - cw) / 2;
        }

        left = Math.max(gap, Math.min(W - cw - gap, left));
        top = Math.max(gap, Math.min(H - ch - gap, top));

        card.style.left = left + "px";
        card.style.top = top + "px";
    }

    function show(number) {
        if (!on || !root) return;

        index = Math.max(0, Math.min(STEPS.length - 1, number));

        const step = STEPS[index];

        root.querySelector(".tn-title").textContent = t(step.title);
        root.querySelector(".tn-text").textContent = t(step.text);

        fillFace();
        fillFoot();

        root.querySelector(".tn-card").classList.remove("tn-hidden");

        place();

        clearTimeout(placeTimer);
        placeTimer = setTimeout(place, 450);
    }

    function act(name) {
        if (!on) return;

        if (name === "next") {
            if (index >= STEPS.length - 1) stop();
            else show(index + 1);
        } else if (name === "back") {
            if (index > 0) show(index - 1);
        } else if (name === "skip") {
            stop();
        }
    }

    function onKey(event) {
        if (!on) return;
        if (event.ctrlKey || event.altKey || event.metaKey) return;

        event.preventDefault();
        event.stopImmediatePropagation();

        if (padMode) {
            padMode = false;
            updateCaps();
        }

        if (event.repeat) return;

        const key = event.key;

        if (key === "Escape") act("skip");
        else if (key === "Enter" || key === " " || key === "ArrowRight" || key === "PageDown") act("next");
        else if (key === "ArrowLeft" || key === "Backspace" || key === "PageUp") act("back");
    }

    function poll() {
        if (!on) return;

        raf = requestAnimationFrame(poll);

        if (!document.hasFocus()) return;

        const pads = navigator.getGamepads
            ? Array.from(navigator.getGamepads())
            : [];

        const pad = pads.find(item => item && item.connected);

        if (!pad) {
            prev = [];
            prevStick = "";
            return;
        }

        const now = pad.buttons.map(item => Boolean(item && item.pressed));
        const axis = pad.axes[0] || 0;
        const stick = axis > .6 ? "right" : axis < -.6 ? "left" : "";

        if (first) {
            first = false;
            prev = now;
            prevStick = stick;
            return;
        }

        const edge = number => now[number] && !prev[number];

        const next = edge(0) || edge(15) || edge(5) ||
            (stick === "right" && prevStick !== "right");

        const back = edge(1) || edge(14) || edge(4) ||
            (stick === "left" && prevStick !== "left");

        const skip = edge(2);

        prev = now;
        prevStick = stick;

        if (!next && !back && !skip) return;

        if (!padMode) {
            padMode = true;
            updateCaps();
        }

        if (skip) act("skip");
        else if (next) act("next");
        else if (back) act("back");
    }

    function relang() {
        if (!on || !root) return;

        const card = root.querySelector(".tn-card");

        if (!card.classList.contains("tn-hidden")) show(index);
    }

    function start() {
        if (on) return;

        try {
            if (typeof closeIsland === "function") closeIsland();
            if (typeof closeModal === "function") closeModal();

            if (typeof view !== "undefined" && view !== "home") {
                historyStack = [];
                open("home", false);
            }
        } catch (error) {
            console.error(error);
        }

        on = true;
        index = 0;
        first = true;
        prev = [];
        prevStick = "";
        padMode = document.body.classList.contains("gamepad");

        build();
        place();

        window.addEventListener("keydown", onKey, true);
        window.addEventListener("resize", place);
        window.addEventListener("deck-lang", relang);
        document.addEventListener("deck-lang", relang);

        raf = requestAnimationFrame(poll);

        startTimer = setTimeout(() => show(0), 650);
    }

    function stop() {
        if (!on) return;

        on = false;

        cancelAnimationFrame(raf);
        clearTimeout(placeTimer);
        clearTimeout(startTimer);

        window.removeEventListener("keydown", onKey, true);
        window.removeEventListener("resize", place);
        window.removeEventListener("deck-lang", relang);
        document.removeEventListener("deck-lang", relang);

        if (root) root.remove();
        root = null;

        try {
            config.tourDone = true;
            save();

            window.deckMediaBlockInput = true;
            previousButtons = [];
            held = "";
            lastInput = Date.now();
        } catch (error) {
            console.error(error);
        }
    }

    function strings() {
        const out = LABELS.slice();

        STEPS.forEach(step => out.push(step.title, step.text));

        return out;
    }

    window.DeckTour = {
        start,
        stop,
        active: () => on,
        strings
    };
})();
