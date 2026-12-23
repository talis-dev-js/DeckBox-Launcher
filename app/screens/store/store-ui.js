/* Магазин · фон следует за фокусом (патч 035) */
(() => {
    let timer = 0;
    let token = 0;

    function paint(url) {
        const layer = document.getElementById("stBackdrop");

        if (!layer) return;

        if (!url) {
            layer.classList.remove("on");
            layer.dataset.url = "";
            return;
        }

        if (layer.dataset.url === url) return;

        layer.dataset.url = url;

        const mine = ++token;
        const img = new Image();

        img.onload = () => {
            if (mine !== token) return;

            layer.style.backgroundImage =
                `url("${url.replace(/"/g, "%22")}")`;
            layer.classList.add("on");
        };

        img.src = url;
    }

    document.addEventListener("focusin", event => {
        const el = event.target && event.target.closest
            ? event.target.closest(".st-poster[data-bg], .st-hero[data-bg]")
            : null;

        if (!el) return;

        clearTimeout(timer);
        timer = setTimeout(() => paint(el.dataset.bg), 140);
    });
})();
