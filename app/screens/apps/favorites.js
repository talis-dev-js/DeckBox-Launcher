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

    modal(`
        <h2>${esc(app.name)}</h2>

        <p>
            ${app.game
                ? "Игровое приложение"
                : "Linux-приложение"}
        </p>

        <div class="modal-options">
            ${option(
                `launch:${id}`,
                "Запустить",
                "",
                "play"
            )}

            ${option(
                `favorite:${id}`,
                favorite
                    ? "Убрать из избранного"
                    : "Добавить в избранное",
                "",
                "heart"
            )}

            ${option(
                "close",
                "Назад",
                "",
                "arrow-left"
            )}
        </div>
    `);
}

// Статистика

