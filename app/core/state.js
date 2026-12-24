const sections = [ // UI-076
    ["home","Главная","house"],
    ["store","DeckStore","store"],
    ["games","Библиотека","gamepad-2"],
    ["apps","Приложения","layout-grid"],
    ["downloads","Загрузки","download"],
    ["settings","Настройки","settings"]
];

const categories = [
    ["Внешний вид","palette"],
    ["Управление","gamepad-2"],
    ["Мяво и остров","cat"],
    ["Главный экран","house"],
    ["Звук и движение","volume-2"],
    ["Система","monitor"],
    ["Загрузки","download"],
    ["Восстановление","rotate-ccw"]
];

let view = "home";
let category = 0;
let page = 0;
let pageCount = 1;

let focusIndex = 0;
let lastFocus = 0;

let islandOpen = false;
let setupStep = 0;
let busy = false;

let apps = [];
let appsLoaded = false;

let downloads = [];
let transmissionOnline = false;

let device = null;
let updatePackages = null;
let appUpdate = null;

let currentPad = null;
let previousButtons = [];
let held = "";
let repeatAt = 0;

let audio = null;
let toastTimer;
let islandTimer;

let transientMessage = "";
let notifications = [];

let lastInput = Date.now();

let historyStack = [];

