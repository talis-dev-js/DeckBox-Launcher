window.addEventListener("focus",() => {
    if (
        !config.configured ||
        keyboardActive ||
        busy
    ) return;

    setFocus(focusIndex);

    $("content").animate([
        {
            opacity:.8,
            transform:"scale(.989)"
        },
        {
            opacity:1,
            transform:"scale(1)"
        }
    ],{
        duration:config.animations ? 280 : 0,
        easing:"cubic-bezier(.22,.8,.25,1)"
    });
});

init();


// DECKBOX_MEDIA_V1

window.deckMediaActive = false;
window.deckMediaBlockInput = false;

if (window.deck?.onMediaState) {
    window.deck.onMediaState(state => {
        document.getElementById("deckMediaBar")?.remove();

        window.deckMediaActive = Boolean(state);

        document.body.classList.toggle(
            "deck-media-open",
            Boolean(state)
        );

        if (!state) {
            window.deckMediaBlockInput = true;

            if (config.configured) {
                requestAnimationFrame(() => {
                    setFocus(focusIndex);
                });
            }

            return;
        }

        const bar = document.createElement("div");

        bar.id = "deckMediaBar";

        const close = document.createElement("button");

        close.className = "dm-close";
        close.textContent = "←  DeckBox";

        close.addEventListener("click", () => {
            window.deck.mediaClose();
        });

        const title = document.createElement("strong");
        title.textContent = state.name;

        const hints = document.createElement("span");
        hints.textContent = "LB / RB — выбор · A — открыть · Start + Back — выход";

        bar.append(close, title, hints);

        document.body.appendChild(bar);
    });
}
