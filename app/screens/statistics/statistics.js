function statisticsPage() {
    const history = config.launchHistory || [];

    const visible = paginate(history,4);

    return `
        ${heading("Моя активность","DeckBox")}

        <div class="stats-summary">

            <div>
                <span>Всего запусков</span>
                <strong>${config.launchCount || 0}</strong>
            </div>

            <div>
                <span>Избранное</span>

                <strong>
                    ${(config.favoriteApps || []).length}
                </strong>
            </div>

            <div>
                <span>Установлено</span>
                <strong>${apps.length}</strong>
            </div>

        </div>

        <div class="history-grid">

            ${visible.map(item =>
                option(
                    "noop",
                    item.name,
                    new Date(item.date).toLocaleString("ru-RU"),
                    "history",
                    icon("check")
                )
            ).join("")}

            ${!visible.length
                ? `
                    <div class="empty">
                        <p>История запусков пока пуста</p>
                    </div>
                `
                : ""}

        </div>

        <div class="actions">
            ${button("achievements","Достижения")}
            ${button(
                "clear-statistics",
                "Очистить статистику"
            )}

            ${button("back","Назад")}
        </div>
    `;
}

// Громкость PipeWire

async function changeSystemVolume(direction) {
    if (!window.deck?.volume) {
        toast("Для управления PipeWire необходим Electron");
        return;
    }

    try {
        const result = await window.deck.volume(direction);

        toast(
            result.muted
                ? "Звук отключён"
                : `Громкость: ${result.value ?? "—"}%`
        );
    } catch {
        toast("Команда wpctl недоступна");
    }
}

// Режим разработчика

