/* DECKBOX_MOCHI_PIXEL_ENGINE_005 */

/*
 * Logical sprite grid: 32 x 22
 * All artwork is drawn on integer coordinates.
 * No gradients, outlines or continuous transforms.
 */

function deckMochiGeometry(frame = {}) {
    const {
        breath = 0,
        tail = 0,
        ear = 0,
        blink = 0,
        look = 0,
        lift = 0,
        sleep = 0,
        mood = "idle"
    } = frame;

    const base = 19 - lift;

    const top =
        3 - breath - lift + (sleep ? 2 : 0);

    const head =
        top + 5;

    const rightEar =
        ear === 2 ? 1 : 0;

    const leftEar =
        ear === 1 ? 1 : 0;

    const left = top + leftEar;
    const right = top + rightEar;

    const tailFrames = [
        [
            [2,14,6,1],
            [1,15,8,2],
            [1,17,3,1],
            [6,17,5,1]
        ],
        [
            [2,13,4,1],
            [1,14,6,2],
            [1,16,3,1],
            [5,16,5,2]
        ],
        [
            [2,12,3,1],
            [1,13,5,2],
            [1,15,3,1],
            [4,15,4,2],
            [6,17,5,1]
        ],
        [
            [2,15,6,1],
            [1,16,9,2],
            [2,18,5,1]
        ],
        [
            [3,16,6,1],
            [2,17,9,2]
        ]
    ];

    const rect = (x,y,w,h) =>
        `M${x} ${y}h${w}v${h}h${-w}Z`;

    const tailPath =
        tailFrames[tail] || tailFrames[0];

    const tailD = tailPath.map(
        ([x,y,w,h]) => rect(x,y-lift,w,h)
    ).join("");

    let bodyD = "";

    bodyD += `M9 ${base-2}`;

    bodyD += `V${head+3}`;
    bodyD += `H10V${head+2}`;
    bodyD += `H11V${head+1}`;
    bodyD += `H13V${head}`;
    bodyD += `H14V${left+4}`;
    bodyD += `H15V${left+3}`;
    bodyD += `H16V${left+2}`;
    bodyD += `H17V${left+1}`;
    bodyD += `H18V${left}`;

    bodyD += `H19V${left+1}`;
    bodyD += `H20V${left+3}`;
    bodyD += `H21V${head}`;

    bodyD += `H23V${right+4}`;
    bodyD += `H24V${right+3}`;
    bodyD += `H25V${right+2}`;
    bodyD += `H26V${right+1}`;
    bodyD += `H27V${right}`;

    bodyD += `H28V${right+1}`;
    bodyD += `H29V${base-6}`;
    bodyD += `H30V${base-1}`;
    bodyD += `H29V${base}`;
    bodyD += `H28V${base+1}`;
    bodyD += `H15V${base}`;
    bodyD += `H13V${base-1}`;
    bodyD += `H9Z`;

    bodyD +=
        `M16 ${left+5}` +
        `H17V${left+4}` +
        `H18V${left+3}` +
        `H19V${left+5}` +
        `H18V${left+6}` +
        `H16Z`;

    bodyD +=
        `M25 ${right+5}` +
        `H26V${right+4}` +
        `H27V${right+3}` +
        `H28V${right+6}` +
        `H27V${right+5}Z`;

    const eyeY =
        base - 4 + (sleep ? 1 : 0);

    const eyeX =
        16 + look;

    if (sleep) {
        bodyD += rect(eyeX,eyeY,3,1);
        bodyD += rect(eyeX+8,eyeY,3,1);
    } else if (blink === 2) {
        // Eyes disappear for one discrete frame.
    } else if (blink === 1) {
        bodyD += rect(eyeX+1,eyeY,2,1);
        bodyD += rect(eyeX+9,eyeY,2,1);
    } else if (mood === "success") {
        bodyD += rect(eyeX,eyeY,1,1);
        bodyD += rect(eyeX+1,eyeY-1,2,1);
        bodyD += rect(eyeX+8,eyeY,1,1);
        bodyD += rect(eyeX+9,eyeY-1,2,1);
    } else if (mood === "error") {
        bodyD += rect(eyeX,eyeY-1,2,1);
        bodyD += rect(eyeX+2,eyeY,1,1);
        bodyD += rect(eyeX+8,eyeY,1,1);
        bodyD += rect(eyeX+9,eyeY-1,2,1);
    } else {
        bodyD += rect(eyeX,eyeY,3,1);
        bodyD += rect(eyeX+8,eyeY,3,1);
    }

    return {
        body: bodyD,
        tail: tailD,
        ...deckMochiHat(right)
    };
}


