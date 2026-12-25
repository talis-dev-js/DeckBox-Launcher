"use strict";

const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const Q1 = String.fromCharCode(39);
const Q2 = String.fromCharCode(34);

const ITEMS = {
    transmission: {
        name: "Transmission",
        why: "Загрузка торрентов",
        bin: ["transmission-daemon"],
        pkgs: {
            arch: ["transmission-cli"],
            debian: ["transmission-daemon"],
            fedora: ["transmission-daemon"]
        }
    },
    steam: {
        name: "Steam",
        why: "Игры Steam",
        bin: ["steam"],
        pkgs: { arch: ["steam"] }
    }
};

/* 32-битные Vulkan-драйверы по PCI vendor id видеокарты */
const GPU_PKGS = {
    "0x10de": "lib32-nvidia-utils",
    "0x1002": "lib32-vulkan-radeon",
    "0x8086": "lib32-vulkan-intel"
};

const MANAGERS = {
    arch: ["pacman", "-S", "--needed", "--noconfirm"],
    debian: ["apt-get", "install", "-y"],
    fedora: ["dnf", "install", "-y"]
};

const FAMILY = {
    arch: "arch", manjaro: "arch", endeavouros: "arch", cachyos: "arch", garuda: "arch",
    debian: "debian", ubuntu: "debian", linuxmint: "debian", pop: "debian",
    fedora: "fedora", nobara: "fedora"
};

