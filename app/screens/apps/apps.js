/* Библиотека */

function narrow() {
    return innerWidth / innerHeight <= 4/3;
}

function paginate(items,size) {
    pageCount = Math.max(1,Math.ceil(items.length/size));

    page = clamp(page,0,pageCount-1);

    return items.slice(
        page*size,
        page*size+size
    );
}


function deckMediaCard(item) {
    const youtube = item.id === "youtube";

    const symbol = youtube
        ? `<svg viewBox="0 0 100 70" aria-hidden="true">
            <rect x="2" y="3" width="96" height="64"
                rx="18" fill="#ffffff"/>
            <path d="M42 19 L70 35 L42 51 Z" fill="#ef2828"/>
        </svg>`
        : `<svg viewBox="0 0 100 100" aria-hidden="true">
            <path
                d="M12 7 H91 V65 L69 86 H49 L36 98 V86 H12 Z"
                fill="#ffffff"
            />
            <path
                d="M24 18 H80 V59 L65 74 H45 L34 83 V74 H24 Z"
                fill="#8042e8"
            />
            <path
                d="M44 30 V53 M62 30 V53"
                stroke="#ffffff"
                stroke-width="7"
            />
        </svg>`;

    return `
        <button
            class="dm-card ${youtube ? "dm-youtube" : "dm-twitch"}"
            data-action="launch:${item.id}"
        >
            <div class="dm-card-logo">${symbol}</div>

            <div class="dm-card-info">
                <strong>${esc(item.name)}</strong>
                <span>${youtube ? "Видео" : "Трансляции"}</span>
            </div>
        </button>
    `;
}

function library() {
    const games = view === "games";

    const filtered = apps.filter(
        item => games ? item.game : !item.game
    );

    const cols = appsCalcColumns();
    const size = appsPageSize();

    const visible = paginate(filtered,size);

    const title = games ? "Игры" : "Приложения";

    let body = "";

    if (!appsLoaded) {
        body = appTilesSkeleton(size);

    } else if (!visible.length) {
        body = empty(
            games ? "gamepad-2" : "layout-grid",
            "Здесь пока пусто",
            window.deck
                ? "Игры, добавленные через магазин DeckBox, появятся здесь."
                : "Для запуска Linux-приложений необходим Electron.",
            button("reload-apps","Обновить библиотеку","primary")
        );

    } else {
        body = appTilesGrid(appTiles(visible), cols);
    }

    const subtitle = filtered.length
        ? `${filtered.length} установлено · X — меню`
        : "0 установлено";

    return `
        ${heading(title,subtitle)}
        ${body}
    `;
}

async function loadApps() {
    if (!window.deck) {
        appsLoaded = true;
        return;
    }

    try {
        apps = await window.deck.applications();

        if (window.DeckApps) apps = window.DeckApps.filter(apps);

        config.recent = (config.recent || []).filter(
            recent => apps.some(
                item => item.name === recent.name
            )
        );
    } catch {
        apps = [];
    }

    appsLoaded = true;

    if (view === "games" || view === "apps") {
        render(false);
    }
}

async function launchApp(id) {
    const app = apps.find(item => item.id === id);

    if (!app || !window.deck) {
        notify("Приложение не найдено");
        return;
    }

    notify(`Запуск · ${app.name}`);

    
    try {
        const launched = await window.deck.launch(id);

        if (!launched) return;
    } catch (error) {
        console.error("[DeckBox Media]", error);
        notify("Не удалось открыть приложение");
        return;
    }

    config.launchCount = (config.launchCount || 0) + 1;

    config.launchHistory = [
        {
            name: app.name,
            date: Date.now()
        },
        ...(config.launchHistory || [])
    ].slice(0,100);

    save();


    config.recent = [
        {name:app.name},
        ...config.recent.filter(
            item => item.name !== app.name
        )
    ].slice(0,6);

    save();
}

