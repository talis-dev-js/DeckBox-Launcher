"use strict";

/* Preload локальных приложений .deckapp: только выход. Select+Start закрывает приложение всегда. */

const { contextBridge, ipcRenderer } = require("electron");

if (process.isMainFrame) {
    const send = action => ipcRenderer.send("deck-media-controller", action);

    contextBridge.exposeInMainWorld("__deckHost", Object.freeze({
        exit: () => send("close")
    }));

    let armed = false;

    function guard() {
        requestAnimationFrame(guard);

        const pad = Array.from(navigator.getGamepads ? navigator.getGamepads() : [])
            .find(item => item && item.connected);

        if (!pad) return;

        const down = index => Boolean(pad.buttons[index] && pad.buttons[index].pressed);

        if (!armed) {
            if (!pad.buttons.some(button => button.pressed)) armed = true;
            return;
        }

        if (down(8) && down(9)) {
            armed = false;
            send("close");
        }
    }

    window.addEventListener("DOMContentLoaded", () => {
        requestAnimationFrame(guard);
    });
}
