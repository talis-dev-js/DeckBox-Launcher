"use strict";

/*
 * DECKAPP-072 · DeckStore: каталог приложений .deckapp и их установка.
 *
 * Источник — папка в проекте. Чтобы брать каталог с GitHub, подставь адрес папки:
 *   https://raw.githubusercontent.com/talis-dev-js/DeckBox-Launcher/main/store/apps/
 * Остальной код менять не нужно.
 */

const fs = require("node:fs");
const fsp = fs.promises;
const path = require("node:path");
const crypto = require("node:crypto");

const deckapps = require("./deckapp.cjs");

let SOURCE = path.join(__dirname, "..", "..", "store", "apps");

const REMOTE_HOSTS = ["raw.githubusercontent.com"];
const MAX_INDEX = 256 * 1024;

const VERSION_RE = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const CATEGORY_RE = /^[a-z0-9-]{1,24}$/;
const BRAND_RE = /^#[0-9a-fA-F]{6}$/;
const SHA_RE = /^[0-9a-f]{64}$/;

function setSource(value) {
    SOURCE = String(value);
}

async function read(name, max) {
    if (name !== "index.json" && !deckapps.FILE_RE.test(name)) {
        throw new Error("Недопустимое имя файла");
    }

    if (/^https:\/\//i.test(SOURCE)) {
        const url = new URL(name, SOURCE);

        if (url.protocol !== "https:" || !REMOTE_HOSTS.includes(url.hostname)) {
            throw new Error("Недопустимый источник каталога");
        }

        const response = await fetch(url, {
            signal: AbortSignal.timeout(15000),
            redirect: "error"
        });

        if (!response.ok) {
            throw new Error("Сервер ответил " + response.status);
        }

        const buffer = Buffer.from(await response.arrayBuffer());

        if (buffer.length > max) {
            throw new Error("Файл слишком большой");
        }

        return buffer;
    }

    const file = path.join(SOURCE, name);
    const info = await fsp.lstat(file);

    if (!info.isFile() || info.size > max) {
        throw new Error("Недопустимый файл каталога");
    }

    return fsp.readFile(file);
}

function str(value, max) {
    return typeof value === "string" && value.length <= max
        ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim()
        : "";
}

function entry(raw) {
    if (!raw || typeof raw !== "object") return null;

    const id = str(raw.id, 32);
    const name = str(raw.name, 40);
    const version = str(raw.version, 16);
    const category = str(raw.category, 24) || "apps";
    const brand = str(raw.brand, 7) || "#6750a4";

    if (
        !deckapps.ID_RE.test(id) ||
        raw.file !== id + deckapps.EXT ||
        !name ||
        !VERSION_RE.test(version) ||
        !CATEGORY_RE.test(category) ||
        !BRAND_RE.test(brand) ||
        typeof raw.sha256 !== "string" ||
        !SHA_RE.test(raw.sha256)
    ) {
        return null;
    }

    return {
        id,
        name,
        version,
        description: str(raw.description, 240),
        category,
        brand,
        file: raw.file,
        sha256: raw.sha256
    };
}

async function entries() {
    const raw = JSON.parse((await read("index.json", MAX_INDEX)).toString("utf8"));

    if (
        !raw ||
        raw.schema !== 1 ||
        !Array.isArray(raw.apps) ||
        raw.apps.length > 200
    ) {
        throw new Error("Каталог повреждён");
    }

    const seen = new Set();
    const out = [];

    for (const item of raw.apps) {
        const e = entry(item);

        if (!e || seen.has(e.id)) {
            console.warn("[DeckBox deckstore] пропущена запись каталога");
            continue;
        }

        seen.add(e.id);
        out.push(e);
    }

    return out;
}

async function catalog() {
    const have = new Map(deckapps.list().map(item => [item.id, item]));

    return (await entries()).map(e => {
        const own = have.get(e.id);

        return {
            id: e.id,
            name: e.name,
            version: e.version,
            description: e.description,
            category: e.category,
            brand: e.brand,
            installed: Boolean(own),
            installedVersion: own ? own.version : "",
            update: Boolean(own) && own.version !== e.version
        };
    });
}

async function install(id) {
    if (typeof id !== "string" || !deckapps.ID_RE.test(id)) {
        throw new Error("Недопустимый id");
    }

    const e = (await entries()).find(item => item.id === id);

    if (!e) {
        throw new Error("Приложения нет в каталоге");
    }

    const buffer = await read(e.file, require("./deckpkg.cjs").MAX_ARCHIVE);

    const hash = crypto.createHash("sha256").update(buffer).digest("hex");

    if (hash !== e.sha256) {
        throw new Error("Контрольная сумма не совпала, приложение не установлено");
    }

    const manifest = deckapps.parseManifest(buffer, e.file);

    if (manifest.id !== e.id) {
        throw new Error("Манифест не соответствует каталогу");
    }

    const dir = deckapps.userDir();

    if (!dir) {
        throw new Error("Папка данных недоступна");
    }

    await fsp.mkdir(dir, { recursive: true });

    const target = path.join(dir, e.file);
    const temp = target + ".tmp";

    await fsp.writeFile(temp, buffer);
    await fsp.rename(temp, target);

    return true;
}

async function uninstall(id) {
    if (typeof id !== "string" || !deckapps.ID_RE.test(id)) {
        throw new Error("Недопустимый id");
    }

    const dir = deckapps.userDir();

    if (!dir) {
        throw new Error("Папка данных недоступна");
    }

    try {
        await fsp.unlink(path.join(dir, id + deckapps.EXT));
    } catch (error) {
        if (error.code === "ENOENT") return false;
        throw error;
    }

    // вместе с приложением стираем вход в аккаунт
    try {
        const { session } = require("electron");

        await session
            .fromPartition("persist:deckbox-media-" + id)
            .clearStorageData();
    } catch {
        /* вне Electron сессии нет */
    }

    return true;
}

module.exports = { catalog, install, uninstall, setSource };
