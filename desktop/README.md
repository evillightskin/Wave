# Wave desktop app (Windows, Linux, ChromeOS and Mac) with Discord status

Made by lightskinsuicide.

This folder turns the Wave web app into a real desktop program. When Discord is open on the same computer,
your profile shows "Listening to Wave" with the song, artist, time bar and "Wave.mp4 · made by lightskinsuicide".

## Build the installers on GitHub (no tools needed on your computer)

1. Upload this whole `desktop` folder to the same repository as Wave's `index.html` (so it sits next to it).
2. In the repository: Add file → Create new file. Name it `.github/workflows/desktop.yml` and paste in the
   contents of `desktop-workflow.yml`. Commit.
3. Open the Actions tab → "Build Wave desktop app" → Run workflow. Pick what to build: "Windows and Linux" (the
   normal choice), Windows, Linux, Mac or Everything.
4. When it finishes (about 10–15 minutes), the files are on the release called `desktop` (Releases on the right of the
   repository page), and the website's download buttons find them by themselves:
   `Wave Setup.exe` (Windows); `Wave-x64.AppImage`, `.deb`, `.rpm` and `.tar.gz` (Linux; the .deb is also for ChromeOS);
   and the same four as `Wave-arm64.…` (ARM computers: Raspberry Pi, ARM Chromebooks and laptops). If the .rpm step fails,
   the rest is still published (that step is allowed to fail).
   electron-builder names these files its own way (`amd64`, `x86_64`, `aarch64`); the build renames them to the fixed
   `Wave-x64.*` / `Wave-arm64.*` names and removes the old Linux files from the release before uploading.

Run step 3 again whenever you change Wave, so the desktop app gets the new version.

## Discord picture

In the Discord Developer Portal → your Wave application → Rich Presence → Art Assets, upload the Wave icon
and name it exactly `wave`. Without it the status still works but has no picture.

## Discord buttons (installer 1.5.6 and newer)

Under the status there are two buttons, **Download** (the website's download page) and **Discord** (the server invite).
Other people see them on your profile; Discord never shows you your own buttons, so check from a friend's account.
Wave sends the buttons itself (`discord.js` just checks them), so later changes to them come with the normal
automatic updates — no new installer. (Since build 35 there is no song cover in the small circle any more.)

## Installer 1.6.11

- **Your own wake word.** Settings → Wave Assistant → *Your own wake word*: Wave listens for it as well as "Hey Wave". Plain words only (at most four); it is handed to Windows' speech recognizer next to "hey wave", and cut off the front of the command that follows it.

## Installer 1.6.10

- **Ten seconds to answer.** After "Hey Wave" the listener now waits 10 seconds for the command (it was 7). The page
  says how long (`wake(on, phrases, { level, wait })`, 4 to 20 seconds); `voice.js` passes it to the script as
  `WAVE_WAIT`. If nothing clear is said in that time the page is told (`wave:voice-miss`) and shows and says
  "I didn't hear you".
- The page now also sends the questions it can answer ("how can I donate", "what are the terms and conditions",
  "how much time is left in the song"…) and every switch in Settings by name ("turn on mono audio") as phrases to listen
  for, so they are recognised word for word. Nothing in the app itself had to change for that.

## Installer 1.6.9

- **Saying just "Hey Wave" starts the listening, reliably.** `voice.js`: Wave's own phrases now win over the catch-all
  when both fit (before, a lone "hey wave" could land in the catch-all and be lost), and "hey wave" heard as plain speech
  counts as the wake word too. After the wake word it keeps listening for the whole 7 seconds — a bit of music or noise no
  longer ends it early. The same goes for a press of the mic.
- **A command after the wake word may be worded freely.** What isn't word for word one of the commands is passed to the
  page as a "guess"; the page works out which command was meant, or says it didn't catch that. Nothing is ever done
  without the wake word (or a press of the mic) first.
- **The page is told what the microphone is doing**: `wave:voice-armed` (it is open and waiting for "Hey Wave" — the mic
  button gets a dot), `wave:voice-error` (no microphone, no English recognizer, or the listener stopped) and
  `wave:voice-guess`. The page plays the sounds, turns the music down while listening and shows the Listening bar.
- **Wave's own voices** (`speech.js`, `api: 9`): the nine voices in Settings → Wave Assistant are fetched from this
  repository's `voices` release into Wave's data folder (`voices/`) — each voice once, plus a small speech engine the
  first time — checked against the release's `index.json` so a cut-off file is never used, and served to the page at
  `wave://app/__voices/`. The page turns text into sound with them in a background thread. Nothing is installed on the
  computer and nothing is sent anywhere. See `voices/README.md` in the repository for where they come from.
- The listening script's logic is now tested in real PowerShell (with a pretend recognizer); Windows' recognizer itself
  can still only run on Windows.

## Installer 1.6.8

- **"Install now" really installs.** In 1.6.6 and 1.6.7 it only closed Wave: the installer's first step closes Wave with
  `taskkill /T`, and `/T` also closes every program Wave started — which, when Wave runs the installer itself, includes the
  installer. `installer.nsh` now closes just `Wave.exe` (no `/T`). The new installer then writes the new version over
  the old one and opens it; the downloaded installer is deleted the next time Wave checks for updates. (1.6.7 can update
  itself to 1.6.8 this way, because the step that was wrong is in the new installer, not in the installed app.)
- **Wave Assistant no longer reacts to ordinary talking.** The old listener only knew Wave's commands, so Windows forced
  every sound onto the nearest one. `voice.js` now also loads a catch-all (dictation) grammar: plain speech, a video or the
  music lands there and is thrown away. In "Hey Wave" mode a bare command is never listened for — only "hey wave" + command
  in one go, or "hey wave" (the page shows "Listening…" and plays a sound) and then a command within 6 seconds. Every result
  must reach a confidence set by Settings → Wave Assistant → "How sure Wave has to be" (`LEVELS` in `voice.js`), and the two
  wake words are checked on their own. The listener stops by itself if Wave is gone.

## Installer 1.6.7

- **Wave Assistant can listen (Windows).** `voice.js` runs Windows' own speech recognizer (System.Speech, through a hidden
  Windows PowerShell — offline, nothing leaves the computer). The page hands it the list of what can be said (Wave's commands
  plus your song and playlist names), which makes it accurate. Pressing the mic does one short listen; "Listen for Hey Wave"
  in Settings keeps one running so "Hey Wave, next song" works any time. It needs an English speech recognizer (Windows
  Settings → Time & language → Speech) and "Let desktop apps access your microphone" turned on. On Linux the assistant works
  by typing.
