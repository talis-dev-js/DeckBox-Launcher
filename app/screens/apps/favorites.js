function toggleFavorite(id) {
    const app = apps.find(item => item.id === id);

    if (!app) {
        notify("Приложение не найдено");
        return;
    }

    config.favoriteApps ||= [];

    const exists = config.favoriteApps.includes(app.name);

    config.favoriteApps = exists
        ? config.favoriteApps.filter(name => name !== app.name)
        : [...config.favoriteApps,app.name];

    save();

    closeModal();

    if (view === "favorites") {
        render(false,true);
    }

    notify(
        exists
            ? "Удалено из избранного"
            : "Добавлено в избранное"
    );
}

function favoritesPage() {
    const favorites = apps.filter(
        item => (config.favoriteApps || []).includes(item.name)
    );

    const visible = paginate(
        favorites,
        appsPageSize()
    );

    if (!visible.length) {
        return empty(
            "heart",
            "Избранное пока пусто",
            "Выдели приложение и нажми X или F9, чтобы добавить его.",
            button("apps","Открыть приложения","primary")
        );
    }

    return `
        ${heading(
            "Избранное",
            `${favorites.length} приложений`
        )}

        ${appTilesGrid(appTiles(visible), appsCalcColumns())}
    `;
}

function applicationMenu(id) {
    const app = apps.find(item => item.id === id);

    if (!app) return;

    const favorite =
        (config.favoriteApps || []).includes(app.name);

    const kind = app.deckapp
        ? "Приложение DeckBox" + (app.version ? " · " + app.version : "")
        : app.game
            ? "Игровое приложение"
            : "Linux-приложение";

    modal(`
        <div class="ap-menu-head">
            ${appIcon(app)}
            <div>
                <h2>${esc(app.name)}</h2>
                <p>${esc(kind)}</p>
            </div>
        </div>

        <div class="modal-options">
            ${option(`launch:${id}`, "Запустить", "", "play")}

            ${option(
                `favorite:${id}`,
                favorite ? "Убрать из избранного" : "В избранное",
                "",
                "heart"
            )}

            ${app.deckapp
                ? option(
                    `app-remove:${id}`,
                    "Удалить",
                    "Вернуть можно из магазина",
                    "trash-2"
                )
                : ""}

            ${option("close", "Назад", "", "arrow-left")}
        </div>
    `);
}

function appRemoveDialog(id) {
    const app = apps.find(item => item.id === id);

    if (!app) return;

    modal(`
        <h2>Удалить «${esc(app.name)}»?</h2>

        <p>
            Приложение и его данные на этом устройстве (вход в аккаунт)
            будут удалены. Вернуть можно из магазина.
        </p>

        <div class="actions">
            ${button("close", "Отмена")}
            ${button(`app-remove-yes:${id}`, "Удалить", "primary")}
        </div>
    `);
}

async function appRemove(id) {
    const app = apps.find(item => item.id === id);

    closeModal();

    if (!app || !window.deck || !window.DeckApps) return;

    try {
        await window.DeckApps.uninstall(id);

        config.favoriteApps = (config.favoriteApps || []).filter(
            name => name !== app.name
        );

        save();

        notify(`Удалено · ${app.name}`);
    } catch (error) {
        console.error("[DeckBox deckapp]", error);
        notify("Не удалось удалить приложение");
    }
}

// Статистика

