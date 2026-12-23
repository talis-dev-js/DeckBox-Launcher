/* ONEUI-029 · остров: недоступные кнопки остаются в навигации,
   в открытой панели фокус ходит по геометрии (сетка плиток 3x2). */
(function () {
  "use strict";

  const content = () => document.getElementById("islandContent");

  /* disabled -> aria-disabled, чтобы focusable() не выкидывал элемент */
  function fixUnavailable() {
    const r = content();
    if (!r) return;
    r.querySelectorAll(".cc-tile, .cc-range").forEach(el => {
      if (el.disabled) {
        el.disabled = false;
        el.setAttribute("aria-disabled", "true");
      } else {
        el.removeAttribute("aria-disabled");
      }
    });

    /* индекс фокуса мог сдвинуться, потому что список focusable поменялся */
    const selected = r.querySelector(".focused");
    if (selected && typeof getRoot === "function" && getRoot() === r) {
      const i = focusable().indexOf(selected);
      if (i >= 0) focusIndex = i;
    }
  }

  let lastToast = 0;
  function explain(el) {
    const now = Date.now();
    if (now - lastToast < 500) return;
    lastToast = now;
    let title = "";
    let detail = "";
    const tile = el.closest(".cc-tile");
    if (tile) {
      title = tile.querySelector("strong")?.textContent || "";
      detail = tile.querySelector("small")?.textContent || "";
    } else {
      const slider = el.closest(".cc-slider");
      title = slider?.querySelector(".cc-slider-head > span:not(.cc-slider-value)")?.textContent || "";
      detail = slider?.querySelector(".cc-slider-sub")?.textContent || "";
    }
    const text = [title.trim(), (detail || "Недоступно").trim()].filter(Boolean).join(": ");
    try { if (typeof toast === "function") toast(text); } catch { /* нет тоста */ }
    try { if (typeof feedback === "function") feedback("edge"); } catch { /* нет звука */ }
  }

  /* ближайший элемент в нужную сторону */
  function spatial(direction) {
    const items = focusable();
    const cur = items[focusIndex];
    if (!cur) return;

    const box = el => (el.closest(".cc-slider") || el).getBoundingClientRect();
    const a = box(cur);
    const ax = a.left + a.width / 2;
    const ay = a.top + a.height / 2;
    const horizontal = direction === "left" || direction === "right";

    let best = -1;
    let bestScore = Infinity;

    items.forEach((el, i) => {
      if (el === cur) return;
      const b = box(el);
      const dx = b.left + b.width / 2 - ax;
      const dy = b.top + b.height / 2 - ay;
      let along;
      let cross;

      if (direction === "down") { along = dy; cross = Math.abs(dx); }
      else if (direction === "up") { along = -dy; cross = Math.abs(dx); }
      else if (direction === "right") { along = dx; cross = Math.abs(dy); }
      else { along = -dx; cross = Math.abs(dy); }

      if (along < 4) return;
      if (horizontal && !(b.top < a.bottom && b.bottom > a.top)) return;

      const score = along + cross * 1.5;
      if (score < bestScore) { bestScore = score; best = i; }
    });

    if (best < 0) {
      if (typeof feedback === "function") feedback("edge");
      return;
    }

    setFocus(best);
    items[best].scrollIntoView({ block: "nearest", inline: "nearest" });
    if (typeof feedback === "function") feedback("move");
  }

  function wrap(name, make) {
    const orig = window[name];
    if (typeof orig !== "function" || orig.__ou) return false;
    const fn = make(orig);
    fn.__ou = true;
    window[name] = fn;
    return true;
  }

  function blocked(key) {
    return content()?.querySelector(`.cc-range[data-cc-slider="${key}"]`)
      ?.getAttribute("aria-disabled") === "true";
  }

  function install() {
    wrap("deckCCUpdate", orig => function () {
      const out = orig.apply(this, arguments);
      try { fixUnavailable(); } catch (e) { console.warn("[island]", e); }
      return out;
    });

    wrap("action", orig => function (value) {
      try {
        if (typeof value === "string" && value.startsWith("cc-")) {
          const el = content()?.querySelector(`[data-action="${CSS.escape(value)}"]`);
          if (el && el.getAttribute("aria-disabled") === "true") {
            explain(el);
            return;
          }
        }
      } catch (e) { console.warn("[island]", e); }
      return orig.apply(this, arguments);
    });

    ["deckCCAdjust", "deckCCSetValue"].forEach(name => {
      wrap(name, orig => function (key) {
        if (blocked(key)) {
          const el = content()?.querySelector(`.cc-range[data-cc-slider="${key}"]`);
          if (el) explain(el);
          return;
        }
        return orig.apply(this, arguments);
      });
    });

    wrap("move", orig => function (direction) {
      try {
        if (islandOpen && !busy && !keyboardActive &&
            typeof getRoot === "function" && getRoot() === content()) {
          const cur = focusable()[focusIndex];
          const horizontal = direction === "left" || direction === "right";
          if (cur && content().contains(cur) && !(horizontal && cur.dataset.ccSlider)) {
            try { lastInput = Date.now(); } catch { /* не критично */ }
            spatial(direction);
            return;
          }
        }
      } catch (e) { console.warn("[island]", e); }
      return orig.apply(this, arguments);
    });
  }

  /* клик по недоступному: не отдаём дальше, объясняем */
  document.addEventListener("click", event => {
    const el = event.target.closest?.('#islandContent [aria-disabled="true"]');
    if (!el) return;
    event.preventDefault();
    event.stopPropagation();
    explain(el);
  }, true);

  install();
  window.addEventListener("load", install);
})();
