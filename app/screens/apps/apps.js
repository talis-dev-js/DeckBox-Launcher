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


function appsCountText(n, games) {
    if (!n) return games ? "Пока нет игр" : "Пока нет приложений";

    const m10 = n % 10;
    const m100 = n % 100;

    const forms = games
        ? ["игра", "игры", "игр"]
        : ["приложение", "приложения", "приложений"];

    const form = m10 === 1 && m100 !== 11
        ? forms[0]
        : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)
            ? forms[1]
            : forms[2];

    return n + " " + form;
}

function library() {
    const games = view === "games";

    const filtered = apps.filter(
        item => games ? item.game : !item.game
    );

    const cols = appsCalcColumns();
    const size = appsPageSize();

    const title = games ? "Библиотека" : "Приложения";

    const head = `
        <div class="ap-head">
            <h2>${esc(title)}</h2>
            <p>${esc(appsCountText(filtered.length, games))}</p>
        </div>
    `;

    if (!appsLoaded) {
        return `
            <div class="ap-page">
                ${head}
                <div class="ap-shelf">${appTilesSkeleton(size)}</div>
            </div>
        `;
    }

    if (!filtered.length) {
        return `
            <div class="ap-page">
                ${head}
                ${empty(
                    games ? "gamepad-2" : "layout-grid",
                    games ? "Игр пока нет" : "Приложений пока нет",
                    window.deck
                        ? "Найди их в магазине DeckBox: там игры и приложения."
                        : "Для запуска Linux-приложений необходим Electron.",
                    button("store", "Открыть магазин", "primary") + (games ? "" : button("di-open", "Установить из файла"))
                )}
            </div>
        `;
    }

    const extra = [{
        more: true,
        id: "store",
        name: games ? "Найти игры" : "Найти ещё"
    }];

    if (!games) {
        extra.push({
            more: true,
            id: "install-file",
            action: "di-open",
            icon: "folder-open",
            name: "Установить из файла"
        });
    }

    const list = filtered.concat(extra);

    const visible = paginate(list, size);

    return `
        <div class="ap-page">
            ${head}
            <div class="ap-shelf">
                ${appTilesGrid(appTiles(visible), cols)}
            </div>
        </div>
    `;
}

async function loadApps() {
    if (!window.deck) {
        appsLoaded = true;
        return;
    }

    try {
        apps = await window.deck.applications();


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

