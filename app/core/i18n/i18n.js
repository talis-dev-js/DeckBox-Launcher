/* I18N-024 · язык интерфейса.
   Исходные тексты русские. При английском языке фразы подменяются при отрисовке.
   Новый код: DeckI18n.t("Русская фраза {имя}", { имя: "..." }). */
(() => {
  "use strict";

  const KEY = "deckui.lang";
  const LANGS = ["ru", "en"];
  const NAMES = { ru: "Русский", en: "English" };
  const ATTRS = ["placeholder", "title", "aria-label", "alt"];
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE"]);
  const SKIP_SEL = "[data-no-i18n],[contenteditable='true']";
  const CYR = /[А-Яа-яЁё]/;

  const exact = Object.create(null);
  const patterns = [];
  const missing = new Set();
  const textOrig = new WeakMap();
  const attrOrig = new WeakMap();
  let seen = [];

  function track(node) {
    seen.push(new WeakRef(node));
    if (seen.length > 20000) {
      seen = seen.filter(r => { const n = r.deref(); return n && n.isConnected; });
    }
  }

  function restore() {
    observer.disconnect();
    for (const r of seen) {
      const n = r.deref();
      if (!n) continue;
      if (n.nodeType === 3) {
        const rec = textOrig.get(n);
        if (rec && n.nodeValue === rec[1]) n.nodeValue = rec[0];
        textOrig.delete(n);
      } else {
        const rec = attrOrig.get(n);
        if (rec) {
          for (const a of Object.keys(rec)) {
            if (n.getAttribute(a) === rec[a][1]) n.setAttribute(a, rec[a][0]);
          }
        }
        attrOrig.delete(n);
      }
    }
    seen = [];
  }

  function detect() {
    try {
      const saved = localStorage.getItem(KEY);
      if (LANGS.includes(saved)) return saved;
    } catch {}
    return /^ru/i.test(navigator.language || "") ? "ru" : "en";
  }

  let lang = detect();
  document.documentElement.lang = lang;

  const norm = s => String(s).replace(/\s+/g, " ").trim();

  function lookup(key) {
    const hit = exact[key];
    if (hit !== undefined) return hit;
    for (const [re, tpl] of patterns) {
      const m = re.exec(key);
      if (!m) continue;
      return typeof tpl === "function"
        ? tpl(...m)
        : tpl.replace(/\$(\d)/g, (_, i) => m[i] ?? "");
    }
    return undefined;
  }

  function fill(text, vars) {
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (all, k) => (k in vars ? vars[k] : all));
  }

  function t(ru, vars) {
    let out = ru;
    if (lang === "en") {
      const hit = lookup(norm(ru));
      if (hit !== undefined) out = hit;
    }
    return fill(out, vars);
  }

  function translateText(value) {
    if (!CYR.test(value)) return value;
    const key = norm(value);
    const hit = lookup(key);
    if (hit === undefined) {
      if (missing.size < 500) missing.add(key);
      return value;
    }
    return value.replace(/\S[\s\S]*\S|\S/, () => hit);
  }

  function skipped(el) {
    return !el || SKIP_TAGS.has(el.tagName) || (el.closest && el.closest(SKIP_SEL));
  }

  function fixText(node) {
    const v = node.nodeValue;
    if (!v || !CYR.test(v)) return;
    if (skipped(node.parentElement)) return;
    const r = translateText(v);
    if (r !== v) {
      textOrig.set(node, [v, r]);
      track(node);
      node.nodeValue = r;
    }
  }

  function fixAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v || !CYR.test(v)) continue;
      const r = translateText(v);
      if (r !== v) {
        let rec = attrOrig.get(el);
        if (!rec) { rec = {}; attrOrig.set(el, rec); track(el); }
        rec[a] = [v, r];
        el.setAttribute(a, r);
      }
    }
  }

  function walk(root) {
    if (root.nodeType === 3) return fixText(root);
    if (root.nodeType !== 1 || skipped(root)) return;
    fixAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) fixText(n);
      else fixAttrs(n);
    }
  }

  const observer = new MutationObserver(list => {
    if (lang !== "en") return;
    for (const m of list) {
      if (m.type === "childList") m.addedNodes.forEach(walk);
      else if (m.type === "characterData") fixText(m.target);
      else if (m.type === "attributes") fixAttrs(m.target);
    }
    observer.takeRecords();
  });

  function start() {
    if (lang !== "en") return;
    walk(document.documentElement);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  function add(pack) {
    if (pack.exact) {
      for (const [k, v] of Object.entries(pack.exact)) exact[norm(k)] = v;
    }
    if (pack.patterns) patterns.push(...pack.patterns);
    if (lang === "en" && document.readyState !== "loading") {
      walk(document.documentElement);
    }
  }

  function set(next) {
    if (!LANGS.includes(next) || next === lang) return;
    try { localStorage.setItem(KEY, next); } catch {}
    lang = next;
    document.documentElement.lang = lang;
    if (lang === "en") start(); else restore();
    document.dispatchEvent(new CustomEvent("deck-lang", { detail: lang }));
  }

  function toggle() {
    set(lang === "ru" ? "en" : "ru");
  }

  document.addEventListener("keydown", event => {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyL") {
      event.preventDefault();
      toggle();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

  window.DeckI18n = {
    t,
    add,
    set,
    toggle,
    lang: () => lang,
    name: code => NAMES[code] || code,
    list: LANGS,
    missing: () => [...missing].sort()
  };
})();
