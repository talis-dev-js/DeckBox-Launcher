/* DeckBox SDK: управление геймпадом для приложений .deckapp. Подключается автоматически. */
(() => {
    "use strict";

    if (window.DeckApp) return;

    const SELECTOR = [
        "a[href]",
        "button",
        "input:not([type=hidden])",
        "select",
        "textarea",
        "summary",
        "[tabindex]:not([tabindex=\"-1\"])",
        "[data-focus]"
    ].join(",");

    const TEXT_TYPES = ["text", "search", "email", "url", "tel", "password", "number", ""];

    const EVENT_BUTTONS = { 2: "x", 3: "y", 4: "lb", 5: "rb", 6: "lt", 7: "rt", 10: "l3", 11: "r3" };

    const state = { raw: false, armed: false, prev: [], held: "", repeatAt: 0, last: null };
    const kb = { open: false, target: null, row: 1, col: 0, shift: false, lang: 0, el: null };

    const KEY_ROWS = [
        ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm,.-"],
        ["1234567890", "йцукенгшщзхъ", "фывапролджэ", "ячсмитьбю.,-"]
    ];

    const ACTION_ROW = [
        ["shift", "⇧", 1],
        ["lang", "RU/EN", 1.4],
        ["space", "Пробел", 4],
        ["bs", "⌫", 1.2],
        ["enter", "Ввод", 1.4],
        ["close", "✕", 1]
    ];

    const STYLE = [
        ".deck-kb{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(94vw,920px);padding:12px;border-radius:22px;background:rgba(18,18,22,.97);box-shadow:0 10px 40px rgba(0,0,0,.6);z-index:2147483646;font:600 20px system-ui,sans-serif;color:#fff;display:none;box-sizing:border-box}",
        ".deck-kb.top{bottom:auto;top:16px}",
        ".deck-kb-text{min-height:28px;margin:0 0 4px;padding:6px 14px;border-radius:12px;background:rgba(255,255,255,.08);font-weight:500;white-space:pre;overflow:hidden;text-overflow:ellipsis}",
        ".deck-kb-row{display:flex;gap:8px;margin-top:8px}",
        ".deck-kb-key{height:46px;display:flex;align-items:center;justify-content:center;border-radius:999px;background:rgba(255,255,255,.12)}",
        ".deck-kb-key.on{background:#fff;color:#111}",
        ".deck-kb-key.mod{outline:2px solid #fff}"
    ].join("");

    /* ---------- фокус ---------- */

    function current() {
        const el = document.activeElement;

        return el && el !== document.body && el !== document.documentElement ? el : null;
    }

    function visible(el) {
        if (el.disabled || el.closest("[hidden],[inert]")) return false;

        const rect = el.getBoundingClientRect();

        if (rect.width < 2 || rect.height < 2) return false;

        const style = getComputedStyle(el);

        return style.visibility !== "hidden" &&
            style.display !== "none" &&
            style.pointerEvents !== "none";
    }

    function candidates() {
        return Array.from(document.querySelectorAll(SELECTOR)).filter(visible);
    }

    function focusEl(el) {
        if (!el) return;

        if (state.last && state.last !== el) state.last.classList.remove("deck-focus");

        if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");

        el.classList.add("deck-focus");
        state.last = el;
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }

    const gap = (a1, a2, b1, b2) => (b1 > a2 ? b1 - a2 : a1 > b2 ? a1 - b2 : 0);

    function pick(dir, from, items) {
        const o = from.getBoundingClientRect();
        const ox = o.left + o.width / 2;
        const oy = o.top + o.height / 2;

        let best = null;
        let bestScore = Infinity;

        for (const el of items) {
            if (el === from) continue;

            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;

            let ahead;
            let edge;
            let cross;
            let side;

            if (dir === "left") {
                ahead = ox - cx;
                edge = o.left - r.right;
                cross = gap(o.top, o.bottom, r.top, r.bottom);
                side = Math.abs(cy - oy);
            } else if (dir === "right") {
                ahead = cx - ox;
                edge = r.left - o.right;
                cross = gap(o.top, o.bottom, r.top, r.bottom);
                side = Math.abs(cy - oy);
            } else if (dir === "up") {
                ahead = oy - cy;
                edge = o.top - r.bottom;
                cross = gap(o.left, o.right, r.left, r.right);
                side = Math.abs(cx - ox);
            } else {
                ahead = cy - oy;
                edge = r.top - o.bottom;
                cross = gap(o.left, o.right, r.left, r.right);
                side = Math.abs(cx - ox);
            }

            if (ahead <= 1) continue;

            if ((dir === "left" || dir === "right") && cross > Math.max(o.height, r.height)) continue;

            const score = Math.max(0, edge) + cross * 3 + side * 0.1;

            if (score < bestScore) {
                bestScore = score;
                best = el;
            }
        }

        return best;
    }

    function scrollable(el, vertical) {
        for (let node = el; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
            const style = getComputedStyle(node);

            if (vertical) {
                if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
            } else if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) {
                return node;
            }
        }

        return null;
    }

    function nudge(dx, dy) {
        const target = current() || document.body;
        const box = dy ? scrollable(target, true) : dx ? scrollable(target, false) : null;

        if (box) box.scrollBy(dx, dy);
        else window.scrollBy(dx, dy);
    }

    function stepRange(el, sign) {
        if (sign > 0) el.stepUp();
        else el.stepDown();

        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function move(dir) {
        const items = candidates();
        const from = current();

        if (!items.length) {
            nudge(0, dir === "up" ? -140 : dir === "down" ? 140 : 0);
            return;
        }

        if (!from || !items.includes(from)) {
            const inView = items.find(el => {
                const rect = el.getBoundingClientRect();

                return rect.top >= 0 && rect.bottom <= window.innerHeight;
            });

            focusEl(inView || items[0]);
            return;
        }

        if (from.type === "range" && (dir === "left" || dir === "right")) {
            stepRange(from, dir === "right" ? 1 : -1);
            return;
        }

        const next = pick(dir, from, items);

        if (next) focusEl(next);
        else if (dir === "up" || dir === "down") nudge(0, dir === "up" ? -140 : 140);
    }

    /* ---------- выход и назад ---------- */

    function exit() {
        if (window.__deckHost && window.__deckHost.exit) window.__deckHost.exit();
        else history.back();
    }

    function back() {
        if (document.dispatchEvent(new CustomEvent("deck:back", { cancelable: true }))) exit();
    }

    function emit(name, index) {
        document.dispatchEvent(new CustomEvent("deck:button", { detail: { name, index } }));
    }

    /* ---------- экранная клавиатура ---------- */

    function insertText(el, text) {
        if (el.isContentEditable) {
            document.execCommand("insertText", false, text);
            return;
        }

        let start = null;

        try {
            start = el.selectionStart;
        } catch {
            start = null;
        }

        if (start === null || start === undefined) el.value = el.value + text;
        else el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");

        el.dispatchEvent(new Event("input", { bubbles: true }));
    }

    function backspace(el) {
        if (el.isContentEditable) {
            document.execCommand("delete");
            return;
        }

        let start = null;
        let end = null;

        try {
            start = el.selectionStart;
            end = el.selectionEnd;
        } catch {
            start = null;
        }

        if (start === null || start === undefined) el.value = el.value.slice(0, -1);
        else if (start !== end) el.setRangeText("", start, end, "end");
        else if (start > 0) el.setRangeText("", start - 1, start, "end");

        el.dispatchEvent(new Event("input", { bubbles: true }));
    }

    function rowKeys(row) {
        if (row >= 4) return ACTION_ROW.map(item => ({ id: item[0], label: item[1], w: item[2] }));

        return KEY_ROWS[kb.lang][row].split("").map(ch => {
            const value = kb.shift ? ch.toUpperCase() : ch;

            return { id: "ch", label: value, value, w: 1 };
        });
    }

    function drawKeyboard() {
        if (!kb.el) {
            if (!kb.open) return;

            kb.el = document.createElement("div");
            kb.el.className = "deck-kb";
            document.documentElement.appendChild(kb.el);
        }

        kb.el.style.display = kb.open ? "block" : "none";
        kb.el.textContent = "";

        const preview = document.createElement("div");
        const target = kb.target;
        const value = target ? (target.value !== undefined ? target.value : target.textContent) : "";

        preview.className = "deck-kb-text";
        preview.textContent = target && target.type === "password" ? "•".repeat(value.length) : value;
        kb.el.appendChild(preview);

        for (let r = 0; r < 5; r++) {
            const line = document.createElement("div");

            line.className = "deck-kb-row";

            rowKeys(r).forEach((key, c) => {
                const cell = document.createElement("div");

                cell.className = "deck-kb-key" +
                    (r === kb.row && c === kb.col ? " on" : "") +
                    (key.id === "shift" && kb.shift ? " mod" : "");

                cell.style.flex = key.w + " 1 0";
                cell.textContent = key.label;
                line.appendChild(cell);
            });

            kb.el.appendChild(line);
        }
    }

    function openKeyboard(el) {
        const target = el || current();

        if (!target) return;

        const rect = target.getBoundingClientRect();

        kb.open = true;
        kb.target = target;
        kb.row = 1;
        kb.col = 0;
        drawKeyboard();
        kb.el.classList.toggle("top", rect.top + rect.height / 2 > window.innerHeight / 2);
    }

    function closeKeyboard() {
        kb.open = false;
        drawKeyboard();

        if (kb.target) kb.target.focus({ preventScroll: true });

        kb.target = null;
    }

    function moveKeyboard(dir) {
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

    function submit() {
        const target = kb.target;

        if (target && target.tagName === "TEXTAREA") {
            insertText(target, "\n");
            drawKeyboard();
            return;
        }

        closeKeyboard();

        if (!target) return;

        const options = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true };
        const accepted = target.dispatchEvent(new KeyboardEvent("keydown", options));

        target.dispatchEvent(new KeyboardEvent("keyup", options));

        if (accepted && target.form && typeof target.form.requestSubmit === "function") {
            target.form.requestSubmit();
        }
    }

    function pressKey() {
        const key = rowKeys(kb.row)[kb.col];
        const target = kb.target;

        if (!key || !target) return;

        if (key.id === "ch") insertText(target, key.value);
        else if (key.id === "space") insertText(target, " ");
        else if (key.id === "bs") backspace(target);
        else if (key.id === "shift") kb.shift = !kb.shift;
        else if (key.id === "lang") kb.lang = 1 - kb.lang;
        else if (key.id === "close") {
            closeKeyboard();
            return;
        } else if (key.id === "enter") {
            submit();
            return;
        }

        drawKeyboard();
    }

    /* ---------- действия ---------- */

    function activate() {
        const el = current();

        if (!el) {
            focusEl(candidates()[0]);
            return;
        }

        const type = String(el.type || "").toLowerCase();

        if (el.tagName === "SELECT") {
            if (el.options.length) {
                el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
            }

            return;
        }

        if (
            el.tagName === "TEXTAREA" ||
            el.isContentEditable ||
            (el.tagName === "INPUT" && TEXT_TYPES.includes(type))
        ) {
            openKeyboard(el);
            return;
        }

        if (type === "range") return;

        el.click();
    }

    function frame() {
        requestAnimationFrame(frame);

        if (state.raw) return;

        const pad = Array.from(navigator.getGamepads ? navigator.getGamepads() : [])
            .find(item => item && item.connected);

        if (!pad || !document.hasFocus()) return;

        const down = index => Boolean(pad.buttons[index] && pad.buttons[index].pressed);
        const hit = index => down(index) && !state.prev[index];
        const now = performance.now();

        if (!state.armed) {
            if (!pad.buttons.some(button => button.pressed)) {
                state.armed = true;
                document.documentElement.classList.add("deck-gamepad");

                if (!current()) focusEl(candidates()[0]);
            }

            state.prev = pad.buttons.map(button => button.pressed);
            return;
        }

        if (!(down(8) && down(9))) {
            document.documentElement.classList.add("deck-gamepad");

            const x = pad.axes[0] || 0;
            const y = pad.axes[1] || 0;

            let dir = "";

            if (down(12)) dir = "up";
            else if (down(13)) dir = "down";
            else if (down(14)) dir = "left";
            else if (down(15)) dir = "right";
            else if (Math.max(Math.abs(x), Math.abs(y)) > 0.6) {
                dir = Math.abs(x) > Math.abs(y)
                    ? x > 0 ? "right" : "left"
                    : y > 0 ? "down" : "up";
            }

            if (dir) {
                if (dir !== state.held) {
                    state.held = dir;
                    state.repeatAt = now + 380;
                    if (kb.open) moveKeyboard(dir);
                    else move(dir);
                } else if (now >= state.repeatAt) {
                    state.repeatAt = now + 130;
                    if (kb.open) moveKeyboard(dir);
                    else move(dir);
                }
            } else {
                state.held = "";
            }

            if (kb.open) {
                if (hit(0)) pressKey();
                if (hit(1)) closeKeyboard();
                if (hit(2) && kb.target) {
                    backspace(kb.target);
                    drawKeyboard();
                }
                if (hit(3) && kb.target) {
                    insertText(kb.target, " ");
                    drawKeyboard();
                }
                if (hit(9)) submit();
            } else {
                if (hit(0)) activate();
                if (hit(1)) back();

                for (const index of Object.keys(EVENT_BUTTONS)) {
                    if (hit(Number(index))) emit(EVENT_BUTTONS[index], Number(index));
                }

                const rx = pad.axes[2] || 0;
                const ry = pad.axes[3] || 0;

                if (Math.abs(ry) > 0.2 || Math.abs(rx) > 0.2) {
                    nudge(Math.abs(rx) > 0.2 ? rx * 18 : 0, Math.abs(ry) > 0.2 ? ry * 18 : 0);
                }
            }
        }

        state.prev = pad.buttons.map(button => button.pressed);
    }

    /* ---------- публичный API ---------- */

    window.DeckApp = Object.freeze({
        version: "1",
        lang: String(navigator.language || "en").slice(0, 2).toLowerCase(),
        exit,
        focus: focusEl,
        keyboard: openKeyboard,
        raw(value) {
            state.raw = value !== false;

            if (state.raw) {
                if (kb.open) closeKeyboard();
            } else {
                state.armed = false;
            }
        },
        onBack(handler) {
            document.addEventListener("deck:back", event => {
                if (handler(event) === true) event.preventDefault();
            });
        },
        onButton(handler) {
            document.addEventListener("deck:button", event => handler(event.detail));
        }
    });

    function init() {
        const style = document.createElement("style");

        style.textContent = STYLE;
        document.head.appendChild(style);

        if (document.querySelector("meta[name=\"deck-input\"][content=\"raw\"]")) {
            state.raw = true;
        }

        document.addEventListener("mousemove", () => {
            document.documentElement.classList.remove("deck-gamepad");
        });

        document.addEventListener("focusin", event => {
            if (document.documentElement.classList.contains("deck-gamepad") && event.target.classList) {
                event.target.classList.add("deck-focus");
            }
        });

        document.addEventListener("focusout", event => {
            if (event.target.classList) event.target.classList.remove("deck-focus");
        });

        requestAnimationFrame(frame);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
