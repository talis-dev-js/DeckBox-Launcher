// DECKBOX HOME · HOME-075 (Xbox x Android TV x webOS, Material 3)

window.DeckHome = (() => {
    "use strict";

    let recommendations = [];
    let fetched = false;
    let loading = false;
    let appsPending = false;
    let selected = 0;
    let selectedKey = "";
    let timer = null;
    let generation = 0;
    let currentKey = "";
    let backgroundKey = "";

    const detailsCache = new Map();
    const STEAM_CDN = "https://cdn.cloudflare.steamstatic.com/steam/apps/";

    function active() {
        return view === "home";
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

    function greeting() {
        const h = new Date().getHours();

        if (h < 5) return "Доброй ночи";
        if (h < 12) return "Доброе утро";
        if (h < 18) return "Добрый день";

        return "Добрый вечер";
    }

    function dateText() {
        return new Date().toLocaleDateString("ru-RU", {
            weekday: "long",
            day: "numeric",
            month: "long"
        });
    }

    /* ── данные ── */

    function allApps() {
        return typeof apps !== "undefined" && Array.isArray(apps)
            ? apps
            : [];
    }

    function recentRank(name) {
        const recent = config.recent || [];
        const index = recent.findIndex(item => item.name === name);

        return index < 0 ? 999 : index;
    }

    function byRecent(list) {
        return list.slice().sort(
            (a, b) => recentRank(a.name) - recentRank(b.name)
        );
    }

    function appKind(app) {
        if (app.game) return "Игра";

        return app.deckapp ? "Приложение DeckBox" : "Приложение";
    }

    function appEntry(app) {
        return {
            key: "app:" + app.id,
            kind: "app",
            id: app.id,
            name: app.name,
            app,
            sub: app.description || appKind(app)
        };
    }

    function steamEntry(game) {
        return {
            key: "steam:" + game.id,
            kind: "steam",
            id: game.id,
            name: game.name,
            game,
            sub: "Рекомендуем в Steam"
        };
    }

    const STORE_ENTRY = {
        key: "store",
        kind: "store",
        id: "store",
        name: "DeckStore",
        sub: "Игры и приложения DeckBox"
    };

    const TOGETHER_ENTRY = {
        key: "together",
        kind: "together",
        id: "together",
        name: "Вместе",
        sub: "Игры на всю компанию"
    };
    function model() {
        const list = allApps();

        const games = byRecent(list.filter(app => app.game));
        const tools = byRecent(list.filter(app => !app.game)).slice(0, 12);

        const gameRow = games.map(appEntry)
            .concat(recommendations.map(steamEntry), [STORE_ENTRY, TOGETHER_ENTRY]);

        const appRow = tools.map(appEntry);

        return {
            gamesTitle: games.length ? "Игры" : "В DeckStore",
            gameRow,
            appRow,
            all: gameRow.concat(appRow)
        };
    }

    function indexByKey(m) {
        if (!selectedKey) return 0;

        const index = m.all.findIndex(entry => entry.key === selectedKey);

        return index < 0 ? 0 : index;
    }

    function tintOf(entry) {
        if (entry.kind !== "app") return "";

        const brand = entry.app.brand || "";

        if (/^#[0-9a-f]{6}$/i.test(brand)) return brand;

        return "hsl(" + hue(entry.name) + " 62% 50%)";
    }

    function primaryOf(entry) {
        if (entry.kind === "steam") return ["info", "Подробнее"];
        if (entry.kind === "store") return ["store", "Открыть DeckStore"];
        if (entry.kind === "together") return ["gamepad-2", "Открыть «Вместе»"];

        return ["play", entry.app && entry.app.game ? "Играть" : "Открыть"];
    }

    /* ── разметка ── */

    function iconHtml(app) {
        if (typeof appIcon === "function") return appIcon(app);

        const letter =
            String(app.name || "?").trim().charAt(0).toUpperCase() || "?";

        return `<span class="ap-ico"><b>${esc(letter)}</b></span>`;
    }

    function posterFace(entry) {
        if (entry.kind === "app") {
            return `<span class="hm-sym">${iconHtml(entry.app)}</span>`;
        }

        if (entry.kind === "store") {
            return `<span class="hm-sym">${icon("store")}</span>`;
        }

        if (entry.kind === "together") {
            return `<span class="hm-sym">${icon("gamepad-2")}</span>`;
        }
        const game = entry.game;
        const id = String(game.id).replace(/\D/g, "");
        const cover = safeImage(game.portrait) ||
            (id ? STEAM_CDN + id + "/library_600x900.jpg" : "");
        const fallback = safeImage(game.header);
        const wide = fallback ? `<img class="hm-wide" src="${esc(fallback)}" loading="lazy" draggable="false" alt="">` : "";

        if (!cover) {
            return `<span class="hm-sym">${icon("gamepad-2")}</span>`;
        }

        return `<img class="hm-img" src="${esc(cover)}" data-fb="${esc(fallback)}" loading="lazy" draggable="false" alt="">${wide}`;
    }

    function poster(entry, index) {
        const action = entry.kind === "app"
            ? "launch:" + esc(entry.id)
            : "hm-item:" + index;

        return `
            <button
                class="hm-tile hm-poster hm-${entry.kind}"
                data-action="${action}"
                data-hm-index="${index}"
                data-hm-key="${esc(entry.key)}"
                aria-label="${esc(entry.name)}"
            >
                <span class="hm-shape ${deckShapeClass(entry)}"><span class="hm-cover">${posterFace(entry)}</span></span>
                <span class="hm-name">${esc(entry.name)}</span>
            </button>
        `;
    }

    function appTile(entry, index) {
        return `
            <button
                class="hm-tile hm-app"
                data-action="launch:${esc(entry.id)}"
                data-hm-index="${index}"
                data-hm-key="${esc(entry.key)}"
                aria-label="${esc(entry.name)}"
            >
                <span class="hm-shape hm-ico ${deckShapeClass(entry, "app")}">${iconHtml(entry.app)}</span>
                <span class="hm-name">${esc(entry.name)}</span>
            </button>
        `;
    }

    function gamesInner(m) {
        return m.gameRow.map((entry, i) => poster(entry, i)).join("");
    }

    function appsInner(m) {
        const base = m.gameRow.length;

        return m.appRow.map((entry, i) => appTile(entry, base + i)).join("") + `
            <button class="hm-tile hm-app hm-app-all" data-action="apps" aria-label="Все приложения">
                <span class="hm-shape hm-ico hm-sh-squircle"><span class="ap-ico">${icon("layout-grid")}</span></span>
                <span class="hm-name">Все приложения</span>
            </button>
        `;
    }

    function page() {
        const m = model();

        return `
            <div class="hm-root" id="hmRoot">
                <div class="hm-screen">
                        ${typeof deckShapeDefs === "function" ? deckShapeDefs() : ""}


                    <section class="hm-hero">
                        <div id="hmStage"><div class="hm-layer"></div></div>
                        <div class="hm-glance">
                        <span class="hm-greet">${greeting()}</span>
                        <span class="hm-date">${esc(dateText())}</span>
                    </div>
                        <div class="hm-copy" id="hmCopy">
                            <h1 id="hmTitle">DeckBox</h1>
                            <p id="hmSub"></p>

                            <div class="hm-actions" data-hm-row="0">
                                <button id="hmPrimary" class="hm-primary" data-action="hm-play">
                                    <span>Открыть</span>
                                </button>
                            </div>
                        </div>
                    </section>

                    <section class="hm-shelf" id="hmGamesSection">
                        <h2 id="hmGamesTitle">${esc(m.gamesTitle)}</h2>
                        <div class="hm-rail" id="hmGames" data-hm-row="1">
                            ${gamesInner(m)}
                        </div>
                    </section>

                    <section class="hm-shelf" id="hmAppsSection" ${m.appRow.length ? "" : "hidden"}>
                        <h2>Приложения</h2>
                        <div class="hm-rail hm-apps" id="hmApps" data-hm-row="2">
                            ${m.appRow.length ? appsInner(m) : ""}
                        </div>
                    </section>

                </div>
            </div>
        `;
    }

    /* ── фон ── */

    function background(entry, source = "") {
        const stage = document.getElementById("hmStage");

        if (!stage || !active()) return;

        const layer = stage.querySelector(".hm-layer");

        if (!layer) return;

        const key = entry.key + ":" + source;

        if (backgroundKey === key) return;

        backgroundKey = key;

        stage.style.setProperty("--hm-tint", tintOf(entry) || "var(--accent)");

        const imageSource = entry.kind === "steam"
            ? safeImage(source || entry.game.hero || entry.game.header)
            : "";

        const clear = () => {
            layer.querySelectorAll(".hm-art").forEach(el => {
                el.classList.remove("visible");
                setTimeout(() => el.remove(), 600);
            });
        };

        if (!imageSource) {
            clear();
            return;
        }

        const image = new Image();

        image.className = "hm-art";
        image.decoding = "async";

        image.onload = () => {
            if (!active() || backgroundKey !== key || !stage.isConnected) return;

            clear();
            layer.prepend(image);

            requestAnimationFrame(() => {
                image.classList.add("visible");
            });
        };

        image.onerror = () => {
            const backup = entry.kind === "steam"
                ? safeImage(entry.game.header)
                : "";

            if (backup && image.src !== backup) image.src = backup;
        };

        image.src = imageSource;
    }

    /* ── hero ── */

    function applyDetails(entry, game) {
        if (!active() || entry.key !== currentKey) return;

        const sub = document.getElementById("hmSub");

        if (!sub) return;

        const values = [
            ...(game.genres || []).slice(0, 3),
            game.release || ""
        ].filter(Boolean);

        if (values.length) sub.textContent = values.join(" · ");

        background(entry, game.background || game.hero);
    }

    function preview(index, force = false, user = false) {
        if (!active()) return;

        const list = model().all;

        if (!list.length) return;

        selected = Math.max(0, Math.min(index, list.length - 1));

        const entry = list[selected];

        if (user) selectedKey = entry.key;

        document.querySelectorAll("#hmRoot [data-hm-index]").forEach(el => {
            el.classList.toggle(
                "hm-selected",
                Number(el.dataset.hmIndex) === selected
            );
        });

        if (!force && entry.key === currentKey) return;

        currentKey = entry.key;

        const token = ++generation;

        clearTimeout(timer);

        const title = document.getElementById("hmTitle");
        const sub = document.getElementById("hmSub");
        const button = document.getElementById("hmPrimary");
        const copy = document.getElementById("hmCopy");

        if (!title || !sub || !button) return;

        const [iconName, label] = primaryOf(entry);

        title.textContent = entry.name;
        sub.textContent = entry.sub;

        button.innerHTML = icon(iconName) + "<span>" + esc(label) + "</span>";

        if (copy && config.animations !== false) {
            copy.animate([
                { opacity: .5, transform: "translateY(10px)" },
                { opacity: 1, transform: "translateY(0)" }
            ], {
                duration: 300,
                easing: "cubic-bezier(.2,.8,.2,1)"
            });
        }

        background(entry);
        icons();

        if (entry.kind !== "steam") return;

        if (detailsCache.has(entry.id)) {
            applyDetails(entry, detailsCache.get(entry.id));
            return;
        }

        timer = setTimeout(async () => {
            try {
                const game = await window.deck.steamDetails(entry.id);

                detailsCache.set(entry.id, game);

                if (token !== generation || !active()) return;

                applyDetails(entry, game);
            } catch {
                /* подпись остаётся прежней */
            }
        }, 380);
    }

    /* ── обновление данных ── */

    function tileByKey(key) {
        return Array.from(document.querySelectorAll("#hmRoot [data-hm-key]"))
            .find(el => el.dataset.hmKey === key) || null;
    }

    function rebuild() {
        if (!active()) return;

        const games = document.getElementById("hmGames");
        const appsBox = document.getElementById("hmApps");

        if (!games || !appsBox) return;

        const current = focusable()[focusIndex];
        const keep = current && current.dataset ? current.dataset.hmKey : "";

        const m = model();

        games.innerHTML = gamesInner(m);
        appsBox.innerHTML = m.appRow.length ? appsInner(m) : "";

        const title = document.getElementById("hmGamesTitle");
        const section = document.getElementById("hmAppsSection");

        if (title) title.textContent = m.gamesTitle;
        if (section) section.hidden = !m.appRow.length;

        selected = indexByKey(m);

        preview(selected, true);
        icons();

        if (getRoot() !== $("content") || keyboardActive) return;

        const all = focusable();

        if (keep) {
            const index = all.indexOf(tileByKey(keep));

            if (index >= 0) {
                setFocus(index);
                return;
            }
        }

        if (current && current.isConnected) {
            const index = all.indexOf(current);

            if (index >= 0) {
                focusIndex = index;
                return;
            }
        }

        focusIndex = Math.max(0, Math.min(focusIndex, all.length - 1));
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
            const seen = new Set();

            recommendations = [
                ...(data.top || []),
                ...(data.new || []),
                ...(data.specials || [])
            ].filter(item => {
                if (!item || !item.id || seen.has(item.id)) return false;

                seen.add(item.id);
                return true;
            }).slice(0, 8);

            fetched = true;

            rebuild();
        } catch (error) {
            console.warn("[DeckBox Home] Steam:", error);
        } finally {
            loading = false;
        }
    }

    function ensureApps() {
        if (typeof appsLoaded === "undefined" || appsLoaded) return;
        if (appsPending || typeof loadApps !== "function") return;

        appsPending = true;

        Promise.resolve(loadApps())
            .then(rebuild)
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
            shell.dataset.hmLifted = "1";
        } else if (shell.dataset.hmLifted) {
            shell.style.position = "";
            shell.style.zIndex = "";

            delete shell.dataset.hmLifted;
        }
    }

    function mount() {
        document.body.classList.toggle("hm-home", active());

        const existing = document.getElementById("hmStage");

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
            const stage = document.createElement("div");

            stage.id = "hmStage";
            stage.innerHTML = `<div class="hm-layer"></div>`;

            document.body.insertBefore(
                stage,
                document.getElementById("shell")
            );
        }

        const root = document.getElementById("hmRoot");

        if (!root) return;

        root.addEventListener("mouseover", event => {
            if (document.body.classList.contains("gamepad")) return;

            const el = event.target.closest("[data-hm-index]");

            if (el) preview(Number(el.dataset.hmIndex), false, true);
        });

        root.addEventListener("wheel", event => {
            const rail = event.target.closest(".hm-rail");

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

        selected = indexByKey(model());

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

        const root = document.getElementById("hmRoot");

        if (!root || !root.contains(element)) return;

        const group = element.closest("[data-hm-row]");

        if (!group) return;

        const row = Number(group.dataset.hmRow);

        const behavior =
            config.animations === false ? "instant" : "smooth";

        if (element.dataset.hmIndex !== undefined) {
            preview(Number(element.dataset.hmIndex), false, true);
        }

        if (group.classList.contains("hm-rail")) {
            const margin = group.clientWidth * .1;
            const box = hmFinalBox(group, element);
            const left = box.left;
            const right = box.right;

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

        if (row === 0) {
            root.scrollTo({ top: 0, behavior });
        } else {
            const section = group.closest(".hm-shelf");

            if (section) section.scrollIntoView({ block: "nearest", behavior });
        }
    }

    function hmFinalBox(group, element) {
        const style = getComputedStyle(group);
        const gap = parseFloat(style.columnGap) || 0;
        let x = parseFloat(style.paddingLeft) || 0;

        for (const tile of group.children) {
            let w = tile.offsetWidth;
            const cover = tile.classList.contains("hm-poster") ? tile.querySelector(".hm-cover") : null;

            if (cover) {
                const side = cover.offsetHeight;
                w = tile.classList.contains("hm-selected") ? Math.round(side * 1.78) : side;
            }

            if (tile === element) return { left: x, right: x + w };

            x += w + gap;
        }

        return { left: element.offsetLeft, right: element.offsetLeft + element.offsetWidth };
    }


    function move(direction) {
        const all = focusable();
        const current = all[focusIndex];

        if (!current) return;

        const root = document.getElementById("hmRoot");
        const group = current.closest("[data-hm-row]");

        if (!root || !group) return;

        const buttons = visibleButtons(group);
        const index = buttons.indexOf(current);

        let target = null;

        if (direction === "left") {
            target = buttons[index - 1];
        } else if (direction === "right") {
            target = buttons[index + 1];
        } else {
            const rows = Array.from(root.querySelectorAll("[data-hm-row]"))
                .filter(g => visibleButtons(g).length);

            const at = rows.indexOf(group);
            const next = rows[at + (direction === "up" ? -1 : 1)];

            if (next) {
                const candidates = visibleButtons(next);

                if (Number(next.dataset.hmRow) === 0) {
                    target = candidates[0];
                } else {
                    const pinned = at === 0
                        ? candidates.find(
                            el => el.dataset.hmIndex === String(selected)
                        )
                        : null;

                    if (pinned) {
                        target = pinned;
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
            button?.closest("[data-hm-row]")?.dataset.hmRow
        );

        if (row === 0 || row === 2) {
            const tiles = visibleButtons(document.getElementById("hmGames") || document.body);

            const target = tiles.find(
                el => el.dataset.hmIndex === String(selected)
            ) || tiles[0];

            const index = focusable().indexOf(target);

            if (index >= 0) setFocus(index);

            return true;
        }

        return false;
    }

    async function handle(name, arg) {
        const list = model().all;
        const index = name === "hm-item" ? Number(arg) : selected;
        const entry = list[index];

        if (!entry) return;

        if (name === "hm-item") preview(index, false, true);
        if (entry.kind === "together") {
            window.DeckTogether.open();
            return;
        }

        if (entry.kind === "steam") {
            open("store");

            if (view === "store") {
                window.DeckStore.handle("ds-game", String(entry.id));
            }

            return;
        }

        if (entry.kind === "store") {
            open("store");
            return;
        }

        if (!appsLoaded) {
            await loadApps();
        }

        await launchApp(entry.id);
    }

    function initialIndex() {
        const all = focusable();

        const target = document.querySelector(
            `#hmRoot [data-hm-index="${selected}"]`
        );

        const index = all.indexOf(target);

        return index >= 0 ? index : 0;
    }

    if (!window.__hmImageFallback) {
        window.__hmImageFallback = true;

        document.addEventListener("error", event => {
            const el = event.target;

            if (!(el instanceof HTMLImageElement)) return;
            if (!el.classList.contains("hm-img")) return;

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
