"use strict";

/*
 * .deckapp schema 2: пакет (zip) с manifest.json и index.html.
 * Файлы читаются из архива в памяти и отдаются по протоколу deckapp://<id>/.
 * Сеть разрешена только хостам из manifest.hosts (CSP + блокировка запросов).
 */

const fs = require("node:fs");
const path = require("node:path");
const zipReader = require("./deckzip.cjs");

const SCHEME = "deckapp";
const MAX_ARCHIVE = 32 * 1024 * 1024;
const MAX_MANIFEST = 64 * 1024;
const MAX_ICON = 128 * 1024;
const Q = String.fromCharCode(39);

const ID_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
const VERSION_RE = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const CATEGORY_RE = /^[a-z0-9-]{1,24}$/;
const BRAND_RE = /^#[0-9a-fA-F]{6}$/;
const HOST_RE = /^(?=.{4,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;
const PATH_RE = /^[A-Za-z0-9._\/-]{1,160}$/;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

/* схема должна быть объявлена до готовности приложения */
try {
    const { protocol } = require("electron");

    if (protocol && typeof protocol.registerSchemesAsPrivileged === "function") {
        protocol.registerSchemesAsPrivileged([{
            scheme: SCHEME,
            privileges: {
                standard: true,
                secure: true,
                supportFetchAPI: true,
                stream: true
            }
        }]);
    }
} catch {
    /* вне Electron схема не нужна */
}

const MIME = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".mp4": "video/mp4",
    ".webm": "video/webm"
};

const SDK_FILES = {
    "sdk.js": "deckbox-sdk.js",
    "ui.css": "deckbox-ui.css"
};

function str(value, field, max, required) {
    if (value === undefined || value === null) {
        if (required) throw new Error(field + ": обязательное поле");
        return "";
    }

    if (typeof value !== "string") throw new Error(field + ": нужна строка");
    if (value.length > max) throw new Error(field + ": длиннее " + max + " символов");
    if (CONTROL_RE.test(value)) throw new Error(field + ": управляющие символы запрещены");

    const out = value.trim();

    if (required && !out) throw new Error(field + ": пустое значение");

    return out;
}

function safePath(value, field) {
    if (
        !PATH_RE.test(value) ||
        value.startsWith("/") ||
        value.startsWith("__deck/") ||
        value.split("/").some(part => !part || part === "." || part === "..")
    ) {
        throw new Error(field + ": недопустимый путь");
    }

    return value;
}

function isArchive(buffer) {
    return Buffer.isBuffer(buffer) &&
        buffer.length > 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 3 &&
        buffer[3] === 4;
}

function build(raw, fileName, zip) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("manifest.json должен быть объектом");
    }

    if (raw.schema !== 2) throw new Error("schema: для пакета нужно 2");

    const id = str(raw.id, "id", 32, true);

    if (!ID_RE.test(id)) throw new Error("id: только a-z, 0-9 и дефис");

    if (fileName !== undefined && fileName !== id + ".deckapp") {
        throw new Error("имя файла должно быть " + id + ".deckapp");
    }

    const name = str(raw.name, "name", 40, true);
    const version = str(raw.version, "version", 16, true);

    if (!VERSION_RE.test(version)) throw new Error("version: нужен вид 1.2.3");

    const author = str(raw.author, "author", 40, false);
    const description = str(raw.description, "description", 240, false);
    const category = str(raw.category, "category", 24, false) || "apps";

    if (!CATEGORY_RE.test(category)) throw new Error("category: только a-z, 0-9 и дефис");

    const brand = str(raw.brand, "brand", 7, false) || "#6750a4";

    if (!BRAND_RE.test(brand)) throw new Error("brand: нужен цвет вида #rrggbb");

    let hosts = [];

    if (raw.hosts !== undefined) {
        if (!Array.isArray(raw.hosts) || raw.hosts.length > 16) {
            throw new Error("hosts: список до 16 доменов");
        }

        hosts = raw.hosts.map(host => {
            if (typeof host !== "string" || host !== host.toLowerCase() || !HOST_RE.test(host)) {
                throw new Error("hosts: недопустимый домен " + JSON.stringify(host));
            }

            return host;
        });
    }

    const entry = safePath(str(raw.entry, "entry", 160, false) || "index.html", "entry");

    if (!/\.html?$/i.test(entry) || !zip.has(entry)) {
        throw new Error("entry: html-файл не найден в пакете");
    }

    for (const file of zip.names()) {
        if (file.startsWith("__deck/")) throw new Error("папка __deck зарезервирована");
    }

    let icon = "";
    const iconPath = str(raw.icon, "icon", 160, false);

    if (iconPath) {
        safePath(iconPath, "icon");

        const data = zip.read(iconPath);

        if (!data) throw new Error("icon: файл не найден в пакете");
        if (data.length > MAX_ICON) throw new Error("icon: больше " + MAX_ICON + " байт");

        const ext = path.extname(iconPath).toLowerCase();

        if (ext === ".png" && data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) {
            icon = "data:image/png;base64," + data.toString("base64");
        } else if (ext === ".svg") {
            icon = "data:image/svg+xml;base64," + data.toString("base64");
        } else {
            throw new Error("icon: нужен png или svg");
        }
    }

    let order = 100;

    if (raw.order !== undefined) {
        if (!Number.isInteger(raw.order) || raw.order < 0 || raw.order > 999) {
            throw new Error("order: целое число 0-999");
        }

        order = raw.order;
    }

    return Object.freeze({
        id,
        name,
        version,
        author,
        description,
        category,
        brand,
        icon,
        url: SCHEME + "://" + id + "/" + entry,
        entry,
        hosts: Object.freeze([...hosts]),
        userAgent: "",
        tv: false,
        order,
        package: true
    });
}

