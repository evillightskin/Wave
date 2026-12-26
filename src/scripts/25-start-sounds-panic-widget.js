/* =====================================================================
   Start
   ===================================================================== */
/* =====================================================================
   Release 1.0 extras: start-up sound, shortcut sounds, panic keys, widget mode, auto start, your own font, converting files
   ===================================================================== */
const DESK2 = DESKTOP && DESKTOP.api >= 2 ? DESKTOP : null;   // the desktop app from installer 1.4 on (widget, auto start, panic keys, converting)
function pickFile(accept, cb){
  const i = Object.assign(document.createElement('input'), { type: 'file', accept, hidden: true });
  i.onchange = () => { const f = i.files && i.files[0]; i.remove(); if (f) cb(f); };
  document.body.appendChild(i); i.click();
}
const baseName = n => String(n || '').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 60) || 'Sound';

/* ---------- sounds: the start-up sound and a sound for each shortcut. Kept on this device (IndexedDB), not in the settings file ---------- */
const Snd = (() => {
  let ac = null; const bufs = new Map();
  const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } } if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); return ac; };
  function buffer(id){
    if (!bufs.has(id)) bufs.set(id, (async () => { const blob = await DB.get('kv', 'snd:' + id); const c = ctx(); if (!(blob instanceof Blob) || !c) return null; try { return await c.decodeAudioData(await blob.arrayBuffer()); } catch (e) { return null; } })());
    return bufs.get(id);
  }
  const KEY_MAX = 1.5;   // seconds: a key sound is cut off after this
  let busyUntil = 0;
  async function play(id, vol){
    if (!id || S.pmute) return;
    if (performance.now() < busyUntil) return;   // one at a time: pressing again while it plays does not start it over
    busyUntil = performance.now() + 3000;   // (held while it loads)
    const c = ctx(), b = c && await buffer(id); if (!b || S.pmute) { busyUntil = 0; return; }
    const len = Math.min(b.duration, KEY_MAX), v = Math.pow(clamp(vol, 0, 1), 2), at = c.currentTime;
    const src = c.createBufferSource(), g = c.createGain();
    g.gain.setValueAtTime(v, at); if (b.duration > KEY_MAX) { g.gain.setValueAtTime(v, at + len - .08); g.gain.linearRampToValueAtTime(0, at + len); }
    src.buffer = b; src.connect(g); g.connect(c.destination); src.start(at, 0, len);
    busyUntil = performance.now() + len * 1000 + 30; src.onended = () => { busyUntil = 0; };
  }
  async function check(file, maxMB){
    if (!file) throw 'No file';
    if (file.size > maxMB * 1048576) throw `That file is too big (${maxMB} MB at most)`;
    const c = ctx(); if (!c) throw "This device can't play sounds";
    let dur = 0; try { dur = (await c.decodeAudioData(await file.arrayBuffer())).duration; } catch (e) { throw "That file isn't a sound Wave can play"; }
    return { blob: new Blob([await file.arrayBuffer()], { type: file.type || 'audio/mpeg' }), dur };
  }
  async function add(file){
    const { blob } = await check(file, 10), id = uid();
    if (!await DB.put('kv', blob, 'snd:' + id)) throw "Couldn't save it — this device may be out of space";
    const meta = { id, name: baseName(file.name) }; S.settings.soundLib = [...(S.settings.soundLib || []), meta]; saveSettings(); return meta;
  }
  async function gc(){   // forget sounds no key uses any more
    const used = new Set(Object.values(S.settings.keySounds || {})), lib = S.settings.soundLib || [];
    for (const m of lib) if (!used.has(m.id)) { bufs.delete(m.id); await DB.del('kv', 'snd:' + m.id); }
    S.settings.soundLib = lib.filter(m => used.has(m.id)); saveSettings();
  }
  return { play, check, add, gc, ctx };
})();
const soundName = id => (S.settings.soundLib || []).find(m => m.id === id)?.name || '';
function keySound(action){ const id = (S.settings.keySounds || {})[action]; if (S.settings.keySoundsOn && id) Snd.play(id, S.settings.keySoundVol / 100); }

