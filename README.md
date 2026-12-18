<div align="center">

# <img src="./images/aurora/icon.png" width="64" height="64" alt=""> Neon

A minimal, privacy-first VRChat companion: your friends and history, clear insights, a mic mixer with noise suppression and chatbox tools.

</div>

Neon (formerly Aurora, and before that Aura) is a personal fork of [VRCX](https://github.com/vrcx-team/VRCX) (MIT licensed) by xoliexen. It keeps VRCX's features (friends, worlds, the feed, the game log, favorites, moderation) under a new, minimal interface. It is not made by or affiliated with VRChat Inc. or the VRCX team.

## What is different

- **A calm, minimal look:** Neon Dark and Neon Light, flat surfaces, one accent colour (or grayscale), its own icon set and logo. The old pink look is still in the theme list as Neon Pink.
- **A sidebar that makes sense:** grouped into People, Worlds, Insights and Neon, with the Neon tools one click away.
- **Mic:** mixes one app's music with your voice into a virtual cable, with noise suppression (fans, keyboard, room noise), bass boost, up to 500% voice and 1000% music, and it turns on by itself when VRChat opens.
- **Insights:** time played per day, your week as a heat map, who you spend time with, when friends come online, friends over time, where you hang out and how many people you meet.
- **Chatbox:** live text in the VRChat chatbox with pages and integrations (time, music, system stats...). Pages can be hidden, shown and reordered, the status lines can be hidden with one button, and the box is refreshed every 2 seconds so it never fades. The typewriter's typing bubble is its own switch (off by default).
- **Speech to text:** talk and it becomes text on your PC (NVIDIA Parakeet, much faster than Whisper, CPU only; English only (Parakeet v2, the default) or all 25 languages (Moondream's Parakeet Ultra or v3) can be chosen), then goes into the chatbox. Pick your microphone (it is read by a small Rust helper at the device's own sample rate, with the Windows built-in capture as a switchable fallback), it keeps listening until you press the button again, a dialogue boost evens out quiet speech, and long text is split into numbered `1/3`, `2/3` messages. The first use downloads the model (about 670 MB). Nothing leaves your PC.
- **Space drag:** move your play space by grabbing the air with a controller. Reset puts you back at the starting position and the next drag starts from there. "Set current position as base" saves a position that Neon returns to.
- **Friend request alerts:** a notice when someone who sent you a friend request (new, old or ignored, with how long ago) is in your instance, so you do not have to add people just to know who they are. A small corner panel in VR can be switched on from the SteamVR dashboard.
- **Instance watch:** flags blocked people, your watch list and new accounts when they join. You can also add words, and anyone who joins with one in their name goes on the watch list automatically.
- **SteamVR dashboard:** buttons for the mic, speech to text, space drag, the requests panel and more, without taking the headset off.
- **Automations:** alarms and timers, and a status that switches itself while chosen friends are online.
- **Data safety:** daily database backups, and Neon never deletes your time together or online history.
- **Data cleanup and app lock:** remove clutter (invites, expired notifications, caches), and an optional PIN.
- **No calls home:** the crash reporter is off; the updater only reads this repository's releases.
- **Safe by design:** no auto-kick, bulk moderation or other automation that can get an account banned.

## Get the app

1. Go to the [Releases page](https://github.com/kx2158/neon/releases/latest) and download **`Neon_Setup_x64.exe`**. That one file is all you need.
2. Run it. If you have VRCX installed, Neon replaces it, copies your data to `Documents\Neon-backups` as a safety backup (the data itself stays where it is, so your history, favorites and settings carry over), and puts **Neon** shortcuts on your desktop and Start menu.
3. Open **Neon**. It starts in Neon Dark.

After that Neon updates itself: it checks this repository's releases and offers new versions in the app (`Settings > System`).

### About the Windows warning

Windows SmartScreen or Defender may say "unknown publisher" or flag the installer. That is because the installer is not code-signed yet (signing certificates cost money or need an application) and new files have no download reputation. The whole source is in this repository, and every installer is built from it by GitHub Actions in the open (`.github/workflows/neon-windows.yml`), so you can read exactly what goes into it or build it yourself. Do not turn off Defender or add folder exclusions for Neon. To report a false positive, Microsoft takes submissions at https://www.microsoft.com/wdsi/filesubmission.

### Notes

- The name shown in the app is **Neon**. The program is `Neon.exe`. The installer replaces an older Aurora install by itself and your data carries over. Internal settings keys keep their old `Aurora_*` and `Aura_*` prefixes on purpose, so your saved settings are not lost.
- Speech to text, space drag and the SteamVR features need Windows. They cannot be tried in the browser preview, and they were only built and unit tested by automated checks, so tell me if something misbehaves on a real PC.
- Neon installs over VRCX and takes over its data (it is moved to `%APPDATA%\Neon`). Do not run stock VRCX and Neon at the same time. Back up that folder before the first run if you want to be extra safe.
- This is a hobby project and has had little testing on real machines. If something breaks, open an issue.

## Build it yourself

Needs Node 24 or newer and the .NET 10 SDK.

```
npm install
npm run dev        # UI preview in the browser
npm run prod       # production UI build
```

The Windows app is built from `Dotnet/VRCX-Cef.csproj`, and the installer from `Installer/installer.nsi`. See `.github/workflows/neon-windows.yml` for the exact steps.

## Customizing

`MY_VERSION.md` explains what was changed, where things live (themes, settings, database, log parsing), how to rename the app, and how to pull in upstream VRCX fixes later.

## Credits and license

Neon is built on VRCX by the VRCX team and contributors, released under the MIT license. The license and copyright notice are kept in `LICENSE`. VRChat is a trademark of VRChat Inc.

## Fork it

See [docs/GUIDE.md](docs/GUIDE.md) for how the code is laid out, how to add settings, pages and features, and how to restyle the app.
