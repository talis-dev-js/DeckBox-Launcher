/* Загрузки */

function downloadPage() {
    const size = innerHeight >= 900 ? 5 : 4;

    const visible = paginate(dlOrdered(downloads),size);

    const top = `
        <div class="page-heading">
            <div class="dl-title">
                <h1>Загрузки</h1>
                ${dlSummary()}
            </div>

            <div class="actions">
                ${button(
                    "add-magnet",
                    `${icon("plus")} Magnet`,
                    "primary"
                )}

                ${button(
                    "add-torrent-file",
                    `${icon("plus")} .torrent`
                )}

                ${button(
                    "open-downloads-dir",
                    "Папка"
                )}

                ${button(
                    "refresh-downloads",
                    icon("refresh-cw")
                )}
            </div>
        </div>
    `;

    if (!transmissionOnline) {
        return top + empty(
            "cloud-off",
            "Transmission не подключён",
            "Необходимо запустить локальный Transmission RPC."
        );
    }

    if (!visible.length) {
        return top + empty(
            "package-open",
            "Очередь пуста",
            "Добавь Magnet-ссылку для начала загрузки."
        );
    }

    return top + dlList(visible);
}

let syncing = false;

async function syncDownloads() {
    if (!window.deck || syncing) return;

    syncing = true;

    try {
        const previous = downloads;

        downloads = await window.deck.downloads();

        transmissionOnline = true;

        for (const item of downloads) {
            const old = previous.find(
                entry => entry.id === item.id
            );

            if (
                old &&
                old.percentDone < 1 &&
                item.percentDone >= 1
            ) {
                notify(`Загружено · ${item.name}`);
            }
        }
    } catch {
        transmissionOnline = false;
        downloads = [];
    } finally {
        syncing = false;
    }

    if (
        view === "downloads" &&
        !islandOpen &&
        $("modal").classList.contains("hidden") &&
        config.configured
    ) {
        render(false,true);
    }

    updateWidgets();
    updateIsland();
}

// TORRENT-018: добавление .torrent-файлов
async function torrentFileDialog() {
    if (
        !window.deck ||
        typeof window.deck.torrentFiles !== "function"
    ) {
        toast("Необходим Electron");
        return;
    }

    let files = [];

    try {
        files = await window.deck.torrentFiles();
    } catch {
        toast("Не удалось прочитать папки");
        return;
    }

    if (!files.length) {
        modal(`
            <h2>Файлы .torrent</h2>

            <p>
                Не нашёл ни одного. Положи файл в «Загрузки»,
                на рабочий стол или в папку torrent/watch
                рядом с DeckBox.
            </p>

            <div class="actions">
                ${button("add-torrent-file", "Обновить")}
                ${button("close", "Закрыть")}
            </div>
        `);

        return;
    }

    modal(`
        <h2>Выбери .torrent</h2>

        <div class="option-list" style="max-height:60vh;overflow:auto">
            ${files.map(file =>
                option(
                    "pick-torrent:" + file.index,
                    file.name,
                    bytes(file.size),
                    "download"
                )
            ).join("")}
        </div>

        <div class="actions">
            ${button("close", "Отмена")}
        </div>
    `);
}

async function pickTorrent(index) {
    try {
        await window.deck.addTorrentFile(Number(index));

        closeModal();
        notify("Загрузка добавлена");

        await syncDownloads();
    } catch {
        toast("Не удалось добавить. Transmission запущен?");
    }
}

function magnetDialog() {
    modal(`
        <h2>Новая загрузка</h2>

        <p>Вставь Magnet-ссылку из буфера обмена.</p>

        <input
            id="magnet"
            placeholder="magnet:?xt=urn:btih:..."
        >

        <div class="actions">
            ${button("clipboard","Из буфера")}
            ${button("start-download","Загрузить","primary")}
            ${button("close","Отмена")}
        </div>
    `);
}

function torrentDialog(id) {
    const item = downloads.find(
        entry => entry.id === Number(id)
    );

    if (!item) return;

    modal(`
        <h2>${esc(item.name)}</h2>

        <p>
            ${Math.round(item.percentDone*100)}% ·
            ${bytes(item.totalSize)}
        </p>

        <div class="actions">
            ${button(
                `${item.status === 0 ? "resume" : "pause"}:${id}`,
                item.status === 0 ? "Продолжить" : "Пауза",
                "primary"
            )}

            ${button(`remove:${id}`,"Убрать из списка")}
            ${button("close","Назад")}
        </div>
    `);
}

