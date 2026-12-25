/* PREPARE-001 · экран «Подготавливаем» в мастере: проверка и установка Transmission и Steam.
   Подключается перед wizard.js. Мастер вызывает enter(), screen(), handle(), busy(). */
window.DeckPrepare = (() => {
    "use strict";

    const state = { data: null, ask: "", busy: "", note: "" };
    let token = 0;

    function api() {
        return window.deck;
    }

    function btn(action, label, ico, cls) {
        return `<button class="wz-btn ${cls || ""}" data-action="${esc(action)}">` +
            `<span>${esc(label)}</span>${ico ? icon(ico) : ""}</button>`;
    }

    function row(item) {
        const head = `<span class="wz-ico wz-letter">${esc(item.name.charAt(0))}</span>`;
        const text = `<span class="wz-txt"><b>${esc(item.name)}</b><small>${esc(item.note || item.why)}</small></span>`;

        let value = "";
        let live = false;

        if (item.installed) value = "Установлено";
        else if (state.busy === item.id) value = "Устанавливаем…";
        else if (!item.auto) value = "Вручную";
        else if (!state.busy) {
            value = "Установить";
            live = true;
        }

        if (live) {
            return `<button class="wz-row" data-action="gx:prep-ask:${esc(item.id)}">` +
                `${head}${text}<span class="wz-val">${value}</span></button>`;
        }

        return `<div class="wz-row wz-static">${head}${text}<span class="wz-val">${value}</span></div>`;
    }

    function confirm(item) {
        return `<div class="wz-confirm">` +
            `<b>Подтвердите установку</b>` +
            `<small>${esc(item.name)}</small>` +
            `<code class="wz-code">${esc(item.command)}</code>` +
            `<small>Система запросит пароль администратора.</small>` +
            `<div class="wz-actions">` +
            `<button class="wz-btn ghost" data-action="gx:prep-no" data-prep="no"><span>Не сейчас</span></button>` +
            btn("gx:prep-yes:" + item.id, "Установить", "", "") +
            `</div></div>`;
    }

    function screen() {
        const d = state.data;

        if (!d) {
            return `<div class="wz-scene" id="wzPrep">` +
                `<div class="wz-copy"><h1>Подготавливаем</h1><p>Смотрим, что уже есть в системе.</p></div>` +
                `<p class="wz-wait">Проверяем…</p>` +
                `<div class="wz-actions">${btn("gx:next", "Пропустить", "arrow-right", "ghost")}</div></div>`;
        }

        const sub = d.distro
            ? `<span>Система:</span> ${esc(d.distro)}`
            : `<span>Дистрибутив не определён</span>`;
        const todo = d.items.filter(i => !i.installed && i.auto).length;
        const ask = d.items.find(i => i.id === state.ask);

        let tail;

        if (state.busy) {
            tail = `<p class="wz-wait">Подтвердите пароль в окне системы. Это может занять несколько минут.</p>`;
        } else if (ask) {
            tail = confirm(ask);
        } else {
            tail = `<div class="wz-actions">` +
                btn("gx:next", todo ? "Пропустить" : "Продолжить", "arrow-right", "") +
                btn("gx:prep-refresh", "Проверить снова", "", "ghost") +
                `</div>`;
        }

        return `<div class="wz-scene" id="wzPrep">` +
            `<div class="wz-copy"><h1>Подготавливаем</h1><p>${sub}</p></div>` +
            `<div class="wz-list">${d.items.map(row).join("")}</div>` +
            (state.note ? `<p class="wz-err">${esc(state.note)}</p>` : "") +
            tail + `</div>`;
    }

    function redraw(focusSel) {
        if (!window.DeckGenesis || !window.DeckGenesis.active()) return;
        if (!document.getElementById("wzPrep")) return;

        window.DeckGenesis.render();

        if (focusSel) {
            const el = $("setup").querySelector(focusSel);
            const i = Array.from(focusable()).indexOf(el);

            if (i >= 0) setFocus(i);
        }
    }

    async function load() {
        const mine = ++token;
        let data = null;

        try {
            data = await api().setupStatus();
        } catch (e) {
            data = null;
        }

        if (mine !== token) return;

        if (!data || !Array.isArray(data.items)) {
            data = { family: null, distro: "", items: [] };
            state.note = "Не удалось проверить систему";
        }

        state.data = data;
        state.ask = "";
        redraw();
    }

    function enter() {
        state.data = null;
        state.ask = "";
        state.note = "";
        load();
    }

    async function install(item) {
        state.ask = "";
        state.note = "";
        state.busy = item.id;
        redraw();

        let result = null;

        try {
            result = await api().setupInstall(item.id);
        } catch (e) {
            result = null;
        }

        state.busy = "";

        if (!result || !result.ok) {
            state.note = String((result && result.error) || "Установка не удалась").slice(0, 400);
        }

        await load();
    }

    async function handle(name, key) {
        if (state.busy) return;

        if (name === "prep-no") {
            state.ask = "";
            redraw();
            return;
        }

        if (name === "prep-refresh") {
            state.note = "";
            state.data = null;
            redraw();
            await load();
            return;
        }

        const d = state.data;

        if (!d) return;

        const item = d.items.find(i => i.id === key);

        if (!item || item.installed || !item.auto) return;

        if (name === "prep-ask") {
            state.ask = item.id;
            state.note = "";
            redraw("[data-prep=no]");
            return;
        }

        if (name === "prep-yes" && state.ask === item.id) {
            await install(item);
        }
    }

    function busy() {
        return !!state.busy;
    }

    return { enter, screen, handle, busy };
})();
