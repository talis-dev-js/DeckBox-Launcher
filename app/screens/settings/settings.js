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
    let options = "";

    switch(category) {
        case 0:
            options = `
                <section class="se-group">
                    <h3>Оформление</h3>
                    <div class="se-rows">
                    ${seRow(
                    "lang-toggle",
                    "Язык",
                    "Русский / English",
                    "languages",
                    esc(window.DeckI18n ? window.DeckI18n.name(window.DeckI18n.lang()) : "Русский")
                )}

                ${seRow(
                    "ambient-native",
                    "Режим ожидания",
                    "Часы, фон и положение",
                    "clock"
                )}

                ${seRow(
                    "themes",
                    "Темы оформления",
                    "Встроенные и пользовательские палитры",
                    "palette",
                    esc(config.theme === 11
                        ? "Моя тема"
                        : themes[config.theme]?.name || themes[0].name)
                )}

                ${seRow(
                    "custom-theme",
                    "Создать свою тему",
                    "Цвет, насыщенность и яркость",
                    "paintbrush"
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Геометрия и движение</h3>
                    <div class="se-rows">
                    ${slider(
                    "radius",
                    "Скругление",
                    "Форма карточек интерфейса",
                    "square-round-corner",
                    8,40,""
                )}

                ${slider(
                    "scale",
                    "Масштаб содержимого",
                    "Размер текста интерфейса",
                    "scaling",
                    85,115
                )}

                ${toggle(
                    "animations",
                    "Плавные анимации",
                    "Переходы между экранами",
                    "sparkles"
                )}
                    </div>
                </section>
            `;
            break;

        case 1:
            options = `
                <section class="se-group">
                    <h3>Вибрация</h3>
                    <div class="se-rows">
                    ${toggle(
                    "vibration",
                    "Вибрация",
                    "Тактильная отдача геймпада",
                    "vibrate"
                )}

                ${slider(
                    "vibrationPower",
                    "Сила вибрации",
                    "Общая интенсивность",
                    "gamepad-2",
                    0,100
                )}

                ${slider(
                    "moveVibration",
                    "Навигация",
                    "Интенсивность при перемещении",
                    "move",
                    0,100
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Чувствительность</h3>
                    <div class="se-rows">
                    ${slider(
                    "deadzone",
                    "Мёртвая зона",
                    "Чувствительность левого стика",
                    "circle-dot",
                    15,80
                )}

                ${slider(
                    "repeat",
                    "Повтор перемещения",
                    "Задержка между повторениями",
                    "timer",
                    80,350," мс"
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Диагностика</h3>
                    <div class="se-rows">
                    ${seRow(
                    "test-vibration",
                    "Проверить вибрацию",
                    "Тест моторов контроллера",
                    "activity"
                )}
                    </div>
                </section>
            `;
            break;

        case 2: {
            const islandNames = {
                always:"Всегда в Deckbox",
                home:"Только главная",
                events:"При событиях",
                off:"Отключено"
            };

            options = `
                <section class="se-group">
                    <h3>Динамический остров</h3>
                    <div class="se-rows">
                    ${seRow(
                    "island-mode",
                    "Отображение острова",
                    "Поведение внутри оболочки",
                    "panel-top",
                    esc(islandNames[config.island])
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Мяво</h3>
                    <div class="se-rows">
                    ${toggle(
                    "mascot",
                    "Показывать Мяво",
                    "Анимированный маскот",
                    "cat"
                )}

                ${seRow(
                    "mascot-coat",
                    "Цвет Мяво",
                    "Окрас маскота",
                    "palette",
                    esc(deckMascotLabel("coat"))
                )}

                ${seRow(
                    "mascot-behavior",
                    "Поведение Мяво",
                    "Активность маскота",
                    "activity",
                    esc(deckMascotLabel("behavior"))
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Системные события</h3>
                    <div class="se-rows">
                    ${seRow(
                    "notifications",
                    "Уведомления",
                    "Последние события",
                    "bell",
                    String(notifications.length)
                )}

                ${seRow(
                    "island",
                    "Открыть остров",
                    "Быстрое меню Deckbox",
                    "layers"
                )}
                    </div>
                </section>
            `;
            break;
        }

        case 3:
            options = `
                <section class="se-group">
                    <h3>Рабочее пространство</h3>
                    <div class="se-rows">
                    ${seRow(
                    "personalization",
                    "Персонализация",
                    "Вид главного экрана и фон",
                    "layout-dashboard"
                )}

                ${seRow(
                    "statistics",
                    "Моя активность",
                    "История и количество запусков",
                    "chart-column"
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Управление данными</h3>
                    <div class="se-rows">
                    ${seRow(
                    "clear-recent",
                    "Очистить недавние",
                    "Удалить историю запусков",
                    "history"
                )}

                ${seRow(
                    "setup-again",
                    "Настроить заново",
                    "Повторить знакомство с DeckBox",
                    "sparkles"
                )}
                    </div>
                </section>
            `;
            break;

        case 4:
            options = `
                <section class="se-group">
                    <h3>Звуковые эффекты</h3>
                    <div class="se-rows">
                    ${toggle(
                    "sound",
                    "Звуки интерфейса",
                    "Мягкая обратная связь",
                    "volume-2"
                )}

                ${slider(
                    "soundVolume",
                    "Громкость эффектов",
                    "Не влияет на системную громкость",
                    "volume-1",
                    0,100
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Анимации</h3>
                    <div class="se-rows">
                    ${toggle(
                    "animations",
                    "Анимации",
                    "Плавное движение интерфейса",
                    "sparkles"
                )}

                ${slider(
                    "speed",
                    "Скорость переходов",
                    "100% — стандартная скорость",
                    "gauge",
                    50,150
                )}
                    </div>
                </section>
            `;
            break;

        case 5:
            options = `
                <section class="se-group">
                    <h3>Устройство</h3>
                    <div class="se-rows">
                    ${seRow(
                    "system",
                    "Об устройстве",
                    "Память, процессор и ядро",
                    "monitor"
                )}

                ${seRow(
                    "updates",
                    "Обновления",
                    "Проверка системных пакетов",
                    "refresh-cw"
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Дополнительно</h3>
                    <div class="se-rows">
                    ${seRow(
                    "fullscreen",
                    "Полноэкранный режим",
                    "Запросить полноэкранное отображение",
                    "maximize"
                )}

                
                ${seRow(
                    "developer",
                    "Центр разработчика",
                    "Информация о среде выполнения",
                    "code-xml"
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Питание</h3>
                    <div class="se-rows">
                    ${seRow(
                    "power",
                    "Питание",
                    "Выключение и перезагрузка",
                    "power"
                )}
                    </div>
                </section>
            `;
            break;

        case 6:
            // SETTINGS-021
            options = `
                <section class="se-group">
                    <h3>Загрузки игр</h3>
                    <div class="se-rows">
                    ${seRow(
                        "ds-source",
                        "Источник загрузок",
                        "Что делает кнопка «Скачать» в магазине",
                        "download",
                        esc(config.downloadSource === "steam" ? "Steam" : "Торрент")
                    )}

                    ${seRow(
                        "ds-links",
                        "Ссылки на раздачи",
                        "Свои magnet-ссылки, до 50",
                        "link",
                        String((config.torrentLinks || []).length)
                    )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Виджеты</h3>
                    <div class="se-rows">
                    ${toggle(
                    "showDownloads",
                    "Виджет загрузок",
                    "Состояние Transmission",
                    "download"
                )}

                ${toggle(
                    "showStorage",
                    "Виджет хранилища",
                    "Свободное место на диске",
                    "hard-drive"
                )}
                    </div>
                </section>
            `;
            break;

        case 7:
            options = `
                <section class="se-group">
                    <h3>Отдельные параметры</h3>
                    <div class="se-rows">
                    ${seRow(
                    "reset-theme",
                    "Сбросить оформление",
                    "Вернуть оформление Carbon",
                    "palette"
                )}

                ${seRow(
                    "reset-controls",
                    "Сбросить управление",
                    "Восстановить настройки контроллера",
                    "gamepad-2"
                )}
                    </div>
                </section>

                <section class="se-group">
                    <h3>Все настройки</h3>
                    <div class="se-rows">
                    ${seRow(
                    "reset",
                    "Полный сброс Deckbox",
                    "Личные файлы и игры не удаляются",
                    "rotate-ccw"
                )}
                    </div>
                </section>
            `;
            break;
    }
    // DECKBOX_FORM_SETTINGS_004

    const descriptions = [
        "Цветовая схема, геометрия и масштаб интерфейса",
        "Настройка геймпада и тактильной отдачи",
        "Цифровой маскот и системные события",
        "Компоновка и история активности",
        "Звуковые эффекты и характер переходов",
        "Устройство, обновления и системные функции",
        "Источник загрузок, ссылки на раздачи и виджеты",
        "Возврат параметров к исходным значениям"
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

    const homeNames = {
        living: "Главный экран",
        classic: "Классический",
        compact: "Компактный",
        cinema: "Кинематографичный"
    };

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
                label = config.mascot
                    ? deckMascotLabel("behavior")
                    : "Отображение отключено";
                value = "Мяво";
                artwork = mochi("db-mochi-preview");
                break;

            case 3:
                label = "Компоновка главного экрана";
                value = homeNames[config.homeStyle] || "Главный экран";
                artwork = `
                    <div class="se-layout" aria-hidden="true">
                        <i></i><i></i><i></i><i></i><i></i>
                    </div>
                `;
                break;

            case 4:
                label = "Громкость интерфейса";
                value = config.sound
                    ? `${config.soundVolume}%`
                    : "Без звука";
                artwork = meter(config.sound ? config.soundVolume : 0);
                break;

            case 5:
                label = "Системная оболочка";
                value = "Deckbox";
                artwork = heroIcon("monitor");
                break;

            case 6:
                label = "Источник загрузок";
                value = transmissionOnline
                    ? "Transmission работает"
                    : "Transmission не запущен";
                artwork = heroIcon("download");
                break;

            case 7:
                label = "Перед сбросом проверьте выбранный раздел";
                value = "Восстановление";
                artwork = heroIcon("rotate-ccw");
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

