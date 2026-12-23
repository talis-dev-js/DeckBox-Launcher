
"use strict";

const { ipcRenderer } = require("electron");

if (process.isMainFrame) {
    let previous = [];

    /* MEDIA-052 · Twitch: курсор и экранная клавиатура */
    const TW = /(^|\.)twitch\.tv$/.test(location.hostname);
    const rawSend = action => ipcRenderer.send("deck-media-controller", action);
    const cur = { x: 0, y: 0, init: false, el: null };
    const kb = { open: false, shift: false, lang: 0, row: 1, col: 0, top: false, el: null };
    const css = (el, text) => { el.style.cssText = text; return el; };

    const LAYOUTS = [
        ["1234567890".split(""), "qwertyuiop".split(""), "asdfghjkl".split(""), "zxcvbnm,.?".split("")],
        ["1234567890".split(""), "йцукенгшщзхъ".split(""), "фывапролджэ".split(""), "ячсмитьбю.,".split("")]
    ];

    const ACTIONS = [
        { id: "shift", label: "⇧", w: 1 },
        { id: "lang", label: "RU/EN", w: 1.4 },
        { id: "space", label: "Пробел", w: 4 },
        { id: "bs", label: "⌫", w: 1.2 },
        { id: "enter", label: "Ввод", w: 1.4 },
        { id: "close", label: "✕", w: 1 }
    ];

    function rowKeys(r) {
        if (r >= 4) return ACTIONS;

        return LAYOUTS[kb.lang][r].map(ch => {
            const value = kb.shift ? ch.toUpperCase() : ch;
            return { id: "ch", label: value, value, w: 1 };
        });
    }

    function editable() {
        const e = document.activeElement;

        if (!e) return false;
        if (e.isContentEditable) return true;
        if (e.tagName === "TEXTAREA") return true;
        if (e.tagName !== "INPUT") return false;

        return !["button", "checkbox", "radio", "submit", "range", "file", "color", "image", "reset"]
            .includes(String(e.type || "").toLowerCase());
    }

    function placeCursor() {
        if (!document.documentElement) return;

        if (!cur.el) {
            cur.el = css(document.createElement("div"),
                "position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;" +
                "border-radius:50%;background:rgba(255,255,255,.92);border:3px solid #111;" +
                "box-shadow:0 2px 10px rgba(0,0,0,.5);z-index:2147483647;pointer-events:none");
            document.documentElement.appendChild(cur.el);
        }

        cur.el.style.transform = "translate(" + cur.x + "px," + cur.y + "px)";
    }

    function drawKeyboard() {
        if (!kb.el) {
            if (!kb.open || !document.documentElement) return;
            kb.el = document.createElement("div");
            document.documentElement.appendChild(kb.el);
        }

        css(kb.el,
            "position:fixed;left:50%;transform:translateX(-50%);" +
            (kb.top ? "top:16px;" : "bottom:16px;") +
            "width:min(94vw,920px);padding:12px;border-radius:22px;" +
            "background:rgba(18,18,22,.97);box-shadow:0 10px 40px rgba(0,0,0,.6);" +
            "z-index:2147483646;pointer-events:none;" +
            "font:600 20px system-ui,sans-serif;color:#fff;display:" + (kb.open ? "block" : "none"));

        kb.el.textContent = "";

        for (let r = 0; r < 5; r++) {
            const row = css(document.createElement("div"),
                "display:flex;gap:8px;margin:" + (r ? "8px" : "0") + " 0 0");

            rowKeys(r).forEach((k, c) => {
                const on = r === kb.row && c === kb.col;
                const cell = css(document.createElement("div"),
                    "flex:" + k.w + " 1 0;height:46px;display:flex;align-items:center;" +
                    "justify-content:center;border-radius:999px;" +
                    "background:" + (on ? "#fff" : "rgba(255,255,255,.12)") + ";" +
                    "color:" + (on ? "#111" : "#fff") + ";" +
                    (k.id === "shift" && kb.shift ? "outline:2px solid #fff;" : ""));
                cell.textContent = k.label;
                row.appendChild(cell);
            });

            kb.el.appendChild(row);
        }
    }

    function openKb() {
        const e = document.activeElement;
        const r = e && e.getBoundingClientRect ? e.getBoundingClientRect() : null;

        kb.top = Boolean(r && r.top + r.height / 2 > innerHeight / 2);
        kb.open = true;
        kb.row = 1;
        kb.col = 0;
        drawKeyboard();
    }

    function closeKb() {
        kb.open = false;
        drawKeyboard();
    }

    function moveKb(dir) {
        if (dir === "left") kb.col = Math.max(0, kb.col - 1);
        if (dir === "right") kb.col = Math.min(rowKeys(kb.row).length - 1, kb.col + 1);
        if (dir === "up") kb.row = Math.max(0, kb.row - 1);

        if (dir === "down") {
            kb.row = Math.min(4, kb.row + 1);
            if (kb.row === 4) kb.col = 2;
        }

        kb.col = Math.min(kb.col, rowKeys(kb.row).length - 1);
        drawKeyboard();
    }

    function pressKey() {
        const k = rowKeys(kb.row)[kb.col];

        if (!k) return;

        if (k.id === "ch") rawSend("type:" + k.value);
        else if (k.id === "space") rawSend("type: ");
        else if (k.id === "bs") rawSend("key:Backspace");
        else if (k.id === "shift") kb.shift = !kb.shift;
        else if (k.id === "lang") kb.lang = 1 - kb.lang;
        else if (k.id === "enter") {
            rawSend("key:Enter");
            closeKb();
            return;
        } else if (k.id === "close") {
            closeKb();
            return;
        }

        drawKeyboard();
    }

    function route(action) {
        if (!TW || action === "close") {
            rawSend(action);
            return;
        }

        if (kb.open) {
            if (["up", "down", "left", "right"].includes(action)) moveKb(action);
            else if (action === "enter") pressKey();
            else if (action === "back") closeKb();
            else if (action === "play") rawSend("key:Backspace");

            return;
        }

        if (action === "enter") {
            rawSend("click");
            setTimeout(() => { if (editable()) openKb(); }, 250);
            return;
        }

        rawSend(action);
    }

    let wasDown = [];
    let armed = false;

    function extraLoop() {
        const pad = Array.from(navigator.getGamepads?.() || []).find(item => item?.connected);

        if (TW && pad && document.hasFocus()) {
            const down = index => Boolean(pad.buttons[index]?.pressed);

            if (!armed) {
                if (!pad.buttons.some(button => button.pressed)) armed = true;
            } else {
                if (down(3) && !wasDown[3] && !down(8)) {
                    if (kb.open) closeKb();
                    else openKb();
                }

                if (down(9) && !down(8) && !wasDown[9] && kb.open) {
                    rawSend("key:Enter");
                    closeKb();
                }

                if (down(3) && !wasDown[3] && kb.open === false && false) {
                    rawSend("type: ");
                }

                if (!kb.open) {
                    const x = pad.axes[0] || 0;
                    const y = pad.axes[1] || 0;
                    const m = Math.hypot(x, y);

                    if (m > 0.18) {
                        if (!cur.init) {
                            cur.x = innerWidth / 2;
                            cur.y = innerHeight / 2;
                            cur.init = true;
                        }

                        const k = (m - 0.18) / 0.82;
                        const speed = 4 + 20 * k * k;

                        cur.x = Math.min(innerWidth - 1, Math.max(0, cur.x + x / m * speed));
                        cur.y = Math.min(innerHeight - 1, Math.max(0, cur.y + y / m * speed));
                        placeCursor();
                        rawSend("cursor:" + Math.round(cur.x) + ":" + Math.round(cur.y));
                    }
                }
            }

            wasDown = pad.buttons.map(button => button.pressed);
        }

        requestAnimationFrame(extraLoop);
    }

    window.addEventListener("DOMContentLoaded", () => {
        requestAnimationFrame(extraLoop);
    });
    let blockUntilRelease = true;
    let held = "";
    let repeat = 0;

    function send(action) {
        route(action);
    }

    function poll() {
        const pad = Array.from(
            navigator.getGamepads?.() || []
        ).find(item => item?.connected);

        if (pad && document.hasFocus()) {
            const pressed = index =>
                Boolean(pad.buttons[index]?.pressed);

            const triggered = index =>
                pressed(index) && !previous[index];

            if (blockUntilRelease) {
                if (!pad.buttons.some(button => button.pressed)) {
                    blockUntilRelease = false;
                }
            } else {
                if (pressed(8) && pressed(9)) {
                    send("close");
                    blockUntilRelease = true;
                } else {
                    if (triggered(0)) send("enter");
                    if (triggered(1)) send("back");
                    if (triggered(2)) send("play");

                    if (triggered(4)) send("previous");
                    if (triggered(5)) send("next");

                    const x = pad.axes[0] || 0;
                    const y = pad.axes[1] || 0;

                    let direction = "";

                    if (pressed(12)) direction = "up";
                    else if (pressed(13)) direction = "down";
                    else if (pressed(14)) direction = "left";
                    else if (pressed(15)) direction = "right";
                    else if (!(TW && !kb.open) && Math.max(Math.abs(x), Math.abs(y)) > .55) {
                        direction = Math.abs(x) > Math.abs(y)
                            ? x > 0 ? "right" : "left"
                            : y > 0 ? "down" : "up";
                    }

                    const now = performance.now();

                    if (direction && direction !== held) {
                        held = direction;
                        repeat = now + 380;
                        send(direction);
                    } else if (direction && now >= repeat) {
                        repeat = now + 125;
                        send(direction);
                    } else if (!direction) {
                        held = "";
                    }
                }
            }

            const wheelY = pad.axes[3] || 0;

            if (!blockUntilRelease && Math.abs(wheelY) > 0.2) {
                send("wheel:" + Math.round(wheelY * -60));
            }

            previous = pad.buttons.map(button => button.pressed);
        }

        requestAnimationFrame(poll);
    }

    window.addEventListener("DOMContentLoaded", () => {
        requestAnimationFrame(poll);
    });
}
