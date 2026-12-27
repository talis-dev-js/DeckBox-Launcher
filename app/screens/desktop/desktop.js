window.DeckDesktop = (() => {
    const names = { tv: "диванный", desktop: "настольный", auto: "авто" };
    let root = null;

    const active = () => Boolean(root && !root.hidden);

    function node(tag, text, parent, onClick) {
        const el = document.createElement(tag);
        if (text) el.textContent = text;
        if (onClick) el.addEventListener("click", onClick);
        parent.append(el);
        return el;
    }

    function build() {
        root = node("div", "", document.body);
        root.id = "desk";
        const top = node("header", "", root);
        node("strong", "DeckBox", top);
        node("span", "Библиотека", top).className = "desk-tab";
        const start = () => "При запуске: " + names[config.startMode || "tv"];
        const mode = node("button", start(), top, () => {
            const order = Object.keys(names);
            config.startMode = order[(order.indexOf(config.startMode || "tv") + 1) % order.length];
            save();
            mode.textContent = start();
        });
        node("button", "Диванный режим", top, leave);
        node("button", "Закрыть", top, () => window.close());
        const side = node("aside", "", root);
        const search = node("input", "", side);
        search.placeholder = "Поиск";
        const list = node("div", "", side);
        const page = node("main", "", root);
        const title = node("h1", "Выбери приложение", page);

        root.fill = () => {
            list.replaceChildren();
            const query = search.value.trim().toLowerCase();
            for (const app of apps.filter(a => a.name.toLowerCase().includes(query))) {
                node("button", app.name, list, () => { title.textContent = app.name; });
            }
        };
        search.addEventListener("input", root.fill);
    }

    async function enter() {
        if (!root) build();
        closeModal();
        root.hidden = false;
        root.fill();
        document.body.classList.remove("gamepad");
        await window.deck?.windowMode?.("desktop");
    }

    async function leave() {
        root.hidden = true;
        await window.deck?.windowMode?.("tv");
        setFocus(focusIndex);
    }

    window.addEventListener("keydown", event => {
        if (active() && !event.ctrlKey) event.stopImmediatePropagation();
    }, true);

    document.addEventListener("click", event => {
        if (!event.target.closest("[data-action=desktop-mode]")) return;
        event.stopImmediatePropagation();
        enter();
    }, true);

    window.addEventListener("load", () => {
        const wait = setInterval(async () => {
            if (document.getElementById("boot")) return;
            clearInterval(wait);
            if (!config.configured) return;
            const mode = config.startMode || "tv";
            if (mode === "desktop" || (mode === "auto" && !(await window.deck?.hasPad?.()))) enter();
        }, 300);
    });

    return { active, enter };
})();
