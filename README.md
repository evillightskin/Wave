# Wave

Play your own music anywhere — fully offline, no account service needed.

## Files (upload all of them, side by side — no folders)

- `index.html` — the app
- `sw.js` — keeps it working offline
- `cinema.js` — the Cinema tab (videos)
- `widget.html` — the small player for widget mode (computer app)
- `site.js` — the website people see when they open the link in a browser (not used inside the app)
- `site-snowfall.jpg` — the picture of Wave on the website
- `lang.js` — the words for the other languages (Settings → Appearance → Language)
- `files.json` — the list of extra files the computer and Android apps download when they update
- `discord-paused.png` — the small pause sign on your Discord status when the music is paused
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
3. In `index.html`, raise `BUILD` by one (the line `const APP_VERSION = 1, BUILD = 41;`). The computer app looks at this number to know an update is out, so keep the line written exactly like that.
4. The version people see is the line below it: `const RELEASE = '1.0';` — change it to `'1.1'`, `'1.2'`… when you want the Home screen to say "Release 1.1".
5. Computers with the Wave app get the update by themselves within a few minutes of opening Wave.

## Themes

Settings → Themes has three looks. **OG** is the original Wave. **Glass** has an icon sidebar (point at an icon to see its name), a big home box with the playing song's cover and your playlists in a row, dark glassy panels and buttons (no glow), a floating player bar the page scrolls behind, and Settings in two panes — categories on the left with a search box, one category on the right, and an X to close. Everything works the same in both; only the look changes. **Snowfall** (build 41) has Glass's layout — the same sidebar, home box and two-pane Settings — on a snowy night (painted by Wave itself, no picture files), with falling snow and a full-width player bar. Its Home has **Your playlists** (each with a snowy picture unless it has its own), **Jump back in** (every song you've played, most played first, with how many times) and **Daily mix** (up to four mixes made from your playlists, mixed again every day). To rename a theme, change its name in the `THEMES` line of `index.html`. (Build 38 tried a light Glass; build 39 puts the dark one back. An "Ambient" theme was tried in build 36 and taken out in build 37.)

## Settings (build 41)

- **Integrations → Discord RPC** (computer app 1.6.5): turn the Discord status on or off; **Status line** (what shows after "Listening to": Wave.mp4, the artist or the song); **Playback timeline** (the progress bar); **Track artwork** (the song's cover, looked up by name and artist — the Wave picture when none is found); **Show when paused** (keeps the status with a "Paused" sign); and the two profile buttons, **Discord** (the server invite) and **Download** (the Wave website), each on or off. An older computer app shows a "Get the new PC app" card there instead. Not in the Android app.
- **Application → About**: the release and build, which app you're in, **Check for updates** (the computer and Android apps download the new Wave; restart to use it), links to the website, GitHub and Discord, and How it works / Terms / Credits.
- **Support** at the bottom of the Settings menu opens the Discord server.
- **Account** says when you joined ("@name · in Wave since December 2026"); a guest can make or sign in to an account there.
- Developer mode is gone (see Accounts below).

## Language (build 41)

Settings → Appearance → Language has 20 languages. The words are in `lang.js`, which is only downloaded when someone picks a language other than English. It changes Wave's tabs, buttons, menus, setting names, the greeting, the date and counts like "3 songs"; song names, playlists and what people type are never changed, and the longer help sentences stay in English. To add or change a word, add it to `lang.js` — `KEYS` holds the English words, and each language has its list in the same order (`{n}` is a number).

## Accounts, Community and Karaoke (build 40)

Wave uses the Supabase project in `wave-supabase-setup.sql` (see `SUPABASE-SETUP.md`). Only accounts, profiles, friends and karaoke rooms are kept there — music never leaves the device.

- **An account is optional** (build 41): **Continue as a guest** on the sign-in page uses Wave without one. A guest can make or sign in to an account any time from Settings → Account or Community, and keeps their music and playlists.
- **Signing in**: after the start-up animation, Wave asks for a username and password, with **Forgot password?** and **Sign Up** at the bottom. Sign Up says while you type whether the password is long enough and whether the two passwords match. Sign Up says straight away if a username is taken, then offers an optional recovery email (without one, a lost account can't be recovered; it can be added later in Settings → Account), then goes back to Sign in. "Forgot password?" sends a reset link if the account has a recovery email; the link opens the website, which asks for the new password. Accounts are made with a placeholder address (`username@users.wave-mp4.invalid`), so Supabase's "Confirm email" must be off.
- The profile on a device (music, playlists, picture) belongs to the account with the same username, so nothing is lost when a profile from before accounts signs in. A profile that was already signed in keeps working offline; Community offers to make (or sign in to) its account.
- **Community** (on by default): everyone on Wave (24 at a time, search by username), profiles, friend requests (accept/decline/cancel), friends. Tapping someone shows their whole profile: banner, picture, background (colors or picture), badges, bio, favorite artist and songs, and when they joined. Your name, bio, favorite artist, favorite songs, colors, picture, banner and background picture are sent only when you change them. Badges are set only on the server: the Developer badge belongs to @nightmare, and the app can't give any badge to anyone (build 41 took developer mode out).
- **Karaoke** (Community → Karaoke) works like a stage: people on stage are heard, the audience only listens (their mic isn't even opened). Invite friends from their profile or the Friends tab; rooms hold 6, and people who join start in the audience. **Take turns**: Wave picks someone at random and puts them on stage; they pick one of their songs and sing; Next (or the end of the song) picks the next person, until everyone has sung — then everyone votes. **Sing-along**: the host brings people up (the audience can raise a hand; "Bring everyone up" brings everyone); everyone on stage can add songs to the shared queue. The player (play/pause, next, repeat, position) works for the host and the people on stage and changes the song for everyone; the volume is only yours. The words come from the song file if it has them, otherwise from LRCLIB (lrclib.net, a free lyrics library with timings) by the song's name and artist — looked up once and kept on the device; if nothing is found there's a link to the song on Genius. Your own music pauses when you go into a room.
- Nothing is checked on a timer: invites and requests are fetched once after signing in and whenever you open those tabs. Leaving the Community tab disconnects everything (if you're in a karaoke room, Wave asks first, then takes you out of it). On Community, a paused song's bar at the bottom gets out of the way. The Supabase code library is loaded from jsDelivr (or unpkg) the first time something online is used.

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

The big button offers the one for the device that opened the page (Windows, Linux, ChromeOS, Android; ARM is detected too); the arrow next to it opens a menu with the others. Mac shows "coming soon", and iPhones see a note that Wave isn't on iPhone yet. Picking a download shows how to install it right under the button.

## Android (build 41)

The Android app (`Wave.apk`, Android 7 and newer) is built by `.github/workflows/android.yml` from the `android/` folder and put in a release called `android`; the website's Android download finds it there. It is a small native app that shows this same Wave, so it updates by itself like the computer app (it downloads the new `index.html` and the files in `files.json`). It is made so the iPhone problems can't happen: the music plays from a foreground "media playback" service with a notification and lock-screen controls (play/pause, next, previous, seek), so songs keep playing and move on to the next one with the screen off; headphones being unplugged pauses it. See `android/README.md` for the signing key it needs.

Chrome now reports "x86_64" in its user agent on every Chromebook, ARM ones included, so the website asks the browser for the real chip type (`navigator.userAgentData.getHighEntropyValues(['architecture'])`) and offers the matching .deb first. The ChromeOS card always shows both files, named by chip ("Intel or AMD Chromebook", "ARM Chromebook"), tells people to check with `dpkg --print-architecture`, and explains that a list of packages ending in `:amd64` that are "not installable" means the Intel/AMD file was used on an ARM Chromebook.

## Computer app extras (installer 1.4 and newer; Linux and ChromeOS from 1.6.0)

- **Widget mode**: a small player that floats on the desktop (Settings → Widget & PC, the Widget button in the side panel, or Ctrl+Alt+W).
- **Open with the computer**: Settings → Widget & PC → "Open Wave when the computer starts" (full window, widget or minimized) — Windows and Linux.
- **Panic keys** (Ctrl+Alt+P hide, Ctrl+Alt+M mute, Ctrl+Alt+H hide the widget) work even when Wave isn't in front.
- **Any audio or video file**: files the player can't play as they are (WMA, AIFF, APE, AVI, WMV, MKV, FLV, MPG, movies with Dolby or DTS sound…) are converted with FFmpeg, which comes inside the installer. The original file is never changed.

These need the new installer once; after that, updates arrive by themselves again.

## The website

Opening the site in a browser shows the Wave website (`site.js`). The downloads are at the very top: a big headline with a **Download for …** button for the device you're on (the arrow beside it lists Windows, Linux AppImage, .deb, .rpm and .tar.gz, ChromeOS, Android and Mac), GitHub and Discord buttons, and the install steps under the button once a file is picked (`…/#download` jumps there — the Discord status's Download button uses it). Below it: a picture of Wave's home page in the Snowfall theme (`site-snowfall.jpg` — a picture, not a live preview, so the page stays light), feature cards, a privacy section (no account needed) and the footer. No button glows. The website never plays the start-up animation — that is only in the app. (`index.html?demo=1`, the old live preview, still works on its own but the website no longer shows it.)

When the link is pasted into Discord, iMessage and so on, the preview shows **Wave.mp4**, a short line about it, and the icon on the side. Apps remember previews for a while, so an old preview can take a day or so to change.
