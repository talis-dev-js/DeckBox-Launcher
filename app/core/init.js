/* Часы */


function clock() {
    if (developmentMode) {
        updateDevOverlay();
    }

    $("clock").textContent =
        new Date().toLocaleTimeString("ru-RU",{
            hour:"2-digit",
            minute:"2-digit"
        });

    $("networkStatus").style.opacity =
        navigator.onLine ? "1" : ".35";

    const mascot = $("mascot").querySelector(".mochi");

    mascot?.classList.toggle(
        "sleeping",
        Date.now()-lastInput > 45000
    );
}

/* Инициализация */

async function init() {
    
    document.body.classList.toggle(
        "development",
        developmentMode
    );

    $("mascot").innerHTML = mochi();


    $("gamepadStatus").innerHTML =
        icon("gamepad-2");

    $("gamepadStatus").style.opacity = ".35";

    $("networkStatus").innerHTML =
        icon("wifi");

    applyTheme();

    icons();
    clock();

    loadApps();
    loadSystem();
    syncDownloads();

    setInterval(clock,1000);
    setInterval(loadSystem,30000);
    setInterval(syncDownloads,4000);

    if (window.deck?.onPowerMenu) {
        window.deck.onPowerMenu(powerMenu);
    }

    if (window.deck?.onIsland) {
        window.deck.onIsland(island);
    }

    await sleep(config.animations ? 2600 : 100);

    if (config.configured) {
        render(true);
    } else {
        renderSetup();
    }

    const bootMs = window.deckBoot ? window.deckBoot.finish() : 700;
    $("boot").classList.add("done");

    pollGamepad();

    await sleep(bootMs);

    $("boot").remove();
}

let resizeTimer;

window.addEventListener("resize",() => {
    clearTimeout(resizeTimer);

    resizeTimer = setTimeout(() => {
        if (
            config.configured &&
            getRoot() === $("content")
        ) {
            render(false,true);
        }
    },150);
});



// ==========================================
// DECKUI 0.3 — Living Room
// ==========================================

// Дополнительные темы.
// Сохраняем индекс 11 за индивидуальной темой.
// Для новой палитры используется отдельная страница.

