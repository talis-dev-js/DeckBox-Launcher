const {
    app,
    BrowserWindow,
    ipcMain,
    clipboard,
    session
} = require("electron");

const path = require("node:path");
const fs = require("node:fs/promises");
const os = require("node:os");

const {
    execFile,
    spawn
} = require("node:child_process");

const { promisify } = require("node:util");

const run = promisify(execFile);


const deckDevelopment = process.env.DECKUI_DEV === "1";

let mainWindow;

let allowedClose = false;

const applications = new Map();

// DECK_DISPLAY_FIX
function deckTargetDisplay() {
    const { screen } = require("electron");
    const all = screen.getAllDisplays();
    const wanted = process.env.DECKUI_DISPLAY;
    if (wanted !== undefined && wanted !== "") {
        const byIndex = all[Number(wanted)];
        if (byIndex) return byIndex;
        const byName = all.find(d => String(d.label || "").includes(wanted));
        if (byName) return byName;
    }
    return all.reduce(
        (best, d) =>
            d.size.width * d.size.height > best.size.width * best.size.height ? d : best,
        screen.getPrimaryDisplay()
    );
}

function createWindow() {
    const deckBounds = deckTargetDisplay().bounds;
    const deckWindowBounds = deckDevelopment
        ? {
            x: deckBounds.x + 40,
            y: deckBounds.y + 40,
            width: Math.min(1440, deckBounds.width - 80),
            height: Math.min(900, deckBounds.height - 80)
        }
        : { ...deckBounds };

    mainWindow = new BrowserWindow({
        ...deckWindowBounds,
        
        fullscreen: !deckDevelopment,

        kiosk: !deckDevelopment,
        frame: deckDevelopment,
        resizable: true,
        maximizable: deckDevelopment,
        minimizable: deckDevelopment,
        autoHideMenuBar: true,
        backgroundColor: "#0B0B0C",
        show: false,

        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
                                   contextIsolation: true,
                                   nodeIntegration: false,
                                   sandbox: true,
                                   devTools: deckDevelopment,
                                   backgroundThrottling: false
        }
    });

    mainWindow.removeMenu();

    
    mainWindow.loadFile("index.html", {
        query: {
            mode: deckDevelopment ? "dev" : "console"
        }
    });
    

    
    mainWindow.once("ready-to-show", () => {
        mainWindow.show();

        if (deckDevelopment) {
            mainWindow.webContents.openDevTools({
                mode: "detach"
            });
        } else {
            mainWindow.setBounds(deckTargetDisplay().bounds);
            mainWindow.setFullScreen(true);
            mainWindow.setKiosk(true);
            mainWindow.focus();
            setTimeout(() => {
                if (!mainWindow.isDestroyed() && !mainWindow.isFullScreen()) {
                    mainWindow.setFullScreen(true);
                }
            }, 400);
        }
    });
    

    mainWindow.on("leave-full-screen", () => {
        
        if (
            !deckDevelopment &&
            !allowedClose &&
            !mainWindow.isDestroyed()
        ) {
    
            mainWindow.setKiosk(true);
        }
    });

    mainWindow.on("close", event => {
        if (!allowedClose && !deckDevelopment) {
            event.preventDefault();
            mainWindow.webContents.send("open-power-menu");
        }
    });

    mainWindow.webContents.on(
        "before-input-event",
        (event, input) => {
            if (deckDevelopment) return;

            if (
                input.key === "F11" ||
                input.key === "F5" ||
                (
                    input.control &&
                    ["r", "w"].includes(input.key.toLowerCase())
                )
            ) {
                event.preventDefault();
            }
        }
    );

    mainWindow.webContents.setWindowOpenHandler(() => ({
        action: "deny"
    }));

    mainWindow.webContents.on("will-navigate", event => {
        event.preventDefault();
    });
}

// Вызовы из интерфейса принимаем только от главного окна и его главного фрейма.
function handleMain(channel, listener) {
    ipcMain.handle(channel, (event, ...args) => {
        if (
            !mainWindow ||
            mainWindow.isDestroyed() ||
            event.sender !== mainWindow.webContents ||
            event.senderFrame !== mainWindow.webContents.mainFrame
        ) {
            throw new Error("IPC: вызов не из главного окна");
        }

        return listener(event, ...args);
    });
}

// Одна копия приложения: второй запуск только возвращает фокус первому.
const gotInstanceLock = app.requestSingleInstanceLock();

if (!gotInstanceLock) {
    app.quit();
} else {
    app.on("second-instance", () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });
}

