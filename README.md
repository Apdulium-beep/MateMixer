<div align="center">

# MateMixer 2.1

**A touch mixer, media player and shortcut deck for your Windows PC.**

[![Latest release](https://img.shields.io/github/v/release/Apdulium-beep/MateMixer?style=flat-square&color=146d64)](https://github.com/Apdulium-beep/MateMixer/releases/latest)
![Windows 11 x64](https://img.shields.io/badge/Windows_11-x64-2378D4?style=flat-square)
![Languages](https://img.shields.io/badge/panel_languages-8-0E8278?style=flat-square)
![Connection](https://img.shields.io/badge/Wi--Fi_%2B_USB-local-303844?style=flat-square)

[**Windows x64 ZIP**](https://github.com/Apdulium-beep/MateMixer/releases/download/v2.1.0/MateMixer-v2.1.0-win-x64.zip) · [**Android APK**](https://github.com/Apdulium-beep/MateMixer/releases/download/v2.1.0/MateMixer-v2.1.0-android.apk) · [Инструкция на русском](README.ru.md) · [Report an issue](https://github.com/Apdulium-beep/MateMixer/issues)

[![Home in Liquid Glass with music, app volume, microphone, system graphs and shortcuts](docs/home.png)](docs/home.png)

</div>

Turn down your game, mute the mic and skip a track without leaving the game window. MateMixer runs in the Windows tray. Scan its QR code to open the controls on your tablet in landscape orientation.

## New in 2.1

The light ribbon moves even in silence. Music lifts the wave and each channel glows with its own audio level. The meters and spectrum still show only real audio. In standby the wave runs below the clock and player.

Open **Settings → Lighting & motion** to preview **Soft**, **Live** (default), **Vivid** or **Off**. Apply your choice to save it for this device and its native Android mixer. System reduced motion turns off the effects. Update both the Windows host and Android app for the full set of effects.

## Features

**Android companion** · Install the signed APK on Android 8 or later. Open MateMixer on Windows, select your private address and scan its QR code inside the app. You can paste the link instead. Tap **Android** in the panel for the native multitouch mixer. Use **Panel** to return to the shared WebView dashboard. Android Back opens connection controls. A current Android System WebView is recommended. Physical vibration requires a vibration motor.

**Automatic profiles** · Save a mix, then open **Profiles → Auto profiles** and choose an app. Windows keeps a snapshot, including after the tablet disconnects. The foreground app has priority. Refresh a rule to copy an updated mix. A profile never unmutes a muted microphone.

**Macros and OBS Studio** · Combine two to twelve actions on one key. Add up to five seconds before each step and twenty seconds total. Set up OBS WebSocket 5 on the PC under **Android и OBS**. Enter the local port and password there. Use **Deck → OBS** for scenes, recording, pause and streaming. Recording and stream start and stop ask for confirmation.

| Profiles and saved levels | OBS scene and recording controls |
|:---:|:---:|
| [![Saved mixes](docs/profiles.png)](docs/profiles.png) | [![OBS Studio panel](docs/obs.png)](docs/obs.png) |

**Player and standby** · Tap the spectrum icon to see 32 frequency bands of the default Windows output. The moon opens the clock and player. In Settings you can select an idle timer, pick local wallpaper and save up to five custom themes.

[![Standby with clock, track, microphone and live spectrum](docs/standby.png)](docs/standby.png)

## Make Home your own

Tap **Widgets** to change sizes, swap tiles by dragging and hide controls you rarely use. Pick up to eight shortcuts from the Deck or add your saved profiles. Tap the album cover for the full player or a graph for the PC monitor.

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

**Extra metrics** · GPU power depends on NVIDIA driver support. CPU temperature and package power require HWiNFO Shared Memory Support. Foreground game FPS requires RivaTuner Statistics Server (RTSS). Install and configure these separately if needed. No drivers or overlays are installed by MateMixer.

*Screenshots use simulated channels, music, OBS scenes and readings.*

## Connect in a minute

1. Download the [latest Windows ZIP](https://github.com/Apdulium-beep/MateMixer/releases/latest), extract it and start **MateMixer.exe**. The .NET runtime is included.
2. Connect both devices to the same trusted network. Select your PC’s private address in the MateMixer window. If Windows asks, allow access on private networks only.
3. Scan the QR code, open the link in your tablet browser and tap **Full screen**.

The Android APK is optional. For automatic reconnection after a PC restart, enable the persistent QR option in **Android и OBS** on the PC, save, then scan the new code. Keep the link private. Uncheck the option or rotate its key to revoke persistent access.

**USB** · Extract [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools) next to the executable so that `platform-tools/adb.exe` exists. Enable USB debugging, connect a data cable, approve your own PC on the tablet and run `USB.cmd`. Select the USB address and scan its QR code. Disable USB debugging after use.

**Updating** · Exit MateMixer from the tray, replace the executable, restart it and scan the new QR code. Keep the same network address to reuse the browser’s saved settings. The Windows connection window is in Russian. If a built-in shortcut is missing, add the EXE or LNK on the PC and edit the key on your tablet.

**Privacy** · A QR link grants control of audio, microphone mute, profiles, permitted actions and any enabled OBS integration. HTTP and WebSocket traffic is unencrypted. Use a trusted LAN or USB and never forward TCP port 48731 to the internet. Session keys change at startup unless persistent pairing is selected. Windows protects saved connection settings with DPAPI. The Android app uses Android Keystore and decodes QR images locally. The PC opens the microphone for peak metering while a panel is connected. The optional spectrum uses output loopback. Only numerical levels, app names and icons, media metadata, artwork and metrics are sent. Audio stays on the PC.

## Build and test

On Windows x64 with the .NET 10 SDK, run the following in PowerShell.

```powershell
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o dist
dotnet bin/Release/net10.0-windows10.0.19041.0/win-x64/MateMixer.dll --test
```

For browser checks install Node.js and Microsoft Edge, then run these commands from the project root. The last three tests refresh the gallery using demo data. They use built-in symbols when local demo icons are unavailable.

```powershell
npm ci --prefix tests
node tests/panel.test.cjs
node tests/lighting.cjs
node tests/themes.cjs
node tests/home.cjs
node tests/v2.cjs
```

Run a Debug build with the same test argument for synthetic FFT, sensor, automatic mixing, pairing and local OBS protocol tests. To build Android, use PowerShell 7 on Windows, JDK 17, Android SDK platform 36 and build-tools 36.0.0.

~~~powershell
.\android\build.ps1
.\android\test.ps1
~~~

The build checks the ZXing download, creates a local signing identity on first use and verifies the signed APK in **bin/android**. Keep the generated **.private** directory private and backed up. Its protected password is tied to your Windows account. Self-built APKs have their own signing identity.

Built with [NAudio](https://github.com/naudio/NAudio), [QRCoder](https://github.com/codebude/QRCoder), [ZXing](https://github.com/zxing/zxing), .NET and Windows media controls. [Windows notices](notices/) · [Android notices](android/notices/).
