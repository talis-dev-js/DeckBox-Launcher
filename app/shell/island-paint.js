/* ISLAND-010 · заливка слайдеров острова (--v), чтобы ползунок читался с дивана */
(function () {
  "use strict";
  function paint() {
    if (!document.querySelector("#island.open")) return;
    var root = document.getElementById("islandContent");
    if (!root) return;
    root.querySelectorAll(".cc-range").forEach(function (r) {
      var min = parseFloat(r.min) || 0;
      var max = parseFloat(r.max) || 100;
      var v = max > min ? Math.round(((parseFloat(r.value) || 0) - min) / (max - min) * 100) : 0;
      var s = Math.max(0, Math.min(100, v)) + "%";
      if (r.style.getPropertyValue("--v") !== s) r.style.setProperty("--v", s);
    });
  }
  setInterval(paint, 150);
  document.addEventListener("input", paint, true);
})();
