const $ = id => document.getElementById(id);

let count = 0;

$("plus").addEventListener("click", () => {
    $("count").textContent = ++count;
});

$("minus").addEventListener("click", () => {
    $("count").textContent = --count;
});

document.addEventListener("deck:button", event => {
    $("last").textContent = "Кнопка: " + event.detail.name.toUpperCase();
});

/* вернуть true, если назад обработано приложением; иначе оно закроется */
DeckApp.onBack(() => {
    const field = $("name");

    if (field.value) {
        field.value = "";
        return true;
    }

    return false;
});
