
(() => {
    const E = window.DeckEvolution;

    const layer = E.element("div");
    layer.id = "evoAtmosphere";
    layer.setAttribute("aria-hidden", "true");

    layer.append(
        E.element("div", "evo-light evo-light-a"),
        E.element("div", "evo-light evo-light-b")
    );

    document.body.append(layer);

    function refresh() {
        const paused =
            !E.settings.background ||
            document.hidden ||
            !document.hasFocus() ||
            E.setupActive() ||
            E.mediaActive() ||
            document.body.classList.contains("evo-ambient-active");

        document.body.classList.toggle(
            "evo-background-paused",
            paused
        );
    }

    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("blur", refresh);

    E.on("settings", refresh);
    E.on("ambient", refresh);

    const observer = new MutationObserver(refresh);

    observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["class"]
    });

    document.addEventListener("play", refresh, true);
    document.addEventListener("pause", refresh, true);
    document.addEventListener("ended", refresh, true);

    refresh();
})();
