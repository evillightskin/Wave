/* ---------- song rows + icons ---------- */
const songIcon = (m, cls = 'qicon') => `<div class="${cls}${m.icon ? '' : ' plain'}" style="background:${m.icon ? 'none' : grad(m.title + m.artist)}">${m.icon ? `<img src="${m.icon}" alt="">` : esc(initial(m.title))}<div class="eqm"><i></i><i></i><i></i></div></div>`;
function plIcon(p, cls = 'picon'){
  if (p.icon) { const u = plIconURL(p); return `<div class="${cls}">${(p.iconType || '').startsWith('video/') ? `<video src="${u}" autoplay muted loop playsinline></video>` : `<img src="${u}" alt="">`}</div>`; }
  if (typeof p.iconData === 'string') return `<div class="${cls}"><img src="${p.iconData}" alt=""></div>`;
  return `<div class="plain ${cls}" style="background:${grad(p.name)}">${ic('music', 36)}</div>`;   // ('plain' first: some callers slip an id in after the class)
}
function songRow(m, ctx){
  const playable = canPlay(m.type, m.ext), isCur = Player.cur()?.id === m.id, on = isCur && Player.isPlaying();
  const badge = ctx === 'queue' ? (playable ? `<span class="badge">${esc((m.ext || 'file').toUpperCase())}${m.kind === 'video' ? ' · audio only' : ''}</span>` : `<span class="badge warn" title="This device's browser may not support ${esc((m.ext || '').toUpperCase())} files">May not play here</span>`) : '';
  const btns = ctx === 'queue'
    ? `${Fav.btn(m)}<button class="iconbtn" data-s="edit" title="Edit">${ic('edit', 18)}</button><button class="iconbtn" data-s="addpl" title="Add to playlist">${ic('plus', 19)}</button><button class="iconbtn del" data-s="del" title="Remove from queue">${ic('x', 18)}</button>`
    : `<button class="iconbtn pnx" data-s="next" title="Play next" aria-label="Play ${esc(m.title)} next">${ic('playnext', 18)}</button>${Fav.btn(m)}<button class="iconbtn" data-s="edit" title="Edit">${ic('edit', 18)}</button><button class="iconbtn" data-s="addpl" title="Add to another playlist">${ic('plus', 19)}</button><button class="iconbtn del" data-s="rmpl" title="Remove from playlist">${ic('x', 18)}</button>`;
  return `<div class="song${isCur ? ' playing' : ''}" data-mid="${m.id}" data-ctx="${ctx}">
    ${ctx === 'pl' ? `<span class="grip" data-drag title="Drag to reorder">${ic('grip', 16)}</span><button class="rowplay" data-s="play" data-icon="${on ? 'pause' : 'play'}" title="${on ? 'Pause' : 'Play'}">${ic(on ? 'pause' : 'play', 15)}</button>` : ''}
    ${songIcon(m)}
    <div class="meta"><div class="t">${esc(m.title)}</div><div class="r">${esc(m.artist)}</div></div>
    <div class="qinfo">${badge}${m.trim ? '<span class="badge">Trimmed</span>' : ''}<span class="dur">${fmtDur(effLen(m))}</span></div>
    <div class="qbtns">${btns}</div></div>`;
}
// how long a song plays once its trim is taken into account
function effLen(m){
  const d = m?.duration || 0, t = m?.trim; if (!t || !d) return d;
  const end = t.b > 0 ? Math.min(d, t.b) : d, a = t.a || 0; let len = end - a;
  for (const c of cutsOf(t)) len -= Math.max(0, Math.min(c[1], end) - Math.max(c[0], a));
  return Math.max(0, len);
}
function cutsOf(t){ return !t ? [] : Array.isArray(t.x) ? t.x : t.c ? [t.c] : []; }
document.addEventListener('click', e => {
  const row = e.target.closest('.song[data-mid]'); if (!row || !$('#app').contains(row)) return;
  if (e.target.closest('[data-drag]') || performance.now() - (window.__rowDragAt || -1e9) < 500) return;
  const id = row.dataset.mid, ctx = row.dataset.ctx, m = mediaById(id); if (!m) return;
  if (ctx === 'set' || ctx === 'pick') return;   // Setlist mode handles its own rows
  const b = e.target.closest('[data-s]');
  const isCur = Player.cur()?.id === id;
  if (ctx === 'pl' && b && b.dataset.s === 'next') { playNextFrom(m, S.openPl); return; }
  if (ctx === 'pl' && (!b || b.dataset.s === 'play')) {
    const p = plById(S.openPl); if (!p) return;
    if (isCur && Player.src?.id === p.id) { if (b) Player.toggle(); else Player.openBig(); }
    else Player.start(p.songs, { type: 'playlist', id: p.id }, id);
    return;
  }
  if (!b) return;
  const a = b.dataset.s;
  if (a === 'pv') Preview.toggle(id);
  else if (a === 'edit') openEditSong(m, ctx === 'pl' ? S.openPl : null);
  else if (a === 'addpl') choosePlaylist([id], ctx === 'queue');
  else if (a === 'del') removeFromQueue([id]);
  else if (a === 'rmpl') removeFromPlaylist(S.openPl, id);
});

