function developerPage() {
    return `
        ${heading(
            "Центр разработчика",
            developmentMode ? "DEV MODE" : "CONSOLE MODE"
        )}

        <div class="option-list" style="flex:1">

            ${option(
                "noop",
                "Версия интерфейса",
                "Living Room",
                "code-xml",
                "0.3.0"
            )}

            ${option(
                "noop",
                "Среда выполнения",
                runtimeDetails
                    ? `Chromium ${runtimeDetails.chromium}`
                    : "Браузерный режим",
                "cpu",
                runtimeDetails
                    ? `Electron ${runtimeDetails.electron}`
                    : "Chromium"
            )}

            ${option(
                "noop",
                "Разрешение",
                "Размер окна интерфейса",
                "monitor",
                `${innerWidth} × ${innerHeight}`
            )}

            ${option(
                "noop",
                "Контроллер",
                currentPad !== null
                    ? navigator.getGamepads()[currentPad]?.id || "Gamepad"
                    : "Не подключён",
                "gamepad-2",
                currentPad !== null ? "ONLINE" : "OFFLINE"
            )}

            ${developmentMode
                ? toggle(
                    "showDevInfo",
                    "Диагностическая панель",
                    "Размер окна, FPS и состояние интерфейса",
                    "activity"
                )
                : option(
                    "noop",
                    "Режим разработки выключен",
                    "Для включения используй npm run dev",
                    "lock",
                    "OFF"
                )}

            ${developmentMode
                ? option(
                    "dev-reload",
                    "Перезагрузить интерфейс",
                    "Повторная загрузка приложения",
                    "refresh-cw"
                )
                : option(
                    "back",
                    "Вернуться",
                    "",
                    "arrow-left"
                )}

        </div>
    `;
}

let devFrames = 0;
let devFPS = 0;
let devStart = performance.now();

function countFrames(timestamp) {
    devFrames++;

    if (timestamp-devStart >= 1000) {
        devFPS = Math.round(
            devFrames*1000/(timestamp-devStart)
        );

        devFrames = 0;
        devStart = timestamp;
    }

    requestAnimationFrame(countFrames);
}

function updateDevOverlay() {
    if (!developmentMode) return;

    const element = $("devOverlay");

    if (!element || !config.showDevInfo) return;

    element.textContent =
        `DEV · ${devFPS} FPS · ` +
        `${innerWidth}×${innerHeight} · ` +
        `${view} · ` +
        `Focus ${focusIndex} · ` +
        `Page ${page+1}/${pageCount}`;
}

if (developmentMode) {
    requestAnimationFrame(countFrames);
}

if (window.deck?.runtimeInfo) {
    window.deck.runtimeInfo().then(result => {
        runtimeDetails = result;
    }).catch(() => {});
}

// Экранная клавиатура

