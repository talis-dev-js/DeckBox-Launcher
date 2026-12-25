"use strict";

// STEAM-LOGIN-001: вход в Steam внутри DeckBox.
// Клиент Steam открывает отладочный порт (только 127.0.0.1) лишь при наличии
// флаг-файла. Флаг создаётся на время входа, QR берётся со страницы входа.

const fs = require("fs");
const os = require("os");
const path = require("path");
const cp = require("child_process");

const PORT = 8080;
const NOBODY = "76561197960265728";
const FLAG = ".cef-enable-remote-debugging";
const QR_RE = /^data:image[/](gif|png);base64,[A-Za-z0-9+/=]+$/;
const BASE = "ws://127.0.0.1:" + PORT + "/";

function userProbe() {
    if (!window.__deckUserHook) {
        window.__deckUserHook = true;
        window.__deckUser = null;

        SteamClient.User.RegisterForCurrentUserChanges(user => {
            window.__deckUser = {
                id: String(user.strSteamID || ""),
                name: String(user.strAccountName || "")
            };
        });
    }

    return JSON.stringify(window.__deckUser);
}

async function loginProbe() {
    let min = false;

    try {
        const win = SteamClient.Window;

        if (!(await win.IsWindowMinimized())) {
            win.Minimize();
            min = true;
        }
    } catch (error) {
        min = false;
    }

    const found = Array.from(document.images)
        .map(image => image.src)
        .find(src => src.indexOf("data:image/") === 0);

    return JSON.stringify({ qr: found || "", min });
}

function minimizeProbe() {
    try {
        SteamClient.Window.Minimize();
    } catch (error) {
        return "no";
    }

    return "ok";
}

function cdpCall(url, method, params) {
    return new Promise((resolve, reject) => {
        let ws;

        try {
            ws = new WebSocket(url);
        } catch (error) {
            reject(error);
            return;
        }

        const timer = setTimeout(() => {
            try { ws.close(); } catch {}
            reject(new Error("timeout"));
        }, 10000);

        ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params: params || {} }));

        ws.onerror = () => {
            clearTimeout(timer);
            reject(new Error("socket"));
        };

        ws.onmessage = event => {
            let msg;

            try {
                msg = JSON.parse(String(event.data));
            } catch {
                return;
            }

            if (msg.id !== 1) return;

            clearTimeout(timer);

            try { ws.close(); } catch {}

            if (msg.error) reject(new Error(JSON.stringify(msg.error)));
            else resolve(msg.result);
        };
    });
}

const env = {
    home: () => os.homedir(),
    now: () => Date.now(),
    sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),

    pages: async () => {
        try {
            const res = await fetch("http://127.0.0.1:" + PORT + "/json", {
                signal: AbortSignal.timeout(3000)
            });
            const list = await res.json();

            return Array.isArray(list) ? list : null;
        } catch {
            return null;
        }
    },

    eval: async (page, fn) => {
        const url = String(page && page.webSocketDebuggerUrl);

        if (!url.startsWith(BASE)) throw new Error("bad socket");

        const res = await cdpCall(url, "Runtime.evaluate", {
            expression: "(" + fn.toString() + ")()",
            returnByValue: true,
            awaitPromise: true
        });

        return res && res.result ? res.result.value : undefined;
    },

    running: () => {
        try {
            cp.execFileSync("pgrep", ["-x", "steam"], { stdio: "ignore" });
            return true;
        } catch {
            return false;
        }
    },

    shutdown: () => {
        try {
            cp.spawn("steam", ["-shutdown"], { detached: true, stdio: "ignore" })
                .on("error", () => {})
                .unref();
        } catch {}
    },

    launch: args => {
        try {
            cp.spawn("steam", args || [], { detached: true, stdio: "ignore" })
                .on("error", () => {})
                .unref();
        } catch {}
    }
};

let job = null;
let lastRun = Promise.resolve();

function snapshot() {
    if (!job) return { phase: "idle", qr: "", name: "", error: "" };

    return { phase: job.phase, qr: job.qr, name: job.name, error: job.error };
}

function flagFile() {
    const home = env.home();
    const first = path.join(home, ".steam/steam");
    const second = path.join(home, ".local/share/Steam");

    for (const dir of [first, second]) {
        try {
            if (fs.statSync(dir).isDirectory()) return path.join(dir, FLAG);
        } catch {}
    }

    fs.mkdirSync(second, { recursive: true });

    return path.join(second, FLAG);
}

