// DECKBOX LIVING HOME · ONEUI-028 (Android TV x Xbox x One UI)

window.LivingHome = (() => {
    "use strict";

    let recommendations = [];
    let deals = [];
    let fetched = false;
    let loading = false;
    let appsPending = false;
    let selected = 0;
    let timer = null;
    let generation = 0;
    let currentKey = "";
    let backgroundKey = "";

    const detailsCache = new Map();
    const STEAM_CDN = "https://cdn.cloudflare.steamstatic.com/steam/apps/";

    function active() {
        return view === "home" &&
            config.homeStyle === "living";
    }

    function safeImage(value) {
        if (!value) return "";

        try {
            const url = new URL(value);

            if (url.protocol !== "https:") return "";

            if (![
                "steamstatic.com",
                "steamusercontent.com",
                "steamcontent.com"
            ].some(domain =>
                url.hostname === domain ||
                url.hostname.endsWith("." + domain)
            )) return "";

            return url.href;
        } catch {
            return "";
        }
    }

    function hue(name) {
        let h = 0;

        for (const c of String(name)) {
            h = (h * 31 + c.codePointAt(0)) % 360;
        }

        return h;
    }

    /* ── данные ── */

    function items() {
        const media = [
            {
                id: "youtube",
                name: "YouTube",
                type: "youtube",
                description: "Смотри любимые видео, музыкальные клипы и прямые трансляции.",
                label: "Видеосервис",
                symbol: "play"
            },
            {
                id: "twitch",
                name: "Twitch",
                type: "twitch",
                description: "Смотри прямые трансляции и открывай новые игровые сообщества.",
                label: "Прямые трансляции",
                symbol: "radio"
            }
        ];

        const recent = config.recent || [];

        /* APPS-073 · удалённые из каталога приложения не показываем */
        if (window.DeckApps) {
            for (let i = media.length - 1; i >= 0; i--) {
                if (!window.DeckApps.installed(media[i].id)) media.splice(i, 1);
            }
        }

        media.sort((a, b) => {
            const ai = recent.findIndex(x => x.name === a.name);
            const bi = recent.findIndex(x => x.name === b.name);

            return (ai < 0 ? 999 : ai) -
                (bi < 0 ? 999 : bi);
        });

        const games = recommendations.map(game => ({
            ...game,
            type: "steam",
            label: "Рекомендуем в Steam",
            symbol: "gamepad-2"
        }));

        return [
            ...media,
            ...games,
            {
                id: "store",
                name: "Магазин",
                type: "store",
                description: "Открой новые игры и найди своё следующее приключение.",
                label: "DeckBox Store",
                symbol: "store"
            }
        ];
    }

    function pool() {
        return items().concat(deals.map(game => ({
            ...game,
            type: "steam",
            label: "Рекомендуем в Steam",
            symbol: "gamepad-2"
        })));
    }

    function appList() {
        const list = typeof apps !== "undefined" && Array.isArray(apps)
            ? apps
            : [];

        if (!list.length) return { title: "Приложения", items: [] };

        const recent = (config.recent || [])
            .map(r => list.find(a => a.name === r.name))
            .filter(Boolean);

        const rest = list.filter(a => !recent.includes(a));

        return {
            title: recent.length ? "Недавние приложения" : "Приложения",
            items: recent.concat(rest).slice(0, 12)
        };
    }

    /* ── разметка ── */

    /* M3-070 · знаки YouTube и Twitch (контурные, Lucide, ISC) вместо запасных play/radio */
    const BRAND_SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

    const BRAND_SVG = {
        youtube: BRAND_SVG_OPEN +
            '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/>' +
            '<path d="m10 15 5-3-5-3z"/></svg>',
        twitch: BRAND_SVG_OPEN +
            '<path d="M21 2H3v16h5v4l4-4h5l4-4V2zm-10 9V7m5 4V7"/></svg>'
    };

    function brandIcon(type) {
        return BRAND_SVG[type] || "";
    }

    function card(item, index) {
        const image = safeImage(item.header);

        return `
            <button
                class="oh-card oh-${item.type}"
                data-action="lh-item:${index}"
                data-oh-index="${index}"
                aria-label="${esc(item.name)}"
            >
                ${image
                    ? `<img class="oh-img" src="${esc(image)}" loading="lazy" draggable="false" alt="">`
                    : `<div class="oh-sym">${brandIcon(item.type) || icon(item.symbol)}</div>`
                }
                <div class="oh-shade"></div>
                <strong>${esc(item.name)}</strong>
            </button>
        `;
    }

    function cards() {
        return items().map(card).join("");
    }

    function poster(game, index) {
        const id = String(game.id).replace(/\D/g, "");
        const cover = safeImage(game.portrait) ||
            (id ? STEAM_CDN + id + "/library_600x900.jpg" : "");
        const fallback = safeImage(game.header);

        return `
            <button
                class="oh-poster"
                data-action="lh-item:${index}"
                aria-label="${esc(game.name)}"
            >
                <span class="oh-cover">
                    ${cover
                        ? `<img class="oh-img" src="${esc(cover)}" data-fb="${esc(fallback)}" loading="lazy" draggable="false" alt="">`
                        : `<span class="oh-sym">${icon("gamepad-2")}</span>`
                    }
                </span>
                <span class="oh-name">${esc(game.name)}</span>
            </button>
        `;
    }

    function dealsHtml() {
        const base = items().length;

        return deals.map((game, i) => poster(game, base + i)).join("");
    }

    function appTile(app) {
        const src = typeof app.icon === "string" &&
            app.icon.startsWith("data:image/")
            ? app.icon
            : "";

        const letter =
            String(app.name || "?").trim().charAt(0).toUpperCase() || "?";

        return `
            <button
                class="oh-app"
                data-action="launch:${esc(app.id)}"
                aria-label="${esc(app.name)}"
            >
                <span class="oh-ico" style="--h:${hue(app.name)}">
                    ${src
                        ? `<img src="${esc(src)}" alt="" draggable="false">`
                        : esc(letter)
                    }
                </span>
                <span class="oh-name">${esc(app.name)}</span>
            </button>
        `;
    }

    function appsInner(list) {
        return list.items.map(appTile).join("") + `
            <button class="oh-app oh-app-all" data-action="apps" aria-label="Все приложения">
                <span class="oh-ico">${icon("layout-grid")}</span>
                <span class="oh-name">Все приложения</span>
            </button>
        `;
    }

    function pill(action, title, symbol) {
        return `
            <button class="oh-pill" data-action="${action}">
                ${icon(symbol)}
                <span>${esc(title)}</span>
            </button>
        `;
    }

    function greeting() {
        const h = new Date().getHours();

        if (h < 5) return "Доброй ночи";
        if (h < 12) return "Доброе утро";
        if (h < 18) return "Добрый день";

        return "Добрый вечер";
    }

    function page() {
        const list = appList();

        const date = new Date().toLocaleDateString("ru-RU", {
            weekday: "long",
            day: "numeric",
            month: "long"
        });

        return `
            <div class="oh-root" id="ohRoot">

                <div class="oh-screen">

                    <div class="m3-glance">
                        <span class="m3-glance-greet">${greeting()}</span>
                        <span class="m3-glance-date">${esc(date)}</span>
                    </div>

                    <section class="oh-hero">
                        <div class="oh-copy" id="ohCopy">
                            <div class="oh-kicker" id="ohLabel">DeckBox</div>

                            <h1 id="ohTitle">DeckBox</h1>

                            <div class="oh-tags" id="ohTags"></div>

                            <p id="ohDescription">Твоё игровое пространство.</p>

                            <div class="oh-actions" data-oh-row="0">
                                <button id="ohPrimary" class="oh-primary" data-action="lh-play">
                                    ${icon("play")}
                                    <span>Открыть</span>
                                </button>

                                <button class="oh-circle" data-action="favorites" aria-label="Избранное">
                                    ${icon("heart")}
                                </button>

                                <button class="oh-circle" data-action="personalization" aria-label="Персонализация">
                                    ${icon("sliders-horizontal")}
                                </button>
                            </div>
                        </div>
                    </section>

                    <section class="oh-section">
                        <div class="oh-row-head">
                            <h2>Продолжить</h2>
                            <small>${greeting()} · ${esc(date)}</small>
                        </div>

                        <div class="oh-rail" id="ohRail" data-oh-row="1">
                            ${cards()}
                        </div>
                    </section>

                </div>

                <section class="oh-section" id="ohAppsSection" ${list.items.length ? "" : "hidden"}>
                    <div class="oh-row-head">
                        <h2 id="ohAppsTitle">${esc(list.title)}</h2>
                    </div>

                    <div class="oh-rail oh-apps" id="ohApps" data-oh-row="2">
                        ${list.items.length ? appsInner(list) : ""}
                    </div>
                </section>

                <section class="oh-section" id="ohDealsSection" ${deals.length ? "" : "hidden"}>
                    <div class="oh-row-head">
                        <h2>Скидки и новинки</h2>
                        <small>Steam</small>
                    </div>

                    <div class="oh-rail oh-posters" id="ohDeals" data-oh-row="3">
                        ${dealsHtml()}
                    </div>
                </section>

                <section class="oh-section">
                    <div class="oh-row-head">
                        <h2>Устройство</h2>
                    </div>

                    <div class="oh-status" data-oh-row="4">
                        <button class="oh-widget" data-action="downloads">
                            <div class="oh-wt">
                                ${icon("download")}
                                <span>${config.showDownloads ? "Загрузки" : "Сегодня"}</span>
                            </div>
                            <h2 id="downloadTitle">Проверяем…</h2>
                            <p id="downloadDetail"></p>
                            <div id="downloadProgress">${progress(0)}</div>
                        </button>

                        <button class="oh-widget" data-action="system">
                            <div class="oh-wt">
                                ${icon("hard-drive")}
                                <span>${config.showStorage ? "Хранилище" : "Устройство"}</span>
                            </div>
                            <h2 id="storageTitle">DeckBox</h2>
                            <p id="storageDetail">Living Home</p>
                            <div id="storageProgress">${progress(0)}</div>
                        </button>
                    </div>

                    <div class="oh-quick" data-oh-row="5">
                        ${pill("games", "Игры", "gamepad-2")}
                        ${pill("store", "Магазин", "store")}
                        ${pill("apps", "Приложения", "layout-grid")}
                        ${pill("favorites", "Избранное", "heart")}
                        ${pill("statistics", "Статистика", "chart-column")}
                        ${pill("personalization", "Настроить", "palette")}
                    </div>
                </section>

            </div>
        `;
    }

    /* ── фон ── */

    function background(item, source = "") {
        const wall = document.getElementById("ohWallpaper");

        if (!wall || !active()) return;

        const layer = wall.querySelector(".oh-layer");

        if (!layer) return;

        const key = item.type + ":" + item.id + ":" + source;

        if (backgroundKey === key) return;

        backgroundKey = key;

        wall.dataset.kind = item.type;

        const imageSource = safeImage(source || item.hero || item.header);

        if (!imageSource || item.type !== "steam") {
            layer.querySelectorAll(".oh-bg-img").forEach(el => {
                el.classList.remove("visible");
                setTimeout(() => el.remove(), 600);
            });

            return;
        }

        const image = new Image();

        image.className = "oh-bg-img";
        image.decoding = "async";

        image.onload = () => {
            if (
                !active() ||
                backgroundKey !== key ||
                !wall.isConnected
            ) return;

            layer.querySelectorAll(".oh-bg-img").forEach(el => {
                el.classList.remove("visible");
                setTimeout(() => el.remove(), 600);
            });

            layer.prepend(image);

            requestAnimationFrame(() => {
                image.classList.add("visible");
            });
        };

        image.onerror = () => {
            const backup = safeImage(item.header);

            if (backup && image.src !== backup) {
                image.src = backup;
            }
        };

        image.src = imageSource;
    }

    /* ── hero ── */

    function applyDetails(item, game) {
        if (!active()) return;

        const desc = document.getElementById("ohDescription");
        const tags = document.getElementById("ohTags");

        if (!desc || !tags) return;

        desc.textContent =
            game.description ||
            "Открой страницу игры, чтобы узнать больше.";

        const values = [
            ...(game.genres || []).slice(0, 3),
            game.release || ""
        ].filter(Boolean);

        tags.textContent = values.join("  ·  ");

        background(item, game.background || game.hero);
    }

    function preview(index, force = false) {
        if (!active()) return;

        const list = items();

        selected = Math.max(0, Math.min(index, list.length - 1));

        const item = list[selected];

        if (!item) return;

        const key = item.type + ":" + item.id;

        if (!force && key === currentKey) return;

        currentKey = key;

        const token = ++generation;

        clearTimeout(timer);

        const title = document.getElementById("ohTitle");
        const description = document.getElementById("ohDescription");
        const label = document.getElementById("ohLabel");
        const tags = document.getElementById("ohTags");
        const button = document.getElementById("ohPrimary");
        const copy = document.getElementById("ohCopy");

        if (!title || !description || !button) return;

        title.textContent = item.name;
        label.textContent = item.label;
        tags.textContent = "";

        description.textContent =
            item.description || "Загружаем описание игры…";

        button.innerHTML =
            icon(item.type === "steam" ? "info" : "play") +
            "<span>" +
            (item.type === "steam"
                ? "Подробнее"
                : item.type === "store"
                    ? "Открыть магазин"
                    : "Запустить") +
            "</span>";

        document.querySelectorAll("#ohRail .oh-card").forEach((el, i) => {
            el.classList.toggle("oh-selected", i === selected);
        });

        if (copy && config.animations !== false) {
            copy.animate([
                { opacity: .5, transform: "translateY(10px)" },
                { opacity: 1, transform: "translateY(0)" }
            ], {
                duration: 300,
                easing: "cubic-bezier(.2,.8,.2,1)"
            });
        }

        background(item);
        icons();

        if (item.type !== "steam") return;

        if (detailsCache.has(item.id)) {
            applyDetails(item, detailsCache.get(item.id));
            return;
        }

        timer = setTimeout(async () => {
            try {
                const game = await window.deck.steamDetails(item.id);

                detailsCache.set(item.id, game);

                if (token !== generation || !active()) return;

                applyDetails(item, game);
            } catch {
                if (token === generation && active()) {
                    description.textContent =
                        "Описание временно недоступно.";
                }
            }
        }, 380);
    }

    /* ── загрузка данных ── */

    function restoreFocus(current, wasInRail) {
        if (getRoot() !== $("content") || keyboardActive) return;

        const all = focusable();

        if (wasInRail) {
            const target = document.querySelector(
                `#ohRail [data-oh-index="${selected}"]`
            );

            const index = all.indexOf(target);

            if (index >= 0) setFocus(index);
        } else if (current && current.isConnected) {
            const index = all.indexOf(current);

            if (index >= 0) focusIndex = index;
        }
    }

    async function fetchGames() {
        if (
            fetched ||
            loading ||
            !window.deck?.steamFeatured
        ) return;

        loading = true;

        try {
            const data = await window.deck.steamFeatured();

            const dedupe = list => {
                const seen = new Set();

                return list.filter(item => {
                    if (!item || !item.id || seen.has(item.id)) return false;

                    seen.add(item.id);
                    return true;
                });
            };

            const result = dedupe([
                ...(data.top || []),
                ...(data.new || []),
                ...(data.specials || [])
            ]).slice(0, 8);

            const oldItem = items()[selected];

            recommendations = result;
            deals = dedupe([
                ...(data.specials || []),
                ...(data.new || [])
            ]).slice(0, 12);

            fetched = true;

            if (!active()) return;

            const rail = document.getElementById("ohRail");
            const dealsBox = document.getElementById("ohDeals");
            const dealsSection = document.getElementById("ohDealsSection");

            if (!rail) return;

            const current = focusable()[focusIndex];
            const inRail = Boolean(current && rail.contains(current));

            rail.innerHTML = cards();

            if (dealsBox && dealsSection) {
                dealsBox.innerHTML = dealsHtml();
                dealsSection.hidden = !deals.length;
            }

            const next = items().findIndex(
                item => item.id === oldItem?.id
            );

            selected = Math.max(0, next);

            preview(selected, true);
            icons();

            restoreFocus(current, inRail);
        } catch (error) {
            console.warn("[Living Home] Steam:", error);
        } finally {
            loading = false;
        }
    }

    function refreshApps() {
        if (!active()) return;

        const section = document.getElementById("ohAppsSection");
        const box = document.getElementById("ohApps");
        const title = document.getElementById("ohAppsTitle");

        if (!section || !box) return;

        const list = appList();
        const current = focusable()[focusIndex];

        box.innerHTML = list.items.length ? appsInner(list) : "";

        if (title) title.textContent = list.title;

        section.hidden = !list.items.length;

        icons();

        restoreFocus(current, false);
    }

    function ensureApps() {
        if (typeof appsLoaded === "undefined" || appsLoaded) return;
        if (appsPending || typeof loadApps !== "function") return;

        appsPending = true;

        Promise.resolve(loadApps())
            .then(refreshApps)
            .catch(() => {})
            .finally(() => { appsPending = false; });
    }

    /* ── монтирование ── */

    function lift(on) {
        const shell = document.getElementById("shell");

        if (!shell) return;

        if (on) {
            if (getComputedStyle(shell).position === "static") {
                shell.style.position = "relative";
            }

            shell.style.zIndex = "2";
            shell.dataset.ohLifted = "1";
        } else if (shell.dataset.ohLifted) {
            shell.style.position = "";
            shell.style.zIndex = "";

            delete shell.dataset.ohLifted;
        }
    }

    function mount() {
        document.body.classList.toggle("oh-home", active());

        const existing = document.getElementById("ohWallpaper");

        if (!active()) {
            existing?.remove();
            lift(false);

            clearTimeout(timer);
            generation++;
            currentKey = "";
            backgroundKey = "";

            return;
        }

        lift(true);

        if (!existing) {
            const wall = document.createElement("div");

            wall.id = "ohWallpaper";
            wall.innerHTML = `<div class="oh-layer"></div>`;

            document.body.insertBefore(
                wall,
                document.getElementById("shell")
            );
        }

        const root = document.getElementById("ohRoot");

        if (!root) return;

        root.addEventListener("scroll", () => {
            document.getElementById("ohWallpaper")?.classList.toggle(
                "oh-dim",
                root.scrollTop > root.clientHeight * .3
            );
        }, { passive: true });

        root.addEventListener("mouseover", event => {
            if (document.body.classList.contains("gamepad")) return;

            const el = event.target.closest("[data-oh-index]");

            if (el) preview(Number(el.dataset.ohIndex));
        });

        root.addEventListener("wheel", event => {
            const rail = event.target.closest(".oh-rail");

            if (!rail || Math.abs(event.deltaY) < 1) return;

            const end = rail.scrollWidth - rail.clientWidth;

            if (
                (event.deltaY > 0 && rail.scrollLeft < end - 2) ||
                (event.deltaY < 0 && rail.scrollLeft > 2)
            ) {
                event.preventDefault();
                rail.scrollLeft += event.deltaY;
            }
        }, { passive: false });

        preview(selected, true);
        fetchGames();
        ensureApps();
    }

    /* ── навигация ── */

    function visibleButtons(group) {
        return Array.from(group.querySelectorAll("button[data-action]"))
            .filter(el => el.getClientRects().length);
    }

    function focus(element) {
        if (!active() || !element) return;

        const root = document.getElementById("ohRoot");

        if (!root || !root.contains(element)) return;

        const group = element.closest("[data-oh-row]");

        if (!group) return;

        const row = Number(group.dataset.ohRow);

        const behavior =
            config.animations === false ? "instant" : "smooth";

        if (element.dataset.ohIndex !== undefined) {
            preview(Number(element.dataset.ohIndex));
        }

        if (group.classList.contains("oh-rail")) {
            const margin = group.clientWidth * .1;
            const left = element.offsetLeft;
            const right = left + element.offsetWidth;

            let target = null;

            if (left - margin < group.scrollLeft) {
                target = left - margin;
            } else if (right + margin > group.scrollLeft + group.clientWidth) {
                target = right + margin - group.clientWidth;
            }

            if (target !== null) {
                group.scrollTo({ left: Math.max(0, target), behavior });
            }
        }

        if (row <= 1) {
            root.scrollTo({ top: 0, behavior });
        } else {
            const section = group.closest(".oh-section");

            const top = Math.max(
                0,
                (section ? section.offsetTop : 0) - root.clientHeight * .16
            );

            root.scrollTo({ top, behavior });
        }
    }

    function move(direction) {
        const all = focusable();
        const current = all[focusIndex];

        if (!current) return;

        const root = document.getElementById("ohRoot");
        const group = current.closest("[data-oh-row]");

        if (!root || !group) return;

        const buttons = visibleButtons(group);
        const index = buttons.indexOf(current);

        let target = null;

        if (direction === "left") {
            target = buttons[index - 1];
        } else if (direction === "right") {
            target = buttons[index + 1];
        } else {
            const rows = Array.from(root.querySelectorAll("[data-oh-row]"))
                .filter(g => visibleButtons(g).length);

            const at = rows.indexOf(group);
            const next = rows[at + (direction === "up" ? -1 : 1)];

            if (next) {
                const candidates = visibleButtons(next);
                const nextRow = Number(next.dataset.ohRow);

                if (nextRow === 1) {
                    target = candidates[selected] || candidates[0];
                } else if (nextRow === 0) {
                    target = candidates[0];
                } else {
                    const rect = current.getBoundingClientRect();
                    const center = rect.left + rect.width / 2;

                    let distance = Infinity;

                    for (const candidate of candidates) {
                        const area = candidate.getBoundingClientRect();

                        const d = Math.abs(
                            area.left + area.width / 2 - center
                        );

                        if (d < distance) {
                            distance = d;
                            target = candidate;
                        }
                    }
                }
            }
        }

        const nextIndex = all.indexOf(target);

        if (nextIndex < 0) {
            feedback("edge");
            return;
        }

        setFocus(nextIndex);
        feedback("move");
    }

    function back() {
        if (!active()) return false;

        const button = focusable()[focusIndex];

        const row = Number(
            button?.closest("[data-oh-row]")?.dataset.ohRow
        );

        if (row >= 2 || row === 0) {
            const card = document.querySelector(
                `#ohRail [data-oh-index="${selected}"]`
            );

            const index = focusable().indexOf(card);

            if (index >= 0) setFocus(index);

            return true;
        }

        return false;
    }

    async function handle(name, arg) {
        let item;

        if (name === "lh-featured") {
            item = recommendations[0];

            if (!item) {
                open("store");
                return;
            }

            item = { ...item, type: "steam" };
        } else {
            const index =
                name === "lh-item" ? Number(arg) : selected;

            item = pool()[index];

            if (!item) return;

            if (index < items().length) preview(index);
        }

        if (item.type === "steam") {
            open("store");

            if (view === "store") {
                window.DeckStore.handle("ds-game", String(item.id));
            }

            return;
        }

        if (item.type === "store") {
            open("store");
            return;
        }

        if (!appsLoaded) {
            await loadApps();
        }

        await launchApp(item.id);
    }

    function initialIndex() {
        const target = document.querySelector(
            `#ohRail [data-oh-index="${selected}"]`
        );

        const index = focusable().indexOf(target);

        return index >= 0 ? index : 0;
    }

    if (!window.__ohImageFallback) {
        window.__ohImageFallback = true;

        document.addEventListener("error", event => {
            const el = event.target;

            if (!(el instanceof HTMLImageElement)) return;
            if (!el.classList.contains("oh-img")) return;

            const fallback = el.dataset.fb;

            if (fallback && el.src !== fallback) {
                el.dataset.fb = "";
                el.src = fallback;
            } else {
                el.hidden = true;
            }
        }, true);
    }

    return {
        active,
        page,
        mount,
        focus,
        move,
        back,
        handle,
        initialIndex
    };
})();