- Installer 1.6.6 updates itself to 1.6.7 (Settings → About → Check for updates → Install now).

## Installer 1.6.6

- **The app updates itself, installer and all.** Wave's own files still update quietly as before. On top of that, a minute
  after it opens (and every 6 hours, and whenever you press Check for updates) the app reads `version-win.json` /
  `version-linux.json` from the `desktop` release — the build writes them with the version in `package.json`. When that
  version is newer, `installer-update.js` downloads the new `Wave Setup.exe` (Windows) or `Wave-x64.AppImage` / `Wave-arm64.AppImage`
  (Linux AppImage) into the app's own folder and Settings → About offers **Install now**: Wave closes, the new installer
  replaces the old version (it removes the old one first, keeps your music and settings), and Wave opens again. The
  downloaded installer is deleted once the new version runs. The .deb, .rpm and .tar.gz can't replace themselves, so for those
  About shows a link to the download instead. Installer 1.6.5 and older can't do this: they show **Download it** once, and
  after installing 1.6.6 by hand every later installer arrives by itself.
- **Discord RPC.** Paused shows "Song name – Paused" (with the pause circle). The only picture is the cover you gave the song
  yourself (the app sends it as a link from Wave's storage); otherwise it's the Wave picture. The Status line, timeline
  and button switches are gone from Settings — the status always shows "Listening to Wave.mp4", the time bar and both buttons.

## Installer 1.6.5

- **Opening with the computer, fixed.** Older versions made start-up entries under other names, and turning the setting
  off didn't remove them, so Wave still opened after signing in to Windows. Now Wave keeps exactly one entry (named
  "Wave", started with `--autostart`), removes every other entry that starts Wave.exe (and any Wave shortcut in the
  Start-up folder) each time it opens, and if it is ever started by the computer while the setting is off, it closes
  straight away.
- **Settings → Discord RPC.** The app sends what the settings ask for; `discord.js` turns it into the status (status
  line, progress bar, a cover picture, "Paused" with a pause circle from `discord-paused.png` on the website, and the
  Discord / Download buttons). 1.6.6 trims the settings to three — see above.
- **Settings → About** shows this version (`--wave-version`) and has Check for updates (it runs the same update check
  as start-up, then offers to restart).

## Linux and ChromeOS (installer 1.6.0; .rpm, .tar.gz and the ChromeOS Terminal install from 1.6.1)

