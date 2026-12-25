
"use strict";

const cache = new Map();
const pending = new Map();

const BASE = "https://store.steampowered.com";

const TTL = {
    featured: 15 * 60 * 1000,
    search: 5 * 60 * 1000,
    details: 6 * 60 * 60 * 1000
};

function validImage(value) {
    if (!value) return "";

    try {
        const url = new URL(value);

        const allowed = [
            "steamstatic.com",
            "steamusercontent.com",
            "steamcontent.com"
        ];

        if (
            url.protocol === "https:" &&
            allowed.some(domain =>
                url.hostname === domain ||
                url.hostname.endsWith("." + domain)
            )
        ) {
            return url.href;
        }
    } catch {}

    return "";
}

function validId(value) {
    const id = Number(value);

    if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        id > 4294967295
    ) {
        throw new Error("Некорректный Steam AppID");
    }

    return id;
}

function artwork(id) {
    id = validId(id);

    const base =
        "https://cdn.akamai.steamstatic.com/steam/apps/" + id;

    return {
        portrait: base + "/library_600x900.jpg",
        hero: base + "/library_hero.jpg",
        logo: base + "/logo.png",
        header: base + "/header.jpg",
        capsule: base + "/capsule_616x353.jpg"
    };
}

// STEAM-014: сеть через Chromium, повторы, запасной транспорт
let electronNet = null;

try {
    const electron = process.versions.electron
        ? require("electron")
        : null;

    if (
        electron &&
        electron.net &&
        typeof electron.net.fetch === "function"
    ) {
        electronNet = electron.net;
    }
} catch {}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function transport(attempt) {
    // попытки 0 и 2 - сетевой стек Chromium, попытка 1 - fetch из Node
    if (electronNet && attempt !== 1) {
        return (url, options) => electronNet.fetch(url, options);
    }

    return (url, options) => fetch(url, options);
}

async function download(url, attempt) {
    const controller = new AbortController();

    const timer = setTimeout(() => {
        controller.abort();
    }, 20000);

    try {
        const response = await transport(attempt)(url.href, {
            signal: controller.signal,
            headers: {
                "Accept": "application/json, text/html",
                "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.7",
                "User-Agent": "DeckBox/0.0.1"
            }
        });

        if (new URL(response.url || url.href).origin !== BASE) {
            const error = new Error(
                "Steam перенаправил запрос на чужой адрес"
            );
            error.fatal = true;
            throw error;
        }

        if (response.status === 429) {
            const error = new Error(
                "Steam временно ограничил запросы. Попробуйте позже"
            );
            error.fatal = true;
            throw error;
        }

        if (response.status >= 400 && response.status < 500) {
            const error = new Error("Steam HTTP " + response.status);
            error.fatal = true;
            throw error;
        }

        if (!response.ok) {
            throw new Error("Steam HTTP " + response.status);
        }

        return await response.text();

    } finally {
        clearTimeout(timer);
    }
}

function friendly(error) {
    if (!error) return new Error("Steam недоступен");

    if (error.name === "AbortError") {
        return new Error("Steam не ответил за 20 секунд");
    }

    const code = error.cause?.code || error.code || error.message;

    return new Error("Нет связи со Steam: " + code);
}

async function request(endpoint, params = {}) {
    const url = new URL(endpoint, BASE);

    if (url.origin !== BASE) {
        throw new Error("Недопустимый адрес Steam");
    }

    for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, String(value));
    }

    let lastError = null;

    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            return JSON.parse(await download(url, attempt));
        } catch (error) {
            if (error.fatal) throw error;

            lastError = error;

            if (attempt < 2) {
                await sleep(attempt === 0 ? 500 : 1500);
            }
        }
    }

    throw friendly(lastError);
}

async function cached(key, ttl, loader) {
    const current = cache.get(key);

    if (current && current.expire > Date.now()) {
        return current.data;
    }

    if (pending.has(key)) {
        return pending.get(key);
    }

    const task = Promise.resolve()
        .then(loader)
        .then(data => {
            cache.set(key, {
                data,
                expire: Date.now() + ttl
            });

            while (cache.size > 300) {
                cache.delete(cache.keys().next().value);
            }

            return data;
        })
        .finally(() => {
            pending.delete(key);
        });

    pending.set(key, task);

    return task;
}

function normalizeGame(item) {
    const id = validId(item.id);
    const images = artwork(id);

    return {
        id,
        name: String(item.name || "Без названия"),
        header:
            validImage(item.header_image) ||
            validImage(item.large_capsule_image) ||
            validImage(item.small_capsule_image) ||
            images.header,
        portrait: images.portrait,
        hero: images.hero,
        logo: images.logo,
        images,
        platforms: item.platforms || {},
        controller: item.controller_support || "",
        linux: Boolean(
            item.linux_available || item.platforms?.linux
        )
    };
}

