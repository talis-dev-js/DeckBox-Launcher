"use strict";

/* Минимальный читатель zip: ничего не пишет на диск, жёсткие лимиты. */

const zlib = require("node:zlib");

const LIMITS = Object.freeze({
    files: 1000,
    file: 16 * 1024 * 1024,
    total: 64 * 1024 * 1024,
    name: 160
});

const NAME_RE = /^[A-Za-z0-9._\/-]+$/;

function safeName(name) {
    if (name.length > LIMITS.name || !NAME_RE.test(name)) return false;
    if (name.startsWith("/")) return false;

    return name.split("/").every(
        part => part && part !== "." && part !== ".."
    );
}

function open(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 22) {
        throw new Error("это не zip-архив");
    }

    let eocd = -1;
    const lowest = Math.max(0, buffer.length - 22 - 65535);

    for (let i = buffer.length - 22; i >= lowest; i--) {
        if (buffer.readUInt32LE(i) === 0x06054b50) {
            eocd = i;
            break;
        }
    }

    if (eocd < 0) throw new Error("это не zip-архив");

    const count = buffer.readUInt16LE(eocd + 10);
    const size = buffer.readUInt32LE(eocd + 12);
    const offset = buffer.readUInt32LE(eocd + 16);

    if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) {
        throw new Error("zip64 не поддерживается");
    }

    if (count > LIMITS.files) throw new Error("слишком много файлов в архиве");
    if (offset + size > eocd) throw new Error("повреждён каталог архива");

    const entries = new Map();
    let pos = offset;
    let total = 0;

    for (let i = 0; i < count; i++) {
        if (pos + 46 > buffer.length || buffer.readUInt32LE(pos) !== 0x02014b50) {
            throw new Error("повреждён каталог архива");
        }

        const flags = buffer.readUInt16LE(pos + 8);
        const method = buffer.readUInt16LE(pos + 10);
        const packed = buffer.readUInt32LE(pos + 20);
        const unpacked = buffer.readUInt32LE(pos + 24);
        const nameLen = buffer.readUInt16LE(pos + 28);
        const extraLen = buffer.readUInt16LE(pos + 30);
        const commentLen = buffer.readUInt16LE(pos + 32);
        const attrs = buffer.readUInt32LE(pos + 38);
        const local = buffer.readUInt32LE(pos + 42);
        const next = pos + 46 + nameLen + extraLen + commentLen;

        if (next > buffer.length) throw new Error("повреждён каталог архива");

        const name = buffer.toString("utf8", pos + 46, pos + 46 + nameLen);

        pos = next;

        if (name.endsWith("/")) continue;

        if (flags & 1) throw new Error("зашифрованные архивы запрещены");

        if (((attrs >>> 16) & 0xf000) === 0xa000) {
            throw new Error("символические ссылки в архиве запрещены");
        }

        if (!safeName(name)) {
            throw new Error("недопустимое имя в архиве: " + JSON.stringify(name.slice(0, 60)));
        }

        if (entries.has(name)) throw new Error("дубликат файла в архиве: " + name);
        if (method !== 0 && method !== 8) throw new Error("неподдерживаемое сжатие: " + name);
        if (unpacked > LIMITS.file) throw new Error("файл слишком большой: " + name);

        total += unpacked;

        if (total > LIMITS.total) throw new Error("распакованный размер слишком велик");

        entries.set(name, { method, packed, unpacked, local });
    }

    function read(name) {
        const entry = entries.get(name);

        if (!entry) return null;

        const p = entry.local;

        if (p + 30 > buffer.length || buffer.readUInt32LE(p) !== 0x04034b50) {
            throw new Error("повреждён файл в архиве: " + name);
        }

        const start = p + 30 + buffer.readUInt16LE(p + 26) + buffer.readUInt16LE(p + 28);
        const end = start + entry.packed;

        if (end > buffer.length) throw new Error("повреждён файл в архиве: " + name);

        const raw = buffer.subarray(start, end);

        const data = entry.method === 0
            ? Buffer.from(raw)
            : zlib.inflateRawSync(raw, { maxOutputLength: entry.unpacked + 1 });

        if (data.length !== entry.unpacked) {
            throw new Error("размер файла не совпал: " + name);
        }

        return data;
    }

    return Object.freeze({
        names: () => [...entries.keys()],
        has: name => entries.has(name),
        read,
        size: entries.size
    });
}

module.exports = { open, LIMITS };
