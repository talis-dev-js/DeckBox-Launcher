/* en-06: экран «Загрузки», график и статистика */
(function () {
  "use strict";
  if (!window.DeckI18n || !DeckI18n.add) return;

  var exact = {
    "Скачивание": "Download",
    "Отдача": "Upload",
    "Скачано": "Downloaded",
    "Отдано": "Uploaded",
    "Активно": "Active",
    "Пиры": "Peers",
    "Рейтинг": "Ratio",
    "2 мин": "2 min",
    "Transmission не установлен": "Transmission is not installed",
    "Для загрузок нужен Transmission. Установите его командой:": "Downloads need Transmission. Install it with this command:",
    "Установите Transmission из репозитория вашего дистрибутива.": "Install Transmission from your distribution repository.",
    "Transmission установлен, но не отвечает на 127.0.0.1:9091. Перезапустите DeckBox. Если не помогло, проверьте, не занят ли порт другим торрент-демоном.": "Transmission is installed but does not answer on 127.0.0.1:9091. Restart DeckBox. If that does not help, check whether another torrent daemon is using the port."
  };

  DeckI18n.add({ exact: exact, patterns: [] });
})();