/* ---------- build 51: small players and helpers ---------- */
// A PIN in front of Wave on this device. It keeps people out of the app; it is not encryption.
const Lock = (() => {
  let el = null, buf = '', awayAt = 0, pass = false, busy = false, tick = 0;
  const st = () => S.settings, has = () => !!st().lockHash;
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function hash(pin, salt){
    try { if (window.crypto && crypto.subtle) { const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(String(pin)), 'PBKDF2', false, ['deriveBits']); return 'p1:' + hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: e.encode('wave-lock:' + salt), iterations: 90000, hash: 'SHA-256' }, k, 256)); } } catch (e) {}
    let a = 0x9e3779b9, b = 0x85ebca6b, c = 0xc2b2ae35, d = 0x27d4eb2f; const s = 'wave-lock:' + salt + ':' + pin;   // (no Web Crypto here: a slower hand-made mix)
    for (let r = 0; r < 4000; r++) for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i) + r; a = Math.imul(a ^ ch, 0x85ebca6b); b = Math.imul(b ^ a, 0xc2b2ae35); c = Math.imul(c ^ b, 0x27d4eb2f); d = Math.imul(d ^ c, 0x165667b1); a ^= d >>> 13; b ^= a >>> 11; c ^= b >>> 15; d ^= c >>> 9; }
    return 'j1:' + [a, b, c, d].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  async function check(pin){ const s = st(); if (!s.lockHash) return true; const want = String(s.lockHash); let got = await hash(pin, s.lockSalt || ''); if (got.slice(0, 2) !== want.slice(0, 2)) return false; return got === want; }
  const tries = () => store.get('lockTry') || { n: 0, until: 0 };
  const waitLeft = () => Math.max(0, Math.ceil((tries().until - Date.now()) / 1000));
  function paint(msg, bad){
    if (!el) return; const n = st().lockLen || 4, w = waitLeft();
    const dots = el.querySelector('#lkDots'); if (dots) dots.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < buf.length ? 'on' : ''}"></i>`).join('');
    const inp = el.querySelector('#lkIn'), go = el.querySelector('[data-lk="go"]'); if (inp) inp.disabled = !!w; if (go) go.disabled = !!w;
    const e = el.querySelector('#lkErr'); e.textContent = w ? `Too many wrong tries. Try again in ${w} second${w === 1 ? '' : 's'}.` : (msg || ''); e.classList.toggle('bad', !!(bad || w)); el.classList.toggle('wait', !!w);
    clearTimeout(tick); if (w) tick = setTimeout(() => paint(), 1000);
  }
  const kind = () => st().lockKind === 'text' ? 'text' : 'pin';   // "pin": numbers only, typed on the number pad · "text": letters, numbers or both, typed into a box
  const wrong = () => { const t = tries(); t.n++; if (t.n >= 5) t.until = Date.now() + Math.min(300, 30 * Math.pow(2, t.n - 5)) * 1000; store.set('lockTry', t); buf = ''; el.querySelector('.lk-box').classList.remove('shake'); void el.offsetWidth; el.querySelector('.lk-box').classList.add('shake'); };
  async function submit(){   // (a password: checked when you press Unlock or Enter)
    if (!el || busy || waitLeft()) return; const inp = el.querySelector('#lkIn'); if (!inp || !inp.value) return;
    busy = true; const ok = await check(inp.value); busy = false; if (!el) return;
    if (ok) { store.del('lockTry'); return hide(); }
    wrong(); inp.value = ''; paint('That password is not right', true); try { inp.focus(); } catch (e) {}
  }
  async function press(k){
    if (!el || busy || waitLeft()) return; const n = st().lockLen || 4;
    if (k === 'del') { buf = buf.slice(0, -1); return paint(); }
    if (!/^\d$/.test(k) || buf.length >= n) return; buf += k; paint();
    if (buf.length < n) return; busy = true; const ok = await check(buf); busy = false;
    if (ok) { store.del('lockTry'); return hide(); }
    wrong(); paint('That PIN is not right', true);
  }
  function show(){
    if (!has() || el || DEMO) return false; buf = '';
    el = document.createElement('div'); el.id = 'lock'; el.className = 'lock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Wave is locked');
    el.innerHTML = kind() === 'text' ? `<div class="lk-box lk-text"><div class="lk-ic">${ic('lock', 30)}</div><h2>Wave is locked</h2><p class="lk-t">Enter your password</p>
      <input class="field lk-in" id="lkIn" type="password" maxlength="16" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your password"><p class="lk-err" id="lkErr" aria-live="polite"></p>
      <div class="lk-btns"><button type="button" class="btn ghost" data-lk="forgot">Forgot?</button><button type="button" class="btn primary" data-lk="go">Unlock</button></div></div>` : `<div class="lk-box"><div class="lk-ic">${ic('lock', 30)}</div><h2>Wave is locked</h2><p class="lk-t">Enter your PIN</p><div class="lk-dots" id="lkDots"></div><p class="lk-err" id="lkErr" aria-live="polite"></p>
      <div class="lk-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" data-lk="${d}">${d}</button>`).join('')}<button type="button" class="lk-sm" data-lk="forgot">Forgot?</button><button type="button" data-lk="0">0</button><button type="button" class="lk-sm" data-lk="del" aria-label="Delete">${ic('back', 20)}</button></div></div>`;
    document.body.appendChild(el); document.documentElement.classList.add('locked');
    try { closeModal(); Assist.close(); } catch (e) {}
    el.addEventListener('click', e => { const b = e.target.closest('[data-lk]'); if (!b) return; if (b.dataset.lk === 'forgot') return forgot(); if (b.dataset.lk === 'go') return submit(); press(b.dataset.lk); });
    paint(); if (kind() === 'text') setTimeout(() => { try { el && el.querySelector('#lkIn').focus(); } catch (e) {} }, 60); return true;
  }
  function hide(){ if (!el) return; const x = el; el = null; freshAt = Date.now(); clearTimeout(tick); document.documentElement.classList.remove('locked'); x.classList.add('out'); setTimeout(() => x.remove(), 260); }
  function forgot(){
    const acc = (() => { try { return curAcc() || {}; } catch (e) { return {}; } })(), guest = !!acc.guest && !acc.online;
    const box = el.querySelector('.lk-box'), was = box.innerHTML;
    box.innerHTML = `<div class="lk-ic">${ic('lock', 30)}</div><h2>Forgot it?</h2><p class="lk-help">${guest ? 'A guest profile has no account password, so Wave has no way to check that it is you: the lock cannot be reset. You can log out and use another profile; this one stays on the device, still locked.' : 'Log out, then sign in again with your username and your account password. Signing in that way opens Wave without the lock that one time, so you can set a new one in Settings → App lock.'}</p><div class="lk-btns"><button type="button" class="btn ghost" data-lkf="back">Back</button><button type="button" class="btn primary" data-lkf="out">Log out</button></div>`;
    box.onclick = e => { const b = e.target.closest('[data-lkf]'); if (!b) return; box.onclick = null; if (b.dataset.lkf === 'back') { box.innerHTML = was; paint(); try { const i = box.querySelector('#lkIn'); if (i) { i.value = ''; i.focus(); } } catch (er) {} } else { hide(); try { logout(); } catch (er) {} } };
  }
  // when Wave opens (enterApp): ask, unless they have just signed in with their password
  function gate(){ if (pass) { pass = false; return false; } return show(); }
  function setup(){
    const on = has();
    openModal(`<h3>${on ? 'Change your PIN or password' : 'Set a PIN or password'}</h3><p class="sub">4 to 16 characters: numbers, letters, or both. Capital and small letters count as different. ${(() => { try { const a = curAcc() || {}; return a.guest && !a.online ? 'You are on a guest profile: there is no account password to fall back on, so if you forget this it cannot be reset.' : 'If you forget it, logging out and signing in again with your account password lets you set a new one.'; } catch (e) { return ''; } })()}</p>
      ${on ? `<label class="lk-f"><span>The one you use now</span><input class="field" type="password" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" id="lkOld"></label>` : ''}
      <label class="lk-f"><span>New PIN or password</span><input class="field" type="password" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" id="lkNew"></label>
      <label class="lk-f"><span>Once more</span><input class="field" type="password" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" id="lkNew2"></label>
      <p class="hint bad" id="lkSetErr"></p><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="lkSave">Save</button></div>`);
    const err = m => { $('#lkSetErr').textContent = m; };
    $('#modal').querySelectorAll('input').forEach(i => i.addEventListener('input', () => { i.value = i.value.replace(/\s/g, '').slice(0, 16); err(''); }));
    $('#lkSave').onclick = async () => { const a = $('#lkNew').value, b = $('#lkNew2').value;
      if (on && !(await check(($('#lkOld') || {}).value || ''))) return err('The one you use now is not right.');
      if (!/^\S{4,16}$/.test(a)) return err('Use 4 to 16 numbers or letters, with no spaces.'); if (a !== b) return err('The two new ones are not the same.');
      const salt = hex(crypto.getRandomValues(new Uint8Array(12))), pin = /^\d{4,8}$/.test(a); S.settings.lockSalt = salt; S.settings.lockHash = await hash(a, salt); S.settings.lockLen = a.length; S.settings.lockKind = pin ? 'pin' : 'text'; saveSettings(); store.del('lockTry'); closeModal(); try { rerenderKeepScroll(); } catch (e) {} toast(pin ? 'Wave is locked with your PIN from now on' : 'Wave is locked with your password from now on', 2800); };
    setTimeout(() => { try { (on ? $('#lkOld') : $('#lkNew')).focus(); } catch (e) {} }, 80);
  }
  function off(){
    if (!has()) return;
    openModal(`<h3>Turn off the lock</h3><p class="sub">Type your PIN or password to turn the lock off.</p><label class="lk-f"><span>Your PIN or password</span><input class="field" type="password" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" id="lkOld"></label><p class="hint bad" id="lkSetErr"></p><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="lkSave">Turn off</button></div>`);
    $('#lkOld').addEventListener('input', e => { e.target.value = e.target.value.replace(/\s/g, '').slice(0, 16); $('#lkSetErr').textContent = ''; });
    $('#lkSave').onclick = async () => { if (!(await check($('#lkOld').value))) { $('#lkSetErr').textContent = 'That is not right.'; return; } S.settings.lockHash = ''; S.settings.lockSalt = ''; S.settings.lockLen = 0; S.settings.lockKind = ''; saveSettings(); closeModal(); try { rerenderKeepScroll(); } catch (e) {} toast('The lock is off'); };
    setTimeout(() => { try { $('#lkOld').focus(); } catch (e) {} }, 80);
  }
  // typing the PIN on a keyboard; nothing else in Wave reacts to keys while it is locked
  addEventListener('keydown', e => { if (!el) return; e.stopImmediatePropagation(); if (e.key === 'Tab') return; if (e.target && e.target.id === 'lkIn') { if (e.key === 'Enter') { e.preventDefault(); submit(); } return; }   // (typing a password: the keys go to its box)
    if (el.querySelector('#lkIn')) { if (!e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault(); return; } if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key); } else if (e.key === 'Backspace') { e.preventDefault(); press('del'); } else if (!e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault(); }, true);
  // locking by itself: when Wave has not been used (no click, tap or key) for the time chosen in Settings → App lock
  const customMin = () => clamp(Math.round(+st().lockAfterMin) || 30, 1, 720), idleMin = () => { const v = st().lockAfter; return v === 'custom' ? customMin() : Math.max(0, +v || 0); };
  let freshAt = Date.now();   // (when Wave was opened or last unlocked: the count starts there, not at a click from long ago)
  function idleCheck(){ try { const m = idleMin(); if (!(m > 0) || !has() || !S.user || el || DEMO) return false; if (Date.now() - Math.max(lastInputAt, freshAt) >= m * 60000) return show(); } catch (e) {} return false; }
  setInterval(idleCheck, 15000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') idleCheck(); });
  document.addEventListener('change', e => { if (!e.target || e.target.id !== 'lockMinIn') return; const v = clamp(Math.round(+e.target.value) || 30, 1, 720); e.target.value = v; S.settings.lockAfterMin = v; saveSettings(); toast(`Wave locks after ${v === 1 ? '1 minute' : v + ' minutes'} without being used`); });
  return { idleCheck, get idleMin(){ return idleMin(); }, get customMin(){ return customMin(); }, show, hide, gate, setup, off, check, hash, press, submit, get kind(){ return kind(); }, get on(){ return !!el; }, get has(){ return has(); }, passOnce(){ pass = true; } };
})();
// where you stopped in each playlist (for "Resume each playlist")
const PlPos = (() => {
  let map = null, user = '', dirty = false;
  const key = () => 'plpos.' + S.user;
  async function boot(){ user = S.user; map = {}; try { map = (await DB.get('kv', key())) || {}; } catch (e) { map = {}; } }
  const get = id => (map && user === S.user && map[id]) || null;
  function note(){ try { if (!map || user !== S.user || !Player.isPlaying()) return; const src = Player.src, m = Player.cur(); if (!m || !src || src.type !== 'playlist') return; map[src.id] = { id: m.id, t: Math.round(Player.pos().t) }; dirty = true; } catch (e) {} }
  async function flush(){ if (!dirty || !map || DEMO) return; dirty = false; try { await DB.put('kv', map, key()); } catch (e) {} }
  setInterval(() => { note(); }, 2000); setInterval(flush, 8000); addEventListener('pagehide', () => { note(); flush(); }); document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') { note(); flush(); } });
  return { boot, get, note, flush, get map(){ return map; } };
})();
// "Skip silent parts": Wave listens through a song once (in the background), remembers where it is silent, and jumps over those parts
const Quiet = (() => {
  const busy = new Set(), TH = .011, MIN = 1.8, PAD = .3, VER = 2;   // (TH: quieter than about −39 dB counts as silence — hiss and room tone included, not only pure digital silence)
  function ranges(buf){
    const sr = buf.sampleRate, n = buf.length, win = Math.max(1, Math.round(sr * .05)), chs = []; for (let c = 0; c < buf.numberOfChannels; c++) chs.push(buf.getChannelData(c));
    const out = []; let from = -1;
    for (let i = 0; i < n; i += win) { let pk = 0; const e = Math.min(n, i + win); for (const ch of chs) for (let j = i; j < e; j += 2) { const v = ch[j] < 0 ? -ch[j] : ch[j]; if (v > pk) pk = v; }
      if (pk < TH) { if (from < 0) from = i; } else if (from >= 0) { out.push([from / sr, i / sr]); from = -1; } }
    if (from >= 0) out.push([from / sr, n / sr]);
    const d = n / sr;
    return out.filter(([a, b]) => (a < .05 ? b - a >= .6 : b >= d - .05 ? b - a >= 1 : b - a >= MIN)).map(([a, b]) => [+a.toFixed(2), +b.toFixed(2)]);
  }
  let line = Promise.resolve();   // (one file at a time: listening through a big video needs room)
  function scan(m){
    if (!m || busy.has(m.id) || (m.sil && m.silV === VER)) return; if (!m.blob || m.blob.size > (isIOS ? 80e6 : 400e6) || (m.duration || 0) > 2400) { m.sil = []; m.silV = VER; return; }   // (an iPhone has far less room to listen through a file in: bigger videos are left alone there)   // (build 66: up to 400 MB — big music videos were never listened through, so nothing in them was skipped)
    busy.add(m.id); line = line.then(() => scan1(m)).catch(() => {}).then(() => { busy.delete(m.id); }); return line;
  }
  async function scan1(m){
    try { const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext; const ctx = new AC(1, 2, 11025); const ab = await m.blob.arrayBuffer();
      const buf = await new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
      m.sil = ranges(buf); m.silV = VER; m.silD = +buf.duration.toFixed(2); if (!DEMO) { try { await DB.put('media', m); } catch (e) {} } }
    catch (e) { m.sil = []; m.silV = VER; }
  }
  // where to jump to from time t (a number), 'next' when only silence is left, or 0 to keep playing
  function jump(m, t, d){
    if (!m) return 0; if (!m.sil || m.silV !== VER) { scan(m); return 0; }
    for (const [a, b] of m.sil) { if (t < a + (a < .05 ? 0 : PAD) || t >= b - PAD - .05) continue;
      if (b >= (m.silD || d) - .1 || b >= d - .1) return 'next';
      return +(b - PAD).toFixed(2); }
    return 0;
  }
  // listened to ahead of time: the song that is playing and the one after it, so a silent start is skipped the very first time too
  function ahead(){ try { if (!S.settings.skipSilence) return; const c = Player.cur(); if (c) scan(c); const nx = Player.peekNext && Player.peekNext(); if (nx) setTimeout(() => scan(nx), 600); } catch (e) {} }
  return { scan, jump, ranges, ahead };
})();
// 30 seconds of a song from your queue, on its own small player (the song that is playing waits, then carries on)
const Preview = (() => {
  let a = null, id = '', t = 0, was = false, url = '';
  const LEN = 30;
  function mark(p){ document.querySelectorAll('.song .pv').forEach(b => { const on = !!a && b.closest('.song')?.dataset.mid === id; b.classList.toggle('on', on); b.innerHTML = ic(on ? 'pause' : 'play', 15); b.title = on ? 'Stop the preview' : 'Hear 30 seconds'; if (on && p != null) b.style.setProperty('--pp', p.toFixed(1)); else b.style.removeProperty('--pp'); }); }
  function stop(resume){ clearInterval(t); t = 0; const x = a; a = null; id = ''; mark(); if (!x) return;
    let v = x.volume; const f = setInterval(() => { v -= .1; if (v <= 0) { clearInterval(f); try { x.pause(); x.removeAttribute('src'); try { x.load(); } catch (e) {} URL.revokeObjectURL(x._u); } catch (e) {} } else x.volume = v; }, 35);   /* (its own address: "url" already belongs to the next preview) */
    if (resume !== false && was) { was = false; setTimeout(() => { try { if (!Player.isPlaying() && !a) Player.play(); } catch (e) {} }, 380); } else was = false; }
  function toggle(mid){
    if (a && id === mid) return stop(true);
    const keep = was; if (a) { was = false; stop(false); } const m = mediaById(mid); if (!m || !m.blob) return;
    try { was = keep || Player.isPlaying(); if (Player.isPlaying()) Player.pause(); } catch (e) {}
    try { url = URL.createObjectURL(m.blob); const x = new Audio(url); x._u = url; x.volume = 0; a = x; id = mid; const vol = Math.min(1, (S.settings.volume || 100) / 100) * .9, t0 = Date.now(); let v = 0;
      x.addEventListener('loadedmetadata', () => { try { const d = x.duration || m.duration || 0; x.currentTime = d > 75 ? Math.min(d * .3, d - LEN - 2) : 0; } catch (e) {} });
      x.play().catch(() => { if (a === x) stop(true); });
      t = setInterval(() => { if (a !== x) return; const p = (Date.now() - t0) / 1000 / LEN; v = Math.min(vol, v + vol / 8); x.volume = p > .95 ? Math.max(0, vol * (1 - p) / .05) : v; mark(Math.min(100, p * 100));
        let main = false; try { main = Player.isPlaying(); } catch (e) {} if (main) { was = false; return stop(false); }   // (you pressed play on something: the preview steps aside)
        if (p >= 1 || x.ended) stop(true); }, 120);
      mark(0);
    } catch (e) { stop(false); }
  }
  return { toggle, stop, get on(){ return !!a; }, get id(){ return id; } };
})();