function fromZip(zip, fileName) {
    const buffer = zip.read("manifest.json");

    if (!buffer) throw new Error("manifest.json не найден в корне пакета");
    if (buffer.length > MAX_MANIFEST) throw new Error("manifest.json слишком большой");

    let source = buffer.toString("utf8");

    if (source.charCodeAt(0) === 0xfeff) source = source.slice(1);

    return build(JSON.parse(source), fileName, zip);
}

function parseArchive(buffer, fileName) {
    if (buffer.length > MAX_ARCHIVE) throw new Error("пакет больше " + MAX_ARCHIVE + " байт");

    return fromZip(zipReader.open(buffer), fileName);
}

const cache = new Map();

function load(id) {
    if (typeof id !== "string" || !ID_RE.test(id)) return null;

    const dir = require("./deckapp.cjs").userDir();

    if (!dir) return null;

    const file = path.join(dir, id + ".deckapp");

    let stat;

    try {
        stat = fs.statSync(file);
    } catch {
        return null;
    }

    if (!stat.isFile() || stat.size > MAX_ARCHIVE) return null;

    const key = stat.mtimeMs + ":" + stat.size;
    const hit = cache.get(id);

    if (hit && hit.key === key) return hit;

    const buffer = fs.readFileSync(file);

    if (!isArchive(buffer)) return null;

    const zip = zipReader.open(buffer);
    const manifest = fromZip(zip, id + ".deckapp");
    const entry = { key, zip, manifest };

    cache.set(id, entry);

    return entry;
}

function policy(hosts) {
    const remote = hosts.map(host => "https://" + host).join(" ");
    const extra = remote ? " " + remote : "";
    const self = Q + "self" + Q;
    const none = Q + "none" + Q;

    return [
        "default-src " + self,
        "script-src " + self,
        "style-src " + self + " " + Q + "unsafe-inline" + Q,
        "img-src " + self + " data: blob:" + extra,
        "media-src " + self + " data: blob:" + extra,
        "font-src " + self + " data:" + extra,
        "connect-src " + self + extra,
        "object-src " + none,
        "base-uri " + none,
        "form-action " + none
    ].join("; ");
}

