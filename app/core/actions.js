/* Действия */

async function action(value) {

    /* DECKBOX_AMBIENT_NATIVE_V2 */
    if (value === "ambient-native") {
        window.DeckEvolution?.ambient?.openSettings?.();
        return;
    }

    // DECKBOX_GENESIS_ACTION
    if (
        typeof value === "string" &&
        value.startsWith("gx:")
    ) {
        return window.DeckGenesis.handle(value);
    }


    if (!value || busy) return;

    lastInput = Date.now();

    const [name,arg] = value.split(":");

    feedback("select");

    if (name.startsWith("hm-")) {
        await window.DeckHome.handle(name, arg);
        return;
    }

    if (name.startsWith("tg-")) {
        window.DeckTogether.handle(name, arg);
        return;
    }
    // DECKBOX_STORE_UI_V1

    if (name.startsWith("ds-")) {
        window.DeckStore.handle(name, arg);
        return;
    }

    if (name.startsWith("di-")) {
        window.DeckInstall.handle(name, arg);
        return;
    }

    if (name === "store") {
        open("store");
        return;
    }

    switch(name) {
        
        case "favorites":
        case "statistics":
        case "personalization":
        case "developer":
        case "home":
        case "games":
        case "apps":
        case "downloads":
        case "settings":
        case "themes":
        case "system":
        case "updates":
            open(name);
            break;

        case "back":
            back();
            break;

        case "close":
            closeModal();
            break;

        case "island":
            island();
            break;

        case "nt-open":
            window.DeckNotice?.pick(arg); /* NOTICE-001 */
            break;

        case "notifications":
            notificationMenu();
            break;

        case "clear-notifications":
            window.DeckNotice?.clear();
            notifications = [];
            closeModal();
            break;

        case "power":
            powerMenu();
            break;

        case "confirm-power":
            confirmPower(arg);
            break;

        case "execute-power":
            if (!window.deck) {
                toast("Для управления питанием нужен Electron");
                break;
            }

            closeModal();
            await window.deck.power(arg);
            break;

        case "launch":
            closeModal();
            await launchApp(arg);
            break;

        case "recent": {
            const recent = config.recent[0];

            const found = apps.find(
                app => app.name === recent?.name
            );

            if (found) {
                await launchApp(found.id);
            } else {
                open("apps");
            }

            break;
        }

        case "reload-apps":
            appsLoaded = false;
            render();
            await loadApps();
            break;

        case "category":
            category = Number(arg);

            render(false);

            setFocus(categories.length);
            break;

        case "toggle":
            if (typeof config[arg] !== "boolean") break;

            config[arg] = !config[arg];

            save();
            applyTheme();

            render(false,true);
            break;

        case "slider":
            changeSlider(arg,1);
            break;

        
        case "theme": {
            const selectedTheme = Number(arg);

            if (selectedTheme >= 12) {
                const palette =
                    Object.values(extraPalettes)[selectedTheme-12];

                if (!palette) break;

                config.customHue = palette.hue;
                config.customSaturation = palette.saturation;
                config.customLightness = palette.lightness;
                config.customDark = palette.dark;
                config.theme = 11;
            } else {
                config.theme = selectedTheme;
            }


            save();
            applyTheme();
            render(false,true);

            
            notify("Оформление изменено");
            break;
        }

        case "custom-theme":
            config.theme = 11;

            save();
            applyTheme();
            open("custom-theme");
            break;

        case "save-theme":
            save();
            back();
            notify("Моя тема сохранена");
            break;

        case "random-theme":
            config.customHue =
                Math.round(Math.random()*360);

            config.customSaturation =
                15+Math.round(Math.random()*35);

            save();
            applyTheme();
            render(false,true);
            break;

        case "mascot-coat": {
            const name = deckMascotCycle("coat");
            render();
            notify("Цвет Мяво: " + name);
            break;
        }

        case "mascot-behavior": {
            const name = deckMascotCycle("behavior");
            render();
            notify("Поведение Мяво: " + name);
            break;
        }

        case "island-mode": {
            const modes = [
                "always","home","events","off"
            ];

            config.island = modes[
                (modes.indexOf(config.island)+1)%modes.length
            ];

            save();
            updateIsland();
            render(false,true);
            break;
        }

        case "test-vibration":
            if (!vibrate("test",true)) {
                toast("Вибрация недоступна или геймпад не подключён");
            } else {
                toast("Команда вибрации отправлена");
            }
            break;

        case "clear-recent":
            config.recent = [];

            save();
            notify("История очищена");
            break;

        case "fullscreen":
            await requestFullscreen();
            break;

        case "reset-theme":
            config.theme = 0;
            config.radius = defaults.radius;
            config.scale = defaults.scale;

            save();
            applyTheme();
            render(false,true);

            notify("Оформление восстановлено");
            break;

        case "reset-controls":
            for (const key of [
                "vibration",
                "vibrationPower",
                "moveVibration",
                "deadzone",
                "repeat"
            ]) {
                config[key] = defaults[key];
            }

            save();
            notify("Управление восстановлено");
            break;

        case "reset":
            modal(`
                <h2>Сбросить DeckBox?</h2>

                <p>
                    Настройки оболочки будут восстановлены.
                    Игры и личные файлы останутся на месте.
                </p>

                <div class="actions">
                    ${button("close","Отмена")}

                    ${button(
                        "confirm-reset",
                        "Сбросить",
                        "danger"
                    )}
                </div>
            `);
            break;

        case "confirm-reset":
            await resetSettings();
            break;

        case "setup-again":
            window.DeckGenesis.restart();
            config.configured = false;
            save();

            setupStep = 0;
            renderSetup();
            break;

        case "setup-next":
            if (setupStep === 0) {
                requestFullscreen();
            }

            nextSetup();
            break;

        case "display":
            config.displayMode = arg;

            config.scale =
                arg === "tv" ? 110 :
                arg === "portable" ? 95 : 100;

            applyTheme();
            nextSetup();
            break;

        case "preference":
            config.preference = arg;
            nextSetup();
            break;

        case "lang-toggle": /* I18N-024 */
            window.DeckI18n.toggle();
            break;

        case "tour-again":
            window.DeckTour?.start();
            break;

        case "setup-finish":
            config.configured = true;

            save();

            $("setup").classList.add("hidden");
            $("setup").innerHTML = "";

            historyStack = [];
            open("home",false);

            notify("Добро пожаловать в DeckBox!");
            if (window.DeckTour && !config.tourDone) window.DeckTour.start();
            break;

        case "add-magnet":
            magnetDialog();
            break;

        case "clipboard": {
            if (!window.deck) {
                toast("Необходим Electron");
                break;
            }

            const link = await window.deck.clipboardMagnet();

            if (!link) {
                toast("Magnet-ссылка не найдена");
                break;
            }

            if ($("magnet")) $("magnet").value = link;

            setFocus(1);
            break;
        }

        case "start-download":
            if (!window.deck) {
                toast("Необходим Electron");
                break;
            }

            await window.deck.addMagnet(
                withTrackers($("magnet").value.trim())
            );

            closeModal();
            notify("Загрузка добавлена");

            await syncDownloads();
            break;

        case "add-torrent-file":
            await torrentFileDialog();
            break;

        case "pick-torrent":
            await pickTorrent(arg);
            break;

        case "open-downloads-dir":
            try {
                await window.deck.openDownloadsDir();
            } catch {
                toast("Не удалось открыть папку");
            }
            break;

        case "refresh-downloads":
            await syncDownloads();
            break;

        case "torrent":
            torrentDialog(arg);
            break;

        case "pause":
        case "resume":
        case "remove":
            await window.deck.downloadAction(
                Number(arg),
                name
            );

            closeModal();
            await syncDownloads();
            break;

        case "check-updates": {
            if (!window.deck) {
                toast("Для проверки нужен Electron");
                break;
            }

            notify("Проверка Arch Linux и DeckBox…");

            const [archRes, appRes] = await Promise.allSettled([
                window.deck.checkUpdates(),
                                                               window.deck.checkAppUpdate
                                                               ? window.deck.checkAppUpdate()
                                                               : Promise.resolve(null)
            ]);

            if (archRes.status === "fulfilled") {
                updatePackages = archRes.value;
            } else {
                updatePackages = null;
                toast(archRes.reason?.message || "Ошибка проверки Arch Linux");
            }

            if (appRes.status === "fulfilled") {
                appUpdate = appRes.value;
            } else {
                appUpdate = {
                    current: "",
                    available: false,
                    error: appRes.reason?.message || "Ошибка проверки DeckBox"
                };
            }

            if (view === "updates") render();

            const archCount = Array.isArray(updatePackages) ? updatePackages.length : 0;
            const hasApp = Boolean(appUpdate?.available);

            if (hasApp && archCount) {
                notify(`DeckBox ${appUpdate.latest} и обновлений Arch: ${archCount}`);
            } else if (hasApp) {
                notify(`Доступна DeckBox ${appUpdate.latest}`);
            } else if (archCount) {
                notify(`Обновлений Arch: ${archCount}`);
            } else if (appUpdate?.error) {
                notify("DeckBox: " + appUpdate.error);
            } else {
                notify("Система и DeckBox актуальны");
            }
            break;
        }

        case "check-app-update": {
            if (!window.deck?.checkAppUpdate) {
                toast("Для проверки нужен Electron");
                break;
            }

            notify("Проверка DeckBox…");

            appUpdate = await window.deck.checkAppUpdate();

            if (view === "updates") render();

            notify(
                appUpdate.error
                ? "Ошибка: " + appUpdate.error
                : appUpdate.available
                ? `Доступна DeckBox ${appUpdate.latest}`
                : "DeckBox актуальна"
            );
            break;
        }

        case "install-updates":
            modal(`
                <h2>Обновить систему?</h2>

                <p>
                    Будет запущен pacman -Syu.
                    Для подтверждения может потребоваться
                    пароль администратора и клавиатура.
                </p>

                <div class="actions">
                    ${button("close","Отмена")}

                    ${button(
                        "confirm-updates",
                        "Продолжить",
                        "primary"
                    )}
                </div>
            `);
            break;

        case "confirm-updates": {
            closeModal();

            const result =
                await window.deck.installUpdates();

            updatePackages = null;

            if (view === "updates") render();

            notify(
                result
                    ? "Процесс обновления завершён"
                    : "Обновление отменено или произошла ошибка"
            );

            break;
        }

        
        case "open-keyboard":
            openKeyboard("search");
            break;

        case "favorite":
            toggleFavorite(arg);
            break;

        case "app-menu":
            applicationMenu(arg);
            break;

        case "app-remove":
            appRemoveDialog(arg);
            break;

        case "app-remove-yes":
            await appRemove(arg);
            break;

        case "home-style":
            cycleHomeStyle();
            break;

        case "app-shape":
            cycleShape("appShape");
            break;

        case "game-shape":
            cycleShape("gameShape");
            break;

        case "wallpaper":
            cycleWallpaper();
            break;

        case "focus-style":
            config.focusStyle =
                config.focusStyle === "outline"
                    ? "filled"
                    : "outline";

            save();
            applyVisualSettings();
            render(false,true);
            break;

        case "cc-slider":
            break;

        case "cc-quiet":
            if (deckCCQuiet(!deckCCQuiet())) {
                clearTimeout(islandTimer);
                transientMessage = "";
            }
            updateIsland();
            deckCCUpdate();
            break;

        case "cc-mic":
            try {
                const mic = await window.deck.ccMicToggle();
                if (deckCC.status) deckCC.status.mic = mic;
            } catch (error) {
                toast(error?.message || "Не удалось переключить микрофон");
            }
            deckCCUpdate();
            break;

        case "cc-mute": {
            if (!window.deck?.volume) {
                toast("Для управления звуком нужен Electron");
                break;
            }
            try {
                const r = await window.deck.volume("mute");
                deckCC.muted = r.muted;
                if (r.value != null) deckCC.volume = r.value;
                deckCC.pending.volume = Date.now();
            } catch {
                toast("Команда wpctl недоступна");
            }
            deckCCUpdate();
            break;
        }

        case "cc-net": {
            const net = deckCC.status?.network;
            if (net?.wifi != null && window.deck?.wifiToggle) {
                try {
                    const r = await window.deck.wifiToggle();
                    toast(r.state === "on" ? "Wi‑Fi включён" : "Wi‑Fi выключен");
                } catch (error) {
                    toast(error?.message || "Ошибка Wi‑Fi");
                }
                setTimeout(() => deckCCPoll(true), 800);
            } else {
                toast(net ? deckCCNetText(net) : "Нет данных о сети");
            }
            break;
        }

        case "cc-power":
            closeIsland();
            powerMenu();
            break;

        case "cc-wifi-toggle": {
            if (!window.deck?.wifiToggle) {
                toast("Управление Wi‑Fi недоступно");
                break;
            }
            try {
                const result = await window.deck.wifiToggle();
                window.__deckWifiState = result.state;
                toast(result.state === "on" ? "Wi‑Fi включён" : "Wi‑Fi выключен");
            } catch (error) {
                toast(error?.message || "Ошибка Wi‑Fi");
            }
            if (islandOpen) updateIslandCards();
            break;
        }

        case "cc-bt-toggle": {
            if (!window.deck?.bluetoothToggle) {
                toast("Управление Bluetooth недоступно");
                break;
            }
            try {
                const result = await window.deck.bluetoothToggle();
                if (deckCC.status) deckCC.status.bluetooth = result;
                toast(result.state === "on" ? "Bluetooth включён" : "Bluetooth выключен");
            } catch (error) {
                toast(error?.message || "Ошибка Bluetooth");
            }
            if (islandOpen) updateIslandCards();
            break;
        }

        case "cc-bright-down":
        case "cc-bright-up": {
            if (!window.deck?.brightness) {
                toast("Управление яркостью недоступно");
                break;
            }
            try {
                const direction = name === "cc-bright-down" ? "down" : "up";
                const result = await window.deck.brightness(direction);
                window.__deckBrightness = result.value;
                toast("Яркость: " + (result.value ?? "—") + "%");
            } catch (error) {
                toast(error?.message || "Ошибка яркости");
            }
            if (islandOpen) updateIslandCards();
            break;
        }

        case "cc-unavailable":
            deckCCExplain();
            break;

        case "cc-media-prev":
            deckPlayerCommand("previous");
            break;

        case "cc-media-toggle":
            deckPlayerCommand("toggle");
            break;

        case "cc-media-next":
            deckPlayerCommand("next");
            break;

        case "cc-check-updates": {
            if (!window.deck?.checkUpdates) {
                toast("Для проверки нужен Electron");
                break;
            }
            window.__deckUpdatesLabel = "Проверка…";
            if (islandOpen) updateIslandCards();
            notify("Проверка Arch Linux и DeckBox…");

            const [archRes, appRes] = await Promise.allSettled([
                window.deck.checkUpdates(),
                window.deck.checkAppUpdate
                    ? window.deck.checkAppUpdate()
                    : Promise.resolve(null)
            ]);

            if (archRes.status === "fulfilled") {
                updatePackages = archRes.value;
            } else {
                updatePackages = null;
                toast(archRes.reason?.message || "Ошибка проверки Arch Linux");
            }

            if (appRes.status === "fulfilled") {
                appUpdate = appRes.value;
            }

            const archCount = Array.isArray(updatePackages) ? updatePackages.length : 0;
            const hasApp = Boolean(appUpdate?.available);

            if (hasApp && archCount) {
                window.__deckUpdatesLabel = `Arch: ${archCount} · DeckBox!`;
                notify(`DeckBox ${appUpdate.latest} и обновлений Arch: ${archCount}`);
            } else if (hasApp) {
                window.__deckUpdatesLabel = `DeckBox ${appUpdate.latest}`;
                notify(`Доступна DeckBox ${appUpdate.latest}`);
            } else if (archCount) {
                window.__deckUpdatesLabel = `Arch: ${archCount}`;
                notify(`Обновлений Arch: ${archCount}`);
            } else if (appUpdate?.error) {
                window.__deckUpdatesLabel = "Ошибка DeckBox";
                notify("DeckBox: " + appUpdate.error);
            } else {
                window.__deckUpdatesLabel = "Актуально";
                notify("Система и DeckBox актуальны");
            }

            if (view === "updates") render();
            if (islandOpen) updateIslandCards();
            break;
        }

        case "volume":
            await changeSystemVolume(arg);
            break;

        case "dev-reload":
            if (developmentMode) {
                location.reload();
            }
            break;

        case "clear-statistics":
            config.launchHistory = [];
            config.launchCount = 0;

            save();
            render(false);

            notify("Статистика очищена");
            break;

        case "search-run":
            searchRun();
            break;
    }
}

async function requestFullscreen() {
    if (window.deck) {
        if (window.deck.fullscreen) {
            await window.deck.fullscreen();
        }

        return;
    }

    if (!document.fullscreenElement) {
        try {
            await document.documentElement.requestFullscreen();
        } catch {
            toast("Используй F11 или запусти Chromium в режиме kiosk");
        }
    }
}

