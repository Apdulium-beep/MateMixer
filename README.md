<div align="center">

# MateMixer

**A touch mixer, media player and shortcut deck for your Windows PC.**

[![Latest release](https://img.shields.io/github/v/release/Apdulium-beep/MateMixer?style=flat-square&color=146d64)](https://github.com/Apdulium-beep/MateMixer/releases/latest)
![Windows 11 x64](https://img.shields.io/badge/Windows_11-x64-2378D4?style=flat-square)
![Languages](https://img.shields.io/badge/panel_languages-8-0E8278?style=flat-square)
![Connection](https://img.shields.io/badge/Wi--Fi_%2B_USB-local-303844?style=flat-square)

[**Download for Windows**](https://github.com/Apdulium-beep/MateMixer/releases/latest) · [Инструкция на русском](README.ru.md) · [Report an issue](https://github.com/Apdulium-beep/MateMixer/issues)

[![Home in Liquid Glass with music, app volume, microphone, system graphs and shortcuts](docs/home.png)](docs/home.png)

</div>

Turn down your game, mute the mic and skip a track without leaving the game window. MateMixer runs in the Windows tray. Scan its QR code to open the controls on your tablet in landscape orientation.

## Make Home your own

**New in 1.1.0** · Tap **Widgets** to change sizes, swap tiles by dragging and hide controls you rarely use. Pick up to eight shortcuts from the Deck or add your saved profiles. Tap the album cover for the full player or a graph for the PC monitor.

In **Mixer → Channels**, pin up to four apps, change their order or hide them. Home fits as many priority channels as the screen allows. Hiding an app leaves its sound unchanged. Windows icons help you spot the right fader and shortcut at a glance.

## Four ways to mix

| Liquid Glass · translucent capsule faders | Studio · vertical faders and peak meters |
|:---:|:---:|
| [![Liquid Glass mixer](docs/glass.png)](docs/glass.png) | [![Studio mixer](docs/studio.png)](docs/studio.png) |
| **Paper · horizontal tracks and side navigation** | **Orbit · rotary controls** |
| [![Paper mixer](docs/paper.png)](docs/paper.png) | [![Orbit mixer](docs/orbit.png)](docs/orbit.png) |

Open the gear icon to choose a theme, control style, start screen and language. You can also switch Windows icons off. Drag an Orbit dial up or down to change volume. The browser remembers your preferences for each PC address.

**Tablet languages** · Русский · English · Español · Português · Deutsch · Français · 简体中文 · 日本語

## Six screens

| Screen | What you can do |
| --- | --- |
| Home | Combine the player, mixer, microphone, monitor, shortcut keys and profiles on a single screen. |
| Mixer | Adjust the default output, microphone and individual Windows audio sessions. Watch live signal meters beside each control. |
| Player | Choose a Windows media source, see album art, play, pause, skip and seek. Seeking and artwork depend on the source. |
| Profiles | Save mixes for games, work and night use in the tablet browser. Recalling a profile leaves a muted microphone muted. |
| Deck | Customize up to 128 keys, 16 per page. Set actions, labels, icons, colors and positions. Add trusted programs from the PC window. |
| Monitor | Follow CPU load, RAM and network traffic. Supported NVIDIA drivers also report GPU load, VRAM, temperature and sometimes fan speed. |

| Player · album art and seeking | Deck · app shortcuts and controls |
|:---:|:---:|
| [![Player with album art and timeline](docs/player.png)](docs/player.png) | [![Customizable shortcut deck](docs/deck.png)](docs/deck.png) |

## Watch your PC while you play

[![CPU, memory, GPU, VRAM, temperature and network graphs](docs/monitor.png)](docs/monitor.png)

Monitor graphs show up to a minute of readings. The tablet requests a sample about once a second while the monitor or its widget is visible. Network rates combine active Ethernet and Wi-Fi adapters. GPU metrics use the first NVIDIA device available through NVML. When GPU readings are unavailable, the other graphs expand to fill the screen. A dash marks an unavailable reading.

*Gallery screenshots use demo channels, music and sensor data.*

## Connect in a minute

1. Download the [latest Windows ZIP](https://github.com/Apdulium-beep/MateMixer/releases/latest), extract it and start **MateMixer.exe**. The .NET runtime is included.
2. Connect both devices to the same trusted network. Select your PC’s private address in the MateMixer window. If Windows asks, allow access on private networks only.
3. Scan the QR code, open the link in your tablet browser and tap **Full screen**.

**USB** · Extract [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools) next to the executable so that `platform-tools/adb.exe` exists. Enable USB debugging, connect a data cable, approve your own PC on the tablet and run `USB.cmd`. Select the USB address and scan its QR code. Disable USB debugging after use.

**Updating** · Exit MateMixer from the tray, replace the executable, restart it and scan the new QR code. Keep the same network address to reuse the browser’s saved settings. The Windows connection window is in Russian. If a built-in shortcut is missing, add the EXE or LNK on the PC and edit the key on your tablet.

**Privacy** · The QR link grants control of volume, microphone mute and configured actions. Keep it private. HTTP and WebSocket traffic is unencrypted. Use a trusted LAN or USB and never forward TCP port 48731 to the internet. A new key is issued each time the app starts. The PC opens the microphone while a panel is connected to compute peak levels. Audio stays on the PC. Connected panels can read levels, app names and icons, media metadata, artwork and system metrics.

## Build and test

On Windows x64 with the .NET 10 SDK, run the following in PowerShell.

```powershell
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o dist
dotnet bin/Release/net10.0-windows10.0.19041.0/win-x64/MateMixer.dll --test
```

For browser checks install Node.js and Microsoft Edge, then run these commands from the project root. The last two tests refresh the gallery using demo data. They use built-in symbols when local demo icons are unavailable.

```powershell
npm ci --prefix tests
node tests/panel.test.cjs
node tests/themes.cjs
node tests/home.cjs
```

Built with [NAudio](https://github.com/naudio/NAudio), [QRCoder](https://github.com/codebude/QRCoder), .NET and Windows media controls. [Dependency notices](notices/).