function permitted(value, item) {
    let url;

    try {
        url = new URL(value);
    } catch {
        return false;
    }

    if (url.protocol === SCHEME + ":") return url.hostname === item.id;
    if (url.protocol === "data:" || url.protocol === "blob:") return true;
    if (url.protocol === "https:") return item.hosts.includes(url.hostname) && !url.port;

    return false;
}

function allowedNavigation(item, value) {
    try {
        const url = new URL(value);

        return url.protocol === SCHEME + ":" && url.hostname === item.id;
    } catch {
        return false;
    }
}

function sdkFile(name) {
    if (!Object.hasOwn(SDK_FILES, name)) return null;

    try {
        return fs.readFileSync(path.join(__dirname, "..", "sdk", SDK_FILES[name]));
    } catch {
        return null;
    }
}

function inject(body) {
    const tag = "<link rel=\"stylesheet\" href=\"/__deck/ui.css\"><script src=\"/__deck/sdk.js\"></script>";
    const html = body.toString("utf8");

    return Buffer.from(
        /<head[^>]*>/i.test(html)
            ? html.replace(/<head[^>]*>/i, match => match + tag)
            : tag + html,
        "utf8"
    );
}

function reply(status, body, headers) {
    return new Response(body, { status, headers });
}

async function serve(pkg, request, csp) {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return reply(405, "Method Not Allowed", { "Content-Type": "text/plain" });
    }

    let url;
    let rel;

    try {
        url = new URL(request.url);
        rel = decodeURIComponent(url.pathname);
    } catch {
        return reply(400, "Bad Request", { "Content-Type": "text/plain" });
    }

    if (url.hostname !== pkg.manifest.id) {
        return reply(403, "Forbidden", { "Content-Type": "text/plain" });
    }

    rel = rel.replace(/^\/+/, "") || pkg.manifest.entry;

    let body = null;

    try {
        if (rel.startsWith("__deck/")) {
            body = sdkFile(rel.slice(7));
        } else if (PATH_RE.test(rel)) {
            body = pkg.zip.read(rel);
        }
    } catch {
        body = null;
    }

    if (!body) return reply(404, "Not Found", { "Content-Type": "text/plain" });

    const type = MIME[path.extname(rel).toLowerCase()] || "application/octet-stream";

    if (type.startsWith("text/html")) body = inject(body);

    const headers = {
        "Content-Type": type,
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
        "Accept-Ranges": "bytes"
    };

    let status = 200;

    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");

    if (range && body.length && (range[1] || range[2])) {
        let start;
        let end;

        if (range[1] === "") {
            start = Math.max(0, body.length - Number(range[2]));
            end = body.length - 1;
        } else {
            start = Number(range[1]);
            end = range[2] === "" ? body.length - 1 : Math.min(Number(range[2]), body.length - 1);
        }

        if (start > end || start >= body.length) {
            return reply(416, "", { "Content-Range": "bytes */" + body.length });
        }

        headers["Content-Range"] = "bytes " + start + "-" + end + "/" + body.length;
        body = body.subarray(start, end + 1);
        status = 206;
    }

    return reply(status, body, headers);
}

function attach(ses, item) {
    const pkg = load(item.id);

    if (!pkg) throw new Error("Пакет приложения недоступен");

    const csp = policy(item.hosts);

    if (ses.protocol.isProtocolHandled(SCHEME)) ses.protocol.unhandle(SCHEME);

    ses.protocol.handle(SCHEME, request => serve(pkg, request, csp));

    ses.webRequest.onBeforeRequest((details, callback) => {
        callback({ cancel: !permitted(details.url, item) });
    });
}

module.exports = {
    MAX_ARCHIVE,
    isArchive,
    parseArchive,
    load,
    policy,
    serve,
    attach,
    allowedNavigation
};
