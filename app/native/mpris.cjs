"use strict";
/* ISLAND-077A: MPRIS-плеер через busctl (без playerctl). Интерфейс имя шины не передаёт. */
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { fileURLToPath } = require("node:url");

const run = promisify(execFile);
const PREFIX = "org.mpris.MediaPlayer2.";
const NAME_RE = /^org\.mpris\.MediaPlayer2\.[A-Za-z0-9_.-]{1,120}$/;
const OBJECT = "/org/mpris/MediaPlayer2";
const IFACE = "org.mpris.MediaPlayer2.Player";
const PROPS = "org.freedesktop.DBus.Properties";
const MAX_ART = 6 * 1024 * 1024;
const METHODS = {
    play: "Play",
    pause: "Pause",
    toggle: "PlayPause",
    next: "Next",
    previous: "Previous"
};
const EXEC = {
    timeout: 2500,
    maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, LC_ALL: "C" }
};

let nativeImage = null;
try {
    const electron = require("electron");
    if (electron && electron.nativeImage) nativeImage = electron.nativeImage;
} catch {}

let current = "";
let artCache = { key: "", art: "" };

async function bus(args) {
    const { stdout } = await run("busctl", ["--user", ...args], EXEC);
    return stdout;
}

async function listPlayers() {
    const out = await bus(["list", "--no-legend"]);
    const names = [];
    for (const line of out.split("\n")) {
        const name = line.trim().split(/\s+/)[0];
        if (NAME_RE.test(name) && !names.includes(name)) names.push(name);
    }
    return names.slice(0, 6);
}

const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 200);

function seconds(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.round(n / 1e5) / 10 : 0;
}

async function read(name) {
    const out = await bus([
        "--json=short", "call", name, OBJECT, PROPS, "GetAll", "s", IFACE
    ]);
    const props = JSON.parse(out)?.data?.[0];
    if (!props || typeof props !== "object") return null;

    const get = (key) => props[key]?.data;
    const meta = get("Metadata") && typeof get("Metadata") === "object"
        ? get("Metadata")
        : {};
    const m = (key) => meta[key]?.data;
    const artist = Array.isArray(m("xesam:artist"))
        ? m("xesam:artist").join(", ")
        : m("xesam:artist");

    return {
        name,
        status: String(get("PlaybackStatus") || "Stopped"),
        title: clean(m("xesam:title")),
        artist: clean(artist),
        album: clean(m("xesam:album")),
        artUrl: String(m("mpris:artUrl") || ""),
        length: seconds(m("mpris:length")),
        position: seconds(get("Position")),
        canNext: get("CanGoNext") === true,
        canPrevious: get("CanGoPrevious") === true,
        canToggle: get("CanPlay") === true || get("CanPause") === true
    };
}

async function pick() {
    const names = await listPlayers();
    const results = await Promise.allSettled(names.map(read));
    const found = results
        .map((r) => (r.status === "fulfilled" ? r.value : null))
        .filter((p) => p && (p.status === "Playing" || p.status === "Paused"));
    found.sort((a, b) => (a.status === "Playing" ? 0 : 1) - (b.status === "Playing" ? 0 : 1));
    return found[0] || null;
}

function mimeOf(buf) {
    if (buf.length < 12) return "";
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
    return "";
}

function toDataUrl(buf) {
    const mime = mimeOf(buf);
    if (!mime) return "";

    if (nativeImage) {
        let img = nativeImage.createFromBuffer(buf);
        if (!img.isEmpty()) {
            const { width, height } = img.getSize();
            if (Math.max(width, height) > 320) {
                img = img.resize(width >= height ? { width: 320 } : { height: 320 });
            }
            return "data:image/jpeg;base64," + img.toJPEG(88).toString("base64");
        }
    }

    return buf.length <= 700 * 1024
        ? `data:${mime};base64,${buf.toString("base64")}`
        : "";
}

function allowedFile(file) {
    const target = path.resolve(file);
    const uid = typeof process.getuid === "function" ? process.getuid() : "";
    const roots = [os.homedir(), os.tmpdir(), "/tmp", "/var/tmp", `/run/user/${uid}`];
    return roots.some((root) => {
        if (!root) return false;
        const base = path.resolve(root);
        return target === base || target.startsWith(base + path.sep);
    });
}

function safeHost(url) {
    try {
        const u = new URL(url);
        const h = u.hostname.toLowerCase();
        if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
        if (h === "localhost" || h.endsWith(".local") || h.endsWith(".localhost")) return false;
        if (h.includes(":") || /^[0-9.]+$/.test(h)) return false;
        return true;
    } catch {
        return false;
    }
}

/* key === "" — обложки нет; data отдаётся только если ключ изменился. */
async function loadArt(url, known) {
    if (!url) return { key: "" };

    try {
        let key = "";
        let fetcher = null;

        if (url.startsWith("file://")) {
            const file = fileURLToPath(url);
            if (!allowedFile(file)) return { key: "" };
            const st = await fs.stat(file);
            if (!st.isFile() || st.size > MAX_ART) return { key: "" };
            key = `f:${file}:${st.mtimeMs}:${st.size}`;
            fetcher = () => fs.readFile(file);
        } else if (url.startsWith("https://") && safeHost(url)) {
            key = `u:${url}`;
            fetcher = async () => {
                const res = await fetch(url, {
                    signal: AbortSignal.timeout(4000),
                    redirect: "error"
                });
                if (!res.ok) throw new Error("http " + res.status);
                const buf = Buffer.from(await res.arrayBuffer());
                if (buf.length > MAX_ART) throw new Error("too big");
                return buf;
            };
        } else {
            return { key: "" };
        }

        if (key === known) return { key };
        if (key === artCache.key) return { key, data: artCache.art };

        let data = "";
        try {
            data = toDataUrl(await fetcher());
        } catch {
            data = "";
        }
        artCache = { key, art: data };
        return { key, data };
    } catch {
        return { key: "" };
    }
}

async function state(knownArtKey) {
    try {
        const p = await pick();
        if (!p) {
            current = "";
            return { ok: true, active: false };
        }
        current = p.name;

        const art = await loadArt(p.artUrl, String(knownArtKey || ""));
        const out = {
            ok: true,
            active: true,
            player: p.name.slice(PREFIX.length).split(".")[0],
            status: p.status,
            title: p.title,
            artist: p.artist,
            album: p.album,
            length: p.length,
            position: p.position,
            canNext: p.canNext,
            canPrevious: p.canPrevious,
            canToggle: p.canToggle,
            artKey: art.key
        };
        if (art.data !== undefined) out.art = art.data;
        return out;
    } catch (error) {
        return {
            ok: false,
            active: false,
            error: String(error?.message || error).slice(0, 160)
        };
    }
}

async function command(cmd) {
    const key = String(cmd);
    if (!Object.hasOwn(METHODS, key)) return { ok: false, error: "unknown-command" };

    try {
        let name = current;
        if (!NAME_RE.test(name)) {
            const p = await pick();
            name = p ? p.name : "";
            current = name;
        }
        if (!name) return { ok: false, error: "no-player" };

        await bus(["call", name, OBJECT, IFACE, METHODS[key]]);
        return { ok: true };
    } catch (error) {
        return { ok: false, error: String(error?.message || error).slice(0, 160) };
    }
}

function register(ipcMain) {
    ipcMain.handle("deck-player-state", (_event, known) =>
        state(typeof known === "string" ? known.slice(0, 400) : "")
    );
    ipcMain.handle("deck-player-command", (_event, cmd) => command(cmd));
}

module.exports = { register, state, command };
