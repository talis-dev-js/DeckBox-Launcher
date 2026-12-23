/* События мыши и клавиатуры */

document.addEventListener("click",event => {
    const element = event.target.closest("[data-action]");

    if (!element) return;

    const index = focusable().indexOf(element);

    if (index >= 0) {
        setFocus(index);
    }

    action(element.dataset.action).catch(error => {
        console.error(error);
        toast("Не удалось выполнить действие");
    });
});

$("islandShade").addEventListener("click",closeIsland);

document.addEventListener("mousemove",() => {
    document.body.classList.remove("gamepad");
});

document.addEventListener("keydown",event => {
    if (busy) return;

    lastInput = Date.now();

    if (event.target.tagName === "INPUT") {
        if (event.key === "Escape") {
            event.preventDefault();
            back();
        }

        if (event.key === "Enter" && $("searchText")) {
            event.preventDefault();
            searchRun();
        }

        return;
    }

    const directions = {
        ArrowUp:"up",
        ArrowDown:"down",
        ArrowLeft:"left",
        ArrowRight:"right"
    };

    if (directions[event.key]) {
        event.preventDefault();
        move(directions[event.key]);
        return;
    }

    if (event.key === "Tab") {
        event.preventDefault();
        move(event.shiftKey ? "up" : "down");
        return;
    }

    if (event.repeat) return;

    switch(event.key) {
        case "Enter":
        case " ":
            event.preventDefault();
            select();
            break;

        case "Escape":
        case "Backspace":
            event.preventDefault();
            back();
            break;

        case "Home":
        case "F10":
            event.preventDefault();
            island();
            break;

        case "PageDown":
            event.preventDefault();
            changePage(1);
            break;

        case "PageUp":
            event.preventDefault();
            changePage(-1);
            break;

        case "q":
        case "Q":
            changeSection(-1);
            break;

        case "e":
        case "E":
            changeSection(1);
            break;

        
        case "F2":
            event.preventDefault();

            if (developmentMode && config.configured) {
                open("developer");
            }

            break;

        case "F3":
            event.preventDefault();
            search();
            break;

        case "F4":
            event.preventDefault();

            if (config.configured) {
                notificationMenu();
            }

            break;

        case "F6":
            event.preventDefault();

            if (config.configured) {
                open("home");
            }

            break;

        case "F7":
            event.preventDefault();

            if (config.configured) {
                open("settings");
            }

            break;

        case "F8":
            event.preventDefault();

            if (config.configured) {
                powerMenu();
            }

            break;

        case "F9":
            event.preventDefault();

            if (config.configured) {
                const current = focusable()[focusIndex];

                if (current?.dataset.action.startsWith("launch:")) {
                    applicationMenu(
                        current.dataset.action.split(":")[1]
                    );
                } else {
                    island();
                }
            }

            break;

        case "F":
        case "f":
            requestFullscreen();
            break;
    }
});

