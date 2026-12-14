# Wave desktop app (Windows and Mac) with Discord status

Made by lightskinsuicide.

This folder turns the Wave web app into a real desktop program. When Discord is open on the same computer,
your profile shows "Listening to Wave" with the song, artist, time bar and "Wave.mp4 · made by lightskinsuicide".

## Build the installers on GitHub (no tools needed on your computer)

1. Upload this whole `desktop` folder to the same repository as Wave's `index.html` (so it sits next to it).
2. In the repository: Add file → Create new file. Name it `.github/workflows/desktop.yml` and paste in the
   contents of `desktop-workflow.yml`. Commit.
3. Open the Actions tab → "Build Wave desktop app" → Run workflow.
4. When it finishes (about 5–10 minutes), open the run and download `Wave-Windows` and `Wave-Mac` under Artifacts.

Run step 3 again whenever you change Wave, so the desktop app gets the new version.

## Discord picture

In the Discord Developer Portal → your Wave application → Rich Presence → Art Assets, upload the Wave icon
and name it exactly `wave`. Without it the status still works but has no picture.

## Discord buttons and the song cover (installer 1.5.6)

Under the status there are two buttons, **Download** (the website's download page) and **Discord** (the server invite).
Other people see them on your profile; Discord never shows you your own buttons, so check from a friend's account.
The little circle on the big Wave picture is the song's real cover: Wave looks the song up online by name and artist
(Settings → Widget & PC → "Show the song's cover on Discord" turns this off). Songs it can't find get no circle.
Wave sends the buttons and the cover itself (`discord.js` just checks them), so later changes to them come with the normal
automatic updates — no new installer.

## What the desktop app adds

- Discord status (above), automatic updates of Wave's files from the website (`updater.js`).
- Widget mode: a frameless, always-on-top mini player (`widget.html` from the website, run by `main.js`).
- Open when Windows starts (full, widget or minimized — the start-up animation and sound play first either way). If Windows starts Wave before you've signed in (behind the lock screen), Wave waits until you're in. Panic keys that work system-wide.
- New versions of Wave's files are looked for before the window opens (up to 2.5 seconds), so an update never cuts the start-up animation short.
- Converting files the player can't play (`convert.js`, using the `ffmpeg-static` package that the build downloads).
- `installer.nsh` (copied into `build/` by `prepare.js` before each build, so it can sit right next to the other files): the installer closes Wave by itself if it is open (also when it runs without a window), carries on if the old version can't be removed first, and makes Windows forget the old, long name it remembered for Wave, so the taskbar menu and tooltip just say "Wave". If an old pinned taskbar icon still shows the long text, unpin it and pin Wave again.

## Notes

- The installers aren't code-signed. Windows shows "Windows protected your PC" → More info → Run anyway.
  On Mac: right-click the app → Open.
- Each person needs the Discord desktop app open, with "Share my activity" turned on in Discord's settings.
- The desktop app keeps its own songs and playlists, separate from the phone app. Use Export / Import to move playlists.
