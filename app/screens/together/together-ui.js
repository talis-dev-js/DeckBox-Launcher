/* TOGETHER-002 · окно «Вместе»: геймпады, игры на компанию, переход в магазин. */

window.DeckTogether = (() => {
    const st = { key: "", items: [], installed: [], loading: false, error: "", req: 0 };

    function padList() {
        return typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    }

    let lastCount = togetherCount(padList());

    function isOpen() {
        return Boolean(document.getElementById("tgRoot"));
    }

    function priceHtml(game, have) {
        let out = "";

        if (have) out += `<span class="tg-badge">Установлена</span>`;

        if (game.isFree && !(game.discount > 0)) {
            out += `<span class="tg-price free">Бесплатно</span>`;
        } else if (game.price) {
            out += `<span class="tg-price">${esc(game.price)}</span>`;
        }

        return out;
    }

    function statusHtml(text) {
        return `<p class="tg-status">${icon("info")}<span>${esc(text)}</span></p>`;
    }

    function listHtml(n) {
        if (n < 2) return "";
        if (st.loading) return statusHtml("Ищу игры…");
        if (st.error) return statusHtml(st.error);
        if (!st.items.length) return statusHtml("Игр не нашлось");

        const have = new Set(st.installed.map(Number));
        const note = togetherNote(n);
        const rows = st.items.map(game => option(
            "tg-game:" + Number(game.id),
            game.name,
            note,
            "gamepad-2",
            priceHtml(game, have.has(Number(game.id)))
        ));

        return `<div class="modal-options tg-list">${rows.join("")}</div>`;
    }

    function html() {
        const names = togetherNames(padList());
        const n = names.length;
        const ready = n >= 2 && !st.loading && !st.error && st.items.length > 0;
        const pads = n
            ? `<p class="tg-pads"><span>Геймпады:</span> <b>${names.map(name => esc(name)).join(" · ")}</b></p>`
            : "";

        return `
            <div id="tgRoot">
                <h2>${esc(togetherTitle(n))}</h2>
                <p class="tg-line">${esc(togetherLine(n))}</p>
                ${pads}
                <div class="actions">
                    ${ready ? button("tg-random", `${icon("sparkles")}<span>Случайная игра на нас</span>`, "primary") : ""}
                    ${button("tg-refresh", "<span>Обновить</span>", "secondary")}
                </div>
                ${listHtml(n)}
                <div class="actions tg-foot">
                    ${button("tg-close", "<span>Закрыть</span>", "secondary")}
                </div>
            </div>
        `;
    }

    function paint(keep) {
        const index = keep ? focusIndex : 0;

        modal(html());

        if (keep) setFocus(Math.min(index, Math.max(0, focusable().length - 1)));
    }

    async function load(force) {
        const n = togetherCount(padList());
        const q = togetherQuery(n);
        const key = q.category + ":" + q.tag;

        if (!q.category && !q.tag) {
            st.req++;
            st.key = "";
            st.items = [];
            st.loading = false;
            st.error = "";
            return;
        }

        if (!force && key === st.key && !st.error) return;

        const mine = ++st.req;

        st.key = key;
        st.loading = true;
        st.error = "";

        if (isOpen()) paint(true);

        try {
            if (!window.deck || typeof window.deck.steamBrowse !== "function") throw new Error("нет steamBrowse");

            const asked = [
                window.deck.steamBrowse({ category: q.category, tag: q.tag, limit: 24 }),
                typeof window.deck.steamInstalled === "function" ? window.deck.steamInstalled().catch(() => []) : []
            ];
            const [data, installed] = await Promise.all(asked);

            if (mine !== st.req) return;

            const list = data && Array.isArray(data.items) ? data.items : [];

            st.installed = Array.isArray(installed) ? installed.map(Number) : [];
            st.items = togetherSort(list.filter(game => game && Number(game.id) > 0 && game.name), st.installed);
        } catch {
            if (mine !== st.req) return;

            st.items = [];
            st.error = "Не удалось загрузить игры";
        }

        st.loading = false;

        if (isOpen()) paint(true);
        else repaintStore();
    }

    function show() {
        paint(false);
        load(false);
    }

    function go(arg) {
        const id = String(arg || "");

        if (!/^[0-9]{1,10}$/.test(id)) return;

        closeModal();
        open("store");

        if (view === "store" && window.DeckStore) window.DeckStore.handle("ds-game", id);
    }

    function random() {
        const own = st.items.filter(game => st.installed.includes(Number(game.id)));
        const game = togetherRandom(own.length ? own : st.items);

        if (game) go(game.id);
    }

    function handle(name, arg) {
        switch (name) {
            case "tg-open":
                show();
                break;
            case "tg-game":
                go(arg);
                break;
            case "tg-random":
                random();
                break;
            case "tg-refresh":
                paint(true);
                load(true);
                break;
            case "tg-close":
                closeModal();
                break;
        }
    }

    /* Chromium отдаёт геймпад только после нажатия кнопки, поэтому считаем по событиям. */
    function onPads() {
        setTimeout(() => {
            const now = togetherCount(padList());
            const message = togetherJoin(lastCount, now);
            const changed = now !== lastCount;

            lastCount = now;
            if (typeof updateIsland === "function") updateIsland();

            if (message && typeof notify === "function") notify(message);

            if (changed && isOpen()) {
                paint(false);
                load(false);
            }
            if (changed && !isOpen()) repaintStore();
        }, 300);
    }

    window.addEventListener("gamepadconnected", onPads);
    window.addEventListener("gamepaddisconnected", onPads);

    /* Постоянная метка острова: пока геймпадов два или больше. */
    function pulse() {
        const names = togetherNames(padList());

        if (names.length < 2) return null;

        const title = togetherTitle(names.length);

        return { type: "together", id: "pads" + names.length, title, detail: "", hint: title + ": " + names.join(", "), progress: 0, priority: 50, time: 0, pads: Math.min(4, names.length) };
    }

    /* Ряд для главной магазина. Загрузку запускает сам, при ошибке второй раз не пробует. */
    function shelf() {
        const n = togetherCount(padList());
        const q = togetherQuery(n);

        if (n < 2 || (!q.category && !q.tag)) return null;

        const key = q.category + ":" + q.tag;

        if (key !== st.key) {
            if (!st.loading) load(false);

            return null;
        }

        if (!st.items.length) return null;

        return { title: togetherShelfTitle(n), games: st.items.slice(0, 12) };
    }

    function repaintStore() {
        if (isOpen() || typeof view === "undefined" || view !== "store" || typeof render !== "function") return;

        render(false, true);
    }

    return { open: show, handle, pulse, shelf };
})();
