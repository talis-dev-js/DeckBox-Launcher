/* ISLAND-077: плеер (MPRIS). Состояние для острова и центра управления.
   Данные отдаёт main.cjs (busctl). Имя шины из интерфейса не передаётся. */
const deckPlayer = {
    info: null,
    art: "",
    artKey: "",
    busy: false,
    timer: 0,
    fails: 0,
    sig: ""
};

function deckPlayerViews() {
    try { updateIsland(); } catch {}
    try { if (islandOpen) deckCCUpdate(); } catch {}
}

function deckPlayerReset() {
    deckPlayer.info = null;
    deckPlayer.art = "";
    deckPlayer.artKey = "";
}

async function deckPlayerRefresh() {
    if (!window.deck?.playerState || deckPlayer.busy) return;
    deckPlayer.busy = true;

    try {
        const s = await window.deck.playerState(deckPlayer.artKey);

        if (s && s.ok && s.active) {
            deckPlayer.fails = 0;

            if (!s.artKey) {
                deckPlayer.art = "";
                deckPlayer.artKey = "";
            } else {
                if (typeof s.art === "string") deckPlayer.art = s.art;
                deckPlayer.artKey = s.artKey;
            }

            deckPlayer.info = {
                player: String(s.player || ""),
                status: String(s.status || "Stopped"),
                title: String(s.title || ""),
                artist: String(s.artist || ""),
                album: String(s.album || ""),
                length: Number(s.length) || 0,
                position: Number(s.position) || 0,
                canNext: s.canNext === true,
                canPrevious: s.canPrevious === true,
                canToggle: s.canToggle !== false,
                at: Date.now()
            };
        } else if (s && s.ok) {
            deckPlayer.fails = 0;
            deckPlayerReset();
        } else if (++deckPlayer.fails >= 3) {
            deckPlayerReset();
        }
    } catch {
        if (++deckPlayer.fails >= 3) deckPlayerReset();
    }

    deckPlayer.busy = false;

    const i = deckPlayer.info;
    const sig = i
        ? [i.status, i.title, i.artist, i.canNext, i.canPrevious, deckPlayer.artKey].join("|")
        : "";

    if (sig !== deckPlayer.sig || islandOpen) {
        deckPlayer.sig = sig;
        deckPlayerViews();
    }
}

function deckPlayerSchedule() {
    clearTimeout(deckPlayer.timer);

    let delay = deckPlayer.info ? 3000 : 6000;
    if (islandOpen) delay = 1500;
    if (document.hidden) delay = 10000;

    deckPlayer.timer = setTimeout(deckPlayerTick, delay);
}

async function deckPlayerTick() {
    await deckPlayerRefresh();
    deckPlayerSchedule();
}

async function deckPlayerCommand(cmd) {
    if (!window.deck?.playerCommand) {
        toast("Плеер недоступен");
        return;
    }

    const info = deckPlayer.info;

    if (cmd === "toggle" && info) {
        info.status = info.status === "Playing" ? "Paused" : "Playing";
        info.at = Date.now();
        deckPlayerViews();
    }

    try {
        const result = await window.deck.playerCommand(cmd);
        if (!result?.ok) toast("Плеер не отвечает");
    } catch {
        toast("Плеер не отвечает");
    }

    setTimeout(deckPlayerRefresh, 300);
}

deckPlayer.timer = setTimeout(deckPlayerTick, 1200);
