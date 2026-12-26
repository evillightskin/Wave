/* =====================================================================
   Settings page
   ===================================================================== */
const R = (k, l, min, max, u, s, step) => ({ k, t: 'range', l, min, max, u, s, step });
const T = (k, l, s, extra) => ({ k, t: 'toggle', l, s, ...extra });
const UI = [
  { id: 'account', g: 'Account', icon: 'user', items: [{ t: 'account' }] },
  { id: 'admin', g: 'Admin', icon: 'key', items: [{ t: 'admin' }] },
  { id: 'lock', g: 'App lock', icon: 'lock', items: [{ t: 'applock' },
    { k: 'lockAfter', t: 'seg', l: 'Lock Wave by itself after', s: 'Wave always asks when it opens. It can also lock itself when it has not been used for this long (no click, tap or key). The music keeps playing', opts: [[0, 'Never'], [5, '5 min'], [15, '15 min'], ['custom', 'Custom']], when: st => !!st.lockHash, rerender: true },
    { t: 'lockmin', when: st => !!st.lockHash && st.lockAfter === 'custom' }] },
  { id: 'usage', g: 'Usage', icon: 'chart', items: [{ t: 'usage' }] },
  { id: 'themes', g: 'Themes', icon: 'theme', items: [{ t: 'themes' },
    { t: 'sub', l: 'Theme schedule' },
    T('schedOn', 'Change the theme by the clock', 'At the times you choose, Wave switches to the theme you picked for that time. Wave has to be open for it', { rerender: true }),
    { t: 'sched', when: st => !!st.schedOn }] },
  { id: 'appearance', g: 'Appearance', icon: 'palette', items: [
    { t: 'sub', l: 'Language' },
    { k: 'lang', t: 'lang', l: 'Language', s: 'The language of Wave’s buttons, tabs and menus' },
    { t: 'sub', l: 'Font' },
    { k: 'font', t: 'font', l: 'Text font', s: 'Changes the lettering everywhere in Wave. Tap one to try it. Only fonts this device has are shown' },
    { t: 'myfont' },
    { t: 'sub', l: 'Mouse' },
    { t: 'cursor' },
    { ...R('cursorSize', 'Pointer size', 16, 96, 'px'), when: st => !!st.cursor },
    { k: 'cursorPoint', t: 'seg', l: 'Where it clicks', s: 'The spot of your picture that points', opts: [['tip', 'Top-left corner'], ['center', 'Middle']], when: st => !!st.cursor },
    { k: 'cursorFx', t: 'seg', l: 'Pointer effect', s: 'Something that follows your mouse', opts: [['none', 'None'], ['sparkle', 'Sparkles'], ['mine', 'My own picture']], rerender: true },
    { k: 'cursorFxColor', t: 'color', l: 'Sparkle color', when: st => st.cursorFx === 'sparkle' },
    { t: 'curfxpic', when: st => st.cursorFx === 'mine' },
    { ...R('cursorFxSize', 'Picture size', 12, 64, 'px'), when: st => st.cursorFx === 'mine' && !!st.cursorFxPic },
    { t: 'sub', l: 'Colors' },
    { k: 'accent', t: 'color', l: 'Accent color', s: 'Buttons, highlights and links' },
    { k: 'accent2', t: 'color', l: 'Second accent', s: 'Used in gradients like the greeting' },
    { k: 'btnColor', t: 'btncolor', l: 'Button color', s: 'Play buttons and main buttons' },
    { k: 'bgColor', t: 'color', l: 'Background color', when: st => !oledOn(st) },
    T('autoText', 'Automatic text color', 'Picks light or dark text to match the background', { rerender: true }),
    { k: 'textColor', t: 'color', l: 'Text color', when: st => !st.autoText },
    T('grayCovers', 'Black-and-white pictures', 'Song and playlist pictures in black and white (Obsidian starts with this on)'),
    { t: 'sub', l: 'Your own icons' },
    { t: 'ownicons' },
    { t: 'sub', l: 'Transparency' },
    R('boxTransp', 'Box transparency', 0, 100, '%', 'Higher lets more of the background show through'),
    R('textTransp', 'Text transparency', 0, 70, '%'),
    R('btnTransp', 'Button transparency', 0, 70, '%'),
    T('blur', 'Blur behind boxes', 'Frosted-glass look. Turn off on slower devices', { rerender: true }),
    { ...R('panelBlur', 'Blur strength', 0, 40, 'px'), when: st => st.blur },
    { t: 'sub', l: 'OLED', when: () => !isLight() },
    { ...T('oled', 'OLED mode', 'True black everywhere — saves battery on OLED screens', { rerender: true }), when: () => !isLight() },
    { ...T('noGlow', 'Turn off the space glow', 'Removes the colored haze around the black hole'), when: () => !hasRows() },
    { t: 'sub', l: 'Size & shape' },
    R('fontScale', 'Interface size', 80, 130, '%'),
    R('radius', 'Corner roundness', 0, 150, '%'),
    { k: 'songDensity', t: 'seg', l: 'Song list spacing', opts: [['comfy', 'Comfortable'], ['compact', 'Compact']] },
    { t: 'sub', l: 'Background' },
    T('fullScreen', 'Full screen', 'Hides the bar at the top of the window (the one with the Wave name and the minimise and close buttons), so Wave fills the whole screen. F11 switches it too', { when: () => FullScreen.can() }),
    T('bgOverNav', 'Extend the background behind the side panel', 'The side panel with the Wave.mp4 name becomes see-through, so your background runs across the whole window (computers and wide screens)'),
    { t: 'sub', l: 'Layout — move things around' },
    { t: 'layout' },
    { t: 'sub', l: 'Tabs' },
    T('tabCinema', 'Show the Cinema tab', 'Turn off to take it out of the tab bar. Your videos are kept'),
    { ...T('tabStudio', 'Show the Studio tab', 'Edit a song — cut, fade, speed, volume, a second song, your voice — and save it as a new one'), when: () => !STUDIO_OFF },
    T('tabCommunity', 'Show the Community tab', 'Your profile and friends'),
    { t: 'sub', l: 'Home screen' },
    { ...T('greetCaps', 'Greeting in capitals'), when: () => !isCosmic() }, T('showDate', 'Show date'), T('showTime', 'Show time'), T('clock24', '24-hour clock'), T('showSeconds', 'Show seconds')]},
  { id: 'startup', g: 'Start-up', icon: 'spark', items: [
    { t: 'sub', l: 'Animation' },
    T('bootOn', 'Play the start-up animation', 'Plays each time Wave opens', { rerender: true }),
    { k: 'bootStyle', t: 'seg', l: 'Animation', opts: [['hole', 'Black hole'], ['video', 'My own video']], rerender: true, when: st => st.bootOn },
    { t: 'bootvideo', when: st => st.bootOn && st.bootStyle === 'video' },
    { t: 'bootpreview', when: st => st.bootOn || !!st.bootSound },
    { t: 'sub', l: 'Sound' },
    { t: 'bootsound' },
    { ...R('bootVol', 'Start-up sound volume', 0, 100, '%'), when: st => !!st.bootSound }]},
  { id: 'library', g: 'Library', icon: 'music', items: [
    T('autoCover', 'Use the picture inside new songs', 'When a song you add carries its own cover picture, Wave uses it as the song’s picture'),
    { t: 'libtools' }] },
  { id: 'playback', g: 'Playback', icon: 'sliders', items: [
    { t: 'sub', l: 'Volume & flow' },
    Object.defineProperties(R('volume', 'Volume', 0, 100, '%'), { max: { get: () => Player.volMax(), enumerable: true }, s: { get: () => Player.volMax() > 100 ? 'Past 100% turns quiet songs up — all the way to 300%. Wave warns you first' : '', enumerable: true }, when: { value: () => !PHONE_VOLUME, enumerable: true } }),
    { t: 'info', l: 'Volume follows your phone’s volume buttons and slider.', when: () => PHONE_VOLUME },
    T('autoplay', 'Play the next song automatically'),
    { t: 'sub', l: 'Alarm' },
    T('alarmOn', 'Wake me with music', 'At the time you set, Wave starts playing a playlist or a song, every day until you turn this off', { rerender: true }),
    { t: 'alarm', when: st => !!st.alarmOn },
    { ...T('mono', 'Mono audio', 'Left and right are mixed together, so both ears get the whole song — for one earbud, or songs that only play on one side'), when: st => !isIOS && st.fxEngine !== false },
    { ...R('crossfade', 'Crossfade', 0, 12, ' s', 'Blends the end of one song into the next. 0 turns it off'), when: () => CAN_SET_VOLUME || !isIOS },
    { ...T('smoothPause', 'Smooth play & pause', 'Fades in and out instead of cutting'), when: () => CAN_SET_VOLUME || !isIOS },
    T('prevRestarts', 'Previous restarts the song first', 'After 3 seconds, Previous jumps to the start'),
    T('resume', 'Resume where you left off', 'Remembers your song and spot when you come back'),
    T('plResume', 'Resume each playlist where I left off', 'Pressing Play on a playlist goes back to the song and the spot you stopped at in that playlist'),
    T('skipSilence', 'Skip silent parts', 'Jumps over silence at the start, the end and in the middle of a song. Wave listens through each song once, the first time it plays'),
    T('playerBar', 'Player bar at the bottom', 'The song, its picture, play / pause and how far along it is — at the bottom of every page'),
    T('nowPlayingBanner', 'Show “Now playing” on the Playlists page'),
    T('removeFromQueue', 'Remove songs from the queue after adding them to a playlist'),
    { ...T('autoResume', 'Come back after other sounds', 'When a call, TikTok, Discord or another app plays sound, Wave pauses and lets it play. It starts again when the phone says that sound is over, or as soon as you open Wave. Off: it just stays paused.'), when: () => isIOS },
    { ...T('lockHold', 'Keep lock-screen Play working after a pause', 'iPhones freeze a home-screen app a few seconds after its music is paused in the background, and Play on the lock screen then makes no sound. With this on, Wave stays awake silently for up to 10 minutes after you pause from the lock screen or leave right after pausing. During that time the lock screen can show Wave as playing — pressing the button there starts the music.'), when: () => isIOS },
    { t: 'sub', l: 'Sleep timer' },
    { ...R('sleepFade', 'Sleep timer fade-out', 5, 120, ' s', 'How long the music fades before it stops'), when: () => CAN_SET_VOLUME || !isIOS },
    { t: 'sub', l: 'Speed' },
    R('speed', 'Playback speed', 50, 200, '%', null, 5),
    T('keepPitch', 'Keep pitch when speed changes'),
    { t: 'sub', l: 'Sound effects' },
    { t: 'info', l: 'On iPhone and iPad, the equalizer is turned off so your music keeps playing when you leave the app or lock the screen.', when: () => isIOS },
    { t: 'info', l: IOS_LIMITS, when: () => isIOS && !IOS_APP },
    { ...T('fxEngine', 'Sound effects engine', 'Needed for the equalizer and mono audio', { reload: true, rerender: true }), when: () => !isIOS },
    { k: 'eqPreset', t: 'seg', l: 'Equalizer preset', opts: [['flat', 'Flat'], ['bass', 'Bass'], ['vocal', 'Vocal'], ['treble', 'Treble']], rerender: true, when: st => !isIOS && st.fxEngine !== false },
    { ...R('eqBass', 'Bass', -12, 12, ' dB'), when: st => !isIOS && st.fxEngine !== false }, { ...R('eqMid', 'Mids', -12, 12, ' dB'), when: st => !isIOS && st.fxEngine !== false }, { ...R('eqTreble', 'Treble', -12, 12, ' dB'), when: st => !isIOS && st.fxEngine !== false }]},
  { id: 'keys', g: 'Keyboard shortcuts', icon: 'key', items: [T('keysOn', 'Use keyboard shortcuts', 'For computers. Click a shortcut, then press the keys you want. Click the sound next to it to give that key its own sound'), { t: 'keys' },
    { t: 'sub', l: 'Key sounds' },
    T('keySoundsOn', 'Play the sounds when I press a shortcut', 'Upload any short sound: a click, a beat, a voice. Only the first 1.5 seconds play, and pressing again while it plays does not start it over', { rerender: true }),
    { ...R('keySoundVol', 'Key sound volume', 0, 100, '%'), when: st => st.keySoundsOn },
    { t: 'keysounds' },
    { t: 'sub', l: 'Panic keys' },
    { ...T('globalKeys', 'Panic and widget keys work everywhere', 'Even when another window is in front or Wave is hidden. They need Ctrl, Alt or the Windows key', { rerender: true }), when: () => !!DESK2 },
    T('panicResume', 'After a panic, start the music again when Wave comes back')] },
  { id: 'discord', g: 'Discord RPC', icon: 'game', items: [
    { t: 'rpcnote' },
    { t: 'deskold', when: () => !!DESK2 && !(DESKTOP.api >= 5) },
    T('rpcOn', 'Discord RPC', 'Show what you’re listening to on Discord', { rerender: true }),
    { ...T('rpcPaused', 'Show when paused', 'Keeps your status up while the music is paused: “Song name – Paused”'), when: st => st.rpcOn },
    { ...T('rpcArt', 'Track artwork', 'The cover you gave the song in Wave. Songs without one show the Wave picture. Discord can only show a picture that’s online, so with a Wave account the cover is put on Wave’s server (only the picture, nothing else); as a guest you always get the Wave picture'), when: st => st.rpcOn },
    { t: 'sub', l: 'Profile buttons', when: st => st.rpcOn },
    { ...T('rpcBtnDiscord', '“Discord” button', 'A button under your status that invites people to the Wave Discord server'), when: st => st.rpcOn },
    { ...T('rpcBtnDownload', '“Download” button', 'A button under your status that takes people to the Wave website'), when: st => st.rpcOn }] },
  { id: 'desktop', g: 'Widget & PC', icon: 'pc', items: [
    { t: 'desk' },
    { t: 'sub', l: 'Widget', when: () => !!DESK2 },
    { ...T('widgetTop', 'Keep the widget on top of other windows'), when: () => !!DESK2 },
    { ...R('widgetAlpha', 'Widget background', 35, 100, '%', 'Lower lets your desktop show through'), when: () => !!DESK2 },
    { k: 'widgetPlace', t: 'seg', l: 'Where the widget sits', s: 'Top middle puts it in the middle of the very top of your screen, every time it opens', opts: [['free', 'Where I put it'], ['top', 'Top middle']], when: () => !!DESK2 && DESK2.api >= 12 },
    { t: 'info', l: 'A new place for the widget — the top middle of your screen — comes with the newest computer app: Settings → About → Check for updates.', when: () => !!DESK2 && !(DESK2.api >= 12) },
    { t: 'sub', l: 'Start with your PC', when: () => !!DESK2 },
    { ...T('autoStart', 'Open Wave when the computer starts', 'Wave opens by itself after you sign in to Windows', { rerender: true }), when: () => !!DESK2 },
    { k: 'autoStartAs', t: 'seg', l: 'Open as', opts: [['full', 'Full window'], ['widget', 'Widget'], ['min', 'Minimized']], when: st => !!DESK2 && st.autoStart },
    { t: 'sub', l: 'App icon', when: () => !!DESK2 },
    { t: 'appicon', when: () => DeskIcon.can() },
    { t: 'info', l: 'Choosing your own picture as Wave’s icon comes with the newest computer app: Settings → About → Check for updates.', when: () => !!DESK2 && !DeskIcon.can() }] },
  { id: 'fall', g: 'Falling effect', icon: 'spark', items: [
    { k: 'fallFx', t: 'tiles', l: 'What falls', s: 'Drifts down over the background, in every theme. “Theme’s own” is snow in Obsidian, blossom in Sakura, red leaves in Blood Moon and nothing in the others', opts: [['theme', 'Theme’s own', 'theme'], ['none', 'Nothing', 'none'], ['snow', 'Snow', 'snow'], ['rain', 'Rain', 'drop'], ['stars', 'Stars', 'star'], ['hearts', 'Hearts', 'heart'], ['mine', 'My picture', 'image']], rerender: true },
    { t: 'fallpic', when: st => st.fallFx === 'mine' },
    { ...R('fallAmount', 'Amount', 10, 250, '%'), when: st => Fall.which(st) !== 'none' },
    { ...R('fallSpeed', 'Speed', 20, 300, '%'), when: st => Fall.which(st) !== 'none' },
    { ...R('fallSize', 'Size', 40, 300, '%'), when: st => Fall.which(st) !== 'none' },
    { k: 'fallColor', t: 'color', l: 'Color', s: 'Leave it as it is for the usual color', when: st => ['snow', 'rain', 'stars', 'hearts', 'blossom'].includes(Fall.which(st)) }] },
  { id: 'notify', g: 'Notifications', icon: 'info', items: [
    T('notify', 'Show notifications', 'The little messages that pop up by themselves. Off: all of them stay quiet. Messages about something you just did still show', { rerender: true }),
    { t: 'sub', l: 'Which ones', when: st => st.notify !== false },
    { t: 'nkind', k: 'miles', l: 'Milestones', s: '“Milestone reached…”', when: st => st.notify !== false },
    { t: 'nkind', k: 'update', l: 'Updates', s: 'A new version of Wave is ready', when: st => st.notify !== false },
    { t: 'nkind', k: 'friends', l: 'Friend requests', s: 'The number on the Community tab', when: st => st.notify !== false },
    { t: 'nkind', k: 'assist', l: 'Wave Assistant', s: 'What the assistant did, when its box is closed', when: st => st.notify !== false },
    { t: 'nkind', k: 'notes', l: 'Song notes', s: 'A note popping up when the song gets to it', when: st => st.notify !== false },
    { t: 'nkind', k: 'volume', l: 'Loud volume warning', s: 'The warning when you go past 100%', when: st => st.notify !== false },
    { t: 'nkind', k: 'other', l: 'Everything else', s: 'Any other message that shows up by itself', when: st => st.notify !== false }] },
  { id: 'rest', g: 'Resting mode', icon: 'moon', items: [
    { t: 'info', l: 'A black screen while your music keeps playing — for falling asleep, or just resting your eyes. It shows the time and how long you’ve been resting, and Wave stops drawing everything else so your device has almost nothing to do. Move the mouse or tap for the music’s buttons; Esc leaves.' },
    T('restClock', 'Show the time'),
    { t: 'restgo' }] },
  { id: 'notes', g: 'Song notes', icon: 'note', items: [
    { t: 'info', l: 'Leave a note at any moment of a song — open the big player and press the note button (or the N key). Notes show as small dots on the progress line.' },
    T('notesShow', 'Show notes while a song plays', 'A note pops up when the song gets to it')] },
  { id: 'lyrics', g: 'Lyrics', icon: 'lyr', items: [
    { t: 'info', l: 'A song’s words, with the line being sung lit up — and each word, when the lyrics carry a time for every word. Open the big player and press Lyrics (or the L key). Wave uses the words inside the song file when there are some; otherwise it looks them up, or you paste them or import a .lrc or .txt file. Words without times are spread over the song as a guess — “Time it to the song” lets you tap along once to make it exact.' },
    T('lyrOn', 'Lyrics', 'The Lyrics button in the big player', { rerender: true }),
    { ...T('lyrHud', 'Lyrics on the cleared screen', 'Press H to hide everything: while a song is playing, its words stay, big, in the middle'), when: st => st.lyrOn !== false },
    { ...T('lyrOnline', 'Look for lyrics online', 'On: when a song has no words of its own, Wave asks LRCLIB (lrclib.net, an open lyrics database) and keeps the answer only if the name and the length match your song. It sends the song’s name, artist and length — nothing else. Off: Wave never goes online for words'), when: st => st.lyrOn !== false },
    { k: 'lyrColor', t: 'lyrcolor', l: 'Color of the line being sung', s: 'Your own color', when: st => st.lyrOn !== false },
    { ...R('lyrSize', 'Size of the words', 70, 160, '%', '', 5), when: st => st.lyrOn !== false }] },
  { id: 'assistant', g: 'Wave Assistant', icon: 'spark', items: [
    { t: 'info', l: 'Type what Wave should do: “play my most listened song”, “play Late Nights playlist”, “next”, “volume 50”, “what’s playing?”, “sleep timer 30 minutes”, “resting mode”… Press the Wave Assistant button at the top, or the A key, type it and press Enter. Wave Assistant takes typed commands only — it does not listen to the microphone.' },
    T('assistOn', 'Show the Wave Assistant button', '', { rerender: true })] },
  { id: 'pbar', g: 'Player bar', icon: 'list', items: [
    { t: 'info', l: 'Add buttons from the playlist page to the bar at the bottom. They work on the playlist that’s playing.' },
    T('pbFlow', 'Whole playlist or one song', 'Whether the music carries on to the next song by itself'),
    T('pbSound', 'Speed & pitch', 'Change the speed, pitch and reverb of the playlist that’s playing'),
    { ...T('pb8d', '8D audio', 'The music circles around your head — best with headphones'), when: () => !isIOS },
    T('pbAB', 'A-B repeat', 'Pick two points in a song — Wave plays the part between them over and over. Press once where it should start, again where it should end, and once more to stop')] },
  { id: 'blackhole', g: 'Black hole', icon: 'orbit', items: [
    T('bhOn', 'Show black hole'),
    { k: 'bhColor', t: 'color', l: 'Black hole color', s: 'Pick any color you want' },
    R('bhSize', 'Size', 40, 180, '%'), R('bhSpeed', 'Spin speed', 0, 300, '%'), R('bhBright', 'Brightness', 20, 200, '%'),
    T('bhInteractive', 'Follow your mouse', 'Tilts the disk as you move'),
    T('stars', 'Stars'), R('starDensity', 'Star / particle amount', 10, 250, '%'),
    T('lensing', 'Light bending', 'Stars warp around the hole'),
    T('particles', 'Keep particles on screen', 'Floating particles stay when the black hole is off or a custom background is on')]},
  { id: 'background', g: 'Background', icon: 'image', items: [{ t: 'hud' }, { t: 'bg' }, { t: 'plbg' }, { ...R('bgDim', 'Darken background', 0, 90, '%'), get l(){ return isLight() ? 'Lighten background' : 'Darken background'; } }, R('bgBlur', 'Blur background', 0, 30, 'px'),
    { t: 'sub', l: 'Background sound' },
    T('ambOn', 'Play a sound while no music is playing', 'Your own sound or piece of music, looped with a soft cross-fade. It steps aside the moment a song starts and comes back a few seconds after the music stops', { rerender: true }),
    { t: 'ambfile', when: st => st.ambOn },
    { ...R('ambVol', 'Background sound volume', 0, 100, '%'), when: st => st.ambOn && !!st.ambOwnName }] },
  { id: 'performance', g: 'Performance', icon: 'bolt', items: [
    { k: 'quality', t: 'seg', l: 'Black hole quality', s: 'Lower uses less battery', opts: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], when: () => !hasRows() },
    { k: 'fps', t: 'seg', l: 'Frame rate limit', s: 'Pictures a second for the background and effects. Max is as fast as your screen refreshes; no screen can show more than that', opts: [[30, '30'], [60, '60'], [90, '90'], [120, '120'], [144, '144'], [0, 'Max']] },
    T('reduceMotion', 'Reduce motion', 'Fewer animations, slower spin'),
    T('pauseIdle', 'Pause background when idle', 'Freezes it after 2 minutes without input'),
    T('showFps', 'Show FPS counter'),
    { t: 'presets' }]},
  { id: 'about', g: 'About', icon: 'info', items: [{ t: 'about' }] },
  { id: 'backup', g: 'Backup & sharing', icon: 'box', items: [{ t: 'backup' }] },
  { id: 'reset', g: 'Reset', icon: 'reset', items: [{ t: 'reset' }] }
];
const isTouchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
/* ---------- layout: the order of the tabs, and the Home boxes (order, half width, hidden) ---------- */
const TAB_IDS = ['home', 'playlists', 'studio', 'cinema', 'community', 'settings'], TAB_NAMES = { home: 'Home', playlists: 'Playlists', studio: 'Studio', cinema: 'Cinema', wrapped: 'Usage', community: 'Community', settings: 'Settings' };
const HB_IDS = ['greet', 'queue', 'widgets', 'miles', 'ver'], HB_NAMES = { greet: 'Greeting and clock', queue: 'Queue', widgets: 'Your pictures', miles: 'Milestones', ver: 'Version' };
const ordered = (saved, all) => { const a = (Array.isArray(saved) ? saved : []).filter((x, i, arr) => all.includes(x) && arr.indexOf(x) === i); return [...a, ...all.filter(x => !a.includes(x))]; };
const tabOrder = () => { const o = ordered(S.settings.tabOrder, TAB_IDS); if (!(S.settings.tabOrder || []).includes('community')) { o.splice(o.indexOf('community'), 1); o.splice(o.indexOf('cinema') + 1, 0, 'community'); } if (!(S.settings.tabOrder || []).includes('studio')) { o.splice(o.indexOf('studio'), 1); o.splice(o.indexOf('cinema'), 0, 'studio'); } return STUDIO_OFF ? o.filter(x => x !== 'studio') : o; }, homeOrder = () => ordered(S.settings.homeOrder, HB_IDS);
function tabName(id){ const n = String((S.settings.tabNames || {})[id] || '').trim(); return n || TAB_NAMES[id] || id; }
function applyLayout(){
  const st = S.settings;
  tabOrder().forEach((id, i) => { const b = document.querySelector(`.nav button[data-page="${id}"]`); if (b) { b.style.order = i + 1; const l = b.querySelector('.tl'); if (l) l.textContent = tabName(id); } });
  const stt = $('#setTitle'); if (stt) stt.textContent = tabName('settings');
  const box = $('#homeBoxes'); if (!box) return;
  homeOrder().forEach((id, i) => {
    const el = box.querySelector(`.hb[data-hb="${id}"]`); if (!el) return;
    el.style.order = i; el.classList.toggle('half', !!(st.homeHalf || {})[id]); el.hidden = !!(st.homeHide || {})[id];
  });
}
try { applyLayout(); } catch (e) {}
const visibleUI = () => UI.filter(g => !(g.id === 'keys' && isTouchOnly) && !(window.WaveAndroid && (g.id === 'discord' || g.id === 'desktop')) && !(g.id === 'blackhole' && hasRows()) && !(g.id === 'admin' && !Mod.shown()));   // (no black hole — or its settings — in Obsidian and Sakura)   // (the Android app has no Discord status or computer settings)
const allCtrls = UI.flatMap(g => g.items);
const rangeP = (o, v) => ((v - o.min) / (o.max - o.min) * 100).toFixed(1) + '%';
function ctrlHTML(o){
  if (o.when && !o.when(S.settings)) return '';
  const v = S.settings[o.k], sub = o.s ? `<small>${esc(o.s)}</small>` : '';
  switch (o.t) {
    case 'sub': return `<div class="subhead">${esc(o.l)}</div>`;
    case 'applock': { const on = !!S.settings.lockHash; return `<div class="stack"><div class="top lt"><span>${on ? (S.settings.lockKind === 'text' ? 'Wave is locked with a password' : 'Wave is locked with a PIN') : 'Lock Wave with a PIN or password'}<small>${on ? 'Wave asks for it before it shows anything. The music you were playing is not stopped by the lock' : 'Wave asks for it before it shows your music, playlists and settings on this device: 4 to 16 numbers, letters, or both. It keeps other people out of the app; it does not encrypt your files'}</small></span></div><div class="btnrow">${on ? `<button class="btn sm ghost" data-act="lockset">${ic('edit', 15)}Change it</button><button class="btn sm ghost" data-act="locknow">${ic('lock', 15)}Lock now</button><button class="btn sm ghost" data-act="lockoff">${ic('x', 15)}Turn off</button>` : `<button class="btn sm primary" data-act="lockset">${ic('lock', 15)}Set a PIN or password</button>`}</div></div>`; }
    case 'wakeword': { const w = S.settings.assistWakeWord || ''; if (!(DESKTOP && DESKTOP.api >= 10)) return `<div class="stack"><div class="top lt"><span>Your own wake word<small>This needs the newest computer app: Settings → About → Check for updates.</small></span></div></div>`;
      return `<div class="stack"><div class="top lt"><span>Your own wake word<small>Wave listens for this as well as “Hey Wave”. Two or three clear words work best, for example “hey music” or “okay jukebox”. Leave it empty to only use “Hey Wave”</small></span></div><div class="btnrow ww-row"><input type="text" class="field ww-in" id="wakeWordIn" maxlength="30" autocomplete="off" spellcheck="false" placeholder="hey music" value="${esc(w)}"><button class="btn sm primary" data-act="wakeword">Save</button></div></div>`; }
    case 'ambfile': return `<div class="stack"><div class="top lt"><span>${S.settings.ambOwnName ? 'Your sound: “' + esc(S.settings.ambOwnName) + '”' : 'No sound chosen yet'}<small>${S.settings.ambOwnName ? 'It loops for ever, fading into itself. It stays on this device' : 'Pick a sound or a piece of music from this device. It stays on this device'}</small></span></div><div class="btnrow"><button class="btn sm ${S.settings.ambOwnName ? 'ghost' : 'primary'}" data-act="ambpick">${ic('upload', 15)}${S.settings.ambOwnName ? 'Choose another' : 'Choose a sound'}</button>${S.settings.ambOwnName ? `<button class="btn sm ghost" data-act="ambclear">${ic('trash', 15)}Remove</button>` : ''}</div></div>`;
    case 'nkind': { const on = !(S.settings.notifyOff || {})[o.k]; return `<button class="item" data-nkind="${o.k}" aria-pressed="${on}"><span class="lbl">${esc(o.l)}<small>${esc(o.s)}</small></span><span class="tog${on ? ' on' : ''}"></span></button>`; }
    case 'themes': return themesHTML() + MyThemes.html();
    case 'lockmin': return `<div class="stack"><div class="top lt"><span>Your own time<small>How many minutes without using Wave before it locks: from 1 to 720 (12 hours)</small></span><span class="lk-min"><input type="number" class="field" id="lockMinIn" min="1" max="720" step="1" inputmode="numeric" value="${Lock.customMin}" aria-label="Minutes before Wave locks"><span>minutes</span></span></div></div>`;
    case 'sched': return Sched.html();
    case 'alarm': return Alarm.html();
    case 'plbg': return S.playlists.length ? `<div class="stack"><div class="top"><span>A background for one playlist<small>Give a playlist its own picture. It shows while that playlist is open, in place of your usual background</small></span></div><div class="namerow"><select id="plbgSel" class="field" aria-label="Playlist">${S.playlists.map(p => `<option value="${p.id}">${esc(p.name)}${p.bg ? ' — has one' : ''}</option>`).join('')}</select><button class="btn sm ghost" data-act="plbgSet">${ic('image', 15)}Choose</button></div></div>` : '';
    case 'admin': return Mod.panelHTML();
    case 'themereset': return `<div class="stack"><div class="top"><span>Colours<small>Picking a theme sets its colours. Change any of them in Appearance — they're kept for this theme</small></span><button class="btn sm ghost" data-act="themeReset">${ic('reset', 15)}Use the theme's colours again</button></div></div>`;
    case 'usage': return `${Recap.entryHTML()}<div class="usage-in" id="usageBox"></div>`;
    case 'libtools': return `<div class="stack"><div class="top lt eq"><span>Duplicates<small>Finds the same file added more than once, and different files that share a name. Nothing is removed until you say so</small></span><button class="btn sm ghost" data-act="dupes">${ic('search', 15)}Find duplicates</button></div></div><div class="stack"><div class="top lt eq"><span>Trash<small>Songs and playlists you delete wait here for ${Trash.DAYS} days, then they are removed for good</small></span><button class="btn sm ghost" data-act="trash" id="trashBtn">${ic('trash', 15)}Open the trash${Trash.count() ? ' (' + Trash.count() + ')' : ''}</button></div></div>`;
    case 'restgo': return `<div class="stack"><div class="btnrow"><button class="btn sm primary" data-act="restGo">${ic('moon', 16)}Start resting mode</button></div></div>`;
    case 'assistvoice': { const k = Assist.voiceKind(); return `<div class="stack"><div class="top"><span>Speaking to Wave<small>${k === 'android' ? 'Uses your phone’s own speech — it asks for the microphone itself.' : k === 'desktop' ? 'Uses Windows’ own speech recognizer, right on your computer. Windows may ask to let desktop apps use the microphone.' : k === 'browser' ? 'Uses your browser’s speech recognition.' : DESKTOP ? 'Voice needs the newest computer app (Windows): Settings → About → Check for updates. Typing works now.' : 'Voice isn’t available on this device — typing works.'}</small></span><button class="btn sm ghost" data-act="assist">${ic('mic', 15)}Try it</button></div></div>`; }
    case 'wakeold': return `<div class="stack"><div class="deskcard upd"><span class="dc-ic">${ic('download', 22)}</span><span style="flex:1"><b>“Hey Wave” needs the newest computer app</b><small style="display:block;color:var(--muted);font-size:13px;margin-top:2px">The older app reacted to ordinary talking, so listening is switched off until you update: Settings → About → Check for updates.</small></span></div></div>`;
    case 'assistvoices': { setTimeout(() => { try { Talk.refresh(); } catch (e) {} }, 0); const vs = Assist.voices(), wid = Talk.idOf(S.settings.assistVoice), cur = wid ? null : vs.find(v => v.voiceURI === S.settings.assistVoice || v.name === S.settings.assistVoice), ts = Talk.state(), pr = Talk.progress();
      const card = ([id, name, about]) => { const have = Talk.ready(id), on = have && wid === id, busy = pr && pr.id === id, pc = busy && pr.total ? Math.min(100, Math.round(pr.got / pr.total * 100)) : 0;
        return `<div class="vcard${on ? ' on' : ''}" data-vid="${id}"><button class="vplay" data-vplay="${id}" aria-label="Hear ${esc(name)}">${ic('play', 15)}</button><span class="vname"><b>${esc(name)}</b><small>${esc(about)}</small></span>${busy ? `<span class="vprog"><i data-vbar style="width:${pc}%"></i></span><small class="vpc" data-vpc>${pc}%</small><button class="btn sm ghost" data-vstop>Stop</button>` : have ? `${on ? `<span class="vuse on">${ic('check', 15)}In use</span>` : `<button class="btn sm primary" data-vuse="${id}">Use</button>`}<button class="iconbtn vdel" data-vdel="${id}" aria-label="Remove ${esc(name)}">${ic('trash', 16)}</button>` : `<button class="btn sm ghost" data-vget="${id}"${pr ? ' disabled' : ''}>${ic('download', 15)}Get · ${Talk.MB} MB</button>`}</div>`; };
      return `<div class="stack"><div class="top"><span>Wave’s voices<small>${Talk.can() ? `Real, different voices — press ▶ to hear one, then get the ones you like. The first one also fetches Wave’s speech engine (about ${Talk.ENGINE_MB} MB). After that they work with no internet, and nothing you say or play leaves your computer` : DESKTOP ? 'New voices need the newest computer app: Settings → About → Check for updates' : 'Press ▶ to hear them. Using them needs the Wave computer app — here Wave speaks with this device’s own voice'}</small></span></div>
        <div class="vlist${Talk.can() ? '' : ' off'}">${Talk.LIST.map(card).join('')}</div><p class="vnote">The voices come from the open-source Piper project. Wave Mommy is the voice “Jenny (Dioco)”. Alba: CSTR, University of Edinburgh (CC BY 4.0). Nathan: OpenSLR 83 (CC BY-SA 4.0). The others are public domain. Speech engine: ONNX Runtime and eSpeak NG.</p></div>
        <div class="stack"><div class="top"><span>This device’s own voices<small>${vs.length ? `${plural(vs.length, 'voice')} that came with this device` : 'This device has no voices to choose from'}${wid && Talk.ready(wid) ? '. Pick one to use it instead of Wave’s voice' : ''}</small></span></div>
        ${vs.length ? `<div class="fdrop" id="voiceDrop"><button class="fd-btn" data-act="fontDrop" aria-label="Voice"><span>${esc(wid && Talk.ready(wid) ? 'Not used — a Wave voice is on' : cur ? cur.name : 'The device’s usual voice')}</span>${ic('down', 18)}</button><div class="fd-list" hidden><button data-voicepick="" class="${cur || wid ? '' : 'on'}"><span>The device’s usual voice</span>${cur || wid ? '' : ic('check', 16)}</button>${vs.map(v => `<button data-voicepick="${esc(v.voiceURI || v.name)}" class="${cur === v ? 'on' : ''}"><span>${esc(v.name)} <small class="vl">${esc(v.lang || '')}</small></span>${cur === v ? ic('check', 16) : ''}</button>`).join('')}</div></div>` : ''}</div>`; }
    case 'voicetry': return `<div class="stack"><div class="btnrow"><button class="btn sm ghost" data-act="voiceTry">${ic('vol', 15)}Hear it</button></div></div>`;
    case 'ownicons': return `<div class="stack"><div class="top"><span>Side panel icons<small>Use any picture for each button: PNG, SVG, GIF or WEBP — a see-through background works best</small></span></div><div class="ownic-grid">${NAV_ICONS.filter(([id]) => (id !== 'widget' || Widget.available) && !(id === 'studio' && STUDIO_OFF)).map(([id, l, icn]) => `<div class="ownic-it"><span class="oi">${navIconURLs[id] ? `<img src="${navIconURLs[id]}" alt="">` : ic(icn, 20)}</span><b>${esc(id === 'widget' ? l : tabName(id))}</b>${navIconURLs[id] ? `<button data-navicon-rm="${id}">Reset</button>` : ''}<button data-navicon-up="${id}">${navIconURLs[id] ? 'Change' : 'Upload'}</button></div>`).join('')}</div></div>`;
    case 'info': return `<div class="stack"><p class="note" style="font-size:13px">${esc(o.l)}</p></div>`;
    case 'font': { const fonts = [...(S.settings.myFont ? [['mine', [S.settings.myFont.name, fontStack('mine')]]] : []), ...Object.entries(FONTS).filter(([, f]) => !f[2] || fontHere(f[2]))];
      const cur = fonts.find(([id]) => id === (S.settings.font || 'system')) || fonts.find(([id]) => id === 'system'), fam = st => st.replace(/"/g, "'");
      return `<div class="stack"><div class="top"><span>${esc(o.l)}${sub}</span></div><div class="fdrop" id="fontDrop"><button class="fd-btn" data-act="fontDrop" style="font-family:${fam(cur[1][1])}"><span>${esc(cur[1][0])}</span>${ic('down', 18)}</button><div class="fd-list" hidden>${fonts.map(([id, [name, stack]]) => `<button data-seg="font" data-v="${id}" class="${cur[0] === id ? 'on' : ''}" style="font-family:${fam(stack)}"><span>${esc(name)}</span>${cur[0] === id ? ic('check', 16) : ''}</button>`).join('')}</div></div></div>`; }
    case 'myfont': { const f = S.settings.myFont; return `<div class="stack"><div class="top"><span>Your own font<small>Use a font file you have: TTF, OTF, WOFF or WOFF2. It stays on this device</small></span></div>${f ? `<div class="sndbox"><span class="sn">${esc(f.name)}<small>Your font</small></span></div>` : ''}<div class="btnrow"><button class="btn sm ghost" data-act="fontUpload">${ic('upload', 16)}${f ? 'Use a different font file' : 'Upload a font file'}</button>${f ? '<button class="btn sm ghost" data-act="fontRemove">Remove it</button>' : ''}</div></div>`; }
    case 'bootvideo': { const v = S.settings.bootVideo; return `<div class="stack"><div class="top"><span>Your video<small>${v ? `${esc(v.name)} · ${fmtCut(v.a)} to ${fmtCut(v.b)} · ${(v.b - v.a).toFixed(1)} seconds` : 'Pick a video, then choose the part that plays and how it fits the screen. Until then the black hole plays'}</small></span></div><div class="btnrow">${v ? `<button class="btn sm primary" data-act="bootVidEdit">${ic('edit', 16)}Edit it</button><button class="btn sm ghost" data-act="bootVidUpload">${ic('upload', 16)}Use a different video</button><button class="btn sm ghost" data-act="bootVidRemove">Remove it</button>` : `<button class="btn sm primary" data-act="bootVidUpload">${ic('upload', 16)}Upload a video</button>`}</div></div>`; }
    case 'cursor': { const c = S.settings.cursor; return `<div class="stack"><div class="top"><span>Your own pointer<small>Use any picture as the mouse pointer — PNG, GIF, SVG, ICO or CUR. A see-through background works best</small></span></div>${c ? `<div class="sndbox"><span class="curprev">${curURL ? `<img src="${curURL}" alt="">` : ''}</span><span class="sn">${esc(c.name)}<small>Your pointer</small></span></div>` : ''}<div class="btnrow"><button class="btn sm ${c ? 'ghost' : 'primary'}" data-act="curUpload">${ic('upload', 16)}${c ? 'Use a different picture' : 'Upload a pointer'}</button>${c ? '<button class="btn sm ghost" data-act="curRemove">Back to the normal pointer</button>' : ''}</div></div>`; }
    case 'fallpic': { const c = S.settings.fallPic; return `<div class="stack"><div class="top"><span>Your falling picture<small>A small picture that drifts down — a snowflake, a leaf, a logo. PNG, GIF, SVG or WEBP; a see-through background works best</small></span></div>${c ? `<div class="sndbox"><span class="curprev">${fallURL ? `<img src="${fallURL}" alt="">` : ''}</span><span class="sn">${esc(c.name)}<small>Falling now</small></span></div>` : ''}<div class="btnrow"><button class="btn sm ${c ? 'ghost' : 'primary'}" data-act="fallUpload">${ic('upload', 16)}${c ? 'Use a different picture' : 'Upload a picture'}</button>${c ? '<button class="btn sm ghost" data-act="fallRemove">Remove it</button>' : ''}</div></div>`; }
    case 'appicon': { const a = DeskIcon.info; return `<div class="stack"><div class="top"><span>Wave’s icon on this computer<small>Any picture of yours: on Wave’s window and the taskbar straight away${a.shortcuts ? ', and on its desktop and Start-menu shortcuts' : ''}. Wave’s own icon is one press away</small></span></div>${a.custom && a.url ? `<div class="sndbox"><span class="curprev"><img src="${a.url}" alt=""></span><span class="sn">Your picture<small>Wave’s icon now</small></span></div>` : ''}<div class="btnrow"><button class="btn sm ${a.custom ? 'ghost' : 'primary'}" data-act="iconPick">${ic('upload', 16)}${a.custom ? 'Use a different picture' : 'Choose a picture'}</button>${a.custom ? '<button class="btn sm ghost" data-act="iconReset">Back to Wave’s icon</button>' : ''}</div></div>`; }
    case 'curfxpic': { const c = S.settings.cursorFxPic; return `<div class="stack"><div class="top"><span>Your effect picture<small>A small picture that trails behind your mouse — a star, a heart, a logo. PNG, GIF, SVG or WEBP; a see-through background works best</small></span></div>${c ? `<div class="sndbox"><span class="curprev">${curFxURL ? `<img src="${curFxURL}" alt="">` : ''}</span><span class="sn">${esc(c.name)}<small>Your effect</small></span></div>` : ''}<div class="btnrow"><button class="btn sm ${c ? 'ghost' : 'primary'}" data-act="curFxUpload">${ic('upload', 16)}${c ? 'Use a different picture' : 'Upload a picture'}</button>${c ? '<button class="btn sm ghost" data-act="curFxRemove">Remove it</button>' : ''}</div></div>`; }
    case 'bootpreview': return `<div class="stack"><div class="btnrow"><button class="btn sm ghost" data-act="bootPreview">${ic('play', 15)}Watch the start-up${S.settings.bootSound ? ' with its sound' : ''}</button></div></div>`;
    case 'bootsound': { const b = S.settings.bootSound; return `<div class="stack"><div class="top"><span>Start-up sound<small>Plays as Wave opens, and Wave opens when it ends. Up to 10 seconds of it is played</small></span></div>${b ? `<div class="sndbox"><span class="sn">${esc(b.name)}<small>Start-up sound${b.dur ? ' · ' + Math.min(10, b.dur).toFixed(1) + ' seconds' : ''}</small></span><button class="btn sm ghost" data-act="bootPlay">${bootSnd ? ic('pause', 15) + 'Playing' : ic('play', 15) + 'Play'}</button></div>` : ''}<div class="btnrow"><button class="btn sm ${b ? 'ghost' : 'primary'}" data-act="bootUpload">${ic('upload', 16)}${b ? 'Use a different sound' : 'Upload a sound'}</button>${b ? '<button class="btn sm ghost" data-act="bootRemove">Remove it</button>' : ''}</div></div>`; }
    case 'keysounds': { const n = Object.values(S.settings.keySounds || {}).filter(Boolean).length; return `<div class="stack"><div class="top"><span>Same sound for every key<small>${n ? `${plural(n, 'shortcut')} ${n === 1 ? 'has' : 'have'} a sound` : 'No shortcut has a sound yet'}</small></span></div><div class="btnrow"><button class="btn sm ghost" data-act="ksndAll">${ic('upload', 16)}Upload one sound for all keys</button><button class="btn sm ghost" data-act="ksndClear" ${n ? '' : 'disabled'}>Remove all key sounds</button></div></div>`; }
    case 'about': return aboutHTML();
    case 'rpcnote': if (DESK2 && !(DESKTOP.api >= 5)) return '';   // (an older computer app: the "Get the new PC app" card says it)
      return `<div class="stack"><p class="note" style="font-size:13px">${DESK2 && DESKTOP.api >= 5 ? 'Show what you’re listening to on Discord with the song’s cover, a progress bar and buttons. Rich Presence only needs the Discord app open on this computer.' : DESK2 ? 'These options need the newest Wave computer app — download it from the Wave website and install it over this one (your music and settings stay).' : 'Discord status works in the Wave computer app, with the Discord app open on the same computer.'}</p></div>`;
    case 'lang': { const cur = S.settings.lang || 'en', name = (LANGS.find(x => x[0] === cur) || LANGS[0])[1];   // (a list in Wave's own colours, not the system's blue one)
      return `<div class="stack"><div class="top"><span>${esc(o.l)}<small>${esc(o.s)}</small></span></div><div class="fdrop" id="langDrop"><button class="fd-btn" data-act="fontDrop" aria-label="Language"><span>${esc(name)}</span>${ic('down', 18)}</button><div class="fd-list" hidden>${LANGS.map(([c, n]) => `<button data-langpick="${c}" class="${cur === c ? 'on' : ''}"><span>${esc(n)}</span>${cur === c ? ic('check', 16) : ''}</button>`).join('')}</div></div></div>`; }
    case 'deskold': return `<div class="stack"><div class="deskcard upd"><span class="dc-ic">${ic('download', 22)}</span><span style="flex:1"><b>Get the new PC app</b><small style="display:block;color:var(--muted);font-size:13px;margin-top:2px">These Discord RPC options need the newest installer. Download it and run it once — your songs and settings stay.</small></span><a class="btn sm primary" href="https://evillightskin.github.io/Wave/#download" target="_blank" rel="noopener noreferrer">${ic('download', 15)}Download</a></div></div>`;
    case 'desk': return DESK2 ? `<div class="stack"><div class="deskcard"><span class="dc-ic">${ic('mini', 24)}</span><span style="flex:1"><b>Widget mode</b><small style="display:block;color:var(--muted);font-size:13px;margin-top:2px">Wave turns into a small player on your desktop. Drag it anywhere. The list button shows what's up next and your playlists; the arrows button brings the full Wave back.</small></span></div><button class="btn sm primary full" data-act="widgetOn" style="margin-top:10px">${ic('mini', 16)}Switch to widget mode</button></div>`
      : `<div class="stack"><p class="note" style="font-size:13px">${DESKTOP ? 'Widget mode, opening with your PC and panic keys that work everywhere need the newest Wave computer app. Download it from the Wave website and install it over this one — your music and settings stay.' : 'Widget mode and opening with your PC are part of the Wave computer app (Windows, Linux and ChromeOS). Get it from the Wave website.'}</p></div>`;
    case 'layout': { const ord = tabOrder(), hb = homeOrder(), st = S.settings, arrow = (attr, id, i, len, names) => `<button ${attr}="${id}:-1" aria-label="Move ${names[id]} up" ${i ? '' : 'disabled'}>${ic('up', 16)}</button><button ${attr}="${id}:1" aria-label="Move ${names[id]} down" ${i < len - 1 ? '' : 'disabled'}>${ic('down', 16)}</button>`;
      return `<div class="stack"><div class="top"><span>Home screen<small>The boxes on Home, top to bottom. Use the arrows to move one, make it half as wide (two halves sit side by side on a computer), or hide it</small></span></div>
        <div class="tabsort">${hb.map((id, i) => { const off = !!(st.homeHide || {})[id], half = !!(st.homeHalf || {})[id]; return `<div class="${off ? 'off' : ''}"><span>${HB_NAMES[id]}</span>${arrow('data-hbmove', id, i, hb.length, HB_NAMES)}<button class="txt" data-hbset="size:${id}">${half ? 'Half' : 'Full'}</button><button class="txt" data-hbset="hide:${id}">${off ? 'Hidden' : 'Shown'}</button></div>`; }).join('')}</div></div>
      <div class="stack"><div class="top"><span>Order of the tabs<small>Use the arrows to change which tab comes first</small></span></div><div class="tabsort">${ord.map((id, i) => `<div><span>${esc(tabName(id))}</span>${arrow('data-tabmove', id, i, ord.length, TAB_NAMES)}</div>`).join('')}</div>
      </div><div class="stack"><div class="top"><span>Tab names<small>Give any tab your own name. Leave a box empty to use the normal name</small></span></div><div class="tabnames">${TAB_IDS.filter(id => !(id === 'studio' && STUDIO_OFF)).map(id => `<label>${TAB_NAMES[id]}<input data-tabname="${id}" maxlength="16" placeholder="${TAB_NAMES[id]}" value="${esc((st.tabNames || {})[id] || '')}" aria-label="Name for the ${TAB_NAMES[id]} tab"></label>`).join('')}</div>
      <button class="btn sm ghost full" data-act="resetLayout" style="margin-top:10px">Put the layout back to normal</button><p class="note" style="margin-top:8px">The size of everything is the “Interface size” slider.</p></div>`; }
    case 'toggle': return `<button class="item" data-tog="${o.k}"><span class="lbl">${esc(o.l)}${sub}</span><span class="tog${v ? ' on' : ''}"></span></button>`;
    case 'color': return `<label class="item"><span class="lbl">${esc(o.l)}${sub}</span><span class="colorpick"><span class="hex">${esc(v)}</span><input type="color" data-color="${o.k}" value="${esc(v)}"></span></label>`;
    case 'lyrcolor': { const mine = /^#[0-9a-f]{6}$/i.test(v || ''), c = mine ? v : S.settings.accent;   // no colour of your own = it follows the theme's accent
      return `<label class="item"><span class="lbl">${esc(o.l)}<small>${mine ? esc(o.s) : 'Same as your theme’s accent — pick a color to change it'}</small></span>${mine ? '<button class="btn sm ghost" data-act="lyrColorReset">Use the accent</button>' : ''}<span class="colorpick"><span class="hex">${esc(c)}</span><input type="color" data-color="${o.k}" value="${esc(c)}"></span></label>`; }
    case 'btncolor': { const mine = /^#[0-9a-f]{6}$/i.test(v || ''), c = mine ? v : S.settings.accent;   // no colour of your own = it follows the accent
      return `<label class="item"><span class="lbl">${esc(o.l)}<small>${mine ? esc(o.s) : 'Same as the accent — pick a color to change it'}</small></span>${mine ? '<button class="btn sm ghost" data-act="btnColorReset">Use the accent</button>' : ''}<span class="colorpick"><span class="hex">${esc(c)}</span><input type="color" data-color="${o.k}" value="${esc(c)}"></span></label>`; }
    case 'range': return `<div class="stack"><div class="top"><span>${esc(o.l)}${sub}</span><span class="val" data-val="${o.k}">${v}${o.u}</span></div><input type="range" data-range="${o.k}" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${v}" style="--p:${rangeP(o, v)}" aria-label="${esc(o.l)}"></div>`;
    case 'tiles': return `<div class="stack"><div class="top"><span>${esc(o.l)}${sub}</span></div><div class="tiles n${o.opts.length}">${o.opts.map(([val, lab, icn]) => `<button data-seg="${o.k}" data-v="${val}" class="tile${String(v) === String(val) ? ' on' : ''}">${ic(icn, 20)}<span>${lab}</span></button>`).join('')}</div></div>`;
    case 'seg': return `<div class="stack"><div class="top"><span>${esc(o.l)}${sub}</span></div><div class="seg${o.opts.length > 5 ? (o.opts.every(([, lab]) => String(lab).length <= 4) ? ' many' : ' wrap') : ''}">${o.opts.map(([val, lab]) => `<button data-seg="${o.k}" data-v="${val}" class="${String(v) === String(val) ? 'on' : ''}">${lab}</button>`).join('')}</div></div>`;
    case 'keys': return KEY_ACTIONS.map(([k, l]) => `<div class="kb"><span class="kbl">${esc(l)}<small data-kbnote="${k}"></small></span><button class="ksnd" data-ksnd="${k}"></button><button class="kbd" data-kb="${k}"></button></div>`).join('') + `<div class="stack"><button class="btn sm ghost full" data-act="resetKeys">Reset shortcuts</button><p class="note" style="margin-top:8px">Press Backspace while setting a shortcut to clear it, or Esc to cancel.</p></div>`;
    case 'hud': return `<div class="stack"><div class="top mid"><span>Hide everything<small>Just your background${hasHole() ? ' and the black hole' : ''}: no buttons, no boxes. Click anywhere or press Esc to bring Wave back. Shortcut: ${esc(prettyKey(S.settings.keys.hud))}</small></span><button class="btn sm primary" data-act="hudOff">Hide it</button></div></div>`;
    case 'bg': return `<div class="stack"><div class="bgprev" id="bgPrev"></div><div class="btnrow"><button class="btn sm primary" data-act="bgUpload">${ic('upload', 16)}Upload background</button><button class="btn sm ghost" data-act="bgRemove" id="bgRemoveBtn">Remove</button></div><p class="note" style="margin-top:10px">JPG, PNG, GIF or WEBP. It stays on this device. The black hole is hidden while a custom background is on.</p></div>`;
    case 'presets': return `<div class="stack"><div class="top lt eq"><span>Set up Wave for this device<small>Wave checks how fast this device draws, then picks the settings that look best while still running smoothly on it</small></span><button class="btn sm primary" data-act="autoTune" id="autoTuneBtn">${ic('bolt', 15)}Set it up for me</button></div></div><div class="stack"><div class="top"><span>Quick presets<small>Set several options at once</small></span></div><div class="btnrow"><button class="btn sm ghost" data-act="presetSaver">Battery saver</button><button class="btn sm ghost" data-act="presetBest">Best looking</button></div></div>`;
    case 'backup': return `<div class="stack"><div class="top"><span>Everything<small>Saves your profile, every song, your playlists, settings and usage into one file. Keep it in Files or iCloud Drive. On a phone, deleting the app deletes its music — this file is how you get it all back.${accounts()[S.user]?.lastBackup ? ' Last backup: ' + new Date(accounts()[S.user].lastBackup).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + '.' : ' You have not made a backup yet.'}</small></span></div><div class="btnrow"><button class="btn sm primary" data-act="backupAll">${ic('upload', 16)}Back up everything</button><button class="btn sm ghost" data-act="restoreAll">${ic('download', 16)}Restore a backup</button></div></div><div class="stack"><div class="top"><span>Playback log<small>If music misbehaves, copy this and send it to the developer. It records what the player did (starts, pauses, times) — no song names.</small></span></div><div class="btnrow"><button class="btn sm ghost" data-act="viewLog">View playback log</button><button class="btn sm ghost" data-act="copyLog">Copy playback log</button></div></div><div class="stack"><div class="top"><span>Playlists<small>Export a playlist with its songs and icon. Send the file to anyone — they import it and get the whole thing.</small></span></div><div class="btnrow"><button class="btn sm ghost" data-act="expPl">${ic('upload', 16)}Export a playlist</button><button class="btn sm ghost" data-act="imp">${ic('download', 16)}Import</button></div></div>
      <div class="stack"><div class="top"><span>Settings & background<small>Export your whole look and setup, including your custom background and shortcuts</small></span></div><div class="btnrow"><button class="btn sm ghost" data-act="expSet">${ic('upload', 16)}Export settings</button><button class="btn sm ghost" data-act="imp">${ic('download', 16)}Import</button></div></div>`;
    case 'account': { const acc = curAcc() || { name: '' }, un = Online.acc && Online.acc.username ? Online.acc.username : '';
      return `<div class="stack ac-card"><div class="ac-ban"${acc.banner && bannerURL ? ` style="background-image:url('${bannerURL}')"` : ''}></div><div class="acct"><div class="avatar"></div><div><div class="acct-nm"><b>${esc(acc.name)}</b></div><p class="sub ac-un">${un ? `<span class="ac-at">@${esc(un)}</span>` : ''}<span class="acct-since">${esc(joinedLine(acc, true))}</span></p>${acc.testAccount ? '<p class="sub">Test account</p>' : ''}</div></div></div>
      <div class="stack"><div class="top"><span>Display name<small>The name people see, and the one on Home. 3–20 letters, numbers, _ or .${un ? '<br>Your username (under your name, above) is the one you sign in with. It can’t be changed.' : ''}</small></span></div><div class="namerow"><input id="accName" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(acc.name)}" aria-label="Display name"><button class="btn sm primary" data-act="saveName">Save</button></div></div>
      <div class="stack"><div class="top lt eq"><span>Profile picture<small>Move and zoom it after you pick one</small></span><button class="btn sm ghost" data-act="profPic">${ic('camera', 15)}Change picture</button></div></div>
      <div class="stack"><div class="top lt eq"><span>Banner<small>A wide picture across the top of your profile</small></span><span class="eq-btns">${acc.banner ? `<button class="btn sm ghost" data-act="bannerDel">Remove</button>` : ''}<button class="btn sm ghost" data-act="bannerUp">${ic('image', 15)}${acc.banner ? 'Change' : 'Add a banner'}</button></span></div></div>
      <div class="stack"><div class="btnrow"><button class="btn sm ghost" data-act="editProfile">${ic('edit', 16)}Edit my profile</button><button class="btn sm ghost" data-act="logout">Log out</button></div><p class="sub" style="margin-top:10px;font-size:12.5px">Your profile opens right here, with its background, bio and favorite songs.</p></div>${DEMO ? '' : onlineAccountHTML()}`; }
    case 'reset': return `<div class="stack"><div class="top"><span>Undo changes<small>Puts settings back to how they were when you opened this page</small></span></div><button class="btn sm ghost full" data-act="undo" id="undoBtn">Reset settings</button></div>
      <div class="stack"><div class="top"><span>Default settings<small>Every setting goes back to how Wave.mp4 came. Your account, queue and playlists stay.</small></span></div><button class="btn sm ghost full" data-act="defaults">Reset to default settings</button></div>
      <div class="stack"><div class="top"><span>Factory reset<small>Deletes everything on this device: all accounts, queues, playlists, stats, backgrounds and settings</small></span></div><button class="btn sm solid-danger full" data-act="factory">Factory reset</button></div>`;
  }
  return '';
}
