/* en-03: строки после редизайна 026-038 */
(function () {
  "use strict";
  if (!window.DeckI18n || !DeckI18n.add) return;

  var exact = {
    "Маскот": "Mascot",
    "Mewo из игры OMORI © OMOCAT": "Mewo from OMORI © OMOCAT",
    "Своя тема": "Custom theme",
    "Настроим DeckBox за минуту.": "Let's set up DeckBox in a minute.",
    "Начать": "Start",
    "Как будешь играть?": "How will you play?",
    "Выбери основное устройство.": "Pick your main device.",
    "Телевизор": "TV",
    "Монитор": "Monitor",
    "Портатив": "Handheld",
    "Играю с дивана": "Playing from the couch",
    "Сижу за столом": "Sitting at a desk",
    "Небольшой экран": "Small screen",
    "Геймпад подключён": "Gamepad connected",
    "Геймпад не найден": "Gamepad not found",
    "Можно управлять с клавиатуры": "You can use the keyboard",
    "Продолжить": "Continue",
    "Проверить вибрацию": "Test vibration",
    "Выбери настроение": "Pick your mood",
    "Переключай темы, окно меняется сразу.": "Switch themes, the window changes instantly.",
    "Это Мяво": "This is Mewo",
    "Живёт в динамическом острове.": "Lives in the dynamic island.",
    "Расцветка": "Coat",
    "Поведение": "Behavior",
    "Помощник в динамическом острове": "Helper in the dynamic island",
    "Всё готово": "All set",
    "Устраивайся поудобнее.": "Make yourself comfortable.",
    "Тема": "Theme",
    "Устройство": "Device",
    "Отключён": "Off",
    "На главный экран": "To the home screen",
    "Назад": "Back",
    "Ⓐ Выбрать": "Ⓐ Select",
    "Ⓑ Назад": "Ⓑ Back",
    "Добро пожаловать": "Welcome",
    "Arch и DeckBox": "Arch and DeckBox",
    "PipeWire недоступен": "PipeWire unavailable",
    "Transmission работает": "Transmission is running",
    "Активность маскота": "Mascot activity",
    "Аудиовыход по умолчанию": "Default audio output",
    "Быстрое меню Deckbox": "Deckbox quick menu",
    "Вернуть оформление Carbon": "Restore the Carbon look",
    "Видеосервис": "Video service",
    "Включён · DeckBox": "On · DeckBox",
    "Все приложения": "All apps",
    "Добавь Magnet-ссылку для начала загрузки.": "Add a magnet link to start downloading.",
    "Игры, добавленные через магазин DeckBox, появятся здесь.": "Games added through the DeckBox store will appear here.",
    "Личные файлы и игры не удаляются": "Personal files and games are not deleted",
    "Магазин": "Store",
    "Открыть DeckStore": "Open DeckStore",
    "В DeckStore": "In DeckStore",
    "Микрофон": "Microphone",
    "Мяво": "Mewo",
    "Моя активность": "My activity",
    "Мягкая обратная связь": "Soft feedback",
    "Нагрузка": "Load",
    "Нажмите любую кнопку, чтобы вернуться": "Press any button to go back",
    "Настроить": "Set up",
    "Настроить заново": "Set up again",
    "Настройка геймпада и тактильной отдачи": "Gamepad and haptic feedback settings",
    "Настройки": "Settings",
    "Не беспокоить": "Do not disturb",
    "Не влияет на системную громкость": "Does not affect system volume",
    "Не обнаружен": "Not detected",
    "Нет активных загрузок": "No active downloads",
    "Нет данных": "No data",
    "Нет доступного входа": "No input available",
    "Нет доступной подсветки": "No backlight available",
    "Об устройстве": "About device",
    "Обновить": "Refresh",
    "Обновить библиотеку": "Refresh library",
    "Обновления": "Updates",
    "Окрас маскота": "Mascot color",
    "Основная навигация": "Main navigation",
    "Остров": "Island",
    "Отдельные параметры": "Individual settings",
    "Открыть остров": "Open island",
    "Открыть центр управления": "Open control center",
    "Очередь пуста": "Queue is empty",
    "Очистить недавние": "Clear recents",
    "Память": "Memory",
    "Память, процессор и ядро": "Memory, processor and kernel",
    "Перед сбросом проверьте выбранный раздел": "Check the selected section before resetting",
    "Питание": "Power",
    "Плавное движение интерфейса": "Smooth interface motion",
    "Поведение Мяво": "Mewo behavior",
    "Повторить знакомство с DeckBox": "Repeat the DeckBox intro",
    "Подкачка": "Swap",
    "Подключение": "Connection",
    "Подробнее": "Details",
    "Подсказки управления": "Control hints",
    "Поиск": "Search",
    "Поиск игр": "Search games",
    "Показывать Мяво": "Show Mewo",
    "Полноэкранный режим": "Fullscreen mode",
    "Полный сброс Deckbox": "Full Deckbox reset",
    "Популярное сейчас": "Popular now",
    "Последние события": "Recent events",
    "Приложения": "Apps",
    "Проверка системных пакетов": "System package check",
    "Процессор": "Processor",
    "Рабочее пространство": "Workspace",
    "Рекомендуем": "Recommended",
    "Сбросить оформление": "Reset appearance",
    "Сбросить управление": "Reset controls",
    "Свернуть остров": "Collapse island",
    "Свободное место на диске": "Free disk space",
    "Свои magnet-ссылки, до 50": "Your own magnet links, up to 50",
    "Сеть ↑": "Network ↑",
    "Сеть ↓": "Network ↓",
    "Системная оболочка": "System shell",
    "Системные события": "System events",
    "Скидки и новинки": "Deals and new releases",
    "Скоро выйдут": "Coming soon",
    "Скорость переходов": "Transition speed",
    "Смотри любимые видео, музыкальные клипы и прямые трансляции.": "Watch your favorite videos, music clips and live streams.",
    "Сон, перезагрузка": "Sleep, restart",
    "Состояние Transmission": "Transmission status",
    "Специальные предложения": "Special offers",
    "Ссылки на раздачи": "Torrent links",
    "Тактильная отдача": "Haptic feedback",
    "Текущая тема": "Current theme",
    "Торрент": "Torrent",
    "Уведомления": "Notifications",
    "Удалить историю запусков": "Delete launch history",
    "Управление данными": "Data management",
    "Устройство": "Device",
    "Устройство, обновления и системные функции": "Device, updates and system features",
    "Хранилище": "Storage",
    "Цвет Мяво": "Mewo color",
    "Цветовая схема, геометрия и масштаб интерфейса": "Color scheme, geometry and interface scale",
    "Центр разработчика": "Developer center",
    "Центр управления": "Control center",
    "Цифровой маскот и системные события": "Digital mascot and system events",
    "Что делает кнопка «Скачать» в магазине": "What the Download button does in the store",
    "Яркость": "Brightness"
  };

  var N = "[\\d.,]+";
  var patterns = [
    [/^(\d+) КБ\/с$/, "$1 KB/s"],
    [/^(\d+) установлено · X — меню$/, "$1 installed · X — menu"],
    [/^(\d+) установлено$/, "$1 installed"],
    [/^(\d+) игр$/, "$1 games"],
    [/^(\d+)% — стандартная скорость$/, "$1% — standard speed"],
    [new RegExp("^(" + N + ") ГБ свободно из (" + N + ") ГБ$"), "$1 GB free of $2 GB"],
    [new RegExp("^(" + N + ") ГБ свободно$"), "$1 GB free"],
    [new RegExp("^(" + N + ") ГБ из (" + N + ") ГБ$"), "$1 GB of $2 GB"],
    [new RegExp("^(" + N + ") МБ из (" + N + ") ГБ$"), "$1 MB of $2 GB"],
    [new RegExp("^(" + N + ") МБ из (" + N + ") МБ$"), "$1 MB of $2 MB"],
    [new RegExp("^Из (" + N + ") ГБ$"), "Of $1 GB"],
    [/^(\d+) ч (\d+) мин$/, "$1 h $2 min"],
    [/^(\d+) мин$/, "$1 min"],
    [/^(\d+) из ([\d\s\u00a0\u202f]+)$/, "$1 of $2"],
    [/^(\d+) потоков · (\d+)°C · (.+)$/, "$1 threads · $2°C · $3"],
    [/^(\d+) потоков · (.+)$/, "$1 threads · $2"]
  ];

  var WD = [
    ["понедельник", "Monday", "пн", "Mon"], ["вторник", "Tuesday", "вт", "Tue"],
    ["среда", "Wednesday", "ср", "Wed"], ["четверг", "Thursday", "чт", "Thu"],
    ["пятница", "Friday", "пт", "Fri"], ["суббота", "Saturday", "сб", "Sat"],
    ["воскресенье", "Sunday", "вс", "Sun"]
  ];
  var MO = [
    ["января", "January", "янв.", "Jan"], ["февраля", "February", "февр.", "Feb"],
    ["марта", "March", "мар.", "Mar"], ["апреля", "April", "апр.", "Apr"],
    ["мая", "May", "мая", "May"], ["июня", "June", "июн.", "Jun"],
    ["июля", "July", "июл.", "Jul"], ["августа", "August", "авг.", "Aug"],
    ["сентября", "September", "сент.", "Sep"], ["октября", "October", "окт.", "Oct"],
    ["ноября", "November", "нояб.", "Nov"], ["декабря", "December", "дек.", "Dec"]
  ];
  var GR = [
    ["Доброе утро", "Good morning"], ["Добрый день", "Good afternoon"],
    ["Добрый вечер", "Good evening"], ["Доброй ночи", "Good night"]
  ];

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  WD.forEach(function (w) {
    MO.forEach(function (m) {
      var long = esc(w[0]) + ", (\\d+) " + esc(m[0]);
      patterns.push([new RegExp("^" + long + "$"), w[1] + ", " + m[1] + " $1"]);
      patterns.push([new RegExp("^" + esc(w[2]) + ", (\\d+) " + esc(m[2]) + "$"), w[3] + ", " + m[3] + " $1"]);
      GR.forEach(function (g) {
        patterns.push([new RegExp("^" + esc(g[0]) + " · " + long + "$"), g[1] + " · " + w[1] + ", " + m[1] + " $1"]);
      });
    });
  });

  DeckI18n.add({ exact: exact, patterns: patterns });
})();
