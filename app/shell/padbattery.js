(() => {
    if (!window.deck?.padBattery) return;
    const box = document.createElement("span");
    box.id = "padBattery";
    box.style.display = "none";
    document.getElementById("clock").before(box);
    let warned = false;

    async function update() {
        let pads = [];
        try {
            pads = await window.deck.padBattery();
        } catch {}
        box.style.display = pads.length ? "" : "none";
        box.textContent = pads
            .map(pad => "🎮 " + pad.level + "%" + (pad.charging ? " ⚡" : ""))
            .join("  ");
        const low = pads.some(pad => pad.level <= 15 && !pad.charging);
        if (low && !warned) notify("Геймпад садится, подключи зарядку");
        warned = low;
    }

    window.addEventListener("gamepadconnected", () => setTimeout(update, 1500));
    window.addEventListener("gamepaddisconnected", () => setTimeout(update, 1500));
    setInterval(update, 30000);
    setTimeout(update, 3000);
})();
