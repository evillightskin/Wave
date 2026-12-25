/* =====================================================================
   Install gate (must be installed as an app before use)
   ===================================================================== */
let deferredPrompt = null;
const DESKTOP = window.waveDesktop || null;   // set only inside the Wave desktop app
const isInstalled = () => !!window.waveDesktop || !!window.WaveAndroid || !!window.WaveIOSApp || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
const isPreview = (() => { try { return !!window.waveDesktop || !!window.WaveAndroid || location.protocol === 'file:' || window.top !== window.self || !('serviceWorker' in navigator); } catch (e) { return true; } })();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (PHONE_BLOCK) return; deferredPrompt = e; });
addEventListener('appinstalled', () => { deferredPrompt = null; renderInstall(true); });
let instPlat = null;
/* The computer installers. The build workflow publishes them in a GitHub release called "desktop" (Wave Setup.exe, Wave-x64.AppImage, Wave-x64.deb and the arm64 ones); this asks GitHub where they are. */
const REPO = (() => { const h = location.hostname.match(/^([^.]+)\.github\.io$/), seg = location.pathname.split('/').filter(Boolean)[0]; return h && seg ? `${h[1]}/${seg}` : 'evillightskin/Wave'; })();
let desktopDL = null;   // null = not asked yet · false = nothing published (or no internet) · { exe, dmg, appimage, appimageArm, deb, debArm, page }
let dlBusy = false;
async function findDesktop(){
  if (desktopDL !== null || dlBusy) return; dlBusy = true;
  let found = false;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/desktop`, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.ok) {   // Windows .exe, Mac .dmg, and for Linux / ChromeOS an AppImage and a .deb for normal (x64) and ARM (arm64) computers
      const j = await r.json(), as = j.assets || [], arm = n => /arm64|aarch64/i.test(n);
      const pick = (ext, wantArm) => ((as.find(a => { const n = String(a.name).toLowerCase(); return n.endsWith(ext) && (wantArm === undefined || arm(n) === wantArm); }) || {}).browser_download_url) || '';
      found = { exe: pick('.exe'), dmg: pick('.dmg'), appimage: pick('.appimage', false), appimageArm: pick('.appimage', true), deb: pick('.deb', false), debArm: pick('.deb', true), rpm: pick('.rpm', false), rpmArm: pick('.rpm', true), tar: pick('.tar.gz', false), tarArm: pick('.tar.gz', true) };
    }
    else if (r.status !== 404) found = { page: `https://github.com/${REPO}/releases/tag/desktop` };   // (GitHub is busy: send people to the page instead)
    // the Android app is in its own release, "android"
    const ra = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/android`, { headers: { Accept: 'application/vnd.github+json' } }).catch(() => null);
    if (ra && ra.ok) { const j = await ra.json(), apk = ((j.assets || []).find(a => /\.apk$/i.test(String(a.name))) || {}).browser_download_url || ''; if (found) found.apk = apk; else if (apk) found = { apk }; }
    // the iPhone app to sideload is in its own release too, "ios"
    const ri = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/ios`, { headers: { Accept: 'application/vnd.github+json' } }).catch(() => null);
    if (ri && ri.ok) { const j = await ri.json(), ipa = ((j.assets || []).find(a => /\.ipa$/i.test(String(a.name))) || {}).browser_download_url || ''; if (found) found.ipa = ipa; else if (ipa) found = { ipa }; }
  } catch (e) {}
  desktopDL = found; dlBusy = false;
  const w = siteWait; siteWait = []; w.forEach(f => { try { f(); } catch (e) {} });
}
/* Android phones and tablets in a browser get the website only (Wave for Android is the app, Wave.apk) — also with "Request Desktop Website".
   iPhone and iPad (build 67): from Safari, Wave is added to the Home Screen and used from there; in a browser tab they see the website, which says how.
   An iPhone asking for the desktop site calls itself a Mac but still has a touch screen (isIOS already catches that); an Android phone
   doing the same drops the word "Android" but is still a touch-only device that is neither Windows nor a Mac. */
