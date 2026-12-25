/* ----- the player bar: the buttons on the right (whole playlist, speed, 8D, A-B, volume, big view) sit on the same line as Play and Next — not halfway down ----- */
// build 66: does everything fit on the bar? If not, it is tightened one step at a time (smaller gaps, then smaller buttons, then without the picture) — no button is hidden
function pbFit(){
  const pb = $('#pbar'); if (!pb || pb.hidden || !pb.firstElementChild) return;
  const key = [innerWidth, pb.clientWidth, pb.querySelectorAll('button').length, document.documentElement.className].join('|'); if (pb.dataset.fit === key) return; pb.dataset.fit = key;
  const T = ['pb-c1', 'pb-c2', 'pb-c3']; pb.classList.remove(...T); if (innerWidth < 900) return;
  const tight = () => { const R = x => x.getBoundingClientRect(), pr = R(pb), cs = getComputedStyle(pb), inL = pr.left + (parseFloat(cs.paddingLeft) || 0) - 1, inR = pr.right - (parseFloat(cs.paddingRight) || 0) + 1;   // (measured on the buttons themselves: the hover labels are part of the bar too, and would count as "sticking out")
    const who = pb.querySelector('.pb-who .meta'); if (who && who.clientWidth < 56) return true;
    for (const box of pb.querySelectorAll('.pb-side, .pb-right, .pb-ctl')) { const b = R(box); if (b.left < inL || b.right > inR) return true; for (const k of box.children) { const r = R(k); if (r.width && (r.left < b.left - 1 || r.right > b.right + 1)) return true; } }
    const cols = [...pb.children].filter(k => !k.classList.contains('pb-close')).map(R).filter(r => r.width); for (let i = 1; i < cols.length; i++) if (cols[i].left < cols[i - 1].right - 1) return true;
    return false; };
  for (const c of T) { if (!tight()) break; pb.classList.add(c); }
}
function pbLevel(){   // (the shift is kept on the bar itself, so buttons drawn again — after a click on A-B, or when the assistant does something — are already in place: no jump)
  try { pbFit(); } catch (e) {}
  const pb = $('#pbar') || $('.pbar'); if (!pb) return; const r = pb.querySelector('.pb-right'), c = pb.querySelector('.pb-ctl'); if (!r || !c) return;
  const cur = pb.style.getPropertyValue('--pb-lift') || '';
  if (innerWidth < 900 || !r.offsetWidth || !c.offsetWidth) { if (cur && innerWidth < 900) pb.style.removeProperty('--pb-lift'); return; }
  const was = parseFloat(cur) || 0, a = c.getBoundingClientRect(), b = r.getBoundingClientRect(), d = Math.round((a.top + a.height / 2) - (b.top + b.height / 2 - was));
  const want = Math.abs(d) >= 1 && Math.abs(d) < 40 ? d + 'px' : ''; if (cur !== want) { if (want) pb.style.setProperty('--pb-lift', want); else pb.style.removeProperty('--pb-lift'); }
}
(() => { let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(pbLevel, 30); };
  addEventListener('resize', soon); addEventListener('load', soon);
  try { const pb = $('#pbar') || $('.pbar'); if (pb) new MutationObserver(soon).observe(pb, { childList: true, attributes: true, attributeFilter: ['class'] }); new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch (e) {} })();

/* ----- going past 100%: a warning in the middle of the screen (Settings → Notifications can turn it off) ----- */
let loudT = 0;
const Loud = { hold: false, want: 0, level: 1, okd: false, okd2: false,   // okd / okd2: the 100% / the 200% warning will not be shown (again). One “OK, keep it” sets both — Wave doesn't ask again until it is opened again.
  // (The red 200% one is still seen when Wave opens with the volume already between 100 and 200 and is then turned past 200.)
  asks(){ return !(S.settings.notify === false || (S.settings.notifyOff || {}).volume); },
  cap(){ return !this.asks() ? 300 : !this.okd ? 100 : !this.okd2 ? 200 : 300; } };   // (how far the volume may go without a warning that has not been answered — for the widget, which cannot show one)
