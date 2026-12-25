#!/usr/bin/env python3
"""Пересобирает store/apps/index.json по файлам *.deckapp (имя, версия, sha256).

Запускать после любой правки файла в store/apps/:
    python3 tools/deckapp-index.py
Флаг "preinstall" сохраняется у уже известных приложений; у новых он false.
"""
import hashlib
import io
import json
import zipfile


def manifest_of(data):
    if data[:2] == b"PK":
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            return json.loads(z.read("manifest.json").decode("utf-8"))
    return json.loads(data.decode("utf-8"))

from pathlib import Path

DIR = Path(__file__).resolve().parents[1] / "store" / "apps"
INDEX = DIR / "index.json"

old = {}
if INDEX.exists():
    old = {a["id"]: a for a in json.loads(INDEX.read_text("utf-8")).get("apps", [])}

rows = []
for file in sorted(DIR.glob("*.deckapp")):
    data = file.read_bytes()
    m = manifest_of(data)
    rows.append((m.get("order", 100), m["id"], {
        "id": m["id"],
        "name": m["name"],
        "version": m["version"],
        "description": m.get("description", ""),
        "category": m.get("category", "apps"),
        "brand": m.get("brand", "#6750a4"),
        "file": file.name,
        "sha256": hashlib.sha256(data).hexdigest(),
        "preinstall": bool(old.get(m["id"], {}).get("preinstall", False)),
    }))

rows.sort(key=lambda r: (r[0], r[1]))
INDEX.write_text(
    json.dumps({"schema": 1, "apps": [r[2] for r in rows]}, indent=2, ensure_ascii=False) + "\n",
    "utf-8",
)
print("index.json:", len(rows), "приложений")
