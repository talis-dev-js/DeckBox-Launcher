/* DECK_CC_V3 · ISLAND-077: центр управления в острове (стиль Pixel).
   Имена функций сохранены: их вызывают actions.js, pulse.js, focus-nav.js, input-*.js. */
const deckCC = {
    status: null,
    volume: null,
    muted: false,
    brightness: null,
    pending: {},
    timers: {},
    busy: false,
    lastLight: 0,
    tick: 0
};

const DECK_PI_SVG = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 18 8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>'
};

function deckFormatSysStatus(info) {
    if (!info) return "Система готова";
    const parts = [];
    if (Number.isFinite(info.cpuUsage)) parts.push(`CPU ${info.cpuUsage}%`);
    if (info.memory > 0 && Number.isFinite(info.freeMemory)) {
        parts.push(`RAM ${Math.round((1 - info.freeMemory / info.memory) * 100)}%`);
    }
    if (Number.isFinite(info.cpuTemp)) {
        parts.push(`${info.cpuTemp}°C`);
    } else if (info.diskTotal > 0 && Number.isFinite(info.diskFree)) {
        parts.push(`Диск ${Math.round((1 - info.diskFree / info.diskTotal) * 100)}%`);
    }
    if (info.battery !== null && info.battery !== undefined && Number.isFinite(Number(info.battery))) {
        parts.push(`АКБ ${Number(info.battery)}%`);
    }
    return parts.join(" · ") || "Система готова";
}

function deckCCUptime(sec) {
    sec = Math.floor(sec || 0);
    const d = Math.floor(sec / 86400);
    const h = Math.floor(sec % 86400 / 3600);
    const m = Math.floor(sec % 3600 / 60);
    if (d) return `${d} д ${h} ч`;
    if (h) return `${h} ч ${m} мин`;
    return `${m} мин`;
}

function deckCCNetText(net) {
    if (!net) return "Нет данных";
    const types = { ethernet: "Ethernet", wifi: "Wi‑Fi" };
    let text = net.connection
        ? `${types[net.type] || net.type} · ${net.connection}`
        : (net.wifi === "off" ? "Wi‑Fi выключен" : "Нет подключения");
    if (net.vpn) text += ` · VPN ${net.vpn}`;
    return text;
}

function deckCCQuiet(value) {
    const key = "deckui.cc.quiet.v1";
    try {
        if (typeof value === "boolean") localStorage.setItem(key, value ? "1" : "0");
        return localStorage.getItem(key) === "1";
    } catch { return false; }
}

/* ── разметка ── */
function deckCCSlider(key, iconOn, iconOff, title) {
    const min = key === "brightness" ? 5 : 0;
    return `
        <label class="pi-slider" data-cc-block="${key}">
            <span class="pi-sico">
                <span class="pi-on">${icon(iconOn)}</span>
                ${iconOff ? `<span class="pi-off">${icon(iconOff)}</span>` : ""}
            </span>
            <span class="pi-sval" data-cc="${key}-value">—</span>
            <input class="pi-range" type="range" min="${min}" max="100" step="1"
                   aria-label="${title}" disabled
                   data-action="cc-slider:${key}" data-cc-slider="${key}">
        </label>`;
}

function deckCCTile(action, iconName, key, title) {
    return `
        <button class="pi-tile" type="button" data-action="${action}" data-real="${action}" data-cc-block="${key}">
            <span class="pi-ico">${icon(iconName)}</span>
            <span class="pi-tx">
                <strong class="pi-name">${title}</strong>
                <small class="pi-sub" data-cc="${key}">—</small>
            </span>
        </button>`;
}

