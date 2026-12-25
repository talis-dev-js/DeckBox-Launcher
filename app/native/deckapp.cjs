"use strict";

/*
 * DECKAPP-072 · формат .deckapp
 *
 * .deckapp — один JSON-файл без кода: адрес сайта, список разрешённых доменов
 * и оформление. Лаунчер открывает его в изолированном окне (см. media.cjs).
 * Права (камера, микрофон, загрузки) форматом не выдаются.
 *
 * Установленные: <userData>/apps/*.deckapp
 * При первом запуске туда копируются приложения с "preinstall": true
 * из store/apps/index.json (маркер .seeded, чтобы удалённое не возвращалось).
 */

const fs = require("node:fs");
const path = require("node:path");

const EXT = ".deckapp";
const SCHEMA = 1;
const MAX_BYTES = 256 * 1024;
const MAX_ICON = 64 * 1024;
const SEED_MARK = ".seeded";

const BUNDLED_DIR = path.join(__dirname, "..", "..", "store", "apps");

const ID_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
const FILE_RE = /^[a-z0-9][a-z0-9-]{0,31}\.deckapp$/;
const VERSION_RE = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const CATEGORY_RE = /^[a-z0-9-]{1,24}$/;
const BRAND_RE = /^#[0-9a-fA-F]{6}$/;
const HOST_RE = /^(?=.{4,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;
const ICON_RE = /^data:image\/(svg\+xml|png)(;charset=utf-8)?(;base64)?,/i;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

let userDirOverride = null;
let seeded = false;

function text(value, field, max, required) {
    if (value === undefined || value === null) {
        if (required) throw new Error(field + ": обязательное поле");
        return "";
    }

    if (typeof value !== "string") {
        throw new Error(field + ": нужна строка");
    }

    if (value.length > max) {
        throw new Error(field + ": длиннее " + max + " символов");
    }

    if (CONTROL_RE.test(value)) {
        throw new Error(field + ": управляющие символы запрещены");
    }

    const result = value.trim();

    if (required && !result) {
        throw new Error(field + ": пустое значение");
    }

    return result;
}

function validate(raw, fileName) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("манифест должен быть объектом");
    }

    if (raw.schema !== SCHEMA) {
        throw new Error("schema: поддерживается только " + SCHEMA);
    }

    const id = text(raw.id, "id", 32, true);

    if (!ID_RE.test(id)) {
        throw new Error("id: только a-z, 0-9 и дефис");
    }

    if (fileName !== undefined && fileName !== id + EXT) {
        throw new Error("имя файла должно быть " + id + EXT);
    }

    const name = text(raw.name, "name", 40, true);

    const version = text(raw.version, "version", 16, true);

    if (!VERSION_RE.test(version)) {
        throw new Error("version: нужен вид 1.2.3");
    }

    const description = text(raw.description, "description", 240, false);

    const category = text(raw.category, "category", 24, false) || "apps";

    if (!CATEGORY_RE.test(category)) {
        throw new Error("category: только a-z, 0-9 и дефис");
    }

    const brand = text(raw.brand, "brand", 7, false) || "#6750a4";

    if (!BRAND_RE.test(brand)) {
        throw new Error("brand: нужен цвет вида #rrggbb");
    }

    const icon = text(raw.icon, "icon", MAX_ICON, false);

    if (icon && !ICON_RE.test(icon)) {
        throw new Error("icon: нужен data:image/svg+xml или data:image/png");
    }

    if (
        !Array.isArray(raw.hosts) ||
        raw.hosts.length < 1 ||
        raw.hosts.length > 16
    ) {
        throw new Error("hosts: нужен список из 1-16 доменов");
    }

    const hosts = raw.hosts.map(host => {
        if (
            typeof host !== "string" ||
            host !== host.toLowerCase() ||
            !HOST_RE.test(host)
        ) {
            throw new Error("hosts: недопустимый домен " + JSON.stringify(host));
        }

        return host;
    });

    const url = text(raw.url, "url", 500, true);

    let parsed;

    try {
        parsed = new URL(url);
    } catch {
        throw new Error("url: некорректный адрес");
    }

    if (parsed.protocol !== "https:") {
        throw new Error("url: разрешён только https");
    }

    if (parsed.username || parsed.password) {
        throw new Error("url: логин и пароль в адресе запрещены");
    }

    if (parsed.port) {
        throw new Error("url: порт запрещён");
    }

    if (!hosts.includes(parsed.hostname)) {
        throw new Error("url: домен " + parsed.hostname + " не указан в hosts");
    }

    const userAgent = text(raw.userAgent, "userAgent", 300, false);

    if (raw.tv !== undefined && typeof raw.tv !== "boolean") {
        throw new Error("tv: нужно true или false");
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
        description,
        category,
        brand,
        icon,
        url: parsed.href,
        hosts: Object.freeze([...hosts]),
        userAgent,
        tv: raw.tv === true,
        order
    });
}