function loudWarning(level){
  if (!Loud.asks()) return false;
  let el = $('#loudWarn'); if (!el) { el = document.createElement('div'); el.id = 'loudWarn'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', 'Volume warning'); document.body.appendChild(el); }   // (on the page itself, above the big view, car mode and every window: wherever the volume was turned up, the warning can be seen and answered)
  el.innerHTML = level === 2
    ? `<div class="lw-card lw-red"><span class="lw-ic">${ic('warn', 30)}</span><b>You’re past 200% volume</b><p>This is very loud. The sound will distort, and it can damage your hearing and your speakers — above all with headphones.</p><div class="lw-row"><button class="btn ghost" data-loud="back">Back to 200%</button><button class="btn primary" data-loud="ok">OK, keep it</button></div></div>`
    : `<div class="lw-card"><span class="lw-ic">${ic('vol', 26)}</span><b>You’re past 100% volume</b><p>This boosts the sound beyond its normal level. It can crackle, and it can hurt your ears — be careful with headphones.</p><div class="lw-row"><button class="btn ghost" data-loud="back">Back to 100%</button><button class="btn primary" data-loud="ok">OK, keep it</button></div></div>`;
  el.classList.add('on'); clearTimeout(loudT);   // (stays until one of the two buttons is picked)
  return true;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-loud]'), el = $('#loudWarn'); if (!el || !el.classList.contains('on')) return; if (b) { const base = Loud.level === 2 ? 200 : 100; Loud.hold = false; if (b.dataset.loud === 'ok') Loud.okd = Loud.okd2 = true;   /* (build 67: one “OK, keep it” is enough — no volume warning comes back until Wave is opened again) */ Player.setVolume(base);   /* (it stays at 100 / 200 — nothing jumps — and from there you can turn it up) */ el.classList.remove('on'); clearTimeout(loudT); } });
// (while it is up, the wheel and the keys can't change anything behind it either)
['wheel', 'keydown'].forEach(ev => addEventListener(ev, e => { const el = $('#loudWarn'); if (!el || !el.classList.contains('on')) return; if (ev === 'keydown' && (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('#loudWarn')) return; e.stopPropagation(); if (ev === 'keydown' || e.cancelable) e.preventDefault(); }, { capture: true, passive: false }));

/* ----- your own icons for the side panel (Settings → Appearance) ----- */
const NAV_ICONS = [['home', 'Home', 'home'], ['playlists', 'Playlists', 'list'], ['studio', 'Studio', 'studio'], ['cinema', 'Cinema', 'film'], ['community', 'Community', 'people'], ['settings', 'Settings', 'gear'], ['widget', 'Widget mode', 'mini']];
const navIconURLs = {};
async function loadNavIcons(){
  for (const [id] of NAV_ICONS) { const b = (S.settings.navIcons || {})[id] ? await DB.get('kv', 'navicon.' + id).catch(() => null) : null; navIconURLs[id] = b instanceof Blob ? await blobToDataURL(b) : null; }
  applyNavIcons();
}
function applyNavIcons(){
  for (const [id, , icon] of NAV_ICONS) {
    const b = id === 'widget' ? $('.nav .navw') : $(`.nav button[data-page="${id}"]`); if (!b) continue;
    const cur = b.querySelector('svg, img.ownic'), want = navIconURLs[id];
    if (want) { if (cur && cur.tagName === 'IMG' && cur.src === want) continue; const img = document.createElement('img'); img.className = 'ownic'; img.alt = ''; img.src = want; cur ? cur.replaceWith(img) : b.prepend(img); }
    else if (cur && cur.tagName === 'IMG') { const t = document.createElement('span'); t.innerHTML = ic(icon, 24); cur.replaceWith(t.firstElementChild); }
  }
}
async function setNavIcon(id, file){
  if (!file) { await DB.del('kv', 'navicon.' + id).catch(() => {}); S.settings.navIcons = { ...(S.settings.navIcons || {}), [id]: false }; saveSettings(); navIconURLs[id] = null; applyNavIcons(); rerenderKeepScroll(); return; }
  if (file.size > 8 * 1048576) return toast('That picture is too big (8 MB at most)');
  const u = URL.createObjectURL(file), img = await loadImg(u); URL.revokeObjectURL(u); if (!img || !img.naturalWidth) return toast("That picture can't be used");
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'), s = Math.min(96 / img.naturalWidth, 96 / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s; g.drawImage(img, (96 - w) / 2, (96 - h) / 2, w, h);
  const blob = dataToBlob(c.toDataURL('image/png')); if (!await DB.put('kv', blob, 'navicon.' + id)) return toast("Couldn't save it — this device may be out of space");
  S.settings.navIcons = { ...(S.settings.navIcons || {}), [id]: true }; saveSettings(); navIconURLs[id] = c.toDataURL('image/png'); applyNavIcons(); rerenderKeepScroll(); toast('Icon changed');
}
document.addEventListener('click', e => {
  const up = e.target.closest('[data-navicon-up]'), rm = e.target.closest('[data-navicon-rm]');
  if (up) pickFile('image/*,.png,.svg,.gif,.webp,.ico', f => setNavIcon(up.dataset.naviconUp, f));
  if (rm) setNavIcon(rm.dataset.naviconRm, null);
});

/* ---------- shortcuts: the actions, plus the keys that work everywhere (desktop app) ---------- */
const ACTIONS = {
  toggle: () => Player.toggle(), next: () => Player.next(), prev: () => Player.prev(), fwd: () => Player.seekBy(10), back: () => Player.seekBy(-10),
  volUp: () => { Player.setVolume(S.settings.volume + 5); toast(`Volume ${S.settings.volume}%`, 900); }, volDown: () => { Player.setVolume(S.settings.volume - 5); toast(`Volume ${S.settings.volume}%`, 900); },
  mute: () => Player.toggleMute(), shuffle: () => Player.toggleShuffle(), repeat: () => Player.cycleRepeat(), ab: () => Player.abPress(), big: () => $('#big').classList.contains('open') ? Player.closeBig() : Player.openBig(), sleep: () => Player.sleepMenu(),
  hud: () => Hud.toggle(), assist: () => { if (S.settings.assistOn !== false) Assist.toggle(); }, note: () => Notes.open(), rest: () => Rest.toggle(), lyrics: () => { if (S.settings.lyrOn !== false) Lyr.toggle(); }, panic: doPanic, panicMute: () => setPanicMute(!S.pmute), widget: () => Widget.toggle(), widgetHide: () => Widget.hideShow()
};
const lastSeen = {};
function runAction(a){
  if (!ACTIONS[a]) return;
  if (SPECIAL_KEYS.includes(a)) {   // one press counts once: it can arrive twice (window + system-wide), and holding the key down repeats it
    const now = Date.now(), prev = lastSeen[a] || 0; lastSeen[a] = now; if (now - prev < 250) return;
  }
  const muting = a === 'panicMute' && !S.pmute;
  if (muting) keySound(a);
  ACTIONS[a]();
  if (!muting) keySound(a);
}
// a key pressed in the widget
function handleCombo(combo){
  if (!S.settings.keysOn || !combo) return;
  const a = Object.entries(S.settings.keys).find(([, c]) => c && c === combo)?.[0];
  if (!a || a === 'big' || a === 'sleep' || a === 'hud') return;
  if (!SPECIAL_KEYS.includes(a) && !Player.cur()) return;
  runAction(a);
}
const ACCEL = { Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Return', Escape: 'Escape', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Tab: 'Tab', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`' };
function toAccel(combo){
  const parts = String(combo || '').split('+'), code = parts.pop() || '';
  const k = /^Key[A-Z]$/.test(code) ? code.slice(3) : /^Digit\d$/.test(code) ? code.slice(5) : /^F\d{1,2}$/.test(code) ? code : /^Numpad\d$/.test(code) ? 'num' + code.slice(6) : ACCEL[code] || '';
  const mods = parts.map(p => ({ Ctrl: 'Control', Alt: 'Alt', Shift: 'Shift', Meta: 'Super' })[p]).filter(Boolean);
  return k && mods.some(m => m !== 'Shift') ? [...mods, k].join('+') : '';   // needs Ctrl, Alt or the Windows key, or normal typing would stop working
}
let globalKeys = {};
async function syncGlobalKeys(){
  if (!DESK2) return;
  const list = S.settings.keysOn && S.settings.globalKeys ? SPECIAL_KEYS.map(a => ({ action: a, accel: toAccel(S.settings.keys[a]) })).filter(x => x.accel) : [];
  try { globalKeys = (await DESK2.keys.set(list)) || {}; } catch (e) { globalKeys = {}; }
  paintKeys();
}
function keyNote(a){
  if (!SPECIAL_KEYS.includes(a)) return '';
  const c = S.settings.keys[a]; if (!c) return '';
  if (!DESK2 || !S.settings.globalKeys) return 'Works while Wave is the window in front';
  if (!toAccel(c)) return 'Works only while Wave is in front — add Ctrl or Alt to make it work everywhere';
  if (globalKeys[a] === false) return 'Another app already uses this key, so it only works while Wave is in front';
  return 'Works everywhere, even when Wave is hidden';
}

/* ---------- auto start (desktop app) ---------- */
async function syncAutoStart(){
  if (!DESK2) return;
  try { const r = await DESK2.autoStart.set(!!S.settings.autoStart, S.settings.autoStartAs || 'full'); if (r && r.error) toast("Windows didn't allow it: " + r.error, 4000); } catch (e) {}
}

/* ---------- any audio or video file: the desktop app converts what this player can't play; elsewhere such files are left out ---------- */
const PLAYS_AS_IS = new Set(['mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'oga', 'opus']);
const ConvBox = {
  id: null,
  show(name, i, n, slow){ let b = $('#convBox'); if (!b) { b = document.createElement('div'); b.id = 'convBox'; b.className = 'glass'; document.body.appendChild(b); }
    b.innerHTML = `<div class="cv-top"><b>Converting ${n > 1 ? `${i} of ${n}` : 'a file'}</b><button class="btn sm ghost" data-act="convStop">Stop</button></div><div class="cv-name">${esc(name)}</div><div class="cv-bar"><i style="width:0%"></i></div><small>${slow ? 'Making a copy this player can show. Long videos can take several minutes — you can keep using Wave.' : 'Making a copy Wave can play. Your file is not changed.'}</small>`; b.hidden = false; },
  pct(p){ const i = $('#convBox .cv-bar i'); if (i) i.style.width = clamp(p, 0, 100) + '%'; },
  hide(){ const b = $('#convBox'); if (b) b.hidden = true; ConvBox.id = null; }
};
if (DESK2) DESK2.media.onProgress(d => { if (d && d.id === ConvBox.id) ConvBox.pct(d.pct); });
let convStopped = false;
function browserCanPlay(f, kind){
  return new Promise(res => {
    const el = document.createElement(kind === 'video' ? 'video' : 'audio'), u = URL.createObjectURL(f); let done = false;
    const fin = ok => { if (done) return; done = true; clearTimeout(t); try { el.removeAttribute('src'); el.load(); } catch (e) {} URL.revokeObjectURL(u); res(ok); };
    const t = setTimeout(() => fin(true), 8000);
    el.preload = 'metadata'; el.muted = true; el.onloadedmetadata = () => fin(true); el.onerror = () => fin(false); el.src = u;
  });
}
// files: what was picked or dropped. kind: 'audio' (songs) or 'video' (Cinema). Resolves to the files that will play (converted copies where needed).
async function prepareFiles(files, kind){
  const out = [], bad = []; files = [...files]; convStopped = false;
  const conv = DESK2 ? await DESK2.media.available().catch(() => false) : false;
  const hevc = !!document.createElement('video').canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"');
  let n = 0;
  for (const f of files) {
    n++;
    const ext = extOf(f.name);
    if (convStopped) { bad.push(f.name); continue; }
    if (kind === 'audio' && PLAYS_AS_IS.has(ext)) { out.push(f); continue; }   // common music files: nothing to check
    if (!conv) { if ((kind === 'audio' && canPlay(f.type, ext) && !VIDEO_EXT.includes(ext)) || await browserCanPlay(f, kind)) out.push(f); else bad.push(f.name); continue; }
    let path = DESK2.pathOf(f), temp = null;
    try {
      if (!path) { if (f.size > 1024 * 1048576) { bad.push(f.name); continue; } temp = path = await DESK2.media.temp(await f.arrayBuffer(), f.name); }
      const chk = await DESK2.media.check(path, kind, { hevc });
      if (!chk || chk.error) { bad.push(f.name); continue; }
      if (!chk.need) { out.push(f); continue; }
      const id = 'cv' + uid(); ConvBox.id = id; ConvBox.show(f.name, n, files.length, chk.slow);
      const r = await DESK2.media.convert(path, kind, { hevc }, id);
      if (!r || !r.ok) { bad.push(f.name); continue; }
      if (r.same) { out.push(f); continue; }
      try {
        const blob = await (await fetch('/__media/' + encodeURIComponent(r.token))).blob();
        out.push(new File([blob], (f.name.replace(/\.[^.]+$/, '') || 'file') + '.' + extOf(r.name), { type: r.type, lastModified: f.lastModified || Date.now() }));
      } catch (e) { bad.push(f.name); }
      DESK2.media.done(r.token);
    } catch (e) { bad.push(f.name); }
    finally { if (temp) DESK2.media.dropTemp(temp); }
  }
  ConvBox.hide();
  if (bad.length) toast(`${bad.length === 1 ? `“${bad[0]}” can't` : `${bad.length} files can't`} be played here${conv ? '' : DESKTOP ? ' — get the newest Wave computer app from the website to convert them' : ' — the Wave computer app can convert them'}`, 5200);
  return out;
}


/* ---------- your own mouse pointer (any picture) and an effect that follows it ---------- */
let curURL = null;
const blobToDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(null); f.readAsDataURL(b); });
const loadImg = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
let curCss = null;
let curFxURL = null;
async function loadCursor(){
  const b = S.settings.cursor ? await DB.get('kv', 'cursor') : null; curURL = b instanceof Blob ? await blobToDataURL(b) : null; await applyCursor();
  const p = S.settings.cursorFxPic ? await DB.get('kv', 'curfx') : null; curFxURL = p instanceof Blob ? await blobToDataURL(p) : null; CurFx.pic(curFxURL ? await loadImg(curFxURL) : null);
  CurFx.apply();
}
async function applyCursor(){
  const st = S.settings; let el = $('#curStyle'); if (!el) { el = document.createElement('style'); el.id = 'curStyle'; document.head.appendChild(el); }
  const img = st.cursor && curURL ? await loadImg(curURL) : null;
  if (!img || !img.width) { el.textContent = ''; document.documentElement.classList.remove('mycur'); curCss = null; Widget.sync(); return; }
  const sz = clamp(st.cursorSize || 32, 16, 96), dpr = Math.min(2, window.devicePixelRatio || 1), k = Math.min(sz / img.width, sz / img.height);
  const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
  const make = sc => { const c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/png'); };
  const x = st.cursorPoint === 'center' ? Math.round(w / 2) : 0, y = st.cursorPoint === 'center' ? Math.round(h / 2) : 0, u1 = make(1);
  const sharp = dpr > 1 && Math.max(w, h) * dpr <= 128 ? `html.mycur, html.mycur *{cursor:-webkit-image-set(url("${make(dpr)}") ${dpr}x) ${x} ${y}, auto!important}` : '';   // crisp on scaled screens (pointers can't be bigger than 128 pixels)
  el.textContent = `html.mycur, html.mycur *{cursor:url("${u1}") ${x} ${y}, auto!important}${sharp}html.mycur input:not([type=range]):not([type=checkbox]):not([type=color]):not([type=file]), html.mycur textarea{cursor:text!important}`;
  document.documentElement.classList.add('mycur'); curCss = { url: u1, x, y }; Widget.sync();
}
const CurFx = (() => {   // Sparkles, or your own picture, trailing behind the mouse
  let cv = null, g = null, raf = 0, parts = [], bound = false, last = 0, img = null;
  const fx = () => S.settings.cursorFx || 'none', want = () => fx() === 'sparkle' || (fx() === 'mine' && !!img);
  const col = () => /^#[0-9a-f]{6}$/i.test(S.settings.cursorFxColor || '') ? S.settings.cursorFxColor : (S.settings.accent || '#5ee7ff');
  const rgba = (hx, a) => { const n = parseInt(hx.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Math.max(0, a)})`; };
  function fit(){ if (!cv) return; const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); kick(); }
  function kick(){ if (!raf && cv) raf = requestAnimationFrame(frame); }
  function move(e){
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const t = performance.now(), mine = fx() === 'mine';
    if (t - last < (mine ? 45 : 18)) return; last = t;
    const n = mine ? 1 : 2;
    for (let i = 0; i < n; i++) parts.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - .5) * (mine ? 1.2 : 1.8), vy: (Math.random() - .5) * (mine ? 1.2 : 1.8) - (mine ? .2 : .5), t, life: mine ? 700 + Math.random() * 300 : 450 + Math.random() * 450, s: mine ? .75 + Math.random() * .45 : 2 + Math.random() * 3, r: (Math.random() - .5) * .6, vr: (Math.random() - .5) * .06 });
    if (parts.length > 160) parts.splice(0, parts.length - 160);
    kick();
  }
  function star(x, y, r){ g.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .38 : r, a = i * Math.PI / 4; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  function frame(now){
    raf = 0; if (!g) return;
    g.clearRect(0, 0, innerWidth, innerHeight);
    const c = col(), mine = fx() === 'mine' && img, size = clamp(S.settings.cursorFxSize || 26, 12, 64);
    parts = parts.filter(p => now - p.t < p.life);
    parts.forEach(p => {
      const k = 1 - (now - p.t) / p.life; p.x += p.vx; p.y += p.vy; p.vy += mine ? .02 : .035; p.r += p.vr;
      if (mine) { const sz = size * p.s * (.6 + .4 * k), ratio = img.height / img.width || 1; g.save(); g.globalAlpha = Math.min(1, k * 1.3); g.translate(p.x, p.y); g.rotate(p.r); g.drawImage(img, -sz / 2, -sz * ratio / 2, sz, sz * ratio); g.restore(); }
      else { g.fillStyle = k > .55 ? rgba('#ffffff', k) : rgba(c, k * 1.4); star(p.x, p.y, p.s * (.5 + k * .5)); }
    });
    if (parts.length) kick();
  }
  function apply(){
    if (!want()) {
      if (cv) { cancelAnimationFrame(raf); raf = 0; cv.remove(); cv = g = null; parts = []; }
      if (bound) { removeEventListener('pointermove', move, true); removeEventListener('resize', fit); bound = false; }
      return;
    }
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'curFx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); g = cv.getContext('2d'); fit(); }
    if (!bound) { addEventListener('pointermove', move, { capture: true, passive: true }); addEventListener('resize', fit); bound = true; }
    kick();
  }
  return { apply, pic(i){ img = i || null; parts = []; }, get on(){ return !!cv; } };
})();
// Settings → Account → Your name
function saveName(){
  const inp = $('#accName'), n = (inp && inp.value || '').trim(), all = accounts(), me = all[S.user]; if (!me) return;
  if (!NAME_RE.test(n)) return toast('Use 3–20 letters, numbers, _ or .');
  if (n === me.name) return toast("That's already your name");
  if (Object.entries(all).some(([id, a]) => id !== S.user && keyOf(a.name) === keyOf(n))) return toast('Another profile on this device already uses that name');
  me.name = n; saveAccounts(all); $('#greetName').textContent = n; paintAvatar(); rerenderKeepScroll(); toast('Your name is now ' + n); pushProfile();
}
list.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'accName') { e.preventDefault(); saveName(); } });

