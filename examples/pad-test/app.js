(function () {
    var log = document.getElementById("last") && document.getElementById("log");
    var last = document.getElementById("last");
    var count = document.getElementById("count");
    var n = 0;
    var backAt = 0;

    function on(name, fn) {
      function h(e) {
        if (e.__padtest) return;
        e.__padtest = true;
        fn(e);
      }
      window.addEventListener(name, h);
      document.addEventListener(name, h);
    }

    function add(text) {
      var li = document.createElement("li");
      li.textContent = text;
      log.insertBefore(li, log.firstChild);
      while (log.children.length > 8) log.removeChild(log.lastChild);
    }

    on("deck:button", function (e) {
      var name = e.detail && e.detail.name;
      last.textContent = "Последняя кнопка: " + name;
      add("Кнопка " + name);
    });

    on("deck:back", function (e) {
      var now = Date.now();
      if (now - backAt > 2000) {
        e.preventDefault();
        backAt = now;
        add("B: нажмите ещё раз, чтобы выйти");
      }
    });

    ["b1", "b2", "b3"].forEach(function (id) {
      document.getElementById(id).addEventListener("click", function () {
        n += 1;
        count.textContent = "Нажатий A: " + n;
        add("Клик: " + id);
      });
    });

    document.getElementById("sel").addEventListener("change", function (e) {
      add("Список: " + e.target.value);
    });

    document.getElementById("name").addEventListener("input", function (e) {
      add("Текст: " + e.target.value);
    });

    document.getElementById("rng").addEventListener("input", function (e) {
      document.getElementById("rv").textContent = e.target.value;
    });

    document.getElementById("exit").addEventListener("click", function () {
      if (window.DeckApp) window.DeckApp.exit();
    });
  })();