function pick(pages) {
    const shared = pages.find(page => page.title === "SharedJSContext") || null;

    const login = pages.find(page =>
        page !== shared &&
        page.type === "page" &&
        page.webSocketDebuggerUrl &&
        (page.title === "Sign in to Steam" || String(page.url).indexOf("about:blank") === 0)
    ) || null;

    return { shared, login };
}

async function readUser(pages) {
    const { shared } = pick(pages);

    if (!shared || !shared.webSocketDebuggerUrl) return null;

    let user = null;

    try {
        user = JSON.parse(await env.eval(shared, userProbe));
    } catch {
        return null;
    }

    if (!user) return null;

    return {
        loggedIn: !!user.id && user.id !== NOBODY && user.id !== "0",
        name: String(user.name || "")
    };
}

async function peek() {
    const pages = await env.pages();

    if (!pages) return null;

    return readUser(pages);
}

async function run(j, hooks) {
    let flag = "";

    try {
        let pages = await env.pages();

        if (!pages) {
            if (env.running()) {
                env.shutdown();

                const t = env.now();

                while (env.running() && env.now() - t < 30000 && !j.stop) {
                    await env.sleep(1000);
                }

                if (j.stop) return;

                if (env.running()) throw new Error("Steam не закрылся. Закрой его и повтори.");
            }

            try {
                flag = flagFile();
                fs.writeFileSync(flag, "");
            } catch {
                flag = "";
                throw new Error("Не удалось подготовить запуск Steam");
            }

            env.launch([]);

            const t0 = env.now();

            while (!j.stop && env.now() - t0 < 240000) {
                pages = await env.pages();

                if (pages && pages.length) break;

                await env.sleep(1500);
            }

            if (j.stop) return;

            if (!pages || !pages.length) throw new Error("Steam не ответил. Попробуй ещё раз.");
        }

        const started = env.now();
        let gone = 0;

        while (!j.stop) {
            if (env.now() - started > 600000) {
                throw new Error("Время входа вышло. Попробуй ещё раз.");
            }

            pages = await env.pages();

            if (!pages) {
                if (!env.running()) {
                    if (!gone) gone = env.now();

                    if (env.now() - gone > 20000) throw new Error("Steam закрыт");
                } else {
                    gone = 0;
                }

                await env.sleep(1500);
                continue;
            }

            gone = 0;

            const user = await readUser(pages);

            if (user && user.loggedIn) {
                j.name = user.name;
                j.qr = "";
                j.phase = "done";

                if (hooks.show) hooks.show();

                await env.sleep(2500);

                try {
                    const now = await env.pages();

                    for (const page of now || []) {
                        if (page.title === "SharedJSContext" || !page.webSocketDebuggerUrl) continue;

                        try { await env.eval(page, minimizeProbe); } catch {}
                    }
                } catch {}

                if (hooks.show) hooks.show();

                return;
            }

            const { login } = pick(pages);

            if (login) {
                try {
                    const info = JSON.parse(await env.eval(login, loginProbe));

                    if (info && QR_RE.test(info.qr) && info.qr.length < 30000) {
                        j.qr = info.qr;
                        j.phase = "qr";
                    }
                } catch {}
            }

            await env.sleep(1500);
        }
    } finally {
        if (flag) {
            try { fs.unlinkSync(flag); } catch {}
        }
    }
}

function start(hooks) {
    if (job && !job.stop && (job.phase === "starting" || job.phase === "qr")) {
        return snapshot();
    }

    const j = { phase: "starting", qr: "", name: "", error: "", stop: false };

    job = j;

    lastRun = run(j, hooks || {}).catch(error => {
        if (j.stop) return;

        j.phase = "error";
        j.error = String(error && error.message ? error.message : error).slice(0, 200);
    });

    return snapshot();
}

function cancel() {
    if (job) job.stop = true;

    job = null;

    return true;
}

async function install(appid) {
    const id = String(appid);

    if (!/^[0-9]{1,10}$/.test(id)) return { ok: false, error: "Некорректный AppID" };

    const user = await peek();

    if (!user) return null;

    if (!user.loggedIn) return { ok: false, error: "Steam: вход не выполнен" };

    env.launch(["steam://install/" + id]);

    return { ok: true };
}

module.exports = {
    start,
    state: snapshot,
    cancel,
    peek,
    install,
    _idle: () => lastRun,
    _env: patch => Object.assign(env, patch)
};
