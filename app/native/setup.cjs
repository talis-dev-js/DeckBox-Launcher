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
    gpus: gpusReal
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

async function drivers() {
    const pkgs = [];

    for (const id of env.gpus()) {
        if (typeof id !== "string" || !Object.hasOwn(GPU_PKGS, id)) continue;

        if (!pkgs.includes(GPU_PKGS[id])) pkgs.push(GPU_PKGS[id]);
    }

    if (!pkgs.length) {
        return { error: "Не удалось определить видеокарту. Установите Steam и 32-битный Vulkan-драйвер вручную." };
    }

    if (pkgs.includes("lib32-nvidia-utils")) {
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

module.exports = { status, plan, install, _family: family, _env };
