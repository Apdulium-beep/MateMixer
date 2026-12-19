<div align="center">

# MateMixer

**Turn your tablet into a touch mixer for Windows.**

[![Windows 11](https://img.shields.io/badge/Windows_11-x64-2378D4?style=flat-square)](https://github.com/Apdulium-beep/MateMixer/releases/latest)
![.NET 10](https://img.shields.io/badge/.NET-10-7149C6?style=flat-square)
![Languages](https://img.shields.io/badge/panel_languages-8-0E8278?style=flat-square)
![Connection](https://img.shields.io/badge/Wi--Fi_%2B_USB-local-303844?style=flat-square)

[**Download for Windows**](https://github.com/Apdulium-beep/MateMixer/releases/latest) · [Инструкция на русском](README.ru.md) · [Report an issue](https://github.com/Apdulium-beep/MateMixer/issues)

![Studio with six independent faders and live peak meters](docs/studio.png)

</div>

Turn down the game, mute your mic or skip a track without leaving the window you're working in. MateMixer runs in the Windows tray. Your tablet opens a local web panel using a QR code.

## Three ways to mix

**Studio** keeps long vertical faders, peak indicators and dBFS scales side by side. **Paper** moves navigation to the left and gives you horizontal tracks. **Orbit** puts a bank of dials under your fingertips. Drag a dial up or down to adjust its level.

| Paper | Orbit |
|:---:|:---:|
| [![Paper — horizontal tracks](docs/paper.png)](docs/paper.png) | [![Orbit — rotary controls](docs/orbit.png)](docs/orbit.png) |

Open the gear icon to mix any theme with **vertical faders, capsules, horizontal tracks or dials**. The tablet remembers your choice for each address. Screenshots use simulated channels and levels.

## Beyond volume

| Panel | Controls |
| --- | --- |
| Mixer | Default output, microphone and individual Windows audio sessions. Channels rearrange when apps open or close. |
| Player | Album art, title, source selection, play and pause, previous and next, seeking and 10-second jumps. Availability depends on the Windows media session. |
| Profiles | Save mixes for games, work and night use in the tablet browser. Recalling a profile will never unmute a muted mic. |
| Deck | Up to 128 buttons, 16 per page. Choose labels, icons, colors and positions. Add trusted programs from the PC window. |

**Tablet languages** · Русский · English · Español · Português · Deutsch · Français · 简体中文 · 日本語

The Windows connection window is in Russian. Some built-in program shortcuts depend on where apps are installed. If a shortcut is missing, add the EXE or LNK on the PC and edit the key on your tablet.

## Connect in a minute

1. Download the [latest ZIP](https://github.com/Apdulium-beep/MateMixer/releases/latest), extract it and start **MateMixer.exe**. No separate .NET installation is needed.
2. Select your PC’s private network address in the dropdown. Connect the tablet to the same trusted network. If prompted, allow access on private networks only.
3. Scan the QR code, open the link in your browser and tap the full-screen button. The gear icon opens language and appearance settings.

**USB** · Extract [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools) next to the executable so that `platform-tools/adb.exe` exists. Enable USB debugging, connect a data cable, approve your own PC on the tablet and run `USB.cmd`. Select the USB address and scan its QR code. Disable USB debugging after use.

**Privacy** · The QR link grants control of volume, microphone mute and configured actions. Keep it private. HTTP and WebSocket traffic is unencrypted. Use a trusted LAN or USB and never forward TCP port 48731 to the internet. A new key is issued each time the app starts. The PC opens the microphone while a panel is connected to compute peak levels. It sends numbers, not audio. Media metadata and artwork are available to connected panels.

## Build and test

On Windows x64 with the .NET 10 SDK, run the following in PowerShell.

```powershell
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o dist
dotnet bin/Release/net10.0-windows10.0.19041.0/win-x64/MateMixer.dll --test
```

For browser checks install Node.js and Microsoft Edge, then run `npm ci --prefix tests`, `node tests/panel.test.cjs` and `node tests/themes.cjs`. The last command also refreshes the gallery above using demo data.

Built with [NAudio](https://github.com/naudio/NAudio), [QRCoder](https://github.com/codebude/QRCoder), .NET and Windows media controls. [Dependency notices](notices/).
