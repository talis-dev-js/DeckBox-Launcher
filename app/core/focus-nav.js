/* Навигация */

function getRoot() {
    if (!$("setup").classList.contains("hidden")) {
        return $("setup");
    }

    if (!$("modal").classList.contains("hidden")) {
        return $("modalBody");
    }

    if (islandOpen) {
        return $("islandContent");
    }

    return $("content");
}

function focusable() {
    const ccRoot = $("islandContent");
    if (islandOpen && getRoot() === ccRoot) {
        return [...ccRoot.querySelectorAll("button[data-action], input[data-action]")]
            .filter(el => !el.disabled && !el.closest("[hidden]") && el.getClientRects().length);
    }

    return Array.from(
        getRoot().querySelectorAll(
            "button[data-action]:not([disabled])"
        )
    ).filter(element =>
        element.getClientRects().length
    );
}
function setFocus(index) {
    const items = focusable();

    document.querySelectorAll(".focused").forEach(
        element => element.classList.remove("focused")
    );

    if (!items.length) {
        focusIndex = 0;
        return;
    }

    focusIndex = clamp(index,0,items.length-1);

    const element = items[focusIndex];

    element.classList.add("focused");

    element.focus({preventScroll:true});

    // FORM_SETTINGS_FOCUS_004

    if (
        view === "settings" &&
        getRoot() === $("content") &&
        element.closest(".se-page")
    ) {
        const scrollHost = element.closest(
            ".se-scroll, .se-nav"
        );

        if (scrollHost) {
            const bounds = scrollHost.getBoundingClientRect();
            const target = element.getBoundingClientRect();

            const padding = 9;

            if (target.top < bounds.top + padding) {
                scrollHost.scrollTop -=
                    bounds.top + padding - target.top;
            } else if (
                target.bottom > bounds.bottom - padding
            ) {
                scrollHost.scrollTop +=
                    target.bottom - bounds.bottom + padding;
            }
        }
    }


    if (
        window.LivingHome.active() &&
        getRoot() === $("content")
    ) {
        window.LivingHome.focus(element);
    }

    if (
        (view === "store" || view === "downloads") &&
        getRoot() === $("content")
    ) {
        element.scrollIntoView({
            block: "nearest",
            inline: "nearest",
            behavior: "instant"
        });
    }
}




// DECKBOX_GAMEPAD_STORE_V2

function deckStoreMove(direction, items, current) {
    const origin = current.getBoundingClientRect();

    const ox = origin.left + origin.width / 2;
    const oy = origin.top + origin.height / 2;

    const horizontal =
        direction === "left" || direction === "right";

    const sign =
        direction === "left" || direction === "up"
            ? -1
            : 1;

    let chosen = -1;
    let best = Infinity;

    for (let index = 0; index < items.length; index++) {
        const item = items[index];

        if (item === current || item.disabled) continue;

        const rect = item.getBoundingClientRect();

        if (!rect.width || !rect.height) continue;

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        const dx = cx - ox;
        const dy = cy - oy;

        const forward = horizontal
            ? dx * sign
            : dy * sign;

        if (forward <= 3) continue;

        const cross = horizontal
            ? Math.abs(dy)
            : Math.abs(dx);

        if (
            horizontal &&
            cross > Math.max(
                18,
                Math.min(rect.height, origin.height) * .55
            )
        ) {
            continue;
        }

        const score = forward + cross * 1.7;

        if (score < best) {
            best = score;
            chosen = index;
        }
    }

    if (chosen < 0) {
        feedback("edge");
        return;
    }

    setFocus(chosen);
    feedback("move");
}

