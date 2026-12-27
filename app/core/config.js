const $ = id => document.getElementById(id);

const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));


// DECKUI_03_LIVING_ROOM

const storageKey = "deckui.v2";

const developmentMode =
    new URLSearchParams(location.search).get("mode") === "dev";


const defaults = {
    
    configured: false,
    tourDone: false,

    favoriteApps: [],
    launchHistory: [],
    launchCount: 0,

    homeStyle: "living",

    showClock: true,
    showGamepad: true,

    showDevInfo: false,

    wallpaper: "ambient",

    focusStyle: "outline",
    appShape: "auto",
    gameShape: "auto",
    winter: true,



    theme: 0,

    vibration: true,
    vibrationPower: 65,
    moveVibration: 22,

    deadzone: 45,
    repeat: 150,

    sound: true,
    soundVolume: 35,

    animations: true,
    speed: 100,

    radius: 20,
    scale: 100,

    island: "always",
    mascot: true,

    // STORE-020
    downloadSource: "torrent",
    torrentLinks: [],
    trackers: [],
    showDownloads: true,
    showStorage: true,

    displayMode: "tv",
    preference: "games",

    customHue: 150,
    customSaturation: 28,
    customLightness: 94,

    customDark: false,

    recent: []
};

let config = { ...defaults };

try {
    config = {
        ...defaults,
        ...JSON.parse(localStorage.getItem(storageKey) || "{}")
    };
} catch {}

if (!config.livingHomeMigrated) {
    config.homeStyle = "living";
    config.livingHomeMigrated = true;
}
