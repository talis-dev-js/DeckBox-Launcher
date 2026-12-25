/* en-04: установка .deckapp из файла */
(function () {
  "use strict";
  if (!window.DeckI18n || !DeckI18n.add) return;

  var exact = {
    "Установить из файла": "Install from file",
    "Установка из файла": "Install from file",
    "Ищу файлы…": "Looking for files…",
    "Файлы .deckapp не найдены.": "No .deckapp files found.",
    "Положите файл в «Загрузки» или на флешку и нажмите «Обновить».": "Put the file in Downloads or on a USB drive and press Update.",
    "Выберите файл": "Choose a file",
    "Проверка файла": "Checking file",
    "Читаю пакет…": "Reading package…",
    "Файл не подходит": "This file cannot be used",
    "Не удалось прочитать файл": "Could not read the file",
    "Не удалось установить": "Installation failed",
    "Ошибка установки": "Installation error",
    "Установлено": "Installed",
    "Установить": "Install",
    "Переустановить": "Reinstall",
    "Обновить": "Update",
    "Назад": "Back",
    "Отмена": "Cancel",
    "Закрыть": "Close",
    "Автор": "Author",
    "Версия": "Version",
    "Сейчас установлено": "Currently installed",
    "Доступ в интернет": "Internet access",
    "Без доступа к интернету": "No internet access",
    "Это обёртка над сайтом.": "This is a wrapper around a website.",
    "Внимание: это приложение другого автора. Оно заменит установленное и получит его данные входа.": "Warning: this app is by a different author. It will replace the installed one and get its sign-in data.",
    "Приложение не проверено магазином DeckBox. Устанавливайте только то, чему доверяете.": "This app has not been verified by the DeckBox store. Install only what you trust.",
    "Нужен запуск в Electron": "Electron is required"
  };

  DeckI18n.add({ exact: exact, patterns: [] });
})();
