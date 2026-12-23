/* DECK_CC_V2 */
const deckCC = {
    status: null,
    volume: null,
    muted: false,
    brightness: null,
    pending: {},
    timers: {},
    busy: false,
    lastLight: 0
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

function deckCCSlider(key, iconName, title) {
    return `
        <label class="cc-slider" data-cc-block="${key}">
            <span class="cc-slider-head">
                ${icon(iconName)} <span>${title}</span>
                <span class="cc-slider-value" data-cc="${key}-value">—</span>
            </span>
            <input class="cc-range" type="range" min="${key === "brightness" ? 5 : 0}"
                   max="100" step="1" aria-label="${title}" disabled
                   data-action="cc-slider:${key}" data-cc-slider="${key}">
            <span class="cc-slider-sub" data-cc="${key}-sub"></span>
        </label>`;
}

function deckCCTile(action, iconName, key, title, hidden = false) {
    return `
        <button class="cc-tile" data-action="${action}" data-cc-block="${key}" ${hidden ? "hidden" : ""}>
            ${icon(iconName)}
            <span class="cc-tile-text">
                <strong>${title}</strong>
                <small data-cc="${key}">—</small>
            </span>
        </button>`;
}

function deckCCMetric(key, iconName, title, hidden = false) {
    return `
        <div class="cc-metric" data-cc-block="${key}" ${hidden ? "hidden" : ""}>
            <div class="cc-metric-head">
                ${icon(iconName)}
                <span>${title}</span>
                <b data-cc="${key}-value">—</b>
            </div>
            <div class="cc-bar"><span data-cc="${key}-bar"></span></div>
            <small data-cc="${key}-sub"></small>
        </div>`;
}

/* DECK_CC_ISLAND_V3 */
function deckCCQuiet(value) {
    const key = "deckui.cc.quiet.v1";
    try {
        if (typeof value === "boolean") localStorage.setItem(key, value ? "1" : "0");
        return localStorage.getItem(key) === "1";
    } catch { return false; }
}

/* DECKBOX_ISLAND_PANEL_010 */
function deckCCMarkup() {
    const date = new Date().toLocaleDateString("ru-RU", {
        weekday: "long",
        day: "numeric",
        month: "long"
    });

    return `
    <div class="cc cc-tv">
        <header class="cc-head">
            <div class="cc-head-text">
                <div class="cc-clock" data-cc="clock">${esc($("clock")?.textContent || "")}</div>
                <div class="cc-date">${esc(date)}</div>
                <span class="cc-host" data-cc="host" hidden></span>
            </div>
            ${deckCCTile("cc-power", "power", "power", "Питание")}
        </header>

        <section class="cc-sliders">
            ${deckCCSlider("volume", "volume-2", "Громкость")}
            ${deckCCSlider("brightness", "sun", "Яркость")}
        </section>

        <section class="cc-tiles">
            ${deckCCTile("cc-net", "wifi", "net", "Wi‑Fi")}
            ${deckCCTile("cc-bt-toggle", "bluetooth", "bt", "Bluetooth")}
            ${deckCCTile("cc-mute", "volume-x", "mute", "Звук")}
            ${deckCCTile("cc-mic", "mic", "mic", "Микрофон")}
            ${deckCCTile("cc-quiet", "bell-off", "quiet", "Не беспокоить")}
            ${deckCCTile("cc-check-updates", "refresh-cw", "updates", "Обновления")}
        </section>

        <div class="cc-stash" hidden>
            ${deckCCMetric("cpu", "cpu", "Процессор")}
            ${deckCCMetric("ram", "memory-stick", "Память")}
            ${deckCCMetric("swap", "layers", "Подкачка", true)}
            ${deckCCMetric("disk", "hard-drive", "Диск")}
            <div class="cc-info">
                <div class="cc-connection"><span>Подключение</span><b data-cc="connection">—</b></div>
                <div><span>Сеть ↓</span><b data-cc="rx">—</b></div>
                <div><span>Сеть ↑</span><b data-cc="tx">—</b></div>
                <div><span>Аптайм</span><b data-cc="uptime">—</b></div>
                <div><span>Нагрузка</span><b data-cc="load">—</b></div>
                <div data-cc-block="battery" hidden><span>Батарея</span><b data-cc="battery">—</b></div>
            </div>
            <div class="cc-downloads" data-cc="downloads"></div>
        </div>

        <footer class="cc-foot">
            <span><b>A</b>Выбрать</span>
            <span><b>←</b><b>→</b>Значение</span>
            <span><b>B</b>Закрыть</span>
        </footer>
    </div>`;
}

function deckCCUpdate() {
    const root = $("islandContent");
    if (!islandOpen || !root || !root.querySelector(".cc")) return;

    const q = key => root.querySelector(`[data-cc="${key}"]`);
    const set = (key, text) => { const el = q(key); if (el) el.textContent = text; };
    const show = (key, visible) => {
        const el = root.querySelector(`[data-cc-block="${key}"]`);
        if (el) el.hidden = !visible;
    };
    const bar = (key, pct) => {
        const el = q(key);
        if (!el) return;
        const v = Number.isFinite(pct) ? clamp(pct, 0, 100) : 0;
        el.style.width = v + "%";
        el.classList.toggle("warn", v >= 75 && v < 90);
        el.classList.toggle("crit", v >= 90);
    };
    const fresh = key => !deckCC.pending[key] || Date.now() - deckCC.pending[key] > 1500;

    set("clock", $("clock")?.textContent || "");

    const s = deckCC.status;

    if (s?.volume && fresh("volume")) {
        deckCC.volume = s.volume.value;
        deckCC.muted = s.volume.muted;
    }
    if (s && "brightness" in s && fresh("brightness")) {
        deckCC.brightness = s.brightness ? s.brightness.value : null;
    }

    // Громкость
    const vol = deckCC.volume;
    set("volume-value", vol == null ? "—" : (deckCC.muted ? "Без звука" : clamp(vol, 0, 100) + "%"));
    const vf = q("volume-fill");
    if (vf) vf.style.width = clamp(vol ?? 0, 0, 100) + "%";
    root.querySelector('[data-cc-slider="volume"]')?.classList.toggle("muted", Boolean(deckCC.muted));
    set("volume-sub", s?.volume?.device || "Аудиовыход по умолчанию");
    set("mute", deckCC.muted ? "Выключен" : "Включён");
    root.querySelector('[data-action="cc-mute"]')?.classList.toggle("active", !deckCC.muted);

    // Яркость
    const hasBright = Boolean(s?.brightness);
    if (!hasBright) set("brightness-sub", s ? "Нет доступной подсветки" : "Читаем состояние…");
    if (hasBright) {
        const b = deckCC.brightness ?? s.brightness.value;
        set("brightness-value", b == null ? "—" : b + "%");
        const bf = q("brightness-fill");
        if (bf) bf.style.width = clamp(b ?? 0, 0, 100) + "%";
        set("brightness-sub", s.brightness.outputs?.length
            ? "Мониторы: " + s.brightness.outputs.join(", ")
            : "Подсветка экрана");
    }

    const tile = (action, key, state, text) => {
        const button = root.querySelector(`[data-action="${action}"]`);
        button.disabled = state === null;
        button.setAttribute("aria-pressed", String(state === true));
        button.classList.toggle("active", state === true);
        set(key, text);
    };

    const wifi = s?.network?.wifi;
    const bt = s?.bluetooth;
    const mic = s?.mic;
    const audio = Number.isFinite(s?.volume?.value);
    const quiet = deckCCQuiet();

    tile("cc-mute", "mute", audio ? !deckCC.muted : null,
         audio ? (deckCC.muted ? "Выключен" : "Включён") : "PipeWire недоступен");
    tile("cc-net", "net", wifi == null ? null : wifi === "on",
         wifi == null ? "Не обнаружен" : wifi === "on" ? "Включён" : "Выключен");
    tile("cc-bt-toggle", "bt", bt?.state ? bt.state === "on" : null,
         bt?.reason || (bt?.state === "on" ? "Включён" : bt?.state === "off" ? "Выключен" : "Нет данных"));
    tile("cc-mic", "mic", mic ? !mic.muted : null,
         mic ? (mic.muted ? "Выключен" : "Включён") : "Нет доступного входа");
    tile("cc-quiet", "quiet", quiet, quiet ? "Включён · DeckBox" : "Только DeckBox");
    set("connection", deckCCNetText(s?.network));

    for (const input of root.querySelectorAll(".cc-range")) {
        const key = input.dataset.ccSlider;
        input.disabled = !Number.isFinite(s?.[key]?.value);
        if (Number.isFinite(deckCC[key])) input.value = deckCC[key];
    }
    const selected = root.querySelector(".focused");
    if (selected && getRoot() === root) {
        const i = focusable().indexOf(selected);
        if (i >= 0) focusIndex = i;
        else setFocus(0);
    }
    set("updates", window.__deckUpdatesLabel || "Arch и DeckBox");
    set("power", "Сон, перезагрузка");

    if (!s) return;

    set("host", [s.hostname, s.kernel ? "Linux " + s.kernel : ""].filter(Boolean).join(" · "));

    // Метрики
    if (Number.isFinite(s.cpuUsage)) {
        set("cpu-value", s.cpuUsage + "%");
        bar("cpu-bar", s.cpuUsage);
    }
    const cpuSub = [];
    if (s.cores) cpuSub.push(`${s.cores} потоков`);
    if (Number.isFinite(s.cpuTemp)) cpuSub.push(`${s.cpuTemp}°C`);
    if (s.cpuModel) cpuSub.push(String(s.cpuModel).replace(/\s+/g, " ").trim());
    set("cpu-sub", cpuSub.join(" · "));

    if (s.memory > 0) {
        const used = s.memory - s.freeMemory;
        const pct = Math.round(used / s.memory * 100);
        set("ram-value", pct + "%");
        bar("ram-bar", pct);
        set("ram-sub", `${bytes(used)} из ${bytes(s.memory)}`);
    }

    show("swap", s.swapTotal > 0);
    if (s.swapTotal > 0) {
        const used = s.swapTotal - s.swapFree;
        const pct = Math.round(used / s.swapTotal * 100);
        set("swap-value", pct + "%");
        bar("swap-bar", pct);
        set("swap-sub", `${bytes(used)} из ${bytes(s.swapTotal)}`);
    }

    if (s.diskTotal > 0) {
        const used = s.diskTotal - s.diskFree;
        const pct = Math.round(used / s.diskTotal * 100);
        set("disk-value", pct + "%");
        bar("disk-bar", pct);
        set("disk-sub", `${bytes(s.diskFree)} свободно из ${bytes(s.diskTotal)}`);
    }

    set("rx", bytes(s.netRx || 0) + "/с");
    set("tx", bytes(s.netTx || 0) + "/с");
    set("uptime", deckCCUptime(s.uptime));
    set("load", Number.isFinite(s.loadavg) ? s.loadavg.toFixed(2) : "—");

    const hasBattery = s.battery !== null && s.battery !== undefined;
    show("battery", hasBattery);
    if (hasBattery) set("battery", s.battery + "%");

    // Загрузки
    const dl = q("downloads");
    if (dl) {
        const list = Array.isArray(downloads)
            ? [...downloads]
                .sort((a, b) => Number(b.status === 4) - Number(a.status === 4))
                .slice(0, 4)
            : [];
        dl.innerHTML = list.length
            ? list.map(item => {
                const p = Math.round((item.percentDone || 0) * 100);
                let state = "Остановлено";
                if (item.status === 4) state = (item.rateDownload ? bytes(item.rateDownload) + "/с" : "Загрузка") + deckPulseEtaSuffix(item);
                else if (item.status === 6) state = "Раздача";
                else if (p >= 100) state = "Готово";
                return `
                    <div class="cc-dl">
                        <div class="cc-dl-head">
                            <span>${esc(item.name || "Загрузка")}</span>
                            <b>${p}% · ${esc(state)}</b>
                        </div>
                        <div class="cc-bar"><span style="width:${p}%"></span></div>
                    </div>`;
            }).join("")
            : `<div class="cc-empty">Нет активных загрузок</div>`;
    }
}

async function deckCCPoll(full = false) {
    if (!window.deck?.ccStatus || deckCC.busy) return;
    deckCC.busy = true;
    try {
        const s = await window.deck.ccStatus(Boolean(full));
        if (s) {
            deckCC.status = full || !deckCC.status
                ? Object.assign({}, deckCC.status || {}, s)
                : Object.assign({}, deckCC.status, s);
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
    for (const input of $("islandContent").querySelectorAll(".cc-range")) {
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

// Совместимость со старыми обработчиками
function updateIslandCards() {
    deckCCUpdate();
    setTimeout(() => deckCCPoll(true), 700);
}

function syncIslandStatus() {
    return deckCCPoll(true);
}

setInterval(() => {
    const now = Date.now();
    if (islandOpen) {
        deckCCPoll(true);
    } else if (now - deckCC.lastLight > 8000) {
        deckCC.lastLight = now;
        deckCCPoll(false);
    }
}, 2000);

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

    lastFocus = focusIndex;
    islandOpen = true;

    $("islandShade").classList.remove("hidden");
    $("island").classList.add("open");

    $("islandContent").innerHTML = deckCCMarkup();
    deckCCBindSliders();

    updateIsland();
    icons();
    setFocus(0);

    deckCCUpdate();
    deckCCPoll(true);
}

function closeIsland() {
    if (!islandOpen) return;

    islandOpen = false;

    $("island").classList.remove("open");
    $("islandShade").classList.add("hidden");

    updateIsland();
    setFocus(lastFocus);
}

