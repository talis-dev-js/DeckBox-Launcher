/* CONTRAST-001 · цвет темы всегда читается: текст не ниже 4.5:1 к фону. Без DOM, чтобы проверять тестом. */

function deckHslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.min(100, Math.max(0, s)) / 100;
    l = Math.min(100, Math.max(0, l)) / 100;

    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));

    return [f(0), f(8), f(4)].map(v => Math.round(v * 255));
}

function deckRgb(value) {
    const s = String(value || "").trim();
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);

    if (m) {
        let h = m[1];

        if (h.length === 3) h = h.split("").map(c => c + c).join("");

        return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
    }

    if (/^hsl/i.test(s)) {
        const n = s.match(/[0-9.]+/g) || [];

        if (n.length >= 3) return deckHslToRgb(Number(n[0]), Number(n[1]), Number(n[2]));
    }

    return [128, 128, 128];
}

function deckHex(rgb) {
    return "#" + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function deckLuma(rgb) {
    const f = v => {
        v /= 255;

        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };

    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}

/* Контраст WCAG: от 1 до 21. */
function deckRatio(a, b) {
    const x = deckLuma(deckRgb(a));
    const y = deckLuma(deckRgb(b));

    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function deckWorst(color, backs) {
    return Math.min(...backs.map(back => deckRatio(color, back)));
}

/* Если цвет не проходит порог на всех фонах, смешиваем его с белым или чёрным минимальными шагами. */
function deckReach(color, backs, min) {
    if (deckWorst(color, backs) >= min) return color;

    const base = deckRgb(color);
    let pick = null;
    let fallback = { color, worst: deckWorst(color, backs) };

    for (const target of [[255, 255, 255], [0, 0, 0]]) {
        for (let i = 1; i <= 50; i++) {
            const next = deckHex(base.map((v, k) => v + (target[k] - v) * (i / 50)));
            const worst = deckWorst(next, backs);

            if (worst >= min) {
                if (!pick || i < pick.i) pick = { i, color: next };

                break;
            }

            if (worst > fallback.worst) fallback = { color: next, worst };
        }
    }

    return pick ? pick.color : fallback.color;
}

/* Порядок цветов темы: bg, surface, surface2, text, muted, accent, soft. */
function deckContrastBase(colors) {
    const c = Array.from(colors);
    const bg = c[0];
    const surface = c[1];
    const surface2 = c[2];
    const soft = c[6];

    c[3] = deckReach(c[3], [bg, surface, surface2, soft], 4.5);
    c[4] = deckReach(c[4], [bg, surface, surface2], 4.5);
    c[5] = deckReach(c[5], [bg, surface], 4.5);

    return c;
}

/* Текст на акценте: чёрный или белый, что контрастнее. Лучший из двух всегда не ниже 4.5:1. */
function deckOnAccent(accent) {
    return deckRatio("#101011", accent) >= deckRatio("#FFFFFF", accent) ? "#101011" : "#FFFFFF";
}

/* CONTRAST-002: surfaces must leave room for readable text */
function deckLumOf(rgb) {
  const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}
function deckParseAny(value) {
  const s = String(value).trim().toLowerCase();
  if (s.charAt(0) === "#") {
    let h = s.slice(1);
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    if (h.length !== 6) return null;
    const n = parseInt(h, 16);
    if (isNaN(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  if (s.indexOf("hsl") === 0) {
    const m = s.match(/[0-9.]+/g);
    if (!m || m.length < 3) return null;
    const hh = Number(m[0]) % 360;
    const ss = Number(m[1]) / 100;
    const ll = Number(m[2]) / 100;
    const a = ss * Math.min(ll, 1 - ll);
    const ch = (n) => { const k = (n + hh / 30) % 12; return Math.round(255 * (ll - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return [ch(0), ch(8), ch(4)];
  }
  return null;
}
function deckSurfaceFix(colors) {
  const out = Array.prototype.slice.call(colors);
  const bg = deckParseAny(out[0]);
  if (!bg) return out;
  const light = deckLumOf(bg) >= 0.179;
  const target = light ? [255, 255, 255] : [0, 0, 0];
  [0, 1, 2, 6].forEach((i) => {
    let rgb = deckParseAny(out[i]);
    if (!rgb) return;
    let changed = false;
    for (let k = 0; k < 60; k++) {
      const lum = deckLumOf(rgb);
      if (light ? lum >= 0.22 : lum <= 0.12) break;
      rgb = rgb.map((v, j) => Math.round(v + (target[j] - v) * 0.05));
      changed = true;
    }
    if (changed) out[i] = "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
  });
  return out;
}
function deckContrast(colors) {
  return deckContrastBase(deckSurfaceFix(colors));
}

/* TONAL-001: palette from one colour, tonal steps like Material 3 */
function deckTonal(hue, saturation, dark, lightness) {
  const num = (v, d) => { v = Number(v); return isNaN(v) ? d : v; };
  const h = Math.round(((num(hue, 0) % 360) + 360) % 360);
  const s = Math.max(0, Math.min(80, Math.round(num(saturation, 0))));
  const accent = Math.min(90, Math.round(s * 1.8));
  const chip = Math.min(90, Math.round(s * 1.5));
  const c = (sat, tone) => "hsl(" + h + " " + Math.round(sat) + "% " + Math.max(0, Math.min(100, Math.round(tone))) + "%)";
  if (dark) {
    return [c(s, 8), c(s, 12), c(s, 19), c(Math.min(s, 20), 93), c(Math.min(s, 16), 75), c(accent, 78), c(chip, 26)];
  }
  const l = Math.max(80, Math.min(98, num(lightness, 94)));
  return [c(s, l), c(s, Math.min(99, l + 4)), c(s, l - 8), c(Math.min(s, 30), 11), c(Math.min(s, 20), 36), c(accent, 34), c(chip, 88)];
}
