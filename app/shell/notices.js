/* NOTICE-001 · единые уведомления: карточка-желе у острова, история, центр, значок непрочитанных */
(function () {
    "use strict";

    const KEY = "deckui.notices.v1";
    const LIMIT = 30;
    const VIEWS = ["home", "store", "games", "apps", "downloads", "settings"];

    const WIFI = `<path d="M12 20h.01"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.859a10 10 0 0 1 14 0"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/>`;

    const ICONS = {
        info: `<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>`,
        ok: `<path d="M20 6 9 17l-5-5"/>`,
        error: `<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>`,
        download: `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>`,
        pad: `<rect x="2" y="7" width="20" height="10" rx="5"/><path d="M7 10v4"/><path d="M5 12h4"/><path d="M15 11h.01"/><path d="M18 13h.01"/>`,
        update: `<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>`,
        trophy: `<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>`,
        wifi: WIFI,
        offline: WIFI + `<path d="m2 2 20 20"/>`
    };

    const ICON_KINDS = {
        "🎮": "pad",
        "🏆": "trophy",
        "📡": "offline",
        "📶": "wifi"
    };

    /* мелкие подтверждения: короткая капля, без истории */
    const QUIET = [
        /^Запуск ·/, /^Оформление/, /^Цвет Мяво/, /^Поведение Мяво/,
        /^Управление восстановлено/, /^Статистика очищена/, /^История очищена/,
        /^Моя тема сохранена/, /^Проверка /, /^Добро пожаловать/
    ];

    let items = load();
    let seq = 0;
    let last = { title: "", time: 0, item: null };

    let card = null;
    let neck = null;
    let bg = null;
    let body = null;
    let ico = null;
    let titleEl = null;
    let textEl = null;
    let tag = null;
    let watching = false;

    let state = "hidden";
    let current = null;
    let timer = 0;
    let rise = -80;
    let anims = [];

    function tr(text) {
        try {
            const out = window.DeckI18n && window.DeckI18n.t
                ? window.DeckI18n.t(text)
                : text;

            return typeof out === "string" && out ? out : text;
        } catch (error) {
            return text;
        }
    }

    function mk(tagName, cls, text) {
        const node = document.createElement(tagName);

        if (cls) node.className = cls;
        if (text) node.textContent = text;

        return node;
    }

    function svg(kind) {
        const body = ICONS[kind] || ICONS.info;

        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` + body + `</svg>`;
    }

    function classify(message) {
        const text = String(message);
        let kind = "info";
        let go = "";

        if (/Не удалось|ошибк|Нужен запуск|не найден|не отвечает|недоступен|DeckBox: /i.test(text)) kind = "error";
        else if (/Загрузк|Загружено/.test(text)) { kind = "download"; go = "downloads"; }
        else if (/Геймпад/.test(text)) kind = "pad";
        else if (/Обновлен|Доступна|актуальны|Arch/.test(text)) kind = "update";
        else if (/Установлено|Удалено|охранен|восстановлен/.test(text)) kind = "ok";

        const quiet = kind !== "error" && QUIET.some(rule => rule.test(text));

        return { kind, go, quiet };
    }

    function two(value) {
        return value < 10 ? "0" + value : String(value);
    }

    function when(stamp) {
        const d = new Date(stamp);
        const now = new Date();
        const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
        const diff = Math.round((day(now) - day(d)) / 86400000);

        if (diff <= 0) return two(d.getHours()) + ":" + two(d.getMinutes());
        if (diff === 1) return tr("Вчера");

        return two(d.getDate()) + "." + two(d.getMonth() + 1);
    }

    function load() {
        try {
            const raw = JSON.parse(localStorage.getItem(KEY) || "[]");

            if (!Array.isArray(raw)) return [];

            return raw.slice(0, LIMIT).map(row => ({
                id: String((row && row.id) || ""),
                title: String((row && row.title) || "").slice(0, 160),
                text: String((row && row.text) || "").slice(0, 200),
                kind: row && ICONS[row.kind] ? row.kind : "info",
                go: row && VIEWS.includes(row.go) ? row.go : "",
                time: Number(row && row.time) || Date.now(),
                read: Boolean(row && row.read)
            })).filter(row => /^[a-z0-9]{1,30}$/.test(row.id) && row.title);
        } catch (error) {
            return [];
        }
    }

    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(items));
        } catch (error) {
            /* хранилище недоступно: история живёт до перезапуска */
        }
    }

    function nextId() {
        seq += 1;

        return "n" + seq.toString(36) + Date.now().toString(36);
    }

    function rem() {
        return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    }

    function speed() {
        try {
            if (typeof deckIslandSpeed === "function") {
                const value = deckIslandSpeed();

                if (value > 0.2 && value < 5) return value;
            }
        } catch (error) {
            /* скорость по умолчанию */
        }

        return 1;
    }

    function motion() {
        if (!card || typeof card.animate !== "function") return false;
        if (document.body.classList.contains("reduced")) return false;

        try {
            if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                return false;
            }
        } catch (error) {
            /* движение разрешено */
        }

        return true;
    }

    function px(value) {
        return Math.round(value * 10) / 10 + "px";
    }

    /* ── карточка ── */

    function ensureNode() {
        if (card) return;

        card = mk("div", "hidden");
        card.id = "ntCard";
        card.setAttribute("role", "status");
        card.setAttribute("aria-live", "polite");

        neck = mk("span", "nt-neck");
        bg = mk("span", "nt-bg");
        body = mk("span", "nt-body");
        ico = mk("span", "nt-ico");

        const copy = mk("span", "nt-copy");

        titleEl = mk("b", "nt-title");
        textEl = mk("span", "nt-text");

        copy.append(titleEl, textEl);
        body.append(ico, copy);
        card.append(neck, bg, body);
        document.body.appendChild(card);
    }

    function fill(view) {
        card.dataset.kind = view.kind;
        ico.innerHTML = svg(view.kind);
        titleEl.textContent = tr(view.title);
        textEl.textContent = view.text ? tr(view.text) : "";
        textEl.hidden = !view.text;
    }

    function layout() {
        const island = document.getElementById("island");
        const box = island ? island.getBoundingClientRect() : null;
        const unit = rem();
        const live = Boolean(box && box.width > 4 && box.height > 4);
        const top = live ? box.bottom + unit * 0.6 : unit;

        card.style.top = top + "px";
        card.classList.remove("hidden");

        const height = card.offsetHeight || unit * 4;

        rise = live
            ? box.top + box.height / 2 - top
            : -(top + height + unit * 0.5);
    }

    function stopAll() {
        anims.splice(0).forEach(item => {
            try { item.cancel(); } catch (error) { /* уже остановлена */ }
        });
    }

    function play(target, frames, ms, extra) {
        if (!target || typeof target.animate !== "function") return null;

        const item = target.animate(frames, Object.assign({ duration: ms, fill: "both" }, extra || {}));

        anims.push(item);

        return item;
    }

    function enter() {
        stopAll();
        layout();

        state = "in";

        const k = speed();
        const settle = () => { state = "idle"; };

        if (!motion()) {
            const fade = play(card, [{ opacity: 0 }, { opacity: 1 }], 200);

            if (fade) fade.onfinish = settle;
            else settle();

            return;
        }

        const e = "cubic-bezier(.3,.7,.3,1)";
        const ms = 840 * k;

        const main = play(card, [
            { offset: 0, opacity: 0, transform: "translateY(" + px(rise) + ")", easing: e },
            { offset: 0.1, opacity: 1, transform: "translateY(" + px(rise * 0.7) + ")", easing: e },
            { offset: 0.5, opacity: 1, transform: "translateY(1.1rem)", easing: e },
            { offset: 0.68, opacity: 1, transform: "translateY(-.22rem)", easing: e },
            { offset: 0.84, opacity: 1, transform: "translateY(.07rem)", easing: e },
            { offset: 1, opacity: 1, transform: "translateY(0)" }
        ], ms);

        play(bg, [
            { offset: 0, borderRadius: "3rem", transform: "scale(.32,.18)", easing: e },
            { offset: 0.5, borderRadius: "2.2rem", transform: "scale(.92,1.22)", easing: e },
            { offset: 0.68, borderRadius: "1.9rem", transform: "scale(1.09,.87)", easing: e },
            { offset: 0.84, borderRadius: "1.9rem", transform: "scale(.98,1.04)", easing: e },
            { offset: 1, borderRadius: "1.9rem", transform: "scale(1,1)" }
        ], ms);

        play(body, [
            { offset: 0, opacity: 0, transform: "translateY(.6rem)" },
            { offset: 0.42, opacity: 0, transform: "translateY(.6rem)" },
            { offset: 0.8, opacity: 1, transform: "translateY(0)" },
            { offset: 1, opacity: 1, transform: "translateY(0)" }
        ], ms, { easing: "ease-out" });

        play(neck, [
            { offset: 0, opacity: 1, transform: "scaleX(1) scaleY(1)" },
            { offset: 0.46, opacity: 1, transform: "scaleX(.55) scaleY(1.25)" },
            { offset: 0.66, opacity: 0, transform: "scaleX(.1) scaleY(.6)" },
            { offset: 1, opacity: 0, transform: "scaleX(.1) scaleY(.6)" }
        ], ms);

        if (main) main.onfinish = settle;
        else settle();
    }

    function swap() {
        stopAll();

        if (!motion()) return;

        const k = speed();

        play(bg, [
            { transform: "scale(1,1)" },
            { transform: "scale(1.06,.92)" },
            { transform: "scale(.98,1.04)" },
            { transform: "scale(1,1)" }
        ], 480 * k, { easing: "ease-out" });

        play(body, [
            { opacity: 0.1, transform: "translateY(.35rem)" },
            { opacity: 1, transform: "translateY(0)" }
        ], 280 * k, { easing: "ease-out" });
    }

    function hide() {
        clearTimeout(timer);

        if (!card || state === "hidden" || state === "out") return;

        stopAll();

        state = "out";

        const done = () => {
            state = "hidden";
            card.classList.add("hidden");
        };

        if (!motion()) {
            const fade = play(card, [{ opacity: 1 }, { opacity: 0 }], 180);

            if (fade) fade.onfinish = done;
            else done();

            return;
        }

        const k = speed();
        const ms = 540 * k;
        const e = "ease-in";

        const main = play(card, [
            { offset: 0, opacity: 1, transform: "translateY(0)", easing: e },
            { offset: 0.2, opacity: 1, transform: "translateY(.4rem)", easing: e },
            { offset: 0.78, opacity: 1, transform: "translateY(" + px(rise * 0.55) + ")", easing: e },
            { offset: 1, opacity: 0, transform: "translateY(" + px(rise) + ")" }
        ], ms);

        play(bg, [
            { offset: 0, transform: "scale(1,1)", easing: e },
            { offset: 0.2, transform: "scale(1.05,.93)", easing: e },
            { offset: 0.6, transform: "scale(.72,1.22)", easing: e },
            { offset: 1, transform: "scale(.34,.3)" }
        ], ms);

        play(body, [
            { offset: 0, opacity: 1 },
            { offset: 0.3, opacity: 0 },
            { offset: 1, opacity: 0 }
        ], ms);

        play(neck, [
            { offset: 0, opacity: 0, transform: "scaleX(.1) scaleY(.6)" },
            { offset: 0.4, opacity: 0, transform: "scaleX(.1) scaleY(.6)" },
            { offset: 0.72, opacity: 1, transform: "scaleX(.6) scaleY(1.2)" },
            { offset: 1, opacity: 1, transform: "scaleX(1) scaleY(1)" }
        ], ms);

        if (main) main.onfinish = done;
        else done();
    }

    function visible() {
        return state === "in" || state === "idle";
    }

    function popup(view) {
        try {
            if (!document.body) return false;

            ensureNode();

            if (visible() && current && !current.quiet && view.quiet) return true;

            current = view;
            fill(view);

            clearTimeout(timer);
            timer = setTimeout(hide, view.quiet ? 2600 : (view.kind === "error" ? 5200 : 3800));

            if (state === "in") return true;

            if (state === "idle") {
                swap();
                return true;
            }

            enter();

            return true;
        } catch (error) {
            console.error(error);
            return false;
        }
    }

    /* ── значок на острове ── */

    function unreadCount() {
        return items.filter(item => !item.read).length;
    }

    function badge() {
        try {
            if (!document.body) return;

            if (!tag) {
                tag = mk("span", "nt-badge hidden");
                tag.id = "ntBadge";
                document.body.appendChild(tag);
            }

            const island = document.getElementById("island");

            if (!watching && island) {
                watching = true;

                if (typeof ResizeObserver === "function") {
                    new ResizeObserver(badge).observe(island);
                }

                window.addEventListener("resize", badge);
            }

            const box = island ? island.getBoundingClientRect() : null;
            const count = unreadCount();
            const show = Boolean(
                count > 0 && box && box.width > 4 &&
                !island.classList.contains("open")
            );

            tag.classList.toggle("hidden", !show);

            if (!show) return;

            const unit = rem();

            tag.textContent = count > 9 ? "9+" : String(count);
            tag.style.left = (box.right - unit * 1.1) + "px";
            tag.style.top = (box.top - unit * 0.45) + "px";
        } catch (error) {
            console.error(error);
        }
    }

    /* ── вход ── */

    function muted() {
        return typeof deckCCQuiet === "function" && deckCCQuiet();
    }

    function cheer() {
        try {
            if (typeof feedback === "function") feedback("notify");

            const holder = document.getElementById("mascot");
            const face = holder && holder.querySelector(".mochi");

            if (face) {
                face.classList.add("happy");
                setTimeout(() => face.classList.remove("happy"), 1200);
            }
        } catch (error) {
            /* звук и мимика необязательны */
        }
    }

    function push(message, opts) {
        try {
            opts = opts || {};

            const title = String(message == null ? "" : message).trim().slice(0, 160);

            if (!title) return false;

            const auto = classify(title);
            const kind = ICONS[opts.kind] ? opts.kind : (ICON_KINDS[opts.icon] || auto.kind);
            const text = String(opts.text || "").trim().slice(0, 200);
            const quiet = typeof opts.quiet === "boolean" ? opts.quiet : auto.quiet;
            const go = VIEWS.includes(opts.go) ? opts.go : auto.go;
            const now = Date.now();

            if (last.title === title && now - last.time < 4000) {
                if (text && last.item && !last.item.text) {
                    last.item.text = text;
                    save();
                }

                if (text && visible() && current && current.title === title && !current.text) {
                    current.text = text;
                    fill(current);
                }

                return true;
            }

            let item = null;

            if (!quiet) {
                item = { id: nextId(), title, text, kind, go, time: now, read: false };
                items.unshift(item);
                items = items.slice(0, LIMIT);
                save();
            }

            last = { title, time: now, item };

            badge();

            if (muted()) return true;

            popup({ title, text, kind, quiet });

            if (!quiet) cheer();

            return true;
        } catch (error) {
            console.error(error);
            return false;
        }
    }

    function toastShort(message) {
        try {
            const title = String(message == null ? "" : message).trim().slice(0, 160);

            if (!title) return false;

            return popup({ title, text: "", kind: classify(title).kind, quiet: true });
        } catch (error) {
            console.error(error);
            return false;
        }
    }

    /* ── центр ── */

    /* ── центр: боковая панель ── */

    let panelFresh = new Set();
    let panelWatching = false;

    function noticeAgo(stamp) {
        const then = new Date(stamp).getTime();
        if (!(then > 0)) return "";
        const min = Math.max(0, Math.floor((Date.now() - then) / 60000));
        if (min < 1) return tr("только что");
        if (min < 60) return min + " " + tr("мин");
        const hours = Math.floor(min / 60);
        if (hours < 24 && new Date(then).toDateString() === new Date().toDateString()) {
            return hours + " " + tr("ч");
        }
        return when(stamp);
    }

    function panelOpen() {
        const m = document.getElementById("modal");
        const b = document.getElementById("modalBody");
        return Boolean(m && b && !m.classList.contains("hidden") && b.querySelector(".nt-panel"));
    }

    function panelSync() {
        const m = document.getElementById("modal");
        if (!m) return;
        const on = panelOpen();
        if (m.classList.contains("nt-side") !== on) m.classList.toggle("nt-side", on);
    }

    function panelWatch() {
        if (panelWatching) return;
        const m = document.getElementById("modal");
        const b = document.getElementById("modalBody");
        if (!m || !b) return;
        panelWatching = true;
        const observer = new MutationObserver(panelSync);
        observer.observe(m, { attributes: true, attributeFilter: ["class"] });
        observer.observe(b, { childList: true });
    }

    function row(item, fresh) {
        const inner =
            `<span class="nt-r-ico" data-kind="${item.kind}">${svg(item.kind)}</span>` +
            `<span class="nt-r-copy"><b>${esc(tr(item.title))}</b>` +
            (item.text ? `<small>${esc(tr(item.text))}</small>` : "") +
            `</span><em class="nt-r-time">${esc(noticeAgo(item.time))}</em>`;

        return button("nt-open:" + item.id, inner, "nt-row" + (fresh ? " fresh" : ""));
    }

    function panelHtml() {
        const head =
            `<header class="nt-head"><h2>${esc(tr("Уведомления"))}</h2>` +
            (items.length ? `<span class="nt-count">${items.length}</span>` : "") +
            `</header>`;

        let body;
        let keys;

        if (items.length) {
            body = `<div class="nt-list">` + items.map(item => row(item, panelFresh.has(item.id))).join("") + `</div>`;
            keys = [["A", "Открыть", "a"], ["X", "Удалить", "x"], ["Y", "Очистить", "y"], ["B", "Закрыть", "b"]];
        } else {
            body =
                `<div class="nt-empty"><span class="nt-r-ico" data-kind="ok">${svg("ok")}</span>` +
                `<b>${esc(tr("Тишина"))}</b><p>${esc(tr("Новых уведомлений нет"))}</p>` +
                button("close", "Закрыть", "primary") + `</div>`;
            keys = [["B", "Закрыть", "b"]];
        }

        const foot = `<footer class="nt-keys">` +
            keys.map(k => `<span class="nt-k"><b class="nt-kb ${k[2]}">${k[0]}</b>${esc(tr(k[1]))}</span>`).join("") +
            `</footer>`;

        return `<div class="nt-panel">` + head + body + foot + `</div>`;
    }

    function panelPaint(index) {
        const body = document.getElementById("modalBody");
        if (!body) return;
        const before = body.querySelector(".nt-list");
        const top = before ? before.scrollTop : 0;
        body.innerHTML = panelHtml();
        const after = body.querySelector(".nt-list");
        if (after) after.scrollTop = top;
        if (typeof setFocus === "function" && typeof focusable === "function") {
            setFocus(Math.max(0, Math.min(index || 0, focusable().length - 1)));
        }
    }

    function panelRemove() {
        if (!panelOpen()) return false;
        const at = focusIndex;
        const el = focusable()[at];
        const action = (el && el.dataset && el.dataset.action) || "";
        if (action.indexOf("nt-open:") !== 0) return false;
        const k = items.findIndex(item => item.id === action.slice(8));
        if (k < 0) return false;
        items.splice(k, 1);
        save();
        badge();
        panelPaint(at);
        return true;
    }

    function panelWipe() {
        if (!panelOpen()) return false;
        items.splice(0);
        save();
        badge();
        panelPaint(0);
        return true;
    }

    window.DeckNoticePanel = { open: panelOpen, remove: panelRemove, wipe: panelWipe };

    document.addEventListener("keydown", event => {
        if (event.key !== "Delete" || !panelOpen()) return;
        event.preventDefault();
        if (event.shiftKey) panelWipe(); else panelRemove();
    }, true);

    function center() {
        if (typeof modal !== "function" || typeof button !== "function") return false;

        if (panelOpen()) {
            panelPaint(focusIndex);
            return true;
        }

        panelFresh = new Set(items.filter(item => !item.read).map(item => item.id));
        items.forEach(item => { item.read = true; });
        save();
        badge();

        modal(panelHtml());
        panelWatch();
        panelSync();

        return true;
    }

    function pick(id) {
        const at = items.findIndex(item => item.id === id);

        if (at < 0) {
            center();
            return;
        }

        const item = items[at];

        items.splice(at, 1);
        save();
        badge();

        if (item.go && VIEWS.includes(item.go)) {
            try {
                if (typeof closeModal === "function") closeModal();
                open(item.go, true);
            } catch (error) {
                console.error(error);
            }

            return;
        }

        center();
    }

    function clear() {
        items = [];
        save();
        badge();
    }

    window.addEventListener("load", () => setTimeout(badge, 1200));

    window.DeckNotice = {
        push,
        toast: toastShort,
        center,
        pick,
        clear,
        hide,
        count: () => items.length,
        unread: unreadCount,
        classify,
        state: () => state
    };
})();
