/* TOGETHER-001 · «Нас трое»: подсчёт геймпадов и подбор игр. Без DOM, чтобы проверять тестом. */

const TOGETHER_TITLES = [
    "Геймпады не найдены",
    "Ты один",
    "Нас двое",
    "Нас трое",
    "Нас четверо"
];

const TOGETHER_LINES = [
    "Нажми любую кнопку на геймпаде, чтобы я его увидел.",
    "Подключи ещё геймпад, и я подберу игры на компанию.",
    "Вас двое. Вот игры на двоих.",
    "Вас трое. Вот игры на троих.",
    "Вас четверо. Вот игры на четверых."
];

function togetherPads(list) {
    const out = [];

    for (const pad of Array.from(list || [])) {
        if (pad && pad.connected !== false) out.push(pad);
    }

    return out;
}

function togetherCount(list) {
    return togetherPads(list).length;
}

function togetherTitle(n) {
    n = Math.max(0, Number(n) || 0);

    return n >= TOGETHER_TITLES.length ? "Нас больше четырёх" : TOGETHER_TITLES[n];
}

function togetherLine(n) {
    n = Math.max(0, Number(n) || 0);

    return n >= TOGETHER_LINES.length ? "Вас больше четырёх. Вот игры на всю компанию." : TOGETHER_LINES[n];
}

/* Категория Steam для запроса: 24 = Shared/Split Screen. Для одного игрока фильтра нет. */
function togetherCategory(n) {
    return Number(n) >= 2 ? 24 : 0;
}

/* Steam не указывает число игроков на одном экране, поэтому для 3+ честная пометка: «возможно». */
function togetherNote(n) {
    n = Number(n) || 0;

    if (n < 2) return "";
    if (n === 2) return "Подходит на двоих";
    if (n === 3) return "Возможно, на троих";
    if (n === 4) return "Возможно, на четверых";

    return "Возможно, на всех";
}

function togetherSort(items, installed) {
    const have = new Set(Array.from(installed || []).map(Number));
    const rank = game => (have.has(Number(game.id)) ? 0 : game.isFree ? 1 : 2);

    return (Array.isArray(items) ? items : [])
        .map((game, index) => ({ game, index }))
        .sort((a, b) => rank(a.game) - rank(b.game) || a.index - b.index)
        .map(entry => entry.game);
}

function togetherRandom(items, rnd) {
    if (!Array.isArray(items) || !items.length) return null;

    const r = typeof rnd === "function" ? rnd() : Math.random();

    return items[Math.min(items.length - 1, Math.max(0, Math.floor(r * items.length)))];
}
