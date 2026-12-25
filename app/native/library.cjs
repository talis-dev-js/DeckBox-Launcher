"use strict";

/* DeckBox: автоматическая библиотека (Steam, .desktop, Flatpak) */

const fsp = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const electron = () => require("electron");

const HOME = os.homedir();
const BS = String.fromCharCode(92);

const LANG = (() => {
    const code = String(process.env.LANG || "en").slice(0, 2).toLowerCase();
    return /^[a-z][a-z]$/.test(code) ? code : "en";
})();

const STEAM_ROOTS = [
    path.join(HOME, ".local/share/Steam"),
    path.join(HOME, ".steam/steam"),
    path.join(HOME, ".var/app/com.valvesoftware.Steam/.local/share/Steam")
];

const STEAM_SKIP = /^(Proton|Steam Linux Runtime|Steamworks Common Redistributables|SteamVR)/i;

const ICON_BASES = [
    path.join(HOME, ".local/share/icons/hicolor"),
    "/usr/share/icons/hicolor",
    "/var/lib/flatpak/exports/share/icons/hicolor",
    path.join(HOME, ".local/share/flatpak/exports/share/icons/hicolor")
];

const ICON_SIZES = [
    "256x256", "512x512", "128x128", "192x192", "96x96", "64x64", "48x48"
];

const MAX_ICON = 400000;
const CACHE_MS = 5000;

let cache = { time: 0, items: [], map: new Map() };
let pending = null;
const iconCache = new Map();

async function readText(file) {
    try {
        return await fsp.readFile(file, "utf8");
    } catch {
        return "";
    }
}

async function exists(file) {
    try {
        await fsp.access(file);
        return true;
    } catch {
        return false;
    }
}

/* ---------- .desktop ---------- */

function parseDesktop(text) {
    const entry = {};
    let inside = false;

    for (const raw of text.split("\n")) {
        const line = raw.trim();

        if (!line || line.startsWith("#")) continue;

        if (line.startsWith("[")) {
            inside = line === "[Desktop Entry]";
            continue;
        }

        if (!inside) continue;

        const eq = line.indexOf("=");
        if (eq < 1) continue;

        entry[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
    }

    return entry;
}

function splitExec(line) {
    const out = [];
    let current = "";
    let quoted = false;
    let has = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];

        if (quoted) {
            if (ch === BS && i + 1 < line.length) {
                current += line[++i];
            } else if (ch === String.fromCharCode(34)) {
                quoted = false;
            } else {
                current += ch;
            }
        } else if (ch === String.fromCharCode(34)) {
            quoted = true;
            has = true;
        } else if (ch === " " || ch === "\t") {
            if (current || has) out.push(current);
            current = "";
            has = false;
        } else if (ch === BS && i + 1 < line.length) {
            current += line[++i];
        } else {
            current += ch;
        }
    }

    if (current || has) out.push(current);

    return out;
}

function execArgs(exec) {
    const args = [];

    for (const token of splitExec(exec)) {
        if (/^%[fFuUdDnNickvm]$/.test(token)) continue;

        args.push(
            token
                .replace(/%[fFuUdDnNickvm]/g, "")
                .replace(/%%/g, "%")
        );
    }

    return args;
}

function desktopDirs() {
    const dirs = [
        path.join(HOME, ".local/share/applications"),
        path.join(HOME, ".local/share/flatpak/exports/share/applications")
    ];

    const data = String(
        process.env.XDG_DATA_DIRS || "/usr/local/share:/usr/share"
    );

    for (const base of data.split(":")) {
        if (base) dirs.push(path.join(base, "applications"));
    }

    dirs.push("/var/lib/flatpak/exports/share/applications");

    return [...new Set(dirs)];
}

async function desktopApps() {
    const items = [];
    const seen = new Set();

    for (const dir of desktopDirs()) {
        let files = [];

        try {
            files = await fsp.readdir(dir);
        } catch {
            continue;
        }

        for (const file of files) {
            if (!file.endsWith(".desktop") || seen.has(file)) continue;

            seen.add(file);

            const entry = parseDesktop(
                await readText(path.join(dir, file))
            );

            const exec = entry.Exec || "";
            const name = entry["Name[" + LANG + "]"] || entry.Name || "";
            const cats = (entry.Categories || "").split(";");

            if (entry.Type !== "Application" || !name || !exec) continue;
            if (entry.NoDisplay === "true" || entry.Hidden === "true") continue;
            if (entry.Terminal === "true") continue;
            if (cats.includes("Settings") || cats.includes("Screensaver")) continue;
            if (/deckbox/i.test(name + " " + exec)) continue;

            const argv = execArgs(exec);
            if (!argv.length) continue;

            const steam = exec.match(/steam:\/\/rungameid\/(\d+)/);

            items.push({
                kind: "desktop",
                id: "lib.d." + file
                    .replace(/\.desktop$/, "")
                    .replace(/[^A-Za-z0-9._-]/g, "_"),
                name,
                game: cats.includes("Game"),
                iconName: entry.Icon || "",
                icon: "",
                argv,
                cwd: entry.Path || "",
                steamId: steam ? steam[1] : ""
            });
        }
    }

    return items;
}

/* ---------- Steam ---------- */

