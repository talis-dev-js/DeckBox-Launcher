function achievementsPage() {
    const list = window.DeckEvolution?.achievements?.list() || [];
    const done = list.filter(item => item.unlocked).length;
    const visible = paginate(list, 4);
    return `
        ${heading("Достижения", `${done} из ${list.length}`)}
        <div class="history-grid">
            ${visible.map(item => option(
                "noop",
                item.title,
                item.unlocked
                    ? "Получено " + new Date(item.date).toLocaleDateString("ru-RU")
                    : "Закрыто · " + item.description,
                "history",
                item.unlocked ? icon("check") : ""
            )).join("")}
        </div>
        <div class="actions">
            ${button("back", "Назад")}
        </div>
    `;
}

document.addEventListener("click", event => {
    if (!event.target.closest("[data-action=achievements]")) return;
    event.stopImmediatePropagation();
    open("achievements");
}, true);
