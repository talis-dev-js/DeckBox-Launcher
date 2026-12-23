function keyboardKeys() {
    const ru = [
        "й","ц","у","к","е","н","г","ш","щ","з","х","ъ",
        "ф","ы","в","а","п","р","о","л","д","ж","э","ё",
        "я","ч","с","м","и","т","ь","б","ю",".",",","?"
    ];

    const en = [
        "q","w","e","r","t","y","u","i","o","p","[","]",
        "a","s","d","f","g","h","j","k","l",";",":","'",
        "z","x","c","v","b","n","m",".",",","?","!","-"
    ];

    let letters = keyboardLanguage === "ru" ? ru : en;

    if (keyboardUpper) {
        letters = letters.map(key => key.toUpperCase());
    }

    return [
        "1","2","3","4","5","6",
        "7","8","9","0","@","/",
        ...letters,
        "⇧","RU/EN","⌫","Пробел","Очистить","Готово"
    ];
}

function openKeyboard(target="search") {
    keyboardTarget = target;
    keyboardText = target === "steam"
        ? $("dsSearchInput")?.value || ""
        : $("searchText")?.value || "";

    keyboardActive = true;
    keyboardPreviousFocus = focusIndex;
    keyboardIndex = 12;
    keyboardUpper = false;

    $("keyboardOverlay").classList.remove("hidden");

    document.activeElement?.blur();

    drawKeyboard();
}

function drawKeyboard() {
    if (!keyboardActive) return;

    const keys = keyboardKeys();

    keyboardIndex = clamp(
        keyboardIndex,
        0,
        keys.length-1
    );

    const kbxWeights = [1, 1.4, 1.2, 4, 1.6, 1.6];

    const kbxKey = (key, index, style) => `
        <button data-keyboard="${index}" class="kbx-key${index === keyboardIndex ? " kbx-on" : ""}${key === "⇧" && keyboardUpper ? " kbx-lit" : ""}"${style}>${esc(key)}</button>`;

    const kbxRows = [0, 1, 2, 3].map(r => `
        <div class="kbx-row">${keys.slice(r * 12, r * 12 + 12)
            .map((key, i) => kbxKey(key, r * 12 + i, "")).join("")}</div>`).join("");

    const kbxActions = `
        <div class="kbx-row kbx-actions">${keys.slice(48)
            .map((key, i) => kbxKey(key, 48 + i, ` style="flex:${kbxWeights[i] || 1} 1 0"`)).join("")}</div>`;

    $("keyboardOverlay").innerHTML = `
        <div class="kbx-win">
            <div class="kbx-top">
                <div class="kbx-input${keyboardText ? "" : " kbx-empty"}">
                    <span>${esc(keyboardText) || "Введите текст"}</span>
                    <i class="kbx-caret"></i>
                </div>
                <b class="kbx-lang">${keyboardLanguage.toUpperCase()}</b>
            </div>
            ${kbxRows}
            ${kbxActions}
            <div class="kbx-hints">
                A — выбрать · B — назад ·
                X — удалить · Y — пробел ·
                LB/RB — язык · RT — готово
            </div>
        </div>
    `;
}

function moveKeyboard(direction) {
    const index = keyboardIndex;

    if (direction === "left") {
        keyboardIndex--;
    }

    if (direction === "right") {
        keyboardIndex++;
    }

    if (direction === "up") {
        if (index >= 48) {
            keyboardIndex = 36+(index-48)*2;
        } else {
            keyboardIndex -= 12;
        }
    }

    if (direction === "down") {
        if (index >= 36 && index < 48) {
            keyboardIndex = 48+Math.floor((index-36)/2);
        } else if (index < 36) {
            keyboardIndex += 12;
        }
    }

    keyboardIndex = clamp(
        keyboardIndex,
        0,
        keyboardKeys().length-1
    );

    feedback("move");
    drawKeyboard();
}

function pressKeyboard() {
    if (!keyboardActive) return;

    const value = keyboardKeys()[keyboardIndex];

    feedback("select");

    switch(value) {
        case "⇧":
            keyboardUpper = !keyboardUpper;
            break;

        case "RU/EN":
            keyboardLanguage =
                keyboardLanguage === "ru" ? "en" : "ru";
            break;

        case "⌫":
            keyboardText = keyboardText.slice(0,-1);
            break;

        case "Пробел":
            keyboardText += " ";
            break;

        case "Очистить":
            keyboardText = "";
            break;

        case "Готово":
            finishKeyboard();
            return;

        default:
            if (keyboardText.length < 200) {
                keyboardText += value;
            }
    }

    drawKeyboard();
}

function finishKeyboard() {
    const result = keyboardText;

    if (keyboardTarget === "steam") {
        const input = $("dsSearchInput");

        if (input) {
            input.value = result.trim().slice(0,100);
        }

        closeKeyboard();

        if (input) {
            window.DeckStore.handle("ds-submit");
        }

        return;
    }

    closeKeyboard();

    if (keyboardTarget === "search" && $("searchText")) {
        $("searchText").value = result;
        searchRun();
    }
}

function closeKeyboard() {
    keyboardActive = false;

    $("keyboardOverlay").classList.add("hidden");
    $("keyboardOverlay").innerHTML = "";

    setFocus(keyboardPreviousFocus);
}

$("keyboardOverlay").addEventListener("click",event => {
    const key = event.target.closest("[data-keyboard]");

    if (!key) return;

    keyboardIndex = Number(key.dataset.keyboard);

    pressKeyboard();
});

// Переходы при возвращении в приложение

