
(() => {
    const E = window.DeckEvolution;

    const catalog = {
        welcome: {
            title: "Добро пожаловать",
            description: "Первый запуск Evolution"
        },
        controller: {
            title: "Всё под контролем",
            description: "Подключить геймпад"
        },
        duo: {
            title: "Вместе веселее",
            description: "Подключить два геймпада"
        },
        night: {
            title: "Ночная сова",
            description: "Использовать DeckBox ночью"
        },
        ambient: {
            title: "Время отдохнуть",
            description: "Войти в режим ожидания"
        },
        curious: {
            title: "Любопытный",
            description: "Открыть динамический остров"
        }
    };

    let unlocked = E.read("achievements", {});

    if (!unlocked || typeof unlocked !== "object") {
        unlocked = {};
    }

    function unlock(id) {
        if (!E.settings.achievements) return;
        if (!Object.hasOwn(catalog, id)) return;
        if (Object.hasOwn(unlocked, id)) return;

        unlocked[id] = Date.now();

        E.write("achievements", unlocked);

        E.notify(
            "Получено достижение",
            catalog[id].title,
            "🏆",
            "achievement-" + id
        );
    }

    E.achievements = {
        catalog,
        unlock,
        list() {
            return Object.entries(catalog).map(([id, item]) => ({
                id,
                ...item,
                unlocked: Boolean(unlocked[id]),
                date: unlocked[id] || null
            }));
        }
    };

    function pads() {
        let connected = [];

        try {
            connected = Array.from(
                navigator.getGamepads?.() || []
            ).filter(Boolean);
        } catch {
            return;
        }

        if (connected.length >= 1) unlock("controller");
        if (connected.length >= 2) unlock("duo");
    }

    E.on("gamepad-connected", pads);
    E.on("ambient", state => {
        if (state.active) unlock("ambient");
    });

    const island = document.getElementById("island");

    if (island) {
        new MutationObserver(() => {
            if (island.classList.contains("open")) {
                unlock("curious");
            }
        }).observe(island, {
            attributes: true,
            attributeFilter: ["class"]
        });
    }

    function checkWelcome() {
        if (!E.available()) return;

        unlock("welcome");

        const hour = new Date().getHours();

        if (hour >= 0 && hour < 5) unlock("night");

        pads();
    }

    setTimeout(checkWelcome, 2800);
    window.addEventListener("focus", checkWelcome);

    const setup = document.getElementById("setup");

    if (setup) {
        new MutationObserver(checkWelcome).observe(setup, {
            attributes: true,
            attributeFilter: ["class"]
        });
    }
})();
