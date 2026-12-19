# Wave

Play your own music anywhere — fully offline, no account service needed.

## Files (upload all of them, side by side — the only folders are `voices/`, `desktop/` and `android/`)

- `index.html` — the app
- `sw.js` — keeps it working offline
- `cinema.js` — the Cinema tab (videos)
- `widget.html` — the small player for widget mode (computer app)
- `site.js` — the website people see when they open the link in a browser (not used inside the app)
- `site-obsidian.jpg` — the picture of Wave on the website
- `lang.js` — the words for the other languages (Settings → Appearance → Language)
- `files.json` — the list of extra files the computer and Android apps download when they update
- `discord-paused.png` — the small pause sign on your Discord status when the music is paused
- `voices/` — Wave Assistant's own speaking voices: the list (`voices.txt`), a short sample of each (`samples/`) and where they come from (`README.md`). The voice files themselves are on the Releases page (tag `voices`), put there by the workflow **Wave Assistant voices**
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
3. In `index.html`, raise `BUILD` by one (the line `const APP_VERSION = 1, BUILD = 44;`). The computer app looks at this number to know an update is out, so keep the line written exactly like that.
4. The version people see is the line below it: `const RELEASE = '1.0';` — change it to `'1.1'`, `'1.2'`… when you want the Home screen to say "Release 1.1".
5. Computers with the Wave app get the update by themselves within a few minutes of opening Wave.

## Phones (Android) — checked screen by screen in builds 46 and 47

Every page was gone through at two Android sizes (360 and 412 wide) in all four themes, and these were fixed:

- In Obsidian and Sakura the player bar sat **on top of the tabs**, so with a song on you couldn't change page. It now sits above them, as in OG and Glass.
- In Glass, Obsidian and Sakura the player bar left the song's name one letter wide. The name now gets the room (the Previous button steps aside on small phones; swipe the big view or use Next).
- **Settings** in those three themes squeezed its list of sections and the section itself into one small box. On a phone it's now a full list of sections first; tap one and it opens full height with "‹ Settings" (and Android's Back) to return.
- Little messages at the top were squeezed into a tall blob; they now use the width of the screen. The same for the "Listening…" bar.
- Big view: a long playlist name no longer runs under the buttons at the top right.
- The Donate / How it works / Terms / Credits row is one row you can slide, not two.
- The top box's "Play <playlist>" button shortens a long name with … instead of running out of the box.
- In a playlist on a small phone, a song's row keeps its play button and gives the cover's room to the song's name.

**The song's card beside the greeting (build 47):** in Glass and Obsidian the card now always fits its box — it runs the height of the box with the same space above and below, the picture takes whatever room is left, and "Now playing", the title and the artist always sit under the picture and inside the card (long names end in …). Measured at eight window sizes from 780 to 1920 wide. Blood Moon was added to the phone check: Home, Playlists and Settings at both sizes.

The top box on Home (Glass, Obsidian, Sakura) only shows a song's card while that song is playing or sitting on the bottom player. Close the paused player with its X (or switch the player bar off) and the card — and its "Paused" — is gone; your playlists show there instead. The greeting can no longer run under that card, at any window width.

