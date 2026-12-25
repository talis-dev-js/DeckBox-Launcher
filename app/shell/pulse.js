/* PULSE-006: единый диспетчер событий острова.
   Приоритеты: update 90, notification и notice 80, download 60, music 40.
   Диспетчер только рисует остров и никогда не трогает фокус геймпада. */

const DECK_PULSE_PRIORITY = {
    update: 90,
    notification: 80,
    notice: 80,
    download: 60,
    music: 40
};

const DECK_PULSE_TTL = {
    update: 7000,
    notification: 3500,
    notice: 3500,
    music: 5000
};

const deckPulse = {
    events: new Map(),
    key: ""
};

function deckPulseEvent(event) {
    if (!event || typeof event !== "object") return false;

    const type = String(event.type || "notice");

    if (!Object.prototype.hasOwnProperty.call(DECK_PULSE_PRIORITY, type)) return false;

    if (
        type !== "update" &&
        typeof deckCCQuiet === "function" &&
        deckCCQuiet()
    ) return false;

    const id = String(event.id || type);
    const ttl = Number.isFinite(event.ttl) ? event.ttl : (DECK_PULSE_TTL[type] || 0);
    const now = Date.now();

    deckPulse.events.set(type + ":" + id, {
        type,
        id,
        title: String(event.title || ""),
        detail: String(event.detail || ""),
        hint: String(event.hint || event.title || ""),
        progress: 0,
        priority: Number.isFinite(event.priority) ? event.priority : DECK_PULSE_PRIORITY[type],
        time: now,
        expires: ttl > 0 ? now + ttl : 0
    });

    if (ttl > 0) setTimeout(() => updateIsland(), ttl + 40);

    updateIsland();

    return true;
}

function deckPulseClear(type, id) {
    deckPulse.events.delete(String(type) + ":" + String(id || type));
    updateIsland();
}

window.deckPulseEvent = deckPulseEvent;
window.deckPulseClear = deckPulseClear;

/* Transmission отдаёт eta в секундах. Значения -1 и -2 означают, что оценки нет. */
function deckPulseEta(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return "";

    if (seconds < 90) return Math.round(seconds) + " с";

    const minutes = Math.round(seconds / 60);

    if (minutes < 60) return minutes + " мин";

    const hours = Math.floor(minutes / 60);

    if (hours >= 48) return Math.floor(hours / 24) + " д";

    return hours + " ч " + String(minutes % 60).padStart(2, "0") + " м";
}

function deckPulseEtaSuffix(item) {
    const eta = deckPulseEta(item && item.eta);

    return eta ? " · ещё " + eta : "";
}

function deckPulseDownload() {
    if (!config.showDownloads || !Array.isArray(downloads)) return null;

    const active = downloads.filter(
        item => item.status === 4 && item.percentDone < 1
    );

    if (!active.length) return null;

    active.sort((a, b) => Number(a.id) - Number(b.id));

    const item = active[0];
    const percent = clamp(Math.round((item.percentDone || 0) * 100), 0, 100);
    const parts = [];
    const eta = deckPulseEta(item.eta);

    if (item.rateDownload > 0) parts.push(bytes(item.rateDownload) + "/с");
    if (eta) parts.push("ещё " + eta);
    if (active.length > 1) parts.push("+" + (active.length - 1));

    return {
        type: "download",
        id: String(item.id),
        title: "Загрузка · " + percent + "%",
        detail: parts.join(" · "),
        hint: (item.name || "Загрузка") + " · " + percent + "%",
        progress: percent,
        priority: DECK_PULSE_PRIORITY.download,
        time: 0
    };
}

function deckPulseMusic() {
    const info = typeof deckPlayer === "undefined" ? null : deckPlayer.info;

    if (!info || info.status !== "Playing" || !info.title) return null;

    return {
        type: "music",
        id: "track",
        title: info.title,
        detail: info.artist || "",
        hint: info.artist ? info.title + " · " + info.artist : info.title,
        progress: 0,
        priority: DECK_PULSE_PRIORITY.music,
        time: 0,
        art: deckPlayer.art
    };
}

function deckPulseCurrent() {
    const now = Date.now();
    const list = [];

    for (const [key, item] of deckPulse.events) {
        if (item.expires && item.expires <= now) deckPulse.events.delete(key);
        else list.push(item);
    }

    if (transientMessage) {
        list.push({
            type: "notification",
            id: "notify",
            title: transientMessage,
            detail: "",
            hint: transientMessage,
            progress: 0,
            priority: DECK_PULSE_PRIORITY.notification,
            time: now
        });
    }

    const download = deckPulseDownload();

    if (download) list.push(download);

    const together = window.DeckTogether && window.DeckTogether.pulse ? window.DeckTogether.pulse() : null;
    if (together) list.push(together);
    const music = deckPulseMusic();

    if (music) list.push(music);

    list.sort((a, b) => b.priority - a.priority || b.time - a.time);

    return list[0] || null;
}

function deckPulseTime() {
    return new Date().toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function deckPulseDate() {
    return new Date().toLocaleDateString("ru-RU", {
        weekday: "short",
        day: "numeric",
        month: "short"
    });
}

function deckPulseText(node, value) {
    if (node && node.textContent !== value) node.textContent = value;
}

