/* Геймпад */

let guideDown = 0;
let guideLongPress = false;
let holdSteps = 0;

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

    
    /* TOUR-001 — экскурсия владеет вводом */
    if ((window.DeckTour && window.DeckTour.active()) || window.DeckDesktop?.active()) {
        previousButtons = [];
        held = "";
        requestAnimationFrame(pollGamepad);
        return;
    }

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

        else {
            const flat = held === "left" || held === "right";
            const along = flat ? x : y;
            const across = flat ? y : x;
            const heldSign = held === "left" || held === "up" ? -1 : 1;
            if (
                held &&
                along * heldSign > threshold * .7 &&
                Math.abs(across) < Math.abs(along) * 1.4
            ) {
                direction = held;
            } else if (Math.max(Math.abs(x), Math.abs(y)) > threshold) {
                direction = Math.abs(x) > Math.abs(y)
                    ? x > 0 ? "right" : "left"
                    : y > 0 ? "down" : "up";
            }
        }

        const now = performance.now();

        if (
            window.DeckHome.active() &&
            !keyboardActive &&
            getRoot() === $("content")
        ) {
            const root = $("hmRoot");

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
                holdSteps = 0;
                repeatAt = now+370;
                move(direction);
            } else if (now >= repeatAt) {
                holdSteps++;
                repeatAt = now + config.repeat * Math.max(.55, 1 - holdSteps * .09);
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
        if (
            window.DeckNoticePanel &&
            window.DeckNoticePanel.open() &&
            (triggered(2) || triggered(3))
        ) {
            if (triggered(2)) window.DeckNoticePanel.remove();
            else window.DeckNoticePanel.wipe();

            previousButtons = pad.buttons.map(
                button => button.pressed
            );

            requestAnimationFrame(pollGamepad);
            return;
        }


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

                        if (app) applicationMenu(id);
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
                setTimeout(() => {
                    if (!(window.DeckExit && window.DeckExit.combo())) notificationMenu();
                }, 160);
            }

            if (!keyboardActive && triggered(9)) {
                setTimeout(() => {
                    if (!(window.DeckExit && window.DeckExit.combo())) powerMenu();
                }, 160);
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

