/* THEME_EARLY_001 · цвета темы из кэша до первой отрисовки, без вспышки не той темы.
   Кэш пишет applyTheme() в theme.js. Подключается первым в head. */
(function () {
    "use strict";
    try {
        var raw = localStorage.getItem("deckui.themecache.v1");
        if (!raw) return;
        var d = JSON.parse(raw);
        var names = ["bg", "surface", "surface2", "text", "muted", "accent", "soft"];
        if (!d || !Array.isArray(d.c) || d.c.length !== names.length) return;
        var i;
        for (i = 0; i < names.length; i++) {
            if (typeof d.c[i] !== "string" || !d.c[i] || d.c[i].length > 64) return;
        }
        var root = document.documentElement;
        for (i = 0; i < names.length; i++) {
            root.style.setProperty("--" + names[i], d.c[i]);
        }
        if (d.s === "dark" || d.s === "light") root.dataset.formScheme = d.s;
        if (typeof d.n === "string" && d.n && d.n.length < 40) root.dataset.formTheme = d.n;
        if (typeof d.o === "string" && d.o && d.o.length < 64) root.style.setProperty("--color-on-accent", d.o);
        if (typeof d.r === "string" && /^[0-9.]{1,24}rem$/.test(d.r)) root.style.setProperty("--radius", d.r);
        if (typeof d.u === "number" && isFinite(d.u) && d.u > 0 && d.u < 4) root.style.setProperty("--uiScale", String(d.u));
        if (typeof d.m === "number" && isFinite(d.m) && d.m > 0 && d.m < 20) root.style.setProperty("--motion", String(d.m));
    } catch (e) {}
})();
