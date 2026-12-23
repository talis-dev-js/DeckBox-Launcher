/* DECKBOX FORM / FOOTER HINTS */

(() => {
    "use strict";

    const standard = [
        ["A", "Выбрать", "a"],
        ["B", "Назад", "b"],
        ["X", "Действия", "x"],
        ["Y", "Поиск", "y"],
        ["⌂", "Остров", "home"]
    ];

    window.DeckForm.register({
        id: "shell.hints",
        version: "1.0.0",

        create({ root }) {
            let signature = "";

            return {
                mount() {
                    root.dataset.formComponent = "hints";
                    root.setAttribute(
                        "aria-label",
                        "Подсказки управления"
                    );
                },

                update({ items = standard } = {}) {
                    const next = JSON.stringify(items);

                    if (
                        signature === next &&
                        root.childElementCount
                    ) return;

                    signature = next;

                    const fragment = document.createDocumentFragment();

                    for (const [key, title, type] of items) {
                        const hint = document.createElement("span");

                        hint.className = "hint form-hint";

                        const glyph = document.createElement("b");

                        glyph.className = "key " + type;
                        glyph.textContent = key;

                        const label = document.createElement("span");

                        label.className = "form-hint-label";
                        label.textContent = title;

                        hint.append(glyph, label);

                        fragment.append(hint);
                    }

                    root.replaceChildren(fragment);
                },

                destroy() {
                    root.replaceChildren();
                    root.removeAttribute("aria-label");
                    delete root.dataset.formComponent;
                }
            };
        }
    });
})();
