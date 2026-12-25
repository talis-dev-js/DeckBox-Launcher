#!/usr/bin/env python3
"""Инструмент разработчика пакетов .deckapp (schema 2).

  deckapp.py new <папка>               создать приложение из шаблона
  deckapp.py validate <папка|файл>     проверить манифест, файлы и лимиты
  deckapp.py pack <папка> [-o файл]    собрать <id>.deckapp
  deckapp.py install <файл>            поставить в папку приложений DeckBox
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXAMPLE = ROOT / "examples" / "hello-deck"

ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,31}$")
VERSION_RE = re.compile(r"^\d{1,4}\.\d{1,4}\.\d{1,4}$")
CATEGORY_RE = re.compile(r"^[a-z0-9-]{1,24}$")
BRAND_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
HOST_RE = re.compile(r"^(?=.{4,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$")
PATH_RE = re.compile(r"^[A-Za-z0-9._/-]{1,160}$")
CONTROL_RE = re.compile(r"[\x00-\x1f\x7f]")

MAX_ARCHIVE = 32 * 1024 * 1024
MAX_FILES = 1000
MAX_FILE = 16 * 1024 * 1024
MAX_TOTAL = 64 * 1024 * 1024
MAX_ICON = 128 * 1024
TEXT_EXT = {".html", ".htm", ".js", ".mjs", ".css", ".svg"}


def path_ok(value):
    return (
        bool(PATH_RE.match(value))
        and not value.startswith("/")
        and not value.startswith("__deck/")
        and all(part not in ("", ".", "..") for part in value.split("/"))
    )


def check(names, read):
    """Возвращает (manifest, errors, warnings)."""
    errors = []
    warnings = []
    names = list(names)

    if "manifest.json" not in names:
        return None, ["manifest.json не найден в корне пакета"], warnings

    try:
        m = json.loads(read("manifest.json").decode("utf-8-sig"))
    except Exception as error:
        return None, ["manifest.json: " + str(error)], warnings

    if not isinstance(m, dict):
        return None, ["manifest.json должен быть объектом"], warnings

    def text(key, limit, required=False):
        value = m.get(key)

        if value is None:
            if required:
                errors.append(key + ": обязательное поле")
            return ""

        if not isinstance(value, str) or len(value) > limit or CONTROL_RE.search(value):
            errors.append(key + ": строка до " + str(limit) + " символов без управляющих")
            return ""

        value = value.strip()

        if required and not value:
            errors.append(key + ": пустое значение")

        return value

    if m.get("schema") != 2:
        errors.append("schema: для пакета нужно 2")

    app_id = text("id", 32, True)

    if app_id and not ID_RE.match(app_id):
        errors.append("id: только a-z, 0-9 и дефис, до 32 символов")

    text("name", 40, True)

    version = text("version", 16, True)

    if version and not VERSION_RE.match(version):
        errors.append("version: нужен вид 1.2.3")

    text("author", 40)
    text("description", 240)

    category = text("category", 24) or "apps"

    if not CATEGORY_RE.match(category):
        errors.append("category: только a-z, 0-9 и дефис")

    brand = text("brand", 7) or "#6750a4"

    if not BRAND_RE.match(brand):
        errors.append("brand: нужен цвет вида #rrggbb")

    hosts = m.get("hosts", [])

    if not isinstance(hosts, list) or len(hosts) > 16:
        errors.append("hosts: список до 16 доменов")
        hosts = []

    for host in hosts:
        if not isinstance(host, str) or host != host.lower() or not HOST_RE.match(host):
            errors.append("hosts: недопустимый домен " + json.dumps(host))

    entry = text("entry", 160) or "index.html"

    if not path_ok(entry) or not re.search(r"\.html?$", entry, re.I):
        errors.append("entry: нужен путь к html-файлу")
    elif entry not in names:
        errors.append("entry: файл " + entry + " не найден в пакете")

    icon = text("icon", 160)

    if icon:
        if not path_ok(icon) or not re.search(r"\.(png|svg)$", icon, re.I):
            errors.append("icon: нужен путь к png или svg")
        elif icon not in names:
            errors.append("icon: файл " + icon + " не найден в пакете")
        elif len(read(icon)) > MAX_ICON:
            errors.append("icon: больше " + str(MAX_ICON) + " байт")
    else:
        warnings.append("icon не указан: в лаунчере будет буква вместо иконки")

    if len(names) > MAX_FILES:
        errors.append("файлов больше " + str(MAX_FILES))

    total = 0

    for name in names:
        if not path_ok(name):
            errors.append("недопустимое имя файла: " + json.dumps(name))
            continue

        size = len(read(name))
        total += size

        if size > MAX_FILE:
            errors.append(name + ": больше " + str(MAX_FILE) + " байт")

        if Path(name).suffix.lower() in TEXT_EXT:
            body = read(name).decode("utf-8", "replace")

            if re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body, re.I) and name.endswith((".html", ".htm")):
                warnings.append(name + ": инлайн-скрипт заблокирован CSP, вынеси код в .js-файл")

            if re.search(r"\son[a-z]+\s*=\s*[\"]", body, re.I) and name.endswith((".html", ".htm")):
                warnings.append(name + ": атрибуты onclick= и подобные заблокированы CSP, используй addEventListener")

            for host in set(re.findall(r"https://([a-z0-9.-]+)", body)):
                if host not in hosts and host not in ("www.w3.org",):
                    warnings.append(name + ": обращение к " + host + ", которого нет в hosts (будет заблокировано)")

    if total > MAX_TOTAL:
        errors.append("суммарный размер больше " + str(MAX_TOTAL) + " байт")

    return m, errors, warnings


def collect(src):
    files = []

    for item in sorted(src.rglob("*")):
        rel = item.relative_to(src).as_posix()

        if item.is_symlink():
            raise SystemExit("символические ссылки запрещены: " + rel)

        if item.is_dir():
            continue

        if any(part.startswith(".") or part == "__pycache__" for part in rel.split("/")):
            continue

        files.append(rel)

    return files


def report(errors, warnings):
    for line in warnings:
        print("  предупреждение:", line)

    for line in errors:
        print("  ОШИБКА:", line)


def inspect(target):
    target = Path(target)

    if target.is_dir():
        names = collect(target.resolve())
        return check(names, lambda rel: (target / rel).read_bytes())

    with zipfile.ZipFile(target) as zf:
        names = [n for n in zf.namelist() if not n.endswith("/")]
        data = {n: zf.read(n) for n in names}

    return check(names, lambda rel: data[rel])


def cmd_validate(args):
    manifest, errors, warnings = inspect(args.target)
    report(errors, warnings)

    if errors:
        return 1

    print("OK:", manifest["id"], manifest["version"])
    return 0


def cmd_pack(args):
    src = Path(args.folder).resolve()
    files = collect(src)
    manifest, errors, warnings = check(files, lambda rel: (src / rel).read_bytes())
    report(errors, warnings)

    if errors:
        return 1

    out = Path(args.output) if args.output else Path.cwd() / (manifest["id"] + ".deckapp")
    order = ["manifest.json"] + [rel for rel in files if rel != "manifest.json"]

    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in order:
            info = zipfile.ZipInfo(rel, (1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            zf.writestr(info, (src / rel).read_bytes())

    size = out.stat().st_size

    if size > MAX_ARCHIVE:
        out.unlink()
        print("ОШИБКА: пакет больше", MAX_ARCHIVE, "байт")
        return 1

    digest = hashlib.sha256(out.read_bytes()).hexdigest()
    print("собрано:", out, "(" + str(size) + " байт)")
    print("sha256:", digest)
    return 0


def cmd_install(args):
    source = Path(args.file)
    manifest, errors, warnings = inspect(source)
    report(errors, warnings)

    if errors:
        return 1

    base = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))
    dest = Path(args.dir) if args.dir else base / "deckui" / "apps"
    dest.mkdir(parents=True, exist_ok=True)
    target = dest / (manifest["id"] + ".deckapp")
    shutil.copyfile(source, target)
    print("установлено:", target)
    return 0


def cmd_new(args):
    dest = Path(args.folder)

    if dest.exists():
        print("ОШИБКА: папка уже существует:", dest)
        return 1

    shutil.copytree(EXAMPLE, dest)

    slug = re.sub(r"[^a-z0-9-]+", "-", dest.name.lower()).strip("-")[:32] or "my-app"
    path = dest / "manifest.json"
    manifest = json.loads(path.read_text("utf-8"))
    manifest["id"] = args.id or slug
    manifest["name"] = args.name or dest.name
    path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf-8")

    print("создано:", dest)
    print("дальше: python3 tools/deckapp.py pack", dest)
    return 0


def main():
    parser = argparse.ArgumentParser(description="Пакеты .deckapp для DeckBox")
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("new")
    p.add_argument("folder")
    p.add_argument("--id")
    p.add_argument("--name")
    p.set_defaults(run=cmd_new)

    p = sub.add_parser("validate")
    p.add_argument("target")
    p.set_defaults(run=cmd_validate)

    p = sub.add_parser("pack")
    p.add_argument("folder")
    p.add_argument("-o", "--output")
    p.set_defaults(run=cmd_pack)

    p = sub.add_parser("install")
    p.add_argument("file")
    p.add_argument("--dir")
    p.set_defaults(run=cmd_install)

    args = parser.parse_args()
    sys.exit(args.run(args))


if __name__ == "__main__":
    main()