/* WINTER_001: пиксельная шапка на правом ухе, та же сетка 32x22 */
function deckMochiHat(r) {
    const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
    const red = [
        rect(24, r - 1, 4, 1),
        rect(23, r, 5, 1),
        rect(22, r + 1, 8, 2)
    ];
    const white = [
        rect(28, r - 1, 2, 2),
        rect(21, r + 3, 9, 2)
    ];
    return { hatRed: red.join(""), hatWhite: white.join("") };
}

function deckMochiFrame(
    tick,
    behavior,
    state,
    stateTick
) {
    const calm = behavior === 1;
    const still = behavior === 2;

    const t = calm
        ? Math.floor(tick / 2)
        : tick;

    const cycle = t % 180;

    const frame = {
        breath: 0,
        tail: 0,
        ear: 0,
        blink: 0,
        look: 0,
        lift: 0,
        sleep: 0,
        mood: "idle"
    };

    if (state === "sleep") {
        frame.sleep = 1;

        if (!still) {
            frame.breath =
                t % 58 >= 34 &&
                t % 58 < 48 ? 1 : 0;

            frame.tail =
                t % 94 >= 84 ? 3 : 4;
        } else {
            frame.tail = 4;
        }

        return frame;
    }

    if (still) {
        return frame;
    }

    const breathing = t % 42;

    frame.breath =
        breathing >= 23 &&
        breathing <= 34 ? 1 : 0;

    const wag = t % 74;

    if (wag >= 42 && wag < 60) {
        const sequence = [
            0,0,1,1,2,2,2,1,1,
            0,0,3,3,4,4,3,3,0
        ];

        frame.tail = sequence[wag-42];
    }

    if (cycle >= 51 && cycle <= 55) {
        frame.ear = [0,1,1,0,1][cycle-51];
    }

    if (cycle >= 133 && cycle <= 137) {
        frame.ear = [0,2,2,0,2][cycle-133];
    }

    for (const start of [28,93,158]) {
        const k = cycle - start;

        if (k >= 0 && k <= 3) {
            frame.blink = [1,2,2,1][k];
        }
    }

    if (!calm) {
        if (cycle >= 65 && cycle < 81) {
            frame.look = -1;
        }

        if (cycle >= 119 && cycle < 132) {
            frame.look = 1;
        }
    }

    if (state === "happy" || state === "success") {
        const jump = [
            0,0,1,2,2,1,0,0,1,1,0,0
        ];

        frame.lift =
            jump[Math.min(stateTick,jump.length-1)] || 0;

        if (calm) {
            frame.lift = Math.min(frame.lift,1);
        }

        frame.tail =
            [0,1,2,1,0,3][stateTick % 6];

        frame.mood = "success";
        frame.blink = 0;
    }

    if (state === "error") {
        frame.mood = "error";
        frame.ear = stateTick % 8 < 4 ? 1 : 2;
        frame.look = -1;
        frame.blink = 0;
    }

    if (state === "download") {
        frame.look =
            Math.floor(t / 15) % 2 ? 1 : 0;

        frame.tail =
            [0,1,2,1,0,3,4,3][
                Math.floor(t / 3) % 8
            ];
    }

    if (state === "wake") {
        const n = Math.min(stateTick,11);

        frame.blink =
            [2,2,2,1,0,1,2,1,0,0,0,0][n];

        frame.ear =
            [0,0,0,1,1,0,2,2,0,0,0,0][n];

        frame.breath = n >= 6 ? 1 : 0;
    }

    if (state === "music") {
        frame.breath =
            Math.floor(t / 4) % 2;

        frame.tail =
            [0,1,2,1,0,3,4,3][
                Math.floor(t / 2) % 8
            ];
    }

    return frame;
}