app.whenReady().then(() => {
    if (!gotInstanceLock) return;

    session.defaultSession.setPermissionRequestHandler(
        (_webContents, _permission, callback) => {
            callback(false);
        }
    );

    // Стандартное меню Electron закрывало приложение по Ctrl+Q без подтверждения.
    if (typeof deckDevelopment === "undefined" || !deckDevelopment) {
        require("electron").Menu.setApplicationMenu(null);
    }

    createWindow();
});

app.on("before-quit", () => {
    allowedClose = true;
});

app.on("window-all-closed", () => {
    app.quit();
});

// Информация о системе

handleMain("system-info", async () => {
    const disk = await fs.statfs(os.homedir());

    const total = Number(disk.blocks) * Number(disk.bsize);
    const free = Number(disk.bavail) * Number(disk.bsize);

    let battery = null;

    try {
        const entries = await fs.readdir(
            "/sys/class/power_supply"
        );

        const device = entries.find(item =>
        item.startsWith("BAT")
        );

        if (device) {
            battery = Number(
                await fs.readFile(
                    `/sys/class/power_supply/${device}/capacity`,
                    "utf8"
                )
            );
        }
    } catch {}

    return {
        platform: os.platform(),
               kernel: os.release(),
               cpu: os.cpus()[0]?.model || "Unknown",
               memory: os.totalmem(),
               freeMemory: os.freemem(),
               diskTotal: total,
               diskFree: free,
               uptime: os.uptime(),
               battery
    };
});

// Библиотека приложений


// DECKBOX_MEDIA_V1

const deckMedia = require("./app/native/media.cjs").register(
    () => mainWindow
);

const deckLibrary = require("./app/native/library.cjs");

handleMain("applications", async event => {
    if (
        !mainWindow ||
        mainWindow.isDestroyed() ||
        event.sender !== mainWindow.webContents ||
        event.senderFrame !== mainWindow.webContents.mainFrame
    ) {
        return [];
    }


    return deckMedia.list();
});

handleMain("launch-application", async (event, id) => {
    if (
        !mainWindow ||
        mainWindow.isDestroyed() ||
        event.sender !== mainWindow.webContents ||
        event.senderFrame !== mainWindow.webContents.mainFrame
    ) {
        return false;
    }

    if (typeof id === "string" && id.startsWith("lib.")) {
        return deckLibrary.launch(id).catch(() => false);
    }

    return deckMedia.launch(id);
});

/* DECKAPP-072 · DeckStore: каталог и установка .deckapp */
const deckStore = require("./app/native/deckstore.cjs");

handleMain("deckapps-catalog", () => deckStore.catalog());

handleMain("deckapp-install", (_event, id) => deckStore.install(id));

handleMain("deckapp-uninstall", (_event, id) => deckStore.uninstall(id));

/* DECKAPP-INSTALL · установка .deckapp из файла */
const deckInstall = require("./app/native/deckinstall.cjs");

handleMain("deckapp-scan", () => deckInstall.scan());

handleMain("deckapp-inspect", (_event, n) => deckInstall.inspect(n));

handleMain("deckapp-install-file", (_event, n, hash) => deckInstall.installFile(n, hash));

/* DECKSETUP · проверка и установка Transmission и Steam */
const deckSetup = require("./app/native/setup.cjs");

handleMain("setup-status", () => deckSetup.status());

handleMain("setup-install", (_event, id) => deckSetup.install(id));

/* DECKSTEAM · автоподготовка, подключение Steam и его загрузки */
const deckSteam = require("./app/native/steam-client.cjs");
const deckSteamLogin = require("./app/native/steam-login.cjs");

handleMain("setup-run", () => deckSetup.prepareStart());

handleMain("setup-state", () => deckSetup.prepareState());

handleMain("steam-status", async () => {
    const base = deckSteam.status();

    try {
        const live = await deckSteamLogin.peek();

        if (live) {
            base.running = true;
            base.loggedIn = !!live.loggedIn;

            if (live.name) base.name = String(live.name);
        }
    } catch {}

    return base;
});

handleMain("steam-downloads", () => deckSteam.downloads());
handleMain("steam-installed", () => deckSteam.installedGames());

handleMain("steam-install", async (_event, appid) => {
    const viaClient = await deckSteamLogin.install(appid);

    if (viaClient !== null && viaClient !== undefined) return viaClient;

    return deckSteam.install(appid);
});

