function bytes(value) {
    if (!Number.isFinite(value)) return "—";

    if (value >= 1024 ** 3) {
        return `${(value / 1024 ** 3).toFixed(1)} ГБ`;
    }

    if (value >= 1024 ** 2) {
        return `${(value / 1024 ** 2).toFixed(1)} МБ`;
    }

    return `${Math.round(value / 1024)} КБ`;
}

function button(action,text,style="secondary") {
    return `
        <button class="${style}" data-action="${action}">
            ${text}
        </button>
    `;
}

function progress(value) {
    return `
        <div class="progress">
            <div style="width:${clamp(value,0,100)}%"></div>
        </div>
    `;
}

function card(action,title,iconName) {
    return `
        <button class="card" data-action="${action}">
            <div class="icon-box">
                ${icon(iconName)}
            </div>

            <strong>${esc(title)}</strong>
        </button>
    `;
}

function option(action,title,subtitle,iconName,right="") {
    return `
        <button class="option" data-action="${action}">
            ${icon(iconName)}

            <div class="option-copy">
                <strong class="ellipsis">${esc(title)}</strong>
                ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}
            </div>

            <div class="option-value">
                ${right || icon("chevron-right")}
            </div>
        </button>
    `;
}

function heading(title,subtitle="") {
    return `
        <div class="page-heading">
            <h1>${esc(title)}</h1>
            <p>${esc(subtitle)}</p>
        </div>
    `;
}

function empty(iconName,title,description,actions="") {
    return `
        <div class="empty">
            ${icon(iconName)}
            <h2>${esc(title)}</h2>
            <p>${esc(description)}</p>
            ${actions}
        </div>
    `;
}
