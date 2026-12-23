
"use strict";

const {
    WebContentsView,
    session,
    ipcMain
} = require("electron");

const path = require("node:path");

const APPS = {
    youtube: {
        name: "YouTube",
        url: "https://www.youtube.com/",
        hosts: [
            "youtube.com",
            "www.youtube.com",
            "m.youtube.com",
            "accounts.google.com",
            "consent.youtube.com",
            "consent.google.com"
        ]
    },

    twitch: {
        name: "Twitch",
        url: "https://www.twitch.tv/",
        hosts: [
            "twitch.tv",
            "www.twitch.tv",
            "m.twitch.tv",
            "passport.twitch.tv",
            "id.twitch.tv"
        ]
    }
};

/* MEDIA-051 · YouTube в ТВ-режиме */
const YT_TV = true; // false = обычный youtube.com
const YT_TV_URL = "https://www.youtube.com/tv";
const YT_TV_UA = "Mozilla/5.0 (PlayStation; PlayStation 5/2.26) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0 Safari/605.1.15";
let tvMode = false;

function prepareMedia(wc, id) {
    if (id === "youtube" && YT_TV) {
        wc.setUserAgent(YT_TV_UA);
        return true;
    }
    return false;
}

let lastCursor = { x: 200, y: 200 };

function register(getWindow) {
    let current = null;
    let resize = null;
    let owner = null;

    function validSender(event) {
        const win = getWindow();

        return Boolean(
            win &&
            !win.isDestroyed() &&
            event.sender === win.webContents &&
            event.senderFrame === win.webContents.mainFrame
        );
    }

    function closeMedia() {
        if (!current) return;

        const view = current;
        const win = owner;

        current = null;
        owner = null;

        if (win && !win.isDestroyed()) {
            if (resize) {
                win.removeListener("resize", resize);
            }

            win.contentView.removeChildView(view);

            win.webContents.send("deck-media-state", null);
            win.webContents.focus();
        }

        resize = null;

        if (!view.webContents.isDestroyed()) {
            view.webContents.close();
        }
    }

    async function launch(id) {
        if (
            typeof id !== "string" ||
            !Object.hasOwn(APPS, id)
        ) {
            throw new Error("Неизвестное приложение");
        }

        const win = getWindow();

        if (!win || win.isDestroyed()) {
            throw new Error("Окно DeckBox недоступно");
        }

        closeMedia();

        const item = APPS[id];

        const partition = "persist:deckbox-media-" + id;
        const mediaSession = session.fromPartition(partition);

        mediaSession.setPermissionRequestHandler(
            (_contents, _permission, callback) => callback(false)
        );

        mediaSession.setPermissionCheckHandler(() => false);

        if (!mediaSession.deckBoxDownloadGuard) {
            mediaSession.on("will-download", event => {
                event.preventDefault();
            });

            mediaSession.deckBoxDownloadGuard = true;
        }

        const view = new WebContentsView({
            webPreferences: {
                session: mediaSession,
                sandbox: true,
                contextIsolation: true,
                nodeIntegration: false,
                webSecurity: true,
                webviewTag: false,
                preload: path.join(__dirname, "media-preload.cjs")
            }
        });

        current = view;
        owner = win;

        const wc = view.webContents;

        function allowed(value) {
            try {
                const url = new URL(value);

                return (
                    url.protocol === "https:" &&
                    item.hosts.includes(url.hostname) &&
                    !url.port
                );
            } catch {
                return false;
            }
        }

        wc.setWindowOpenHandler(() => ({
            action: "deny"
        }));

        wc.on("will-navigate", (event, url) => {
            if (!allowed(url)) {
                event.preventDefault();
            }
        });

        wc.on("will-redirect", (event, url) => {
            if (!allowed(url)) {
                event.preventDefault();
            }
        });

        wc.on("before-input-event", (event, input) => {
            if (input.type !== "keyDown") return;

            if (input.key === "F10" || (input.key === "Escape" && !tvMode)) {
                event.preventDefault();
                closeMedia();
            }
        });

        wc.on("render-process-gone", () => {
            if (current === view) {
                closeMedia();
            }
        });

        view.setBackgroundColor("#101010");

        win.contentView.addChildView(view);

        resize = () => {
            if (win.isDestroyed() || current !== view) return;

            const [width, height] = win.getContentSize();

            view.setBounds({
                x: 0,
                y: 54,
                width,
                height: Math.max(1, height - 54)
            });
        };

        resize();

        win.on("resize", resize);

        win.webContents.send("deck-media-state", {
            id,
            name: item.name
        });

        wc.focus();

        try {
            await wc.loadURL((tvMode = prepareMedia(wc, id)) ? YT_TV_URL : item.url);

            if (current === view && !wc.isDestroyed()) {
                wc.focus();
            }

            return current === view;
        } catch (error) {
            if (current === view) {
                closeMedia();
                throw error;
            }

            return false;
        }
    }

    ipcMain.handle("deck-media-close", event => {
        if (!validSender(event)) return false;

        closeMedia();

        return true;
    });

    ipcMain.on("deck-media-controller", (event, action) => {
        if (!current) return;

        const wc = current.webContents;

        if (
            wc.isDestroyed() ||
            event.sender !== wc ||
            event.senderFrame !== wc.mainFrame
        ) {
            return;
        }

        const point = /^cursor:(\d{1,5}):(\d{1,5})$/.exec(String(action));

        if (point) {
            lastCursor = { x: Number(point[1]), y: Number(point[2]) };

            wc.sendInputEvent({
                type: "mouseMove",
                x: lastCursor.x,
                y: lastCursor.y
            });

            return;
        }

        if (action === "click") {
            const { x, y } = lastCursor;

            wc.sendInputEvent({ type: "mouseMove", x, y });

            for (const type of ["mouseDown", "mouseUp"]) {
                wc.sendInputEvent({
                    type,
                    x,
                    y,
                    button: "left",
                    clickCount: 1
                });
            }

            return;
        }

        const typed = /^type:([\s\S])$/u.exec(String(action));

        if (typed) {
            wc.insertText(typed[1]);
            return;
        }

        const pressed = /^key:(Backspace|Enter)$/.exec(String(action));

        if (pressed) {
            for (const type of ["keyDown", "keyUp"]) {
                wc.sendInputEvent({ type, keyCode: pressed[1] });
            }

            return;
        }

        if (action === "close") {
            closeMedia();
            return;
        }

        const wheel = /^wheel:(-?\d{1,3})$/.exec(String(action));

        if (wheel) {
            const b = current.getBounds();

            wc.sendInputEvent({
                type: "mouseWheel",
                x: Math.round(b.width / 2),
                y: Math.round(b.height / 2),
                deltaX: 0,
                deltaY: Number(wheel[1]),
                canScroll: true
            });

            return;
        }

        if (action === "back" && tvMode) {
            for (const type of ["keyDown", "keyUp"]) {
                wc.sendInputEvent({ type, keyCode: "Escape" });
            }

            return;
        }

        if (action === "back") {
            if (wc.navigationHistory.canGoBack()) {
                wc.navigationHistory.goBack();
            } else {
                closeMedia();
            }

            return;
        }

        const controls = {
            next: ["Tab", []],
            previous: ["Tab", ["shift"]],
            enter: ["Enter", []],
            play: ["Space", []],
            up: ["Up", []],
            down: ["Down", []],
            left: ["Left", []],
            right: ["Right", []]
        };

        if (!Object.hasOwn(controls, action)) return;

        const [keyCode, modifiers] = controls[action];

        wc.sendInputEvent({
            type: "keyDown",
            keyCode,
            modifiers
        });

        wc.sendInputEvent({
            type: "keyUp",
            keyCode,
            modifiers
        });
    });

    return {
        launch,
        close: closeMedia,

        list() {
            return [
                {
                    id: "youtube",
                    name: "YouTube",
                    game: false
                },
                {
                    id: "twitch",
                    name: "Twitch",
                    game: false
                }
            ];
        }
    };
}

module.exports = { register };