let bootSnd = null;
const BOOT_MAX = 10;   // seconds of the start-up sound that play
// how: false = Wave is opening, 'boot' = watching the start-up from Settings, true = the Play button next to the sound
async function playBootSound(how){
  if (!how && (!window.__waveFirstOpen || PHONE_BLOCK)) return;
  if (!S.settings.bootSound) return;
  const blob = await DB.get('kv', 'bootsnd'); if (!(blob instanceof Blob)) { if (!how) WaveBoot.release(); return; }
  stopBootSound();
  const vol = clamp(S.settings.bootVol / 100, 0, 1), a = new Audio(URL.createObjectURL(blob)); a.volume = vol; a.muted = !!S.pmute; bootSnd = a; paintBootPlay();
  try { await a.play(); } catch (e) { if (how === true) toast("Couldn't play it here"); stopBootSound(); WaveBoot.release(); return; }
  if (bootSnd !== a) return;
  if (how !== true && WaveBoot.playing) WaveBoot.holdFor(Math.max(0, Math.min(BOOT_MAX, isFinite(a.duration) ? a.duration : BOOT_MAX) - a.currentTime), !how);   // Wave opens when the sound ends
  const iv = setInterval(() => {
    if (bootSnd !== a) { clearInterval(iv); return; }
    if (a.ended || a.paused) { clearInterval(iv); stopBootSound(); return; }
    const left = BOOT_MAX - a.currentTime; if (left < .5) try { a.volume = Math.max(0, vol * left / .5); } catch (e) {}
    if (left <= 0) { clearInterval(iv); stopBootSound(); return; }
    if (!how && !WaveBoot.playing && (Player.isPlaying() || (Bus.video && Bus.video.now && Bus.video.now()))) { clearInterval(iv); stopBootSound(); }   // (Wave was started hidden and music began)
  }, 50);
}
function stopBootSound(){ const a = bootSnd; if (!a) return; bootSnd = null; try { a.pause(); URL.revokeObjectURL(a.src); } catch (e) {} paintBootPlay(); }
function paintBootPlay(){ $$('[data-act="bootPlay"]').forEach(b => { b.innerHTML = bootSnd ? ic('pause', 15) + 'Playing' : ic('play', 15) + 'Play'; b.classList.toggle('on', !!bootSnd); }); }
const fmtCut = t => { t = Math.max(0, +t || 0); return Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0'); };
// Wave is opening with "My own video": hand the video to the start-up screen
async function startBootVideo(){
  if (WaveBoot.kind !== 'wait') return;
  const cfg = S.settings.bootVideo, blob = await DB.get('kv', 'bootvid');
  if (!cfg || !(blob instanceof Blob)) return;   // the black hole plays instead
  const u = URL.createObjectURL(blob); WaveBoot.video(u, cfg); WaveBoot.onEnd(() => setTimeout(() => URL.revokeObjectURL(u), 1000));
}
// Settings → Start-up → Watch the start-up (a click ends it)
async function previewBoot(cfg, blob){
  const st = S.settings, vid = cfg || (st.bootOn && st.bootStyle === 'video' && st.bootVideo), k = !st.bootOn && !cfg ? 'plain' : vid ? 'video' : 'hole';
  WaveBoot.play(k, st, { preview: true, sound: st.bootSound ? st.bootSound.dur || BOOT_MAX : 0 });
  WaveBoot.onEnd(() => { if (bootSnd) stopBootSound(); });
  if (k === 'video') { const b = blob || await DB.get('kv', 'bootvid'); if (b instanceof Blob) { const u = URL.createObjectURL(b); WaveBoot.video(u, vid); WaveBoot.onEnd(() => setTimeout(() => URL.revokeObjectURL(u), 1000)); } }
  if (st.bootSound) playBootSound('boot');
}
/* the little video editor: pick up to 10 seconds, fill or fit the screen, with or without the video's sound */
async function bootVideoEditor(file){
  const old = S.settings.bootVideo, blob = file || await DB.get('kv', 'bootvid');
  if (!(blob instanceof Blob)) return toast('Upload a video first');
  const url = URL.createObjectURL(blob), cfg = { a: 0, b: 0, fit: 'cover', sound: true, vol: 100, ...(file ? {} : old || {}) };
  openModal(`<h3>Your start-up video</h3><p class="sub">Drag the edges of the box to choose the part that plays — as long as you like. Drag the box to move it.</p>
    <div class="ve-stage ${cfg.fit === 'cover' ? 'cover' : ''}" id="veStage"><video id="veV" playsinline preload="auto"></video><button class="ve-play" id="vePlay" aria-label="Play this part">${ic('play', 20)}</button></div>
    <div class="ve-tl" id="veTl"><div class="ve-thumbs" id="veTh"></div><div class="ve-dim" id="veDa"></div><div class="ve-dim" id="veDb"></div><div class="ve-sel" id="veSel"><i class="ve-h a" data-h="a"></i><i class="ve-h b" data-h="b"></i></div><div class="ve-ph" id="vePh"></div></div>
    <div class="ve-info" id="veInfo"></div>
    <div class="stack" style="padding:0 0 12px"><div class="top"><span>How it fits the screen</span></div><div class="seg"><button data-vfit="cover" class="${cfg.fit === 'cover' ? 'on' : ''}">Fill the screen</button><button data-vfit="contain" class="${cfg.fit !== 'cover' ? 'on' : ''}">Show all of it</button></div></div>
    <button class="item" id="veSnd" role="switch" aria-checked="${!!cfg.sound}"><span class="lbl">Play the video's own sound<small>Leave it off if you use a start-up sound</small></span><span class="tog${cfg.sound ? ' on' : ''}"></span></button>
    <div class="stack" id="veVolRow" style="padding:4px 0 12px" ${cfg.sound ? '' : 'hidden'}><div class="top"><span>Video sound volume</span></div><input type="range" id="veVol" min="0" max="100" value="${cfg.vol}" style="--p:${cfg.vol}%" aria-label="Video sound volume"></div>
    <div class="m-row"><button class="btn ghost" id="veCancel">Cancel</button><button class="btn ghost" id="vePrev">${ic('play', 15)}Watch it</button><button class="btn primary" id="veSave">Save</button></div>`);
  const v = $('#veV'), tl = $('#veTl'); let D = 0, playing = false, raf = 0, done = false;
  const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} setTimeout(() => URL.revokeObjectURL(url), 1500); };
  const paint = () => {
    if (!D) return; const pa = cfg.a / D * 100, pb = cfg.b / D * 100;
    $('#veSel').style.left = pa + '%'; $('#veSel').style.width = (pb - pa) + '%'; $('#veDa').style.cssText = `left:0;width:${pa}%`; $('#veDb').style.cssText = `left:${pb}%;right:0`;
    $('#vePh').style.left = (v.currentTime / D * 100) + '%';
    $('#veInfo').innerHTML = `<span>From <b>${fmtCut(cfg.a)}</b> to <b>${fmtCut(cfg.b)}</b></span><span><b>${(cfg.b - cfg.a).toFixed(1)}</b> seconds</span>`;
  };
  v.muted = !cfg.sound; v.volume = cfg.vol / 100; v.src = url;
  v.onloadedmetadata = () => {
    D = v.duration || 0; if (!isFinite(D) || D <= 0) { toast("That video can't be played here"); closeModal(); finish(); return; }
    if (!(cfg.b > cfg.a) || cfg.b > D) { cfg.a = Math.min(cfg.a || 0, Math.max(0, D - .5)); cfg.b = D; }   // starts with the whole video
    try { v.currentTime = cfg.a; } catch (e) {} paint(); thumbs();
  };
  async function thumbs(){   // a strip of little pictures from the video
    const t = document.createElement('video'), n = 10, out = $('#veTh'); t.muted = true; t.preload = 'auto'; t.src = url;
    await new Promise(r => { t.onloadeddata = r; t.onerror = r; setTimeout(r, 4000); });
    for (let i = 0; i < n && !done; i++) {
      await new Promise(r => { t.onseeked = r; setTimeout(r, 1500); try { t.currentTime = D * (i + .5) / n; } catch (e) { r(); } });
      try { const c = document.createElement('canvas'); c.width = 96; c.height = 54; c.getContext('2d').drawImage(t, 0, 0, 96, 54); const img = new Image(); img.src = c.toDataURL('image/jpeg', .6); img.alt = ''; out.appendChild(img); } catch (e) { break; }
    }
    t.removeAttribute('src'); t.load();
  }
  const stopPlay = () => { playing = false; v.pause(); cancelAnimationFrame(raf); $('#vePlay').innerHTML = ic('play', 20); paint(); };
  const loop = () => { if (!playing) return; if (v.currentTime >= cfg.b || v.ended) { stopPlay(); try { v.currentTime = cfg.a; } catch (e) {} return; } paint(); raf = requestAnimationFrame(loop); };
  $('#vePlay').onclick = () => { if (playing) return stopPlay(); if (v.currentTime < cfg.a || v.currentTime >= cfg.b - .05) try { v.currentTime = cfg.a; } catch (e) {} v.play().then(() => { playing = true; $('#vePlay').innerHTML = ic('pause', 20); loop(); }).catch(() => {}); };
  // dragging the edges or the whole box
  let drag = null;
  tl.addEventListener('pointerdown', e => {
    if (!D) return; const r = tl.getBoundingClientRect(), t = (e.clientX - r.left) / r.width * D, h = e.target.closest('[data-h]');
    drag = h ? { h: h.dataset.h } : e.target.closest('#veSel') ? { h: 'move', off: t - cfg.a, len: cfg.b - cfg.a } : null;
    if (!drag) { const len = cfg.b - cfg.a; cfg.a = clamp(t - len / 2, 0, D - len); cfg.b = cfg.a + len; drag = { h: 'move', off: t - cfg.a, len }; }
    stopPlay(); tl.setPointerCapture(e.pointerId); move(e); e.preventDefault();
  });
  const move = e => {
    if (!drag) return; const r = tl.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width * D, 0, D), MIN = Math.min(.5, D);
    if (drag.h === 'a') cfg.a = clamp(t, 0, cfg.b - MIN);
    else if (drag.h === 'b') cfg.b = clamp(t, cfg.a + MIN, D);
    else { cfg.a = clamp(t - drag.off, 0, D - drag.len); cfg.b = cfg.a + drag.len; }
    try { v.currentTime = drag.h === 'b' ? cfg.b : cfg.a; } catch (er) {} paint();
  };
  tl.addEventListener('pointermove', move);
  tl.addEventListener('pointerup', () => { drag = null; });
  $$('[data-vfit]').forEach(b => b.onclick = () => { cfg.fit = b.dataset.vfit; $$('[data-vfit]').forEach(x => x.classList.toggle('on', x === b)); $('#veStage').classList.toggle('cover', cfg.fit === 'cover'); });
  $('#veSnd').onclick = () => { cfg.sound = !cfg.sound; $('#veSnd .tog').classList.toggle('on', cfg.sound); $('#veSnd').setAttribute('aria-checked', cfg.sound); $('#veVolRow').hidden = !cfg.sound; v.muted = !cfg.sound; };
  $('#veVol').oninput = e => { cfg.vol = +e.target.value; e.target.style.setProperty('--p', cfg.vol + '%'); v.volume = cfg.vol / 100; };
  $('#vePrev').onclick = () => { stopPlay(); previewBoot({ ...cfg, dur: cfg.b - cfg.a }, blob); };
  $('#veCancel').onclick = () => { closeModal(); finish(); };
  $('#veSave').onclick = async () => {
    if (!D) return;
    if (file && !await DB.put('kv', new Blob([blob], { type: blob.type || 'video/mp4' }), 'bootvid')) return toast("Couldn't save it — this device may be out of space");
    S.settings.bootVideo = { name: file ? baseName(file.name) : (old && old.name) || 'Video', a: Math.round(cfg.a * 10) / 10, b: Math.round(cfg.b * 10) / 10, fit: cfg.fit, sound: !!cfg.sound, vol: cfg.vol };
    S.settings.bootStyle = 'video'; S.settings.bootOn = true; saveSettings(); closeModal(); finish(); rerenderKeepScroll(); toast('Your start-up video is saved');
  };
}

