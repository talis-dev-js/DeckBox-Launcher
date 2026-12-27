function save() {
    try {
        localStorage.setItem(
            storageKey,
            JSON.stringify(config)
        );
    } catch (error) {
        console.warn("DeckBox: не удалось сохранить настройки:", error);
    }
}

function customTheme() {
    return {
        name: "Моя тема",
        colors: deckTonal(
            config.customHue,
            config.customSaturation,
            config.customDark,
            config.customLightness
        )
    };
}


function applyTheme() {
    applyVisualSettings();

    const theme =
        config.theme === 11
            ? customTheme()
            : themes[config.theme] || themes[0];


    // FORM_FOUNDATION_003

    const formRoot = document.documentElement;

    const formDark =
        config.theme === 11
            ? Boolean(config.customDark)
            : theme.dark !== false;

    formRoot.dataset.formScheme =
        formDark ? "dark" : "light";

    formRoot.dataset.formTheme =
        config.theme === 11
            ? "custom"
            : theme.name.toLowerCase();

    const fixed = deckContrast(theme.colors);
    formRoot.style.setProperty("--color-on-accent", deckOnAccent(fixed[5]));

    /* THEME_EARLY_001: кэш темы для раннего скрипта */
    try {
        localStorage.setItem("deckui.themecache.v1", JSON.stringify({
            c: fixed,
            s: formRoot.dataset.formScheme,
            n: formRoot.dataset.formTheme,
            o: String(formRoot.style.getPropertyValue("--color-on-accent")).trim(),
            r: (config.radius / 17) + "rem",
            u: config.scale / 100,
            m: 100 / config.speed
        }));
    } catch {}

    const properties = [
        "bg","surface","surface2",
        "text","muted","accent","soft"
    ];

    properties.forEach((property,index) => {
        document.documentElement.style.setProperty(
            `--${property}`,
            fixed[index]
        );
    });

    document.documentElement.style.setProperty(
        "--radius",
        `${config.radius / 17}rem`
    );

    /* SETTINGS-022 */
    if (document.body) document.body.dataset.wallpaper = config.wallpaper || "ambient";

    document.documentElement.style.setProperty(
        "--uiScale",
        config.scale / 100
    );

    document.documentElement.style.setProperty(
        "--motion",
        100 / config.speed
    );

    document.body.classList.toggle(
        "reduced",
        !config.animations
    );

    $("mascot").classList.toggle(
        "hidden",
        !config.mascot
    );

    updateIsland();
}