function move(direction) {
    // DECKBOX_GENESIS_MOVE
    if (
        window.DeckGenesis.active() &&
        !keyboardActive &&
        !busy &&
        getRoot() === $("setup")
    ) {
        window.DeckGenesis.move(direction);
        return;
    }

    if (busy) return;

    if (keyboardActive) {
        moveKeyboard(direction);
        return;
    }


    lastInput = Date.now();

    const items = focusable();

    if (!items.length) return;

    const current = items[focusIndex];

    if (!current) {
        setFocus(0);
        return;
    }

    if (islandOpen && $("islandContent").contains(current)) {
        const step = direction === "left" || direction === "up" ? -1 : 1;
        if (direction === "left" || direction === "right") {
            if (current.dataset.ccSlider) deckCCAdjust(current.dataset.ccSlider, step);
        } else {
            setFocus(focusIndex + step);
            items[focusIndex]?.scrollIntoView({block: "nearest", inline: "nearest"});
        }
        return;
    }

    if (
        current.dataset.action.startsWith("slider:") &&
        (direction === "left" || direction === "right")
    ) {
        const key = current.dataset.action.split(":")[1];

        changeSlider(
            key,
            direction === "right" ? 1 : -1
        );

        return;
    }

    const root = getRoot();

    if (
        root === $("content") &&
        window.LivingHome.active()
    ) {
        window.LivingHome.move(direction);
        return;
    }

    if (root === $("content") && view === "store") {
        deckStoreMove(direction, items, current);
        return;
    }

    let target = focusIndex;

    const horizontal =
        direction === "left" || direction === "right";

    const sign =
        direction === "left" || direction === "up"
            ? -1
            : 1;

    if (
        root === $("content") &&
        view === "settings"
    ) {
        const sideCount = categories.length;

        if (focusIndex < sideCount) {
            if (direction === "right") {
                target = sideCount;
            }

            if (!horizontal) {
                target = clamp(
                    focusIndex+sign,
                    0,sideCount-1
                );

                category = target;
                focusIndex = target;

                render(false,true);
                feedback("move");
                return;
            }
        } else {
            if (direction === "left") {
                target = category;
            }

            if (!horizontal) {
                target = clamp(
                    focusIndex+sign,
                    sideCount,items.length-1
                );
            }
        }

    } else if (
        root === $("content") &&
        view === "home"
    ) {
        const index = focusIndex;

        const columns = narrow() ? 3 : 6;

        if (index === 0) {
            if (direction === "right") target = 1;
            if (direction === "down") target = 3;

        } else if (index === 1) {
            if (direction === "left") target = 0;
            if (direction === "down") target = 2;

        } else if (index === 2) {
            if (direction === "left") target = 0;
            if (direction === "up") target = 1;
            if (direction === "down") target = 3+columns-1;

        } else {
            const local = index-3;
            const column = local%columns;

            if (direction === "left" && column > 0) {
                target--;
            }

            if (
                direction === "right" &&
                column < columns-1
            ) {
                target++;
            }

            if (direction === "up") {
                target = local >= columns
                    ? index-columns
                    : column >= columns-1 ? 2 : 0;
            }

            if (
                direction === "down" &&
                index+columns < items.length
            ) {
                target = index+columns;
            }
        }

    } else if (
        islandOpen &&
        root === $("islandContent")
    ) {
        const columns = 3;

        if (horizontal) {
            const column = focusIndex%columns;

            if (
                (sign < 0 && column > 0) ||
                (sign > 0 && column < columns-1)
            ) {
                target += sign;
            }
        } else {
            target += sign*columns;
        }

    } else if (
        root === $("content") &&
        ["apps","games","themes","favorites"].includes(view)
    ) {
        let columns = typeof appsColumns === "function" ? appsColumns() : (narrow() ? 4 : 5);

        if (view === "themes") {
            columns = narrow() ? 3 : 4;
        }

        if (horizontal) {
            const column = focusIndex%columns;

            if (
                (sign < 0 && column > 0) ||
                (sign > 0 && column < columns-1)
            ) {
                target += sign;
            } else {
                changePage(sign);
                return;
            }
        } else {
            target += sign*columns;
        }

    } else {
        target += sign;
    }

    target = clamp(target,0,items.length-1);

    if (target === focusIndex) {
        feedback("edge");
        return;
    }

    setFocus(target);
    feedback("move");
}


function select() {
    if (keyboardActive) {
        pressKeyboard();
        return;
    }

    const element = focusable()[focusIndex];

    if (!element || busy) return;

    element.classList.add("pressed");

    setTimeout(() => {
        element.classList.remove("pressed");
    },140);

    element.click();
}


function changePage(direction) {
    if (keyboardActive) return;

    if (
        getRoot() !== $("content") ||
        pageCount <= 1
    ) {
        feedback("edge");
        return;
    }

    const next = clamp(page+direction,0,pageCount-1);

    if (next === page) {
        feedback("edge");
        return;
    }

    page = next;

    render(true,true,direction < 0 ? "reverse" : "enter");

    feedback("select");
}


function changeSection(direction) {
    if (keyboardActive) {
        keyboardLanguage =
            keyboardLanguage === "ru" ? "en" : "ru";

        keyboardIndex = 0;
        drawKeyboard();
        return;
    }

    if (getRoot() !== $("content")) return;

    let index = sections.findIndex(
        section => section[0] === view
    );

    if (index < 0) {
        index = sections.findIndex(item => item[0] === "settings");
    }

    index = (
        index+direction+sections.length
    )%sections.length;

    historyStack = [];

    open(
        sections[index][0],
        false,
        direction < 0 ? "reverse" : "enter"
    );

    feedback("select");
}

function open(name,push=true,animation="zoom") {
    if (!config.configured || busy) return;

    closeIsland();
    closeModal();

    if (push && view !== name) {
        historyStack.push({
            view,page,category,focusIndex
        });

        historyStack = historyStack.slice(-12);
    }

    view = name;
    page = 0;
    focusIndex = 0;

    render(true,false,animation);
}


function back() {
    if (busy) return;

    if (keyboardActive) {
        const steamKeyboard = keyboardTarget === "steam";

        closeKeyboard();

        if (steamKeyboard && $("dsSearchInput")) {
            closeModal();
        }

        return;
    }


    feedback("back");

    if (!$("modal").classList.contains("hidden")) {
        closeModal();
        return;
    }

    if (islandOpen) {
        closeIsland();
        return;
    }

    if (!config.configured) {
        window.DeckGenesis.previous();
        return;
    }

    if (
        view === "settings" &&
        focusIndex >= categories.length
    ) {
        setFocus(category);
        return;
    }

    if (view === "store" && window.DeckStore.back()) {
        return;
    }

    if (
        window.LivingHome.active() &&
        window.LivingHome.back()
    ) {
        return;
    }

    const previous = historyStack.pop();

    if (previous) {
        view = previous.view;
        page = previous.page;
        category = previous.category;
        focusIndex = previous.focusIndex;

        render(true,true,"reverse");
        return;
    }

    if (view !== "home") {
        open("home",false,"reverse");
    } else {
        powerMenu();
    }
}
