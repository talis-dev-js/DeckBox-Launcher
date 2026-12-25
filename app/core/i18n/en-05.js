/* en-05: экран «Подготавливаем» в мастере настройки */
(function () {
  "use strict";
  if (!window.DeckI18n || !DeckI18n.add) return;

  var exact = {
    "Подготавливаем": "Getting ready",
    "Смотрим, что уже есть в системе.": "Checking what is already on your system.",
    "Проверяем…": "Checking…",
    "Пропустить": "Skip",
    "Проверить снова": "Check again",
    "Система:": "System:",
    "Дистрибутив не определён": "Distribution not detected",
    "Установлено": "Installed",
    "Устанавливаем…": "Installing…",
    "Вручную": "Manual",
    "Установить": "Install",
    "Не сейчас": "Not now",
    "Подтвердите установку": "Confirm installation",
    "Система запросит пароль администратора.": "The system will ask for the administrator password.",
    "Подтвердите пароль в окне системы. Это может занять несколько минут.": "Enter your password in the system window. This may take a few minutes.",
    "Не удалось проверить систему": "Could not check the system",
    "Установка не удалась": "Installation failed",
    "Установка уже идёт": "An installation is already running",
    "Загрузка торрентов": "Torrent downloads",
    "Игры Steam": "Steam games",
    "Авторизация отклонена": "Authorization denied",
    "Не удалось запросить пароль (нет polkit-агента)": "Could not ask for a password (no polkit agent)",
    "Пакет установлен, но программа не найдена": "The package is installed, but the program was not found",
    "Неизвестная программа": "Unknown program",
    "Включите репозиторий multilib в /etc/pacman.conf и выполните sudo pacman -Syu.": "Enable the multilib repository in /etc/pacman.conf and run sudo pacman -Syu.",
    "Не найден pkexec (polkit). Установите Steam вручную.": "pkexec (polkit) was not found. Install Steam manually.",
    "Не найден pkexec (polkit). Установите Transmission вручную.": "pkexec (polkit) was not found. Install Transmission manually.",
    "Не удалось определить видеокарту. Установите Steam и 32-битный Vulkan-драйвер вручную.": "Could not detect the graphics card. Install Steam and the 32-bit Vulkan driver manually.",
    "Для вашего дистрибутива установите Steam вручную из репозитория.": "For your distribution, install Steam manually from the repository.",
    "Для вашего дистрибутива установите Transmission вручную из репозитория.": "For your distribution, install Transmission manually from the repository.",
    "Дистрибутив не поддерживается для автоустановки. Установите Steam вручную.": "This distribution is not supported for automatic install. Install Steam manually.",
    "Дистрибутив не поддерживается для автоустановки. Установите Transmission вручную.": "This distribution is not supported for automatic install. Install Transmission manually."
  };

  DeckI18n.add({ exact: exact, patterns: [] });
})();
