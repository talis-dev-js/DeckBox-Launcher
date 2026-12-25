/* Установка .deckapp из файла */
(function () {
    "use strict";

    var list = [];
    var current = null;
    var working = false;

    function t(value) {
        return esc(String(value == null ? "" : value));
    }

    function sizeText(n) {
        if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
        return Math.max(1, Math.round(n / 1024)) + " KB";
    }

    function hidden() {
        return $("modal").classList.contains("hidden");
    }

    function showList() {
        current = null;

        if (!list.length) {
            modal(`
                <h2>Установка из файла</h2>
                <p>Файлы .deckapp не найдены.</p>
                <p>Положите файл в «Загрузки» или на флешку и нажмите «Обновить».</p>
                <div class="actions">
                    ${button("di-open", "Обновить", "primary")}
                    ${button("close", "Закрыть")}
                </div>
            `);
            return;
        }

        var rows = list.slice(0, 8).map(function (f) {
            return button(
                "di-pick:" + Number(f.n),
                t(f.name) + " <small>" + t(f.where) + " · " + t(sizeText(f.size)) + "</small>"
            );
        }).join("");

        modal(`
            <h2>Установка из файла</h2>
            <p>Выберите файл</p>
            <div style="display:flex;flex-direction:column;gap:.6rem;margin-bottom:1rem">${rows}</div>
            <div class="actions">
                ${button("di-open", "Обновить")}
                ${button("close", "Закрыть", "primary")}
            </div>
        `);
    }

    function showError(title, message) {
        current = null;

        modal(`
            <h2>${title}</h2>
            <p>${t(message)}</p>
            <div class="actions">
                ${button("di-list", "Назад")}
                ${button("close", "Закрыть", "primary")}
            </div>
        `);
    }

    function showConfirm(info) {
        current = { n: info.n, hash: info.hash };

        var old = info.installed;
        var other = !!old && !info.sameAuthor;
        var same = !!old && old.version === info.version;
        var label = !old ? "Установить" : same ? "Переустановить" : "Обновить";
        var hosts = Array.isArray(info.hosts) ? info.hosts : [];

        var net = hosts.length
            ? `<p>Доступ в интернет</p><p class="ellipsis">${t(hosts.join(", "))}</p>`
            : `<p>Без доступа к интернету</p>`;

        var cancel = button("close", "Отмена");
        var go = button("di-yes", label, other ? "danger" : "primary");

        modal(`
            <h2>${t(info.name)}</h2>
            <p><span>Автор</span>: ${t(info.author)} · <span>Версия</span>: ${t(info.version)}</p>
            ${info.description ? `<p>${t(info.description)}</p>` : ""}
            ${info.kind === 1 ? `<p>Это обёртка над сайтом.</p>` : ""}
            ${net}
            ${old ? `<p><span>Сейчас установлено</span>: ${t(old.name)} · ${t(old.version)} · ${t(old.author)}</p>` : ""}
            ${other ? `<p style="color:#ff6b6b">Внимание: это приложение другого автора. Оно заменит установленное и получит его данные входа.</p>` : ""}
            <p>Приложение не проверено магазином DeckBox. Устанавливайте только то, чему доверяете.</p>
            <div class="actions">
                ${other ? cancel + go : go + cancel}
            </div>
        `);
    }

    async function open() {
        if (!window.deck || !window.deck.deckappScan) {
            notify("Нужен запуск в Electron");
            return;
        }

        if (working) return;

        working = true;

        modal(`
            <h2>Установка из файла</h2>
            <p>Ищу файлы…</p>
            <div class="actions">${button("close", "Отмена")}</div>
        `);

        try {
            list = await window.deck.deckappScan();
        } catch {
            list = [];
        }

        working = false;

        if (!Array.isArray(list)) list = [];
        if (hidden()) return;

        showList();
    }

    async function pick(arg) {
        var n = Number(arg);

        if (!Number.isInteger(n) || working) return;

        working = true;

        modal(`
            <h2>Проверка файла</h2>
            <p>Читаю пакет…</p>
            <div class="actions">${button("close", "Отмена")}</div>
        `);

        var info;

        try {
            info = await window.deck.deckappInspect(n);
        } catch {
            info = { ok: false, error: "Не удалось прочитать файл" };
        }

        working = false;

        if (hidden()) return;

        if (!info || !info.ok) {
            showError("Файл не подходит", info && info.error);
            return;
        }

        showConfirm(info);
    }

    async function install() {
        if (!current || working) return;

        working = true;

        var result;

        try {
            result = await window.deck.deckappInstallFile(current.n, current.hash);
        } catch {
            result = { ok: false, error: "Ошибка установки" };
        }

        working = false;

        if (result && result.ok) {
            current = null;
            closeModal();
            notify("Установлено");
            loadApps();
            return;
        }

        showError("Не удалось установить", result && result.error);
    }

    function handle(name, arg) {
        switch (name) {
            case "di-open": return open();
            case "di-list": if (list.length) { showList(); return; } return open();
            case "di-pick": return pick(arg);
            case "di-yes": return install();
        }
    }

    window.DeckInstall = { handle: handle };
})();
