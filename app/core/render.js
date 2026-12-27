/* Отрисовка */

function render(animate=true,preserve=false,animation="enter") {
    if (!config.configured) return;

    const oldIndex = focusIndex;

    pageCount = 1;

    const tabView = [
        "themes","custom-theme","updates","system"
    ].includes(view)
        ? "settings"
        : view;

    // DECKBOX_FORM_COMPONENTS_001

    window.DeckForm.mount(
        "shell.navigation",
        $("tabs"),
        {
            sections,
            active: tabView
        }
    );

    let html = "";

    switch(view) {
        
        case "favorites":
            html = favoritesPage();
            break;
        case "achievements":
            html = achievementsPage();
            break;

        case "statistics":
            html = statisticsPage();
            break;

        case "personalization":
            html = personalizationPage();
            break;

        case "developer":
            html = developerPage();
            break;

        case "home":
            html = home();
            break;

        case "games":
        case "apps":
            html = library();
            break;

        case "store":
            html = window.DeckStore.page();
            break;

        case "downloads":
            html = downloadPage();
            break;

        case "settings":
            html = settings();
            break;

        case "themes":
            html = themesPage();
            break;

        case "custom-theme":
            html = customThemePage();
            break;

        case "system":
            html = systemPage();
            break;

        case "updates":
            html = updatesPage();
            break;
    }

    

    // FORM_SETTINGS_SCROLL_004

    const previousSettings = $("content").querySelector(
        ".se-page"
    );

    const keepSettingsScroll =
        view === "settings" &&
        previousSettings &&
        previousSettings.dataset.category === String(category);

    const settingsScroll = keepSettingsScroll
        ? previousSettings.querySelector(
            ".se-scroll"
        )?.scrollTop || 0
        : 0;

    const settingsNavScroll =
        view === "settings" && previousSettings
            ? previousSettings.querySelector(
                ".se-nav"
            )?.scrollTop || 0
            : 0;

    $("content").innerHTML = html;

    if (view === "settings") {
        const nextScroll = $("content").querySelector(
            ".se-scroll"
        );

        const nextNav = $("content").querySelector(
            ".se-nav"
        );

        if (nextScroll) {
            nextScroll.scrollTop = settingsScroll;
        }

        if (nextNav) {
            nextNav.scrollTop = settingsNavScroll;
        }
    }


    $("content").dataset.view = view;

    window.DeckHome.mount();

    applyVisualSettings();


    if (animate) {
        $("content").className = "";

        void $("content").offsetWidth;

        $("content").classList.add(animation);
    }

    window.DeckForm.mount(
        "shell.pagination",
        $("pagination"),
        {
            page,
            pageCount
        }
    );

    window.DeckForm.mount(
        "shell.hints",
        $("hints"),
        {}
    );

    icons();
    updateWidgets();
    updateIsland();

    if (getRoot() === $("content")) {
        setFocus(
            preserve
                ? oldIndex
                : window.DeckHome.active()
                    ? window.DeckHome.initialIndex()
                    : view === "settings" ? category : 0
        );
    }
}


