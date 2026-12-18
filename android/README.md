# Wave for Android

Wave's page in its own app, with what a phone needs that a web page can't do:

- **Plays in the background.** The music keeps going with the screen off or another app open (a "media playback"
  service), with Wave's player in the notifications and on the lock screen: the song's picture, play / pause, next,
  previous and a seek bar. Headphone buttons work, and unplugging headphones pauses.
- **Works with no internet.** A copy of Wave comes inside the app. Your songs, playlists and settings are kept in the app.
- **Updates itself.** Like the computer app: a newer Wave is downloaded in the background and used the next time Wave
  opens (Settings → About → Check for updates → Update now, to get it straight away). New APKs are only needed when
  this folder changes.
- **Adding songs** from the phone (Files, Downloads, Google Drive…), **saving backups** into Downloads, and the **Back** button (closes what's open, then
  goes Home; on Home, Wave goes to the background and keeps playing). Wave never asks for the microphone or camera itself: Wave Assistant's mic opens the phone's own speech prompt (Google's), which asks on its own.

What the iPhone version had trouble with doesn't apply here: Android lets an app keep its music going in the
background and control it from the lock screen, as long as it shows the player in the notifications — which this does.

## Building it (on GitHub, nothing to install)

1. **Once: the signing key.** Android only installs an update over the app if it's signed with the same key every time.
   Add two repository secrets (Settings → Secrets and variables → Actions → New repository secret):
   `ANDROID_KEYSTORE` (the text in the key file you were given) and `ANDROID_KEYSTORE_PASSWORD` (its password).
   Keep the key file safe and private — never upload it to the repository.
2. Actions → **Build Wave for Android** → Run workflow. It makes `Wave.apk` and puts it in the release called
   **android**; the website's Android download button points there.

## Installing it on a phone

Open the Wave website on the phone → **Download for Android** → open `Wave.apk`. Android asks to allow installing
from your browser the first time (Settings → Install unknown apps → your browser → Allow). Updating: download the new
APK and open it — it installs over the old one and keeps everything.

## The home-screen widget (build 49)

Long-press the home screen → Widgets → Wave. It shows the song that's playing with previous, play/pause and next (`WaveWidget.java`, `res/layout/widget_wave.xml`). The playback service tells it what's playing; its buttons go to Wave's page while Wave is open, and open Wave when it is closed.
