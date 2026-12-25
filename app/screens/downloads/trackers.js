// TRACKERS-001: свои трекеры для magnet-ссылок
const TRACKER_MAX = 30;

function trackerValid(text) {
    text = String(text || "").trim();

    const low = text.toLowerCase();

    if (text.length < 10 || text.length > 300) return "";

    if (
        !low.startsWith("udp://") &&
        !low.startsWith("http://") &&
        !low.startsWith("https://")
    ) return "";

    for (let i = 0; i < text.length; i += 1) {
        const code = text.charCodeAt(i);

        if (code <= 32 || code > 126) return "";

        if (
            code === 34 || code === 39 || code === 60 ||
            code === 62 || code === 96
        ) return "";
    }

    return text;
}

function trackerList() {
    if (!Array.isArray(config.trackers)) return [];

    return config.trackers
        .map(item => trackerValid(item))
        .filter((item, index, all) => item && all.indexOf(item) === index)
        .slice(0, TRACKER_MAX);
}

function withTrackers(link) {
    link = String(link || "").trim();

    const list = trackerList();

    if (!list.length || link.toLowerCase().indexOf("magnet:?") !== 0) {
        return link;
    }

    let out = link;

    for (const url of list) {
        if (
            out.indexOf(encodeURIComponent(url)) !== -1 ||
            out.indexOf(url) !== -1
        ) continue;

        out += "&tr=" + encodeURIComponent(url);
    }

    return out.length <= 16000 ? out : link;
}