function deckCCMarkup() {
    const date = new Date().toLocaleDateString("ru-RU", {
        weekday: "long",
        day: "numeric",
        month: "long"
    });

    return `
    <div class="pi">
        <header class="pi-head">
            <div class="pi-when">
                <div class="pi-clock" data-cc="clock">${esc(deckPulseTime())}</div>
                <div class="pi-date" data-cc="date">${esc(date)}</div>
            </div>
            <span class="pi-batt" data-cc-block="battery" hidden>
                <i data-cc="battery-glyph"></i><b data-cc="battery">—</b>
            </span>
            <button class="pi-power" type="button" data-action="cc-power" aria-label="Питание" title="Питание">${icon("power")}</button>
        </header>

        <section class="pi-tiles">
            ${deckCCTile("cc-net", "wifi", "net", "Wi‑Fi")}
            ${deckCCTile("cc-bt-toggle", "bluetooth", "bt", "Bluetooth")}
            ${deckCCTile("cc-mute", "volume-2", "mute", "Звук")}
            ${deckCCTile("cc-mic", "mic", "mic", "Микрофон")}
            ${deckCCTile("cc-quiet", "bell-off", "quiet", "Не беспокоить")}
            ${deckCCTile("cc-check-updates", "refresh-cw", "updates", "Обновления")}
        </section>

        <section class="pi-sliders">
            ${deckCCSlider("volume", "volume-2", "volume-x", "Громкость")}
            ${deckCCSlider("brightness", "sun", "", "Яркость")}
        </section>

        <section class="pi-player" data-cc-block="player" hidden></section>
    </div>`;
}

function deckCCPlayerMarkup() {
    return `
        <img class="pi-art" data-cc="art" alt="" hidden>
        <span class="pi-shade"></span>
        <span class="pi-art pi-art-ph" data-cc="art-ph">${DECK_PI_SVG.note}</span>
        <span class="pi-chip" data-cc="from"></span>
        <div class="pi-meta">
            <b class="pi-track" data-cc="track"></b>
            <span class="pi-artist" data-cc="artist"></span>
        </div>
        <div class="pi-seek" data-cc="seek-box" hidden><span data-cc="seek"></span></div>
        <div class="pi-ctl" data-playing="0">
            <button class="pi-mb" type="button" data-action="cc-media-prev" data-real="cc-media-prev" aria-label="Предыдущий трек">${DECK_PI_SVG.prev}</button>
            <button class="pi-mb pi-main" type="button" data-action="cc-media-toggle" aria-label="Воспроизведение и пауза">
                <span class="i-play">${DECK_PI_SVG.play}</span><span class="i-pause">${DECK_PI_SVG.pause}</span>
            </button>
            <button class="pi-mb" type="button" data-action="cc-media-next" data-real="cc-media-next" aria-label="Следующий трек">${DECK_PI_SVG.next}</button>
        </div>`;
}

/* ── обновление значений ── */
function deckCCPaintSlider(root, key, o) {
    const wrap = root.querySelector(`[data-cc-block="${key}"]`);
    const input = root.querySelector(`[data-cc-slider="${key}"]`);
    if (!wrap || !input) return;

    const v = Number.isFinite(o.value) ? clamp(o.value, 0, 100) : 0;
    const min = Number(input.min) || 0;
    const frac = Math.max(0, Math.min(1, (v - min) / (100 - min)));

    wrap.style.setProperty("--vn", frac.toFixed(3));
    wrap.classList.toggle("deep", frac >= 0.88);
    wrap.classList.toggle("muted", Boolean(o.muted));
    wrap.hidden = Boolean(o.hidden);

    input.disabled = !o.ready || Boolean(o.hidden);
    if (o.ready && Number(input.value) !== v) input.value = v;

    const text = wrap.querySelector(".pi-sval");
    if (text && text.textContent !== o.text) text.textContent = o.text;
}