function parseManifest(buffer, fileName) {
    const pkg = require("./deckpkg.cjs");

    if (pkg.isArchive(buffer)) {
        return pkg.parseArchive(buffer, fileName);
    }

    if (buffer.length > MAX_BYTES) {
        throw new Error("файл больше " + MAX_BYTES + " байт");
    }

    let source = buffer.toString("utf8");

    if (source.charCodeAt(0) === 0xFEFF) {
        source = source.slice(1);
    }

    return validate(JSON.parse(source), fileName);
}

function readManifest(file) {
    const info = fs.lstatSync(file);

    if (!info.isFile()) {
        throw new Error("не обычный файл");
    }

    return parseManifest(fs.readFileSync(file), path.basename(file));
}

function userDir() {
    if (userDirOverride) return userDirOverride;

    try {
        return path.join(
            require("electron").app.getPath("userData"),
            "apps"
        );
    } catch {
        return null;
    }
}

function setUserDir(dir) {
    userDirOverride = dir;
    seeded = false;
}

function seed() {
    if (seeded) return;

    const dir = userDir();

    if (!dir) return;

    seeded = true;

    const mark = path.join(dir, SEED_MARK);

    if (fs.existsSync(mark)) return;

    try {
        fs.mkdirSync(dir, { recursive: true });

        const index = JSON.parse(
            fs.readFileSync(path.join(BUNDLED_DIR, "index.json"), "utf8")
        );

        for (const entry of Array.isArray(index.apps) ? index.apps : []) {
            if (
                !entry ||
                entry.preinstall !== true ||
                typeof entry.file !== "string" ||
                !FILE_RE.test(entry.file)
            ) {
                continue;
            }

            try {
                const buffer = fs.readFileSync(path.join(BUNDLED_DIR, entry.file));

                parseManifest(buffer, entry.file);

                const target = path.join(dir, entry.file);

                if (!fs.existsSync(target)) {
                    fs.writeFileSync(target, buffer);
                }
            } catch (error) {
                console.warn("[DeckBox deckapp] seed " + entry.file + ": " + error.message);
            }
        }

        fs.writeFileSync(mark, String(Date.now()));
    } catch (error) {
        console.warn("[DeckBox deckapp] seed: " + error.message);
    }
}

function list() {
    seed();

    const dir = userDir();
    const found = new Map();
    let names = [];

    try {
        names = fs.readdirSync(dir).sort();
    } catch {
        return [];
    }

    for (const name of names) {
        if (!name.endsWith(EXT)) continue;

        try {
            const item = readManifest(path.join(dir, name));

            if (!found.has(item.id)) found.set(item.id, item);
        } catch (error) {
            console.warn("[DeckBox deckapp] " + name + ": " + error.message);
        }
    }

    return [...found.values()].sort(
        (a, b) => a.order - b.order || a.name.localeCompare(b.name)
    );
}

function get(id) {
    if (typeof id !== "string" || !ID_RE.test(id)) return null;

    return list().find(item => item.id === id) || null;
}

module.exports = {
    EXT,
    SCHEMA,
    MAX_BYTES,
    ID_RE,
    FILE_RE,
    validate,
    parseManifest,
    readManifest,
    list,
    get,
    userDir,
    setUserDir
};
