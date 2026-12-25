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

/* Запрос к Steam. 2 игрока: категория 24 (Shared/Split Screen). 3 и 4: тег 4840 («4 Player Local»). */
function togetherQuery(n) {
    n = Number(n) || 0;

    if (n >= 3) return { category: 0, tag: 4840 };
    if (n === 2) return { category: 24, tag: 0 };

    return { category: 0, tag: 0 };
}

function togetherCategory(n) {
    return togetherQuery(n).category;
}

/* Тег «4 Player Local» ставит сообщество, поэтому для 3 и 4 игроков пометка уверенная, а выше четырёх честный предел. */
function togetherNote(n) {
    n = Number(n) || 0;

    if (n < 2) return "";
    if (n === 2) return "Подходит на двоих";
    if (n === 3) return "Подходит на троих";
    if (n === 4) return "Подходит на четверых";

    return "Максимум на четверых";
}

/* Имена найденных геймпадов для списка на экране. Steam создаёт виртуальные геймпады, поэтому имена нужны пользователю. */
function togetherNames(list) {
    return togetherPads(list).map(pad => {
        const raw = String(pad.id || "").split("(")[0].trim().slice(0, 40);

        return raw || "Геймпад";
    });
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

const TOGETHER_JOINED = ["", "", "Игрок 2 в игре", "Игрок 3 в игре", "Игрок 4 в игре"];

/* Событие острова при смене числа геймпадов: рост — «Игрок N в игре», спад — новый заголовок. */
function togetherJoin(prev, now) {
    prev = Math.max(0, Number(prev) || 0);
    now = Math.max(0, Number(now) || 0);

    if (now === prev) return "";
    if (now > prev) return now >= TOGETHER_JOINED.length ? "Нас больше четырёх" : TOGETHER_JOINED[now];

    return now >= 1 ? togetherTitle(now) : "";
}

function togetherShelfTitle(n) {
    n = Number(n) || 0;

    if (n === 2) return "Игры на двоих";
    if (n === 3) return "Игры на троих";
    if (n === 4) return "Игры на четверых";

    return "Игры на всю компанию";
}