async function steamGames() {
    const roots = new Set();

    for (const root of STEAM_ROOTS) {
        try {
            roots.add(await fsp.realpath(root));
        } catch {}
    }

    const libs = new Set();

    for (const root of roots) {
        libs.add(path.join(root, "steamapps"));

        const vdf = await readText(
            path.join(root, "steamapps/libraryfolders.vdf")
        );

        for (const match of vdf.matchAll(/"path"\s+"([^"]+)"/g)) {
            libs.add(path.join(match[1], "steamapps"));
        }
    }

    const games = [];
    const seen = new Set();

    for (const lib of libs) {
        let files = [];

        try {
            files = await fsp.readdir(lib);
        } catch {
            continue;
        }

        for (const file of files) {
            if (!/^appmanifest_\d+\.acf$/.test(file)) continue;

            const text = await readText(path.join(lib, file));

            const id = (text.match(/"appid"\s+"(\d+)"/) || [])[1];
            const name = (text.match(/"name"\s+"([^"]+)"/) || [])[1];
            const flags = Number(
                (text.match(/"StateFlags"\s+"(\d+)"/) || [])[1] || 0
            );

            if (!id || !name || seen.has(id)) continue;
            if (!(flags & 4)) continue;
            if (STEAM_SKIP.test(name)) continue;

            seen.add(id);

            games.push({
                kind: "steam",
                id: "lib.s" + id,
                name,
                game: true,
                iconName: "",
                icon: "https://cdn.cloudflare.steamstatic.com/steam/apps/" + id + "/header.jpg",
                steamId: id
            });
        }
    }

    return games;
}

/* ---------- иконки ---------- */

async function readIcon(file) {
    const ext = path.extname(file).toLowerCase();

    const mime = ext === ".png"
        ? "image/png"
        : ext === ".svg" ? "image/svg+xml" : "";

    if (!mime) return "";

    try {
        const stat = await fsp.stat(file);

        if (!stat.isFile() || stat.size > MAX_ICON) return "";

        const data = await fsp.readFile(file);

        return "data:" + mime + ";base64," + data.toString("base64");
    } catch {
        return "";
    }
}

async function findIcon(name) {
    if (!name) return "";

    if (iconCache.has(name)) return iconCache.get(name);

    let result = "";

    if (path.isAbsolute(name)) {
        result = await readIcon(name);
    } else if (/^[A-Za-z0-9._+-]+$/.test(name)) {
        const candidates = [];

        for (const base of ICON_BASES) {
            for (const size of ICON_SIZES) {
                candidates.push(
                    path.join(base, size, "apps", name + ".png")
                );
            }

            candidates.push(
                path.join(base, "scalable/apps", name + ".svg")
            );
        }

        candidates.push(
            path.join("/usr/share/pixmaps", name + ".png"),
            path.join("/usr/share/pixmaps", name + ".svg")
        );

        for (const file of candidates) {
            if (!(await exists(file))) continue;

            result = await readIcon(file);

            if (result) break;
        }
    }

    iconCache.set(name, result);

    return result;
}

/* ---------- сборка списка ---------- */

async function scan() {
    let steam = [];
    let desktop = [];

    try { steam = await steamGames(); } catch {}
    try { desktop = await desktopApps(); } catch {}

    const steamIds = new Set(steam.map(item => item.steamId));

    const all = [
        ...steam,
        ...desktop.filter(
            item => !item.steamId || !steamIds.has(item.steamId)
        )
    ];

    const ids = new Set();

    for (const item of all) {
        let id = item.id;
        let n = 2;

        while (ids.has(id)) id = item.id + "-" + n++;

        item.id = id;
        ids.add(id);
    }

    all.sort((a, b) => a.name.localeCompare(b.name, LANG));

    await Promise.all(all.map(async item => {
        if (!item.icon) item.icon = await findIcon(item.iconName);
    }));

    cache = {
        time: Date.now(),
        items: all.map(item => ({
            id: item.id,
            name: item.name,
            icon: item.icon,
            game: item.game,
            source: item.kind
        })),
        map: new Map(all.map(item => [item.id, item]))
    };
}

async function list() {
    if (!cache.time || Date.now() - cache.time > CACHE_MS) {
        if (!pending) {
            pending = scan().finally(() => { pending = null; });
        }

        await pending;
    }

    return cache.items;
}

/* ---------- запуск ---------- */

async function launch(id) {
    if (typeof id !== "string" || id.length > 200) return false;

    if (!cache.map.has(id)) await list();

    const target = cache.map.get(id);

    if (!target) return false;

    if (target.kind === "steam") {
        if (!/^\d{1,10}$/.test(target.steamId)) return false;

        await electron().shell.openExternal("steam://run/" + target.steamId);

        return true;
    }

    const [command, ...args] = target.argv;

    if (!command) return false;

    const cwd = target.cwd && await exists(target.cwd)
        ? target.cwd
        : HOME;

    return await new Promise(resolve => {
        let child;

        try {
            child = spawn(command, args, {
                cwd,
                detached: true,
                stdio: "ignore",
                env: process.env
            });
        } catch {
            resolve(false);
            return;
        }

        child.once("error", () => resolve(false));

        child.once("spawn", () => {
            child.unref();
            resolve(true);
        });
    });
}

module.exports = { list, launch };
