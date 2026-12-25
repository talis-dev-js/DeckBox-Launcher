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
    run: runReal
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

function plan(id) {
    if (typeof id !== "string" || !Object.hasOwn(ITEMS, id)) {
        return { ok: false, error: "Неизвестная программа" };
    }

    const item = ITEMS[id];
    const fam = family(env.osRelease());

    if (!fam || !MANAGERS[fam]) {
        return { ok: false, error: "Дистрибутив не поддерживается для автоустановки. Установите " + item.name + " вручную." };
    }

    const pkgs = item.pkgs[fam];

    if (!pkgs) {
        return { ok: false, error: "Для вашего дистрибутива установите " + item.name + " вручную из репозитория." };
    }

    if (id === "steam" && fam === "arch" && !multilib()) {
        return { ok: false, error: "Включите репозиторий multilib в /etc/pacman.conf и выполните sudo pacman -Syu." };
    }

    if (!env.which("pkexec")) {
        return { ok: false, error: "Не найден pkexec (polkit). Установите " + item.name + " вручную." };
    }

    const argv = ["pkexec"].concat(MANAGERS[fam], pkgs);

    return { ok: true, id, name: item.name, argv, command: argv.join(" "), family: fam };
}

function installed(id) {
    return ITEMS[id].bin.some(name => env.which(name));
}

async function status() {
    const text = env.osRelease();
    const fam = family(text);
    const pretty = parseRelease(text).PRETTY_NAME || "";

    const items = Object.keys(ITEMS).map(id => {
        const item = ITEMS[id];
        const done = installed(id);
        const p = done ? null : plan(id);

        return {
            id,
            name: item.name,
            why: item.why,
            installed: done,
            auto: !!(p && p.ok),
            command: p && p.ok ? p.command : "",
            note: p && !p.ok ? p.error : ""
        };
    });

    return { family: fam, distro: pretty.slice(0, 60), items };
}

let busy = false;

async function install(id) {
    const p = plan(id);

    if (!p.ok) return { ok: false, error: p.error };

    if (installed(id)) return { ok: true, installed: true };

    if (busy) return { ok: false, error: "Установка уже идёт" };

    busy = true;

    try {
        const r = await env.run(p.argv[0], p.argv.slice(1));

        if (r.code === 126) return { ok: false, error: "Авторизация отклонена" };
        if (r.code === 127) return { ok: false, error: "Не удалось запросить пароль (нет polkit-агента)" };

        if (r.code !== 0) {
            return {
                ok: false,
                error: "Установка не удалась. Если пакет не найден, выполните sudo pacman -Syu и повторите. " + r.out
            };
        }

        return { ok: installed(id), installed: installed(id), error: installed(id) ? undefined : "Пакет установлен, но программа не найдена" };
    } finally {
        busy = false;
    }
}

module.exports = { status, plan, install, _family: family, _env };