function whichReal(name) {
    const dirs = String(process.env.PATH || "").split(path.delimiter)
        .concat(["/usr/bin", "/usr/local/bin"]);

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

function runReal(cmd, args) {
    return new Promise(resolve => {
        execFile(cmd, args, {
            timeout: 30 * 60 * 1000,
            maxBuffer: 1048576,
            windowsHide: true
        }, (error, stdout, stderr) => {
            let code = 0;

            if (error) code = typeof error.code === "number" ? error.code : -1;

            resolve({ code, out: String(stderr || "").slice(-300) });
        });
    });
}

/* Короткий запрос без прав root. LC_ALL=C, чтобы вывод pacman не переводился. */
function queryReal(cmd, args) {
    return new Promise(resolve => {
        execFile(cmd, args, {
            timeout: 15000,
            maxBuffer: 1048576,
            windowsHide: true,
            env: Object.assign({}, process.env, { LC_ALL: "C" })
        }, (error, stdout) => {
            resolve(error ? "" : String(stdout || "").trim());
        });
    });
}

function gpusReal() {
    const out = [];

    try {
        for (const name of fs.readdirSync("/sys/class/drm")) {
            if (!/^card[0-9]+$/.test(name)) continue;

            try {
                const id = fs.readFileSync("/sys/class/drm/" + name + "/device/vendor", "utf8")
                    .trim().toLowerCase();

                if (id && !out.includes(id)) out.push(id);
            } catch {
                continue;
            }
        }
    } catch {
        return out;
    }

    return out;
}

const env = {
    osRelease: () => {
        try {
            return fs.readFileSync("/etc/os-release", "utf8");
        } catch {
            return "";
        }
    },
    pacmanConf: () => {
        try {
            return fs.readFileSync("/etc/pacman.conf", "utf8");
        } catch {
            return "";
        }
    },
    which: whichReal,
    run: runReal,
    query: queryReal,
    gpus: gpusReal,
    updates: updatesReal,
    torrentd: startTorrentd
};

function _env(o) {
    Object.assign(env, o);
}

function parseRelease(text) {
    const out = {};

    for (const line of String(text).split("\n")) {
        const i = line.indexOf("=");

        if (i < 1) continue;

        let v = line.slice(i + 1).trim();

        if (v.length > 1 && (v[0] === Q2 || v[0] === Q1)) v = v.slice(1, -1);

        out[line.slice(0, i).trim()] = v;
    }

    return out;
}

function family(text) {
    const r = parseRelease(text);
    const ids = [r.ID || ""].concat(String(r.ID_LIKE || "").split(" "));

    for (const id of ids) {
        const key = id.trim().toLowerCase();

        if (key && Object.hasOwn(FAMILY, key)) return FAMILY[key];
    }

    return null;
}

function multilib() {
    return env.pacmanConf().split("\n").some(line => line.trim() === "[multilib]");
}

/* Версия lib32-nvidia-utils в репозитории должна совпадать с установленным nvidia-utils */
async function nvidiaProblem() {
    const have32 = await env.query("pacman", ["-Q", "lib32-nvidia-utils"]);

    if (have32) return "";

    const base = (await env.query("pacman", ["-Q", "nvidia-utils"])).split(" ")[1] || "";

    if (!base) {
        return "Не найден пакет nvidia-utils. Установите 32-битную часть своего драйвера NVIDIA вручную.";
    }

    const info = await env.query("pacman", ["-Si", "lib32-nvidia-utils"]);
    const m = /^Version\s*:\s*(\S+)/m.exec(info);

    if (!m) {
        return "Не удалось узнать версию lib32-nvidia-utils. Выполните sudo pacman -Syu и повторите.";
    }

    if (m[1] !== base) {
        return "Версия драйвера NVIDIA (" + base + ") не совпадает с lib32-nvidia-utils в репозитории (" +
            m[1] + "). Сначала обновите систему: sudo pacman -Syu.";
    }

    return "";
}

async function drivers(check = true) {
    const pkgs = [];

    for (const id of env.gpus()) {
        if (typeof id !== "string" || !Object.hasOwn(GPU_PKGS, id)) continue;

        if (!pkgs.includes(GPU_PKGS[id])) pkgs.push(GPU_PKGS[id]);
    }

    if (!pkgs.length) {
        return { error: "Не удалось определить видеокарту. Установите Steam и 32-битный Vulkan-драйвер вручную." };
    }

    if (check && pkgs.includes("lib32-nvidia-utils")) {
        const problem = await nvidiaProblem();

        if (problem) return { error: problem };
    }

    return { pkgs };
}

async function plan(id) {
    if (typeof id !== "string" || !Object.hasOwn(ITEMS, id)) {
        return { ok: false, error: "Неизвестная программа" };
    }

    const item = ITEMS[id];
    const fam = family(env.osRelease());

    if (!fam || !MANAGERS[fam]) {
        return { ok: false, error: "Дистрибутив не поддерживается для автоустановки. Установите " + item.name + " вручную." };
    }

    let pkgs = item.pkgs[fam];

    if (!pkgs) {
        return { ok: false, error: "Для вашего дистрибутива установите " + item.name + " вручную из репозитория." };
    }

    pkgs = pkgs.slice();

    if (id === "steam" && fam === "arch") {
        if (!multilib()) {
            return { ok: false, error: "Включите репозиторий multilib в /etc/pacman.conf и выполните sudo pacman -Syu." };
        }

        const d = await drivers();

        if (d.error) return { ok: false, error: d.error };

        pkgs = pkgs.concat(d.pkgs);
    }

    if (!env.which("pkexec")) {
        return { ok: false, error: "Не найден pkexec (polkit). Установите " + item.name + " вручную." };
    }

    const argv = ["pkexec"].concat(MANAGERS[fam], pkgs);

    return { ok: true, id, name: item.name, argv, command: argv.join(" "), packages: pkgs, family: fam };
}

function installed(id) {
    return ITEMS[id].bin.some(name => env.which(name));
}

async function status() {
    const text = env.osRelease();
    const fam = family(text);
    const pretty = parseRelease(text).PRETTY_NAME || "";
    const items = [];

    for (const id of Object.keys(ITEMS)) {
        const item = ITEMS[id];
        const done = installed(id);
        const p = done ? null : await plan(id);

        items.push({
            id,
            name: item.name,
            why: item.why,
            installed: done,
            auto: !!(p && p.ok),
            command: p && p.ok ? p.command : "",
            note: p && !p.ok ? p.error : ""
        });
    }

    return { family: fam, distro: pretty.slice(0, 60), items };
}

let busy = false;

async function install(id) {
    if (busy) return { ok: false, error: "Установка уже идёт" };

    busy = true;

    try {
        const p = await plan(id);

        if (!p.ok) return { ok: false, error: p.error };

        if (installed(id)) return { ok: true, installed: true };

        const r = await env.run(p.argv[0], p.argv.slice(1));

        if (r.code === 126) return { ok: false, error: "Авторизация отклонена" };
        if (r.code === 127) return { ok: false, error: "Не удалось запросить пароль (нет polkit-агента)" };

        if (r.code !== 0) {
            return {
                ok: false,
                error: "Установка не удалась. Если пакет не найден, выполните sudo pacman -Syu и повторите. " + r.out
            };
        }

        const done = installed(id);

        return done
            ? { ok: true, installed: true }
            : { ok: false, error: "Пакет установлен, но программа не найдена" };
    } finally {
        busy = false;
    }
}

/* ---- автоматическая подготовка: экран «Подготавливаем DeckBox» ---- */

function updatesReal() {
    return new Promise(resolve => {
        execFile("checkupdates", [], {
            timeout: 120000,
            maxBuffer: 4 * 1048576,
            windowsHide: true
        }, (error, stdout) => {
            if (!error) {
                const lines = String(stdout || "").split("\n").filter(Boolean);

                ctx.names = lines.map(line => line.split(" ")[0]);

                return resolve(lines.length);
            }

            resolve(error.code === 2 ? 0 : null);
        });
    });
}

function startTorrentd() {
    try {
        execFile("python3", [path.join(__dirname, "..", "..", "tools", "torrentd.py"), "start"], {
            timeout: 30000,
            windowsHide: true
        }, () => {});
    } catch {
        return;
    }
}

const STEPS = [
    ["sys", "Определяем дистрибутив"],
    ["apps", "Проверяем Transmission и Steam"],
    ["updates", "Проверяем обновления"],
    ["install", "Устанавливаем недостающее"],
    ["upgrade", "Обновляем систему"]
];

const prep = { running: false, done: false, ok: true, reboot: false, steps: [] };
const ctx = { fam: null, count: null, names: [], synced: false };

function mark(id, state, text, value) {
    const s = prep.steps.find(x => x.id === id);

    if (!s) return;

    s.state = state;
    s.text = text || "";
    s.value = value === undefined ? "" : String(value).slice(0, 300);
}

function prepareState() {
    return {
        running: prep.running,
        done: prep.done,
        ok: prep.ok,
        reboot: prep.reboot,
        steps: prep.steps.map(s => ({ id: s.id, title: s.title, state: s.state, text: s.text, value: s.value }))
    };
}

function fail(id, text, value) {
    mark(id, "fail", text, value);
    prep.ok = false;
}

async function prepareMain() {
    const text = env.osRelease();
    const fam = family(text);
    const pretty = parseRelease(text).PRETTY_NAME || "";

    ctx.fam = fam;

    mark("sys", "now");

    if (!fam || !MANAGERS[fam]) {
        fail("sys", "Дистрибутив не поддерживается автоустановкой");

        for (const id of ["apps", "updates", "install", "upgrade"]) mark(id, "skip");

        return;
    }

    mark("sys", "ok", "", pretty || fam);

    mark("apps", "now");

    const missing = Object.keys(ITEMS).filter(id => !installed(id));

    if (missing.length) mark("apps", "ok", "Не хватает:", missing.map(id => ITEMS[id].name).join(", "));
    else mark("apps", "ok", "Всё на месте");

    mark("updates", "now");

    let count = null;

    if (fam === "arch" && env.which("checkupdates")) count = await env.updates();

    ctx.count = count;

    if (count === null) mark("updates", "skip", "Проверка недоступна");
    else if (count === 0) mark("updates", "ok", "Обновлений нет");
    else mark("updates", "ok", "Доступно обновлений:", count);

    if (!missing.length) {
        mark("install", "skip", "Ничего не нужно");
        return;
    }

    const pkgs = [];
    const manual = [];

    for (const id of missing) {
        const list = ITEMS[id].pkgs[fam];

        if (!list) {
            manual.push(ITEMS[id].name);
            continue;
        }

        let add = list.slice();

        if (id === "steam" && fam === "arch") {
            if (!multilib()) {
                manual.push("Steam: включите multilib в /etc/pacman.conf");
                continue;
            }

            const d = await drivers(false);

            if (d.error) {
                manual.push("Steam: " + d.error);
                continue;
            }

            add = add.concat(d.pkgs);
        }

        for (const p of add) {
            if (!pkgs.includes(p)) pkgs.push(p);
        }
    }

    if (!pkgs.length) {
        fail("install", "Нужно поставить вручную:", manual.join("; "));
        return;
    }

    if (!env.which("pkexec")) {
        fail("install", "Не найден pkexec (polkit)");
        return;
    }

    if (busy) {
        fail("install", "Установка уже идёт");
        return;
    }

    mark("install", "now", "Идёт установка. Это может занять несколько минут.");

    const argv = fam === "arch"
        ? ["pkexec", "pacman", "-Syu", "--needed", "--noconfirm"].concat(pkgs)
        : ["pkexec"].concat(MANAGERS[fam], pkgs);

    let r;

    busy = true;

    try {
        r = await env.run(argv[0], argv.slice(1));
    } finally {
        busy = false;
    }

    if (r.code === 0 && fam === "arch") ctx.synced = true;

    if (r.code === 126) return fail("install", "Авторизация отклонена");
    if (r.code === 127) return fail("install", "Не удалось запросить пароль (нет polkit-агента)");
    if (r.code !== 0) return fail("install", "Установка не удалась:", String(r.out || "").trim());

    const left = missing.filter(id => !installed(id) && ITEMS[id].pkgs[fam]);

    if (left.length) {
        return fail("install", "Не удалось установить:", left.map(id => ITEMS[id].name).join(", "));
    }

    if (missing.includes("transmission") && installed("transmission")) env.torrentd();

    if (manual.length) return fail("install", "Часть нужно поставить вручную:", manual.join("; "));

    mark("install", "ok", "Установлено:", missing.map(id => ITEMS[id].name).join(", "));
}

/* ---- шаг «Обновляем систему» ---- */

function needsReboot(names) {
    return names.some(name => {
        if (name === "systemd" || name === "linux" || name.startsWith("nvidia")) return true;

        return name.startsWith("linux-") && !/(headers|firmware|docs|api)/.test(name);
    });
}

async function prepareUpgrade() {
    const names = Array.isArray(ctx.names) ? ctx.names : [];
    const count = ctx.count;

    if (!ctx.fam) return mark("upgrade", "skip");
    if (ctx.fam !== "arch") return mark("upgrade", "skip", "Пока только для Arch-систем");
    if (count === null) return mark("upgrade", "skip", "Проверка недоступна");
    if (count === 0) return mark("upgrade", "skip", "Обновлений нет");

    if (ctx.synced) {
        prep.reboot = needsReboot(names);
        mark("upgrade", "ok", prep.reboot ? "Обновлено вместе с установкой. Нужна перезагрузка" : "Обновлено вместе с установкой");
        return;
    }

    if (!prep.ok) return mark("upgrade", "skip", "Сначала исправьте установку");
    if (!env.which("pkexec")) return fail("upgrade", "Не найден pkexec (polkit)");
    if (busy) return fail("upgrade", "Установка уже идёт");

    mark("upgrade", "now", "Идёт обновление. Это может занять несколько минут.");

    let r;

    busy = true;

    try {
        r = await env.run("pkexec", ["pacman", "-Syu", "--noconfirm"]);
    } finally {
        busy = false;
    }

    if (r.code === 126) return fail("upgrade", "Авторизация отклонена");
    if (r.code === 127) return fail("upgrade", "Не удалось запросить пароль (нет polkit-агента)");
    if (r.code !== 0) return fail("upgrade", "Обновление не удалось:", String(r.out || "").trim());

    prep.reboot = needsReboot(names);
    mark("upgrade", "ok", prep.reboot ? "Нужна перезагрузка. Обновлено пакетов:" : "Обновлено пакетов:", count);
}

async function prepareRun() {
    prep.reboot = false;
    ctx.fam = null;
    ctx.count = null;
    ctx.names = [];
    ctx.synced = false;

    await prepareMain();
    await prepareUpgrade();
}

function prepareStart() {
    if (!prep.running) {
        prep.running = true;
        prep.done = false;
        prep.ok = true;
        prep.steps = STEPS.map(([id, title]) => ({ id, title, state: "wait", text: "", value: "" }));

        prepareRun().catch(() => {
            prep.ok = false;

            for (const s of prep.steps) {
                if (s.state === "now") {
                    s.state = "fail";
                    s.text = "Неожиданная ошибка";
                }
            }
        }).finally(() => {
            prep.running = false;
            prep.done = true;
        });
    }

    return prepareState();
}

module.exports = { status, plan, install, prepareStart, prepareState, _family: family, _env, _ctx: ctx };