const isPhoneDevice = (() => {
  if (window.waveDesktop || window.WaveAndroid) return false;   // (the computer app, or the Android app)
  const ua = navigator.userAgent, pf = navigator.platform || '';
  if (isIOS || /Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (/CrOS/.test(ua)) return false;   // a Chromebook folded into a tablet is still a computer: Wave installs on it
  try { return !/Win|Mac/i.test(pf) && navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch (e) { return false; }
})();
const PHONE_BLOCK = isPhoneDevice && !isIOS && !window.__WAVE_TEST_PHONE;   // (__WAVE_TEST_PHONE exists only for the automated tests of the phone player; nothing on a phone can set it)
const detectPlat = () => isIOS ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : /Mac/.test(navigator.platform || navigator.userAgent) ? 'mac' : 'windows';
/* The website (what people see in a browser) is in site.js, which is only loaded then — never inside the app. */
let siteWait = [], siteLoading = false;
window.WaveSite = { ic, esc, get RELEASE(){ return RELEASE; }, get REPO(){ return REPO; }, platform: () => detectPlat(), phone: () => { const m = detectPlat(); return PHONE_BLOCK || m === 'ios' || m === 'android'; }, lookup: (t, a) => demoLookup(t, a), desktop: () => desktopDL, findDesktop: cb => { if (cb) siteWait.push(cb); findDesktop(); } };
function renderInstall(){
  if (window.WaveSiteRender) return window.WaveSiteRender();
  if (siteLoading) return; siteLoading = true;
  const sc = document.createElement('script'); sc.src = 'site.js?b=' + BUILD;
  sc.onload = () => { if (window.WaveSiteRender && $('#install').classList.contains('on')) window.WaveSiteRender(); };
  sc.onerror = () => { siteLoading = false; if (!$('#install .s-fallback')) $('#install').insertAdjacentHTML('beforeend', `<div class="s-fallback" style="text-align:center;padding:40px 20px"><h1 class="brand" style="font-size:56px">Wave<b>.mp4</b></h1><p style="color:var(--muted);margin:12px 0 20px">Your music and movies, fully offline.</p><a class="btn primary" href="https://github.com/${REPO}/releases/tag/desktop">Download Wave</a><p style="color:var(--muted);margin-top:12px;font-size:13px">For Windows, Linux and ChromeOS</p></div>`); };
  document.head.appendChild(sc);
}

/* =====================================================================
   Screens / auth
   ===================================================================== */
let pendingUser = null;
function show(id){ $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }
const NAME_RE = /^[a-zA-Z0-9_.]{3,20}$/;
const VIEWS = { login: 'loginForm', signup: 'signupForm', recover: 'recoverForm', forgot: 'forgotForm', avatar: 'avatarCard' };
function go(v){
  if (!VIEWS[v]) v = 'login';
  try { if (!S.user) launchLook(); } catch (e) {}
  Object.entries(VIEWS).forEach(([k, id]) => $('#' + id).hidden = k !== v);
  const card = $('#' + VIEWS[v]);
  card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
  $$('.err').forEach(e => e.classList.remove('on'));
  if (v === 'login') hint('#userHint', '#userBox', '');
  if (v === 'signup') hint('#suUserHint', '#suUserBox', '3–20 characters: letters, numbers, _ or .');
  show('auth');
  if (matchMedia('(pointer:fine)').matches) setTimeout(() => card.querySelector('input:not([type=checkbox]):not([type=file])')?.focus(), 60);
}
function showErr(id, msg){ const e = $(id); e.textContent = msg; e.classList.add('on'); }
function hint(id, box, msg, cls){ const h = $(id); h.textContent = msg || ''; h.className = 'hint' + (cls ? ' ' + cls : ''); if (box) $(box).classList.toggle('bad', cls === 'bad'); }
// Signing in, signing up, the recovery email and "Forgot password?" are with the online part (search for “the sign-in screens”).
function startSession(id, remember){ if (remember) store.set('session', id); else { store.del('session'); ss.set(id); } }
function resume(id){
  const acc = accounts()[id]; if (!acc) return go('login');
  pendingUser = id;
  if (!acc.avatar && !acc.guest) openAvatar();   // (a guest can add a picture later)
  else if (!acc.tos) openTos();
  else { pendingUser = null; enterApp(id); }
}

/* ---------- pictures ---------- */
let imgCb = null, imgAnimated = false, imgOpts = {};
function pickImage(cb, opts = {}){
  imgCb = cb; imgAnimated = !!opts.animated; imgOpts = opts;
  $('#imgIn').accept = opts.animated ? 'image/*,video/mp4,video/webm,.gif,.webp,.apng' : 'image/*';
  $('#imgIn').click();
}
$('#imgIn').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; const cb = imgCb; imgCb = null; if (!f || !cb) return;
  const t = f.type || '';
  if (imgAnimated && (t.startsWith('video/') || /^image\/(gif|webp|apng)$/.test(t) || /\.(gif|webp|apng)$/i.test(f.name))) {
    if (f.size > 15e6) return cb(null, 'That file is too big. Pick one under 15 MB.');
    return cb(f, null);
  }
  if (!t.startsWith('image/') && !/\.(jpe?g|png|gif|webp|heic|heif|bmp|avif)$/i.test(f.name)) return cb(null, "That file isn't a picture. Choose a JPG, PNG or similar.");
  // move and zoom it the way you want before it's used
  const u = URL.createObjectURL(f), img = await loadImg(u);
  if (!img || !img.naturalWidth) { URL.revokeObjectURL(u); return cb(null, "Couldn't open that picture on this device. Try a JPG or PNG."); }
  const sz = imgAnimated ? 512 : 400, o = imgOpts || {};
  const c = await cropImage(img, { W: sz, H: sz, round: !!o.round, title: o.title || 'Adjust the picture' }); URL.revokeObjectURL(u);
  if (c) cb(c.toDataURL('image/jpeg', .88), null);   // (cancelled: nothing changes)
});
function cropSquare(file, size){ return new Promise((res, rej) => {
  const u = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
    c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.86));
  };
  img.onerror = () => { URL.revokeObjectURL(u); rej(); };
  img.src = u;
}); }
function dataToBlob(d){ const [h, b] = d.split(','), bin = atob(b), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new Blob([arr], { type: h.match(/:(.*?);/)[1] }); }
const blobToData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(null); f.readAsDataURL(b); });

