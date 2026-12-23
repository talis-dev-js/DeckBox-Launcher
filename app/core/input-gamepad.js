/* Геймпад */

let guideDown = 0;
let guideLongPress = false;

function pollGamepad() {
    if (window.deckMediaActive) {
        requestAnimationFrame(pollGamepad);
        return;
    }

    if (window.deckMediaBlockInput) {
        const pads = Array.from(
            navigator.getGamepads?.() || []
        );

        const active = pads.some(
            pad => pad?.buttons.some(button => button.pressed)
        );

        if (!active) {
            window.deckMediaBlockInput = false;
            previousButtons = [];
            held = "";
        }

        requestAnimationFrame(pollGamepad);
        return;
    }




    const pads = Array.from(
        navigator.getGamepads?.() || []
    );

    
    /* DECKBOX_AMBIENT_NATIVE_V2 — input gate */

    if (
        window.DeckEvolution?.ambient?.consumePads?.(pads)
    ) {
        previousButtons = [];
        held = "";

        requestAnimationFrame(pollGamepad);
        return;
    }

    const pad = pads.find(item => item?.connected);

    
    if (
        pad &&
        document.hasFocus() &&
        !busy
    ) {
        if (currentPad !== pad.index) {
            currentPad = pad.index;

            previousButtons = [];

            $("inputMode").textContent =
                "Геймпад подключён";

            $("gamepadStatus").style.opacity = "1";

            if (config.configured) {
                notify("Геймпад подключён");
            }
        }

        const pressed = index =>
            Boolean(pad.buttons[index]?.pressed);

        const triggered = index =>
            pressed(index) && !previousButtons[index];

        const threshold = config.deadzone / 100;

        const x = pad.axes[0] || 0;
        const y = pad.axes[1] || 0;

        let direction = "";

        if (pressed(12)) direction = "up";
        else if (pressed(13)) direction = "down";
        else if (pressed(14)) direction = "left";
        else if (pressed(15)) direction = "right";

        else if (Math.max(Math.abs(x),Math.abs(y)) > threshold) {
            direction = Math.abs(x) > Math.abs(y)
                ? x > 0 ? "right" : "left"
                : y > 0 ? "down" : "up";
        }

        const now = performance.now();

        if (
            window.LivingHome.active() &&
            !keyboardActive &&
            getRoot() === $("content")
        ) {
            const root = $("lhRoot");

            const axis = pad.axes[3] || 0;

            if (root && Math.abs(axis) > .25) {
                const elapsed = Math.min(
                    40,
                    now - (window.lhLastScroll || now)
                );

                root.scrollTop += axis * elapsed * 1.1;
                lastInput = Date.now();
            }

            window.lhLastScroll = now;
        }

        if (
            view === "store" &&
            !keyboardActive &&
            getRoot() === $("content")
        ) {
            const scroll = document.querySelector(
                ".st-page .st-scroll"
            );

            const axis = pad.axes[3] || 0;

            if (
                scroll &&
                Math.abs(axis) > Math.max(.20, threshold)
            ) {
                const elapsed = Math.min(
                    40,
                    now - (window.deckStoreScrollTime || now)
                );

                scroll.scrollTop += axis * elapsed * 1.15;

                document.body.classList.add("gamepad");
                lastInput = Date.now();
            }
        }

        window.deckStoreScrollTime = now;

        if (direction) {
            document.body.classList.add("gamepad");

            if (direction !== held) {
                held = direction;
                repeatAt = now+370;

                move(direction);

            } else if (now >= repeatAt) {
                repeatAt = now+config.repeat;
                move(direction);
            }
        } else {
            held = "";
        }

        if (pad.buttons.some((button, index) =>
            button.pressed && !previousButtons[index]
        )) {
            document.body.classList.add("gamepad");
        }

        if (triggered(0)) select();
        if (triggered(1)) back();

        if (config.configured) {
            
            if (
                triggered(3) &&
                !keyboardActive &&
                view === "store" &&
                $("dsSearchInput")
            ) {
                openKeyboard("steam");

                previousButtons = pad.buttons.map(
                    button => button.pressed
                );

                requestAnimationFrame(pollGamepad);
                return;
            }

            if (triggered(2) && keyboardActive) {
                keyboardText = keyboardText.slice(0,-1);
                drawKeyboard();
            } else if (triggered(2)) {
                if (getRoot() === $("content")) {
                    const target = focusable()[focusIndex];

                    if (
                        target?.dataset.action.startsWith("launch:")
                    ) {
                        const id =
                            target.dataset.action.split(":")[1];

                        const app = apps.find(
                            item => item.id === id
                        );

                        if (app) {
                            modal(`
                                <h2>${esc(app.name)}</h2>

                                <div class="actions">
                                    ${button(
                                        `favorite:${id}`,
                                        "Избранное"
                                    )}

                                    ${button(
                                        `launch:${id}`,
                                        "Запустить",
                                        "primary"
                                    )}

                                    ${button("close","Назад")}
                                </div>
                            `);
                        }
                    } else {
                        island();
                    }
                }
            }

            
            if (triggered(3) && keyboardActive) {
                keyboardText += " ";
                drawKeyboard();
            } else if (
                triggered(3) &&
                getRoot() === $("content")
            ) {
                search();
            }

            if (triggered(4)) changeSection(-1);
            if (triggered(5)) changeSection(1);

            
            if (triggered(6)) changePage(-1);

            if (triggered(7)) {
                if (keyboardActive) {
                    finishKeyboard();
                } else {
                    changePage(1);
                }
            }


            
            if (!keyboardActive && triggered(8)) {
                notificationMenu();
            }

            if (!keyboardActive && triggered(9)) {
                powerMenu();
            }


            if (triggered(16)) {
                guideDown = now;
                guideLongPress = false;
            }

            if (
                pressed(16) &&
                guideDown &&
                !guideLongPress &&
                now-guideDown > 900
            ) {
                guideLongPress = true;
                powerMenu();
            }

            if (!pressed(16) && previousButtons[16]) {
                if (!guideLongPress) {
                    island();
                }

                guideDown = 0;
            }
        }

        previousButtons = pad.buttons.map(
            button => button.pressed
        );

    } else if (!pad && currentPad !== null) {
        currentPad = null;
        previousButtons = [];

        $("inputMode").textContent = "Клавиатура";
        $("gamepadStatus").style.opacity = ".35";

        if (config.configured) {
            notify("Геймпад отключён");
        }
    }

    requestAnimationFrame(pollGamepad);
}