function deckCCRenderPlayer(root) {
    const slot = root.querySelector('[data-cc-block="player"]');
    if (!slot) return;

    const p = deckPlayer.info;
    const on = p ? "1" : "0";

    if (slot.dataset.on !== on) {
        slot.dataset.on = on;
        slot.innerHTML = p ? deckCCPlayerMarkup() : "";
        slot.hidden = !p;
    }

    if (!p) return;

    const q = key => slot.querySelector(`[data-cc="${key}"]`);
    const set = (key, text) => {
        const el = q(key);
        if (el && el.textContent !== text) el.textContent = text;
    };

    const from = p.player ? p.player.charAt(0).toUpperCase() + p.player.slice(1) : "";
    set("from", from);
    set("track", p.title || "Без названия");
    set("artist", p.artist || p.album || "");

    const img = q("art");
    const ph = q("art-ph");
    const art = deckPlayer.art;

    if (img && ph) {
        if (art) {
            if (img.dataset.k !== deckPlayer.artKey) {
                img.src = art;
                img.classList.remove("swap");
                void img.offsetWidth;
                img.classList.add("swap");
                img.dataset.k = deckPlayer.artKey;
            }
            img.hidden = false;
            ph.hidden = true;
        } else {
            img.hidden = true;
            img.removeAttribute("src");
            img.dataset.k = "";
            ph.hidden = false;
        }
    }

    const ctl = slot.querySelector(".pi-ctl");
    if (ctl) ctl.dataset.playing = p.status === "Playing" ? "1" : "0";
    slot.dataset.art = art ? "1" : "0";

    const gate = (action, ok) => {
        const b = slot.querySelector(`[data-real="${action}"]`);
        if (!b) return;
        b.dataset.action = ok ? action : "cc-unavailable";
        b.dataset.why = ok ? "" : "Плеер не поддерживает";
        b.classList.toggle("unavailable", !ok);
    };
    gate("cc-media-prev", p.canPrevious);
    gate("cc-media-next", p.canNext);

    const box = q("seek-box");
    const bar = q("seek");

    if (box && bar) {
        const show = p.length > 0 && p.position > 0;
        box.hidden = !show;

        if (show) {
            const pos = p.position + (p.status === "Playing" ? (Date.now() - p.at) / 1000 : 0);
            bar.style.width = clamp(pos / p.length * 100, 0, 100).toFixed(1) + "%";
        }
    }
}

function deckCCUpdate() {
    const root = $("islandContent");
    if (!islandOpen || !root || !root.querySelector(".pi")) return;

    const q = key => root.querySelector(`[data-cc="${key}"]`);
    const set = (key, text) => {
        const el = q(key);
        if (el && el.textContent !== text) el.textContent = text;
    };
    const fresh = key => !deckCC.pending[key] || Date.now() - deckCC.pending[key] > 1500;
    const s = deckCC.status;

    set("clock", deckPulseTime());

    if (s?.volume && fresh("volume")) {
        deckCC.volume = s.volume.value;
        deckCC.muted = s.volume.muted;
    }
    if (s && "brightness" in s && fresh("brightness")) {
        deckCC.brightness = s.brightness ? s.brightness.value : null;
    }

    /* ползунки */
    const audio = Number.isFinite(s?.volume?.value);
    const vol = deckCC.volume;
    deckCCPaintSlider(root, "volume", {
        value: vol,
        ready: audio && vol != null,
        hidden: Boolean(s) && !audio,
        muted: deckCC.muted,
        text: vol == null ? "—" : (deckCC.muted ? "Без звука" : clamp(vol, 0, 100) + "%")
    });

    const hasBright = Boolean(s?.brightness);
    const bri = deckCC.brightness;
    deckCCPaintSlider(root, "brightness", {
        value: bri,
        ready: hasBright && bri != null,
        hidden: Boolean(s) && !hasBright,
        muted: false,
        text: bri == null ? "—" : bri + "%"
    });

    /* плитки: state — true/false, null = недоступно, undefined = обычная кнопка */
    const tile = (action, state, sub) => {
        const b = root.querySelector(`[data-real="${action}"]`);
        if (!b) return;

        const unavailable = Boolean(s) && state === null;

        b.dataset.action = unavailable ? "cc-unavailable" : action;
        b.dataset.why = unavailable ? sub : "";
        b.classList.toggle("unavailable", unavailable);

        if (state === undefined || state === null) b.removeAttribute("aria-pressed");
        else b.setAttribute("aria-pressed", String(state === true));

        const small = b.querySelector(".pi-sub");
        const text = s || state === undefined ? sub : "…";
        if (small && small.textContent !== text) small.textContent = text;
    };

    const net = s?.network;
    const wifi = net?.wifi;
    const bt = s?.bluetooth;
    const mic = s?.mic;
    const quiet = deckCCQuiet();

    let netSub = "Не обнаружен";
    if (wifi === "on") netSub = net.type === "wifi" && net.connection ? net.connection : "Включён";
    else if (wifi === "off") netSub = "Выключен";

    tile("cc-net", wifi == null ? null : wifi === "on", netSub);
    tile("cc-bt-toggle", bt?.state ? bt.state === "on" : null,
         bt?.state ? (bt.state === "on" ? "Включён" : "Выключен") : (bt?.reason || "Недоступен"));
    tile("cc-mute", audio ? !deckCC.muted : null,
         audio ? (deckCC.muted ? "Выключен" : "Включён") : "PipeWire недоступен");
    tile("cc-mic", mic ? !mic.muted : null,
         mic ? (mic.muted ? "Выключен" : "Включён") : "Нет доступного входа");
    tile("cc-quiet", quiet, quiet ? "Включён" : "Выключен");

    const label = window.__deckUpdatesLabel || "Arch и DeckBox";
    tile("cc-check-updates", undefined, label);
    root.querySelector('[data-real="cc-check-updates"]')?.classList.toggle("busy", label === "Проверка…");

    /* батарея */
    const battery = s?.battery;
    const hasBattery = battery !== null && battery !== undefined && Number.isFinite(Number(battery));
    const box = root.querySelector('[data-cc-block="battery"]');

    if (box) {
        box.hidden = !hasBattery;
        if (hasBattery) {
            const b = clamp(Number(battery), 0, 100);
            set("battery", b + "%");
            q("battery-glyph")?.style.setProperty("--bn", (b / 100).toFixed(2));
            box.classList.toggle("low", b <= 15);
        }
    }

    deckCCRenderPlayer(root);

    if (getRoot() === root) {
        const selected = root.querySelector(".focused");
        const items = focusable();

        if (selected) {
            const i = items.indexOf(selected);
            if (i >= 0) focusIndex = i;
            else setFocus(0);
        } else if (focusIndex >= items.length) {
            setFocus(Math.max(0, items.length - 1));
        }
    }
}

