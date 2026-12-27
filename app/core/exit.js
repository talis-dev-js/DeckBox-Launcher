/* EXIT-001 · короткий выход: удержание Start + Select, Ctrl+Q. B на главной ничего не закрывает. */
window.DeckExit = (() => {
    "use strict";

    const HOLD = 1500;
    const HINT_EVERY = 20000;
    let since = null;
    let fired = false;
    let hintAt = 0;
    let bar = null;
    let fill = null;

    function ready() {
        if (typeof config === "undefined" || !config.configured) return false;
        if (typeof busy !== "undefined" && busy) return false;
        if (typeof keyboardActive !== "undefined" && keyboardActive) return false;
        return true;
    }

    function ask() {
        if (!ready()) return;
        if (typeof confirmPower !== "function") return;
        confirmPower("exit");
    }

    function hint() {
        const now = Date.now();
        if (now - hintAt < HINT_EVERY) return;
        hintAt = now;
        if (typeof toast === "function") toast("Выход: удерживай Start + Select или нажми Ctrl+Q");
    }

    function ensure() {
        if (bar) return;
        bar = document.createElement("div");
        bar.id = "exitHold";
        bar.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        label.textContent = "Удерживай для выхода";
        const track = document.createElement("i");
        fill = document.createElement("b");
        track.append(fill);
        bar.append(label, track);
        document.body.append(bar);
    }

    function held() {
        let list = [];
        try { list = Array.from(navigator.getGamepads ? navigator.getGamepads() : []); } catch (e) { list = []; }
        return list.some(p => p && p.buttons && p.buttons[8] && p.buttons[9] && p.buttons[8].pressed && p.buttons[9].pressed);
    }

    function reset() {
        since = null;
        fired = false;
        if (bar) bar.classList.remove("show");
    }

    function tick() {
        if (document.hidden) return;
        if (!ready() || !held()) { reset(); return; }
        if (fired) return;
        const now = performance.now();
        if (since === null) since = now;
        const p = Math.min(1, (now - since) / HOLD);
        ensure();
        bar.classList.add("show");
        fill.style.setProperty("width", Math.round(p * 100) + "%");
        if (p >= 1) {
            fired = true;
            bar.classList.remove("show");
            ask();
        }
    }

    document.addEventListener("keydown", event => {
        if (!event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.code !== "KeyQ") return;
        event.preventDefault();
        ask();
    }, true);

    setInterval(tick, 100);

    return { ask, hint, combo: held };
})();
