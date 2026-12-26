/* ---------- Language: Wave's own words (buttons, tabs, menus, settings) in another language. The words are in lang.js,
   loaded only when a language other than English is picked. Song names, playlists and what people type are never changed. ---------- */
const LANGS = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['pt', 'Português (Brasil)'], ['de', 'Deutsch'], ['it', 'Italiano'], ['nl', 'Nederlands'],
  ['pl', 'Polski'], ['tr', 'Türkçe'], ['ro', 'Română'], ['sv', 'Svenska'], ['ru', 'Русский'], ['uk', 'Українська'], ['id', 'Bahasa Indonesia'], ['vi', 'Tiếng Việt'],
  ['fil', 'Filipino'], ['ja', '日本語'], ['ko', '한국어'], ['zh', '中文（简体）'], ['hi', 'हिन्दी']];
const Lang = (() => {
  let code = 'en', dict = null, pats = [], obs = null, loading = null;
  const orig = new WeakMap(), mine = new WeakMap(), oAttr = new WeakMap(), ATTRS = ['placeholder', 'aria-label'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'KBD', 'NOSCRIPT']);
  const skip = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (SKIP.has(e.tagName) || e.getAttribute('translate') === 'no' || e.hasAttribute('data-notr')) return true; } return false; };
  const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function prep(d){ dict = d || null; pats = []; if (!dict) return; for (const k in dict) if (k.includes('{n}')) pats.push([new RegExp('^' + esc(k).split('\\{n\\}').join('(\\d[\\d.,:]*)') + '$'), dict[k]]); }
  function one(k){   // one piece of text: an exact match, or a pattern like "{n} songs"
    let v = dict[k]; if (v !== undefined) return v;
    for (const [re, out] of pats) { const m = re.exec(k); if (m) { let i = 1; return out.replace(/\{n\}/g, () => m[i++] ?? ''); } }
  }
  function tr(t){
    if (!dict || !t) return t; const k = t.trim(); if (!k || k.length > 400) return t;
    let v = one(k);
    if (v === undefined && k.includes(' · ')) {   // "8 songs · 5 playlists": each part on its own
      const parts = k.split(' · ').map(x => one(x)); if (parts.some(x => x !== undefined)) v = k.split(' · ').map((x, i) => parts[i] ?? x).join(' · ');
    }
    return v === undefined ? t : t.replace(k, v);
  }
  function text(n){
    if (mine.get(n) === n.data) return;   // (already ours)
    orig.set(n, n.data); const v = tr(n.data);
    if (v !== n.data) { n.data = v; mine.set(n, v); } else mine.delete(n);
  }
  function attrs(el){
    let o = oAttr.get(el);
    for (const a of ATTRS) { const cur = el.getAttribute(a); if (cur == null) continue; if (o && o[a] && o[a].mine === cur) continue; const v = tr(cur); if (!o) oAttr.set(el, o = {}); o[a] = { orig: cur, mine: v }; if (v !== cur) el.setAttribute(a, v); }
  }
  function walk(root){
    if (!dict || !root) return;
    if (root.nodeType === 3) { if (!skip(root.parentElement)) text(root); return; }
    if (root.nodeType !== 1 || skip(root)) return;
    attrs(root); root.querySelectorAll('[placeholder],[aria-label]').forEach(e => { if (!skip(e)) attrs(e); });
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.data.trim() && !skip(n.parentElement) ? 1 : 2 });
    for (let n = w.nextNode(); n; n = w.nextNode()) text(n);
  }
  function undo(root){   // back to English
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (orig.has(n) && mine.get(n) === n.data) { n.data = orig.get(n); mine.delete(n); }
    root.querySelectorAll('[placeholder],[aria-label]').forEach(e => { const o = oAttr.get(e); if (!o) return; for (const a in o) if (e.getAttribute(a) === o[a].mine) e.setAttribute(a, o[a].orig); oAttr.delete(e); });
  }
  function watch(){
    if (obs) return;
    obs = new MutationObserver(list => { for (const r of list) {
      if (r.type === 'characterData') { if (!skip(r.target.parentElement)) text(r.target); }
      else if (r.type === 'attributes') { if (!skip(r.target)) attrs(r.target); }
      else r.addedNodes.forEach(walk);
    } });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function load(){
    if (window.WAVE_LANG_PACK) return Promise.resolve(window.WAVE_LANG_PACK);
    return loading ||= new Promise(res => { const sc = document.createElement('script'); sc.src = 'lang.js'; sc.onload = () => res(window.WAVE_LANG_PACK || null); sc.onerror = () => { loading = null; res(null); }; document.head.appendChild(sc); });
  }
  async function set(c){
    c = LANGS.some(l => l[0] === c) ? c : 'en'; code = c; document.documentElement.lang = c === 'zh' ? 'zh-Hans' : c;
    if (c === 'en') { prep(null); if (obs) { obs.disconnect(); obs = null; } undo(document.body); try { updateClock(); } catch (e) {} return; }
    const pack = await load(); if (code !== c) return;
    if (!pack || !pack[c]) { toast('Couldn’t load that language — check your internet and try again'); return; }
    if (dict) { if (obs) { obs.disconnect(); obs = null; } undo(document.body); }
    prep(pack[c]); walk(document.body); watch(); try { updateClock(); } catch (e) {}
  }
  return { set, tr, get code(){ return code; } };
})();
/* ---------- Settings → About: the version, links, and "Check for updates" ---------- */
function shellName(){
  if (DESKTOP) return 'Computer app ' + PC_VERSION;
  if (window.WaveAndroid) { let v = ''; try { v = window.WaveAndroid.version(); } catch (e) {} return 'Android app' + (v ? ' ' + v : ''); }
  return isInstalled() ? 'Installed from the website' : 'Website';
}
function aboutHTML(){
  return `<div class="stack"><div class="ab-card">
      <div class="ab-top"><img class="ab-logo" src="icon-192.png" alt=""><span class="ab-ver"><i></i>Release ${esc(RELEASE)}</span></div>
      <b class="ab-name">Wave<i>.mp4</i></b><p class="ab-desc">Your music and videos, offline, in one player.</p>
      <p class="ab-shell">${esc(shellName())}</p>
      <div class="ab-upd"><button class="ab-check" data-act="checkUpd">${ic('refresh', 16)}<span>Check for updates</span></button><span class="ab-out" id="updOut"></span></div>
      <div class="ab-links"><a class="ab-chip" href="${SITE_URL}" target="_blank" rel="noopener noreferrer">${ic('globe', 16)}Website</a><a class="ab-chip" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">${ic('code', 16)}GitHub</a><a class="ab-chip" href="${DISCORD_URL}" target="_blank" rel="noopener noreferrer">${ic('people', 16)}Discord</a></div>
    </div></div>
    <div class="stack"><div class="top"><span>More about Wave<small>How Wave works, what you agreed to, and who made it</small></span></div><div class="btnrow"><button class="btn sm ghost" data-act="how">How it works</button><button class="btn sm ghost" data-act="terms">Terms</button><button class="btn sm ghost" data-act="credits">Credits</button></div></div>`;
}
/* The Android app (not just Wave's pages inside it): the app asks the website which Wave.apk is the newest, downloads it and hands it to Android's own installer.
   Android asks you before anything is installed; it goes over the app you have, so songs and settings stay. Older Android apps don't have this and say nothing here. */
