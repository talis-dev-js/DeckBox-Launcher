/* TOPBAR-001: gamepad dots in the status pill, 1-4 lit */
(function () {
  function count() {
    let n = 0;
    try {
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected) n++;
    } catch (error) {}
    return Math.min(4, n);
  }
  function paint() {
    const box = document.getElementById("padDots");
    if (!box) return;
    const n = count();
    box.dataset.lit = String(n);
    const dots = box.querySelectorAll("i");
    for (let i = 0; i < dots.length; i++) dots[i].classList.toggle("on", i < n);
  }
  function later() { setTimeout(paint, 300); }
  window.addEventListener("gamepadconnected", later);
  window.addEventListener("gamepaddisconnected", later);
  window.deckTopbarPaint = paint;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paint);
  else paint();
})();

/* TOPBAR-002: version number in the badge */
(function () {
  function fill() {
    try {
      const badge = document.querySelector(".top-badge");
      if (!badge || !window.deck || !window.deck.runtimeInfo) return;
      window.deck.runtimeInfo().then(function (info) {
        if (info && info.version) badge.textContent = "beta " + info.version;
      }).catch(function () {});
    } catch (error) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill);
  else fill();
})();