/* ----- MP3 files with a changing bitrate and no seek table -----
   The browser can only guess where a time is in such a file. After a jump (resuming where you left off, the seek bar) the sound can be
   many seconds away from the clock — and the lyrics, which follow the clock, show another part of the song. The length it reports is a guess too.
   Wave adds the missing table: one standard, silent "Xing" header frame in front of the music. The music itself is not touched. */
const Mp3Fix = (() => {
  const K1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0], K2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
  const RATE = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };   // by the version bits: 3 MPEG-1, 2 MPEG-2, 0 MPEG-2.5
  // the frame that starts at i (Layer III only), or null
  function head(u, i){
    if (i + 4 > u.length || u[i] !== 0xFF || (u[i + 1] & 0xE0) !== 0xE0) return null;
    const ver = (u[i + 1] >> 3) & 3, layer = (u[i + 1] >> 1) & 3; if (ver === 1 || layer !== 1) return null;
    const bi = u[i + 2] >> 4, si = (u[i + 2] >> 2) & 3; if (bi === 0 || bi === 15 || si === 3) return null;
    const kb = (ver === 3 ? K1 : K2)[bi], sr = RATE[ver][si], len = Math.floor((ver === 3 ? 144000 : 72000) * kb / sr) + ((u[i + 2] >> 1) & 1);
    return len < 24 ? null : { len, kb, sr, ver, si, mono: (u[i + 3] >> 6) === 3, spf: ver === 3 ? 1152 : 576 };
  }
  // walks the whole file: where every frame starts, whether the bitrate changes, whether a table is there already
  function scan(u){
    let i = 0; if (u.length > 10 && u[0] === 0x49 && u[1] === 0x44 && u[2] === 0x33) { i = 10 + (((u[6] & 127) << 21) | ((u[7] & 127) << 14) | ((u[8] & 127) << 7) | (u[9] & 127)); if (u[5] & 0x10) i += 10; }
    let first = -1; for (let k = i, end = Math.min(u.length - 4, i + 131072); k < end; k++) { if (u[k] !== 0xFF) continue; const h = head(u, k); if (!h) continue; const h2 = head(u, k + h.len); if (h2 && h2.sr === h.sr && h2.ver === h.ver) { first = k; break; } }
    if (first < 0) return null;
    const h0 = head(u, first), side = h0.ver === 3 ? (h0.mono ? 17 : 32) : (h0.mono ? 9 : 17), x = first + 4 + side, tag = String.fromCharCode(u[x], u[x + 1], u[x + 2], u[x + 3]), vb = String.fromCharCode(u[first + 36], u[first + 37], u[first + 38], u[first + 39]);
    const pos = []; let p = first, lo = 999, hi = 0;
    for (;;) { const h = head(u, p); if (!h || h.sr !== h0.sr || h.ver !== h0.ver || p + h.len > u.length + 1) break; pos.push(p); if (h.kb < lo) lo = h.kb; if (h.kb > hi) hi = h.kb; p += h.len; }
    return { first, pos, end: Math.min(p, u.length), tail: u.length - Math.min(p, u.length), h0, side, table: tag === 'Xing' || tag === 'Info' || vb === 'VBRI', vbr: hi > lo, dur: pos.length * h0.spf / h0.sr };
  }
  // does this file need the table, and can it safely get one? (every byte after the first frame must be music, except a small tag at the very end)
  const needs = (u, s) => !!s && !s.table && s.vbr && s.pos.length >= 200 && s.tail <= Math.max(4096, u.length * .02);
  // the same bytes with the table frame put in front of the first music frame
  function withTable(u, s){
    const h0 = s.h0, n = s.pos.length, bi = h0.ver === 3 ? 5 : 8 /* 64 kbps in either table */, len = Math.floor((h0.ver === 3 ? 144000 : 72000) * 64 / h0.sr);
    if (len < 4 + s.side + 120) return null;
    const f = new Uint8Array(len); f[0] = 0xFF; f[1] = u[s.first + 1] | 1 /* no CRC */; f[2] = (bi << 4) | (h0.si << 2); f[3] = u[s.first + 3];
    let o = 4 + s.side; const w4 = v => { f[o++] = (v >>> 24) & 255; f[o++] = (v >>> 16) & 255; f[o++] = (v >>> 8) & 255; f[o++] = v & 255; };
    f[o++] = 0x58; f[o++] = 0x69; f[o++] = 0x6E; f[o++] = 0x67;   // "Xing"
    const bytes = len + (s.end - s.first); w4(7); w4(n); w4(bytes);   // frames · bytes · table
    for (let k = 0; k < 100; k++) { const at = len + (s.pos[Math.min(n - 1, Math.floor(n * k / 100))] - s.first); f[o++] = Math.min(255, Math.round(at * 256 / bytes)); }
    const out = new Uint8Array(u.length + len); out.set(u.subarray(0, s.first), 0); out.set(f, s.first); out.set(u.subarray(s.first), s.first + len); return out;
  }
  // bytes in → null (nothing to do) or { bytes, dur } (the file with its table, and how long the music really is)
  function fixBytes(u){ try { const s = scan(u); if (!needs(u, s)) return null; const out = withTable(u, s); if (!out) return null; const s2 = scan(out); return s2 && s2.table && s2.pos.length === s.pos.length + 1 ? { bytes: out, dur: s.dur } : null; } catch (e) { return null; } }
  // a quick look at the start of a file: does its first frame carry a table already? 'yes' | 'no' | null (not an MP3 Wave can read)
  async function hasTable(blob){
    try {
      const t = new Uint8Array(await blob.slice(0, 10).arrayBuffer()); let off = 0;
      if (t.length === 10 && t[0] === 0x49 && t[1] === 0x44 && t[2] === 0x33) { off = 10 + (((t[6] & 127) << 21) | ((t[7] & 127) << 14) | ((t[8] & 127) << 7) | (t[9] & 127)); if (t[5] & 0x10) off += 10; }
      const u = new Uint8Array(await blob.slice(off, off + 140000).arrayBuffer());
      for (let k = 0; k < u.length - 4; k++) { if (u[k] !== 0xFF) continue; const h = head(u, k); if (!h) continue; const h2 = head(u, k + h.len); if (!(h2 && h2.sr === h.sr && h2.ver === h.ver)) continue;
        const x = k + 4 + (h.ver === 3 ? (h.mono ? 17 : 32) : (h.mono ? 9 : 17)), tag = String.fromCharCode(u[x], u[x + 1], u[x + 2], u[x + 3]), vb = String.fromCharCode(u[k + 36], u[k + 37], u[k + 38], u[k + 39]);
        return tag === 'Xing' || tag === 'Info' || vb === 'VBRI' ? 'yes' : 'no'; }
    } catch (e) {}
    return null;
  }
  // Which songs have been looked at and are fine as they are: one small note per profile. (Build 62 saved every song again just to remember this —
  // the whole library was rewritten once. A song's file is only saved again when it really got its table.)
  let seen = null, seenFor = '', seenT = 0, full = false;
  async function notes(){ if (seenFor !== S.user || !seen) { const u = S.user; let v = null; try { v = await DB.get('kv', 'sk.' + u); } catch (e) {} seen = v && typeof v === 'object' ? v : {}; seenFor = u; } return seen; }
  function fine(m){ m.sk = 1; if (!seen || seenFor !== S.user) return; seen[m.id] = 1; clearTimeout(seenT); const u = S.user, v = seen; seenT = setTimeout(() => { try { DB.put('kv', v, 'sk.' + u); } catch (e) {} }, 1500); }
  // one song, looked at once (m.sk: 1 = fine as it is, 2 = it got its table, 3 = the table was taken out again). Never the song that is loaded in the player right now.
  async function one(m, force){
    try {
      if (!m || !m.blob || m.sk || DEMO || m.kind === 'video' || (full && !force)) return false;
      if (!(m.ext === 'mp3' || /mpeg|mp3/i.test(m.type || m.blob.type || ''))) return false;
      if (!force) { const c = Player.cur(); if (c && c.id === m.id) return false; }
      const N = await notes(); if (N[m.id]) { m.sk = 1; return false; }
      if (!(await readable(m.blob))) return false;   // (can't be read right now: it is looked at another time)
      if (await hasTable(m.blob) !== 'no') { fine(m); return false; }   // (most files: two small reads and done — the whole file is read only when the table really is missing)
      const u = new Uint8Array(await m.blob.arrayBuffer()), r = fixBytes(u);
      if (!S.media.includes(m)) return false;   // (deleted meanwhile, or another account by now)
      if (!r) { fine(m); return false; }
      const was = m.blob, old = m.duration || 0, hadMiss = [m.lyrMiss, m.lyrMissV];
      m.blob = new Blob([r.bytes], { type: was.type || m.type || 'audio/mpeg' }); m.size = m.blob.size; if (r.dur > 1) m.duration = r.dur;
      if (Math.abs(old - r.dur) > 2 && m.lyrMiss) { delete m.lyrMiss; delete m.lyrMissV; }   // (its length was a guess: with the real one the words may be found)
      m.sk = 2;
      if (!(await DB.put('media', m))) { m.blob = was; m.size = was.size; m.duration = old; delete m.sk; if (hadMiss[0]) { m.lyrMiss = hadMiss[0]; m.lyrMissV = hadMiss[1]; } full = true; return false; }   // (it couldn't be stored: the song stays exactly as it was, and nothing more is tried until Wave is opened again)
      Own.drop(m.id); await Own.adopt(m);   // (the next time it is loaded it gets the new file — Wave's stored copy of it, so the repaired bytes need not stay in memory; an address still in use is left alone)
      return true;
    } catch (e) { return false; }
  }
  // The way back, for a song that will not load after it got its table: the table frame is taken out again, which gives back the file exactly as it was.
  async function undo(m){
    try {
      if (!m || m.sk !== 2 || !(m.blob instanceof Blob) || mediaById(m.id) !== m) return false;
      const u = new Uint8Array(await m.blob.arrayBuffer()), s = scan(u); if (!s || !s.table || s.pos.length < 3) return false;
      const x = s.first + 4 + s.side; if (String.fromCharCode(u[x], u[x + 1], u[x + 2], u[x + 3]) !== 'Xing') return false;
      const len = s.pos[1] - s.first, out = new Uint8Array(u.length - len); out.set(u.subarray(0, s.first), 0); out.set(u.subarray(s.first + len), s.first);
      const s2 = scan(out); if (!s2 || s2.table || s2.pos.length !== s.pos.length - 1) return false;
      if (mediaById(m.id) !== m) return false;
      const was = m.blob; m.blob = new Blob([out], { type: was.type || m.type || 'audio/mpeg' }); m.size = m.blob.size; m.sk = 3;
      if (!(await DB.put('media', m))) { m.blob = was; m.size = was.size; m.sk = 2; return false; }
      Own.drop(m.id); await Own.adopt(m); return true;
    } catch (e) { return false; }
  }
  // the whole library, quietly, one song at a time
  let sweeping = false, fixed = 0;
  async function sweep(){
    if (sweeping || DEMO || !S.user || full) return 0; sweeping = true; let n = 0;
    try { const user = S.user, N = await notes(); let whole = true;
      for (const m of S.media.slice()) { if (S.user !== user || full) { whole = false; break; } if (m.sk || !m.blob || m.kind === 'video') continue; if (N[m.id]) { m.sk = 1; continue; } if (await one(m)) n++; await new Promise(r => setTimeout(r, 90)); }
      if (whole && S.user === user && seenFor === user) { const ids = new Set(S.media.map(m => m.id)); let cut = 0; for (const k in N) if (!ids.has(k)) { delete N[k]; cut++; } if (cut) { try { DB.put('kv', N, 'sk.' + user); } catch (e) {} } }   // (notes about songs that are gone)
    } catch (e) {}
    sweeping = false; fixed += n; return n;
  }
  setInterval(() => { try { if (S.user && !document.hidden) sweep(); } catch (e) {} }, 600000);
  return { head, scan, needs, withTable, fixBytes, hasTable, one, undo, sweep, notes, get fixed(){ return fixed; } };
})();

