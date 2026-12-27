let keyboardActive = false;
let keyboardLanguage = "ru";
let keyboardText = "";
let keyboardIndex = 0;
let keyboardTarget = "search";
let keyboardUpper = false;

let keyboardPreviousFocus = 0;

let runtimeDetails = null;

const extraPalettes = {
    peach:{ hue:16, saturation:30, lightness:94, dark:true },
    paper:{
        hue:45,
        saturation:13,
        lightness:94,
        dark:false
    },
    pistachio:{
        hue:90,
        saturation:29,
        lightness:93,
        dark:false
    },
    blueberry:{
        hue:232,
        saturation:31,
        lightness:93,
        dark:false
    },
    terracotta:{
        hue:20,
        saturation:38,
        lightness:90,
        dark:false
    },
    ocean:{
        hue:196,
        saturation:28,
        lightness:92,
        dark:false
    },
    coffee:{
        hue:27,
        saturation:21,
        lightness:91,
        dark:true
    },
    rain:{
        hue:193,
        saturation:15,
        lightness:89,
        dark:false
    },
    sand:{
        hue:39,
        saturation:40,
        lightness:91,
        dark:false
    }
};

