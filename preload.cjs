const {
    contextBridge,
    ipcRenderer
} = require("electron");


contextBridge.exposeInMainWorld("deck", {

    mediaClose: () =>
        ipcRenderer.invoke("deck-media-close"),

    onMediaState: callback =>
        ipcRenderer.on(
            "deck-media-state",
            (_event, state) => callback(state)
        ),

    // DECKBOX_STEAM_ENGINE_V1

    steamFeatured: () =>
        ipcRenderer.invoke("steam-featured"),

    steamSearch: query =>
        ipcRenderer.invoke("steam-search", query),

    steamBrowse: options => ipcRenderer.invoke("steam-browse", options),
    steamOpen: (kind, id) => ipcRenderer.invoke("steam-open", kind, id),
    steamDetails: id =>
        ipcRenderer.invoke("steam-details", id),



    runtimeInfo: () =>
        ipcRenderer.invoke("deck-runtime-info"),

    volume: direction =>
        ipcRenderer.invoke("deck-volume", direction),

    fullscreen: () =>
        ipcRenderer.invoke("deck-fullscreen"),

    systemInfo: () =>
        ipcRenderer.invoke("system-info"),

    applications: () =>
        ipcRenderer.invoke("applications"),

    launch: id =>
        ipcRenderer.invoke("launch-application", id),

    deckappsCatalog: () =>
        ipcRenderer.invoke("deckapps-catalog"),

    deckappInstall: id =>
        ipcRenderer.invoke("deckapp-install", id),

    deckappUninstall: id =>
        ipcRenderer.invoke("deckapp-uninstall", id),

    deckappScan: () =>
        ipcRenderer.invoke("deckapp-scan"),

    deckappInspect: n =>
        ipcRenderer.invoke("deckapp-inspect", n),

    deckappInstallFile: (n, hash) =>
        ipcRenderer.invoke("deckapp-install-file", n, hash),

    setupStatus: () =>
        ipcRenderer.invoke("setup-status"),

    setupInstall: id =>
        ipcRenderer.invoke("setup-install", id),

    downloadStats: () =>
        ipcRenderer.invoke("download-stats"),

    setupRun: () =>
        ipcRenderer.invoke("setup-run"),

    setupState: () =>
        ipcRenderer.invoke("setup-state"),

    steamStatus: () =>
        ipcRenderer.invoke("steam-status"),

    steamConnect: () =>
        ipcRenderer.invoke("steam-connect"),

    steamDownloads: () =>
        ipcRenderer.invoke("steam-downloads"),

    steamInstalled: () =>
        ipcRenderer.invoke("steam-installed"),

    clipboardTracker: () => ipcRenderer.invoke("clipboard-tracker"),
    steamLoginStart: () =>
        ipcRenderer.invoke("steam-login-start"),

    steamLoginState: () =>
        ipcRenderer.invoke("steam-login-state"),

    steamLoginCancel: () =>
        ipcRenderer.invoke("steam-login-cancel"),

    steamInstall: appid =>
        ipcRenderer.invoke("steam-install", appid),

    power: action =>
        ipcRenderer.invoke("power", action),

    checkUpdates: () =>
        ipcRenderer.invoke("check-updates"),

    installUpdates: () =>
        ipcRenderer.invoke("install-updates"),

    ccStatus: full =>
        ipcRenderer.invoke("deck-cc-full-status", full),

    playerState: known =>
        ipcRenderer.invoke("deck-player-state", known),

    playerCommand: command =>
        ipcRenderer.invoke("deck-player-command", command),

    ccMicToggle: () => ipcRenderer.invoke("deck-cc-mic-toggle"),

    setVolume: value =>
        ipcRenderer.invoke("deck-set-volume", value),

    setBrightness: value =>
        ipcRenderer.invoke("deck-set-brightness", value),

    controlStatus: () =>
        ipcRenderer.invoke("deck-cc-status"),

    brightness: direction =>
        ipcRenderer.invoke("deck-brightness", direction),

    wifiToggle: () =>
        ipcRenderer.invoke("deck-wifi-toggle"),

    bluetoothToggle: () =>
        ipcRenderer.invoke("deck-bluetooth-toggle"),

    checkAppUpdate: () =>
        ipcRenderer.invoke("check-app-update"),

    // TORRENT-018
    torrentFiles: () => ipcRenderer.invoke("torrent-files"),
    addTorrentFile: index => ipcRenderer.invoke("add-torrent-file", index),
    openDownloadsDir: () => ipcRenderer.invoke("open-downloads-dir"),
    downloads: () =>
        ipcRenderer.invoke("downloads"),

    clipboardMagnet: () =>
        ipcRenderer.invoke("magnet-clipboard"),

    addMagnet: link =>
        ipcRenderer.invoke("add-magnet", link),

    downloadAction: (id, action) =>
        ipcRenderer.invoke("download-action", id, action),

    padBattery: () =>
        ipcRenderer.invoke("pad-battery"),
    windowMode: mode => ipcRenderer.invoke("deck-window-mode", mode),
    hasPad: () => ipcRenderer.invoke("deck-has-pad"),
    onPowerMenu: callback =>
        ipcRenderer.on("open-power-menu", callback)
});