- **AppImage** — one file that runs on almost every Linux (Ubuntu, Fedora, Arch, openSUSE, Mint, SteamOS desktop…):
  download it, right-click → Properties → allow it to run as a program (or `chmod +x Wave-x64.AppImage`), then
  double-click it. Some systems need FUSE 2 for AppImages: Ubuntu 22.04 `sudo apt install libfuse2`, Ubuntu 24.04 and newer
  `sudo apt install libfuse2t64` (or just use the .deb).
  The AppImage starts with Chromium's sandbox turned off, because newer Ubuntu (24.04+) blocks it inside AppImages and
  the app would not open otherwise. `linux-sandbox.js` makes the program file a small launcher that does this — also for
  the .tar.gz when the system blocks the sandbox; the .deb, the .rpm and ChromeOS keep the sandbox on.
- **.deb** — Ubuntu, Debian, Mint, Pop!_OS, Zorin, elementary: open it with the software app, or
  `sudo apt install ./Wave-x64.deb`. It adds Wave to the app menu and can be removed like any other app.
- **.rpm** — Fedora, openSUSE, Nobara: `sudo dnf install ./Wave-x64.rpm` (openSUSE: `sudo zypper install ./Wave-x64.rpm`).
- **.tar.gz** — any Linux, nothing to install: unpack it and run `./wave` in the folder.
- **ChromeOS** — turn on Linux first (Settings → About ChromeOS → Developers → Linux development environment). ChromeOS 145
  and newer no longer installs .deb files from the Files app, so: drag the `.deb` into **Linux files**, open the **Terminal**
  app, pick penguin and run `sudo apt install ./Wave-x64.deb`. Wave shows up in the launcher with your Linux apps. To
  play your music, share the folder with Linux (right-click the folder in Files → Share with Linux).
- **ARM** (Raspberry Pi 4/5 with a 64-bit OS, ARM Chromebooks and laptops): use the `arm64` files.
- "Open when the computer starts" works on Linux too (it writes `~/.config/autostart/wave.desktop`).
- Discord status works with the normal Discord app, and with the Flatpak and Snap versions.

## What the desktop app adds

- Discord status (above), automatic updates of Wave's files from the website (`updater.js`).
- Widget mode: a frameless, always-on-top mini player (`widget.html` from the website, run by `main.js`).
- Open when the computer starts — Windows or Linux (full, widget or minimized — the start-up animation and sound play first either way). If Windows starts Wave before you've signed in (behind the lock screen), Wave waits until you're in. Panic keys that work system-wide.
- New versions of Wave's files are looked for before the window opens (up to 2.5 seconds), so an update never cuts the start-up animation short.
- Converting files the player can't play (`convert.js`, using the `ffmpeg-static` package that the build downloads).
- `installer.nsh` (copied into `build/` by `prepare.js` before each build, so it can sit right next to the other files; **it must be uploaded**, or the installer falls back to electron-builder's own steps): it closes Wave by itself if it is open (also when it runs without a window), skips the old version's uninstaller, carries on if the old version can't be removed first, and makes Windows forget the old, long name it remembered for Wave, so the taskbar menu and tooltip just say "Wave". Since installer 1.6.3 it also checks that `Wave.exe` is really there after installing: if Windows Security (or another antivirus) removed it, the installer says so and opens Protection history, where Wave can be allowed.
- Installer 1.6.4 always makes the Start menu and desktop shortcuts. electron-builder has a “keep shortcuts” rule: when an older Wave is installed and the registry says `KeepShortcuts`, it doesn't make the shortcuts again (it assumes you deleted them on purpose). Once they were gone, every install left Wave with no shortcut — it opened after installing, then couldn't be found. `installer.nsh` now clears that note first, `"createDesktopShortcut": "always"` is set, and after installing the installer makes any shortcut that's still missing. `icon.ico` (16 to 256 px, **upload it too**) gives Wave.exe and its shortcuts a proper icon; before, Wave.exe only had one 256 px picture, which showed as a blank icon in Task Manager.
- Installer 1.6.3 unpacks Wave straight into its folder (`"useZip": true` with `"differentialPackage": false` in `package.json` — the two go together). Before that, electron-builder unpacked into a temporary folder and then copied the files over; on some PCs that copy kept failing and showed "Wave cannot be closed… click Retry" forever (Retry only repeated it, Cancel left a half-installed Wave). If unpacking ever fails now, the installer says "Failed to decompress files" with the reason instead.

## Notes

- The installers aren't code-signed. Windows shows "Windows protected your PC" → More info → Run anyway.
  On Mac: right-click the app → Open. On Linux the AppImage has to be allowed to run first (see above).
- Each person needs the Discord desktop app open, with "Share my activity" turned on in Discord's settings.
- The desktop app keeps its own songs and playlists, separate from the phone app. Use Export / Import to move playlists.
