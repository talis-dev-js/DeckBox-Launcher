/* DECKBOX FORM / SHELL NAVIGATION */

(() => {
    "use strict";

    window.DeckForm.register({
        id: "shell.navigation",
        version: "1.0.0",

        create({ root }) {
            let signature = "";
            let selected = null;

            function shoulder(label) {
                const element = document.createElement("span");

                element.className = "shoulder form-shoulder";
                element.textContent = label;
                element.setAttribute("aria-hidden", "true");

                return element;
            }

            function build(sections) {
                const fragment = document.createDocumentFragment();

                fragment.append(shoulder("LB"));

                for (const section of sections) {
                    const [id, title, iconName] = section;

                    const button = document.createElement("button");

                    button.type = "button";
                    button.className = "tab form-nav-item";
                    button.dataset.action = id;

                    const gear = id === "settings";

                    if (gear) {
                        button.classList.add("nav-gear");
                        button.title = title;
                        button.setAttribute("aria-label", title);
                    }

                    const icon = document.createElement("i");

                    icon.dataset.lucide = iconName;
                    icon.setAttribute("aria-hidden", "true");

                    const label = document.createElement("span");

                    label.className = "form-nav-label";
                    label.textContent = title;

                    const indicator = document.createElement("i");

                    indicator.className = "form-nav-indicator";
                    indicator.setAttribute("aria-hidden", "true");

                    button.append(...(gear ? [icon, indicator] : [icon, label, indicator]));

                    fragment.append(button);
                }

                fragment.append(shoulder("RB"));

                root.replaceChildren(fragment);

                selected = null;
            }

            return {
                mount() {
                    root.dataset.formComponent = "navigation";
                    root.setAttribute("aria-label", "Основная навигация");
                },

                update({ sections, active }) {
                    const next = JSON.stringify(sections);

                    if (next !== signature || !root.childElementCount) {
                        build(sections);
                        signature = next;
                    }

                    if (selected === active) return;

                    const buttons = root.querySelectorAll(
                        "button.form-nav-item"
                    );

                    for (const button of buttons) {
                        const isActive = button.dataset.action === active;

                        button.classList.toggle("active", isActive);

                        if (isActive) {
                            button.setAttribute("aria-current", "page");
                        } else {
                            button.removeAttribute("aria-current");
                        }
                    }

                    selected = active;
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
