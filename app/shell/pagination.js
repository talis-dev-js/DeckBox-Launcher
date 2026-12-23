/* DECKBOX FORM / SHELL PAGINATION */

(() => {
    "use strict";

    window.DeckForm.register({
        id: "shell.pagination",
        version: "1.0.0",

        create({ root }) {
            let previous = "";

            function label(text, className) {
                const element = document.createElement("span");

                element.className = className;
                element.textContent = text;

                return element;
            }

            return {
                mount() {
                    root.dataset.formComponent = "pagination";
                },

                update({ page, pageCount }) {
                    const total = Math.max(
                        1,
                        Math.trunc(Number(pageCount) || 1)
                    );

                    const current = Math.min(
                        total - 1,
                        Math.max(0, Math.trunc(Number(page) || 0))
                    );

                    const key = current + "/" + total;

                    if (
                        previous === key &&
                        (total === 1 || root.childElementCount)
                    ) return;

                    previous = key;

                    if (total <= 1) {
                        root.replaceChildren();
                        root.removeAttribute("aria-label");
                        return;
                    }

                    const fragment = document.createDocumentFragment();

                    fragment.append(
                        label("LT", "shoulder form-shoulder")
                    );

                    fragment.append(
                        label(
                            String(current + 1).padStart(2, "0"),
                            "form-page-current"
                        )
                    );

                    const track = document.createElement("span");

                    track.className = "form-page-track";
                    track.setAttribute("aria-hidden", "true");

                    if (total <= 10) {
                        for (let i = 0; i < total; i++) {
                            const segment = document.createElement("i");

                            segment.className = "form-page-segment";

                            segment.classList.toggle(
                                "current",
                                i === current
                            );

                            track.append(segment);
                        }
                    } else {
                        track.classList.add("continuous");

                        const fill = document.createElement("i");

                        fill.className = "form-page-fill";

                        fill.style.width =
                            ((current + 1) / total * 100) + "%";

                        track.append(fill);
                    }

                    fragment.append(track);

                    fragment.append(
                        label(
                            String(total).padStart(2, "0"),
                            "form-page-total"
                        )
                    );

                    fragment.append(
                        label("RT", "shoulder form-shoulder")
                    );

                    root.replaceChildren(fragment);

                    root.setAttribute(
                        "aria-label",
                        `Страница ${current + 1} из ${total}`
                    );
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
