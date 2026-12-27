/* Звуки */

function sound(type="move") {
    if (!config.sound) return;

    try {
        audio ||= new AudioContext();

        if (audio.state === "suspended") {
            audio.resume().catch(() => {});
        }

        const oscillator = audio.createOscillator();
        const gain = audio.createGain();

        const frequencies = {
            move: 390,
            select: 540,
            back: 300,
            notify: 710,
            edge: 240
        };

        const now = audio.currentTime;

        oscillator.type = "sine";

        oscillator.frequency.setValueAtTime(
            frequencies[type] || 400,
            now
        );

        const volume = Math.max(
            .0001,
            .045 * config.soundVolume / 100
        );

        gain.gain.setValueAtTime(.0001,now);

        gain.gain.exponentialRampToValueAtTime(
            volume,
            now+.012
        );

        gain.gain.exponentialRampToValueAtTime(
            .0001,
            now+.105
        );

        oscillator.connect(gain);
        gain.connect(audio.destination);

        oscillator.start(now);
        oscillator.stop(now+.11);

    } catch {}
}

/* Вибрация */

function vibrate(type="move",force=false) {
    if (!config.vibration && !force) return false;
    if (currentPad === null) return false;

    const pad = navigator.getGamepads?.()[currentPad];

    if (!pad) return false;

    const effects = {
        move: [25,config.moveVibration / 100],
        select: [64,.57],
        back: [42,.3],
        notify: [125,.75],
        edge: [26,.19],
        test: [380,1]
    };

    const [duration,strength] =
        effects[type] || effects.select;

    const power = clamp(
        strength * config.vibrationPower / 100,
        0,1
    );

    try {
        if (pad.vibrationActuator?.playEffect) {
            pad.vibrationActuator.playEffect(
                "dual-rumble",
                {
                    duration,
                    startDelay: 0,
                    weakMagnitude: power,
                    strongMagnitude: power * .78
                }
            ).catch(() => {});

            return true;
        }

        if (pad.hapticActuators?.[0]?.pulse) {
            pad.hapticActuators[0]
                .pulse(power,duration)
                .catch(() => {});

            return true;
        }
    } catch {}

    return false;
}

function feedback(type="move") {
    sound(type);
    vibrate(type);
}

/* Уведомления */

function toast(message) {
    /* NOTICE-001 */
    if (window.DeckNotice && window.DeckNotice.toast(message)) return;
    $("toast").textContent = message;
    $("toast").classList.remove("hidden");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $("toast").classList.add("hidden");
    },2700);
}

function notify(message, options) {
    /* NOTICE-001 */
    if (window.DeckNotice && window.DeckNotice.push(message, options)) return;
    notifications.unshift(message);
    notifications = notifications.slice(0,12);

    if (deckCCQuiet()) return;
    transientMessage = message;

    clearTimeout(islandTimer);

    const mascot = $("mascot").querySelector(".mochi");

    mascot?.classList.add("happy");

    setTimeout(() => {
        mascot?.classList.remove("happy");
    },1200);

    feedback("notify");

    if (
        config.island === "off" ||
        !config.configured ||
        (config.island === "home" && view !== "home")
    ) {
        toast(message);
    }

    updateIsland();

    islandTimer = setTimeout(() => {
        transientMessage = "";
        updateIsland();
    },3500);
}