handleMain("steam-login-start", event => {
    const electron = require("electron");
    let win = null;

    try {
        win = electron.BrowserWindow.fromWebContents(event.sender);
    } catch {
        win = null;
    }

    const alive = () => !!win && !win.isDestroyed();

    const running = deckSteamLogin.start({
        show: () => {
            if (!alive()) return;
            if (win.isMinimized()) win.restore();
            win.show();
            win.focus();
        }
    });

    Promise.resolve(running).catch(() => {});

    return { ok: true };
});

handleMain("steam-login-state", () => deckSteamLogin.state());

handleMain("steam-login-cancel", () => deckSteamLogin.cancel());

handleMain("clipboard-tracker", () => {
    const value = clipboard.readText().trim();
    const low = value.toLowerCase();

    if (
        value.length <= 300 &&
        (
            low.startsWith("udp://") ||
            low.startsWith("http://") ||
            low.startsWith("https://")
        )
    ) {
        return value;
    }

    return "";
});


handleMain("steam-connect", event => {
    const electron = require("electron");
    let win = null;

    try {
        win = electron.BrowserWindow.fromWebContents(event.sender);
    } catch {
        win = null;
    }

    const alive = () => !!win && !win.isDestroyed();

    return deckSteam.connect({
        hide: () => {
            if (alive()) win.minimize();
        },
        show: () => {
            if (!alive()) return;

            if (win.isMinimized()) win.restore();

            win.show();
            win.focus();
        }
    });
});


// Управление питанием

handleMain("power", async (_, action) => {
    if (action === "exit") {
        allowedClose = true;
        app.quit();
        return;
    }

    const commands = {
        shutdown: "poweroff",
        reboot: "reboot",
        sleep: "suspend"
    };

    if (!Object.hasOwn(commands, action)) {
        throw new Error("Неизвестное действие");
    }

    await run("systemctl", [commands[action]]);

    return true;
});

// Обновления Arch Linux

handleMain("check-updates", async () => {
    try {
        const { stdout } = await run("checkupdates", [], {
            timeout: 180000,
            maxBuffer: 8 * 1024 * 1024
        });

        return stdout
        .trim()
        .split("\n")
        .filter(Boolean);

    } catch (error) {
        // checkupdates возвращает 2, когда обновлений нет.
        if (error.code === 2) return [];

        if (error.code === "ENOENT") {
            throw new Error(
                "checkupdates не найден. Установите пакет pacman-contrib."
            );
        }

        const detail = String(error.stderr || error.message || "")
            .trim()
            .slice(0, 300);

        throw new Error(
            detail
                ? "Не удалось проверить обновления: " + detail
                : "Не удалось проверить обновления."
        );
    }
});

handleMain("install-updates", async () => {
    return new Promise((resolve, reject) => {
        const terminal = spawn(
            "xterm",
            [
                "-fullscreen",
                "-fa", "Monospace",
                "-fs", "16",
                "-e",
                "sudo",
                "/usr/bin/pacman",
                "-Syu"
            ],
            {
                stdio: "ignore"
            }
        );

        terminal.once("error", () => {
            reject(new Error("Установите xterm и sudo"));
        });

        terminal.once("exit", code => {
            resolve(code === 0);
        });
    });
});

// Transmission RPC

const rpcAddress = "http://127.0.0.1:9091/transmission/rpc";

let transmissionSession = "";

async function transmission(method, args = {}) {
    for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch(rpcAddress, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "X-Transmission-Session-Id": transmissionSession
            },

            body: JSON.stringify({
                method,
                arguments: args
            }),

            signal: AbortSignal.timeout(5000)
        });

        if (response.status === 409) {
            transmissionSession =
            response.headers.get(
                "X-Transmission-Session-Id"
            ) || "";

            continue;
        }

        if (!response.ok) {
            throw new Error("Transmission недоступен");
        }

        const data = await response.json();

        if (data.result !== "success") {
            throw new Error(data.result);
        }

        return data.arguments;
    }

    throw new Error("Ошибка подключения к Transmission");
}

handleMain("downloads", async () => {
    const data = await transmission("torrent-get", {
        fields: [
            "id",
            "name",
            "percentDone",
            "rateDownload",
            "rateUpload",
            "totalSize",
            "status",
            "eta",
            "peersConnected",
            "uploadedEver",
            "downloadedEver",
            "uploadRatio",
            "error",
            "errorString"
        ]
    });

    return data.torrents;
});

handleMain("download-stats", async () => {
    const s = await transmission("session-stats");
    const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;

    return {
        down: num(s.downloadSpeed),
        up: num(s.uploadSpeed),
        active: num(s.activeTorrentCount),
        paused: num(s.pausedTorrentCount),
        total: num(s.torrentCount)
    };
});

