/* DECKUI_MASCOT_PREFS */
const DECK_MASCOT_KEY = "deckui.mascot.prefs.v1";
/* FORM_MOCHI_COLORS_005 */

const DECK_MASCOT_COATS = [
    "Адаптивный",
    "Акцентный",
    "Серебристый",
    "Графитовый",
    "Белый",
    "Инверсный"
];

const DECK_MASCOT_BEHAVIORS = [
    "Живая", "Спокойная", "Статичная"
];
const deckMascotPrefs = (() => {
    let saved = {};
    try {
        saved = JSON.parse(
            localStorage.getItem(DECK_MASCOT_KEY) || "{}"
        ) || {};
    } catch {}
    const fix = (value, max) =>
        Number.isInteger(value) && value >= 0 && value < max
            ? value
            : 0;
    return {
        coat: fix(saved.coat, DECK_MASCOT_COATS.length),
        behavior: fix(saved.behavior, DECK_MASCOT_BEHAVIORS.length)
    };
})();
/* FORM_MOCHI_PREFERENCES_005 */

function deckMascotApply() {
    const coat = String(deckMascotPrefs.coat);
    const behavior = String(deckMascotPrefs.behavior);

    const el = document.getElementById("mascot");

    if (el) {
        el.dataset.coat = coat;
        el.dataset.behavior = behavior;
    }

    document.querySelectorAll(
        "svg.deck-pixel-mochi"
    ).forEach(node => {
        node.dataset.coat = coat;
        node.dataset.behavior = behavior;
    });

    window.DeckMochi?.refresh();
}

function deckMascotCycle(key) {
    const list = key === "coat"
        ? DECK_MASCOT_COATS
        : DECK_MASCOT_BEHAVIORS;
    deckMascotPrefs[key] = (deckMascotPrefs[key] + 1) % list.length;
    try {
        localStorage.setItem(
            DECK_MASCOT_KEY,
            JSON.stringify(deckMascotPrefs)
        );
    } catch {}
    deckMascotApply();
    return list[deckMascotPrefs[key]];
}
function deckMascotLabel(key) {
    return key === "coat"
        ? DECK_MASCOT_COATS[deckMascotPrefs.coat]
        : DECK_MASCOT_BEHAVIORS[deckMascotPrefs.behavior];
}
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", deckMascotApply);
} else {
    deckMascotApply();
}



"use strict";