The Community tab is **off until you switch it on** (Settings → Appearance), on phones and computers — so a phone shows Home, Playlists, Studio and Settings (Studio took Cinema's place in build 50; Cinema can be switched back on in the same place).

## Themes

Settings → Themes has six looks. **OG** is the original Wave. **Glass** has an icon sidebar (point at an icon to see its name), a big home box with the playing song's cover and your playlists in a row, dark glassy panels and buttons (no glow), a floating player bar the page scrolls behind, and Settings in two panes — categories on the left with a search box, one category on the right, and an X to close. **Obsidian** (build 42) has Glass's layout in black and white with soft falling snow. **Sakura** (build 43, repainted in build 44) has the same layout over a night garden Wave paints itself — a cherry tree in bloom on visible, moonlit branches, the moon behind thin clouds, far mountains with mist, a pagoda with lanterns, and a lake that mirrors it all — with blossom carried off the tree by the wind. The scene is painted once and, from build 45, the tree stands perfectly still (its swaying looked like a glitch): only the water glints and the petals blow in the wind — each petal painted with a notched tip, a vein and a light and a dark side, turning over as it falls, with a whole flower now and then. Blossom is kept away from the greeting and the rows so the words stay readable; the greeting sits right on the picture. Obsidian and Sakura show Home as: the welcome box, a **queue strip**, then rows you drag sideways with the mouse — **Your playlists**, **Jump back in** (the songs you've played, most recent first) and **Wave picks** (5 songs taken in turn from all your playlists, new every day). Playlists and songs without a picture get a plain tile in the theme's colours.

**Blood Moon** (build 47) is the fifth theme, and the first with a layout of its own — a quiet one. The background is a night Wave paints itself: a copper-red moon behind drifting cloud, far hills, tall grass, and — from build 48 — a shoulder of rock on the right with a sheathed sword at rest on its wooden stand, a red cord streaming from it, while red leaves blow across the screen (in build 47 a maple stood there). The sword scene is Wave's own design; it is deliberately not a copy of any game's or film's artwork. The clouds and the face of the moon are grown from noise (`Blood` in `index.html`), so no patch repeats; the whole scene is painted once and stands still, and only the leaves and a few sparks move. The layout drops the boxes: the greeting sits straight on the picture in thin letters with your name stronger; the rail is bare icons with a red mark beside the page you're on; the top links are words rather than buttons; headings are small capitals with a line running off; playlists are tall cards; and the player is a slim bar in the middle. On phones the moon sits top-right and the rock and sword sit below it on the right. Say "blood moon theme", or pick it in Settings → Themes. The moon and leaves follow your accent colour and the sky your background colour. "Theme's own" falling effect here is the red leaves.

**Sakura's background, build 47.** The tree is now one tree: a trunk standing on the near bank (bottom left), flaring into the ground, with every bough started from a point on that trunk — nothing comes in from the edge of the screen any more, which is what made branches look as if they floated. Light and shade are laid on after all the wood is down, so they run across the joints. The clouds are grown from noise instead of stacked ovals, the mountains have natural skylines, the far shore is wooded, the pagoda is smaller, softer and not every window is lit, the lake mirrors what is above it line by line through its ripples (the hard streaks are gone), and a fine grain covers the picture so nothing looks airbrushed. The layout is unchanged.

**Every colour works in every theme** (build 43): picking a theme just sets the colours in Settings → Appearance (accent, button, background, text, and black-and-white pictures for Obsidian — until build 50, where Obsidian shows covers in colour). Change any of them and they're kept for that theme. (Build 45: the Themes page only shows the themes; the "Use the theme's colours again" button is gone.) Sakura's sky follows your background colour and its blossom your accent. A background picture of your own replaces the painted scene. To rename a theme, change its name in the `THEMES` line of `index.html`. (Build 38 tried a light Glass; build 39 puts the dark one back. An "Ambient" theme was tried in build 36 and taken out in build 37. Snowfall, from build 41, opens as Obsidian; a theme name Wave doesn't know opens as OG.)

## Settings (build 48)

- **Integrations → Discord RPC** (computer app 1.6.5 and newer): just three switches — **Discord RPC** on or off, **Show when paused** (the status stays as "Song name – Paused") and **Track artwork**. The artwork is only ever the cover you gave the song yourself; Wave never looks covers up online. Discord can only show pictures from the internet, so a signed-in account uploads that cover (small, 256×256) to Wave's Supabase storage (`avatars/<your id>/rpc/…`); a guest, or a song with no cover, shows the Wave picture. The status always shows "Listening to Wave.mp4", the time bar and the Discord / Download buttons. Not in the Android app. **Build 47:** a song that hasn't started (it's sitting at 0:00 and not playing) is not "paused" — the status is idle; and closing the player bar with its X puts the status back to idle straight away.
- **Usage** moved into Settings (its own section), so the tab bar has one tab less.
- **Player → Player bar**: the bar has **Whole playlist / One song**, **Speed & pitch** and **8D** buttons (on by default from build 43; each can be turned off). Point at any button on the bar to see what it does. The bar shows the volume as a number (up to the boost past 100%, which warns you once you pass 100). The volume starts at 100. When the music is paused, an **X** on the bar hides it until something plays again.
- **Interface → Falling effect**: a row of tiles — the theme's own (snow in Obsidian, blossom in Sakura, nothing elsewhere), nothing, snow, rain (with splashes), stars, hearts, or **your own picture** (upload a small picture and it drifts down), with amount, speed, size and color. Works in every theme.
- **Interface → Notifications**: one switch for all the messages that pop up by themselves, and (build 44) a switch for each kind: milestones, updates, friend requests (the number on the Community tab), Wave Assistant, song notes, the loud-volume warning, and everything else. Messages that answer something you just did always show.
- Going past 100% volume shows a warning in the middle of the screen (Back to 100% / OK, keep it). From build 45 it stays until you pick one of the two.
- **This song's volume** (build 46): every song can be louder or quieter than the rest. Press the pencil next to a song (**Edit song → This song's volume**, 10–200%) or tell Wave "set this song's volume to 70" while it plays. 100% changes nothing; it's kept with the song and is in your backups.
- **Mono audio** (build 46, Settings → Playback): left and right are mixed together so both ears get the whole song — for one earbud, or songs that only play on one side. (Needs the sound effects engine, so not on iPhone.)
- **A-B repeat** (build 45): press **A-B** (player bar, big view, the playlist's player, or the B key) where a part should start, press it again where it should end — Wave plays that part over and over. A line with an A and a B mark shows it on the progress line; drag the marks to fine-tune. A third press turns it off. The marks belong to the song that's on and nothing is saved or changed. Settings → Player bar can take the button off the bar.
- **Obsidian and Sakura have no black hole**: it isn't drawn, nothing is worked out for it, and its settings (Black hole, Black hole quality, space glow) are hidden in those themes.
- **Application → About**: "Release 1.0", which app you're in, **Check for updates** (says "You're up to date", or offers the new version; the computer app also downloads a new installer when one is out and offers **Install now**), links to the website, GitHub and Discord, and How it works / Terms / Credits.
- **Player → Resting mode** (one mode from build 47): a black screen with the time and **how long you've been resting**, while the music keeps playing. Nothing else is drawn — Wave stops its background and everything behind the screen, so the computer or phone has almost nothing to do — and the time shifts a few pixels each minute so it never burns in. Moving the mouse or tapping shows the song with previous, play/pause and next; Esc (or the button) leaves; **Z** starts it; "Show the time" can be switched off, which leaves only the timer. (The ocean, forest and meadow scenes of build 43 are gone.)
- **Player → Song notes**: leave a note at any moment of a song (the note button in the big player, or the N key). Notes show as dots on the progress line (point at one to read it, click to jump there) and pop up when the song gets there. They're saved with the song.
- **Integrations → Wave Assistant**: the mic at the top (or the A key) opens it. Say or type what you want — "play my most listened song", "play Late Nights playlist", "play <a song>", "pause", "next", "skip forward 30 seconds", "volume 50", "shuffle on", "repeat this song", "what's playing?", "how long is left?", "add this to <playlist>", "make a playlist called …", "sleep timer 30 minutes", "add a note …", "resting mode ocean", "sakura theme", "make it rain", "open settings"… ("Everything you can say" in the box lists them all). It only does things Wave can really do and says so otherwise. Typing works everywhere. Voice: the Android app uses the phone's own speech prompt; a browser its own speech recognition; the Windows app Windows' own recognizer (offline).
  - **"Hey Wave"** (Windows app, off until you turn it on): say "Hey Wave" — Wave plays two rising notes, turns the music down and shows a moving **Listening…** bar at the top (the mic button lights up too) — then say what you want within 7 seconds. "Hey Wave, next song" in one go works as well. While "Hey Wave" is on, the mic button has a dot. If nothing clear follows it plays two falling notes and says it didn't catch that. Ordinary talking, videos and the music itself are thrown away (see `desktop/README.md`). **How sure Wave has to be** (Relaxed / Normal / Strict) sets how strict it is. From app 1.6.9 a command after "Hey Wave" doesn't have to be word for word ("turn it up a bit"), and Wave tells you if there's no microphone.
  - **Ask it anything about Wave or your music** (build 46). After the exact commands, Wave works out what you meant, in this order: your music and your listening ("how much time is left in the song?", "what's next?", "who's my top artist this week?", "how long did I listen today?", "what's my streak?"); **any switch, slider, choice or colour in Settings, by its name** ("turn on mono audio", "set crossfade to 5", "more bass", "make the accent colour pink", "is autoplay on?"); any part of Wave ("open appearance", "where do I change the font?"); and questions about Wave itself — "how does the app work?", "what are the terms and conditions?", "how can I donate?", "who made Wave?", "does it work offline?", "where is my music stored?" — answered from the same text as the How it works, Terms and Credits boxes (which it opens for you). It can also rename the song that's on, set that song's own volume, and start A-B repeat ("set A", "set B"). It won't delete anything or reset Wave for you — it shows you where that is. It only knows Wave and your music: it says so when asked about the weather or the news. Everything is worked out on the device; nothing you say is sent anywhere.
  - **"Hey Wave": ten seconds** (build 46, Windows app 1.6.10): after the sound you have 10 seconds to say what you want (it was 7), the little timer line under "Listening…" is gone, and if you say nothing Wave shows and says **"I didn't hear you"**.
  - **Nothing pops up when it talks** (build 47): with **Talk back** on (it is, unless you turn it off) Wave says the answer and shows nothing at the top — only the "Listening…" indicator while it listens. Turn Talk back off and the answer is shown at the top instead. Typed questions are answered on screen as before.
  - **Wave's voices** (build 45, computer app 1.6.9): ten real, different voices (build 48 added the soft “Wave Mommy”) — American, English, Scottish and Northern English, women and men. Press ▶ to hear one, **Get** to fetch it (about 63 MB each; the first also brings a 30 MB speech engine), **Use** to switch. Afterwards they work with no internet and the speaking happens inside Wave. The device's own voices are still there as a second choice, and are what Wave uses on the website and on phones. "How it speaks" (Deep, Bright…) is gone — it only bent the same voice. Speed and **Hear it** stay. See `voices/README.md`.
- **Appearance → Your own icons**: any picture for each side-panel button (Home, Playlists, Cinema, Community, Settings, Widget mode). **Black-and-white pictures** is a switch too.
- The side panel's buttons sit in the middle; the Settings search has a clear X you can see; drop-down lists use the theme's colours.
- **Support** at the bottom of the Settings menu opens the Discord server.
- **Account** says when you joined ("@name · in Wave since December 2026"); a guest can make or sign in to an account there.
- Developer mode is gone (see Accounts below).

## Pictures (builds 42–43)

Every picture you add — profile picture, banner, background, playlist cover, song cover, widget — opens in a move-and-zoom box first: drag to move it, zoom with the slider or the mouse wheel, Save or Cancel. The frame has the shape the picture will have (round for the profile picture, the window's shape for the background).

Home has your own pictures, right on the page (no box, build 43): **Add a picture**, pick a shape (square, wide or tall), place it, then drag its corner to make it any size. Each one can be moved left or right, replaced or removed; they're kept on the device. They can be moved or hidden like the other Home boxes ("Your pictures" in Layout).

## Language (build 41)

Settings → Appearance → Language has 20 languages. The words are in `lang.js`, which is only downloaded when someone picks a language other than English. It changes Wave's tabs, buttons, menus, setting names, the greeting, the date and counts like "3 songs"; song names, playlists and what people type are never changed, and the longer help sentences stay in English. To add or change a word, add it to `lang.js` — `KEYS` holds the English words, and each language has its list in the same order (`{n}` is a number).

## Accounts and Community (build 40)

Wave uses the Supabase project in `wave-supabase-setup.sql` (see `SUPABASE-SETUP.md`). Only accounts, profiles and friends are kept there (and, for the Discord status, small copies of the covers you added) — music never leaves the device.

- **An account is optional** (build 41): **Continue as a guest** on the sign-in page uses Wave without one. A guest can make or sign in to an account any time from Settings → Account or Community, and keeps their music and playlists.
- **Signing in**: after the start-up animation, Wave asks for a username and password, with **Forgot password?** and **Sign Up** at the bottom. Sign Up says while you type whether the password is long enough and whether the two passwords match. Sign Up says straight away if a username is taken, then offers an optional recovery email (without one, a lost account can't be recovered; it can be added later in Settings → Account), then goes back to Sign in. "Forgot password?" sends a reset link if the account has a recovery email; the link opens the website, which asks for the new password. Accounts are made with a placeholder address (`username@users.wave-mp4.invalid`), so Supabase's "Confirm email" must be off.
- The profile on a device (music, playlists, picture) belongs to the account with the same username, so nothing is lost when a profile from before accounts signs in. A profile that was already signed in keeps working offline; Community offers to make (or sign in to) its account.
- **Community** (on by default): everyone on Wave (24 at a time, search by username), profiles, friend requests (accept/decline/cancel), friends. Tapping someone shows their whole profile: banner, picture, background (colors or picture), badges, bio, favorite artist and songs, and when they joined. Your name, bio, favorite artist, favorite songs, colors, picture, banner and background picture are sent only when you change them. Badges are set only on the server: @nightmare has the Developer badge and @siah the Tester badge (a hammer, build 43); the app can't give any badge to anyone (build 41 took developer mode out).
- **Karaoke** was taken out in build 42 (for now). Its tables are still in the Supabase project but nothing uses them.
- Nothing is checked on a timer: friend requests are fetched once after signing in and whenever you open those tabs. Leaving the Community tab disconnects everything. On Community, a paused song's bar at the bottom gets out of the way. The Supabase code library is loaded from jsDelivr (or unpkg) the first time something online is used.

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

The Android app (`Wave.apk`, Android 7 and newer) is built by `.github/workflows/android.yml` from the `android/` folder and put in a release called `android`; the website's Android download finds it there. It is a small native app that shows this same Wave, so it updates by itself like the computer app (it downloads the new `index.html` and the files in `files.json`). It is made so the iPhone problems can't happen: the music plays from a foreground "media playback" service with a notification and lock-screen controls (play/pause, next, previous, seek), so songs keep playing and move on to the next one with the screen off; headphones being unplugged pauses it. Wave Assistant's mic opens the phone's own speech prompt (build 43), so the app never needs the microphone permission itself. See `android/README.md` for the signing key it needs.

Chrome now reports "x86_64" in its user agent on every Chromebook, ARM ones included, so the website asks the browser for the real chip type (`navigator.userAgentData.getHighEntropyValues(['architecture'])`) and offers the matching .deb first. The ChromeOS card always shows both files, named by chip ("Intel or AMD Chromebook", "ARM Chromebook"), tells people to check with `dpkg --print-architecture`, and explains that a list of packages ending in `:amd64` that are "not installable" means the Intel/AMD file was used on an ARM Chromebook.

## Computer app extras (installer 1.4 and newer; Linux and ChromeOS from 1.6.0)

- **Widget mode**: a small player that floats on the desktop (Settings → Widget & PC, the Widget button in the side panel, or Ctrl+Alt+W).
- **Open with the computer**: Settings → Widget & PC → "Open Wave when the computer starts" (full window, widget or minimized) — Windows and Linux.
- **Panic keys** (Ctrl+Alt+P hide, Ctrl+Alt+M mute, Ctrl+Alt+H hide the widget) work even when Wave isn't in front.
- **Any audio or video file**: files the player can't play as they are (WMA, AIFF, APE, AVI, WMV, MKV, FLV, MPG, movies with Dolby or DTS sound…) are converted with FFmpeg, which comes inside the installer. The original file is never changed.

These need the new installer once; after that, updates arrive by themselves again.

## The website

Opening the site in a browser shows the Wave website (`site.js`). The top bar has Preview, Features and Private, plus GitHub and Discord. The downloads are at the very top: a big headline with a **Download for …** button for the device you're on (the arrow beside it lists Windows, Linux AppImage, .deb, .rpm and .tar.gz, ChromeOS, Android and Mac), GitHub and Discord buttons, and the install steps under the button once a file is picked (`…/#download` jumps there — the Discord status's Download button uses it). Below it: a picture of Wave's home page in the Obsidian theme (`site-obsidian.jpg` — a picture, not a live preview, so the page stays light), feature cards, a privacy section (no account needed) and the footer. No button glows. The website never plays the start-up animation — that is only in the app. (`index.html?demo=1`, the old live preview, still works on its own but the website no longer shows it.)

When the link is pasted into Discord, iMessage and so on, the preview shows **Wave.mp4**, a short line about it, and the icon on the side. Apps remember previews for a while, so an old preview can take a day or so to change.


## Build 48

**Lyrics.** A song's words, with the line being sung lit up (`Lyr` in `index.html`; the reader for words inside song files, `Lyrics`, was already there).
- **Where to see them:** the big player has a **Lyrics** button (key **L**) that swaps "Up next" for the words; on phones they take the place of the picture. Press **H** (clear the screen) and the words stay, big, in the middle — the line being sung in colour, two lines before and after it.
- **Where the words come from:** (1) the song file itself, when it carries them; (2) words you paste, or a `.lrc` / `.txt` file you import (Edit song → Lyrics, or "Add lyrics" on the card); (3) only if you switch on **Settings → Lyrics → Look for lyrics online**, a look-up in [LRCLIB](https://lrclib.net), an open lyrics database made for music players. That look-up sends the song's name, artist and length — nothing else — and the first time, Wave says so and asks. Wave does **not** fetch from genius.com: that site doesn't offer its lyrics to other apps, and its words have no timings anyway. You can still copy words from anywhere yourself and paste them.
- **Timing:** timed lyrics (LRC, `[01:23.45] words`) light up exactly. Words without times are spread over the song as a guess, and the card says so; **Time it to the song** plays the song and you press Space (or the button) as each line starts — once — and the times are saved.
- **Colours:** the lit line uses the theme's accent, so each theme has its own; **Settings → Lyrics** can set your own colour and the size of the words.
- Lyrics are saved with the song (in `media`, field `lyr`) and travel in backups.

**Volume past 100%.** When the warning comes up, the volume stops at 100 and nothing can move it — not a slider that is still being dragged, not the keys, not the mouse wheel — until you pick **OK, keep it** (it then goes to what you asked for) or **Back to 100%**.

**Wave Assistant.** "I didn't hear you" comes at once: while Wave listens it works out its two fixed sentences ahead of time and keeps them, and the fallback wait after the ten seconds is 0.6 s instead of 2.5 s. New voice **Wave Mommy** — soft and calm (the open voice "Jenny (Dioco)", a little slower and steadier; see `voices/README.md`). Wave doesn't copy real people's or other products' voices. Talk back was switched on once for everyone by this build; it can be turned off again.

**The computer app is "1.0".** Everywhere Wave shows the computer app's version it says 1.0 (`PC_VERSION` in `index.html`), and update messages carry no number. The number the updater compares (`desktop/package.json`) is separate and still counts up; Windows' own list of installed apps shows that one.

**Background going black.** The painted backgrounds (Sakura, Blood Moon) are kept as a picture; on a very large screen that picture was big enough for the system to throw it away after a while, which showed as black. The picture is now capped in size, checked every few seconds and painted again if it is gone, and the background is redrawn when the window comes back or changes size even while "Pause background when idle" is on.

**Player bar.** The buttons on the right (whole playlist, speed, 8D, A-B, volume, big view) sit on the same line as Shuffle / Previous / Play / Next / Repeat.

**Blood Moon layout.** The greeting, the Pause button, the queue strip and the headings start on one line down the left; the queue's buttons match the Pause button; the top links and your picture sit lower.

**Android and screen sharing.** Two changes aimed at "the people watching my stream can't hear Wave": the app now says outright that other apps may capture its sound (`allowAudioPlaybackCapture`), and its sound goes out through the ordinary music path. Not confirmed on a real phone.

**Recovery email ("Error sending email change").** This is not in Wave: the Supabase project sends its emails through a Gmail account, and Gmail is refusing the sign-in ("Username and Password not accepted"). Fix it in the Supabase dashboard → Authentication → Emails → SMTP settings: the password there has to be a Google **App Password** (Google account → Security → 2-Step Verification → App passwords), not the normal Gmail password; host `smtp.gmail.com`, port `465`, username the full Gmail address.

## Build 49

**Ocean** — a sixth theme. Wave paints a rocky coast: swells roll in and break on the rocks in a burst of spray. The sun rises on the left, crosses the sky and sets with your clock; when it has gone the moon comes up, the stars come out and the surf along the rocks glows a luminous blue (the glow uses your accent colour, the night sky your background colour). Home is laid out as: Continue listening (with Resume) and Your rotation side by side, the queue strip, Your playlists and Recently loved, then Wave picks. Your own background picture still replaces the painting.

**Sakura and Blood Moon** look more like the real thing: the cliff under the sword is now stone (planes that catch the moon or fall into shade), the cherry tree has a bark grain, and the blossom thins out towards the greeting instead of stopping at a straight line. The dark band along the bottom of the cleared screen in Blood Moon is gone (the ground is one soft gradient under real blades of grass), the cliff stands in the grass, and the cord on the sword is thin, knotted and hanging.

**Lyrics**
- On the cleared screen (press H) the words only show **while a song is actually playing** — paused, stopped or nothing loaded: no words.
- **Word by word:** when a song's lyrics carry a time for every word (the "enhanced LRC" kind: `[00:12.00] <00:12.00> Some <00:12.40> words`), each word fills in as it is sung. Lyrics with one time per line light the whole line — Wave never invents word timing it doesn't have.
- The highlight runs on the screen's own frame clock and allows for the sound card's delay, so it stays with the voice.
- **Look for lyrics online is on by default** (Settings → Lyrics). When a song has no words Wave asks LRCLIB once, and keeps the answer **only if the name and the length match** — a wrong song's words are never shown. It can't work for every song: the song has to be in that database under the same name. Switch it off in Settings → Lyrics.

**Volume:** after "OK, keep it" the volume stays at exactly 100 (no jump to 105) and Wave doesn't ask again until it has been closed and opened.

**Player bar:** the buttons on the right no longer drop for a moment after a click (A-B, 8D, shuffle, repeat) or when the assistant is used.

**Wave Assistant:** when it plays a song, "Playing from" names the playlist the song is in (or "All your songs").

**Favorites and smart playlists:** every song row and the big player have a heart; a playlist can be a favorite too (it moves up behind the pinned ones). Playlists has a row of four lists that fill themselves: Favorites, Most played, Recently added, Never played.

**Library (Settings → Library)**
- *Find duplicates* — the same file added more than once (compared byte for byte), and different files with the same title and artist. You pick which to keep; playlists that had a removed copy get the kept song in its place.
- *Cover pictures* — the picture inside a song file (MP3, M4A, FLAC) becomes the song's picture when you add it; "Look inside my songs" does it for songs you already have. A picture you set yourself is never replaced.

**Your own themes (Settings → Themes → Your themes):** make a theme (layout, colours, corners, glass, text size, what falls) and watch Wave change behind the box; save the look you have; share one as a code that starts with `WAVE-`. A code can only carry looks — every value is checked when it is used.

**Wave Recap** — only on the account `nightmare` for now (Settings → Usage). A full-screen story of your listening: minutes, most played song (a preview of it plays while its slide is up), runners-up, top artists, when you listen, and a card you can save as a picture.

**Android: a home-screen widget** — long-press the home screen → Widgets → Wave. It shows the song with previous, play/pause and next. While Wave is open (also in the background) the buttons work directly; when Wave is closed they open it.

**Keeping Wave safe (the admin page)** — Settings → Admin, shown only to the account `nightmare`; Wave's server checks every action again. Per account: send a warning, sign out everywhere, suspend for a time, ban, block the devices it has used (no sign-ins and no new accounts from them), clear its profile, and lift any of these — each with a reason the person is shown — plus a history of everything done. A "device" is a random code Wave keeps on that device (not a serial number): it holds until someone wipes Wave's data, so it stops casual ban-dodging, not a determined person. A banned or suspended account is signed out and can't sign in; Wave still plays music without an account. **This needs one database step** (`moderation.sql`, run once in Supabase → SQL Editor). Until it is run nothing changes for anyone and the Admin page says "One step left".

## Build 50

**Studio** — a new tab that takes Cinema's place (Cinema is off until you switch it on in Settings → Appearance → Tabs; your videos are kept). Pick one of your songs, or open a file from the device, and edit it:
- **On the wave:** drag to pick a part, then *Keep only this*, *Cut out*, *Silence*, *Reverse*, *Fade in*, *Fade out* or *Volume of this part*. Tap to move the play line. Zoom in for fine cuts. *Loop* plays the picked part round and round.
- **Volume line:** switch to it and tap the wave to add points; drag them up or down to draw the volume over time (double-tap a point to remove it).
- **Speed & pitch:** together like a record ("Pitch follows speed"), or apart — slower without getting lower, higher without getting faster.
- **Effects:** volume, fade in/out, even out the loudness, a three-band equalizer, reverb (four rooms), echo, 8D, left/right, cut the lows/highs, warmth. *Quick sounds* sets several at once (Slowed + reverb, Sped up, Bass boost, 8D, Underwater, Lo-fi, Phone call, Concert hall, Echo, Deep voice, High voice).
- **Undo / redo** for everything (Ctrl+Z / Ctrl+Y). Space plays and pauses, Delete cuts the picked part.
- **Save as a new song:** the result is written as a WAV file and added to your queue with its own name; you can add it to a playlist straight from the "Saved" box. **The original is never changed.** What you hear while editing is exactly what is saved (the same chain of effects does both).
- Everything happens on the device. Only edit and keep music you have the right to use.

**Player bar**
- The buttons are shared out on both sides of play: heart and (optional) extras by Shuffle on the left; sleep timer, car mode and (optional) extras by Repeat on the right. Volume and the big-view button stay on the far right. On narrower windows the optional ones step out first; on phones the heart sits next to the play buttons.
- **Heart** on the bar. **Sleep timer** on the bar and on every playlist page; the fade at the end now eases out like a hand on a volume knob instead of a straight line.
- **Speed & pitch and 8D work for anything that plays**, not only a playlist: the queue, smart playlists, Wave picks, a single song share one setting ("everything outside playlists"); each playlist still keeps its own.
- Turning 8D on or off no longer throws the seek bar back to the start for a moment.

**Car mode** — the song that is playing, huge: cover, name, a thick bar to tap through the song, three big buttons (previous, play/pause, next), and shuffle / favorite / quieter / louder. The screen stays awake. Open it from the player bar, a playlist page, the big player (phones), or say "car mode". Escape or *Exit* leaves it.

**Background sound** (Settings → Appearance → Background): a quiet sound for when no music is playing — ocean waves, rain, wind, night, fireplace, deep space, or "Match my theme". Wave makes these as it goes, so they never end and never repeat. Or use your own file: it loops with a soft cross-fade. It steps aside the moment a song starts and comes back a few seconds after the music stops.

**Tools** (a button in the queue and on every playlist page)
- **Fix song names and artists:** takes out "(Official Video)", "[Lyrics]", "HD", track numbers, site names and video ids; splits "Artist - Title"; turns "ArtistVEVO" / "Artist - Topic" into the artist; and swaps artist and title when it can tell they are the wrong way round (you have other songs by "the title"). It works from the names alone, so it is not right every time: every change is shown first and you untick what looks wrong. *Check artist and title order online* asks LRCLIB — only when pressed, only names. *Undo* puts the old names back. The files themselves are never touched.
- **Find duplicates** for just this playlist or just the queue (the whole-library one is still in Settings → Library).
- **Auto-import from a folder:** choose a folder once; any song put in it later shows up in the queue by itself (Wave looks every few seconds while open, and when you come back to it). Wave only reads the folder. This needs the computer app, or Chrome / Edge on a computer — phones and other browsers don't let an app look in a folder again later, and there Wave says so.

**Lyrics**
- When nobody is singing — before the first line, in a break, in a long stretch between two lines — three dots show instead of the music note, and fill up one after another until the words start.
- The look-up tries harder: if the song isn't found as named it also tries artist and title the other way round, and the title alone — and still only keeps an answer whose name and length match.
- Not found: it says so, and offers *Change the name* and *Add lyrics*.
- (Unchanged: words light up one by one only when the lyrics carry a time for every word. Wave doesn't guess word timing.)

**Wave Recap** (still only on the account `nightmare`)
- **Monthly and yearly:** the monthly Recap is for the month that just ended and a new one arrives on the 1st of every month; the yearly one arrives on New Year's Day. An "early look" at the month and year still being written is there too.
- Every page has its own background. Songs can be tapped to hear 30 seconds (the story waits while one plays; a ring shows the time).
- The last page is yours: profile picture, name, nine numbers (minutes, plays, songs, artists, days, longest run, minutes a day, your hour, favorites), a chart of when you listen, top songs and artists, and your favorites.
- The close button is a round button level with the progress bars.

**Wave Assistant**
- Pausing can be said any way ("pause my music", "stop playing", "hold on"…), and words the microphone often gets wrong are understood ("paws", "necks", "shuffel"). A command one letter off still works — unless it is the name of one of your songs or playlists.
- New: like / unlike this song, play my favorites, car mode, open studio, speed 1.25 / slow down / normal speed, go to the middle, what's next, stop after this song, clear the screen, find duplicates, fix song names, background sound on/off. 8D can be asked for outside a playlist.
- When it has finished speaking the music glides back up (the jump used to be heard as a click), and its voice clips no longer end abruptly.

**Themes**
- **Ocean:** the sea has a surface now — thousands of wavelets, small and packed at the horizon, long up close; swells with a shaded back and a lit face; a real path of glitter under the sun or moon; shallows by the rocks; and soft, lacy foam along the shore instead of a hard white band. The bars on the Home card move with the music.
- **Blood Moon:** the cord on the sword streams in the wind; the stand is a proper rack (bevelled base, two uprights with a horned cradle, a board with an opening); the rock top has earth, pebbles and clumps of grass; the grass at your feet grows in clumps with bare earth between.
- **Obsidian:** covers are in colour. The background is black glass under snow: a cold light far above, faint sheens, and three ranges of broken glass along the bottom.
- **Your own themes:** when one is on, only it says "in use". Deleting it takes its look off at once and it can't come back by switching themes. The maker shows all six layouts without sideways scrolling and scrolls on short windows. (A code you already shared keeps working for whoever has it — a code is the theme itself, so there is nothing on a server to switch off.)
- Dragging a colour no longer stalls the painted themes: the scene repaints when your hand rests.

**Smaller fixes:** no volume warning when Wave opens with the volume already past 100; the X in the Settings search has no box; coming back from the cleared screen (H) is instant instead of everything settling; the pin and heart on a playlist card sit together and are bigger; `@nightmare` shows "member since September 2026".

**Not built, on purpose:** turning a YouTube link or a Spotify playlist into audio files (it needs a server, and it means copying from those services); songs following an account to another device (the files would have to be stored on a server); "AI" lyrics on the device.

## Build 51

**Studio, remade.** It now works like a video editor's timeline, kept as simple as it can be:
- Your song lies on a track as a **clip**. Tap (or click) a clip to select it; tap anywhere on the timeline to move the **white line**.
- **Split** cuts the clip at the white line. **Delete** removes the selected clip (the rest closes up). **Duplicate** copies it. Drag the white ends of a selected clip to shorten it.
- **Volume**, **Fade** and **Speed** change the selected clip — and you see it on the clip itself: the wave gets taller or shorter, a fade is drawn as a slope with a shaded corner, and the clip gets shorter or longer with its speed.
- **Add a song** lays a second song underneath — a mashup. Drag it to where it should start; *Match the song's tempo* (in Speed) brings it to the same beats a minute.
- **Voice-over** records your voice over the song (the song plays while you talk; headphones keep it out of the recording). On Android this needs the newest app.
- **Snap to beat** finds the song's beat; the white line, cuts and clips then jump onto the beats.
- **Sound** has bass, treble and reverb for the whole song. The quick-sound presets are gone.
- **Save as a new song** writes everything into one new song. Your originals are never changed.
- Keys: Space play/pause · S split · Delete · Ctrl+Z / Ctrl+Y · ← → move the line · + − zoom.

**Cosmic** — a new theme: space painted by Wave (violet and pink clouds, a ringed planet, a river of cream-coloured light) with a Home of its own — what is playing sits on a planet, your playlists are planets in a row, songs are capsules.

**Playlists and the player**
- On a phone the playlist page shows *Play, Shuffle, Add songs* and **More** — everything else is in More, so your songs start higher up.
- **Shuffle** has three steps on one button: off → shuffle → **smart shuffle** (the same artist never comes twice in a row) → off.
- **Playback options** (in a playlist): its own **crossfade**, and **Resume each playlist where I left off**.
- **Speed & pitch** (playlist, or the sliders button on the bar) now also has **Mono audio** and **Skip silent parts**.
- The queue has a small play button on every song: **30 seconds** of it, so you know what it is before you add it anywhere.
- Car mode left the bar (it is in the playlist); the bar is a bit wider on a computer, and hovering a button says what it is.

**Settings**
- **App lock** (Settings → Account → App lock): a 4 to 8 digit PIN before Wave shows anything. Forgot it? Log out and sign in with your password.
- **Your own wake word** (Wave Assistant, computer app 1.6.11): Wave listens for it as well as "Hey Wave".
- The assistant no longer talks back: it does what you asked and shows a short line.
- **Background sound** moved to Settings → Background and only plays a sound you choose yourself.
- **Make a theme** can now carry its own background picture, and has many more options (colours for the black hole, what falls and lyrics; see-through buttons and text; the black hole and stars; what falls; song list spacing…).
- OG now has the same organised settings as the other themes: categories on the left, one section at a time.
- **Wave Recap** is for everyone. An early look only opens close to the date (the last week of a month; from 15 December for the year).
- **Auto-import** only takes songs you put straight into the folder (not what is in folders inside it), and checks every few seconds.
- Home shows the version on one line ("You are on release 1.0") instead of the long list.

## Build 52

- On the player bar, the A-B button's label stays on one line.

## Build 53

Two things are switched off for now (both are still in the file, each behind one switch at the top of the settings code: `STUDIO_OFF` and `COSMIC_BG`):
- **Studio is off for everyone.** The tab is gone, nothing opens it, and its switch is gone from Settings → Appearance. Songs made in the Studio before are ordinary songs and stay.
- **Cosmic has no painted background.** The theme and its Home layout stay; behind them is the theme's plain background colour (or your own picture, Settings → Background).

Also: on a phone, Cosmic's now-playing card uses the full width.
