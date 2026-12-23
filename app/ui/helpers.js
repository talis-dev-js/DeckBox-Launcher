const icon = name =>
    `<i data-lucide="${name}"></i>`;

const clamp = (v,min,max) =>
    Math.max(min, Math.min(max,v));

const esc = value => String(value).replace(
    /[&<>"']/g,
    character => ({
        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#39;"
    })[character]
);

function icons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