/* ── опрос и запись значений ── */
async function deckCCPoll(full = false) {
    if (!window.deck?.ccStatus || deckCC.busy) return;
    deckCC.busy = true;
    try {
        const s = await window.deck.ccStatus(Boolean(full));
        if (s) {
            deckCC.status = Object.assign({}, deckCC.status || {}, s);
            window.__deckSysInfo = deckCC.status;
        }
    } catch {}
    deckCC.busy = false;

    if (islandOpen) {
        deckCCUpdate();
    } else {
        try { updateIsland(); } catch {}
    }
}

function deckCCSetValue(key, value) {
    const method = {volume: "setVolume", brightness: "setBrightness"}[key];
    if (!method || !window.deck?.[method] || !Number.isFinite(value)) return;
    value = Math.round(clamp(value, key === "brightness" ? 5 : 0, 100));
    deckCC[key] = value;
    deckCC.pending[key] = Infinity;
    clearTimeout(deckCC.timers[key]);
    const timer = setTimeout(() => {
        const jobs = (deckCC.writes ??= {});
        jobs[key] = (jobs[key] || Promise.resolve()).then(async () => {
            if (deckCC.timers[key] !== timer) return;
            try {
                const result = await window.deck[method](value);
                if (deckCC.timers[key] !== timer) return;
                if (Number.isFinite(result?.value)) {
                    deckCC[key] = result.value;
                    if (deckCC.status?.[key]) Object.assign(deckCC.status[key], result);
                }
                if (key === "volume" && typeof result?.muted === "boolean") {
                    deckCC.muted = result.muted;
                }
            } catch (error) {
                if (deckCC.timers[key] !== timer) return;
                deckCC[key] = deckCC.status?.[key]?.value ?? null;
                toast(error?.message || "Не удалось изменить значение");
            } finally {
                if (deckCC.timers[key] === timer) {
                    deckCC.pending[key] = Date.now();
                    deckCCUpdate();
                }
            }
        });
    }, 100);
    deckCC.timers[key] = timer;
    deckCCUpdate();
}

function deckCCAdjust(key, dir) {
    const base = key === "volume"
        ? (deckCC.volume ?? deckCC.status?.volume?.value ?? 50)
        : (deckCC.brightness ?? deckCC.status?.brightness?.value ?? 100);
    deckCCSetValue(key, base + dir * 5);
    try { feedback("move"); } catch {}
}