/* ---------- profile picture step ---------- */
let avatarData = null;
function openAvatar(){
  avatarData = null;
  $('#pickAvatar').innerHTML = `<span class="ph">${ic('camera', 34)}Tap to choose a photo</span>`;
  $('#pickAvatar').classList.remove('has');
  $('#avatarNext').disabled = true; $('#changeAvatar').hidden = true;
  go('avatar');
}
$('#pickAvatar').onclick = $('#changeAvatar').onclick = () => pickImage((data, err) => {
  $('#avatarErr').classList.remove('on');
  if (err) return showErr('#avatarErr', err);
  avatarData = data;
  $('#pickAvatar').innerHTML = `<img src="${data}" alt="Your profile picture">`;
  $('#pickAvatar').classList.add('has');
  $('#avatarNext').disabled = false; $('#changeAvatar').hidden = false;
}, { round: true, title: 'Your profile picture' });
$('#avatarNext').addEventListener('click', () => {
  const all = accounts(), acc = all[pendingUser]; if (!acc || !avatarData) return;
  acc.avatar = avatarData; if (acc.online) acc.sendPic = true; saveAccounts(all); resume(pendingUser);
});

/* ---------- terms ---------- */
const TOS_UPDATED = 'December 15, 2026';
function tosHTML(){ return `
  <h3>1. What Wave.mp4 is</h3>
  <p>Wave.mp4 is a personal, offline media player. It plays audio files and video files that <b>you</b> choose from your own device. Wave.mp4 does not sell, stream, host, share or provide any music or other media, and it works without Wi-Fi or mobile data.</p>
  <h3>2. Your content is your responsibility</h3>
  <p>By using Wave.mp4 you agree that you alone are responsible for any files you add, play, upload, download, import, export, back up, send to another device or listen to. You agree that you own those files or have the legal right to use them, and that you won't use Wave.mp4 to copy, share or distribute content you don't have permission to use.</p>
  <h3>3. We are not responsible for user content</h3>
  <p>The creators of Wave.mp4 are not responsible or liable for:</p>
  <ul>
    <li>any music, audio or video that users upload, add, download, store, share or listen to;</li>
    <li>playlists, backups or files that users export, send to or import from other people;</li>
    <li>what users play on other devices such as TVs or speakers;</li>
    <li>how users got their files, or whether users have the rights to them;</li>
    <li>any copyright claims, damages or losses arising from what users do with their files.</li>
  </ul>
  <h3>4. Your account and profile</h3>
  <p>To use Wave.mp4 you sign in with a Wave account: a username and a password, and if you choose, a recovery email. Your account, the profile you choose to show (name, picture, banner, colors, bio, favorite artist and favorite songs) and your friends are kept on Wave's server (Supabase) so other people can see your profile and add you as a friend. Your password is stored only as a scrambled one-way code. Your recovery email is only used to send you password reset links, and is never shown to anyone. Your music, playlists, settings and usage numbers stay on your device. Be kind: you are responsible for what you put in your profile.</p>
  <h3>5. Your files stay on your device</h3>
  <p>Your media is stored on the device you use, not on any server. If you clear your browser or app data, remove the app, reset Wave.mp4 or lose your device, your files may be lost. Backups are your responsibility: you can save a backup file in Settings, and a backup contains copies of your music, so only share it with people who have the right to those files.</p>
  <h3>6. Usage numbers</h3>
  <p>The Usage page counts how long you use the app, on which days, and what you play. These numbers are worked out and kept on your device only. They are never sent to us or to anyone else.</p>
  <h3>7. Milestones</h3>
  <p>The Milestones box on Home (songs added, songs played, days you opened the app, your streak) is worked out and kept on your device only.</p>
  <h3>8. Discord and other devices</h3>
  <p>In the computer app, while Discord is open, Wave.mp4 shows the song you are playing on your Discord profile. When you send sound to a TV, speaker or headphones, your device's own system (such as AirPlay, Cast or Bluetooth) does the sending; Wave.mp4 doesn't control those devices and isn't responsible for them.</p>
  <h3>9. Lyrics</h3>
  <p>When a song has no lyrics of its own, Wave.mp4 can look them up in LRCLIB (lrclib.net), an open lyrics database run by other people. To do that it sends that song's name, artist and length — nothing about you, and never the file. You can switch this off in Settings → Lyrics (“Look for lyrics online”). Lyrics belong to their owners; Wave.mp4 only shows them to you.</p>
  <h3>10. Keeping Wave safe</h3>
  <p>An account that is used to harass people, break these terms or the law can be signed out, suspended for a time or banned, and you will be told the reason. So that a ban can't be dodged by making a new account, Wave.mp4 keeps a random code for each device an account signs in from (it is not your device's serial number and says nothing about you) and can refuse sign-ins and new accounts from a banned device. This is about Wave accounts and the online parts of Wave only: your own music files are never deleted by it, and Wave still plays music without an account.</p>
  <h3>11. Donations</h3>
  <p>Donations are voluntary gifts made through Cash App. They are not purchases, they don't unlock anything, and Wave.mp4 can't refund them.</p>
  <h3>12. No warranty</h3>
  <p>Wave.mp4 is provided "as is", with no guarantees. Some file types don't play on every device, and phones can pause or stop any app that is in the background. We are not liable for lost data, damage or problems caused by using the app.</p>
  <h3>13. Changes</h3>
  <p>These terms may be updated from time to time. If you keep using Wave.mp4 after a change, you accept the new terms. If you don't agree, stop using the app.</p>
  <p style="margin-top:14px">Last updated: ${TOS_UPDATED}</p>`; }
$('#tosBody').innerHTML = tosHTML();
function openTerms(){
  openModal(`<h3>Terms of Service</h3><p class="sub">You agreed to these when you set up Wave.mp4.</p><div class="tos-body in-modal">${tosHTML()}</div><div class="m-row"><button class="btn primary" data-m="close">Done</button></div>`);
}
/* The app shows ONE version ("Release 1.0") until the owner says otherwise. BUILD is never shown anywhere: it only tells Wave whether a newer upload is out. */
const APP_VERSION = 1, BUILD = 67;
const PC_VERSION = '1.0';   // what Wave calls the computer app. It stays 1.0 until it is deliberately changed here (the number the updater compares is separate and never shown)
const RELEASE = '1.0';   // the version Wave shows. When you send out an update, change it here ("1.1", "1.2", "2.0"…)