/* ---------- your own font file ---------- */
const MYFONT = 'WaveMyFont';
async function loadMyFont(blob){
  try { const ff = new FontFace(MYFONT, await blob.arrayBuffer()); await ff.load(); [...document.fonts].filter(f => f.family === MYFONT || f.family === `"${MYFONT}"`).forEach(f => document.fonts.delete(f)); document.fonts.add(ff); return true; } catch (e) { return false; }
}
async function restoreMyFont(){ if (!S.settings.myFont) return; const b = await DB.get('kv', 'myfont'); if (b instanceof Blob) await loadMyFont(b); }

/* ---------- panic: one key hides Wave (and pauses it); the same key brings it back. Panic mute silences everything ---------- */
const Panic = { on: false, was: null };
async function doPanic(){
  if (!Panic.on) {
    Panic.was = { music: Player.isPlaying(), video: !!(Bus.video && Bus.video.now && Bus.video.now()) };
    Panic.on = true;
    if (Panic.was.music) Player.pause(); if (Bus.video) Bus.video.pause(); stopBootSound(true); WaveBoot.stop(true); closeModal();
    if (DESK2) { try { await DESK2.panic(true); } catch (e) {} } else $('#panicCover').hidden = false;
  } else {
    Panic.on = false;
    if (DESK2) { try { await DESK2.panic(false); } catch (e) {} }
    $('#panicCover').hidden = true;
    if (S.settings.panicResume && Panic.was) { if (Panic.was.music) Player.play(); else if (Panic.was.video && Bus.video) Bus.video.play(); }
  }
}
function setPanicMute(on){
  S.pmute = !!on; document.body.classList.toggle('pmuted', S.pmute);
  Player.applyAudio(); Bus.pmute = S.pmute; if (Bus.video && Bus.video.applyVol) Bus.video.applyVol();
  if (bootSnd) bootSnd.muted = S.pmute;
  toast(S.pmute ? 'Everything is muted — press the key again for sound' : 'Sound is back on', 1600);
}

