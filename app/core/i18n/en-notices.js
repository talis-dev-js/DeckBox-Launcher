/* NOTICE-001 · английский перевод уведомлений */
(function () {
    const data = {
        exact: {
            "Очистить всё": "Clear all",
            "Вчера": "Yesterday",
            "Показаны последние 8": "Showing the last 8"
        },
        patterns: []
    };

    if (window.DeckI18n && window.DeckI18n.add) window.DeckI18n.add(data);
})();

DeckI18n.add({
    exact: {
        "только что": "just now",
        "мин": "min",
        "ч": "h",
        "Тишина": "All quiet",
        "Новых уведомлений нет": "No new notifications",
        "Уведомления": "Notifications",
        "Открыть": "Open",
        "Удалить": "Delete",
        "Очистить": "Clear",
        "Закрыть": "Close"
    },
    patterns: []
});
