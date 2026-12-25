/* ISLAND-077: таблетка острова. Открытую панель рисует control-center.js. */
function updateIsland() {
    const island = $("island");
    const trigger = $("islandTrigger");

    if (!island || !trigger) return;

    const pulse = deckPulseCurrent();
    const event = Boolean(pulse);
    const visible = islandOpen || (config.configured && (
        config.island === "always" ||
        (config.island === "home" && view === "home") ||
        (config.island === "events" && event)
    ));

    const type = islandOpen ? "open" : (pulse ? pulse.type : "idle");
    const key = type + ":" + (pulse ? pulse.id : "");

    island.classList.toggle("hidden", !visible);
    island.classList.toggle("expanded-label", !islandOpen && event);
    island.dataset.pulse = type;
    island.dataset.pads = !islandOpen && pulse && pulse.type === "together" ? String(pulse.pads || 0) : "0";

    trigger.setAttribute("aria-expanded", String(islandOpen));
    trigger.setAttribute("aria-controls", "islandContent");
    $("islandContent").inert = !islandOpen;

    let label;
    let extra;
    let hint;
    let percent = 0;

    if (islandOpen) {
        label = deckPulseTime();
        extra = "";
        hint = "Свернуть";
    } else if (pulse) {
        label = pulse.title;
        extra = pulse.detail;
        hint = pulse.hint;
        percent = pulse.progress || 0;
    } else {
        label = deckPulseTime();
        extra = deckPulseDate();
        hint = "Открыть центр управления";
    }

    deckPulseText($("islandLabel"), label);
    deckPulseText($("islandExtra"), extra);

    if (trigger.title !== hint) trigger.title = hint;

    /* обложка трека вместо маскота */
    const art = $("islandArt");
    const cover = !islandOpen && pulse && pulse.type === "music" && pulse.art ? pulse.art : "";

    if (art) {
        const coverKey = cover ? deckPlayer.artKey : "";

        if (art.dataset.k !== coverKey) {
            art.dataset.k = coverKey;
            if (cover) art.src = cover;
            else art.removeAttribute("src");
        }

        art.hidden = !cover;
    }

    island.dataset.art = cover ? "1" : "0";
    island.dataset.progress = percent > 0 ? "1" : "0";

    const bar = $("islandProgress");
    const width = percent + "%";

    if (bar && bar.style.width !== width) bar.style.width = width;

    if (deckPulse.key !== key) {
        deckPulse.key = key;
        island.classList.remove("pulse-swap");
        void island.offsetWidth;
        island.classList.add("pulse-swap");
    }
}

setInterval(() => {
    try {
        updateIsland();
    } catch {
        /* остров ещё не инициализирован */
    }
}, 2000);