handleMain("magnet-clipboard", () => {
    const value = clipboard.readText().trim();

    if (
        value.length <= 16384 &&
        /^magnet:\?/i.test(value)
    ) {
        return value;
    }

    return "";
});

handleMain("add-magnet", async (_, link) => {
    if (
        typeof link !== "string" ||
        link.length > 16384 ||
        !/^magnet:\?/i.test(link)
    ) {
        throw new Error("Некорректная Magnet-ссылка");
    }

    await transmission("torrent-add", {
        filename: link
    });

    return true;
});

handleMain("download-action", async (_, id, action) => {
    if (!Number.isSafeInteger(id)) {
        throw new Error("Некорректная загрузка");
    }

    const methods = {
        pause: "torrent-stop",
        resume: "torrent-start",
        remove: "torrent-remove"
    };

    if (!Object.hasOwn(methods, action)) {
        throw new Error("Неизвестное действие");
    }

    await transmission(methods[action], {
        ids: [id],
        "delete-local-data": false
    });

    return true;
});


// TORRENT-018: .torrent-файлы и папка загрузок
let torrentFileList = [];

handleMain("torrent-files", async () => {
    const nodeFs = require("node:fs");
    const nodePath = require("node:path");
    const electron = require("electron");

    const dirs = [];

    for (const name of ["downloads", "desktop"]) {
        try {
            dirs.push(electron.app.getPath(name));
        } catch {}
    }

    dirs.push(nodePath.join(__dirname, "torrent", "watch"));

    const found = [];
    const seen = new Set();

    for (const dir of dirs) {
        let entries = [];

        try {
            entries = nodeFs.readdirSync(dir, { withFileTypes: true });
        } catch {
            continue;
        }

        for (const entry of entries) {
            if (!entry.isFile() || !/\.torrent$/i.test(entry.name)) {
                continue;
            }

            const full = nodePath.join(dir, entry.name);

            if (seen.has(full)) continue;

            seen.add(full);

            try {
                const stat = nodeFs.statSync(full);

                if (stat.size > 0 && stat.size <= 8 * 1024 * 1024) {
                    found.push({
                        full,
                        name: entry.name.replace(/[<>&"'`]/g, "_"),
                        size: stat.size,
                        time: stat.mtimeMs
                    });
                }
            } catch {}
        }
    }

    found.sort((a, b) => b.time - a.time);

    const top = found.slice(0, 12);

    torrentFileList = top.map(item => item.full);

    return top.map((item, index) => ({
        index,
        name: item.name,
        size: item.size
    }));
});

handleMain("add-torrent-file", async (_, index) => {
    if (
        !Number.isSafeInteger(index) ||
        index < 0 ||
        index >= torrentFileList.length
    ) {
        throw new Error("Файл не выбран");
    }

    const data = await require("node:fs").promises.readFile(
        torrentFileList[index]
    );

    // .torrent - это bencode-словарь, он начинается с «d»
    if (!data.length || data.length > 8 * 1024 * 1024 || data[0] !== 0x64) {
        throw new Error("Это не .torrent-файл");
    }

    await transmission("torrent-add", {
        metainfo: data.toString("base64")
    });

    return true;
});

handleMain("open-downloads-dir", async () => {
    const nodePath = require("node:path");
    const electron = require("electron");

    let dir = nodePath.join(__dirname, "torrent", "downloads");

    try {
        const session = await transmission("session-get", {
            fields: ["download-dir"]
        });

        if (
            typeof session["download-dir"] === "string" &&
            session["download-dir"]
        ) {
            dir = session["download-dir"];
        }
    } catch {}

    const failure = await electron.shell.openPath(dir);

    if (failure) throw new Error(failure);

    return true;
});

// DECKUI_02_FULLSCREEN

handleMain("deck-fullscreen", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
        return false;
    }

    mainWindow.setKiosk(true);
    mainWindow.setFullScreen(true);
    mainWindow.show();
    mainWindow.focus();

    return true;
});


// DECKUI_03_SYSTEM

handleMain("deck-runtime-info", () => ({
    electron: process.versions.electron,
    version: require("./package.json").version,
    chromium: process.versions.chrome,
    node: process.versions.node,
    development: deckDevelopment,
    platform: process.platform,
    architecture: process.arch,
    memory: process.memoryUsage().rss
}));

