function applyVisualSettings() {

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
                "wallpaper",
                "Обои",
                "Фон рабочего пространства",
                "image",
                esc(wallpaperNames[config.wallpaper])
            )}

            ${shapeRow("app-shape", "Форма приложений", "appShape", true)}

            ${shapeRow("game-shape", "Форма игр", "gameShape", false)}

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

function shapeLabel(value) {
    const list = window.DECK_SHAPES || [];
    const found = list.find(item => item[0] === value);
    return found ? found[1] : "Авто";
}

function shapeSwatch(value) {
    if (!value || value === "auto") return "";
    return `<span style="display:inline-block;width:1.3rem;height:1.3rem;margin-right:.5rem;vertical-align:middle;background:var(--accent);clip-path:url(#hm-s-${esc(value)})"></span>`;
}

function shapeRow(action, title, key, withDefs) {
    const value = config[key] || "auto";
    const defs = withDefs && typeof deckShapeDefs === "function" ? deckShapeDefs() : "";
    return option(
        action,
        title,
        "Нажми, чтобы сменить",
        "layout-grid",
        defs + shapeSwatch(value) + esc(shapeLabel(value))
    );
}

function cycleShape(key) {
    const list = (window.DECK_SHAPES || []).map(item => item[0]);
    if (!list.length) return;
    const at = list.indexOf(config[key] || "auto");
    config[key] = list[(at + 1) % list.length];
    save();
    render(false, true);
}
