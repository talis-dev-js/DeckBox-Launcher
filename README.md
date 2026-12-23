# DeckBox

A console-style interface for Linux, controlled with a gamepad. A fullscreen shell for your living room: browse Steam, watch YouTube and Twitch and manage downloads from the couch, no mouse needed.

> ⚠️ **Beta 0.0.1.** Everything works, but expect bugs, and the UI is still changing.

## Features
- **Home**: time-of-day greeting and Steam recommendations
- **Apps**: launchers for YouTube and Twitch
- **Store**: Steam storefront
- **YouTube** (TV interface) and **Twitch** (stick-driven cursor)
- **Downloads**: torrent files and magnet links (Transmission)
- **Favorites** and **search** with an on-screen keyboard
- **Stats**
- **Control Center** and **settings**: themes, accents, personalization
- **Gamepad Lab**: a standalone page to test your controller (open `tools/gamepad-lab/gamepad-lab.html` in a browser)
- **Mewo**: a pixel-art mascot in the "Island"

## Controls
`A` confirm · `B` back · `X` extra action · `Select+Start` exit YouTube/Twitch

## Requirements
- Linux
- Python 3
- Node.js and npm
- Transmission (only for torrent downloads; on Arch: `sudo pacman -S transmission-cli`)
- Optional, used by the Control Center: `nmcli` (Wi-Fi), `bluetoothctl` (Bluetooth) and a few other system tools

## Install and run
```bash
git clone https://github.com/talis-dev-js/DeckBox-Launcher.git
cd DeckBox-Launcher
npm install
python3 launcher.py
```

| Command | What it does |
|---|---|
| `python3 launcher.py` | normal launch |
| `python3 launcher.py --dev` | developer mode |
| `python3 launcher.py --browser` | run in a browser, no Electron |
| `python3 launcher.py --electron` | run in an Electron window |

## Known limitations
- No automatic discovery of installed games and apps yet: the Apps screen has only YouTube and Twitch.
- Achievements have no screen yet.
- The local Transmission daemon listens on 127.0.0.1 only and has no password.
- The daemon is stopped when DeckBox exits (set `DECKUI_KEEP_TORRENTD=1` to keep it running).
- Steam store region comes from the system locale; set `DECKUI_STEAM_CC=us` to override.

## Status
Version 0.0.1 (beta). Linux only for now. There are no prebuilt packages (AppImage, deb) yet, so install from source.

## License and credits
Code: [MIT](LICENSE). Icons, fonts and mascot: [third-party notices](THIRD-PARTY-NOTICES.md).

The mascot is based on the cat Mewo from OMORI (c) OMOCAT. DeckBox is an unofficial fan project, not affiliated with or endorsed by OMOCAT. The project license does not cover the mascot.

## По-русски
DeckBox: консольная оболочка для Linux с управлением геймпадом. Это бета, возможны баги. Установка описана выше, язык меняется в настройках.

Маскот основан на коте Mewo из игры OMORI (c) OMOCAT. Проект неофициальный и с OMOCAT не связан.

## Feedback
Found a bug or have an idea? Open an [issue](../../issues).
