/* Загрузки · карточки с кольцом прогресса (патч 034) */

/* активные первыми, внутри группы порядок сохраняется */
function dlOrdered(list) {
    return [...list].sort((a, b) =>
        Number(a.percentDone >= 1) - Number(b.percentDone >= 1)
    );
}

function dlEta(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "—";

    const s = Math.round(seconds);

    if (s < 60) return `${Math.max(1, s)} с`;

    const m = Math.round(s / 60);

    if (m < 60) return `${m} мин`;

    const h = Math.floor(m / 60);

    if (h < 24) return `${h} ч ${m % 60} мин`;

    return `${Math.floor(h / 24)} д ${h % 24} ч`;
}

/* Transmission: 0 стоп, 1-2 проверка, 3 очередь, 4 качает, 5-6 раздача */
function dlState(item) {
    if (item.percentDone >= 1) {
        return item.status === 5 || item.status === 6 ? "seed" : "done";
    }

    switch (item.status) {
        case 0: return "paused";
        case 1:
        case 2: return "check";
        case 3: return "queue";
        default: return "load";
    }
}

function dlMeta(item, state) {
    const total = Number(item.totalSize) || 0;
    const got = total * (Number(item.percentDone) || 0);
    const rate = Number(item.rateDownload) || 0;

    switch (state) {
        case "done": return `${bytes(total)} · Загружено`;
        case "seed": return `${bytes(total)} · Раздаётся`;
        case "paused": return `${bytes(got)} из ${bytes(total)} · Пауза`;
        case "check": return "Проверка файлов";
        case "queue": return `${bytes(total)} · В очереди`;
        default: {
            const eta = rate > 0
                ? `ещё ${dlEta((total - got) / rate)}`
                : "ожидание пиров";

            return `${bytes(got)} из ${bytes(total)} · ${eta}`;
        }
    }
}

const DL_LABEL = {
    done: "Готово",
    seed: "Раздача",
    paused: "Пауза",
    check: "Проверка",
    queue: "Очередь"
};

function dlRing(item, state) {
    const pct = Math.floor(
        clamp((Number(item.percentDone) || 0) * 100, 0, 100)
    );

    let mid;

    if (state === "done" || state === "seed") {
        mid = `<svg class="dl-mark" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none"
                stroke="currentColor" stroke-width="2.6"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    } else if (state === "paused") {
        mid = `<svg class="dl-mark" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6.5v11M15 6.5v11" fill="none"
                stroke="currentColor" stroke-width="2.8"
                stroke-linecap="round"/>
        </svg>`;
    } else {
        mid = `<b>${pct}</b>`;
    }

    const shown = state === "done" || state === "seed" ? 100 : pct;

    return `
        <span class="dl-ring" data-state="${state}">
            <svg viewBox="0 0 56 56" aria-hidden="true">
                <circle class="trk" cx="28" cy="28" r="23"/>
                <circle class="bar" cx="28" cy="28" r="23"
                    pathLength="100"
                    stroke-dasharray="${shown} 100"
                    ${shown > 0 ? 'stroke-linecap="round"' : ""}
                    transform="rotate(-90 28 28)"/>
            </svg>
            ${mid}
        </span>
    `;
}

function dlCard(item) {
    const state = dlState(item);
    const rate = Number(item.rateDownload) || 0;
    const up = Number(item.rateUpload) || 0;

    let side;

    if (state === "load") {
        side = `<em>${rate > 0 ? "↓ " + bytes(rate) + "/с" : "—"}</em>`;
    } else if (state === "seed" && up > 0) {
        side = `<em class="up">↑ ${bytes(up)}/с</em>`;
    } else {
        side = `<span class="chip">${DL_LABEL[state]}</span>`;
    }

    return `
        <button class="dl-card" data-action="torrent:${esc(item.id)}"
            data-state="${state}">
            ${dlRing(item, state)}
            <span class="dl-copy">
                <strong>${esc(item.name)}</strong>
                <small>${esc(dlMeta(item, state))}</small>
                ${dlExtra(item, state)}
            </span>
            <span class="dl-side">${side}</span>
        </button>
    `;
}

function dlSummary() {
    if (!transmissionOnline || !downloads.length) return "";

    const active = downloads.filter(item => !(item.percentDone >= 1));

    if (!active.length) {
        return `<p>Все загрузки завершены · ${downloads.length}</p>`;
    }

    const speed = active.reduce(
        (sum, item) => sum + (Number(item.rateDownload) || 0), 0
    );

    return `<p>Активно: ${active.length} · ↓ ${bytes(speed)}/с</p>`;
}

function dlList(visible) {
    const active = downloads.filter(item => !(item.percentDone >= 1)).length;
    const finished = downloads.length - active;

    const block = (title, count, list) => list.length
        ? `<section class="dl-group">
                <h3>${title}<span>${count}</span></h3>
                ${list.map(dlCard).join("")}
            </section>`
        : "";

    return `
        <div class="dl-list">
            ${block("Активные", active,
                visible.filter(item => !(item.percentDone >= 1)))}
            ${block("Завершённые", finished,
                visible.filter(item => item.percentDone >= 1))}
        </div>
    `;
}
