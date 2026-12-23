
(() => {
    const E = window.DeckEvolution;

    if (!E.settings.boot) return;

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (document.body.classList.contains("reduced")) return;

    const existing = document.getElementById("boot");

    if (existing &&
        !existing.classList.contains("hidden") &&
        existing.getClientRects().length) {

        console.info("[Evolution] Existing boot screen detected");
        return;
    }

    if (E.setupActive()) return;

    const root = E.element("div");
    root.id = "evoBoot";
    root.setAttribute("aria-hidden", "true");

    const center = E.element("div", "evo-boot-center");
    const logo = E.element("div", "evo-boot-logo");

    for (let i = 0; i < 4; i++) {
        logo.append(document.createElement("i"));
    }

    center.append(
        logo,
        E.element("div", "evo-boot-name", "DeckBox")
    );

    root.append(center);
    document.body.append(root);

    document.body.classList.add("evo-booting");

    function finish() {
        root.remove();
        document.body.classList.remove("evo-booting");
        E.emit("boot-complete");
    }

    setTimeout(finish, 1700);
})();