handleMain("deck-volume", async (_, direction) => {
    const commands = {
        up: [
            "set-volume",
            "-l",
            "1.0",
            "@DEFAULT_AUDIO_SINK@",
            "5%+"
        ],
        down: [
            "set-volume",
            "@DEFAULT_AUDIO_SINK@",
            "5%-"
        ],
        mute: [
            "set-mute",
            "@DEFAULT_AUDIO_SINK@",
            "toggle"
        ]
    };

    if (Object.hasOwn(commands, direction)) {
        await run("wpctl", commands[direction]);
    }

    const {stdout} = await run(
        "wpctl",
        ["get-volume", "@DEFAULT_AUDIO_SINK@"]
    );

    const match = stdout.match(/Volume:\s*([\d.]+)/);

    return {
        value: match
            ? Math.round(Number(match[1]) * 100)
            : null,

        muted: stdout.includes("MUTED")
    };
});
    // ============================================================
    // DeckUi: проверка версии приложения через manifest.json
    // ============================================================
    const DECKUI_MANIFEST_URL =
    "https://raw.githubusercontent.com/talis-dev-js/DeckBox-Launcher/main/manifest.json";

        function fetchDeckUiManifest() {
            const https = require("node:https");

            return new Promise((resolve, reject) => {
                const request = https.get(
                    DECKUI_MANIFEST_URL,
                    { timeout: 12000 },
                    response => {
                        if (response.statusCode !== 200) {
                            response.resume();
                            reject(new Error("HTTP " + response.statusCode));
                            return;
                        }

                        let body = "";
                        response.setEncoding("utf8");
                        response.on("error", reject);
                        response.on("data", chunk => {
                            body += chunk;

                            if (body.length > 65536) {
                                response.destroy();
                                reject(new Error("manifest.json слишком большой"));
                            }
                        });
                        response.on("end", () => {
                            try {
                                resolve(JSON.parse(body));
                            } catch {
                                reject(new Error("Некорректный manifest.json"));
                            }
                        });
                    }
                );

                request.on("timeout", () => {
                    request.destroy(new Error("Таймаут проверки"));
                });
                request.on("error", reject);
            });
        }

        function compareDeckUiVersions(a, b) {
            const pa = String(a).split(".").map(n => parseInt(n, 10) || 0);
            const pb = String(b).split(".").map(n => parseInt(n, 10) || 0);

            for (let i = 0; i < 3; i++) {
                const diff = (pa[i] || 0) - (pb[i] || 0);
                if (diff) return diff;
            }
            return 0;
        }


handleMain("deck-cc-status", async () => {
    const status = { wifi: null, bluetooth: null, brightness: null };
    try {
        const { stdout } = await run("nmcli", ["radio", "wifi"]);
        status.wifi = /enabled/i.test(stdout) ? "on" : "off";
    } catch {}
    try {
        const { stdout } = await run("bluetoothctl", ["show"]);
        status.bluetooth = /Powered:\s*yes/i.test(stdout) ? "on" : "off";
    } catch {}
    try {
        const { stdout } = await run("brightnessctl", ["get"]);
        const { stdout: max } = await run("brightnessctl", ["max"]);
        const cur = Number(stdout.trim());
        const m = Number(max.trim());
        if (Number.isFinite(cur) && Number.isFinite(m) && m > 0) {
            status.brightness = Math.round((cur / m) * 100);
        }
    } catch {}
    return status;
});

handleMain("deck-brightness", async (_, direction) => {
    try {
        const { stdout } = await run("brightnessctl", ["get"]);
        const { stdout: max } = await run("brightnessctl", ["max"]);
        const cur = Number(stdout.trim());
        const m = Number(max.trim());
        if (!Number.isFinite(cur) || !Number.isFinite(m) || m <= 0) {
            throw new Error("no backlight");
        }
        let value = Math.round((cur / m) * 100);
        if (direction === "up") value = Math.min(100, value + 10);
        if (direction === "down") value = Math.max(1, value - 10);
        await run("brightnessctl", ["set", String(value) + "%"]);
        return { value };
    } catch {
        throw new Error("Яркость недоступна (нет backlight или brightnessctl)");
    }
});

handleMain("deck-wifi-toggle", async () => {
    try {
        const { stdout } = await run("nmcli", ["radio", "wifi"]);
        const isOn = /enabled/i.test(stdout);
        await run("nmcli", ["radio", "wifi", isOn ? "off" : "on"]);
        return { state: isOn ? "off" : "on" };
    } catch {
        throw new Error("Не найден NetworkManager (nmcli)");
    }
});