const ApkUp = (() => {
  let wait = null;
  const can = () => { try { return !!(window.WaveAndroid && window.WaveAndroid.apkCheck && window.WaveAndroid.apkInstall); } catch (e) { return false; } };
  const out = (html, cls) => { const o = $('#updOut'); if (o) { o.innerHTML = html; o.className = 'ab-out' + (cls ? ' ' + cls : ''); } };
  function check(){ return new Promise(res => { if (!can()) return res(null); const t = setTimeout(() => { wait = null; res(null); }, 15000); wait = v => { clearTimeout(t); wait = null; res(v); }; try { window.WaveAndroid.apkCheck(); } catch (e) { clearTimeout(t); wait = null; res(null); } }); }
  function native(cmd, arg){
    if (cmd === 'apk') { let v = null; try { v = JSON.parse(arg); } catch (e) {} if (wait) wait(v); return true; }
    if (cmd === 'apk-progress') { out('Downloading the new app… ' + esc(String(arg || '0')) + '%'); return true; }
    if (cmd === 'apk-ready') { out('Downloaded. Android is asking whether to install it — tap <b>Update</b> there.', 'ok'); return true; }
    if (cmd === 'apk-error') { out(arg === 'offline' ? 'Couldn’t download it — are you online?' : arg === 'same' ? 'You already have the newest app' : `Couldn’t install it from here. <a class="ab-mini" href="${SITE_URL}" target="_blank" rel="noopener noreferrer">Get it from the website</a>`, arg === 'same' ? 'ok' : 'bad'); return true; }
    return false;
  }
  function install(){ try { window.WaveAndroid.apkInstall(); return true; } catch (e) { return false; } }
  return { can, check, native, install };
})();
const buildIn = html => { const m = /const APP_VERSION = \d+, BUILD = (\d+);/.exec(String(html || '')); return m ? +m[1] : 0; };
async function checkUpdates(){
  const out = $('#updOut'), btn = document.querySelector('[data-act="checkUpd"]'); if (!out) return;
  const say = (html, cls) => { out.innerHTML = html; out.className = 'ab-out' + (cls ? ' ' + cls : ''); };
  if (btn) btn.disabled = true; say('Checking…');
  try {
    if (DESKTOP && DESKTOP.app && DESKTOP.app.checkUpdate) {   // the computer app downloads newer versions itself
      const r = await DESKTOP.app.checkUpdate() || {}, a = r.app || {};
      if (a.ready) say(`A new Wave is ready. <button class="ab-mini" data-act="installApp">Install now</button>`, 'new');   // a new installer: all the new features
      else if (a.newer && a.manual) say(`A new Wave is out. <a class="ab-mini" href="${SITE_URL}" target="_blank" rel="noopener noreferrer">Get it</a>`, 'new');
      else if (r.build > BUILD) say(`A new version is ready. <button class="ab-mini" data-act="restartApp">Restart Wave</button>`, 'new');
      else if (!(DESKTOP.api >= 6) && await oldAppBehind()) say(`A new version of the app is out. <a class="ab-mini" href="${SITE_URL}" target="_blank" rel="noopener noreferrer">Download it</a>`, 'new');
      else say('You’re up to date', 'ok');
    } else {
      const here = location.origin === new URL(SITE_URL).origin;   // (the website, the installed web app and the Android app load Wave from there)
      const res = await fetch((here ? 'index.html' : SITE_URL + 'index.html') + '?fresh=' + Date.now(), { cache: 'no-store' });
      const b = res.ok ? buildIn(await res.text()) : 0; if (!b) throw new Error('no build');
      const apk = await ApkUp.check();   // (the Android app: is there a newer app, not only newer pages?)
      if (apk && apk.latest > apk.have) say(`A new Wave app is out${apk.name ? ' (' + esc(String(apk.name)) + ')' : ''}. <button class="ab-mini" data-act="apkInstall">Download and install</button> <span class="upd-note">Android asks you first. It installs over this one — your songs and settings stay.</span>`, 'new');
      else if (b > BUILD) say(DESKTOP ? 'A new version is out — close Wave and open it again to get it.' : `A new version is out. <button class="ab-mini" data-act="applyUpd">Update now</button>`, 'new');
      else say('You’re up to date', 'ok');
    }
  } catch (e) { say('Couldn’t check — are you online?', 'bad'); }
  if (btn) btn.disabled = false;
}
// an older computer app (before 1.6.6) can't install a new version by itself: is there one?
async function oldAppBehind(){
  try {
    const r = await fetch(SITE_URL + 'desktop/package.json?fresh=' + Date.now(), { cache: 'no-store' }), v = r.ok ? String((await r.json()).version || '') : '';
    const n = x => String(x || '').split('.').map(y => parseInt(y, 10) || 0), a = n(v), b = n(DESKTOP.version);
    for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  } catch (e) {}
  return false;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act="checkUpd"],[data-act="applyUpd"],[data-act="restartApp"],[data-act="installApp"],[data-act="apkInstall"]'); if (!t) return;
  const a = t.dataset.act;
  if (a === 'checkUpd') checkUpdates();
  if (a === 'apkInstall') { t.disabled = true; t.textContent = 'Downloading…'; if (!ApkUp.install()) { t.disabled = false; t.textContent = 'Download and install'; toast('Couldn’t start the download — get the app from the website'); } }
  if (a === 'restartApp' && DESKTOP && DESKTOP.app) DESKTOP.app.restart();
  if (a === 'installApp' && DESKTOP && DESKTOP.app && DESKTOP.app.install) { t.disabled = true; t.textContent = 'Installing…'; const out = $('#updOut'); if (out) out.insertAdjacentHTML('beforeend', ' <span class="upd-note">Wave closes, installs the new version and opens again by itself.</span>'); DESKTOP.app.install().then(ok => { if (!ok) { toast('Couldn’t start the installer — get it from the website'); t.disabled = false; t.textContent = 'Install now'; } }); }
  if (a === 'applyUpd') { if (window.WaveAndroid) { try { window.WaveAndroid.update(); toast('Updating Wave…'); } catch (er) { location.reload(); } } else location.reload(); }
});
const FEATURES = [
  'A black hole start-up animation — or your own video, trimmed in Wave — and your own start-up sound',
  'Widget mode: a small player that floats on your desktop (computer app)',
  'Your own picture as Wave’s icon on your computer (computer app: Settings → Widget & PC → App icon)',
  'Panic keys: hide Wave or mute everything in one press, from anywhere',
  'Your own sounds for keyboard shortcuts — one for each key or the same for all',
  'More fonts, or use your own font file',
  'Plays almost any audio or video file — the computer app converts the rest',
  'Your own mouse pointer, with sparkles or your own picture trailing behind it',
  'Your own button color for the play buttons and main buttons',
  'A player bar at the bottom of every page (Settings → Playback)',
  'Choose several songs and change their artist in one go',
  'Hide everything to look at just your background (press H)',
  'Light bending: stars now bend into arcs and rings around the black hole',
  'Your profile in the Community tab: picture, banner, two-color or picture background, bio, favorite songs and how long you’ve been a member',
  'Move and zoom every picture you add: your profile picture, banner, background, playlist covers and song covers',
  'Your own pictures right on Home — any size: drag a corner to make one bigger or smaller',
  'A falling effect over the background: snow, rain, stars, hearts or your own picture (Settings → Falling effect)',
  'Add 8D audio, Speed & pitch and Whole playlist / One song buttons to the player bar (Settings → Player bar)',
  'Hide a paused player bar with its X; turn notifications off in Settings → Notifications',
  'Music volume up to 300% for quiet songs',
  'Wave accounts: sign in with a username and password, an optional recovery email, and “Forgot password?”',
  'Community: everyone on Wave, profiles, friends and friend requests',
  '8D audio for any playlist',
  'Speed, pitch and reverb for any playlist (with Slowed + reverb and Nightcore presets)',
  'Discord RPC (Settings → Discord RPC): turn it on or off, keep it up while paused (“Song name – Paused”), and show the cover you gave the song',
  'The computer app updates itself: Settings → About → Check for updates downloads a new version and installs it',
  'Themes (Settings → Themes): OG, Glass, Obsidian (black and white with soft snow), Sakura — a night garden with a cherry tree, the moon and blossom on the wind — Blood Moon: a red moon over tall grass, red leaves on the wind and a quiet layout — Ocean, Opal (a light theme: mother-of-pearl, with its own lettering), Phantom (black and white over slow smoke), Cosmic and I.N.K — brush and paper: white by day, black at night, with a little ink person who walks along the tops of your playlists. Every colour can be changed in any theme',
  'Use Wave as a guest, without an account — make one any time for friends and profiles',
  'Wave for Android phones and tablets (download the APK on the website)',
  'Wave in 20 languages (Settings → Appearance → Language)',
  'Wave Assistant: type “play my most listened song”, “next”, “volume 50”, “resting mode”… (its button at the top, or press A)',
  'Resting mode: a black screen with the time and how long you’ve been resting, while your music plays (press Z)',
  'Lyrics: a song’s words with the line being sung lit up — from the song file, pasted, imported, or looked up if you switch that on (press L); they stay on the cleared screen too',
  'Song notes: leave a note at any moment of a song — it pops up when the song gets there (press N)',
  'Jump back in and Wave picks (5 songs from all your playlists, new every day) on Home — drag the rows sideways',
  'Usage moved into Settings, so the tab bar is tidier',
  'Your own icons for the side panel (Settings → Appearance)',
  'Settings → About: your version, links and “Check for updates”',
  'Wave for Linux and ChromeOS (AppImage and .deb, also for ARM computers)',
  'A new website, with a download button for your computer and a menu for the others',
  'Profiles say “Member since” and the date (“Joined today” only on the day you joined)',
  'With everything hidden, the black hole drifts around the screen',
  'Change your name any time in Settings → Account',
  'Opens by itself when your computer starts, if you want',
  'Your own music and videos, kept on your device — no internet needed after installing',
  'Playlists with pictures, pinning, drag to reorder, sleep timer and Stream to a TV or speaker',
  'Play a whole playlist or one song at a time, and trim songs (start later, stop earlier, skip a part)',
  'Setlist mode: line songs up in your own order without changing your playlists',
  'Cinema tab for your videos, with a progress bar, volume, sleep timer and a warning when a video has sound this device cannot play',
  'Lock-screen controls. When another app plays sound, Wave pauses and lets it play',
  'iPhone has its own, simpler player made for how iPhones handle music',
  'Milestones and a login streak on Home; time in the app and what you play on the Usage tab',
  'Back up and restore everything with one file',
  'Your colours, background, black hole and which tabs to show',
  'Computer app with Discord status that updates itself',
  'A trash for deleted songs and playlists: they wait 30 days and can be restored (Settings → Library)',
  'Export a playlist as a .m3u list, or as a ZIP with its songs',
  'A background picture of its own for any playlist',
  'Theme schedule: Wave changes its theme by the clock (Settings → Themes)',
  'An alarm that wakes you with a playlist or a song (Settings → Playback)',
  'Full screen with no title bar (Settings → Appearance, or F11 — computer app)',
  'Lock Wave with a PIN, or a password with letters (Settings → App lock)',
  '“Set up Wave for this device” picks settings that run smoothly on it (Settings → Performance)'
];
function renderVersion(){
  const box = $('#verBox'); if (!box) return;
  box.innerHTML = `<div class="v-top v-one"><div><h2>Wave.mp4</h2><p class="sub">You are on release ${RELEASE}</p></div><span class="v-acts"><button type="button" class="btn sm ghost" id="verMore">What Wave can do</button><span class="v-tag">RELEASE ${RELEASE}</span></span></div>`;
  $('#verMore').onclick = () => openModal(`<h3>Wave.mp4 · release ${RELEASE}</h3><ul class="v-list">${FEATURES.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="m-row"><button class="btn primary" data-m="close">Close</button></div>`);
}
const deviceName = () => { const u = navigator.userAgent; return (window.waveDesktop ? 'Computer app' : isIOS ? 'iPhone/iPad' : /Android/i.test(u) ? 'Android' : /Mac/i.test(u) ? 'Mac browser' : /Windows/i.test(u) ? 'Windows browser' : 'Browser') + (isInstalled() && !window.waveDesktop ? ' (installed)' : ''); };
function openHow(){
  const steps = [
    ['Add your music', 'On Home, tap <b style="display:inline">Add files</b> and pick songs or a whole folder. Any audio or video file works — videos play as sound only.'],
    ['Put it in a playlist', 'Songs wait in the Queue. Tap <b style="display:inline">Add all to playlist</b> (or the + on one song) and give the playlist a name.'],
    ['Play', 'Go to Playlists, open one and tap a song. Music always plays from a playlist — that is where play, next, shuffle, repeat, the sleep timer and Stream are.'],
    ['Make it yours', 'Rename songs, add the artist and a picture, give playlists an icon, pin your favourites, and change colours and the background in Settings.'],
    ['No internet needed', 'Everything is stored on this device. After the app is installed it works with no Wi-Fi or data.'],
    ['Lock screen and other apps', 'Control the music from your lock screen. If another app plays sound, Wave pauses and lets it play, then carries on afterwards or when you open Wave again.'],
    ['Keep it safe', 'Deleting the app from a phone deletes its music too. In Settings → Backup, <b style="display:inline">Back up everything</b> saves one file you can restore from the first screen after reinstalling.'],
    ['Cinema', 'The Cinema tab is for videos: add MP4 or other video files and watch them, with skip, next, shuffle, repeat, a sleep timer and Stream.'],
    ['One song or the whole playlist', 'Inside a playlist, the <b style="display:inline">Whole playlist / One song</b> button chooses whether the music carries on to the next song by itself.'],
    ['Setlist mode', 'On the Playlists tab, <b style="display:inline">Setlist mode</b> lets you line songs up in any order and play them, without changing your playlists.'],
    ['Trim a song', 'Tap the pencil on a song, then <b style="display:inline">Trim</b>: drag the ends of the line to start later or stop earlier, and cut parts out of the middle. The file itself is never changed.'],
    ['Milestones and Usage', 'Home shows your milestones and login streak. The Usage tab shows how much you use Wave and on which days. Those numbers never leave your device.'],
    ['Make it yours', 'Settings → Appearance → Layout: move the Home boxes around, make them half-width or hide them, change the order of the tabs, and hide the Cinema or Usage tab.']
  ];
  openModal(`<h3>How Wave.mp4 works</h3><p class="sub">Your own music, offline, in a few steps.</p><div class="how">${steps.map(([t, d], i) => `<div><i>${i + 1}</i><p><b>${t}</b><span>${d}</span></p></div>`).join('')}</div><div class="m-row"><button class="btn primary" data-m="close">Got it</button></div>`);
}
function openCredits(){
  openModal(`<h3>Credits</h3><p class="sub">The people behind Wave.mp4.</p>
    <div class="cr"><small>Developer</small><b>Nightmare</b><span>Discord: lightskinsuicide</span>
      <a class="btn ghost full" href="https://discord.gg/nFFr3zE9Dg" target="_blank" rel="noopener noreferrer">Join the Discord server</a></div>
    <div class="cr"><small>App testers</small><b>Siah Wonger</b><b>Yadiel Rodriguez</b></div>
    <div class="m-row"><button class="btn primary" data-m="close">Done</button></div>`);
}
function openTos(){ $('#tosChk').checked = false; $('#tosAgree').disabled = true; $('#tosBody').scrollTop = 0; show('tos'); }
$('#tosChk').addEventListener('change', e => $('#tosAgree').disabled = !e.target.checked);
$('#tosAgree').addEventListener('click', () => {
  const all = accounts(), acc = all[pendingUser]; if (!acc) return logout();
  acc.tos = true; acc.tosAt = Date.now(); saveAccounts(all); S.welcome = pendingUser; resume(pendingUser);
});
$('#tosDecline').addEventListener('click', () => {
  const all = accounts();
  if (all[pendingUser] && !all[pendingUser].tos) { delete all[pendingUser]; saveAccounts(all); }
  pendingUser = null; logout();
  showErr('#loginErr', 'You need to agree to the Terms of Service to use Wave.mp4. Your profile was not created.');
});