function normalizeList(items) {
    if (!Array.isArray(items)) return [];

    const result = [];
    const seen = new Set();

    for (const item of items) {
        if (!item || !item.id || !item.name) continue;

        if (
            item.type !== undefined &&
            !["app", "game", 0, "0"].includes(item.type)
        ) {
            continue;
        }

        try {
            const game = normalizeGame(item);

            if (!seen.has(game.id)) {
                result.push(game);
                seen.add(game.id);
            }
        } catch {}
    }

    return result;
}

async function featured() {
    return cached("featured", TTL.featured, async () => {
        const data = await request(
            "/api/featuredcategories",
            { l: "russian", cc: STEAM_CC }
        );

        const result = {
            top: normalizeList(data.top_sellers?.items),
            new: normalizeList(data.new_releases?.items),
            specials: normalizeList(data.specials?.items),
            upcoming: normalizeList(data.coming_soon?.items)
        };

        if (!Object.values(result).some(list => list.length)) {
            throw new Error("Steam вернул пустой каталог");
        }

        return result;
    });
}

// Регион магазина: без cc Steam отдаёт пустой поиск.
// DECKUI_STEAM_CC=ru переопределяет; иначе регион системной локали; иначе us.
const STEAM_CC = (() => {
    const own = String(process.env.DECKUI_STEAM_CC || "").toLowerCase();
    if (/^[a-z]{2}$/.test(own)) return own;
    try {
        const region = new Intl.Locale(
            Intl.DateTimeFormat().resolvedOptions().locale
        ).region;
        if (region && /^[A-Z]{2}$/.test(region)) return region.toLowerCase();
    } catch {}
    return "us";
})();

async function search(query) {
    if (typeof query !== "string") {
        throw new Error("Некорректный поисковый запрос");
    }

    query = query.trim().slice(0, 100);

    if (!query) return [];

    return cached(
        "search:" + query.toLowerCase(),
        TTL.search,
        async () => {
            const ask = cc => request(
                "/api/storesearch/",
                { term: query, l: "russian", cc }
            );
            let data = await ask(STEAM_CC);

            if (
                !(data && data.items && data.items.length) &&
                STEAM_CC !== "us"
            ) {
                data = await ask("us");
            }

            return normalizeList(data.items);
        }
    );
}

async function details(appId) {
    const id = validId(appId);

    return cached(
        "details:" + id,
        TTL.details,
        async () => {
            const response = await request(
                "/api/appdetails",
                {
                    appids: id,
                    l: "russian",
                    cc: STEAM_CC
                }
            );

            const record = response[String(id)];

            if (!record?.success || !record.data) {
                throw new Error(
                    "Информация об игре недоступна в Steam"
                );
            }

            const data = record.data;
            const images = artwork(id);

            return {
                id,
                type: data.type || "",
                name: String(data.name || ""),
                description: String(data.short_description || ""),

                header:
                    validImage(data.header_image) ||
                    images.header,

                background:
                    validImage(data.background_raw) ||
                    validImage(data.background) ||
                    images.hero,

                portrait: images.portrait,
                hero: images.hero,
                logo: images.logo,

                developers: data.developers || [],
                publishers: data.publishers || [],

                genres: (data.genres || [])
                    .map(item => item.description),

                categories: (data.categories || [])
                    .map(item => item.description),

                screenshots: (data.screenshots || [])
                    .slice(0, 16)
                    .map(item => ({
                        thumb: validImage(item.path_thumbnail),
                        full: validImage(item.path_full)
                    }))
                    .filter(item => item.full),

                release: data.release_date?.date || "",
                comingSoon: Boolean(
                    data.release_date?.coming_soon
                ),

                platforms: data.platforms || {},
                controller: data.controller_support || "",

                recommendations:
                    data.recommendations?.total || 0,

                metacritic:
                    data.metacritic?.score || null,

                isFree: Boolean(data.is_free),

                steamUrl:
                    "https://store.steampowered.com/app/" + id
            };
        }
    );
}

// STEAM-014: постраничный каталог
const SORTS = {
    top: { filter: "topsellers" },
    popular: { sort_by: "Reviews_DESC" },
    new: { filter: "popularnew" },
    specials: { specials: 1 },
    upcoming: { filter: "comingsoon" },
    linux: { os: "linux", filter: "topsellers" }
};

function clampInt(value, min, max, fallback) {
    const number = Math.floor(Number(value));

    if (!Number.isFinite(number)) return fallback;

    return Math.min(max, Math.max(min, number));
}

