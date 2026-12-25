/* en-07: экран «Подготавливаем DeckBox», загрузки Steam */
(function () {
  "use strict";
  if (!window.DeckI18n || !DeckI18n.add) return;

  var exact = {
    "Подготавливаем DeckBox": "Getting DeckBox ready",
    "Это займёт немного времени.": "This will take a moment.",
    "Определяем дистрибутив": "Detecting your distribution",
    "Проверяем Transmission и Steam": "Checking Transmission and Steam",
    "Проверяем обновления": "Checking for updates",
    "Устанавливаем недостающее": "Installing what is missing",
    "Готово": "Done",
    "Повторить": "Retry",
    "Не всё удалось, подробности ниже.": "Not everything worked, details below.",
    "Дистрибутив не поддерживается автоустановкой": "This distribution is not supported for automatic setup",
    "Всё на месте": "Everything is in place",
    "Не хватает:": "Missing:",
    "Проверка недоступна": "Check is not available",
    "Обновлений нет": "No updates",
    "Доступно обновлений:": "Updates available:",
    "Ничего не нужно": "Nothing to install",
    "Идёт установка. Это может занять несколько минут.": "Installing. This may take a few minutes.",
    "Нужно поставить вручную:": "Install manually:",
    "Часть нужно поставить вручную:": "Some items must be installed manually:",
    "Не найден pkexec (polkit)": "pkexec (polkit) was not found",
    "Не удалось установить:": "Could not install:",
    "Установка не удалась:": "Installation failed:",
    "Установлено:": "Installed:",
    "Неожиданная ошибка": "Unexpected error",
    "Steam не установлен": "Steam is not installed",
    "Steam не подключён": "Steam is not connected",
    "Steam закрыт, вход не выполнен": "Steam was closed, sign-in not completed",
    "Время ожидания входа истекло": "Sign-in timed out",
    "Подключение уже идёт": "Connection is already in progress",
    "Не удалось запустить Steam": "Could not start Steam",
    "Здесь появятся загрузки из магазина и Steam.": "Downloads from the store and Steam will appear here."
  };

  DeckI18n.add({ exact: exact, patterns: [] });
})();
