#!/usr/bin/env python3

from pathlib import Path
from http.server import (
    ThreadingHTTPServer,
    BaseHTTPRequestHandler
)

import argparse
import mimetypes
import os
import shutil
import subprocess
import threading
from urllib.parse import urlparse, unquote
ROOT = Path(__file__).resolve().parent

parser = argparse.ArgumentParser()

parser.add_argument(
    "--dev",
    action="store_true"
)

parser.add_argument(
    "--browser",
    action="store_true"
)

parser.add_argument(
    "--electron",
    action="store_true"
)

args = parser.parse_args()

os.chdir(ROOT)

electron_candidates = [
    ROOT / "electron-runtime/electron",
    ROOT / "node_modules/electron/dist/electron"
]

electron = next(
    (
        file for file in electron_candidates
        if file.is_file() and os.access(file,os.X_OK)
    ),
    None
)

if not electron:
    system_electron = shutil.which("electron")

    if system_electron:
        electron = Path(system_electron)

# TORRENTD-013 begin: локальный Transmission из ./torrent
if not args.browser:
    try:
        import sys as _sys
        _td = ROOT / "tools" / "torrentd.py"
        if _td.is_file():
            import atexit as _atexit, socket as _socket

            def _td_open():
                try:
                    with _socket.create_connection(("127.0.0.1", 9091), timeout=0.5):
                        return True
                except OSError:
                    return False

            def _td_stop():
                try:
                    subprocess.run(
                        [_sys.executable, str(_td), "stop"],
                        cwd=ROOT, timeout=10, check=False
                    )
                except Exception as _e:
                    print("torrentd stop:", _e)

            _td_was_open = _td_open()
            subprocess.run(
                [_sys.executable, str(_td), "start"],
                cwd=ROOT, timeout=20, check=False
            )
            # гасим демон при выходе, только если запустили его мы
            if (
                not _td_was_open
                and _td_open()
                and os.environ.get("DECKUI_KEEP_TORRENTD") != "1"
            ):
                _atexit.register(_td_stop)
    except Exception as _error:
        print("torrentd:", _error)
# TORRENTD-013 end

if electron and not args.browser:
    env = os.environ.copy()

    env["DECKUI_DEV"] = "1" if args.dev else "0"

    print("DeckBox 0.0.1 beta — Electron")
    print("Режим:", "DEV" if args.dev else "CONSOLE")

    try:
        result = subprocess.run(
            [
                str(electron),
                *([] if os.environ.get("DECKUI_WAYLAND") == "1" else ["--ozone-platform=x11"]),
                str(ROOT)
            ],
            cwd=ROOT,
            env=env
        )

        if result.returncode == 0:
            raise SystemExit(0)

        if args.electron:
            raise SystemExit(result.returncode)

        print(
            "Electron завершился с кодом:",
            result.returncode
        )

        print("Пробуем Chromium...")

    except OSError as error:
        print("Ошибка Electron:",error)

        if args.electron:
            raise SystemExit(1)

if args.electron and not electron:
    raise SystemExit(
        "Исполняемый файл Electron отсутствует."
    )

chromium = (
    shutil.which("chromium")
    or shutil.which("google-chrome")
    or shutil.which("chromium-browser")
)

if not chromium:
    raise SystemExit(
        "Установи Chromium: sudo pacman -S chromium"
    )

# SERVE-031: раздаём только index.html, app/ и assets/ (бэкенд .cjs/.py не отдаём)
SERVE_DIRS = {"app", "assets"}
SERVE_DENY_EXT = {".cjs", ".py"}


def resolve_path(url_path):
    rel = unquote(url_path).lstrip("/") or "index.html"

    try:
        target = (ROOT / rel).resolve()
        parts = target.relative_to(ROOT.resolve()).parts
    except (ValueError, OSError):
        return None

    if not parts:
        return None

    if parts != ("index.html",) and parts[0] not in SERVE_DIRS:
        return None

    if target.suffix.lower() in SERVE_DENY_EXT:
        return None

    if any(part.startswith(".") for part in parts):
        return None

    return target if target.is_file() else None


class Handler(BaseHTTPRequestHandler):

    def do_GET(self):
        path = urlparse(self.path).path

        file = resolve_path(path)

        if file is None:
            self.send_error(404)
            return

        if not file.is_file():
            self.send_error(404)
            return

        data = file.read_bytes()

        mime = (
            mimetypes.guess_type(file.name)[0]
            or "application/octet-stream"
        )

        self.send_response(200)

        self.send_header(
            "Content-Type",
            mime + "; charset=utf-8"
        )

        self.send_header(
            "Content-Length",
            str(len(data))
        )

        self.send_header("Cache-Control","no-store")

        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt="", *args):  # SERVE-008
        if not options_dev:
            return
        try:
            print(fmt % args if args else fmt)
        except Exception:
            print(fmt, *args)

options_dev = args.dev

try:
    server = ThreadingHTTPServer(
        ("127.0.0.1",8788),
        Handler
    )
except OSError:
    raise SystemExit(
        "Порт 8788 занят. Закрой предыдущий DeckBox."
    )

threading.Thread(
    target=server.serve_forever,
    daemon=True
).start()

mode = "dev" if args.dev else "console"

url = f"http://127.0.0.1:8788/?mode={mode}"

profile = (
    Path.home()
    / ".local"
    / "share"
    / "deckui"
    / "chromium-profile"
)

profile.mkdir(parents=True,exist_ok=True)

command = [
    chromium,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-session-crashed-bubble",
    f"--user-data-dir={profile}"
]

if args.dev:
    command += [
        "--window-size=1440,900",
        f"--app={url}"
    ]
else:
    command += [
        "--kiosk",
        "--start-fullscreen",
        url
    ]

print("DeckBox 0.0.1 beta — Chromium")
print("Режим:",mode)
print("Адрес:",url)

print(
    "В браузерном режиме недоступны "
    "системные функции Electron."
)

try:
    subprocess.run(command)
finally:
    server.shutdown()
    server.server_close()