handleMain("deck-bluetooth-toggle", async () => {
    const before = await deckBluetoothState();
    if (!before.state) throw new Error(before.reason);
    const target = before.state === "on" ? "off" : "on";
    let output;
    try {
        output = await run("bluetoothctl", ["power", target], ccDeviceOptions);
    } catch (error) {
        output = error;
    }
    const after = await deckBluetoothState();
    if (after.state !== target) {
        const log = `${output.stdout || ""} ${output.stderr || ""}`;
        throw new Error(/rfkill|blocked/i.test(log)
            ? "Bluetooth заблокирован (rfkill)"
            : after.reason || "BlueZ не подтвердил переключение");
    }
    return after;
});

        handleMain("check-app-update", async () => {
            const current = require("./package.json").version;

            try {
                const manifest = await fetchDeckUiManifest();
                const latest = String(manifest.version || "");

                return {
                    current,
                    latest,
                    available: compareDeckUiVersions(latest, current) > 0,
                       downloadUrl: manifest.downloadUrl || "",
                       changelog: manifest.changelog || "",
                       date: manifest.date || "",
                       error: null
                };
            } catch (error) {
                return {
                    current,
                    latest: null,
                    available: false,
                    downloadUrl: "",
                    changelog: "",
                    date: "",
                    error: error.message
                };
            }

});


// DECK_CC_V2
const deckCCState = { cpu: null, net: null, netTime: 0, brightness: null };

function deckCpuSnapshot() {
    return os.cpus().map(c => ({ ...c.times }));
}

function deckCpuUsage(prev, next) {
    const sum = t => t.user + t.nice + t.sys + t.idle + t.irq;
    let idle = 0;
    let total = 0;
    next.forEach((t, i) => {
        const p = prev[i];
        if (!p) return;
        total += sum(t) - sum(p);
        idle += t.idle - p.idle;
    });
    return total > 0 ? Math.round((1 - idle / total) * 100) : null;
}

async function deckCpuTemp() {
    const preferred = ["k10temp", "zenpower", "coretemp", "cpu_thermal", "acpitz"];
    try {
        const base = "/sys/class/hwmon";
        let best = null;
        for (const entry of await fs.readdir(base)) {
            try {
                const name = (await fs.readFile(`${base}/${entry}/name`, "utf8")).trim();
                const rank = preferred.indexOf(name);
                if (rank === -1) continue;
                const raw = Number(await fs.readFile(`${base}/${entry}/temp1_input`, "utf8"));
                if (!Number.isFinite(raw)) continue;
                if (!best || rank < best.rank) best = { rank, value: Math.round(raw / 1000) };
            } catch {}
        }
        if (best) return best.value;
    } catch {}
    try {
        const raw = Number(await fs.readFile("/sys/class/thermal/thermal_zone0/temp", "utf8"));
        if (Number.isFinite(raw)) return Math.round(raw / 1000);
    } catch {}
    return null;
}

async function deckMemInfo() {
    const text = await fs.readFile("/proc/meminfo", "utf8");
    const get = key => {
        const m = text.match(new RegExp("^" + key + ":\\s+(\\d+)", "m"));
        return m ? Number(m[1]) * 1024 : 0;
    };
    return {
        total: get("MemTotal"),
        available: get("MemAvailable"),
        swapTotal: get("SwapTotal"),
        swapFree: get("SwapFree")
    };
}

async function deckNetBytes() {
    const text = await fs.readFile("/proc/net/dev", "utf8");
    let rx = 0;
    let tx = 0;
    for (const line of text.split("\n").slice(2)) {
        const idx = line.indexOf(":");
        if (idx === -1) continue;
        const name = line.slice(0, idx).trim();
        if (/^(lo|tun|wg|docker|veth|virbr|br-)/.test(name)) continue;
        const f = line.slice(idx + 1).trim().split(/\s+/).map(Number);
        rx += f[0] || 0;
        tx += f[8] || 0;
    }
    return { rx, tx };
}

async function deckVolumeState() {
    const { stdout } = await run("wpctl", ["get-volume", "@DEFAULT_AUDIO_SINK@"], { timeout: 3000 });
    const m = stdout.match(/Volume:\s*([\d.]+)/);
    let device = null;
    try {
        const { stdout: info } = await run("wpctl", ["inspect", "@DEFAULT_AUDIO_SINK@"], { timeout: 3000 });
        const d = info.match(/node\.description\s*=\s*"([^"]*)"/) || info.match(/node\.nick\s*=\s*"([^"]*)"/);
        device = d ? d[1] : null;
    } catch {}
    return {
        value: m ? Math.round(Number(m[1]) * 100) : null,
        muted: stdout.includes("MUTED"),
        device
    };
}

