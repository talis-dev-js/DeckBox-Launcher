/* DECK_WINTER_002 · зимнее оформление: мягкий снег и шапка Мяво.
   Работает с 1 декабря по конец февраля, выключается в настройках (config.winter). */
(function () {
    "use strict";

    const FORCE_KEY = "deckui.winter.force";
    const TARGETS = ".tab, .hm-cover, .hm-app .hm-shape, .st-poster .st-cover, .card, .ap-ico, body.hm-home .hm-hero";
    const MAX_CAPS = 70;
    const PILES = false;
    const MAX_BITS = 360;
    const LAYERS = [
        { r: [.8, 1.4], v: [14, 24], sw: 5, depth: .5, a: [.35, .55] },
        { r: [1.5, 2.5], v: [30, 46], sw: 10, depth: 1, a: [.6, .85] },
        { r: [3.2, 5], v: [64, 92], sw: 18, depth: 1.6, a: [.35, .55] }
    ];

    let canvas = null;
    let ctx = null;
    let sprite = null;
    let soft = null;
    let observer = null;
    let width = 0;
    let height = 0;
    let rem = 16;
    let flakes = [];
    let bits = [];
    let caps = [];
    let raf = 0;
    let last = 0;
    let refreshAt = 0;
    let running = false;
    let lastFocus = null;
    let lastShed = 0;
    const states = new WeakMap();

    function season(date) {
        const month = (date || new Date()).getMonth();
        return month === 11 || month === 0 || month === 1;
    }

    function settingOn() {
        try { return config.winter !== false; } catch { return true; }
    }

    function enabled() {
        let force = false;
        try { force = localStorage.getItem(FORCE_KEY) === "1"; } catch {}
        return settingOn() && (force || season());
    }

    function motionOff() {
        let animations = true;
        try { animations = config.animations !== false; } catch {}
        const media = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const body = document.body && document.body.classList.contains("reduced");
        return !animations || Boolean(media) || Boolean(body);
    }

    function makeSprite(blurry) {
        const c = document.createElement("canvas");
        c.width = 48;
        c.height = 48;
        const g = c.getContext("2d");
        if (blurry) {
            const s = g.createRadialGradient(24, 24, 0, 24, 24, 24);
            s.addColorStop(0, "rgba(255,255,255,.85)");
            s.addColorStop(.45, "rgba(255,255,255,.45)");
            s.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = s;
            g.fillRect(0, 0, 48, 48);
            return c;
        }
        const halo = g.createRadialGradient(24, 24, 0, 24, 24, 24);
        halo.addColorStop(0, "rgba(120,150,200,.2)");
        halo.addColorStop(1, "rgba(120,150,200,0)");
        g.fillStyle = halo;
        g.fillRect(0, 0, 48, 48);
        const core = g.createRadialGradient(24, 24, 0, 24, 24, 15);
        core.addColorStop(0, "rgba(255,255,255,1)");
        core.addColorStop(.6, "rgba(255,255,255,.92)");
        core.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = core;
        g.fillRect(0, 0, 48, 48);
        return c;
    }

    function newFlake(spread) {
        const p = Math.random();
        const layer = p < .5 ? 0 : p < .86 ? 1 : 2;
        const L = LAYERS[layer];
        const between = (pair) => pair[0] + Math.random() * (pair[1] - pair[0]);
        return {
            x: Math.random() * width,
            y: spread ? Math.random() * height : -16,
            py: -16,
            layer,
            r: between(L.r),
            vy: between(L.v),
            ph: Math.random() * 6.283,
            sw: L.sw * (.6 + Math.random() * .8),
            fr: .6 + Math.random() * .8,
            depth: L.depth,
            a: between(L.a)
        };
    }

    function resize() {
        if (!canvas) return;
        width = Math.max(1, window.innerWidth);
        height = Math.max(1, window.innerHeight);
        canvas.width = width;
        canvas.height = height;
        const want = Math.round(Math.min(190, Math.max(60, width * height / 9000)));
        while (flakes.length < want) flakes.push(newFlake(true));
        flakes.length = Math.min(flakes.length, want);
    }

    function stateOf(el) {
        let s = states.get(el);
        if (!s) {
            s = { amount: .55 + Math.random() * .4, seed: Math.random() * 50 };
            states.set(el, s);
        }
        return s;
    }

    function targetOf(el) {
        if (!el || !el.matches) return null;
        if (el.matches(TARGETS)) return el;
        return el.querySelector(TARGETS) || el.closest(TARGETS);
    }

    function spawnBits(r, count, inset) {
        for (let i = 0; i < count && bits.length < MAX_BITS; i++) {
            const life = .7 + Math.random() * .8;
            bits.push({
                x: r.left + inset + Math.random() * Math.max(1, r.width - inset * 2),
                y: r.top - Math.random() * rem * .25,
                vx: (Math.random() - .5) * rem * 6,
                vy: -Math.random() * rem * 2,
                r: 1.2 + Math.random() * 1.8,
                life,
                max: life
            });
        }
    }

    function shed(el, keep) {
        const t = targetOf(el);
        if (!t) return;
        const s = stateOf(t);
        const r = t.getBoundingClientRect();
        if (r.width < 1 || r.bottom < 0 || r.top > height) return;
        if (s.amount > .08) spawnBits(r, Math.round(6 + 30 * s.amount), Math.min(rem, r.width * .15));
        s.amount *= keep;
    }

    function touched(el) {
        if (!running || !PILES) return;
        const now = Date.now();
        if (el === lastFocus || now - lastShed < 120) return;
        lastFocus = el;
        lastShed = now;
        shed(el, .25);
    }

    function onMutations(list) {
        for (const m of list) {
            const el = m.target;
            if (!el.classList) continue;
            const old = " " + (m.oldValue || "") + " ";
            const gotFocus = el.classList.contains("focused") && old.indexOf(" focused ") < 0;
            const gotSelect = el.classList.contains("hm-selected") && old.indexOf(" hm-selected ") < 0;
            if (gotFocus || gotSelect) touched(el);
        }
    }

    function onClick(event) {
        if (!running || !PILES) return;
        const button = event.target && event.target.closest ? event.target.closest("button") : null;
        if (button) shed(button, .3);
    }

    function refresh() {
        rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        if (!PILES) { caps = []; return; }
        const next = [];
        const nodes = document.querySelectorAll(TARGETS);
        for (let i = 0; i < nodes.length && next.length < MAX_CAPS; i++) {
            const el = nodes[i];
            const r = el.getBoundingClientRect();
            if (r.width < rem * 2.2 || r.height < rem * 1.2) continue;
            if (r.top < rem * .5 || r.top > height - rem || r.right < 0 || r.left > width) continue;
            const hit = document.elementFromPoint(
                Math.min(width - 1, r.left + r.width / 2),
                r.top + Math.min(rem * .4, r.height / 2)
            );
            if (!hit || !(el === hit || el.contains(hit))) continue;
            const holder = el.closest(".hm-shape") || el;
            const clip = getComputedStyle(holder).clipPath;
            const narrow = Boolean(clip) && clip !== "none";
            const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
            const inset = narrow
                ? r.width * .24
                : Math.min(Math.max(radius * .7, rem * .3), r.width * .3);
            const focused = Boolean(el.closest(".focused, .hm-selected") || el.querySelector(".focused"));
            next.push({ el, st: stateOf(el), inset, focused });
        }
        caps = next;
    }

    function lumps(t, seed) {
        return .5 + .5 * (
            Math.sin(t * 9 + seed) * .5 +
            Math.sin(t * 23 + seed * 2.1) * .3 +
            Math.sin(t * 51 + seed * 3.7) * .2
        );
    }

    function drawCap(c, r) {
        const a = c.st.amount;
        if (a < .05) return;
        const x0 = r.left + c.inset;
        const w = r.width - c.inset * 2;
        if (w < rem) return;
        const calm = c.focused ? .35 : 1;
        const peak = Math.min(rem * .95, Math.max(rem * .38, r.width * .06)) * a * calm;
        const base = r.top + rem * .16;
        const steps = Math.max(12, Math.round(w / (rem * .35)));
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const env = Math.pow(Math.sin(Math.PI * t), .4);
            const h = peak * env * (.55 + .45 * lumps(t, c.st.seed));
            pts.push([x0 + w * t, base - h]);
        }
        const p = new Path2D();
        p.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) {
            p.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
        }
        p.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        for (let i = steps; i >= 0; i--) {
            const t = i / steps;
            const env = Math.pow(Math.sin(Math.PI * t), .4);
            const drop = rem * (.05 + .12 * lumps(t * 1.7, c.st.seed + 9)) * (.3 + .7 * a) * (.4 + .6 * env);
            p.lineTo(x0 + w * t, base + drop);
        }
        p.closePath();

        ctx.save();
        ctx.translate(0, rem * .14);
        ctx.fillStyle = "rgba(40,60,100,.26)";
        ctx.fill(p);
        ctx.restore();

        const g = ctx.createLinearGradient(0, base - peak, 0, base + rem * .25);
        g.addColorStop(0, "rgba(255,255,255,.98)");
        g.addColorStop(.6, "rgba(243,248,255,.98)");
        g.addColorStop(1, "rgba(176,198,228,.95)");
        ctx.fillStyle = g;
        ctx.fill(p);
    }

    function frame(now) {
        raf = window.requestAnimationFrame(frame);
        const dt = Math.min(.05, Math.max(.001, (now - last) / 1000));
        last = now;
        if (now >= refreshAt) {
            refresh();
            refreshAt = now + 250;
        }
        ctx.clearRect(0, 0, width, height);

        const k = rem / 16;
        const gust = Math.pow(Math.max(0, Math.sin(now * .00009)), 3) * 34;
        const wind = Math.sin(now * .00021) * 7 + Math.sin(now * .00073 + 1.3) * 5 + gust;
        const rects = caps.map(c => c.el.getBoundingClientRect());
        const near = [];

        for (let i = 0; i < caps.length; i++) {
            caps[i].st.amount = Math.min(1, caps[i].st.amount + dt * .012);
        }

        for (const f of flakes) {
            f.py = f.y;
            f.y += f.vy * dt * k;
            f.x += (Math.cos(now * .0006 * f.fr + f.ph) * f.sw + wind * f.depth) * dt * k;
            if (f.x < -12) f.x = width + 12;
            else if (f.x > width + 12) f.x = -12;
            let landed = false;
            if (f.layer === 1) {
                for (let i = 0; i < caps.length; i++) {
                    const r = rects[i];
                    const c = caps[i];
                    if (f.py < r.top && f.y >= r.top && f.x > r.left + c.inset && f.x < r.right - c.inset) {
                        c.st.amount = Math.min(1, c.st.amount + .014);
                        landed = true;
                        break;
                    }
                }
            }
            if (landed || f.y > height + 16) {
                Object.assign(f, newFlake(false));
                continue;
            }
            if (f.layer === 2) {
                near.push(f);
                continue;
            }
            const d = f.r * 3.4 * k;
            ctx.globalAlpha = f.a;
            ctx.drawImage(sprite, f.x - d / 2, f.y - d / 2, d, d);
        }
        ctx.globalAlpha = 1;

        for (let i = 0; i < caps.length; i++) drawCap(caps[i], rects[i]);

        for (let i = bits.length - 1; i >= 0; i--) {
            const b = bits[i];
            b.life -= dt;
            if (b.life <= 0 || b.y > height + 20) {
                bits.splice(i, 1);
                continue;
            }
            b.vy += rem * 24 * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            ctx.globalAlpha = Math.min(1, b.life / b.max * 1.6);
            const d = b.r * 3 * k;
            ctx.drawImage(sprite, b.x - d / 2, b.y - d / 2, d, d);
        }

        for (const f of near) {
            const d = f.r * 3.4 * k;
            ctx.globalAlpha = f.a;
            ctx.drawImage(soft, f.x - d / 2, f.y - d / 2, d, d);
        }
        ctx.globalAlpha = 1;
    }

    function onVisible() {
        if (document.hidden) {
            if (raf) window.cancelAnimationFrame(raf);
            raf = 0;
        } else if (running && !raf) {
            last = performance.now();
            raf = window.requestAnimationFrame(frame);
        }
    }

    function startSnow() {
        if (running) return;
        canvas = document.createElement("canvas");
        canvas.id = "winterSnow";
        canvas.setAttribute("aria-hidden", "true");
        document.body.appendChild(canvas);
        ctx = canvas.getContext("2d");
        sprite = sprite || makeSprite(false);
        soft = soft || makeSprite(true);
        running = true;
        resize();
        window.addEventListener("resize", resize);
        document.addEventListener("visibilitychange", onVisible);
        document.addEventListener("click", onClick, true);
        observer = new MutationObserver(onMutations);
        observer.observe(document.body, {
            attributes: true,
            attributeFilter: ["class"],
            attributeOldValue: true,
            subtree: true
        });
        refreshAt = 0;
        last = performance.now();
        if (!document.hidden) raf = window.requestAnimationFrame(frame);
    }

    function stopSnow() {
        if (!running) return;
        running = false;
        if (raf) window.cancelAnimationFrame(raf);
        raf = 0;
        window.removeEventListener("resize", resize);
        document.removeEventListener("visibilitychange", onVisible);
        document.removeEventListener("click", onClick, true);
        if (observer) observer.disconnect();
        observer = null;
        if (canvas) canvas.remove();
        canvas = null;
        ctx = null;
        flakes = [];
        bits = [];
        caps = [];
    }

    function apply() {
        if (!document.body) return;
        const on = enabled();
        document.body.classList.toggle("winter", on);
        if (on && !motionOff()) startSnow();
        else stopSnow();
    }

    function hookSave() {
        if (typeof window.save !== "function" || window.save.deckWinter) return;
        const original = window.save;
        const wrapped = function () {
            const result = original.apply(this, arguments);
            try { apply(); } catch {}
            return result;
        };
        wrapped.deckWinter = true;
        window.save = wrapped;
    }

    function init() {
        hookSave();
        apply();
    }

    window.DeckWinter = Object.freeze({ season, enabled, apply, shed });

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
