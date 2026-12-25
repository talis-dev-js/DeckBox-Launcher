
// DECKBOX_STORE_UI_V1

window.DeckStore = (() => {
    "use strict";

    const state = {
        catalog: null,
        loading: false,
        error: "",
        query: "",
        results: null,
        game: null,
        detailId: null,
        detailLoading: false,
        detailError: "",
        request: 0,
        detailRequest: 0,
        oldFocus: 0,
        screenshot: null,
        loadedAt: 0
    };

    function escape(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll("\"", "&quot;");
    }

    function imageUrl(value) {
        if (!value) return "";

        try {
            const url = new URL(value);

            if (url.protocol !== "https:") return "";

            const allowed = [
                "steamstatic.com",
                "steamusercontent.com",
                "steamcontent.com"
            ];

            if (!allowed.some(domain =>
                url.hostname === domain ||
                url.hostname.endsWith("." + domain)
            )) return "";

            return escape(url.href);
        } catch {
            return "";
        }
    }

    function refresh(preserve = true) {
        if (view === "store") {
            render(false, preserve);
        }
    }

    function api() {
        return window.deck &&
            typeof window.deck.steamFeatured === "function";
    }

    function errorText(error) {
        const message = String(error?.message || error || "");

        console.error("[DeckBox Store]", message);

        if (message.includes("429")) {
            return "Steam временно ограничил запросы.";
        }

        if (message.includes("15 секунд")) {
            return "Steam слишком долго не отвечает.";
        }

        if (message.includes("недоступна")) {
            return "Информация об игре недоступна.";
        }

        return "Не удалось получить данные Steam. Проверь подключение к интернету.";
    }

    function image(primary, fallback, className = "", eager = false) {
        // STORE-016: цепочка запасных адресов
        const list = [];

        for (const value of [].concat(primary, fallback)) {
            const url = imageUrl(value);

            if (url && !list.includes(url)) list.push(url);
        }

        if (!list.length) return "";

        return `
            <img
                class="${className}"
                src="${list[0]}"
                data-store-image="1"
                data-fallbacks="${list.slice(1).join(" ")}"
                loading="${eager ? "eager" : "lazy"}"
                decoding="async"
                draggable="false"
                alt=""
            >
        `;
    }

    document.addEventListener("error", event => {
        const element = event.target;

        if (!(element instanceof HTMLImageElement)) return;
        if (!element.dataset.storeImage) return;

        const rest = (element.dataset.fallbacks || "")
            .split(" ")
            .filter(Boolean);

        if (rest.length) {
            element.dataset.fallbacks = rest.slice(1).join(" ");
            element.src = rest[0];
        } else {
            element.hidden = true;
        }
    }, true);

    async function load() {
        if (state.loading) return;

        if (!api()) {
            state.error = "Запусти DeckBox через Electron. В браузерном режиме Steam недоступен.";
            refresh();
            return;
        }

        const request = ++state.request;

        state.loading = true;
        state.error = "";
        state.results = null;
        state.query = "";

        refresh();

        try {
            const catalog = await window.deck.steamFeatured();

            if (request !== state.request) return;

            state.catalog = catalog;
            state.loadedAt = Date.now();

        } catch (error) {
            if (request !== state.request) return;

            state.error = errorText(error);
        } finally {
            if (request === state.request) {
                state.loading = false;
                refresh();
            }
        }
    }

    async function searchGames(query) {
        state.detailRequest++;
        state.detailId = null;
        state.detailLoading = false;
        state.detailError = "";
        state.game = null;
        state.screenshot = null;
        query = String(query || "").trim().slice(0, 100);

        if (!query) {
            clearSearch();
            return;
        }

        if (!api()) {
            state.error = "Поиск доступен только в Electron.";
            refresh();
            return;
        }

        const request = ++state.request;

        state.query = query;
        state.loading = true;
        state.results = null;
        state.error = "";

        refresh(false);

        try {
            const results = await window.deck.steamSearch(query);

            if (request !== state.request) return;

            state.results = Array.isArray(results) ? results : [];

        } catch (error) {
            if (request !== state.request) return;

            state.error = errorText(error);
        } finally {
            if (request === state.request) {
                state.loading = false;
                refresh(false);
            }
        }
    }

    function clearSearch() {
        state.request++;
        state.query = "";
        state.results = null;
        state.error = "";
        state.loading = false;

        if (!state.catalog) {
            load();
        } else {
            refresh(false);
        }
    }

    async function details(id) {
        id = Number(id);

        if (!Number.isSafeInteger(id) || id <= 0) return;

        if (!state.detailId) {
            state.oldFocus = focusIndex;

            const scroll = document.querySelector(".st-scroll");

            state.oldScroll = scroll?.scrollTop || 0;

            state.oldRows = Array.from(
                document.querySelectorAll(".st-row")
            ).map(row => row.scrollLeft);
        }

        const request = ++state.detailRequest;

        state.detailId = id;
        state.detailLoading = true;
        state.detailError = "";
        state.screenshot = null;
        state.game = null;

        refresh(false);

        try {
            const game = await window.deck.steamDetails(id);

            if (request !== state.detailRequest) return;

            state.game = game;

        } catch (error) {
            if (request !== state.detailRequest) return;

            state.detailError = errorText(error);
        } finally {
            if (request === state.detailRequest) {
                state.detailLoading = false;
                refresh(false);
            }
        }
    }

    function backStore() {
        if (state.screenshot !== null) {
            state.screenshot = null;
            refresh(false);
            return true;
        }

        if (state.detailId !== null) {
            state.detailRequest++;
            state.detailId = null;
            state.game = null;
            state.detailError = "";
            state.detailLoading = false;

            focusIndex = state.oldFocus;
            refresh(true);

            requestAnimationFrame(() => {
                if (view !== "store" || state.detailId !== null) {
                    return;
                }

                const scroll = document.querySelector(".st-scroll");

                if (scroll) {
                    scroll.scrollTop = state.oldScroll || 0;
                }

                document.querySelectorAll(".st-row")
                    .forEach((row, index) => {
                        row.scrollLeft = state.oldRows?.[index] || 0;
                    });
            });

            return true;
        }

        if (state.query) {
            clearSearch();
            return true;
        }

        return false;
    }

    function chip(action, label, iconName, kind = "") {
        return `
            <button class="st-chip${kind ? " " + kind : ""}"
                data-action="${action}">
                ${icon(iconName)}
                <span>${escape(label)}</span>
            </button>
        `;
    }

    function topbar() {
        return `
            <div class="st-topbar">
                <div class="st-title">
                    ${icon("store")}
                    <h1>DeckStore</h1>
                </div>

                <div class="st-tools">
                    ${state.query
                        ? chip("ds-clear", "Сбросить", "x")
                        : ""}

                    ${chip(
                        "ds-search",
                        state.query || "Поиск игр",
                        "search"
                    )}

                    ${chip("ds-refresh", "Обновить", "refresh-cw")}
                </div>
            </div>
        `;
    }

    function skeleton() {
        return `
            <div class="skeleton st-sk-hero"></div>

            <div class="st-sk-row">
                ${Array.from(
                    {length: 8},
                    () => `<div class="skeleton st-sk-card"></div>`
                ).join("")}
            </div>
        `;
    }

    function message(title, description, action = "") {
        return `
            <div class="st-message">
                ${icon("cloud-off")}
                <h2>${escape(title)}</h2>
                <p>${escape(description)}</p>
                ${action}
            </div>
        `;
    }

    function bgOf(game) {
        return imageUrl(game.hero) ||
            imageUrl(game.header) ||
            imageUrl(game.altHeader) ||
            imageUrl(game.background);
    }

    function hero(game) {
        if (!game) return "";

        return `
            <button
                class="st-hero"
                data-action="ds-game:${Number(game.id)}"
                data-bg="${bgOf(game)}"
                aria-label="${escape(game.name)}"
            >
                ${image(game.hero, game.header, "st-img", true)}

                <span class="st-hero-shade"></span>

                <span class="st-hero-info">
                    <span class="st-eyebrow">
                        ${icon("sparkles")}
                        Рекомендуем
                    </span>

                    <strong class="st-hero-name">${escape(game.name)}</strong>

                    <span class="st-hero-foot">
                        ${priceTag(game)}

                        <span class="st-cta">
                            Подробнее
                            ${icon("arrow-right")}
                        </span>
                    </span>
                </span>
            </button>
        `;
    }

    function poster(game) {
        return `
            <button
                class="st-poster"
                data-action="ds-game:${Number(game.id)}"
                data-bg="${bgOf(game)}"
                aria-label="${escape(game.name)}"
            >
                <span class="st-cover">
                    <span class="st-ph">${icon("gamepad-2")}</span>

                    ${image(
                        [game.portrait, game.altPortrait, game.header, game.altHeader, game.capsule],
                        null,
                        "st-img"
                    )}
                </span>

                <strong>${escape(game.name)}</strong>
                ${priceTag(game)}
            </button>
        `;
    }

    function togetherShelf() {
        const shelf = window.DeckTogether && window.DeckTogether.shelf ? window.DeckTogether.shelf() : null;

        return shelf ? row(shelf.title, shelf.games) : "";
    }

    function row(title, games) {
        if (!Array.isArray(games) || !games.length) return "";

        return `
            <section class="st-section">
                <div class="st-sec-title">
                    <h2>${escape(title)}</h2>
                    <span>${games.length} игр</span>
                </div>

                <div class="st-row">
                    ${games.map(poster).join("")}
                </div>
            </section>
        `;
    }

    // STORE-015: весь каталог порциями
    const ALL_SORTS = [
        ["top", "Хиты"],
        ["new", "Новинки"],
        ["specials", "Скидки"],
        ["upcoming", "Скоро"],
        ["linux", "Для Linux"]
    ];

    const allState = {
        sort: "top",
        items: [],
        ids: new Set(),
        next: 0,
        total: 0,
        done: false,
        loading: false,
        error: "",
        token: 0,
        observer: null
    };

    function allCount() {
        if (!allState.items.length) return "";

        const shown = allState.items.length.toLocaleString("ru-RU");

        return allState.total
            ? shown + " из " + allState.total.toLocaleString("ru-RU")
            : shown;
    }

    function priceTag(game) {
        if (!game || game.price === undefined) return "";

        const price = String(game.price || "");

        if (!price) return "";

        if (game.discount > 0) {
            return `<span class="st-price sale">
                <b>-${Number(game.discount)}%</b>
                ${game.original ? `<s>${escape(game.original)}</s>` : ""}
                <span>${escape(price)}</span>
            </span>`;
        }

        return `<span class="st-price">${escape(price)}</span>`;
    }

    function allStatusHtml() {
        if (allState.error) {
            return `
                <span>${escape(allState.error)}</span>
                <button class="st-chip" data-action="ds-all-retry">
                    <span>Повторить</span>
                </button>
            `;
        }

        if (allState.loading) {
            return `<div class="skeleton st-sk-line"></div>`;
        }

        if (allState.done) {
            return allState.items.length
                ? "Это весь список"
                : "Здесь пока ничего нет";
        }

        return "";
    }

    function allPaint() {
        const status = document.getElementById("dsAllStatus");

        if (status) status.innerHTML = allStatusHtml();

        const count = document.getElementById("dsAllCount");

        if (count) count.textContent = allCount();
    }

    function allBatch() {
        const grid = document.getElementById("dsAllGrid");

        if (!grid) return 24;

        const template = getComputedStyle(grid).gridTemplateColumns;

        const columns = !template || template === "none"
            ? 0
            : template.split(" ").filter(Boolean).length;

        if (!columns) return 24;

        return Math.min(50, Math.max(12, columns * 4));
    }

    function allScroller(element) {
        for (
            let node = element.parentElement;
            node;
            node = node.parentElement
        ) {
            const overflow = getComputedStyle(node).overflowY;

            if (overflow === "auto" || overflow === "scroll") return node;
        }

        return null;
    }

    function allWatch() {
        if (allState.observer) {
            allState.observer.disconnect();
            allState.observer = null;
        }

        const sentinel = document.getElementById("dsSentinel");

        if (
            !sentinel ||
            allState.done ||
            allState.error ||
            allState.loading ||
            typeof IntersectionObserver !== "function"
        ) {
            return;
        }

        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;

            observer.disconnect();

            if (allState.observer === observer) allState.observer = null;

            allLoad();
        }, {
            root: allScroller(sentinel),
            rootMargin: "0px 0px 120% 0px"
        });

        allState.observer = observer;
        observer.observe(sentinel);
    }

    async function allLoad() {
        if (allState.loading || allState.done || allState.error) return;

        if (!window.deck || typeof window.deck.steamBrowse !== "function") {
            allState.error = "Нужно обновить приложение: нет steamBrowse.";
            allPaint();
            return;
        }

        const token = allState.token;
        const limit = allBatch();

        allState.loading = true;
        allPaint();

        try {
            const data = await window.deck.steamBrowse({
                sort: allState.sort,
                offset: allState.next,
                limit
            });

            if (token !== allState.token) return;

            if (!data || !Array.isArray(data.items)) {
                throw new Error("Пустой ответ Steam");
            }

            const fresh = data.items.filter(game => {
                if (allState.ids.has(game.id)) return false;

                allState.ids.add(game.id);

                return true;
            });

            allState.items.push(...fresh);
            allState.next = data.next;
            allState.total = data.total;
            allState.done = Boolean(data.done);

            const grid = document.getElementById("dsAllGrid");

            if (grid && fresh.length) {
                grid.insertAdjacentHTML(
                    "beforeend",
                    fresh.map(poster).join("")
                );
            }

        } catch (error) {
            if (token === allState.token) {
                allState.error = errorText(error);
            }
        } finally {
            if (token === allState.token) {
                allState.loading = false;
                allPaint();
                allWatch();
            }
        }
    }

    function allStart() {
        if (!document.getElementById("dsAllGrid")) return;

        if (
            !allState.items.length &&
            !allState.done &&
            !allState.error &&
            !allState.loading
        ) {
            allLoad();
        } else {
            allWatch();
        }
    }

    function allSetSort(key) {
        if (
            !ALL_SORTS.some(item => item[0] === key) ||
            key === allState.sort
        ) {
            return;
        }

        allState.token++;
        allState.sort = key;
        allState.items = [];
        allState.ids = new Set();
        allState.next = 0;
        allState.total = 0;
        allState.done = false;
        allState.error = "";
        allState.loading = false;

        const grid = document.getElementById("dsAllGrid");

        if (grid) grid.innerHTML = "";

        document.querySelectorAll("#dsAll .st-sort").forEach(button => {
            const on = button.dataset.action === "ds-sort:" + key;

            button.classList.toggle("active", on);
            button.setAttribute("aria-pressed", String(on));
        });

        allPaint();
        allLoad();
    }

    function allRetry() {
        allState.error = "";
        allPaint();
        allLoad();
    }

    function allSection() {
        requestAnimationFrame(() => requestAnimationFrame(allStart));

        const chips = ALL_SORTS.map(([key, label]) => `
            <button
                class="st-chip st-sort${key === allState.sort ? " active" : ""}"
                data-action="ds-sort:${key}"
                aria-pressed="${key === allState.sort}"
            >
                <span>${escape(label)}</span>
            </button>
        `).join("");

        return `
            <section class="st-section st-all" id="dsAll">
                <div class="st-sec-title">
                    <h2>Весь каталог</h2>
                    <span id="dsAllCount">${escape(allCount())}</span>
                </div>

                <div class="st-sorts">${chips}</div>

                <div class="st-grid" id="dsAllGrid">
                    ${allState.items.map(poster).join("")}
                </div>

                <div class="st-status" id="dsAllStatus">
                    ${allStatusHtml()}
                </div>

                <div class="st-sentinel" id="dsSentinel"></div>
            </section>
        `;
    }

    function catalogPage() {
        let body = "";

        if (state.loading) {
            body = skeleton();

        } else if (state.error) {
            body = message(
                "Steam недоступен",
                state.error,
                chip("ds-refresh", "Повторить", "refresh-cw")
            );

        } else if (state.results !== null) {
            body = state.results.length
                ? `
                    <section class="st-section">
                        <div class="st-sec-title">
                            <h2>Результаты поиска</h2>
                            <span>${state.results.length} найдено</span>
                        </div>

                        <div class="st-grid">
                            ${state.results.map(poster).join("")}
                        </div>
                    </section>
                `
                : message(
                    "Ничего не найдено",
                    "Попробуй другое название игры.",
                    chip("ds-clear", "Вернуться", "arrow-left")
                );

        } else if (state.catalog) {
            const data = state.catalog;

            const featured =
                data.top?.[0] ||
                data.new?.[0] ||
                data.specials?.[0] ||
                data.upcoming?.[0];

            body = `
                ${hero(featured)}
                ${togetherShelf()}
                ${row("Популярное сейчас", data.top)}
                ${row("Новинки", data.new)}
                ${row("Специальные предложения", data.specials)}
                ${row("Скоро выйдут", data.upcoming)}
                ${allSection()}
            `;

        } else {
            body = skeleton();

            queueMicrotask(() => {
                if (!state.loading && !state.catalog && !state.error) {
                    load();
                }
            });
        }

        return `
            <div class="st-page">
                <div class="st-backdrop" id="stBackdrop"></div>

                ${topbar()}

                <div class="st-scroll">
                    ${body}
                </div>
            </div>
        `;
    }

    function detailPage() {
        const backButton = chip(
            "ds-back",
            "Назад",
            "arrow-left"
        );

        if (state.detailLoading) {
            return `
                <div class="st-page">
                    <div class="st-topbar">${backButton}</div>
                    <div class="st-scroll">${skeleton()}</div>
                </div>
            `;
        }

        if (state.detailError || !state.game) {
            return `
                <div class="st-page">
                    <div class="st-topbar">${backButton}</div>
                    ${message(
                        "Не удалось открыть игру",
                        state.detailError,
                        chip(
                            "ds-game:" + state.detailId,
                            "Повторить",
                            "refresh-cw"
                        )
                    )}
                </div>
            `;
        }

        const game = state.game;

        if (state.screenshot !== null) {
            const shot = game.screenshots[state.screenshot];

            if (shot) {
                return `
                    <div class="st-page">
                        <div class="st-topbar">
                            ${backButton}

                            <strong>
                                ${state.screenshot + 1} /
                                ${game.screenshots.length}
                            </strong>

                            <div class="st-tools">
                                ${chip("ds-prev-shot", "Назад", "chevron-left")}
                                ${chip("ds-next-shot", "Далее", "chevron-right")}
                            </div>
                        </div>

                        <div class="st-viewer">
                            ${image(shot.full, shot.thumb, "st-fullshot", true)}
                        </div>
                    </div>
                `;
            }
        }

        const genres = Array.isArray(game.genres)
            ? game.genres.slice(0, 6)
            : [];

        const developers = Array.isArray(game.developers)
            ? game.developers.join(", ")
            : "";

        const publishers = Array.isArray(game.publishers)
            ? game.publishers.join(", ")
            : "";

        const platforms = [
            game.platforms?.windows ? "Windows" : "",
            game.platforms?.linux ? "Linux" : "",
            game.platforms?.mac ? "macOS" : ""
        ].filter(Boolean).join(" · ");

        return `
            <div class="st-page st-detail">
                <div class="st-topbar">
                    ${backButton}

                    <div class="st-tools">
                        <span class="st-muted">
                            Steam · AppID ${Number(game.id)}
                        </span>
                    </div>
                </div>

                <div class="st-scroll">
                    <header class="st-dhero">
                        ${image(
                            game.hero,
                            game.background || game.header,
                            "st-img",
                            true
                        )}

                        <span class="st-hero-shade"></span>

                        <div class="st-dinner">
                            <div class="st-dcover">
                                ${image(
                                    [game.portrait, game.altPortrait, game.header, game.altHeader, game.capsule],
                                    null,
                                    "st-img",
                                    true
                                )}
                            </div>

                            <div class="st-dhead">
                                <h1>${escape(game.name)}</h1>

                                <div class="st-genres">
                                    ${genres.map(genre =>
                                        `<span>${escape(genre)}</span>`
                                    ).join("")}
                                </div>

                                <p class="st-muted">
                                    ${escape(game.release)}
                                    ${game.isFree ? " · Бесплатно" : ""}
                                </p>

                                <div class="st-buy">
                                    ${priceTag(game)}

                                    <div class="st-actions">
                                        ${game.comingSoon ? "" : chip(
                                            "ds-download:" + Number(game.id),
                                            "Скачать",
                                            "download",
                                            "primary"
                                        )}

                                        ${chip(
                                            "ds-run:" + Number(game.id),
                                            "Запустить",
                                            "play"
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </header>

                    <div class="st-cards">
                        <div class="st-card">
                            <h2>Об игре</h2>

                            <p>
                                ${escape(
                                    game.description ||
                                    "Описание пока недоступно."
                                )}
                            </p>
                        </div>

                        <div class="st-card">
                            <h2>Информация</h2>

                            <div class="st-meta">
                                ${developers ? `
                                    <div>
                                        <span>Разработчик</span>
                                        <strong>${escape(developers)}</strong>
                                    </div>
                                ` : ""}

                                ${publishers ? `
                                    <div>
                                        <span>Издатель</span>
                                        <strong>${escape(publishers)}</strong>
                                    </div>
                                ` : ""}

                                ${platforms ? `
                                    <div>
                                        <span>Платформы</span>
                                        <strong>${escape(platforms)}</strong>
                                    </div>
                                ` : ""}

                                ${game.metacritic ? `
                                    <div>
                                        <span>Metacritic</span>
                                        <strong>${Number(game.metacritic)}/100</strong>
                                    </div>
                                ` : ""}
                            </div>
                        </div>
                    </div>

                    ${game.screenshots?.length ? `
                        <section class="st-section">
                            <div class="st-sec-title">
                                <h2>Скриншоты</h2>
                                <span>${game.screenshots.length}</span>
                            </div>

                            <div class="st-row">
                                ${game.screenshots.map((shot, index) => `
                                    <button
                                        class="st-shot"
                                        data-action="ds-shot:${index}"
                                    >
                                        ${image(
                                            shot.thumb,
                                            shot.full,
                                            "st-img"
                                        )}
                                    </button>
                                `).join("")}
                            </div>
                        </section>
                    ` : ""}

                    <div class="st-foot">
                        ${chip("ds-back", "Вернуться в магазин", "arrow-left")}
                    </div>
                </div>
            </div>
        `;
    }

    function searchDialog() {
        if (keyboardActive) return;
        modal(`
            <div class="ds-search-dialog">
                <h2>Поиск в Steam</h2>

                <input
                    id="dsSearchInput"
                    type="text"
                    maxlength="100"
                    placeholder="Введи название игры..."
                    autocomplete="off"
                    spellcheck="false"
                    value="${escape(state.query)}"
                >

                <div class="ds-tools">
                    ${chip("ds-submit", "Найти", "search")}
                    ${chip("close", "Отмена", "x")}
                </div>
            </div>
        `);

        requestAnimationFrame(() => {
            const input = document.getElementById("dsSearchInput");

            if (!input) return;

            if (document.body.classList.contains("gamepad")) {
                openKeyboard("steam");
                return;
            }

            input.focus();
            input.select();
        });
    }

    function submitSearch() {
        const input = document.getElementById("dsSearchInput");
        const query = input?.value || "";

        closeModal();
        searchGames(query);
    }

    window.addEventListener("keydown", event => {
        if (event.target?.id !== "dsSearchInput") return;

        event.stopImmediatePropagation();

        if (event.key === "Enter") {
            event.preventDefault();
            submitSearch();
        }

        if (event.key === "Escape") {
            event.preventDefault();
            closeModal();
        }
    }, true);

    // STORE-017: установка и запуск через клиент Steam
    function say(text) {
        // TORRENT-018: общий тост системы
        if (typeof toast === "function") {
            toast(text);
            return;
        }

        document.querySelectorAll(".ds-toast").forEach(node => node.remove());

        const node = document.createElement("div");

        node.className = "ds-toast";
        node.setAttribute("role", "status");
        node.textContent = text;
        document.body.appendChild(node);

        setTimeout(() => node.remove(), 3500);
    }

    async function openSteam(kind, id) {
        id = Number(id);

        if (!Number.isSafeInteger(id) || id <= 0) return;

        if (!window.deck || typeof window.deck.steamOpen !== "function") {
            say("Нужно обновить приложение: нет steamOpen.");
            return;
        }

        try {
            await window.deck.steamOpen(kind, id);

            say(
                kind === "install"
                    ? "Открываю установку в Steam…"
                    : "Запускаю в Steam…"
            );
        } catch (error) {
            console.error("[DeckBox Store]", error);
            say("Не удалось открыть Steam. Он установлен и запущен?");
        }
    }

    // STORE-019: выбор способа скачивания
    function dismissModal() {
        const box = document.getElementById("modal");

        if (box && !box.classList.contains("hidden")) closeModal();
    }

    // STORE-020: источник загрузок и свои ссылки на раздачи
    const MAX_LINKS = 50;

    function cleanName(value) {
        return String(value || "")
            .replace(/[<>&"'`\u0000-\u001f]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 80);
    }

    function savedLinks() {
        return Array.isArray(config.torrentLinks)
            ? config.torrentLinks
            : [];
    }

    function storeLinks(list) {
        config.torrentLinks = list;
        save();
    }

    function gameName(id) {
        return state.game && Number(state.game.id) === id
            ? cleanName(state.game.name)
            : "Игра " + id;
    }

    function magnetInfo(text) {
        text = String(text || "").trim();

        if (text.length > 16384 || !/^magnet:\?/i.test(text)) return null;

        const hash = /xt=urn:btih:([a-z0-9]{32,40})/i.exec(text);

        if (!hash) return null;

        let name = "";
        const dn = /[?&]dn=([^&]+)/i.exec(text);

        if (dn) {
            try {
                name = decodeURIComponent(dn[1].replace(/\+/g, " "));
            } catch {}
        }

        return {
            magnet: text,
            hash: hash[1].toLowerCase(),
            name: cleanName(name)
        };
    }

    function repaintSettings() {
        if (typeof render === "function" && view === "settings") {
            render(false, true);
        }
    }

    function sourceDialog() {
        const now = config.downloadSource === "steam" ? "steam" : "torrent";

        modal(`
            <h2>Источник загрузок</h2>

            <p>Так будет работать кнопка «Скачать» в магазине.</p>

            <div class="option-list">
                ${option(
                    "ds-source-set:torrent",
                    "Торрент",
                    "Твои ссылки на раздачи, загрузка в Transmission",
                    "download",
                    now === "torrent" ? "Выбрано" : ""
                )}

                ${option(
                    "ds-source-set:steam",
                    "Steam",
                    "Установка через клиент Steam (он должен быть установлен)",
                    "gamepad-2",
                    now === "steam" ? "Выбрано" : ""
                )}
            </div>

            <div class="actions">
                ${button("close", "Закрыть")}
            </div>
        `);
    }

    function setSource(value) {
        config.downloadSource = value === "steam" ? "steam" : "torrent";
        save();
        closeModal();
        say(
            "Источник: " +
            (config.downloadSource === "steam" ? "Steam" : "Торрент")
        );
        repaintSettings();
    }

    function linksDialog() {
        const list = savedLinks();

        const rows = list.length
            ? `<div class="option-list" style="max-height:55vh;overflow:auto">
                ${list.map(item => option(
                    "ds-link-del:" + cleanName(item.id),
                    cleanName(item.name) || "Раздача",
                    "AppID " + Number(item.appid) + " · A — удалить",
                    "trash-2",
                    ""
                )).join("")}
            </div>`
            : `<p>Пока пусто. Открой игру в магазине, нажми «Скачать»
               и добавь ссылку.</p>`;

        modal(`
            <h2>Ссылки на раздачи (${list.length} / ${MAX_LINKS})</h2>
            ${rows}
            <div class="actions">
                ${button("close", "Закрыть")}
            </div>
        `);
    }

    function delLink(linkId) {
        storeLinks(savedLinks().filter(item => item.id !== linkId));
        say("Ссылка удалена");
        linksDialog();
        repaintSettings();
    }

    function downloadDialog(id) {
        id = Number(id);

        if (!Number.isSafeInteger(id) || id <= 0) return;

        if (config.downloadSource === "steam") {
            steamDownload(id);
            return;
        }

        torrentChoice(id);
    }

    function torrentChoice(id) {
        const list = savedLinks().filter(item => Number(item.appid) === id);

        const rows = list.length
            ? `<div class="option-list" style="max-height:50vh;overflow:auto">
                ${list.map(item => option(
                    "ds-link-get:" + cleanName(item.id),
                    cleanName(item.name) || "Раздача",
                    "Magnet · " + cleanName(item.hash).slice(0, 8) + " · A — скачать",
                    "download",
                    ""
                )).join("")}
            </div>`
            : `<p>Для этой игры пока нет ссылок. Добавь свою раздачу
               (magnet из буфера) или выбери файл .torrent.</p>`;

        modal(`
            <h2>Скачать: ${escape(gameName(id))}</h2>
            ${rows}
            <div class="actions">
                ${button("ds-link-add:" + id, "Добавить ссылку", "primary")}
                ${button("add-torrent-file", ".torrent")}
                ${button("close", "Закрыть")}
            </div>
        `);
    }

    function linkAddDialog(id) {
        id = Number(id);

        modal(`
            <h2>Добавить раздачу</h2>

            <p>
                Игра: ${escape(gameName(id))}.
                Вставь magnet-ссылку из буфера или с клавиатуры.
            </p>

            <input
                id="dsLink"
                placeholder="magnet:?xt=urn:btih:..."
                autocomplete="off"
                spellcheck="false"
            >

            <div class="actions">
                ${button("ds-paste", "Из буфера")}
                ${button("ds-link-save:" + id, "Сохранить", "primary")}
                ${button("ds-link-save-go:" + id, "Сохранить и скачать")}
                ${button("close", "Отмена")}
            </div>
        `);
    }

    async function pasteLink() {
        if (!window.deck || typeof window.deck.clipboardMagnet !== "function") {
            say("Нужен Electron");
            return;
        }

        const link = await window.deck.clipboardMagnet();

        if (!link) {
            say("В буфере нет magnet-ссылки");
            return;
        }

        const input = document.getElementById("dsLink");

        if (input) input.value = link;

        if (typeof setFocus === "function") setFocus(1);
    }

    async function saveLink(id, go) {
        id = Number(id);

        const input = document.getElementById("dsLink");
        const info = magnetInfo(input ? input.value : "");

        if (!info) {
            say("Это не magnet-ссылка");
            return;
        }

        const list = savedLinks();

        if (list.some(item => item.hash === info.hash)) {
            say("Такая раздача уже есть");
            return;
        }

        if (list.length >= MAX_LINKS) {
            say("Лимит: " + MAX_LINKS + " ссылок");
            return;
        }

        const item = {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            appid: id,
            name: info.name || gameName(id),
            hash: info.hash,
            magnet: info.magnet
        };

        storeLinks([...list, item]);
        say("Ссылка сохранена");

        if (go) {
            await getLink(item.id);
        } else {
            torrentChoice(id);
        }

        repaintSettings();
    }

    async function getLink(linkId) {
        const item = savedLinks().find(entry => entry.id === linkId);

        if (!item) return;

        if (!window.deck || typeof window.deck.addMagnet !== "function") {
            say("Нужен Electron");
            return;
        }

        try {
            await window.deck.addMagnet(withTrackers(item.magnet));

            closeModal();
            say("Загрузка добавлена");

            if (typeof syncDownloads === "function") syncDownloads();
        } catch {
            say("Не удалось добавить. Transmission запущен?");
        }
    }

    function torrentLinkDialog() {
        modal(`
            <h2>Скачать по торренту</h2>

            <p>
                Вставь Magnet-ссылку или выбери файл .torrent.
                Загрузка пойдёт в папку torrent/downloads рядом
                с DeckBox, прогресс на странице «Загрузки».
            </p>

            <input
                id="magnet"
                placeholder="magnet:?xt=urn:btih:..."
            >

            <div class="actions">
                ${button("clipboard", "Из буфера")}
                ${button("start-download", "Загрузить", "primary")}
                ${button("add-torrent-file", ".torrent")}
                ${button("close", "Отмена")}
            </div>
        `);
    }

    // STEAM-CONNECT-001: подключение Steam и трекеры
    let steamState = null;

    async function refreshSteam() {
        if (!window.deck || typeof window.deck.steamStatus !== "function") return;

        try {
            steamState = await window.deck.steamStatus();
        } catch {
            steamState = null;
        }
    }

    window.deckSteamLabel = function () {
        if (!steamState) return "";

        if (steamState.loggedIn) {
            return steamState.name ? String(steamState.name) : "Подключён";
        }

        return steamState.installed ? "Не подключён" : "Не установлен";
    };

    let dsLoginBusy = false;

    function dsLoginPause(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async function dsLoginDialog(d) {
        modal(`
            <h2>Вход в Steam</h2>

            <p id="dsQrText">Запускаю Steam…</p>

            <div id="dsQrBox">
                <img id="dsQr" alt="" width="260" height="260">
            </div>

            <div class="actions">
                ${button("close", "Отмена")}
            </div>
        `);

        const box = document.getElementById("dsQrBox");
        const img = document.getElementById("dsQr");
        const text = document.getElementById("dsQrText");

        if (box) {
            box.style.display = "flex";
            box.style.justifyContent = "center";
            box.style.margin = "12px 0";
        }

        if (img) {
            img.style.display = "none";
            img.style.imageRendering = "pixelated";
            img.style.background = "#fff";
            img.style.padding = "10px";
            img.style.borderRadius = "8px";
            img.style.boxSizing = "content-box";
        }

        let started = null;

        try {
            started = await d.steamLoginStart();
        } catch {
            started = null;
        }

        if (!started || !started.ok) {
            closeModal();
            say(started && started.error ? String(started.error) : "Не удалось начать вход в Steam");
            return false;
        }

        let shown = "";
        let seen = false;
        let ok = false;
        let failure = "";
        const until = Date.now() + 11 * 60 * 1000;

        while (Date.now() < until) {
            await dsLoginPause(1500);

            const pic = document.getElementById("dsQr");

            if (!pic) {
                try {
                    await d.steamLoginCancel();
                } catch {}

                await refreshSteam();
                repaintSettings();
                say("Вход отменён");
                return false;
            }

            let st = null;

            try {
                st = await d.steamLoginState();
            } catch {
                st = null;
            }

            if (!st) continue;

            if (st.phase === "done") {
                ok = true;
                break;
            }

            if (st.phase === "error" || (st.error && st.phase !== "qr")) {
                failure = st.error ? String(st.error) : "Не удалось войти в Steam";
                break;
            }

            if (st.phase && st.phase !== "idle") {
                seen = true;
            } else if (seen) {
                failure = "Вход прерван";
                break;
            }

            if (typeof st.qr === "string" && st.qr.startsWith("data:image/") && st.qr !== shown) {
                shown = st.qr;
                pic.src = st.qr;
                pic.style.display = "block";

                if (text) text.textContent = "Отсканируй QR-код в приложении Steam на телефоне";
            }
        }

        if (!ok && !failure) {
            try {
                await d.steamLoginCancel();
            } catch {}

            failure = "Вход в Steam не завершён";
        }

        closeModal();
        await refreshSteam();
        repaintSettings();

        if (ok) {
            say("Steam подключён");
            return true;
        }

        say(failure);
        return false;
    }

    async function connectSteam() {
        const d = window.deck;

        if (!d || typeof d.steamLoginStart !== "function") {
            say("Нужно обновить приложение: нет steamLoginStart.");
            return false;
        }

        if (dsLoginBusy) return false;

        await refreshSteam();

        if (steamState && !steamState.installed) {
            say("Steam не установлен. Он ставится при «Настроить заново».");
            return false;
        }

        if (steamState && steamState.loggedIn) return true;

        dsLoginBusy = true;

        try {
            return await dsLoginDialog(d);
        } finally {
            dsLoginBusy = false;
        }
    }

    async function steamRow() {
        await refreshSteam();

        if (steamState && steamState.loggedIn) {
            say("Steam уже подключён");
            return;
        }

        await connectSteam();
    }

    function openDownloadsPage() {
        try {
            closeModal();
        } catch {}

        if (typeof action === "function") action("downloads");

        if (typeof syncDownloads === "function") {
            setTimeout(syncDownloads, 2500);
        }
    }

    async function steamDownload(id) {
        id = Number(id);

        if (!Number.isSafeInteger(id) || id <= 0) return;

        if (!window.deck || typeof window.deck.steamInstall !== "function") {
            openSteam("install", id);
            return;
        }

        if (!(await connectSteam())) return;

        let result = null;

        try {
            result = await window.deck.steamInstall(id);
        } catch {
            result = null;
        }

        if (!result || !result.ok) {
            say(result && result.error ? String(result.error) : "Не удалось начать установку");
            return;
        }

        say("Подтверди установку в окне Steam. Прогресс будет в «Загрузках».");
        openDownloadsPage();
    }

    function trackersDialog() {
        const list = trackerList();

        const rows = list.length
            ? `<div class="option-list" style="max-height:55vh;overflow:auto">
                ${list.map((url, index) => option(
                    "ds-tracker-del:" + index,
                    cleanName(url),
                    "A — удалить",
                    "trash-2",
                    ""
                )).join("")}
            </div>`
            : `<p>Пока пусто. Добавь адрес трекера, он будет дописываться к каждой magnet-ссылке.</p>`;

        modal(`
            <h2>Трекеры</h2>
            ${rows}
            <div class="actions">
                ${button("ds-tracker-add", "Добавить трекер", "primary")}
                ${button("close", "Закрыть")}
            </div>
        `);
    }

    function trackerAddDialog() {
        modal(`
            <h2>Добавить трекер</h2>

            <p>Адрес announce вида udp://tracker.example:6969/announce или https://tracker.example/announce. Он добавляется к каждой magnet-ссылке.</p>

            <input
                id="dsTracker"
                placeholder="udp://tracker.example:6969/announce"
                autocomplete="off"
                spellcheck="false"
            >

            <div class="actions">
                ${button("ds-tracker-paste", "Из буфера")}
                ${button("ds-tracker-save", "Сохранить", "primary")}
                ${button("ds-trackers", "Назад")}
            </div>
        `);
    }

    async function trackerPaste() {
        if (!window.deck || typeof window.deck.clipboardTracker !== "function") {
            say("Нужен Electron");
            return;
        }

        let value = "";

        try {
            value = await window.deck.clipboardTracker();
        } catch {
            value = "";
        }

        if (!value) {
            say("В буфере нет адреса трекера");
            return;
        }

        const input = document.getElementById("dsTracker");

        if (input) input.value = value;

        if (typeof setFocus === "function") setFocus(1);
    }

    function trackerSave() {
        const input = document.getElementById("dsTracker");
        const url = trackerValid(input ? input.value : "");

        if (!url) {
            say("Это не адрес трекера");
            return;
        }

        const list = trackerList();

        if (list.includes(url)) {
            say("Такой трекер уже есть");
            return;
        }

        if (list.length >= TRACKER_MAX) {
            say("Достигнут лимит трекеров");
            return;
        }

        config.trackers = [...list, url];
        save();
        say("Трекер добавлен");
        trackersDialog();
        repaintSettings();
    }

    function trackerDel(index) {
        const list = trackerList();
        const n = Number(index);

        if (!Number.isInteger(n) || n < 0 || n >= list.length) return;

        config.trackers = list.filter((_, i) => i !== n);
        save();
        say("Трекер удалён");
        trackersDialog();
        repaintSettings();
    }

    refreshSteam().then(() => {
        try {
            repaintSettings();
        } catch {}
    });

    setInterval(refreshSteam, 15000);


    function handle(name, arg) {
        switch (name) {
            case "ds-search":
                searchDialog();
                break;

            case "ds-submit":
                submitSearch();
                break;

            case "ds-clear":
                clearSearch();
                break;

            case "ds-refresh":
                if (state.query) {
                    searchGames(state.query);
                } else {
                    load();
                }
                break;

            case "ds-sort":
                allSetSort(arg);
                break;

            case "ds-all-retry":
                allRetry();
                break;

            case "ds-steam":
                steamRow();
                break;

            case "ds-trackers":
                trackersDialog();
                break;

            case "ds-tracker-add":
                trackerAddDialog();
                break;

            case "ds-tracker-save":
                trackerSave();
                break;

            case "ds-tracker-paste":
                trackerPaste();
                break;

            case "ds-tracker-del":
                trackerDel(arg);
                break;

            case "ds-source":
                sourceDialog();
                break;

            case "ds-source-set":
                setSource(arg);
                break;

            case "ds-links":
                linksDialog();
                break;

            case "ds-link-del":
                delLink(String(arg));
                break;

            case "ds-link-add":
                linkAddDialog(arg);
                break;

            case "ds-paste":
                pasteLink();
                break;

            case "ds-link-save":
                saveLink(arg, false);
                break;

            case "ds-link-save-go":
                saveLink(arg, true);
                break;

            case "ds-link-get":
                getLink(String(arg));
                break;

            case "ds-download":
                downloadDialog(arg);
                break;

            case "ds-torrent":
                torrentLinkDialog();
                break;

            case "ds-install":
                dismissModal();
                steamDownload(arg);
                break;

            case "ds-run":
                openSteam("run", arg);
                break;

            case "ds-game":
                details(arg);
                break;

            case "ds-back":
                backStore();
                break;

            case "ds-shot":
                state.screenshot = Number(arg);
                refresh(false);
                break;

            case "ds-prev-shot":
            case "ds-next-shot": {
                const count = state.game?.screenshots?.length || 0;

                if (!count) break;

                const step = name === "ds-next-shot" ? 1 : -1;

                state.screenshot =
                    (state.screenshot + step + count) % count;

                refresh(true);
                break;
            }
        }
    }

    function page() {
        if (state.detailId !== null) {
            return detailPage();
        }

        if (
            state.catalog &&
            !state.query &&
            !state.loading &&
            !state.error &&
            Date.now() - state.loadedAt > 15 * 60 * 1000
        ) {
            queueMicrotask(load);
        }

        return catalogPage();
    }

    return {
        page,
        handle,
        back: backStore,
        search: searchDialog
    };
})();
