# Wave

Play your own music anywhere — fully offline, no account service needed.

## Files (upload all of them, side by side — no folders)

- `index.html` — the app
- `sw.js` — keeps it working offline
- `cinema.js` — the Cinema tab (videos)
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
3. Open the installed app once while online; it picks up the new version, and the next launch uses it.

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
