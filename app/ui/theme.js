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
    const h = config.customHue;
    const s = config.customSaturation;
    const l = clamp(config.customLightness, 80, 98);

    const color = light =>
        `hsl(${h} ${s}% ${clamp(light,0,100)}%)`;

    if (config.customDark) {
        return {
            name: "Моя тема",
            colors: [
                color(10),
                color(16),
                color(23),
                color(94),
                color(72),
                color(75),
                color(27)
            ]
        };
    }

    return {
        name: "Моя тема",
        colors: [
            color(l),
            color(l+5),
            color(l-7),
            color(18),
            color(40),
            color(37),
            color(l-13)
        ]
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

