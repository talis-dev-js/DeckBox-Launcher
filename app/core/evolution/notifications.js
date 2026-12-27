
(() => {
    const E = window.DeckEvolution;

    const root = E.element("div");
    root.id = "evoNotifications";
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");

    document.body.append(root);

    const queue = [];

    let current = null;
    let timer = 0;
    let retry = 0;

    function process() {
        if (current || !queue.length) return;

        if (!E.settings.notifications) {
            queue.length = 0;
            return;
        }

        if (!E.available() ||
            document.body.classList.contains("evo-ambient-active")) {

            clearTimeout(retry);

            if (!document.hidden) {
                retry = setTimeout(process, 1500);
            }

            return;
        }

        const item = queue.shift();

        if (Date.now() - item.created > 60000) {
            process();
            return;
        }

        current = item;

        const card = E.element("div", "evo-notice");
        const copy = E.element("div", "evo-notice-copy");

        card.append(E.element(
            "div",
            "evo-notice-symbol",
            item.icon
        ));

        copy.append(E.element(
            "div",
            "evo-notice-title",
            item.title
        ));

        if (item.description) {
            copy.append(E.element(
                "div",
                "evo-notice-description",
                item.description
            ));
        }

        card.append(copy);
        root.replaceChildren(card);

        timer = setTimeout(() => {
            card.classList.add("leaving");

            setTimeout(() => {
                card.remove();
                current = null;
                process();
            }, 220);
        }, item.duration);
    }

    E.notify = function(title, description = "", icon = "✦", id = "") {
        if (!E.settings.notifications) return;

        /* NOTICE-001 */
        if (window.DeckNotice) {
            window.DeckNotice.push(String(title), { text: String(description), icon: String(icon), id: String(id) });
            return;
        }

        const key = id || title;

        if (current?.key === key) return;

        const old = queue.findIndex(item => item.key === key);

        if (old >= 0) queue.splice(old, 1);

        queue.push({
            key,
            title: String(title),
            description: String(description),
            icon,
            created: Date.now(),
            duration: 3200
        });

        if (queue.length > 12) queue.shift();

        process();
    };

    window.addEventListener("gamepadconnected", event => {
        const pad = event.gamepad;

        E.notify(
            "Геймпад подключён",
            pad.id.split("(")[0].trim(),
            "🎮",
            "pad-connected-" + pad.index
        );

        E.emit("gamepad-connected", { index: pad.index });
    });

    window.addEventListener("gamepaddisconnected", event => {
        E.notify(
            "Геймпад отключён",
            "Подключите контроллер для продолжения",
            "🎮",
            "pad-disconnected-" + event.gamepad.index
        );
    });

    window.addEventListener("offline", () => {
        E.notify(
            "Нет подключения",
            "Система перешла в автономный режим",
            "📡",
            "offline"
        );
    });

    window.addEventListener("online", () => {
        E.notify(
            "Подключение восстановлено",
            "Сеть снова доступна",
            "📶",
            "online"
        );
    });

    document.addEventListener("visibilitychange", process);
    window.addEventListener("focus", process);

    E.on("settings", () => {
        if (!E.settings.notifications) {
            clearTimeout(timer);
            clearTimeout(retry);
            root.replaceChildren();
            current = null;
            queue.length = 0;
        }
    });
})();
