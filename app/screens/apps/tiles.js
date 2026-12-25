/* Приложения · сетка иконок (патч 033, M3-074) */

function appsCalcColumns() {
    return narrow() ? 4 : 6;
}

function appsPageSize() {
    return appsCalcColumns() * 2;
}

/* move() читает число колонок из DOM: всегда совпадает с CSS */
function appsColumns() {
    const grid = document.querySelector("#content .app-tiles");
    const n = Number(grid && grid.dataset.cols);
    return n > 0 ? n : appsCalcColumns();
}

function appTileHue(name) {
    let h = 0;
    for (const ch of String(name || "")) {
        h = (h * 31 + ch.codePointAt(0)) >>> 0;
    }
    return h % 360;
}

function appTileLetter(name) {
    const ch = [...String(name || "").trim()]
        .find(c => /[\p{L}\p{N}]/u.test(c));
    return (ch || "?").toUpperCase();
}

const APP_TILE_IMG = /^(data:image\/|https:\/\/[^/]*\.(steamstatic|steamusercontent|steamcontent)\.com\/)/;
const APP_COLOR = /^#[0-9a-fA-F]{6}$/;

/* Единственное место со знаками YouTube и Twitch.
   Нужны, пока в манифесте нет своего поля icon. */
const APP_BRANDS = {
    youtube: {
        color: "#ff2d3d",
        glyph: `<svg viewBox="0 0 100 70" aria-hidden="true">
            <rect x="2" y="3" width="96" height="64" rx="18" fill="#fff"/>
            <path d="M42 19 L70 35 L42 51 Z" style="fill:var(--b,#ef2828)"/>
        </svg>`
    },
    twitch: {
        color: "#9146ff",
        glyph: `<svg viewBox="0 0 100 100" aria-hidden="true">
            <path d="M12 7 H91 V65 L69 86 H49 L36 98 V86 H12 Z" fill="#fff"/>
            <path d="M24 18 H80 V59 L65 74 H45 L34 83 V74 H24 Z" style="fill:var(--b,#8042e8)"/>
            <path d="M44 30 V53 M62 30 V53" stroke="#fff" stroke-width="7"/>
        </svg>`
    }
};

function appIconInner(item) {
    if (typeof item.icon === "string" && APP_TILE_IMG.test(item.icon)) {
        return `<img src="${esc(item.icon)}" alt="" draggable="false">`;
    }

    const brand = APP_BRANDS[item.id];

    if (brand) return brand.glyph;

    return `<b>${esc(appTileLetter(item.name))}</b>`;
}

/* Общая иконка приложения: плитки, меню, позже главная */
function appIcon(item, extra = "") {
    const brand = APP_BRANDS[item.id];

    const color = APP_COLOR.test(String(item.brand || ""))
        ? item.brand
        : brand ? brand.color : "";

    const style = color
        ? `--b:${color}`
        : `--th:${appTileHue(item.name)}`;

    return `<span class="ap-ico${color ? " has-brand" : ""}" style="${style}">${appIconInner(item)}${extra}</span>`;
}

function appTileFace(item) {
    return appIconInner(item);
}

function appTile(item) {
    if (item.more) {
        return `
            <button class="app-tile app-more" data-action="${esc(item.action || "store")}"
                aria-label="${esc(item.name)}">
                <span class="ap-ico ap-ico-more">${icon(item.icon || "plus")}</span>
                <span class="name">${esc(item.name)}</span>
            </button>
        `;
    }

    const id = esc(item.id);
    const name = esc(item.name);
    const fav = (config.favoriteApps || []).includes(item.name);

    const badges =
        (fav ? `<i class="badge fav">${icon("heart")}</i>` : "") +
        (item.game ? `<i class="badge kind">${icon("gamepad-2")}</i>` : "");

    return `
        <button class="app-tile" data-action="launch:${id}"
            aria-label="${name}">
            ${appIcon(item, badges)}
            <span class="name">${name}</span>
        </button>
    `;
}

function appTiles(list) {
    return list.map(appTile).join("");
}

function appTilesGrid(inner, cols) {
    const n = cols || appsCalcColumns();
    return `<div class="app-tiles" data-cols="${n}" style="--cols:${n}">${inner}</div>`;
}

function appTilesSkeleton(count) {
    return appTilesGrid(
        Array.from({length: count}, () =>
            `<div class="tile-skel">
                <div class="skeleton skel-face"></div>
                <div class="skeleton skel-line"></div>
            </div>`
        ).join("")
    );
}

/* Меню действий: правый клик и долгое нажатие (F9 и X уже есть) */
(() => {
    let timer = 0;
    let fired = false;

    const tileOf = event =>
        event.target && event.target.closest
            ? event.target.closest('.app-tile[data-action^="launch:"]')
            : null;

    const idOf = tile =>
        String(tile.dataset.action || "").split(":")[1];

    const cancel = () => clearTimeout(timer);

    document.addEventListener("contextmenu", event => {
        const tile = tileOf(event);
        if (!tile) return;

        event.preventDefault();
        applicationMenu(idOf(tile));
    });

    document.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;

        const tile = tileOf(event);
        if (!tile) return;

        fired = false;
        clearTimeout(timer);

        timer = setTimeout(() => {
            fired = true;
            applicationMenu(idOf(tile));
        }, 600);
    });

    ["pointerup", "pointercancel", "dragstart"].forEach(
        name => document.addEventListener(name, cancel)
    );

    document.addEventListener("click", event => {
        if (fired && tileOf(event)) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
        }

        fired = false;
    }, true);
})();
