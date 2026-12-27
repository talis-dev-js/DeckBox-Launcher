const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = "/sys/class/power_supply";
const PAD = /controller|gamepad|nintendo|joy-?con|xbox|dualsense|dualshock/i;
const LEVELS = { Full: 100, High: 75, Normal: 50, Low: 15, Critical: 5 };

async function read(dir, file) {
    try {
        return (await fs.readFile(path.join(dir, file), "utf8")).trim();
    } catch {
        return "";
    }
}

async function scan() {
    let names = [];
    try {
        names = await fs.readdir(ROOT);
    } catch {
        return [];
    }
    const result = [];
    for (const name of names) {
        const dir = path.join(ROOT, name);
        if (await read(dir, "scope") !== "Device") continue;
        if (!PAD.test(name + " " + await read(dir, "model_name"))) continue;
        const capacity = await read(dir, "capacity");
        const level = capacity ? Number(capacity) : LEVELS[await read(dir, "capacity_level")];
        if (!Number.isFinite(level)) continue;
        result.push({ level, charging: await read(dir, "status") === "Charging" });
    }
    return result;
}

exports.register = ipcMain => ipcMain.handle("pad-battery", scan);
