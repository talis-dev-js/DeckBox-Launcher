function themesPage() {
    
    const extraThemes = Object.entries(extraPalettes).map(
        ([name,palette]) => ({
            name:name[0].toUpperCase()+name.slice(1),
            colors:deckTonal(
                palette.hue,
                palette.saturation,
                palette.dark,
                palette.lightness
            )
        })
    );

    const all = [
        ...themes,
        customTheme(),
        ...extraThemes
    ];


    const size = narrow() ? 6 : 8;

    const visible = paginate(all,size);

    return `
        ${heading(
            "Темы оформления",
            `${all.length} вариантов`
        )}

        <div class="themes-grid">
            ${visible.map((theme,index) => {
                const id = page*size+index;
                const color = theme.colors;

                return `
                    <button
                        class="theme-card"
                        data-action="theme:${id}"
                    >
                        <div
                            class="theme-preview"
                            style="background:${color[0]}"
                        >
                            <i style="background:${color[6]}"></i>
                            <i style="background:${color[1]}"></i>
                            <i style="background:${color[5]}"></i>
                        </div>

                        <div class="theme-title">
                            <strong>${theme.name}</strong>

                            ${config.theme === id
                                ? icon("circle-check")
                                : ""}
                        </div>
                    </button>
                `;
            }).join("")}
        </div>
    `;
}

function customThemePage() {
    return `
        ${heading("Моя тема","Изменения сохраняются автоматически")}

        <div class="option-list" style="flex:1">

            ${slider(
                "customHue",
                "Оттенок",
                "Выбери основной цвет",
                "palette",
                0,360,"°"
            )}

            ${slider(
                "customSaturation",
                "Насыщенность",
                "Интенсивность цвета",
                "droplets",
                0,80
            )}

            ${slider(
                "customLightness",
                "Яркость",
                "Яркость светлого фона",
                "sun",
                78,98
            )}

            ${toggle(
                "customDark",
                "Тёмный вариант",
                "Использовать тёмную палитру",
                "moon"
            )}

            ${option(
                "random-theme",
                "Случайная палитра",
                "Попробовать другое сочетание",
                "shuffle"
            )}

            ${option(
                "save-theme",
                "Готово",
                "Вернуться к настройкам",
                "check"
            )}
        </div>
    `;
}

