/* Настройки */

function seRow(action,title,subtitle,iconName,right="") {
    return `
        <button class="se-row" data-action="${action}">
            <span class="se-ico">${icon(iconName)}</span>

            <span class="se-copy">
                <strong>${esc(title)}</strong>
                ${subtitle ? `<small>${esc(subtitle)}</small>` : ""}
            </span>

            <span class="se-end">${right || icon("chevron-right")}</span>
        </button>
    `;
}

function toggle(key,title,description,iconName) {
    return seRow(
        `toggle:${key}`,
        title,
        description,
        iconName,
        `<span class="se-switch ${config[key] ? "on" : ""}"><i></i></span>`
    );
}

function slider(key,title,description,iconName,min,max,unit="%") {
    const value = config[key];
    const pct = clamp((value-min)/(max-min)*100, 0, 100);

    return seRow(
        `slider:${key}`,
        title,
        description,
        iconName,
        `
            <span class="se-slider">
                <span class="se-track"><i style="width:${pct}%"></i></span>
                <b>${value}${unit}</b>
            </span>
        `
    );
}

const sliderRules = {
    vibrationPower:[0,100,5],
    moveVibration:[0,100,5],
    deadzone:[15,80,5],
    repeat:[80,350,10],

    soundVolume:[0,100,5],
    speed:[50,150,10],
    scale:[85,115,5],
    radius:[8,40,2],

    customHue:[0,360,5],
    customSaturation:[0,80,5],
    customLightness:[78,98,2]
};
function settings() {
    // SETTINGS-078A: вкладки по смыслу
    const group = (title, ...rows) => `
                <section class="se-group">
                    <h3>${esc(title)}</h3>
                    <div class="se-rows">${rows.join("")}</div>
                </section>
            `;

    let options = "";

    switch(category) {
        case 0: {
            const islandNames = {
                always:"Всегда в Deckbox",
                home:"Только главная",
                events:"При событиях",
                off:"Отключено"
            };

            options = [
                group("Оформление",
                    seRow(
                        "themes",
                        "Темы оформления",
                        "Встроенные и пользовательские палитры",
                        "palette",
                        esc(config.theme === 11
                            ? "Моя тема"
                            : themes[config.theme]?.name || themes[0].name)
                    ),
                    seRow(
                        "custom-theme",
                        "Создать свою тему",
                        "Цвет, насыщенность и яркость",
                        "paintbrush"
                    )
                ),
                group("Форма и размер",
                    slider(
                        "radius",
                        "Скругление",
                        "Форма карточек интерфейса",
                        "square-round-corner",
                        8,40,""
                    ),
                    slider(
                        "scale",
                        "Масштаб содержимого",
                        "Размер текста интерфейса",
                        "scaling",
                        85,115
                    )
                ),
                group("Главный экран",
                    seRow(
                        "personalization",
                        "Главный экран и фон",
                        "Вид главного экрана и фон",
                        "layout-dashboard"
                    ),
                    seRow(
                        "ambient-native",
                        "Режим ожидания",
                        "Часы, фон и положение",
                        "clock"
                    )
                ),
                group("Мяво",
                    toggle(
                        "mascot",
                        "Показывать Мяво",
                        "Анимированный маскот",
                        "cat"
                    ),
                    seRow(
                        "mascot-coat",
                        "Цвет Мяво",
                        "Окрас маскота",
                        "palette",
                        esc(deckMascotLabel("coat"))
                    ),
                    seRow(
                        "mascot-behavior",
                        "Поведение Мяво",
                        "Активность маскота",
                        "activity",
                        esc(deckMascotLabel("behavior"))
                    )
                ),
                group("Динамический остров",
                    seRow(
                        "island-mode",
                        "Отображение острова",
                        "Поведение внутри оболочки",
                        "panel-top",
                        esc(islandNames[config.island] || "")
                    ),
                    seRow(
                        "notifications",
                        "Уведомления",
                        "Последние события",
                        "bell",
                        String(window.DeckNotice ? window.DeckNotice.count() : notifications.length)
                    ),
                    seRow(
                        "island",
                        "Открыть остров",
                        "Быстрое меню Deckbox",
                        "layers"
                    )
                )
            ].join("");
            break;
        }

        case 1:
            options = [
                group("Вибрация",
                    toggle(
                        "vibration",
                        "Вибрация",
                        "Тактильная отдача геймпада",
                        "vibrate"
                    ),
                    slider(
                        "vibrationPower",
                        "Сила вибрации",
                        "Общая интенсивность",
                        "gamepad-2",
                        0,100
                    ),
                    slider(
                        "moveVibration",
                        "Навигация",
                        "Интенсивность при перемещении",
                        "move",
                        0,100
                    )
                ),
                group("Чувствительность",
                    slider(
                        "deadzone",
                        "Мёртвая зона",
                        "Чувствительность левого стика",
                        "circle-dot",
                        15,80
                    ),
                    slider(
                        "repeat",
                        "Повтор перемещения",
                        "Задержка между повторениями",
                        "timer",
                        80,350," мс"
                    )
                ),
                group("Диагностика",
                    seRow(
                        "test-vibration",
                        "Проверить вибрацию",
                        "Тест моторов контроллера",
                        "activity"
                    )
                )
            ].join("");
            break;

        case 2:
            options = [
                group("Звуковые эффекты",
                    toggle(
                        "sound",
                        "Звуки интерфейса",
                        "Мягкая обратная связь",
                        "volume-2"
                    ),
                    slider(
                        "soundVolume",
                        "Громкость эффектов",
                        "Не влияет на системную громкость",
                        "volume-1",
                        0,100
                    )
                ),
                group("Анимации",
                    toggle(
                        "animations",
                        "Анимации",
                        "Плавное движение интерфейса",
                        "sparkles"
                    ),
                    slider(
                        "speed",
                        "Скорость переходов",
                        "100% — стандартная скорость",
                        "gauge",
                        50,150
                    )
                )
            ].join("");
            break;

        case 3:
            // SETTINGS-021
            options = [
                group("Загрузки игр",
                    seRow(
                        "ds-steam",
                        "Steam",
                        "Вход в аккаунт для установки игр",
                        "gamepad-2",
                        esc(window.deckSteamLabel ? window.deckSteamLabel() : "")
                    ),
                    seRow(
                        "ds-source",
                        "Источник загрузок",
                        "Что делает кнопка «Скачать» в магазине",
                        "download",
                        esc(config.downloadSource === "steam" ? "Steam" : "Торрент")
                    ),
                    seRow(
                        "ds-links",
                        "Ссылки на раздачи",
                        "Свои magnet-ссылки, до 50",
                        "link",
                        String((config.torrentLinks || []).length)
                    )
                ),
                group("Торренты",
                    seRow(
                        "ds-torrent",
                        "Скачать по magnet или .torrent",
                        "Ссылка из буфера или файл .torrent",
                        "download"
                    ),
                    seRow(
                        "open-downloads-dir",
                        "Папка загрузок",
                        "Открыть папку с загруженными файлами",
                        "folder-open"
                    ),
                    seRow(
                        "ds-trackers",
                        "Трекеры",
                        "Адреса announce для новых раздач",
                        "wifi",
                        String((config.trackers || []).length)
                    )
                ),
                group("Виджеты",
                    toggle(
                        "showDownloads",
                        "Виджет загрузок",
                        "Состояние Transmission",
                        "download"
                    ),
                    toggle(
                        "showStorage",
                        "Виджет хранилища",
                        "Свободное место на диске",
                        "hard-drive"
                    )
                )
            ].join("");
            break;

        case 4:
            options = [
                group("Дополнительно",
                    seRow(
                        "lang-toggle",
                        "Язык",
                        "Русский / English",
                        "languages",
                        esc(window.DeckI18n ? window.DeckI18n.name(window.DeckI18n.lang()) : "Русский")
                    ),
                    seRow(
                        "fullscreen",
                        "Полноэкранный режим",
                        "Запросить полноэкранное отображение",
                        "maximize"
                    )
                ),
                group("Управление данными",
                    seRow(
                        "statistics",
                        "Моя активность",
                        "История и количество запусков",
                        "chart-column"
                    ),
                    seRow(
                        "clear-recent",
                        "Очистить недавние",
                        "Удалить историю запусков",
                        "history"
                    ),
                    seRow(
                        "setup-again",
                        "Настроить заново",
                        "Повторить знакомство с DeckBox",
                        "sparkles"
                    ),
                    seRow(
                        "tour-again",
                        "Экскурсия",
                        "Мяво покажет, что где находится",
                        "info"
                    )
                ),
                group("Питание",
                    seRow(
                        "power",
                        "Питание",
                        "Выключение и перезагрузка",
                        "power"
                    )
                ),
                group("Отдельные параметры",
                    seRow(
                        "reset-theme",
                        "Сбросить оформление",
                        "Вернуть оформление Carbon",
                        "palette"
                    ),
                    seRow(
                        "reset-controls",
                        "Сбросить управление",
                        "Восстановить настройки контроллера",
                        "gamepad-2"
                    )
                ),
                group("Все настройки",
                    seRow(
                        "reset",
                        "Полный сброс Deckbox",
                        "Личные файлы и игры не удаляются",
                        "rotate-ccw"
                    )
                )
            ].join("");
            break;

        case 5:
            options = [
                group("Устройство",
                    seRow(
                        "system",
                        "Об устройстве",
                        "Память, процессор и ядро",
                        "monitor"
                    ),
                    seRow(
                        "updates",
                        "Обновления",
                        "Проверка системных пакетов",
                        "refresh-cw"
                    )
                ),
                group("Дополнительно",
                    seRow(
                        "developer",
                        "Центр разработчика",
                        "Информация о среде выполнения",
                        "code-xml"
                    )
                )
            ].join("");
            break;
    }
    // DECKBOX_FORM_SETTINGS_004

    const descriptions = [
        "Темы, форма интерфейса, главный экран, Мяво и остров",
        "Настройка геймпада и тактильной отдачи",
        "Звуковые эффекты и характер переходов",
        "Источник загрузок, ссылки на раздачи и виджеты",
        "Язык, данные, питание и сброс настроек",
        "Устройство, обновления и сведения о системе"
    ];

    const currentCategory = categories[category];

    const currentTheme =
        config.theme === 11
            ? customTheme()
            : themes[config.theme] || themes[0];

    const previous = document.querySelector("#content .se-page");

    const changedCategory =
        !previous ||
        previous.dataset.category !== String(category);


    function palettePreview() {
        const palette = currentTheme.colors;

        return `
            <div class="se-palette" aria-hidden="true">
                ${[0,1,2,3,5].map(index => `
                    <span style="--sample:${palette[index]}"></span>
                `).join("")}
            </div>
        `;
    }

    function meter(value, count = 18) {
        const amount = Math.round(
            clamp(Number(value) || 0, 0, 100) / 100 * count
        );

        return `
            <div class="se-meter" aria-hidden="true">
                ${Array.from({length: count}, (_, index) => `
                    <i
                        class="${index < amount ? "lit" : ""}"
                        style="--bar:${35 + ((index * 31) % 65)}%"
                    ></i>
                `).join("")}
            </div>
        `;
    }

    function heroIcon(name) {
        return `<div class="se-hero-icon" aria-hidden="true">${icon(name)}</div>`;
    }

    function summary() {
        let label = "";
        let value = "";
        let artwork = "";

        switch (category) {
            case 0:
                label = "Текущая тема";
                value = currentTheme.name;
                artwork = palettePreview();
                break;

            case 1:
                label = "Тактильная отдача";
                value = config.vibration
                    ? `${config.vibrationPower}%`
                    : "Отключена";
                artwork = meter(config.vibration ? config.vibrationPower : 0);
                break;

            case 2:
                label = "Громкость интерфейса";
                value = config.sound
                    ? `${config.soundVolume}%`
                    : "Без звука";
                artwork = meter(config.sound ? config.soundVolume : 0);
                break;

            case 3:
                label = "Источник загрузок";
                value = transmissionOnline
                    ? "Transmission работает"
                    : "Transmission не запущен";
                artwork = heroIcon("download");
                break;

            case 4:
                label = "Язык интерфейса";
                value = window.DeckI18n
                    ? window.DeckI18n.name(window.DeckI18n.lang())
                    : "Русский";
                artwork = heroIcon("languages");
                break;

            case 5:
                label = "Системная оболочка";
                value = "Deckbox";
                artwork = heroIcon("monitor");
                break;
        }

        return `
            <div class="se-summary">
                <div class="se-sum-copy">
                    <span>${esc(label)}</span>
                    <strong>${esc(String(value))}</strong>
                </div>

                <div class="se-sum-art">${artwork}</div>
            </div>
        `;
    }

    return `
        <div
            class="se-page"
            data-category="${category}"
            data-enter="${changedCategory ? "yes" : "no"}"
        >
            <aside class="se-side">
                <h1>Настройки</h1>

                <nav class="se-nav" aria-label="Категории настроек">
                    ${categories.map((item,index) => `
                        <button
                            class="se-cat ${index === category ? "active" : ""}"
                            data-action="category:${index}"
                            aria-current="${index === category ? "page" : "false"}"
                        >
                            <span class="se-cat-ico">${icon(item[1])}</span>
                            <span class="se-cat-name">${esc(item[0])}</span>
                        </button>
                    `).join("")}
                </nav>
            </aside>

            <section class="se-scroll" aria-label="${esc(currentCategory[0])}">
                <div class="se-main">
                    <header class="se-head">
                        <h2>${esc(currentCategory[0])}</h2>
                        <p>${esc(descriptions[category])}</p>
                    </header>

                    ${summary()}

                    <div class="se-groups">
                        ${options}
                    </div>
                </div>
            </section>
        </div>
    `;
}


function changeSlider(key,direction) {
    const rule = sliderRules[key];

    if (!rule) return;

    const [min,max,step] = rule;

    config[key] = clamp(
        config[key] + step*direction,
        min,max
    );

    save();
    applyTheme();

    if (!config.configured) {
        renderSetup(focusIndex);
    } else {
        render(false,true);
    }

    feedback("move");
}

