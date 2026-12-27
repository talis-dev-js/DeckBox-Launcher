/* HOME-M3: tile shapes as inline SVG clip paths (no data: URIs, CSP stays as is) */
(function () {
  var Q = String.fromCharCode(34);
  var N = 96;
  function norm(pts) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i;
    for (i = 0; i < pts.length; i++) {
      x0 = Math.min(x0, pts[i][0]); x1 = Math.max(x1, pts[i][0]);
      y0 = Math.min(y0, pts[i][1]); y1 = Math.max(y1, pts[i][1]);
    }
    return pts.map(function (p) {
      return ((p[0] - x0) / (x1 - x0)).toFixed(4) + "," + ((p[1] - y0) / (y1 - y0)).toFixed(4);
    }).join(" ");
  }
  function ring(fn, rot) {
    var pts = [], i, t, r;
    for (i = 0; i < N; i++) {
      t = i / N * Math.PI * 2;
      r = fn(t);
      pts.push([r * Math.cos(t + rot), r * Math.sin(t + rot)]);
    }
    return "<polygon points=" + Q + norm(pts) + Q + "/>";
  }
  function sup(p) {
    return function (t) { return Math.pow(Math.pow(Math.abs(Math.cos(t)), p) + Math.pow(Math.abs(Math.sin(t)), p), -1 / p); };
  }
  function flower(n, d) { return function (t) { return 1 + d * Math.cos(n * t); }; }
  function blob(t) { return 1 + 0.06 * Math.cos(2 * t + 0.6) + 0.05 * Math.cos(3 * t + 1.7); }
  function tri(t) {
    var a = 0.75 * t;
    return Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), -0.25);
  }
  var ARCH = "<path d=" + Q + "M0,0.5 C0,0.2 0.22,0 0.5,0 C0.78,0 1,0.2 1,0.5 L1,0.86 C1,0.94 0.94,1 0.86,1 L0.14,1 C0.06,1 0,0.94 0,0.86 Z" + Q + "/>";
  var LIST = [
    ["squircle", ring(sup(4.5), 0)],
    ["arch", ARCH],
    ["cookie", ring(flower(12, 0.035), 0)],
    ["blob", ring(blob, 0)],
    ["petal", ring(flower(6, 0.05), 0)],
    ["bloom", ring(flower(8, 0.09), 0)],
    ["tri", ring(tri, -Math.PI / 2)],
    ["circle", ring(function () { return 1; }, 0)]
  ];
  var GAME = ["squircle", "arch", "cookie", "blob", "petal"];
  var APP = ["bloom", "cookie", "tri", "squircle", "blob"];
  var defs = null;
  function hash(s) {
    var h = 7, i;
    s = String(s);
    for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }
  window.DECK_SHAPES = [["auto", "Авто"], ["squircle", "Сквиркл"], ["cookie", "Печенье"], ["bloom", "Цветок"], ["blob", "Капля"], ["tri", "Треугольник"], ["circle", "Круг"], ["arch", "Арка"], ["petal", "Лепесток"]];
  window.deckShapeDefs = function () {
    if (defs !== null) return defs;
    var out = "<svg class=" + Q + "hm-defs" + Q + " width=" + Q + "0" + Q + " height=" + Q + "0" + Q + " aria-hidden=" + Q + "true" + Q + " focusable=" + Q + "false" + Q + "><defs>";
    LIST.forEach(function (s) {
      out += "<clipPath id=" + Q + "hm-s-" + s[0] + Q + " clipPathUnits=" + Q + "objectBoundingBox" + Q + ">" + s[1] + "</clipPath>";
    });
    defs = out + "</defs></svg>";
    return defs;
  };
  window.deckShapeClass = function (entry, kind) {
    var e = entry || {};
    var k = kind || e.kind;
    if (k === "store" || k === "together") return "hm-sh-squircle";
    var pref = typeof config !== "undefined" && config ? (k === "app" ? config.appShape : config.gameShape) : "auto";
    if (pref && pref !== "auto" && LIST.some(function (s) { return s[0] === pref; })) return "hm-sh-" + pref;
    var pool = k === "app" ? APP : GAME;
    return "hm-sh-" + pool[hash(e.key || e.name || "") % pool.length];
  };
})();
