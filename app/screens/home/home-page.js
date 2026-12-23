/* Главная */

function landscape() {
    return `
    <svg class="hero-art"
        viewBox="0 0 900 400"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
    >
        <circle
            class="sun"
            cx="714" cy="110" r="66"
            fill="#F7E5AF"
        />

        <g fill="#F2F2DE" opacity=".7">
            <ellipse cx="530" cy="75" rx="40" ry="12"/>
            <ellipse cx="558" cy="65" rx="25" ry="17"/>
            <ellipse cx="582" cy="75" rx="32" ry="12"/>
        </g>

        <path
            d="M280 360 Q430 130 600 178
               T940 140 V420 H280Z"
            fill="#B4C9AD"
        />

        <path
            d="M310 410 Q510 125 725 235
               T960 185 V420Z"
            fill="#94B095"
        />

        <path
            d="M250 420 Q510 280 683 306
               T970 245 V420Z"
            fill="#72977C"
        />

        <g fill="#4D755E">
            ${[555,598,785,837,876].map((x,index) => `
                <g transform="
                    translate(${x} ${293-index*3})
                    scale(${.7+index*.13})
                ">
                    <rect x="-4" y="-12" width="8" height="42"/>
                    <path d="M0 -108 L-33 -31 H33Z"/>
                    <path d="M0 -72 L-44 0 H44Z"/>
                </g>
            `).join("")}
        </g>

        <g transform="translate(649 277)">
            <rect
                x="0" y="-42"
                width="90" height="62"
                rx="5"
                fill="#EFE2C9"
            />

            <path
                d="M-12 -41 L45 -91 L102 -41Z"
                fill="#AD785C"
            />

            <rect x="15" y="-25"
                width="25" height="45"
                rx="3" fill="#805F49"/>

            <rect x="54" y="-25"
                width="20" height="20"
                rx="3" fill="#E8BC6D"/>

            <rect x="69" y="-88"
                width="10" height="23"
                fill="#94674E"/>
        </g>

        <path
            d="M676 298 Q611 328 675 348
               Q740 365 650 419"
            stroke="#D8C79B"
            stroke-width="18"
            fill="none"
            stroke-linecap="round"
        />

        <path
            d="M390 410 Q525 350 625 390
               T935 315 V430Z"
            fill="#597F67"
        />
    </svg>`;
}

// DECKBOX_LIVING_HOME_V1

function home() {
    if (config.homeStyle === "living") {
        return window.LivingHome.page();
    }

    return legacyHome();
}

function legacyHome() {
    const recent = config.recent[0];

    const gameMode = config.preference === "games";

    let heroTitle = gameMode
        ? "Во что<br>поиграем?"
        : "Твоё<br>пространство";

    if (recent) {
        heroTitle = esc(recent.name.slice(0,28));
    }

    return `
        <div class="home-grid">

            <button
                class="hero"
                data-action="${recent ? "recent" : "games"}"
            >
                ${landscape()}

                <div class="hero-copy">
                    <div class="eyebrow">
                        ${recent ? "ПРОДОЛЖИТЬ" : "DECKBOX"}
                    </div>

                    <h1>${heroTitle}</h1>

                    <p>
                        ${recent
                            ? "Недавно запущенное приложение"
                            : "Всё любимое в одном уютном месте."}
                    </p>

                    <div class="hero-action">
                        ${icon("play")}
                        ${recent ? "Запустить" : "Открыть игры"}
                    </div>
                </div>
            </button>

            <button
                class="widget"
                data-action="downloads"
            >
                <div class="widget-head">
                    <span>
                        ${config.showDownloads
                            ? "Загрузки"
                            : "Сегодня"}
                    </span>

                    ${icon(config.showDownloads
                        ? "download"
                        : "calendar")}
                </div>

                <h2 id="downloadTitle">Проверяем…</h2>

                <p id="downloadDetail"></p>

                <div id="downloadProgress">
                    ${progress(0)}
                </div>
            </button>

            <button
                class="widget colored"
                data-action="system"
            >
                <div class="widget-head">
                    <span>
                        ${config.showStorage
                            ? "Хранилище"
                            : "Устройство"}
                    </span>

                    ${icon("hard-drive")}
                </div>

                <h2 id="storageTitle">DeckBox</h2>

                <p id="storageDetail">Mochi 0.2</p>

                <div id="storageProgress">
                    ${progress(0)}
                </div>
            </button>

        </div>

        <div class="section-title">
            <h2>Быстрый доступ</h2>
            <small>Всё под рукой</small>
        </div>

        <div class="quick-grid">
            ${card("games","Игры","gamepad-2")}
            ${card("apps","Приложения","layout-grid")}
            ${card("downloads","Загрузки","download")}
            
            ${card("favorites","Избранное","heart")}
            ${card("personalization","Настроить","palette")}
            ${card("power","Питание","power")}
        </div>
    `;
}

function updateWidgets() {
    if ($("downloadTitle")) {
        const active = downloads.filter(
            item => item.status === 4 && item.percentDone < 1
        );

        const speed = active.reduce(
            (sum,item) => sum+item.rateDownload,0
        );

        if (config.showDownloads) {
            $("downloadTitle").textContent =
                !transmissionOnline
                    ? "Нет подключения"
                    : active.length
                        ? `Активно: ${active.length}`
                        : "Всё загружено";

            $("downloadDetail").textContent =
                !transmissionOnline
                    ? "Transmission"
                    : active.length
                        ? `${bytes(speed)}/с`
                        : "Очередь пуста";

            $("downloadProgress").innerHTML =
                progress(
                    active.length
                        ? active[0].percentDone*100
                        : 0
                );
        } else {
            $("downloadTitle").textContent =
                new Date().toLocaleDateString("ru-RU",{
                    day:"numeric",
                    month:"long"
                });

            $("downloadDetail").textContent =
                new Date().toLocaleDateString("ru-RU",{
                    weekday:"long"
                });

            $("downloadProgress").innerHTML = "";
        }
    }

    if ($("storageTitle") && device) {
        if (config.showStorage) {
            $("storageTitle").textContent =
                `${bytes(device.diskFree)} свободно`;

            $("storageDetail").textContent =
                `Из ${bytes(device.diskTotal)}`;

            $("storageProgress").innerHTML = progress(
                100-device.diskFree/device.diskTotal*100
            );
        } else {
            $("storageTitle").textContent = "DeckBox";

            $("storageDetail").textContent =
                device.kernel;

            $("storageProgress").innerHTML = "";
        }
    }
}

