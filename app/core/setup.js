/* Первоначальная настройка */

function choice(action,title,iconName,selected=false) {
    return `
        <button
            class="choice ${selected ? "chosen" : ""}"
            data-action="${action}"
        >
            ${icon(iconName)}
            <span>${title}</span>
        </button>
    `;
}


// DECKBOX_GENESIS_NATIVE_V1

function renderSetup(index = 0) {
    return window.DeckGenesis.render(index);
}

function nextSetup() {
    return window.DeckGenesis.next();
}

async function resetSettings() {
    busy = true;

    closeModal();
    closeIsland();

    $("setup").classList.remove("hidden");

    $("setup").innerHTML = `
        <div class="reset-box">
            ${mochi()}

            <h1>Наводим порядок</h1>

            <p id="resetText">
                Мяво собирает настройки…
            </p>

            <div class="progress">
                <div id="resetProgress"
                    style="width:0%">
                </div>
            </div>
        </div>
    `;

    const stages = [
        [20,"Возвращаем оформление…"],
        [45,"Восстанавливаем управление…"],
        [70,"Обновляем конфигурацию…"],
        [90,"Подготавливаем первый запуск…"],
        [100,"Всё готово!"]
    ];

    for (const [percent,text] of stages) {
        await sleep(520);

        $("resetText").textContent = text;

        $("resetProgress").style.width =
            `${percent}%`;

        if (percent === 70) {
            config = {
                ...defaults,
                recent:[]
            };

            localStorage.removeItem(storageKey);

            notifications = [];
            historyStack = [];

            view = "home";
            category = 0;
            page = 0;

            applyTheme();
        }
    }

    await sleep(650);

    window.DeckGenesis.restart();
    setupStep = 0;
    busy = false;

    renderSetup();
}

