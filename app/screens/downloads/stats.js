/* DL-STATS · график скорости, итоги и подсказка, если Transmission не отвечает */

const DL_POINTS = 30;
const dlHist = [];
let dlSetup = null;
let dlSetupBusy = false;

function dlStatsReset() {
    dlHist.length = 0;
}

async function dlStatsPull() {
    let down = 0;
    let up = 0;
    let got = false;

    try {
        if (window.deck && typeof window.deck.downloadStats === "function") {
            const s = await window.deck.downloadStats();

            down = Number(s && s.down) || 0;
            up = Number(s && s.up) || 0;
            got = true;
        }
    } catch {
        got = false;
        down = 0;
        up = 0;
    }

    for (const item of downloads) {
        if (!got) {
            down += Number(item.rateDownload) || 0;
            up += Number(item.rateUpload) || 0;
        } else if (item.source === "steam") {
            down += Number(item.rateDownload) || 0;
        }
    }

    dlHist.push({ d: Math.max(0, down), u: Math.max(0, up) });

    while (dlHist.length > DL_POINTS) dlHist.shift();
}

async function dlSetupLoad() {
    if (dlSetup || dlSetupBusy) return;
    if (!window.deck || typeof window.deck.setupStatus !== "function") return;

    dlSetupBusy = true;

    try {
        dlSetup = await window.deck.setupStatus();
    } catch {
        dlSetup = null;
    }

    dlSetupBusy = false;

    if (
        dlSetup &&
        view === "downloads" &&
        !islandOpen &&
        $("modal").classList.contains("hidden") &&
        config.configured
    ) {
        render(false, true);
    }
}

function dlChart() {
    const W = 600;
    const H = 120;
    const n = dlHist.length;

    let peak = 65536;

    for (const p of dlHist) peak = Math.max(peak, p.d, p.u);

    const limit = peak * 1.15;
    const x = i => ((DL_POINTS - n + i) / (DL_POINTS - 1)) * W;
    const y = v => H - 4 - (v / limit) * (H - 8);

    const line = key => dlHist
        .map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p[key]).toFixed(1))
        .join(" ");

    let paths = "";

    if (n > 1) {
        const area = line("d") + " L" + x(n - 1).toFixed(1) + " " + H + " L" + x(0).toFixed(1) + " " + H + " Z";

        paths = `<path class="ar" d="${area}"/>` +
            `<path class="ln u" d="${line("u")}"/>` +
            `<path class="ln d" d="${line("d")}"/>`;
    }

    return `<div class="dl-chart">` +
        `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">` +
        `<line class="grid" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>` +
        `<line class="grid" x1="0" x2="${W}" y1="${H - 1}" y2="${H - 1}"/>` +
        paths + `</svg>` +
        `<span class="dl-scale">${bytes(limit)}/с</span>` +
        `<span class="dl-span"><span>2 мин</span></span></div>`;
}

function dlPanel() {
    if (!transmissionOnline && !downloads.length) return "";

    const last = dlHist[dlHist.length - 1] || { d: 0, u: 0 };

    let got = 0;
    let sent = 0;

    for (const item of downloads) {
        got += Number(item.downloadedEver) || 0;
        sent += Number(item.uploadedEver) || 0;
    }

    const active = downloads.filter(item => !(item.percentDone >= 1)).length;

    return `<div class="dl-panel">` +
        `<div class="dl-nums">` +
        `<div class="dl-num down"><small>Скачивание</small><b>${bytes(last.d)}/с</b></div>` +
        `<div class="dl-num up"><small>Отдача</small><b>${bytes(last.u)}/с</b></div>` +
        `<div class="dl-totals">` +
        `<span><span>Скачано</span> ${bytes(got)}</span>` +
        `<span><span>Отдано</span> ${bytes(sent)}</span>` +
        `<span><span>Активно</span> ${active}</span>` +
        `</div></div>` +
        dlChart() + `</div>`;
}

function dlExtra(item, state) {
    const parts = [];

    if (item.source === "steam") parts.push("<span>Steam</span>");

    const peers = Number(item.peersConnected);

    if ((state === "load" || state === "seed") && Number.isFinite(peers)) {
        parts.push(`<span><span>Пиры</span> ${peers}</span>`);
    }

    const up = Number(item.rateUpload) || 0;

    if (state === "load" && up > 0) {
        parts.push(`<span>↑ ${bytes(up)}/с</span>`);
    }

    const sent = Number(item.uploadedEver) || 0;
    const ratio = Number(item.uploadRatio);

    if (state !== "load" && sent > 0) {
        parts.push(`<span><span>Отдано</span> ${bytes(sent)}</span>`);

        if (Number.isFinite(ratio) && ratio >= 0) {
            parts.push(`<span><span>Рейтинг</span> ${ratio.toFixed(2)}</span>`);
        }
    }

    let html = "";

    if (parts.length) html += `<span class="dl-extra">${parts.join("")}</span>`;

    if (Number(item.error) > 0 && item.errorString) {
        html += `<small class="dl-err">${esc(String(item.errorString).slice(0, 160))}</small>`;
    }

    return html;
}

function dlOffline() {
    const t = dlSetup && Array.isArray(dlSetup.items)
        ? dlSetup.items.find(i => i.id === "transmission")
        : null;

    let title = "Transmission не подключён";
    let text = "Необходимо запустить локальный Transmission RPC.";
    let cmd = "";

    if (t && !t.installed) {
        title = "Transmission не установлен";

        if (t.auto && t.command) {
            text = "Для загрузок нужен Transmission. Установите его командой:";
            cmd = String(t.command).replace(/^pkexec /, "sudo ");
        } else {
            text = t.note || "Установите Transmission из репозитория вашего дистрибутива.";
        }
    } else if (t && t.installed) {
        text = "Transmission установлен, но не отвечает на 127.0.0.1:9091. Перезапустите DeckBox. Если не помогло, проверьте, не занят ли порт другим торрент-демоном.";
    }

    return `<div class="dl-offline">${icon("cloud-off")}<h2>${esc(title)}</h2>` +
        `<p>${esc(text)}</p>${cmd ? `<code>${esc(cmd)}</code>` : ""}</div>`;
}

async function dlSteamPull() {
    try {
        if (window.deck && typeof window.deck.steamDownloads === "function") {
            const list = await window.deck.steamDownloads();

            return Array.isArray(list) ? list : [];
        }
    } catch {
        return [];
    }

    return [];
}
