"use strict";

/* STEAM-001 · подключение клиента Steam, его загрузки и установка игр */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

/* EAppState: 256 обновление идёт, 512 пауза, 1024 начато, 524288 выделение места,
   1048576 скачивание, 2097152 распаковка, 4194304 запись */
const ACTIVE = 256 | 1024 | 524288 | 1048576 | 2097152 | 4194304;
const PAUSED = 512;

function whichReal(name) {
    const dirs = String(process.env.PATH || "").split(path.delimiter).concat(["/usr/bin", "/usr/local/bin"]);

    for (const dir of dirs) {
        if (!dir) continue;

        try {
            const file = path.join(dir, name);

            fs.accessSync(file, fs.constants.X_OK);

            if (fs.statSync(file).isFile()) return true;
        } catch {
            continue;
        }
    }

    return false;
}

function commsReal() {
    const out = [];

    try {
        for (const n of fs.readdirSync("/proc")) {
            if (!/^[0-9]+$/.test(n)) continue;

            try {
                out.push(fs.readFileSync("/proc/" + n + "/comm", "utf8").trim());
            } catch {
                continue;
            }
        }
    } catch {
        return out;
    }

    return out;
}

function startReal(args) {
    try {
        const child = spawn("steam", args, { detached: true, stdio: "ignore" });

        child.on("error", () => {});
        child.unref();

        return true;
    } catch {
        return false;
    }
}

const env = {
    home: () => os.homedir(),
    which: whichReal,
    comms: commsReal,
    start: startReal,
    now: () => Date.now(),
    sleep: ms => new Promise(resolve => setTimeout(resolve, ms))
};

function _env(o) {
    Object.assign(env, o);
}

function roots() {
    const h = env.home();
    const out = [];

    for (const p of [path.join(h, ".local/share/Steam"), path.join(h, ".steam/steam")]) {
        try {
            const real = fs.realpathSync(p);

            if (!out.includes(real)) out.push(real);
        } catch {
            continue;
        }
    }

    return out;
}

function activeUser() {
    try {
        const text = fs.readFileSync(path.join(env.home(), ".steam/registry.vdf"), "utf8");
        const m = /"ActiveUser"\s+"([0-9]+)"/.exec(text);

        return m ? Number(m[1]) : 0;
    } catch {
        return 0;
    }
}

function account() {
    for (const root of roots()) {
        let text;

        try {
            text = fs.readFileSync(path.join(root, "config/loginusers.vdf"), "utf8");
        } catch {
            continue;
        }

        const re = /"([0-9]{17})"\s*\{([^}]*)\}/g;
        let best = null;
        let m;

        while ((m = re.exec(text))) {
            const name = /"PersonaName"\s+"([^"]*)"/.exec(m[2]);
            const item = { steamId: m[1], name: name ? name[1].slice(0, 64) : "" };

            if (/"MostRecent"\s+"1"/.test(m[2])) return item;

            if (!best) best = item;
        }

        if (best) return best;
    }

    return null;
}

function installed() {
    return env.which("steam");
}

function status() {
    const inst = installed();
    const running = inst && env.comms().includes("steam");
    const acc = inst ? account() : null;

    return {
        installed: inst,
        running,
        loggedIn: !!running && activeUser() > 0,
        name: acc ? acc.name : "",
        steamId: acc ? acc.steamId : ""
    };
}

let connecting = false;

/* Запускает Steam и ждёт входа. Пока идёт вход, DeckBox свёрнут (hooks.hide/show). */
async function connect(hooks, limit) {
    const hide = hooks && hooks.hide ? hooks.hide : () => {};
    const show = hooks && hooks.show ? hooks.show : () => {};
    const ms = limit || 10 * 60 * 1000;

    if (!installed()) return { ok: false, error: "Steam не установлен" };

    let st = status();

    if (st.loggedIn) return Object.assign({ ok: true }, st);

    if (connecting) return { ok: false, error: "Подключение уже идёт" };

    connecting = true;

    try {
        if (!env.start([])) return { ok: false, error: "Не удалось запустить Steam" };

        hide();

        const t0 = env.now();
        let lost = 0;

        while (env.now() - t0 < ms) {
            await env.sleep(1500);

            st = status();

            if (st.loggedIn) return Object.assign({ ok: true }, st);

            if (st.running) lost = 0;
            else if (env.now() - t0 > 30000) {
                lost += 1500;

                if (lost >= 15000) return { ok: false, error: "Steam закрыт, вход не выполнен" };
            }
        }

        return { ok: false, error: "Время ожидания входа истекло" };
    } finally {
        connecting = false;
        show();
    }
}

