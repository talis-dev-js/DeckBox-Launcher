#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""torrentd: локальный Transmission в папке проекта.
   python3 tools/torrentd.py start | stop | status"""
import json, os, shutil, signal, socket, subprocess, sys, time
import urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "torrent"
CONF, DL, INC = BASE / "config", BASE / "downloads", BASE / "incomplete"
WATCH = BASE / "watch"
PID = BASE / "daemon.pid"
PORT = 9091


def binary():
    local = BASE / "bin" / "transmission-daemon"
    if local.is_file():
        local.chmod(local.stat().st_mode | 0o111)
        return str(local)
    return shutil.which("transmission-daemon")


def port_open():
    s = socket.socket()
    s.settimeout(0.5)
    try:
        return s.connect_ex(("127.0.0.1", PORT)) == 0
    finally:
        s.close()


def rpc(method):
    url = "http://127.0.0.1:%d/transmission/rpc" % PORT
    body = json.dumps({"method": method}).encode()
    sid = ""
    for _ in range(2):
        req = urllib.request.Request(url, body, {"X-Transmission-Session-Id": sid})
        try:
            with urllib.request.urlopen(req, timeout=3) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code != 409:
                raise
            sid = e.headers.get("X-Transmission-Session-Id", "")
    return None


def daemon_conf():
    # каталог конфигурации (-g) у уже работающего transmission-daemon
    try:
        for d in Path("/proc").iterdir():
            if not d.name.isdigit():
                continue
            try:
                args = d.joinpath("cmdline").read_bytes().split(b"\0")
            except OSError:
                continue
            if not args or not args[0].endswith(b"transmission-daemon"):
                continue
            if b"-g" in args:
                i = args.index(b"-g")
                if i + 1 < len(args):
                    return os.fsdecode(args[i + 1])
    except OSError:
        pass
    return None


def fix_paths(cfg):
    # settings.json мог приехать из другой копии проекта:
    # чиним только пути вида .../torrent/..., которых нет на диске
    try:
        data = json.loads(cfg.read_text("utf-8"))
    except (OSError, ValueError):
        return
    changed = False
    for key, want in (("download-dir", DL), ("incomplete-dir", INC)):
        cur = data.get(key)
        if not isinstance(cur, str) or not cur:
            continue
        old = Path(cur)
        if old != want and old.parent.name == "torrent" and not old.exists():
            print("Путь %s устарел, заменяю на %s" % (cur, want))
            data[key] = str(want)
            changed = True
    if changed:
        cfg.write_text(json.dumps(data, indent=2, ensure_ascii=False), "utf-8")


def start():
    if port_open():
        conf = daemon_conf()
        if conf and Path(conf).resolve() != CONF.resolve():
            print("ВНИМАНИЕ: порт %d занят демоном из другой копии проекта." % PORT)
            print("Его конфиг: %s" % conf)
            print("Загрузки пойдут туда, а не в %s" % DL)
            print("Остановить его: transmission-remote 127.0.0.1:%d --exit" % PORT)
            return
        return print("Уже запущен на порту %d." % PORT)
    exe = binary()
    if not exe:
        sys.exit("transmission-daemon не найден.\n"
                 "Установи: sudo pacman -S transmission-cli\n"
                 "или положи бинарник в torrent/bin/transmission-daemon")
    for d in (CONF, DL, INC, WATCH):
        d.mkdir(parents=True, exist_ok=True)
    cfg = CONF / "settings.json"
    if not cfg.is_file():  # демон перезаписывает файл при выходе, поэтому создаём только если нет
        cfg.write_text(json.dumps({
            "download-dir": str(DL),
            "incomplete-dir": str(INC),
            "incomplete-dir-enabled": True,
            "rpc-port": PORT,
            "rpc-bind-address": "127.0.0.1",
            "rpc-authentication-required": False,
            "rpc-whitelist-enabled": True,
            "rpc-whitelist": "127.0.0.1",
            "start-added-torrents": True,
        }, indent=2), "utf-8")
    fix_paths(cfg)
    subprocess.run([exe, "-g", str(CONF), "-x", str(PID)], check=False)
    for _ in range(40):
        if port_open():
            return print("Запущен. Загрузки: %s" % DL)
        time.sleep(0.25)
    sys.exit("Демон не поднялся. Смотри: journalctl --since '2 min ago' | grep -i transmission")


def _is_transmission(pid):
    try:
        cmdline = Path("/proc/%d/cmdline" % pid).read_bytes()
    except OSError:
        return False
    return b"transmission-daemon" in cmdline


def stop():
    try:
        pid = int(PID.read_text().strip())
    except (FileNotFoundError, ValueError):
        print("Не запущен (или нет PID-файла).")
        return
    if not _is_transmission(pid):
        print("PID %d не принадлежит transmission-daemon — не останавливаю." % pid)
        return
    try:
        os.kill(pid, signal.SIGTERM)
        print("Остановлен.")
    except ProcessLookupError:
        print("Не запущен (процесс уже завершён).")


def status():
    if not port_open():
        return print("Порт %d закрыт: демон не запущен." % PORT)
    try:
        a = (rpc("session-get") or {}).get("arguments", {})
        print("OK · Transmission %s · загрузки: %s" % (a.get("version"), a.get("download-dir")))
    except Exception as e:
        print("Порт открыт, но RPC не отвечает:", e)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    {"start": start, "stop": stop, "status": status}.get(cmd, status)()
