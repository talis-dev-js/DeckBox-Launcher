function applyVisualSettings() {
    document.body.dataset.homeStyle =
        config.homeStyle || "classic";

    document.body.dataset.wallpaper =
        config.wallpaper || "ambient";

    document.body.dataset.focusStyle =
        config.focusStyle || "outline";

    if ($("clock")) {
        $("clock").style.display =
            config.showClock === false ? "none" : "";
    }

    if ($("gamepadStatus")) {
        $("gamepadStatus").style.display =
            config.showGamepad === false ? "none" : "";
    }

    if ($("devOverlay")) {
        $("devOverlay").classList.toggle(
            "hidden",
            !developmentMode || !config.showDevInfo
        );
    }
}

function personalizationPage() {
    const homeNames = {
        living:"Living Home",
        classic:"Классический",
        compact:"Компактный",
        cinema:"Кинематографичный"
    };

    const wallpaperNames = {
        ambient:"Точки",
        plain:"Однотонный",
        landscape:"Холмы",
        dusk:"Вечер"
    };

    return `
        ${heading("Персонализация","DeckSpace")}

        <div class="option-list" style="flex:1">

            ${option(
                "themes",
                "Темы",
                "Готовые цветовые схемы",
                "palette"
            )}

            ${option(
                "custom-theme",
                "Создать тему",
                "Свои оттенки и насыщенность",
                "paintbrush"
            )}

            ${option(
                "home-style",
                "Главный экран",
                "Расположение и форма карточек",
                "layout-dashboard",
                esc(homeNames[config.homeStyle])
            )}

            ${option(
                "wallpaper",
                "Обои",
                "Фон рабочего пространства",
                "image",
                esc(wallpaperNames[config.wallpaper])
            )}

            ${option(
                "focus-style",
                "Выделение",
                "Визуальная реакция на фокус",
                "scan",
                config.focusStyle === "outline"
                    ? "Контур"
                    : "Заливка"
            )}

            ${option(
                "statistics",
                "Статистика",
                "Активность и запуски",
                "chart-column"
            )}

        </div>
    `;
}

function cycleHomeStyle() {
    const styles = [
        "living",
        "classic",
        "compact",
        "cinema"
    ];

    config.homeStyle = styles[
        (styles.indexOf(config.homeStyle)+1)%styles.length
    ];

    save();

    applyVisualSettings();
    render(false,true);
}

function cycleWallpaper() {
    const styles = [
        "ambient",
        "plain",
        "landscape",
        "dusk"
    ];

    config.wallpaper = styles[
        (styles.indexOf(config.wallpaper)+1)%styles.length
    ];

    save();

    applyVisualSettings();
    render(false,true);
}

// Избранное

