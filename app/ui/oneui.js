/* ONEUI-026 · цвет текста на акценте (раньше жил в старом слое) */
(function () {
  "use strict";
  function rgb(v) {
    v = (v || "").trim();
    var m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h.replace(/./g, "$&$&");
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    m = v.match(/(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function lum(c) {
    var a = c.map(function (x) {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function sync() {
    var root = document.documentElement;
    var c = rgb(getComputedStyle(document.body || root).getPropertyValue("--accent"));
    if (!c) return;
    var on = lum(c) > 0.4 ? "#000000" : "#ffffff";
    if (root.style.getPropertyValue("--color-on-accent") !== on) {
      root.style.setProperty("--color-on-accent", on);
    }
  }
  new MutationObserver(sync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["style"]
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync);
  window.addEventListener("load", sync);
  sync();
})();
