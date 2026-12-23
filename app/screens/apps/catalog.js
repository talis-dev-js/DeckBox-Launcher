/* APPS-073 · Каталог встроенных приложений.
   YouTube и Twitch предустановлены, но их можно удалить и вернуть.
   Свои приложения и игры в каталог не входят: они показываются всегда. */

window.DeckApps = (() => {
    "use strict";

    const CATALOG = [
        {
            id: "youtube",
            name: "YouTube",
            kind: "Видео",
            category: "media",
            brand: "#ff2d3d",
            description: "Смотри любимые видео, музыкальные клипы и прямые трансляции."
        },
        {
            id: "twitch",
            name: "Twitch",
            kind: "Трансляции",
            category: "media",
            brand: "#9146ff",
            description: "Смотри прямые трансляции и открывай новые игровые сообщества."
        }
    ];

    function has(id) {
        return CATALOG.some(app => app.id === id);
    }

    function installedIds() {
        return Array.isArray(config.installedApps)
            ? config.installedApps
            : CATALOG.map(app => app.id);
    }

    /* не из каталога = своё приложение, оно всегда «установлено» */
    function installed(id) {
        return !has(id) || installedIds().includes(id);
    }

    function filter(list) {
        return Array.isArray(list)
            ? list.filter(app => installed(app.id))
            : [];
    }

    async function change(id, add) {
        if (!has(id)) return false;

        const now = installedIds();

        if (now.includes(id) === add) return false;

        config.installedApps = add
            ? [...now, id]
            : now.filter(item => item !== id);

        save();

        const app = CATALOG.find(item => item.id === id);

        if (typeof notify === "function") {
            notify((add ? "Установлено · " : "Удалено · ") + app.name);
        }

        if (typeof loadApps === "function") {
            await loadApps();
        }

        if (
            typeof view !== "undefined" &&
            view !== "games" &&
            view !== "apps" &&
            typeof render === "function"
        ) {
            render(false);
        }

        return true;
    }

    return {
        catalog: () => CATALOG.map(app => ({ ...app })),
        has,
        installed,
        filter,
        install: id => change(id, true),
        uninstall: id => change(id, false)
    };
})();
