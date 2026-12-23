/* Информация о системе */

function systemPage() {
    if (!device) {
        return empty(
            "monitor",
            "Системная информация недоступна",
            "Запусти DeckBox через Electron.",
            button("back","Назад","primary")
        );
    }

    return `
        ${heading("Об устройстве","DeckBox")}

        <div class="option-list" style="flex:1">

            ${option(
                "noop",
                "Процессор",
                device.cpu,
                "cpu",
                "CPU"
            )}

            ${option(
                "noop",
                "Память",
                `${bytes(device.freeMemory)} свободно`,
                "memory-stick",
                bytes(device.memory)
            )}

            ${option(
                "noop",
                "Хранилище",
                `${bytes(device.diskFree)} свободно`,
                "hard-drive",
                bytes(device.diskTotal)
            )}

            ${option(
                "noop",
                "Ядро Linux",
                device.kernel,
                "terminal",
                "Linux"
            )}

            ${option(
                "noop",
                "Оболочка",
                "DeckBox 0.0.1",
                "monitor",
                "Beta"
            )}

            ${option(
                "noop",
                "Маскот",
                "Mewo из игры OMORI © OMOCAT",
                "cat",
                "Mewo"
            )}

        </div>
    `;
}

async function loadSystem() {
    if (!window.deck) return;

    try {
        device = await window.deck.systemInfo();

        if (device.battery !== null) {
            $("batteryStatus").textContent =
                `${device.battery}%`;
        }

        updateWidgets();
    } catch {}
}

/* Обновления */

function appUpdateBlock() {
    if (!appUpdate) return "";

    const safe = s => String(s ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);

    if (appUpdate.error) {
        return `
        <div class="card" style="margin-bottom:16px;padding:16px;">
        <strong>DeckBox ${safe(appUpdate.current)}</strong>
        <p style="margin:6px 0 0;opacity:.8;">
        Не удалось проверить обновления приложения: ${safe(appUpdate.error)}
        </p>
        </div>
        `;
    }

    if (!appUpdate.available) {
        return `
        <div class="card" style="margin-bottom:16px;padding:16px;">
        <strong>DeckBox ${safe(appUpdate.current)} — актуальна</strong>
        </div>
        `;
    }

    return `
    <div class="card" style="margin-bottom:16px;padding:16px;">
    <strong>Доступна DeckBox ${safe(appUpdate.latest)}</strong>
    <p style="margin:6px 0 0;opacity:.85;">
    Текущая версия: ${safe(appUpdate.current)}
    ${appUpdate.date ? " · " + safe(appUpdate.date) : ""}
    </p>
    ${appUpdate.changelog ? `<p style="margin:8px 0 0;">${safe(appUpdate.changelog)}</p>` : ""}
    ${appUpdate.downloadUrl ? `<p style="margin:8px 0 0;word-break:break-all;opacity:.8;">${safe(appUpdate.downloadUrl)}</p>` : ""}
    </div>
    `;
}

function updatesPage() {
    if (updatePackages === null) {
        return `
        ${heading("Обновления", "Arch Linux и DeckBox")}
        ${appUpdateBlock()}

        ${empty(
            "refresh-cw",
            "Проверим обновления?",
            "Проверка пакетов Arch Linux и версии DeckUi.",
            button(
                "check-updates",
                "Проверить обновления",
                "primary"
            )
        )}
        `;
    }

    if (!updatePackages.length) {
        return `
        ${heading("Обновления", "Arch Linux и DeckBox")}
        ${appUpdateBlock()}

        ${empty(
            "circle-check",
            "Arch Linux актуальна",
            "Доступных обновлений пакетов не найдено.",
            button("check-updates", "Проверить снова")
        )}
        `;
    }

    const visible = paginate(updatePackages, 5);

    return `
    ${appUpdateBlock()}
    <div class="page-heading">
            <h1>Обновления: ${updatePackages.length}</h1>

            ${button(
                "install-updates",
                "Установить",
                "primary"
            )}
        </div>

        <div class="option-list" style="flex:1">
            ${visible.map(item =>
                option(
                    "noop",
                    item,
                    "",
                    "package",
                    icon("arrow-up")
                )
            ).join("")}
        </div>
    `;
}

