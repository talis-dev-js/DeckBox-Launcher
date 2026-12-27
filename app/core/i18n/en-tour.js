/* TOUR-001 · английский перевод экскурсии (Mochi = Мяво) */
(function () {
    const data = {
        exact: {
            "Привет, я Мяво!": "Hi, I am Mochi!",
            "Сейчас быстро покажу, что где находится. Это займёт меньше минуты.": "I will quickly show you where everything is. It takes less than a minute.",
            "Остров": "Island",
            "Здесь уведомления, звук, сеть и питание. Он открывается клавишей Home или кнопкой ⌂ в подсказках внизу.": "Notifications, sound, network and power live here. Open it with the Home key or the ⌂ button in the hints below.",
            "Состояние": "Status",
            "Заряд батареи, сеть и подключённые геймпады. Если играет несколько человек, здесь загорятся точки.": "Battery level, network and connected gamepads. When several people play, dots light up here.",
            "Разделы": "Sections",
            "Главная, DeckStore, Библиотека, Приложения, Загрузки и Настройки. Переключай их кнопками LB и RB или клавишей E.": "Home, DeckStore, Library, Apps, Downloads and Settings. Switch between them with LB and RB or the E key.",
            "Главный экран": "Home screen",
            "Двигайся крестовиной или стрелками. A открывает игру, X показывает действия, Y включает поиск.": "Move with the D-pad or arrow keys. A opens a game, X shows actions, Y starts a search.",
            "Подсказки": "Hints",
            "Внизу всегда видно, что делает каждая кнопка в том месте, где ты находишься.": "The bottom bar always shows what each button does where you are right now.",
            "Выход": "Exit",
            "Чтобы выйти из DeckBox, удерживай Start + Select или нажми Ctrl+Q. Кнопка B из приложения не выходит. Экскурсию можно повторить в Настройках.": "To quit DeckBox, hold Start + Select or press Ctrl+Q. The B button never quits from an app. You can replay this tour in Settings.",
            "Назад": "Back",
            "Пропустить": "Skip",
            "Дальше": "Next",
            "Готово": "Done",
            "Экскурсия": "Tour",
            "Мяво покажет, что где находится": "Mochi shows what is where"
        },
        patterns: []
    };

    if (window.DeckI18n && window.DeckI18n.add) window.DeckI18n.add(data);
})();