function deckMochiCreateEngine() {
    const nodes = new WeakMap();

    const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    );

    let timer = 0;
    let tick = 0;

    let event = null;

    const allowed = new Set([
        "idle",
        "happy",
        "sleep",
        "wake",
        "success",
        "error",
        "download",
        "music"
    ]);

    function behaviorOf(node) {
        const value = Number(node.dataset.behavior);

        return Number.isInteger(value) &&
            value >= 0 &&
            value <= 2
            ? value
            : 0;
    }

    function motionOff() {
        return (
            document.body?.classList.contains("reduced") ||
            reduced.matches
        );
    }

    function visible(node) {
        if (!node.isConnected) {
            return false;
        }

        if (node.closest("[hidden], .hidden")) {
            return false;
        }

        return node.getClientRects().length > 0;
    }

    function paint(node, force = false) {
        let cache = nodes.get(node);

        if (!cache) {
            cache = {
                body: node.querySelector("[data-pixel-body]"),
                tail: node.querySelector("[data-pixel-tail]"),
                key: "",
                state: "idle",
                changed: tick,
                sleeping: false,
                wakeUntil: 0
            };

            nodes.set(node,cache);
        }

        if (!cache.body || !cache.tail) {
            return;
        }

        const isMain =
            Boolean(node.closest("#mascot"));

        const sleeping =
            node.classList.contains("sleeping");

        if (cache.sleeping && !sleeping) {
            cache.wakeUntil = tick + 12;
        }

        cache.sleeping = sleeping;

        let state = "idle";

        if (sleeping) {
            state = "sleep";
        }

        if (
            !sleeping &&
            cache.wakeUntil > tick
        ) {
            state = "wake";
        }

        if (
            isMain &&
            event &&
            event.until > Date.now()
        ) {
            state = event.name;
        }

        if (node.classList.contains("happy")) {
            state = "happy";
        }

        if (cache.state !== state) {
            cache.state = state;
            cache.changed = tick;
        }

        const behavior = motionOff()
            ? 2
            : behaviorOf(node);

        const frame = deckMochiFrame(
            tick,
            behavior,
            state,
            tick - cache.changed
        );

        const key = [
            frame.breath,
            frame.tail,
            frame.ear,
            frame.blink,
            frame.look,
            frame.lift,
            frame.sleep,
            frame.mood
        ].join(":");

        if (!force && cache.key === key) {
            return;
        }

        const shape = deckMochiGeometry(frame);

        if (
            cache.body.getAttribute("d") !== shape.body
        ) {
            cache.body.setAttribute("d",shape.body);
        }

        if (
            cache.tail.getAttribute("d") !== shape.tail
        ) {
            cache.tail.setAttribute("d",shape.tail);
        }

        const hatRed = node.querySelector("[data-hat-red]");
        const hatWhite = node.querySelector("[data-hat-white]");
        if (hatRed && hatWhite && shape.hatRed) {
            hatRed.setAttribute("d", shape.hatRed);
            hatWhite.setAttribute("d", shape.hatWhite);
        }
        cache.key = key;
    }

    function stop() {
        if (timer) {
            window.clearTimeout(timer);
            timer = 0;
        }
    }

    function cycle(force = false) {
        stop();

        if (document.hidden) {
            return;
        }

        if (event && event.until <= Date.now()) {
            event = null;
        }

        let moving = false;

        const off = motionOff();

        const sprites = document.querySelectorAll(
            "svg.deck-pixel-mochi"
        );

        for (const node of sprites) {
            if (!visible(node)) {
                continue;
            }

            paint(node,force);

            if (!off && behaviorOf(node) !== 2) {
                moving = true;
            }
        }

        if (moving) {
            tick += 1;
        }

        timer = window.setTimeout(
            () => cycle(false),
            moving ? 100 : 750
        );
    }

    function refresh() {
        cycle(true);
    }

    function react(name,duration = 1600) {
        if (!allowed.has(name)) {
            return false;
        }

        if (name === "idle") {
            event = null;
        } else {
            const ms = Math.max(
                200,
                Math.min(
                    60000,
                    Number(duration) || 1600
                )
            );

            event = {
                name,
                until: Date.now() + ms
            };
        }

        refresh();

        return true;
    }

    function createMarkup(extraClass = "") {
        let coat = 0;
        let behavior = 0;

        try {
            coat = deckMascotPrefs.coat;
            behavior = deckMascotPrefs.behavior;
        } catch {}

        const shape = deckMochiGeometry();

        const extra =
            extraClass === "db-mochi-preview"
                ? " db-mochi-preview"
                : "";

        return `
            <svg
                class="mochi deck-pixel-mochi${extra}"
                data-coat="${coat}"
                data-behavior="${behavior}"
                data-mochi-engine="005"
                viewBox="0 0 32 22"
                preserveAspectRatio="xMidYMid meet"
                shape-rendering="crispEdges"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                focusable="false"
            >
                <path
                    data-pixel-tail
                    fill="currentColor"
                    d="${shape.tail}"
                />
                <path
                    data-pixel-body
                    fill="currentColor"
                    fill-rule="evenodd"
                    d="${shape.body}"
                />
            <path data-hat-red fill="#d92d3a" d="${shape.hatRed}" />
                <path data-hat-white fill="#ffffff" d="${shape.hatWhite}" />
            </svg>
        `;
    }

    document.addEventListener(
        "visibilitychange",
        refresh
    );

    window.addEventListener(
        "pageshow",
        refresh
    );

    window.addEventListener(
        "pagehide",
        stop
    );

    reduced.addEventListener?.(
        "change",
        refresh
    );

    if (document.body) {
        const observer = new MutationObserver(
            refresh
        );

        observer.observe(document.body,{
            attributes: true,
            attributeFilter: ["class"]
        });
    }

    window.setTimeout(refresh,0);

    return Object.freeze({
        version: "1.0.0",
        render: createMarkup,
        refresh,
        react,
        frame: deckMochiFrame,
        geometry: deckMochiGeometry
    });
}


function mochi(extraClass = "") {
    if (!window.DeckMochi) {
        window.DeckMochi =
            deckMochiCreateEngine();
    }

    return window.DeckMochi.render(extraClass);
}


