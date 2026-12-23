/* BRAND-011 · пиксельный Мяво как логотип DeckBox */
(function () {
  "use strict";
  var tries = 0;
  function fill() {
    if (typeof mochi !== "function") return false;
    document.querySelectorAll(".brand .logo, .boot-brand .logo").forEach(function (el) {
      if (el.querySelector("svg")) return;
      el.classList.add("has-mochi");
      el.innerHTML = mochi("db-logo");
      /* BOOT-044: в заставке обрезаем viewBox по рисунку, без полей */
      if (el.closest(".boot-brand")) {
        try {
          var sv = el.querySelector("svg");
          var bb = sv && sv.getBBox();
          if (bb && bb.width > 0 && bb.height > 0) {
            sv.setAttribute("viewBox", bb.x + " " + bb.y + " " + bb.width + " " + bb.height);
            el.style.aspectRatio = bb.width + " / " + bb.height;
          }
        } catch (e) {}
      }
    });
    return true;
  }
  function run() {
    if (fill() || ++tries > 20) return;
    setTimeout(run, 150);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
  window.addEventListener("load", run);
})();
