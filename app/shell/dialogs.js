/* Диалоги */

let modalFocus = 0;

function modal(html) {
    if (islandOpen) closeIsland();

    if ($("modal").classList.contains("hidden")) {
        modalFocus = focusIndex;
    }

    $("modalBody").innerHTML = html;
    $("modal").classList.remove("hidden");

    icons();
    setFocus(0);
}


function closeModal() {
    if (keyboardActive) closeKeyboard();

    if ($("modal").classList.contains("hidden")) return;

    $("modal").classList.add("hidden");
    $("modalBody").innerHTML = "";

    setFocus(modalFocus);
}

function powerMenu() {
    if (!config.configured || busy) return;

    modal(`
        <h2>Питание</h2>

        <p>Что будем делать?</p>

        <div class="modal-options">
            ${option("desktop-mode", "Настольный режим", "", "app-window")}
            ${option(
                "close","Вернуться","",
                "arrow-left"
            )}

            ${option(
                "confirm-power:sleep",
                "Спящий режим","",
                "moon"
            )}

            ${option(
                "confirm-power:reboot",
                "Перезагрузить","",
                "rotate-cw"
            )}

            ${option(
                "confirm-power:shutdown",
                "Выключить компьютер","",
                "power"
            )}

            ${option(
                "confirm-power:exit",
                "Выйти из DeckBox","",
                "log-out"
            )}
        </div>
    `);
}

function confirmPower(action) {
    const names = {
        sleep:"Перейти в спящий режим?",
        reboot:"Перезагрузить компьютер?",
        shutdown:"Выключить компьютер?",
        exit:"Закрыть DeckBox?"
    };

    modal(`
        <h2>${names[action]}</h2>

        <p>Сохрани работу в открытых приложениях.</p>

        <div class="actions">
            ${button("close","Отмена")}
            ${button(
                `execute-power:${action}`,
                "Подтвердить",
                "danger"
            )}
        </div>
    `);
}

function notificationMenu() {
    /* NOTICE-001 */
    if (window.DeckNotice && window.DeckNotice.center()) return;
    modal(`
        <h2>Уведомления</h2>

        ${notifications.length
            ? notifications.slice(0,5).map(item =>
                `<p class="ellipsis">${esc(item)}</p>`
            ).join("")
            : "<p>Мяво пока не нашёл ничего нового.</p>"}

        <div class="actions">
            ${button("close","Закрыть","primary")}
            ${button("clear-notifications","Очистить")}
        </div>
    `);
}

function search() {
    if (view === "store" && !islandOpen) {
        window.DeckStore.search();
        return;
    }

    if (!config.configured) return;

    modal(`
        <h2>Поиск приложений</h2>

        <input
            id="searchText"
            placeholder="Название приложения"
        >

        <div id="searchResults"></div>

        <div class="actions">
            
            ${button("open-keyboard","Клавиатура")}
            ${button("search-run","Найти","primary")}
            ${button("close","Назад")}
        </div>
    `);

    
    if (currentPad !== null) {
        openKeyboard("search");
    } else {
        $("searchText").focus();
    }

}

function searchRun() {
    const query = $("searchText").value
        .trim()
        .toLowerCase();

    const results = apps.filter(
        app => app.name.toLowerCase().includes(query)
    ).slice(0,4);

    $("searchResults").innerHTML = `
        <div class="modal-options" style="margin-bottom:1rem">
            ${results.length
                ? results.map(app =>
                    option(
                        `launch:${app.id}`,
                        app.name,
                        "",
                        app.game ? "gamepad-2" : "app-window"
                    )
                ).join("")
                : "<p>Ничего не найдено</p>"}
        </div>
    `;

    icons();
    setFocus(0);
}