async function deckScreenBrightness() {
    try {
        const { stdout } = await run("kscreen-doctor", ["-o"], { timeout: 4000 });
        const clean = stdout.replace(/\x1b\[[0-9;]*m/g, "");
        const outputs = [];
        let current = null;
        for (const line of clean.split("\n")) {
            const head = line.match(/^\s*Output:\s*\d+\s+(\S+)/);
            if (head) {
                current = { name: head[1] };
                outputs.push(current);
                continue;
            }
            const b = line.match(/Brightness control:\s*supported(?:,\s*set to\s*(\d+)%)?/i);
            if (b && current) {
                current.supported = true;
                current.value = b[1] ? Number(b[1]) : null;
            }
        }
        const supported = outputs.filter(o => o.supported);
        if (supported.length) {
            return {
                value: supported[0].value ?? 100,
                outputs: supported.map(o => o.name),
                backend: "kscreen"
            };
        }
    } catch {}
    try {
        const { stdout } = await run("brightnessctl", ["get"], { timeout: 3000 });
        const { stdout: max } = await run("brightnessctl", ["max"], { timeout: 3000 });
        const cur = Number(stdout.trim());
        const m = Number(max.trim());
        if (Number.isFinite(cur) && m > 0) {
            return { value: Math.round(cur / m * 100), outputs: [], backend: "brightnessctl" };
        }
    } catch {}
    return null;
}

async function deckNetworkState() {
    const result = { type: null, connection: null, vpn: null, wifi: null };
    try {
        const { stdout } = await run("nmcli", ["-t", "-f", "TYPE,STATE,CONNECTION", "dev"], { timeout: 3000 });
        const rows = stdout.trim().split("\n").filter(Boolean).map(line => {
            const parts = line.split(/(?<!\\):/).map(p => p.replace(/\\:/g, ":"));
            return { type: parts[0], state: parts[1] || "", connection: parts.slice(2).join(":") };
        });
        const primary = rows.find(r =>
            (r.type === "ethernet" || r.type === "wifi") && r.state.startsWith("connected")
        );
        if (primary) {
            result.type = primary.type;
            result.connection = primary.connection;
        }
        const vpn = rows.find(r =>
            ["tun", "wireguard", "vpn"].includes(r.type) && r.state.startsWith("connected")
        );
        if (vpn) result.vpn = vpn.connection;
        if (rows.some(r => r.type === "wifi")) {
            const { stdout: radio } = await run("nmcli", ["radio", "wifi"], { timeout: 3000 });
            result.wifi = /enabled/i.test(radio) ? "on" : "off";
        }
    } catch {}
    return result;
}

const ccDeviceOptions = {
    timeout: 2400, env: { ...process.env, LC_ALL: "C" }
};

async function deckBluetoothState() {
    let result;
    try {
        result = await run("bluetoothctl", ["show"], ccDeviceOptions);
    } catch (error) {
        if (error.code === "ENOENT") return {state: null, reason: "Нет bluetoothctl"};
        result = error;
    }
    const text = `${result.stdout || ""}\n${result.stderr || ""}`;
    const powered = text.match(/^\s*Powered:[ \t]*(yes|no)\b/m);
    if (powered) return {state: powered[1] === "yes" ? "on" : "off"};
    return {
        state: null,
        reason: /no (default controller|controllers)/i.test(text)
            ? "Контроллер не найден" : "BlueZ не ответил"
    };
}

async function deckCCMicState() {
    try {
        const {stdout} = await run("wpctl", ["get-volume", "@DEFAULT_AUDIO_SOURCE@"], ccDeviceOptions);
        return /Volume:\s*\d/.test(stdout) ? {muted: stdout.includes("MUTED")} : null;
    } catch { return null; }
}

handleMain("deck-cc-mic-toggle", async () => {
    const before = await deckCCMicState();
    if (!before) throw new Error("Нет доступного аудиовхода");
    await run("wpctl", ["set-mute", "@DEFAULT_AUDIO_SOURCE@", before.muted ? "0" : "1"], ccDeviceOptions);
    const after = await deckCCMicState();
    if (!after || after.muted === before.muted) throw new Error("PipeWire не подтвердил изменение");
    return after;
});

handleMain("deck-cc-full-status", async (_, full) => {
    let prev = deckCCState.cpu;
    let next = deckCpuSnapshot();
    if (!prev) {
        prev = next;
        await new Promise(resolve => setTimeout(resolve, 200));
        next = deckCpuSnapshot();
    }
    deckCCState.cpu = next;

    const [mem, disk, temp, net] = await Promise.all([
        deckMemInfo().catch(() => null),
        fs.statfs(os.homedir()).catch(() => null),
        deckCpuTemp(),
        deckNetBytes().catch(() => null)
    ]);

    let netRx = 0;
    let netTx = 0;
    const now = Date.now();
    if (net && deckCCState.net && now > deckCCState.netTime) {
        const sec = (now - deckCCState.netTime) / 1000;
        netRx = Math.max(0, Math.round((net.rx - deckCCState.net.rx) / sec));
        netTx = Math.max(0, Math.round((net.tx - deckCCState.net.tx) / sec));
    }
    if (net) {
        deckCCState.net = net;
        deckCCState.netTime = now;
    }

    let battery = null;
    try {
        const entries = await fs.readdir("/sys/class/power_supply");
        const device = entries.find(item => item.startsWith("BAT"));
        if (device) {
            battery = Number(await fs.readFile(`/sys/class/power_supply/${device}/capacity`, "utf8"));
        }
    } catch {}

    const cpus = os.cpus();
    const status = {
        cpuUsage: deckCpuUsage(prev, next),
        cpuTemp: temp,
        cpuModel: cpus[0]?.model || "",
        cores: cpus.length,
        memory: mem ? mem.total : os.totalmem(),
        freeMemory: mem ? mem.available : os.freemem(),
        swapTotal: mem ? mem.swapTotal : 0,
        swapFree: mem ? mem.swapFree : 0,
        diskTotal: disk ? Number(disk.blocks) * Number(disk.bsize) : 0,
        diskFree: disk ? Number(disk.bavail) * Number(disk.bsize) : 0,
        uptime: os.uptime(),
        loadavg: os.loadavg()[0],
        kernel: os.release(),
        hostname: os.hostname(),
        netRx,
        netTx,
        battery
    };

    if (full) {
        const [volume, brightness, network, bluetooth, mic] = await Promise.all([
            deckVolumeState().catch(() => null),
            deckScreenBrightness(),
            deckNetworkState(),
            deckBluetoothState(),
            deckCCMicState()
        ]);
        deckCCState.brightness = brightness;
        Object.assign(status, { volume, brightness, network, bluetooth, mic });
    }

    return status;
});

handleMain("deck-set-volume", async (_, value) => {
    const v = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    await run("wpctl", ["set-volume", "-l", "1.0", "@DEFAULT_AUDIO_SINK@", (v / 100).toFixed(2)]);
    return deckVolumeState();
});

handleMain("deck-set-brightness", async (_, value) => {
    const v = Math.max(5, Math.min(100, Math.round(Number(value) || 0)));
    const info = deckCCState.brightness || await deckScreenBrightness();
    if (!info) throw new Error("Управление яркостью недоступно");
    if (info.backend === "kscreen") {
        await run(
            "kscreen-doctor",
            info.outputs.map(name => `output.${name}.brightness.${v}`),
            { timeout: 4000 }
        );
    } else {
        await run("brightnessctl", ["set", v + "%"]);
    }
    if (deckCCState.brightness) deckCCState.brightness.value = v;
    return { value: v };
});


// DECKBOX_STEAM_ENGINE_V1
const deckMprisPlayer = require("./app/native/mpris.cjs");
handleMain("deck-player-state", (event, known) =>
    deckMprisPlayer.state(typeof known === "string" ? known.slice(0, 400) : "")
);
handleMain("deck-player-command", (event, command) =>
    deckMprisPlayer.command(command)
);
require("./app/native/steam.cjs").register(
    ipcMain,
    () => mainWindow
);

require("./app/native/padbattery.cjs").register(ipcMain);

ipcMain.handle("deck-window-mode", (event, mode) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;
    if (mode === "desktop") {
        win.setKiosk(false);
        win.setFullScreen(false);
        win.setMinimizable(true);
        win.setMaximizable(true);
        win.setSize(1280, 800);
        win.center();
    } else if (!deckDevelopment) {
        win.setFullScreen(true);
        win.setKiosk(true);
    }
});

ipcMain.handle("deck-has-pad", async () => {
    try {
        const list = await require("node:fs/promises").readFile("/proc/bus/input/devices", "utf8");
        return /Handlers=.*js[0-9]/.test(list);
    } catch {
        return false;
    }
});
