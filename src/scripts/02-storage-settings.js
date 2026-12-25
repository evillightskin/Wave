/* =====================================================================
   Storage: small things in localStorage, files in IndexedDB
   ===================================================================== */
// The website shows the real Wave in a frame as a live preview ("demo"). It never touches anyone's saved Wave:
// nothing is read from or written to this browser's storage, and everything is gone when the page closes.
const DEMO = (() => { try { return /[?&]demo(=|&|$)/.test(location.search) && window.top !== window.self; } catch (e) { return false; } })();
let demoHidden = false;
if (DEMO) document.documentElement.classList.add('demo');
const mem = {};
const store = {
  get(k){ if (DEMO) return mem[k] ?? null; try { const v = localStorage.getItem('wave.' + k); return v != null ? JSON.parse(v) : (mem[k] ?? null); } catch (e) { return mem[k] ?? null; } },
  set(k, v){ mem[k] = v; if (DEMO) return; try { localStorage.setItem('wave.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k){ delete mem[k]; if (DEMO) return; try { localStorage.removeItem('wave.' + k); } catch (e) {} },
  wipe(){ Object.keys(mem).forEach(k => delete mem[k]); try { Object.keys(localStorage).filter(k => k.startsWith('wave.') || k === 'wavenet-auth').forEach(k => localStorage.removeItem(k)); } catch (e) {} }
};
const Log = {
  lines: (() => { try { return JSON.parse(localStorage.getItem('wave.log') || '[]'); } catch (e) { return []; } })(),
  add(s){ const d = new Date(), z = (n, l = 2) => String(n).padStart(l, '0'); this.lines.push(`${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}.${z(d.getMilliseconds(), 3)} ${s}`); if (this.lines.length > 600) this.lines.splice(0, 150); },
  save(){ if (DEMO) return; try { localStorage.setItem('wave.log', JSON.stringify(this.lines.slice(-350))); } catch (e) {} },
  text(){ return `Wave.mp4 playback log · release ${typeof RELEASE === 'string' ? RELEASE : '?'} · ${new Date().toString()}\n${navigator.userAgent}\ninstalled:${isInstalled()} audioSession:${!!navigator.audioSession} worker:${typeof Worker}\n\n` + this.lines.join('\n'); }
};
addEventListener('pagehide', () => Log.save());
document.addEventListener('visibilitychange', () => { Log.add(document.hidden ? '— app in background —' : '— app opened —'); if (document.hidden) Log.save(); });
const ss = {
  get(){ if (DEMO) return mem._session || null; try { return sessionStorage.getItem('wave.session') || mem._session || null; } catch (e) { return mem._session || null; } },
  set(v){ mem._session = v; if (DEMO) return; try { sessionStorage.setItem('wave.session', v); } catch (e) {} },
  del(){ delete mem._session; if (DEMO) return; try { sessionStorage.removeItem('wave.session'); } catch (e) {} }
};
const accounts = () => store.get('accounts') || {};
const saveAccounts = a => store.set('accounts', a);
const keyOf = n => String(n).trim().toLowerCase();

let db = null, storageOk = true; const memDB = { media: new Map(), kv: new Map(), playlists: new Map() };
const FAIL = Symbol('fail');
function openDB(){ return new Promise(r => {
  let done = false; const fin = () => { if (!done) { done = true; r(); } };
  try {
    const q = indexedDB.open('wave-mp4', 3);
    q.onupgradeneeded = () => { const d = q.result;
      for (const [n, o] of [['media', { keyPath: 'id' }], ['kv', undefined], ['playlists', { keyPath: 'id' }]]) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, o); };
    q.onsuccess = () => { db = q.result; db.onversionchange = () => { db.close(); toast('Wave was updated — close and reopen it to continue', 6000); }; fin(); };
    q.onerror = () => fin();
    q.onblocked = () => toast('Close any other Wave windows so it can finish updating', 6000);   // keep waiting instead of giving up
    setTimeout(fin, 20000);
  } catch (e) { fin(); }
}); }
function idb(store, mode, fn){ return new Promise(r => { try {
  const t = db.transaction(store, mode), q = fn(t.objectStore(store));
  t.oncomplete = () => r(q && 'result' in q ? q.result : true); t.onerror = t.onabort = () => r(FAIL);
} catch (e) { r(FAIL); } }); }
let warnedSave = 0;
function warnSave(){ if (Date.now() - warnedSave > 8000) { warnedSave = Date.now(); toast("Couldn't save to this device — its storage may be full", 4000); } }
const readable = async b => { try { await b.slice(0, 1).arrayBuffer(); return true; } catch (e) { return false; } };   // (a file that was moved, changed or deleted after it was picked can't be read any more)
async function safeBlob(v){   // some browsers refuse to store File objects; retry as a plain Blob
  if (v && v.blob instanceof Blob) return { ...v, blob: new Blob([await v.blob.arrayBuffer()], { type: v.blob.type || v.type || '' }) };
  if (v instanceof Blob) return new Blob([await v.arrayBuffer()], { type: v.type });
  return v;
}
const DB = {
  async all(s){ if (!db) return [...memDB[s].values()]; const v = await idb(s, 'readonly', o => o.getAll()); return v === FAIL ? [] : (v || []); },
  async get(s, k){ if (!db) return memDB[s].get(k) ?? null; const v = await idb(s, 'readonly', o => o.get(k)); return v === FAIL ? null : (v ?? null); },
  async put(s, v, k){
    if (!db) { memDB[s].set(k ?? v.id, v); return true; }
    let res = await idb(s, 'readwrite', o => k === undefined ? o.put(v) : o.put(v, k));
    if (res === FAIL && s === 'media' && v && v.id && v.blob instanceof Blob && !(await readable(v.blob))) {   // the file this song or video was added from can't be read any more: Wave's own stored copy takes its place
      const rec = await DB.get('media', v.id);
      if (rec && rec.blob instanceof Blob && rec.blob.size) { v.blob = rec.blob; try { Own.drop(v.id); } catch (e) {} res = await idb(s, 'readwrite', o => o.put(v)); }
    }
    if (res === FAIL) { let v2 = null; try { v2 = await safeBlob(v); } catch (e) {} if (v2 != null) res = await idb(s, 'readwrite', o => k === undefined ? o.put(v2) : o.put(v2, k)); }
    if (res === FAIL) { warnSave(); return false; } return true;
  },
  async putMany(s, items){
    if (!db) { items.forEach(v => memDB[s].set(v.id, v)); return true; }
    const res = await idb(s, 'readwrite', o => { items.forEach(v => o.put(v)); return null; });
    if (res === FAIL) { let ok = true; for (const v of items) ok = (await DB.put(s, v)) && ok; return ok; } return true;
  },
  async del(s, k){ if (!db) { memDB[s].delete(k); return; } return idb(s, 'readwrite', o => o.delete(k)); },
  async clear(s){ if (!db) { memDB[s].clear(); return; } return idb(s, 'readwrite', o => o.clear()); }
};


/* =====================================================================
   Settings
   ===================================================================== */
const EQ_PRESETS = { flat: [0, 0, 0], bass: [8, 0, -1], vocal: [-2, 5, 2], treble: [-1, 0, 7] };
const KEY_ACTIONS = [
  ['toggle', 'Play / pause', 'Space'], ['next', 'Next song', 'Shift+ArrowRight'], ['prev', 'Previous song', 'Shift+ArrowLeft'],
  ['fwd', 'Skip ahead 10 seconds', 'ArrowRight'], ['back', 'Go back 10 seconds', 'ArrowLeft'],
  ['volUp', 'Volume up', 'ArrowUp'], ['volDown', 'Volume down', 'ArrowDown'], ['mute', 'Mute', 'KeyM'],
  ['shuffle', 'Shuffle', 'KeyS'], ['repeat', 'Repeat', 'KeyR'], ['big', 'Open big view', 'KeyF'], ['sleep', 'Sleep timer', 'KeyT'],
  ['panic', 'Panic — pause and hide Wave', 'Ctrl+Alt+KeyP'], ['panicMute', 'Panic mute — silence everything', 'Ctrl+Alt+KeyM'],
  ['widget', 'Widget mode on / off', 'Ctrl+Alt+KeyW'], ['widgetHide', 'Hide / show the widget', 'Ctrl+Alt+KeyH'],
  ['hud', 'Hide / show everything (just the background)', 'KeyH'],
  ['assist', 'Wave Assistant', 'KeyA'], ['note', 'Add a note to the song', 'KeyN'], ['rest', 'Resting mode', 'KeyZ'], ['lyrics', 'Lyrics', 'KeyL'], ['ab', 'A-B repeat: start, end, off', 'KeyB']
];
const SPECIAL_KEYS = ['panic', 'panicMute', 'widget', 'widgetHide'];   // these work with no song on, during a video, and (desktop app) even when Wave is hidden
const DEFAULT_KEYS = Object.fromEntries(KEY_ACTIONS.map(([k, , d]) => [k, d]));
// For now the Studio is switched off for everyone: the tab is gone and nothing opens it.
const STUDIO_OFF = true;
const DEFAULTS = {
  v: 9,
  accent: '#5ee7ff', accent2: '#7b5cff', btnColor: '', bgColor: '#01020a', autoText: true, textColor: '#eef2ff',
  textTransp: 0, btnTransp: 0, boxTransp: 55, panelBlur: 20, blur: true,
  oled: false, noGlow: false,
  fontScale: 100, radius: 100,
  greetCaps: false, showDate: true, showTime: true, clock24: false, showSeconds: false,
  songDensity: 'comfy',
  schedOn: false, schedRows: [], schedSlot: '', alarmOn: false, alarmAt: '07:00', alarmSrc: '', alarmLast: '', fullScreen: false, lockKind: '',
  volume: 100, autoplay: true, shuffleSmart: false, plResume: false, skipSilence: false, lockAway: 0, lockAfter: 0, lockAfterMin: 30, lockHash: '', lockSalt: '', lockLen: 0, assistWakeWord: '', crossfade: 0, smoothPause: true, prevRestarts: true, resume: true,
  speed: 100, keepPitch: true, eqPreset: 'flat', eqBass: 0, eqMid: 0, eqTreble: 0, shuffle: false, repeat: 'all',
  fxEngine: !isIOS, sleepFade: 30, keepReady: -1, autoResume: true, vizStyle: 'bars',
  playerBar: true, plLayout: 'grid', plGridSize: 'm', removeFromQueue: true, nowPlayingBanner: true, tabCinema: true, tabStudio: true, tabUsage: true, tabCommunity: true, anyFx: null, myTheme: '', ambOn: false, ambKind: 'theme', ambVol: 40, lockHold: true, font: 'system', bgOverNav: false,
  theme: 'og', lang: 'en',
  rpcOn: true, rpcArt: true, rpcPaused: true, rpcBtnDiscord: true, rpcBtnDownload: true,
  notesShow: true, lyrOn: true, lyrHud: true, lyrOnline: true, autoCover: true, myThemes: [], lyrColor: '', lyrSize: 100, bigLyr: false, restClock: true, widgetPlace: 'free', assistOn: true, assistTalk: false, assistWake: false, assistSure: 'normal', assistVoice: '', assistRate: 100, mono: false, navIcons: {},
  notifyOff: {}, fallFx: 'theme', fallAmount: 100, fallSpeed: 100, fallSize: 100, fallColor: '', fallPic: null, notify: true, pb8d: true, pbFlow: true, pbSound: true, pbAB: true, grayCovers: false, looks: {}, inkNight: false,
  bootOn: true, bootStyle: 'hole', bootVideo: null, bootSound: null, bootVol: 80, myFont: null, tabNames: {},
  cursor: null, cursorSize: 32, cursorPoint: 'tip', cursorFx: 'none', cursorFxColor: '#5ee7ff', cursorFxPic: null, cursorFxSize: 26,
  keySoundsOn: true, keySoundVol: 70, keySounds: {}, soundLib: [], globalKeys: true, panicResume: false,
  widgetTop: true, widgetAlpha: 92, autoStart: false, autoStartAs: 'full',
  homeOrder: ['greet', 'queue', 'widgets', 'miles', 'ver'], homeHalf: {}, homeHide: {}, tabOrder: ['home', 'playlists', 'studio', 'cinema', 'community', 'settings'],
  keysOn: true, keys: { ...DEFAULT_KEYS },
  bhOn: true, bhColor: '#3a8bff', bhSize: 100, bhSpeed: 100, bhBright: 100, bhInteractive: true,
  stars: true, starDensity: 100, lensing: true, particles: true,
  bgImage: false, bgDim: 35, bgBlur: 0,
  quality: 'high', fps: 60, reduceMotion: false, pauseIdle: false, showFps: false
};
function loadSettings(){
  const st = store.get('settings') || {};
  if (st && (st.v || 0) < 6) {   // settings saved by older versions
    if (st.panelOpacity != null) st.boxTransp = 100 - st.panelOpacity;
    if (st.textOpacity != null) st.textTransp = 100 - st.textOpacity;
    if (st.buttonOpacity != null) st.btnTransp = 100 - st.buttonOpacity;
    st.greetCaps = false; st.v = 6;
  }
  if (st && (st.v || 0) < 7) { if (!st.repeat || st.repeat === 'off') st.repeat = 'all'; st.keepReady = -1; st.v = 7; }   // music keeps going like other music apps
  if (st && (st.v || 0) < 8) { if (st.volume === 80) st.volume = 100; st.v = 8; }   // (the volume starts at 100 now; 80 was the old starting point)
  if (st && st.volume > 300) st.volume = 300;   // (build 67: the top is 300% — a volume saved higher, from build 66, comes down to it)
  if (st && st.v === 8) {   // build 43: the player bar has every button by default; themes set colours you can change (Obsidian used to lock them)
    st.pb8d = st.pbFlow = st.pbSound = true;
    if (st.theme === 'obsidian' || st.theme === 'snow') { const mine = Object.fromEntries(['accent', 'accent2', 'btnColor', 'bgColor', 'autoText', 'textColor'].filter(k => k in st).map(k => [k, st[k]])); st.looks = { og: mine, glass: mine }; Object.assign(st, { accent: '#ececec', accent2: '#9a9a9a', btnColor: '#e6e6e6', bgColor: '#000000', autoText: false, textColor: '#f4f4f4', grayCovers: true }); }
    if (st.fallFx === 'petals') st.fallFx = 'theme';
    st.v = 9;
  }
  if (st.bootOn === undefined && st.bootAnim) st.bootOn = st.bootAnim !== 'none';   // build 24 had many animations; now it's on or off
  delete st.bootAnim; delete st.bootLen;
  if (['trail', 'comet', 'glow'].includes(st.cursorFx)) st.cursorFx = 'sparkle';   // those effects were removed
  if (st.theme === 'amb') st.theme = 'glass'; delete st.ambBlur; delete st.ambDim;
  if (st.theme === 'snow') st.theme = 'obsidian';   // (Snowfall became Obsidian)
  if (!st.cz58) {   // (once: the first Cosmic, taken out in build 56, is cleared away. Build 58's Cosmic is a new theme and stays where it is chosen)
  if (st.theme === 'cosmic') {   // (build 56: Cosmic was taken out — back to OG and its colours; a theme you made on it keeps your colours on Glass)
      st.theme = st.myTheme ? 'glass' : 'og';
      if (!st.myTheme) Object.assign(st, { accent: '#5ee7ff', accent2: '#7b5cff', btnColor: '', bgColor: '#01020a', autoText: true, textColor: '#eef2ff', grayCovers: false }, (st.looks && st.looks.og) || {}); }
    if (st.looks && st.looks.cosmic) delete st.looks.cosmic;
    if (Array.isArray(st.myThemes)) st.myThemes.forEach(t => { if (t && t.look && t.look.theme === 'cosmic') t.look.theme = 'glass'; });
    if (st.myPrev && st.myPrev.theme === 'cosmic') st.myPrev.theme = 'og';
    if (Array.isArray(st.schedRows)) st.schedRows = st.schedRows.filter(r => r && r.th !== 'cosmic');   // (a schedule time that switched to it goes too)
    delete st.cz55;
    st.cz58 = 1; }
  if (st.theme && !['og', 'glass', 'obsidian', 'sakura', 'blood', 'ocean', 'opal', 'phantom', 'cosmic', 'ink'].includes(st.theme)) st.theme = 'og';   // never a look that doesn't exist
  if (st.fallFx === 'petals') st.fallFx = 'theme';   // (petals were taken out)
  if (!st.lyr49) { st.lyrOnline = true; st.lyr49 = true; }   // build 49: looking lyrics up online is on unless you switch it off (it was off before)
  st.assistTalk = false;   // build 51: Wave does what you ask and shows a short line — it no longer speaks
  st.assistWake = false;   // build 63: Wave Assistant takes typed commands only — nothing listens any more
  if (!st.as51) { st.assistOn = true; st.as51 = true; }   // …and the assistant is switched on once for everyone   // build 48: Talk back is switched on once for everyone (it had been left off on some computers); turn it off again in Settings → Wave Assistant if you like
  if (!st.cin50) { st.tabCinema = false; st.cin50 = true; if (st.looks && st.looks.obsidian) st.looks.obsidian.grayCovers = false; if (st.theme === 'obsidian') st.grayCovers = false; }   // build 50: Studio takes Cinema's place (Cinema: Settings → Appearance); Obsidian shows covers in colour
  if (!st.comm46) { st.tabCommunity = false; st.comm46 = st.comm39 = true; }   // build 46: the Community tab is off until you switch it on (Settings → Appearance), on phones and computers alike   // (the Community tab is on for everyone from build 39; it can still be hidden in Settings)   // (the Ambient theme was taken out again)
  if (!st.tabs57) { st.tabCinema = true; st.tabCommunity = true; st.tabs57 = true; }   // build 57: the Cinema and Community tabs are on by default again (switched on once for everyone; Settings → Appearance still hides them)
  if (st.lock57 == null) { const a = +st.lockAway || 0; if (a > 0 && !st.lockAfter) { if (a === 5) st.lockAfter = 5; else { st.lockAfter = 'custom'; st.lockAfterMin = a; } } st.lock57 = 1; }   // (the older "ask again after … away" choice carries over)
  delete st.cursorClick; delete st.discordCovers; try { localStorage.removeItem('wave.covers'); } catch (e) {}   // (song covers on Discord were taken out again)
  if ('btnColorOn' in st) { if (!st.btnColorOn) st.btnColor = ''; delete st.btnColorOn; }   // the button colour is just a colour now (empty = same as the accent)
  if (Array.isArray(st.tabOrder) && st.tabOrder.join() === 'home,playlists,cinema,wrapped,community,settings') st.tabOrder = ['home', 'playlists', 'cinema', 'community', 'wrapped', 'settings'];   // Community moved to after Cinema
  const out = { ...DEFAULTS, ...st, keys: { ...DEFAULT_KEYS, ...(st.keys || {}) } };
  if (isIOS) out.fxEngine = false;   // Apple stops Web Audio when the app is in the background, which would cut the music off
  return out;
}
const S = { settings: loadSettings(), user: null, media: [], playlists: [], trash: { media: [], pls: [] }, openPl: null, snapshot: null, plSearch: '', songSearch: '', wrapped: 'week' };
const saveSettings = () => store.set('settings', S.settings);
let bgURL = null;
/* ----- a playlist's own background picture: shown behind Wave while that playlist is open ----- */
const PlBg = (() => {
  let url = '', forId = '', tok = 0;
  const want = () => { try { if (Hud.off) return null; const pg = document.querySelector('.page.on'); return pg && pg.id === 'page-playlists' && S.openPl && !S.setView ? plById(S.openPl) : null; } catch (e) { return null; } };
  async function sync(){
    const p = want(), id = p && p.bg ? p.id + ':' + p.bg : ''; if (id === forId) return; forId = id; const my = ++tok; let b = null;
    if (id) { try { b = await DB.get('kv', 'plbg.' + p.id); } catch (e) {} } if (my !== tok) return;
    if (url) URL.revokeObjectURL(url); url = b instanceof Blob ? URL.createObjectURL(b) : ''; applySettings();
  }
  async function set(p, blob){ if (!await DB.put('kv', blob, 'plbg.' + p.id)) return false; p.bg = Date.now(); await savePl(p); await sync(); return true; }
  async function clear(p){ try { await DB.del('kv', 'plbg.' + p.id); } catch (e) {} delete p.bg; await savePl(p); await sync(); }
  async function pick(p, then){
    pickFile(PIC_TYPES, async f => {
      if (!(f.type || '').startsWith('image/') && !/\.(jpe?g|png|gif|webp|bmp|avif|heic|heif)$/i.test(f.name || '')) return toast("That file isn't a picture. Choose a JPG, PNG or similar.");
      const u = URL.createObjectURL(f), img = await loadImg(u); if (!img || !img.naturalWidth) { URL.revokeObjectURL(u); return toast("That picture can't be used"); }
      const k = Math.min(1, 2400 / Math.max(innerWidth, innerHeight)), W = Math.round(innerWidth * Math.max(1, devicePixelRatio || 1) * k) || 1920, H = Math.round(innerHeight * Math.max(1, devicePixelRatio || 1) * k) || 1080;
      const c = await cropImage(img, { W, H, title: `Background for “${p.name}”` }); URL.revokeObjectURL(u); if (!c) return then && then(false);
      let blob = null; try { blob = dataToBlob(c.toDataURL('image/jpeg', .9)); } catch (e) {} if (!blob || !await set(p, blob)) return toast("Couldn't save it — this device may be out of space");
      toast('Background saved for this playlist'); then && then(true);
    });
  }
  async function open(p){
    let u = ''; if (p.bg) { try { const b = await DB.get('kv', 'plbg.' + p.id); if (b instanceof Blob) u = URL.createObjectURL(b); } catch (e) {} }
    openModal(`<h3>Background</h3><p class="sub">A picture just for “${esc(p.name)}”. It shows behind Wave while this playlist is open, in place of your usual background and its effects.</p><div class="pb-prev" id="pbPrev"${u ? ` style="background-image:url('${u}')"` : ''}>${u ? '' : 'No picture yet'}</div><div class="m-row">${p.bg ? `<button class="btn ghost" id="pbDel">Remove</button>` : ''}<button class="btn ghost" data-m="close">Close</button><button class="btn primary" id="pbPick">${ic('image', 16)}${p.bg ? 'Change picture' : 'Choose a picture'}</button></div>`);
    if (u) setTimeout(() => URL.revokeObjectURL(u), 30000);
    $('#pbPick').onclick = () => pick(p, ok => { try { renderPlaylistsPage(); } catch (e) {} open(p); });
    const d = $('#pbDel'); if (d) d.onclick = async () => { await clear(p); try { renderPlaylistsPage(); } catch (e) {} toast('Background removed from this playlist'); open(p); };
  }
  return { sync, set, clear, open, pick, get url(){ return url; } };
})();

/* Fonts that are already on phones and computers (nothing is downloaded, so they work with no internet).
   Each list names the font on iPhone/Mac first, then the closest ones on Windows and Android. */
const FONTS = {
  system: ['Standard', '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif'],
  rounded: ['Rounded', 'ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","Varela Round","Segoe UI",Roboto,sans-serif'],
  soft: ['Soft', '"Avenir Next",Avenir,"Segoe UI Variable",Candara,Corbel,Roboto,sans-serif'],
  geometric: ['Geometric', 'Futura,"Century Gothic","Avenir Next","Trebuchet MS",sans-serif'],
  classic: ['Classic', '"Gill Sans","Gill Sans MT",Optima,"Trebuchet MS",Calibri,sans-serif'],
  wide: ['Wide', 'Verdana,Tahoma,"DejaVu Sans",sans-serif'],
  tall: ['Tall', '"Avenir Next Condensed","DIN Condensed","Arial Narrow",Bahnschrift,"Roboto Condensed",sans-serif-condensed,sans-serif'],
  heavy: ['Heavy', 'Impact,Haettenschweiler,"Arial Black","Roboto Black",sans-serif'],
  serif: ['Serif', 'ui-serif,"New York",Georgia,Cambria,"Times New Roman",serif'],
  elegant: ['Elegant', 'Didot,"Bodoni 72",Baskerville,"Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif'],
  slab: ['Slab', 'Rockwell,"Rockwell Nova","Roboto Slab","Courier New",serif'],
  mono: ['Mono', 'ui-monospace,"SF Mono",Menlo,Consolas,"Cascadia Mono","Roboto Mono",monospace'],
  typewriter: ['Typewriter', '"American Typewriter","Courier New",Courier,monospace'],
  marker: ['Marker', '"Marker Felt","Chalkboard SE","Comic Sans MS","Segoe Print",casual,cursive'],
  notes: ['Notepad', 'Noteworthy,"Bradley Hand","Ink Free","Segoe Print","Comic Sans MS",cursive'],
  script: ['Handwriting', '"Snell Roundhand","Savoye LET","Segoe Script","Lucida Handwriting","Dancing Script",cursive'],
  chalk: ['Chalk', 'Chalkduster,"Segoe Print","Comic Sans MS",fantasy'],
  engraved: ['Engraved', 'Copperplate,"Copperplate Gothic Light","Copperplate Gothic Bold",Papyrus,serif']
};

/* More fonts. Most come with Windows; a few come with Microsoft Office or a Mac. Only the ones this computer has are shown. */
Object.assign(FONTS, {
  segoe: ['Segoe UI', '"Segoe UI Variable Text","Segoe UI",sans-serif', 'Segoe UI'], calibri: ['Calibri', 'Calibri,Carlito,sans-serif', 'Calibri'],
  bahn: ['Bahnschrift', 'Bahnschrift,"DIN Alternate",sans-serif', 'Bahnschrift'], trebuchet: ['Trebuchet', '"Trebuchet MS",sans-serif', 'Trebuchet MS'],
  franklin: ['Franklin', '"Franklin Gothic Medium","Franklin Gothic",sans-serif', 'Franklin Gothic Medium'], lucida: ['Lucida', '"Lucida Sans Unicode","Lucida Grande",sans-serif', 'Lucida Sans Unicode'],
  arialblack: ['Arial Black', '"Arial Black",sans-serif', 'Arial Black'], tahoma: ['Tahoma', 'Tahoma,sans-serif', 'Tahoma'],
  century: ['Century Gothic', '"Century Gothic",sans-serif', 'Century Gothic'], yugothic: ['Yu Gothic', '"Yu Gothic UI","Yu Gothic",sans-serif', 'Yu Gothic'],
  nirmala: ['Nirmala', '"Nirmala UI",sans-serif', 'Nirmala UI'], leelawadee: ['Leelawadee', '"Leelawadee UI",sans-serif', 'Leelawadee UI'],
  ebrima: ['Ebrima', 'Ebrima,sans-serif', 'Ebrima'], gadugi: ['Gadugi', 'Gadugi,sans-serif', 'Gadugi'],
  constantia: ['Constantia', 'Constantia,serif', 'Constantia'], sitka: ['Sitka', '"Sitka Text",Sitka,serif', 'Sitka Text'],
  garamond: ['Garamond', 'Garamond,"EB Garamond",serif', 'Garamond'], times: ['Times', '"Times New Roman",Times,serif', 'Times New Roman'],
  palatino: ['Palatino', '"Palatino Linotype",Palatino,serif', 'Palatino Linotype'], cascadia: ['Cascadia', '"Cascadia Code","Cascadia Mono",monospace', 'Cascadia Code'],
  console: ['Console', '"Lucida Console",monospace', 'Lucida Console'], courier: ['Courier', '"Courier New",Courier,monospace', 'Courier New'],
  comic: ['Comic', '"Comic Sans MS","Comic Sans",cursive', 'Comic Sans MS'], inkfree: ['Ink Free', '"Ink Free",cursive', 'Ink Free'],
  mvboli: ['MV Boli', '"MV Boli",cursive', 'MV Boli'], segoeprint: ['Segoe Print', '"Segoe Print",cursive', 'Segoe Print'],
  segoescript: ['Segoe Script', '"Segoe Script",cursive', 'Segoe Script'], gabriola: ['Gabriola', 'Gabriola,serif', 'Gabriola'],
  stencil: ['Stencil', 'Stencil,fantasy', 'Stencil'], chiller: ['Chiller', 'Chiller,fantasy', 'Chiller'], jokerman: ['Jokerman', 'Jokerman,fantasy', 'Jokerman'],
  showcard: ['Showcard', '"Showcard Gothic",fantasy', 'Showcard Gothic'], oldeng: ['Old English', '"Old English Text MT",fantasy', 'Old English Text MT'],
  broadway: ['Broadway', 'Broadway,fantasy', 'Broadway'], papyrus: ['Papyrus', 'Papyrus,fantasy', 'Papyrus'], brush: ['Brush Script', '"Brush Script MT","Brush Script Std",cursive', 'Brush Script MT'],
  algerian: ['Algerian', 'Algerian,fantasy', 'Algerian'], bauhaus: ['Bauhaus', '"Bauhaus 93",fantasy', 'Bauhaus 93'], forte: ['Forte', 'Forte,cursive', 'Forte'],
  ravie: ['Ravie', 'Ravie,fantasy', 'Ravie'], snap: ['Snap', '"Snap ITC",fantasy', 'Snap ITC'], kristen: ['Kristen', '"Kristen ITC",cursive', 'Kristen ITC'],
  harrington: ['Harrington', 'Harrington,fantasy', 'Harrington'], magneto: ['Magneto', 'Magneto,fantasy', 'Magneto'], vivaldi: ['Vivaldi', 'Vivaldi,cursive', 'Vivaldi']
});
// is a font installed on this computer? (draws some text with it and compares the width with the built-in fonts)
const fontHere = (() => { const cache = {}; let g = null; const txt = 'mmmmmmmmmmlliWW@#0123QqgÉ'; return name => {
  if (name in cache) return cache[name];
  try { g = g || document.createElement('canvas').getContext('2d'); cache[name] = ['monospace', 'serif', 'sans-serif'].some(f => { g.font = `72px ${f}`; const a = g.measureText(txt).width; g.font = `72px "${name}",${f}`; return g.measureText(txt).width !== a; }); } catch (e) { cache[name] = false; }
  return cache[name]; }; })();
const fontStack = id => id === 'mine' && S.settings.myFont ? `"WaveMyFont",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif` : (FONTS[id] || FONTS.system)[1];
if (isIOS) document.documentElement.style.setProperty('--topx', '24px');
/* Phones: Wave is an app, not a web page — no pinch-zoom and no double-tap zoom. (Scrolling with one finger is untouched.) */
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
if (window.waveDesktop && window.waveDesktop.onUpdate) window.waveDesktop.onUpdate(() => setTimeout(() => toast('A newer Wave was downloaded. Close Wave and open it again to use it.', 7000, 'update'), 1500));   // newer iPhones blur a strip just under the clock; keep headers and messages below it
function applySettings(){
  try { inkFlip(); } catch (e) {}   /* (I.N.K: the white version by day, the black one at night — settled before anything is painted) */
  const st = S.settings, root = document.documentElement.style;
  { const tf = !DEMO && (!st.font || st.font === 'system') ? ({ opal: '"Wave Opal",Georgia,"Times New Roman",serif', ink: '"Wave Opal",Georgia,"Times New Roman",serif', phantom: '"Wave Phantom",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif', cosmic: '"Wave Cosmic Text","Comic Sans MS",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif' })[st.theme] : '';
    root.setProperty('--font', tf || fontStack(st.font)); }   // (Opal, Phantom and Cosmic bring their own lettering; a font you choose in Appearance wins)
  document.body.classList.toggle('navclear', !!st.bgOverNav);
  try { applyLayout(); } catch (e) {}
  applyTheme();
  try { Lyr.apply(); } catch (e) {}
  [['cinema', 'tabCinema'], ['studio', 'tabStudio'], ['community', 'tabCommunity']].forEach(([pg, k]) => { const b = document.querySelector(`.nav button[data-page="${pg}"]`); if (b) b.hidden = st[k] === false || (pg === 'studio' && STUDIO_OFF) || (pg === 'community' && DEMO); });   // (the website's live preview has no accounts)
  const OL = oledOn(st), bgHex = OL ? '#000000' : st.bgColor, bg = hexRgb(bgHex), light = !OL && lum(bg) > .5, ac = hexRgb(st.accent);
  const pa = 1 - st.boxTransp / 100, ta = 1 - st.textTransp / 100, ba = 1 - st.btnTransp / 100;
  const tc = st.autoText ? (light ? hexRgb('#0b0f1a') : hexRgb('#eef2ff')) : hexRgb(st.textColor);
  const ink = lum(tc) > .5 ? WHITE : BLACK;
  root.setProperty('--accent', st.accent);
  root.setProperty('--accent2', st.accent2);
  root.setProperty('--on-accent', lum(ac) > .6 ? '#061018' : '#ffffff');
  const bc = /^#[0-9a-f]{6}$/i.test(st.btnColor || '') ? st.btnColor : null;   // your own button color (none = the accent)
  root.setProperty('--btn', bc || st.accent); root.setProperty('--on-btn', lum(hexRgb(bc || st.accent)) > .6 ? '#061018' : '#ffffff');
  document.documentElement.classList.toggle('mybtn', !!bc);
  root.setProperty('--text', rgba(tc, ta));
  root.setProperty('--muted', rgba(tc, ta * .62));
  root.setProperty('--bg', bgHex);
  root.setProperty('--panel', OL ? rgba(BLACK, pa) : rgba(light ? mix(bg, WHITE, .5) : mix(bg, WHITE, .07), pa));
  root.setProperty('--panel-solid', OL ? '#0a0a0a' : rgbToHex(light ? mix(bg, WHITE, .7) : mix(bg, WHITE, .06)));
  root.setProperty('--tipbg', OL ? '#0a0a0a' : rgbToHex(light ? mix(bg, WHITE, .8) : mix(bg, WHITE, .09)));
  document.documentElement.style.colorScheme = light ? 'light' : 'dark';
  root.setProperty('--panel2', OL ? rgba(mix(BLACK, WHITE, .08), Math.min(1, pa + .2)) : rgba(light ? mix(bg, BLACK, .06) : mix(bg, WHITE, .13), Math.min(1, pa + .15)));
  root.setProperty('--field', light ? rgba(WHITE, .35 + pa * .4) : rgba(OL ? mix(BLACK, WHITE, .05) : BLACK, .15 + pa * .5));
  root.setProperty('--line', rgba(ink, OL ? .15 : .12));
  root.setProperty('--hover', rgba(ink, .06));
  root.setProperty('--btn-a', ba);
  root.setProperty('--rk', st.radius / 100);
  // blur + size are written as plain values (some browsers ignore variables inside backdrop-filter)
  const b = st.blur ? st.panelBlur : 0, z = st.fontScale / 100;
  const bf = b ? `blur(${b}px) saturate(150%)` : 'none';
  $('#dyn').textContent =
    `.glass,.nav,.set-nav button{backdrop-filter:${bf};-webkit-backdrop-filter:${bf}}` +
    `#big{backdrop-filter:${b ? `blur(${b + 14}px)` : 'none'};-webkit-backdrop-filter:${b ? `blur(${b + 14}px)` : 'none'}}` +
    (OL ? '.glass{background:var(--panel);box-shadow:none}html.th-glass .glass,html.th-glass #page-settings.on{background:var(--panel);box-shadow:none}' : '') +
    (b ? '' : '#modal .m-card{background:linear-gradient(155deg,rgba(255,255,255,.06),rgba(255,255,255,.015) 45%),color-mix(in srgb,var(--bg) 95%,var(--text) 5%)}') +   // (see-through blur off: a window over the page is solid, so nothing behind it shows through its words)
    (b ? `html.th-glass .glass,html.th-glass #page-settings.on,html.th-glass .hb[data-hb="greet"] .greet{backdrop-filter:blur(${b + 8}px) saturate(170%);-webkit-backdrop-filter:blur(${b + 8}px) saturate(170%)}` : '') +
    (z !== 1 ? `.page,.nav,.auth-wrap,.tos-card,.m-card,.big-in{zoom:${z}}` : '');
  document.querySelector('meta[name=theme-color]').content = bgHex;
  document.body.classList.toggle('rm', st.reduceMotion);
  $('#fps').hidden = !st.showFps;
  const bi = $('#bgImg'), bgShown = PlBg.url || (st.bgImage && bgURL ? bgURL : '');   // (a playlist with its own background shows it while that playlist is open)
  bi.style.display = bgShown ? 'block' : 'none';
  if (bgShown && bi.dataset.u !== bgShown) { bi.dataset.u = bgShown; bi.style.backgroundImage = `url("${bgShown}")`; if (!st.reduceMotion) { bi.classList.remove('swap'); void bi.offsetWidth; bi.classList.add('swap'); } } else if (!bgShown) bi.dataset.u = '';
  bi.style.filter = st.bgBlur ? `blur(${st.bgBlur}px)` : 'none';
  $('#greetH').classList.toggle('caps', st.greetCaps);
  $$('.songs').forEach(el => el.classList.toggle('compact', st.songDensity === 'compact'));
  if (S.user) updateClock();
  Player.applyAudio();
  BH.refresh();
  try { Assist.paintBtn(); } catch (e) {}
}

