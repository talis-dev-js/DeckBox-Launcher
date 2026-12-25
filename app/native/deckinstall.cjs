"use strict";

const fs = require("fs");
const fsp = fs.promises;
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const pkg = require("./deckpkg.cjs");

const deckapps = () => require("./deckapp.cjs");

const EXT = ".deckapp";
const MAX_DEPTH = 3;
const MAX_FOUND = 200;
const MAX_DIRS = 3000;
const SKIP = new Set(["node_modules", "proc", "sys", "dev", "lost+found"]);

let customRoots = null;
let last = [];

function text(value, max) {
    return typeof value === "string" ? value.slice(0, max) : "";
}

function defaultRoots() {
    const home = os.homedir();
    let user = "";

    try {
        user = os.userInfo().username;
    } catch {
        user = "";
    }

    const list = ["Загрузки", "Downloads", "Рабочий стол", "Desktop"]
        .map(name => path.join(home, name));

    if (user) {
        list.push(path.join("/run/media", user));
        list.push(path.join("/media", user));
    }

    list.push("/media", "/mnt");

    return list;
}

function roots() {
    return customRoots || defaultRoots();
}

function _setRoots(list) {
    customRoots = Array.isArray(list) ? list : null;
}

async function walk(dir, depth, out, state) {
    if (out.length >= MAX_FOUND || state.dirs >= MAX_DIRS) return;

    state.dirs += 1;

    let items;

    try {
        items = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
        return;
    }

    for (const item of items) {
        if (out.length >= MAX_FOUND) return;
        if (item.name.startsWith(".")) continue;

        const full = path.join(dir, item.name);

        if (item.isDirectory()) {
            if (depth < MAX_DEPTH && !SKIP.has(item.name)) {
                await walk(full, depth + 1, out, state);
            }

            continue;
        }

        if (!item.isFile() || !item.name.toLowerCase().endsWith(EXT)) continue;

        try {
            const info = await fsp.lstat(full);

            if (info.isFile() && info.size > 0 && info.size <= pkg.MAX_ARCHIVE) {
                out.push({ file: full, size: info.size, mtime: info.mtimeMs });
            }
        } catch {
            continue;
        }
    }
}

async function scan() {
    try {
        const out = [];
        const state = { dirs: 0 };
        const seen = new Set();

        for (const root of roots()) {
            let real;

            try {
                real = await fsp.realpath(root);
            } catch {
                continue;
            }

            if (seen.has(real)) continue;

            seen.add(real);
            await walk(real, 0, out, state);
        }

        const unique = new Map();

        for (const item of out) unique.set(item.file, item);

        last = Array.from(unique.values()).sort((a, b) => b.mtime - a.mtime);

        const home = os.homedir();

        return last.map((item, n) => {
            const dir = path.dirname(item.file);
            const inHome = dir === home || dir.startsWith(home + path.sep);

            return {
                n,
                name: path.basename(item.file),
                where: inHome ? "~" + dir.slice(home.length) : dir,
                size: item.size
            };
        });
    } catch {
        last = [];

        return [];
    }
}

async function readCandidate(n) {
    if (!Number.isInteger(n) || n < 0 || n >= last.length) {
        throw new Error("Сначала обновите список файлов");
    }

    const file = last[n].file;
    const info = await fsp.lstat(file);

    if (!info.isFile() || info.size === 0 || info.size > pkg.MAX_ARCHIVE) {
        throw new Error("Недопустимый файл");
    }

    const buffer = await fsp.readFile(file);

    if (buffer.length > pkg.MAX_ARCHIVE) {
        throw new Error("Файл слишком большой");
    }

    const hash = crypto.createHash("sha256").update(buffer).digest("hex");

    return { file, buffer, hash };
}

function parse(buffer, file) {
    return deckapps().parseManifest(buffer);
}

async function existing(id) {
    try {
        const dir = deckapps().userDir();

        if (!dir) return null;

        const m = deckapps().readManifest(path.join(dir, id + EXT));

        return {
            name: text(m.name, 60),
            version: text(m.version, 20),
            author: text(m.author, 60)
        };
    } catch {
        return null;
    }
}

async function inspectFile(n) {
    const c = await readCandidate(n);
    const m = parse(c.buffer, c.file);
    const old = await existing(m.id);
    const author = text(m.author, 60);

    return {
        n,
        hash: c.hash,
        id: m.id,
        name: text(m.name, 60),
        version: text(m.version, 20),
        author,
        description: text(m.description, 300),
        hosts: Array.isArray(m.hosts)
            ? m.hosts.filter(h => typeof h === "string").slice(0, 16)
            : [],
        kind: pkg.isArchive(c.buffer) ? 2 : 1,
        size: c.buffer.length,
        installed: old,
        sameAuthor: !!old && old.author === author
    };
}

async function installFile(n, hash) {
    if (typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)) {
        throw new Error("Недопустимая контрольная сумма");
    }

    const c = await readCandidate(n);

    if (c.hash !== hash) {
        throw new Error("Файл изменился после проверки, обновите список");
    }

    const m = parse(c.buffer, c.file);

    if (typeof m.id !== "string" || !deckapps().ID_RE.test(m.id)) {
        throw new Error("Недопустимый id");
    }

    const dir = deckapps().userDir();

    if (!dir) throw new Error("Папка данных недоступна");

    await fsp.mkdir(dir, { recursive: true });

    const target = path.join(dir, m.id + EXT);
    const temp = target + ".tmp";

    await fsp.writeFile(temp, c.buffer);
    await fsp.rename(temp, target);

    return { id: m.id, name: text(m.name, 60) };
}

function safe(fn) {
    return async (...args) => {
        try {
            return Object.assign({ ok: true }, await fn(...args));
        } catch (error) {
            const message = error && error.message ? error.message : String(error);

            return { ok: false, error: message.slice(0, 200) };
        }
    };
}

module.exports = {
    scan,
    inspect: safe(inspectFile),
    installFile: safe(installFile),
    _setRoots
};