/* ---------- widget mode (desktop app): a small player that floats on the desktop ---------- */
const Widget = (() => {
  const W = DESK2 && DESK2.widget; let on = false, iv = 0, lastKey = '';
  const off = { available: false, get on(){ return false; }, toggle(){ toast(DESKTOP ? 'Widget mode needs the newest Wave computer app — download it from the Wave website' : 'Widget mode is in the Wave computer app'); }, hideShow(){}, sync(){} };
  if (!W) return off;
  const theme = () => { const st = S.settings, cs = getComputedStyle(document.documentElement); return { accent: st.accent, accent2: st.accent2, on: cs.getPropertyValue('--on-accent').trim(), btn: /^#[0-9a-f]{6}$/i.test(st.btnColor || '') ? st.btnColor : '', onBtn: cs.getPropertyValue('--on-btn').trim(), text: cs.getPropertyValue('--text').trim(), font: cs.getPropertyValue('--font').trim(), bg: oledOn(st) ? '#000000' : st.bgColor, alpha: (st.widgetAlpha ?? 92) / 100, cursor: curCss }; };
  const order = () => (Player.order || []).slice(0, 400);
  function full(){
    const m = Player.cur(), p = Player.pos();
    return { kind: 'full', theme: theme(), shuffle: !!S.settings.shuffle, repeat: S.settings.repeat, has: !!m, title: m ? m.title : '', artist: m ? m.artist : '', art: m && m.icon || null, initial: m ? initial(m.title) : '', playing: Player.isPlaying(), t: p.t, d: p.d, vol: S.settings.volume, volMax: Math.min(Player.volMax(), Math.max(S.settings.volume, Loud.cap(), 100)), cur: m ? m.id : null,
      list: order().map(mediaById).filter(Boolean).map(x => ({ id: x.id, t: x.title, a: x.artist })), playlists: sortedPls().map(pl => ({ id: pl.id, n: pl.name, c: pl.songs.length })) };
  }
  const keyOf = () => { const m = Player.cur(), o = order(), st = S.settings; return [m && m.id, o.length, o[0], o[o.length - 1], S.playlists.map(p => p.id + p.songs.length + p.name).join(), st.accent, st.accent2, st.btnColor, st.bgColor, st.oled, Player.volMax(), Loud.cap(), st.widgetAlpha, st.font, st.shuffle, st.repeat, st.myFont && st.myFont.name, curCss && curCss.url.length, curCss && curCss.x, m && m.title, m && m.artist, m && m.icon && m.icon.length].join('|'); };
  function send(){ if (!on) return; const k = keyOf(); if (k !== lastKey) { lastKey = k; W.state(full()); } else { const p = Player.pos(); W.state({ kind: 'tick', playing: Player.isPlaying(), t: p.t, d: p.d, vol: S.settings.volume, shuffle: !!S.settings.shuffle, repeat: S.settings.repeat }); } }
  W.onMode(v => { on = !!v; lastKey = ''; clearInterval(iv); if (on) { send(); iv = setInterval(send, 500); } paintWidgetBtns(); });
  W.onCmd(c => {
    if (!c) return;
    switch (c.c) {
      case 'hello': lastKey = ''; break;
      case 'toggle': if (Player.cur()) Player.toggle(); else { const pl = sortedPls().find(q => q.songs.some(id => mediaById(id))); if (pl) Player.start(pl.songs, { type: 'playlist', id: pl.id }); else toast('Make a playlist first'); } break;   // nothing loaded yet: start your first playlist
      case 'next': if (Player.cur()) Player.next(); break;
      case 'prev': if (Player.cur()) Player.prev(); break;
      case 'seek': { const p = Player.pos(); if (p.d && isFinite(+c.v)) Player.seekTo(clamp(+c.v, 0, 1) * p.d); break; }
      case 'play': { const src = Player.src; if (!src) break; const ids = src.type === 'setlist' ? Setlist.ids() : (plById(src.id)?.songs || []); if (Player.cur()?.id === c.v) Player.toggle(); else if (ids.includes(c.v)) Player.start(ids, src, c.v); break; }
      case 'playPl': { const pl = plById(c.v); if (pl && pl.songs.length) Player.start(pl.songs, { type: 'playlist', id: pl.id }); else toast('That playlist is empty'); break; }
      case 'vol': Player.setVolume(Math.min(S.settings.volume + (+c.v || 0), Math.max(S.settings.volume, Loud.cap()))); break;
      case 'volSet': if (isFinite(+c.v)) Player.setVolume(Math.min(Math.round(+c.v), Math.max(S.settings.volume, Loud.cap()))); break;
      case 'shuffle': Player.toggleShuffle(); break;
      case 'repeat': Player.cycleRepeat(); break;
      case 'key': handleCombo(String(c.v || '')); break;
    }
    setTimeout(send, 150);
  });
  return {
    available: true, get on(){ return on; },
    async toggle(){ try { if (on) await W.close(); else await W.open(); } catch (e) {} },
    async hideShow(){ let r = null; try { r = await W.visible(); } catch (e) {} if (r === null && !Panic.on) toast('Widget mode is off — turn it on first'); },
    sync(){ lastKey = ''; send(); try { W.options({ top: S.settings.widgetTop !== false, place: S.settings.widgetPlace === 'top' ? 'top' : 'free' }); } catch (e) {} }
  };
})();
function paintWidgetBtns(){ $$('[data-act="widgetOn"]').forEach(b => { b.hidden = !Widget.available; }); }

