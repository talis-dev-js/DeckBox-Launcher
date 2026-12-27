/* PREPARE-002 · экран «Подготавливаем DeckBox»: Мяво и автоматическая подготовка без вопросов. */
window.DeckPrepare = (() => {
    "use strict";

    const state = { data: null, timer: 0, token: 0 };
    const KNOWN = ["wait", "now", "ok", "fail", "skip"];
    const GLYPH = { wait: "", now: "", ok: "✓", fail: "✕", skip: "–" };

    function api() {
        return window.deck;
    }

    function valid(data) {
        return !!data && Array.isArray(data.steps);
    }

    function alive() {
        return !!(window.DeckGenesis && window.DeckGenesis.active() && document.getElementById("wzPrep"));
    }

    function mochiSvg() {
        let s = "";

        try {
            s = mochi("wz-mochi-svg");
        } catch (e) {
            s = "";
        }

        return s.replace("viewBox=\"0 0 32 22\"", "viewBox=\"1 3 29 17\"");
    }

    function btn(action, label, ico, cls) {
        return `<button class="wz-btn ${cls || ""}" data-action="${esc(action)}">` +
            `<span>${esc(label)}</span>${ico ? icon(ico) : ""}</button>`;
    }

    function stepRow(s) {
        const st = KNOWN.includes(s.state) ? s.state : "wait";
        const text = s.text ? `<span>${esc(s.text)}</span> ` : "";
        const detail = text || s.value ? `<small>${text}${esc(s.value || "")}</small>` : "";

        return `<li class="wz-step ${st}"><i class="wz-mark">${GLYPH[st]}</i>` +
            `<span class="wz-st"><b>${esc(s.title)}</b>${detail}</span></li>`;
    }

    function rows() {
        return state.data ? state.data.steps.map(stepRow).join("") : "";
    }

    function headline() {
        const d = state.data;

        if (!d) return "Это займёт немного времени.";

        if (d.done && d.ok && d.reboot) return "Готово. Нужна перезагрузка";
        if (d.done) return d.ok ? "Готово" : "Не всё удалось, подробности ниже.";

        const now = d.steps.find(s => s.state === "now");

        return now ? now.title : "Это займёт немного времени.";
    }

    function must() {
        return !(state.data && state.data.done && state.data.ok);
    }

    function note() {
        return must() ? `<p class="wz-must">Этот шаг обязателен: без компонентов DeckBox не заработает.</p>` : "";
    }

    function tail() {
        const d = state.data;

        if (d && d.done && !d.ok) return btn("gx:prep-retry", "Повторить", "", "");
        if (d && d.done) return btn("gx:next", "Продолжить", "arrow-right", "");

        return `<button class="wz-btn ghost" disabled><span>Идёт установка</span></button>`;
    }

    function screen() {
        return `<div class="wz-scene" id="wzPrep">` +
            `<div class="wz-mochi wz-big">${mochiSvg()}</div>` +
            `<div class="wz-copy"><h1>Подготавливаем DeckBox</h1><p id="wzPrepLine">${esc(headline())}</p></div>` +
            `<ul class="wz-steps" id="wzPrepSteps">${rows()}</ul>${note()}` +
            `<div class="wz-actions">${tail()}</div></div>`;
    }

    function patch() {
        const line = document.getElementById("wzPrepLine");
        const list = document.getElementById("wzPrepSteps");

        if (line) line.textContent = headline();
        if (list) list.innerHTML = rows();
    }

    function redraw() {
        if (alive()) window.DeckGenesis.render();
    }

    function settle(token) {
        redraw();

        if (state.data && state.data.ok) {
            setTimeout(() => {
                if (token === state.token && alive()) window.DeckGenesis.next();
            }, state.data.reboot ? 5000 : 1600);
        }
    }

    async function poll(token) {
        let data = null;

        try {
            data = await api().setupState();
        } catch (e) {
            data = null;
        }

        if (token !== state.token || !alive()) return;

        if (valid(data)) state.data = data;

        if (state.data && state.data.done) {
            settle(token);
            return;
        }

        patch();
        state.timer = setTimeout(() => poll(token), 800);
    }

    async function enter() {
        clearTimeout(state.timer);

        const token = ++state.token;

        state.data = null;

        let data = null;

        try {
            data = await api().setupRun();
        } catch (e) {
            data = null;
        }

        if (token !== state.token) return;

        if (!valid(data)) {
            state.data = {
                running: false,
                done: true,
                ok: false,
                steps: [{ id: "sys", title: "Определяем дистрибутив", state: "fail", text: "Не удалось проверить систему", value: "" }]
            };
            settle(token);
            return;
        }

        state.data = data;

        if (data.done) {
            settle(token);
            return;
        }

        patch();
        state.timer = setTimeout(() => poll(token), 800);
    }

    async function handle(name) {
        if (name !== "prep-retry") return;

        state.data = null;
        redraw();
        await enter();
    }

    function busy() {
        if (!document.getElementById("wzPrep")) return false;
        return must();
    }

    return { enter, screen, handle, busy };
})();