function decodeHtml(text) {
    return String(text)
        .replace(/&#(\d+);/g, (all, code) => {
            const number = Number(code);

            return number > 31 && number < 65536
                ? String.fromCharCode(number)
                : "";
        })
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .trim();
}

function parseRows(html) {
    const rows =
        html.match(/<a\b[^>]*search_result_row[\s\S]*?<\/a>/g) || [];

    const items = [];
    const seen = new Set();

    for (const row of rows) {
        const id = /data-ds-appid="(\d+)"/.exec(row);
        const title = /<span class="title">([\s\S]*?)<\/span>/.exec(row);

        // наборы (bundle) имеют id вида "1,2" и сюда не попадают
        if (!id || !title) continue;

        try {
            const game = normalizeGame({
                id: Number(id[1]),
                name: decodeHtml(title[1]),
                linux_available: /platform_img linux/.test(row)
            });

            if (seen.has(game.id)) continue;

            seen.add(game.id);

            const discount = /data-discount="(\d+)"/.exec(row);
            const price =
                /discount_final_price[^>]*>([^<]*)</.exec(row);
            const original =
                /discount_original_price[^>]*>([^<]*)</.exec(row);

            // STEAM-016: настоящие адреса картинок из строки поиска
            const img = /<img[^>]+src="([^"]+)"/.exec(row);
            const thumb = img ? validImage(decodeHtml(img[1])) : "";

            if (thumb) {
                const dir = thumb.replace(/\/[^\/?]+(\?.*)?$/, "");

                // 062: в хеш-папке миниатюры лежит только сама миниатюра,
                // library_600x900.jpg и header.jpg там дают 404
                if (dir.includes("/apps/" + game.id)) {
                    game.capsule = thumb;
                }
            }

            game.discount = discount ? Number(discount[1]) : 0;
            game.price = price ? decodeHtml(price[1]) : "";
            game.original = original ? decodeHtml(original[1]) : "";

            items.push(game);
        } catch {}
    }

    return { rows: rows.length, items };
}

async function browse(options) {
    options = options && typeof options === "object" ? options : {};

    const sort = Object.prototype.hasOwnProperty.call(
        SORTS,
        options.sort
    )
        ? options.sort
        : "top";

    const offset = clampInt(options.offset, 0, 200000, 0);
    const limit = clampInt(options.limit, 1, 50, 24);
    const category = [1, 9, 24, 38, 39, 44].includes(Number(options.category)) ? Number(options.category) : 0;
    const tag = [4840, 7368, 1685].includes(Number(options.tag)) ? Number(options.tag) : 0;

    const query =
        typeof options.query === "string"
            ? options.query.trim().slice(0, 100)
            : "";

    const key =
        "browse:" + sort + ":" + category + ":" + tag + ":" + query.toLowerCase() +
        ":" + offset + ":" + limit;

    return cached(key, 10 * 60 * 1000, async () => {
        const params = Object.assign(
            {
                infinite: 1,
                start: offset,
                count: limit,
                category1: 998,
                l: "russian",
                cc: STEAM_CC
            },
            SORTS[sort]
        );

        if (query) params.term = query;

        if (category) params.category3 = category;
        if (tag) params.tags = tag;

        const data = await request("/search/results/", params);

        if (!data || typeof data.results_html !== "string") {
            throw new Error("Steam вернул неожиданный ответ");
        }

        const parsed = parseRows(data.results_html);
        const total = Number(data.total_count) || 0;
        const next = offset + parsed.rows;

        return {
            sort,
            query,
            offset,
            next,
            total,
            items: parsed.items,
            done: parsed.rows === 0 || next >= total
        };
    });
}

// STEAM-015: открыть игру в клиенте Steam (только install | run | store)
function openInSteam(kind, appId) {
    if (!["install", "run", "store"].includes(kind)) {
        throw new Error("Недопустимое действие Steam");
    }

    const id = validId(appId);

    const url = kind === "store"
        ? "https://store.steampowered.com/app/" + id
        : "steam://" + kind + "/" + id;

    const { shell } = require("electron");

    return shell.openExternal(url).then(() => true);
}

function register(ipcMain, getWindow) {
    function handle(channel, fn) {
        ipcMain.handle(channel, async (event, ...args) => {
            const win = getWindow();

            if (
                !win ||
                win.isDestroyed() ||
                event.sender !== win.webContents ||
                event.senderFrame !== win.webContents.mainFrame
            ) {
                throw new Error("Недопустимый источник запроса");
            }

            return fn(...args);
        });
    }

    handle("steam-featured", featured);
    handle("steam-search", search);
    handle("steam-details", details);
    handle("steam-browse", options => browse(options));
    handle("steam-open", (kind, id) => openInSteam(kind, id));
}

module.exports = {
    browse,
    register,
    featured,
    search,
    details,
    artwork
};
