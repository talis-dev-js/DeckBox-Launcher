/* I18N-025 · смена языка без перезапуска: перерисовать текущий экран */
(() => {
  "use strict";
  document.addEventListener("deck-lang", () => {
    try {
      if (typeof render === "function" && typeof config !== "undefined" && config && config.configured) {
        render(false, true);
      }
    } catch (error) {
      console.error(error);
    }
  });
})();
