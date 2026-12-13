# Wave

Play your own music anywhere — fully offline, no account service needed.

## Files (upload all of them, side by side — no folders)

- `index.html` — the app
- `sw.js` — keeps it working offline
- `cinema.js` — the Cinema tab (videos)
- `widget.html` — the small player for widget mode (Windows app)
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
3. In `index.html`, raise `BUILD` by one (the line `const APP_VERSION = 1, BUILD = 28;`). The Windows app looks at this number to know an update is out, so keep the line written exactly like that.
4. The version people see is the line below it: `const RELEASE = '1.0';` — change it to `'1.1'`, `'1.2'`… when you want the Home screen to say "Release 1.1".
5. Computers with the Wave app get the update by themselves within a few minutes of opening Wave.

## Signing in

There are no passwords: a username is just the name of a profile saved on the device. Typing the same username again opens the same profile.

## iPhone notes (why the player is built the way it is)

Wave runs on iPhone as a home-screen web app, and iPhones treat those more strictly than App Store apps:

- When a song **ends** while the app is in the background, the phone closes the app's sound and does not reopen it until the app is opened (WebKit bug 261858). So Wave never lets a song "end" on iPhone: it switches to the next file a moment before the end.
- When music is **paused** in the background, the phone freezes the app after a few seconds; Play on the lock screen then shows "playing" with no sound (WebKit bug 243258, Apple forum thread 762582). So after a lock-screen pause Wave keeps the same player running a silent clip for up to 10 minutes (Settings → Playback → "Keep lock-screen Play working after a pause").
- On newer iPhones a paused player that sat in the background can "play" silently when the app is reopened (WebKit bug 295518). So Wave gives the player its file again before playing.
- After **another app** has played sound (TikTok, a call), the phone only lets a web app start sound again from inside the app. Nothing in a web app can change that; open Wave and it carries on.

## Download for computers

The launch page shows a "Download Wave for Windows (.exe)" button once the desktop build has been run with the newest `.github/workflows/desktop.yml`: that workflow puts `Wave Setup.exe` in a release called `desktop` on this repository, and the page asks GitHub where the file is.

## Windows app extras (installer 1.4 and newer)

- **Widget mode**: a small player that floats on the desktop (Settings → Widget & PC, the Widget button in the side panel, or Ctrl+Alt+W).
- **Open with Windows**: Settings → Widget & PC → "Open Wave when the computer starts" (full window, widget or minimized).
- **Panic keys** (Ctrl+Alt+P hide, Ctrl+Alt+M mute, Ctrl+Alt+H hide the widget) work even when Wave isn't in front.
- **Any audio or video file**: files the player can't play as they are (WMA, AIFF, APE, AVI, WMV, MKV, FLV, MPG, movies with Dolby or DTS sound…) are converted with FFmpeg, which comes inside the installer. The original file is never changed.

These need the new installer once; after that, updates arrive by themselves again.

## The website

Opening the site in a browser shows the Wave website (`site.js`): a scroll story that shows Wave adding songs, playing them and turning into the widget, a demo you can click around in (songs play the official 30-second previews from Apple Music, streamed from Apple — no song files are on the site, and nothing uploads), the best features with small toys to try, a Join the Discord button, and a Download page at `…/#download`. The website never plays the start-up animation — that is only in the app. The start-up section draws the same black hole as the app and has a button to watch the real start-up.

When the link is pasted into Discord, iMessage and so on, the preview shows **Wave.mp4**, a short line about it, and the icon on the side. Apps remember previews for a while, so an old preview can take a day or so to change.
Only the Windows download is offered; Mac, Linux and phones show "coming soon". The app itself still only runs as the Windows app.
