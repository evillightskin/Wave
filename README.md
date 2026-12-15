# Wave

Play your own music anywhere — fully offline, no account service needed.

## Files (upload all of them, side by side — no folders)

- `index.html` — the app
- `sw.js` — keeps it working offline
- `cinema.js` — the Cinema tab (videos)
- `widget.html` — the small player for widget mode (computer app)
- `site.js` — the website people see when they open the link in a browser (not used inside the app)
- `manifest.webmanifest` — app name ("Wave") and icons
- `apple-touch-icon.png` — iPhone/iPad home-screen icon
- `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` — Android and computer icons

## Put it on GitHub Pages

1. Create a **public** repository on GitHub (for example `wave`).
2. Upload all the files above to the repository root and commit.
3. Settings → Pages → Source: "Deploy from a branch" → `main` and `/ (root)` → Save.
4. Your app is live at `https://<your-username>.github.io/<repo-name>/` after a minute or two.

## Updating

1. Upload the new files over the old ones (same names).
2. Each time you change anything, bump `VERSION` at the top of `sw.js` (e.g. `wave-mp4-v11` → `wave-mp4-v12`).
3. In `index.html`, raise `BUILD` by one (the line `const APP_VERSION = 1, BUILD = 38;`). The computer app looks at this number to know an update is out, so keep the line written exactly like that.
4. The version people see is the line below it: `const RELEASE = '1.0';` — change it to `'1.1'`, `'1.2'`… when you want the Home screen to say "Release 1.1".
5. Computers with the Wave app get the update by themselves within a few minutes of opening Wave.

## Themes

Settings → Themes has two looks. **OG** is the original Wave. **Glass** has an icon sidebar (point at an icon to see its name), a big home box with the playing song's cover and your playlists in a row, frosted white glass panels with black text (it's a light theme since build 38), glassy buttons (no glow), a floating player bar the page scrolls behind, and Settings in two panes — categories on the left with a search box, one category on the right, and an X to close. Everything works the same in both; only the look changes. To rename a theme, change its name in the `THEMES` line of `index.html`. Glass has its own background color in Settings → Appearance (light colors only); white text picked for the dark look shows as black there, OLED mode only applies to OG, and a very light accent (like the standard cyan) is drawn a little deeper so it can be read on white. (An "Ambient" theme was tried in build 36 and taken out again in build 37; anyone who had it is moved to Glass.)

## Signing in

There are no passwords: a username is just the name of a profile saved on the device. Typing the same username again opens the same profile.

## iPhone notes (why the player is built the way it is)

Wave runs on iPhone as a home-screen web app, and iPhones treat those more strictly than App Store apps:

- When a song **ends** while the app is in the background, the phone closes the app's sound and does not reopen it until the app is opened (WebKit bug 261858). So Wave never lets a song "end" on iPhone: it switches to the next file a moment before the end.
- When music is **paused** in the background, the phone freezes the app after a few seconds; Play on the lock screen then shows "playing" with no sound (WebKit bug 243258, Apple forum thread 762582). So after a lock-screen pause Wave keeps the same player running a silent clip for up to 10 minutes (Settings → Playback → "Keep lock-screen Play working after a pause").
- On newer iPhones a paused player that sat in the background can "play" silently when the app is reopened (WebKit bug 295518). So Wave gives the player its file again before playing.
- After **another app** has played sound (TikTok, a call), the phone only lets a web app start sound again from inside the app. Nothing in a web app can change that; open Wave and it carries on.

## Download for computers

The website's download button finds the installers once the desktop build has been run with the newest `.github/workflows/desktop.yml`: that workflow puts them in a release called `desktop` on this repository, and the page asks GitHub where they are.

- `Wave Setup.exe` — Windows
- `Wave-x64.AppImage`, `Wave-x64.deb`, `Wave-x64.rpm`, `Wave-x64.tar.gz` — Linux (the .deb is also for ChromeOS)
- `Wave-arm64.…` — the same for ARM computers (Raspberry Pi, ARM Chromebooks and laptops)

ChromeOS 145 and newer no longer installs .deb files from the Files app, so the website tells Chromebook users to drag the file into Linux files and run one command in the Terminal (with a Copy button): `sudo apt install ./Wave-x64.deb`. The build renames electron-builder's own names (`amd64`, `x86_64`, `aarch64`) to these fixed ones, and the website shows each command with the real name of the file it found. The website only lists downloads that are really in the release.

The big button offers the one for the computer that opened the page (Windows, Linux, ChromeOS; ARM is detected too); the arrow next to it opens a menu with the others. Mac shows "coming soon".

Chrome now reports "x86_64" in its user agent on every Chromebook, ARM ones included, so the website asks the browser for the real chip type (`navigator.userAgentData.getHighEntropyValues(['architecture'])`) and offers the matching .deb first. The ChromeOS card always shows both files, named by chip ("Intel or AMD Chromebook", "ARM Chromebook"), tells people to check with `dpkg --print-architecture`, and explains that a list of packages ending in `:amd64` that are "not installable" means the Intel/AMD file was used on an ARM Chromebook.

## Computer app extras (installer 1.4 and newer; Linux and ChromeOS from 1.6.0)

- **Widget mode**: a small player that floats on the desktop (Settings → Widget & PC, the Widget button in the side panel, or Ctrl+Alt+W).
- **Open with the computer**: Settings → Widget & PC → "Open Wave when the computer starts" (full window, widget or minimized) — Windows and Linux.
- **Panic keys** (Ctrl+Alt+P hide, Ctrl+Alt+M mute, Ctrl+Alt+H hide the widget) work even when Wave isn't in front.
- **Any audio or video file**: files the player can't play as they are (WMA, AIFF, APE, AVI, WMV, MKV, FLV, MPG, movies with Dolby or DTS sound…) are converted with FFmpeg, which comes inside the installer. The original file is never changed.

These need the new installer once; after that, updates arrive by themselves again.

## The website

Opening the site in a browser shows the Wave website (`site.js`): a big headline with a **Download for …** button for the computer you're on (the arrow beside it lists Windows, Linux AppImage, .deb, .rpm and .tar.gz, ChromeOS and Mac), GitHub and Discord buttons, and a live preview that is the real Wave running in a frame (`index.html?demo=1`: 10 songs with 30-second previews streamed from Apple, 3 playlists, settings locked, nothing saved and nothing uploaded). Below it: feature cards with small toys to try, a privacy section, and a Download section with every installer and how to install it (`…/#download` jumps straight there — the Discord status's Download button uses it). Phones see the website without the live preview, with a note that Wave is for computers. The website never plays the start-up animation — that is only in the app.

When the link is pasted into Discord, iMessage and so on, the preview shows **Wave.mp4**, a short line about it, and the icon on the side. Apps remember previews for a while, so an old preview can take a day or so to change.