function libraries() {
    const out = [];

    const add = dir => {
        try {
            const real = fs.realpathSync(dir);

            if (!out.includes(real)) out.push(real);
        } catch {
            return;
        }
    };

    for (const root of roots()) {
        add(path.join(root, "steamapps"));

        try {
            const text = fs.readFileSync(path.join(root, "steamapps/libraryfolders.vdf"), "utf8");
            const re = /"path"\s+"([^"]+)"/g;
            let m;

            while ((m = re.exec(text)) && out.length < 16) add(path.join(m[1], "steamapps"));
        } catch {
            continue;
        }
    }

    return out;
}

function field(text, key) {
    const q = String.fromCharCode(34);
    const want = String(key).toLowerCase();

    for (const line of String(text).split(String.fromCharCode(10))) {
        const parts = line.split(q);

        if (parts.length >= 4 && parts[1].toLowerCase() === want) return parts[3];
    }

    return "";
}

const samples = new Map();

/* Загрузки Steam по файлам appmanifest_*.acf. Скорость считается по приросту байт. */
function downloads() {
    const now = env.now();
    const out = [];
    const seen = new Set();

    for (const dir of libraries()) {
        let names = [];

        try {
            names = fs.readdirSync(dir);
        } catch {
            continue;
        }

        for (const file of names) {
            const m = /^appmanifest_([0-9]{1,10})\.acf$/.exec(file);

            if (!m || seen.has(m[1]) || out.length >= 50) continue;

            let text;

            try {
                const full = path.join(dir, file);

                if (fs.statSync(full).size > 262144) continue;

                text = fs.readFileSync(full, "utf8");
            } catch {
                continue;
            }

            const flags = Number(field(text, "StateFlags")) || 0;

            if (!(flags & (ACTIVE | PAUSED))) continue;

            seen.add(m[1]);

            const toDownload = Number(field(text, "BytesToDownload")) || 0;
            const toStage = Number(field(text, "BytesToStage")) || 0;
            const have = (Number(field(text, "BytesDownloaded")) || 0) + (Number(field(text, "BytesStaged")) || 0);
            const total = toDownload + toStage;
            const paused = !!(flags & PAUSED) && !(flags & ACTIVE);

            let rate = 0;
            const prev = samples.get(m[1]);

            if (paused || !prev) {
                samples.set(m[1], { t: now, bytes: have, rate: 0 });
            } else if (have > prev.bytes && now > prev.t) {
                const instant = (have - prev.bytes) / ((now - prev.t) / 1000);

                rate = prev.rate ? prev.rate * 0.5 + instant * 0.5 : instant;
                samples.set(m[1], { t: now, bytes: have, rate });
            } else if (now - prev.t < 12000) {
                rate = prev.rate;
            } else {
                samples.set(m[1], { t: now, bytes: have, rate: 0 });
            }

            rate = Math.round(rate);

            const remaining = Math.max(0, total - have);

            out.push({
                id: "steam:" + m[1],
                appid: Number(m[1]),
                name: (field(text, "name") || "App " + m[1]).slice(0, 120),
                percentDone: total > 0 ? Math.min(0.99, have / total) : 0,
                rateDownload: rate,
                totalSize: total > 0 ? total : Number(field(text, "SizeOnDisk")) || 0,
                status: paused ? 0 : 4,
                eta: rate > 0 ? Math.round(remaining / rate) : -1,
                source: "steam"
            });
        }
    }

    for (const key of Array.from(samples.keys())) {
        if (!seen.has(key)) samples.delete(key);
    }

    return out;
}

async function install(appid) {
    const id = String(appid);

    if (!/^[0-9]{1,10}$/.test(id)) return { ok: false, error: "Некорректная игра" };

    const st = status();

    if (!st.installed) return { ok: false, error: "Steam не установлен" };
    if (!st.loggedIn) return { ok: false, error: "Steam не подключён" };

    return env.start(["steam://install/" + id])
        ? { ok: true }
        : { ok: false, error: "Не удалось запустить Steam" };
}

/* Установленные игры Steam: StateFlags & 4 = полностью установлена. */
function installedGames() {
    const out = [];
    const seen = new Set();

    for (const dir of libraries()) {
        let names = [];

        try {
            names = fs.readdirSync(dir);
        } catch {
            continue;
        }

        for (const file of names) {
            const m = /^appmanifest_([0-9]{1,10})\.acf$/.exec(file);

            if (!m || seen.has(m[1]) || out.length >= 3000) continue;

            let text;

            try {
                const full = path.join(dir, file);

                if (fs.statSync(full).size > 262144) continue;

                text = fs.readFileSync(full, "utf8");
            } catch {
                continue;
            }

            if (!((Number(field(text, "StateFlags")) || 0) & 4)) continue;

            seen.add(m[1]);
            out.push(Number(m[1]));
        }
    }

    return out;
}

module.exports = { status, connect, downloads, install, installedGames, _env };