function deckCCBindSliders() {
    for (const input of $("islandContent").querySelectorAll(".pi-range")) {
        input.addEventListener("input", () =>
            deckCCSetValue(input.dataset.ccSlider, input.valueAsNumber)
        );
        input.addEventListener("focus", () => {
            const i = focusable().indexOf(input);
            if (i >= 0 && i !== focusIndex) setFocus(i);
        });
        input.addEventListener("keydown", event => {
            const dir = {
                ArrowUp: "up", ArrowDown: "down",
                ArrowLeft: "left", ArrowRight: "right"
            }[event.key];
            if (!dir || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            event.stopPropagation();
            move(dir);
        });
    }
}

/* ── навигация геймпадом: ближайший элемент в нужную сторону ── */
function deckCCMove(direction, items, current) {
    const slider = current.dataset.ccSlider;
    if (slider && (direction === "left" || direction === "right")) {
        deckCCAdjust(slider, direction === "right" ? 1 : -1);
        return;
    }

    const horizontal = direction === "left" || direction === "right";
    const from = current.getBoundingClientRect();
    const cx = from.left + from.width / 2;
    const cy = from.top + from.height / 2;

    let best = -1;
    let bestScore = Infinity;

    items.forEach((el, i) => {
        if (el === current) return;

        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;

        const dx = r.left + r.width / 2 - cx;
        const dy = r.top + r.height / 2 - cy;
        let main;
        let cross;

        if (direction === "left") { main = -dx; cross = Math.abs(dy); }
        else if (direction === "right") { main = dx; cross = Math.abs(dy); }
        else if (direction === "up") { main = -dy; cross = Math.abs(dx); }
        else { main = dy; cross = Math.abs(dx); }

        if (main < 2) return;
        if (horizontal && cross > Math.max(from.height, r.height)) return;

        const score = main + cross * 2.5;
        if (score < bestScore) {
            bestScore = score;
            best = i;
        }
    });

    if (best < 0) return;

    setFocus(best);
    items[best]?.scrollIntoView({block: "nearest", inline: "nearest"});
}

/* недоступная плитка: вместо действия объясняем причину */
function deckCCExplain() {
    const el = $("islandContent")?.querySelector(".focused");
    const why = el?.dataset.why;
    if (!why) return;

    const name = el.querySelector(".pi-name")?.textContent || el.getAttribute("aria-label") || "";
    toast(name ? `${name}: ${why}` : why);
}

/* совместимость со старыми обработчиками */
function updateIslandCards() {
    deckCCUpdate();
    setTimeout(() => deckCCPoll(true), 700);
}

function syncIslandStatus() {
    return deckCCPoll(true);
}

setInterval(() => {
    deckCC.tick += 1;

    if (islandOpen) {
        if (deckCC.tick % 2 === 0) deckCCPoll(true);
        else deckCCUpdate();
    } else if (Date.now() - deckCC.lastLight > 8000) {
        deckCC.lastLight = Date.now();
        deckCCPoll(false);
    }
}, 2000);

/* ISLAND-077D · ISLAND-077C · жидкая анимация острова: таблетка морфится в панель и обратно (Web Animations) */
const deckIsland = { anims: [], gen: 0 };

function deckIslandMotion() {
    if (typeof Element.prototype.animate !== "function") return false;
    if (document.body && document.body.classList.contains("reduced")) return false;
    return !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

// множитель длительности: --motion = 100 / скорость из настроек
function deckIslandSpeed() {
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--motion"));
    return Number.isFinite(v) && v > 0 ? clamp(v, .2, 4) : 1;
}

function deckIslandRun(el, frames, options) {
    const k = deckIslandSpeed();
    const o = Object.assign({}, options);
    if (typeof o.duration === "number") o.duration *= k;
    if (typeof o.delay === "number") o.delay *= k;
    const a = el.animate(frames, o);
    deckIsland.anims.push(a);
    return a;
}

function deckIslandRem() {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

// Размер до смены состояния; заодно останавливает прежние анимации.
function deckIslandMeasure() {
    const el = $("island");
    const r = el.getBoundingClientRect();

    deckIsland.gen++;
    deckIsland.anims.splice(0).forEach(a => {
        try { a.cancel(); } catch (e) { /* уже завершена */ }
    });

    el.classList.remove("opening", "closing");
    el.style.removeProperty("--pi-cw");

    return { w: r.width, h: r.height };
}

function deckIslandOpen(from) {
    if (!deckIslandMotion() || !from || from.w < 4 || from.h < 4) return;

    const el = $("island");
    const to = el.getBoundingClientRect();
    if (to.width < 4 || to.height < 4) return;

    const gen = deckIsland.gen;
    const rem = deckIslandRem();
    const end = () => {
        if (gen !== deckIsland.gen) return;
        el.classList.remove("opening");
        el.style.removeProperty("--pi-cw");
    };

    el.style.setProperty("--pi-cw", to.width + "px");
    el.classList.add("opening");

    const body = deckIslandRun(el, [
        { width: from.w + "px", height: from.h + "px", borderRadius: from.h / 2 + "px" },
        { width: to.width + "px", height: to.height + "px", borderRadius: 1.75 * rem + "px" }
    ], { duration: 520, easing: "cubic-bezier(.3, 1.25, .45, 1)" });

    body.addEventListener("finish", end);
    body.addEventListener("cancel", end);

    deckIslandRun(el, [
        { transform: "scale(1, 1)" },
        { transform: "scale(1.025, .985)", offset: .4 },
        { transform: "scale(.997, 1.006)", offset: .7 },
        { transform: "scale(1, 1)" }
    ], { duration: 520, easing: "ease-out" });

    el.querySelectorAll(".pi-head, .pi-tile, .pi-slider, .pi-player").forEach((node, i) => {
        deckIslandRun(node, [
            { opacity: 0, transform: "translateY(.9rem) scale(.96)" },
            { opacity: 1, transform: "none" }
        ], { duration: 380, delay: 90 + i * 32, easing: "cubic-bezier(.2, 0, 0, 1)", fill: "backwards" });
    });
}

function deckIslandClose(from) {
    if (!deckIslandMotion() || !from || from.w < 4 || from.h < 4) return;

    const el = $("island");
    const gen = deckIsland.gen;
    const rem = deckIslandRem();
    const end = () => {
        if (gen !== deckIsland.gen) return;
        el.classList.remove("closing");
        el.style.removeProperty("--pi-cw");
    };

    el.style.setProperty("--pi-cw", from.w + "px");
    el.classList.add("closing");

    const to = el.getBoundingClientRect();
    if (to.width < 4 || to.height < 4) {
        end();
        return;
    }

    const body = deckIslandRun(el, [
        { width: from.w + "px", height: from.h + "px", borderRadius: 1.75 * rem + "px" },
        { width: to.width + "px", height: to.height + "px", borderRadius: to.height / 2 + "px" }
    ], { duration: 300, easing: "cubic-bezier(.3, 0, 0, 1)" });

    body.addEventListener("finish", end);
    body.addEventListener("cancel", end);
}

function island() {
    if (keyboardActive) {
        closeKeyboard();
    }

    if (!config.configured || busy) return;

    if (islandOpen) {
        closeIsland();
        return;
    }

    closeModal();

    const pill = deckIslandMeasure();

    lastFocus = focusIndex;
    islandOpen = true;

    $("islandShade").classList.remove("hidden");
    $("island").classList.add("open");

    $("islandContent").innerHTML = deckCCMarkup();
    deckCCBindSliders();

    updateIsland();
    icons();

    deckIslandOpen(pill);

    const first = focusable().findIndex(el => el.classList.contains("pi-tile"));
    setFocus(first >= 0 ? first : 0);

    deckCCUpdate();
    deckCCPoll(true);
    deckPlayerRefresh();
    deckPlayerSchedule();
}

function closeIsland() {
    if (!islandOpen) return;

    const from = deckIslandMeasure();

    islandOpen = false;

    $("island").classList.remove("open");
    $("islandShade").classList.add("hidden");

    updateIsland();
    deckIslandClose(from);
    setFocus(lastFocus);
    deckPlayerSchedule();
}
