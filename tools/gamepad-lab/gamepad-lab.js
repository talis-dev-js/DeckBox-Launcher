
(() => {
    const el = id => document.getElementById(id);

    const names = [
        "A","B","X","Y","LB","RB","LT","RT",
        "View","Menu","L3","R3","↑","↓","←","→","Guide"
    ];

    let buttons = [];
    let oldCount = -1;
    let previous = 0;
    let oldLayout = "";

    function createButtons(count, standard) {
        el("buttons").replaceChildren();
        buttons = [];

        for (let i = 0; i < count; i++) {
            const item = document.createElement("div");

            item.className = "key";
            item.textContent = standard ? names[i] || String(i) : String(i);

            el("buttons").append(item);
            buttons.push(item);
        }
    }

    function text(id, value) {
        if (el(id).textContent !== value) {
            el(id).textContent = value;
        }
    }

    function stick(id, valueId, x, y) {
        el(id).style.left = 50 + x * 45 + "%";
        el(id).style.top = 50 + y * 45 + "%";

        text(valueId, x.toFixed(2) + " / " + y.toFixed(2));
    }

    function range(id, value) {
        const percent = Math.round(value * 100);

        el(id).style.width = percent + "%";

        text(
            id + "v",
            id.toUpperCase() + " — " + percent + "%"
        );
    }

    function update(time) {
        requestAnimationFrame(update);

        if (time - previous < 30) return;
        previous = time;

        const pads = Array.from(
            navigator.getGamepads?.() || []
        ).filter(Boolean);

        const pad = pads[0];

        text("count", "Подключено: " + pads.length);

        if (!pad) {
            text("device", "Нажмите кнопку на геймпаде");
            text("mapping", "Ожидание подключения");
            text("axes", "Количество осей: —");
            text("drift", "Отклонение стиков: —");

            if (oldCount !== -1) {
                createButtons(0, false);
                stick("left", "lv", 0, 0);
                stick("right", "rv", 0, 0);
                range("lt", 0);
                range("rt", 0);
                oldCount = -1;
            }

            return;
        }

        const standard = pad.mapping === "standard";

        if (oldCount !== pad.buttons.length ||
            oldLayout !== pad.mapping) {

            oldCount = pad.buttons.length;
            oldLayout = pad.mapping;

            createButtons(oldCount, standard);
        }

        text("device", pad.id);

        text(
            "mapping",
            standard
                ? "Раскладка: стандартная"
                : "Раскладка нестандартная — показаны сырые оси"
        );

        text("axes", "Количество осей: " + pad.axes.length);

        const x = pad.axes[0] || 0;
        const y = pad.axes[1] || 0;
        const rx = pad.axes[2] || 0;
        const ry = pad.axes[3] || 0;

        stick("left", "lv", x, y);
        stick("right", "rv", rx, ry);

        const left = Math.round(Math.hypot(x,y) * 100);
        const right = Math.round(Math.hypot(rx,ry) * 100);

        text(
            "drift",
            "Отклонение: левый " + left + "% / правый " + right + "%"
        );

        if (standard) {
            range("lt", pad.buttons[6]?.value || 0);
            range("rt", pad.buttons[7]?.value || 0);
        } else {
            range("lt", 0);
            range("rt", 0);
            text("ltv", "LT — неизвестная раскладка");
            text("rtv", "RT — неизвестная раскладка");
        }

        pad.buttons.forEach((button, i) => {
            buttons[i]?.classList.toggle(
                "on",
                button.pressed || button.value > .12
            );
        });
    }

    requestAnimationFrame(update);
})();
