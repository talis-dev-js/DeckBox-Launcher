/* DECKAPP-072 · приложения .deckapp.
   Что установлено, решает главный процесс (папка apps в данных пользователя,
   каталог и установка — app/native/deckstore.cjs).
   Здесь тонкая обёртка для остального интерфейса. */

window.DeckApps = (() => {
    "use strict";

    function ids() {
        return (typeof apps !== "undefined" && Array.isArray(apps) ? apps : [])
            .map(app => app.id);
    }

    /* пока список не загружен, считаем установленным, чтобы главная не мигала */
    function installed(id) {
        if (typeof appsLoaded === "undefined" || !appsLoaded) return true;

        return ids().includes(id);
    }

    function filter(list) {
        return Array.isArray(list) ? list : [];
    }

    async function refresh() {
        if (typeof loadApps === "function") {
            await loadApps();
        }

        if (
            typeof view !== "undefined" &&
            view !== "games" &&
            view !== "apps" &&
            view !== "store" &&
            typeof render === "function"
        ) {
            render(false);
        }
    }

    async function install(id) {
        const result = await window.deck.deckappInstall(id);

        await refresh();

        return result;
    }

    async function uninstall(id) {
        const result = await window.deck.deckappUninstall(id);

        await refresh();

        return result;
    }

    return {
        installed,
        filter,
        refresh,
        install,
        uninstall,
        catalog: () => window.deck.deckappsCatalog()
    };
})();
