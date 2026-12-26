/* =====================================================================
   Modal (edit song, confirms, pickers)
   ===================================================================== */
function openModal(html){ const m = $('#modal'); m.innerHTML = `<div class="m-bg" data-m="close"></div><div class="m-card glass">${html}</div>`; m.classList.add('on'); placeModal(); }
function closeModal(){ const m = $('#modal'); m.querySelectorAll('audio, video').forEach(x => { try { x.pause(); } catch (e) {} }); m.classList.remove('on'); m.innerHTML = ''; placeModal(); }
// When the keyboard is open, pin the pop-up to the part of the screen you can actually see, so it sits right on top of the keyboard.
const isTyping = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !['range', 'checkbox', 'file', 'color'].includes(a.type); };
const TOUCH = matchMedia('(pointer: coarse)').matches;
function placeModal(){
  const m = $('#modal'), vv = window.visualViewport, typingIn = m.classList.contains('on') && m.contains(document.activeElement) && isTyping();
  const kb = !!vv && typingIn && document.body.clientHeight - vv.height > 120;   // keyboard is up
  const pre = !kb && typingIn && TOUCH;                                           // keyboard is on its way: move up first so the phone has no reason to slide the page
  m.classList.toggle('kb', kb || pre);
  if (kb) { m.style.top = vv.pageTop + 'px'; m.style.bottom = 'auto'; m.style.height = vv.height + 'px'; }
  else if (pre) { m.style.top = '0px'; m.style.bottom = 'auto'; m.style.height = '52%'; }
  else { m.style.top = m.style.bottom = m.style.height = ''; }
  // if the phone slid the page up anyway, slide the app back down by the same amount so nothing behind the pop-up moves
  const shift = kb ? Math.round(vv.pageTop) : 0;
  document.body.style.setProperty('--kbshift', shift + 'px'); document.body.classList.toggle('kbshift', shift > 0);
}
if (window.visualViewport) { visualViewport.addEventListener('resize', placeModal); visualViewport.addEventListener('scroll', placeModal); }
document.addEventListener('focusin', () => { if (isTyping()) placeModal(); setTimeout(placeModal, 350); });   // only ever move UP straight away
document.addEventListener('focusout', () => setTimeout(placeModal, 300));   // wait a moment so a tap on a button in the pop-up lands before anything moves
$('#modal').addEventListener('click', e => { if (e.target.closest('[data-m="close"]')) closeModal(); });
function confirmBox(title, text, okLabel, danger){ return new Promise(res => {
  openModal(`<h3>${esc(title)}</h3><p class="sub">${esc(text)}</p><div class="m-row"><button class="btn ghost" id="mNo">Cancel</button><button class="btn ${danger ? 'solid-danger' : 'primary'}" id="mYes">${esc(okLabel)}</button></div>`);
  $('#mNo').onclick = () => { closeModal(); res(false); }; $('#mYes').onclick = () => { closeModal(); res(true); };
  $('.m-bg').onclick = () => { closeModal(); res(false); };
}); }
// "Play next": after the song that is on. With nothing on, it simply plays (the playlist, starting at that song)
function playNextFrom(m, plId){
  const p = plById(plId);
  if (!Player.cur()) { if (p) Player.start(p.songs, { type: 'playlist', id: p.id }, m.id); return; }
  const r = Player.playNext(m.id); toast(r === 'on' ? 'That song is on right now' : r ? `Plays next: ${m.title}` : 'Couldn’t line that song up', 2600);
}
function openEditSong(m, plId){
  let icon = m.icon;
  openModal(`<h3>Edit song</h3>
    <div class="edit-top"><div id="eIconWrap"></div><div class="links"><button class="linkbtn" id="eIconChange">Change picture</button><button class="linkbtn muted" id="eIconReset">Remove picture</button></div></div>
    <label class="f"><span>Name</span><input class="field" id="eName" maxlength="120"></label>
    <label class="f"><span>Artist</span><input class="field" id="eArtist" maxlength="120"></label>
    <div class="f elyr"><span>Lyrics</span><button type="button" class="btn sm ghost" id="eLyr">${ic('lyr', 15)}${m.lyr && m.lyr.text ? 'Edit the lyrics' : 'Add lyrics'}</button></div>
    <details class="trim" id="eTrim"${m.trim ? ' open' : ''}><summary><span>Trim</span><small id="trState">${m.trim ? 'On' : 'Off'}</small></summary>
      <div class="tr-top"><button type="button" class="tr-play" id="trPlay" aria-label="Listen">${ic('play', 16)}</button><button type="button" class="tr-nudge" id="trBack" aria-label="Move the line back one second">${ic('prev', 13)}1s</button><span id="trTime">0:00</span><button type="button" class="tr-nudge" id="trFwd" aria-label="Move the line forward one second">1s${ic('next', 13)}</button><span class="tr-keep" id="trKeep"></span></div>
      <div class="tr-strip" id="trStrip"><canvas id="trWave"></canvas><div class="tr-dim l" id="trDimL"></div><div class="tr-dim r" id="trDimR"></div><div id="trSegs"></div><div class="tr-h" id="trA"><i></i></div><div class="tr-h" id="trB"><i></i></div><div class="tr-ph" id="trPh"></div></div>
      <div class="tr-btns"><button type="button" class="btn sm ghost" id="trSplit">Split</button><button type="button" class="btn sm ghost" id="trCut">Cut out</button><button type="button" class="btn sm ghost" id="trReset">Reset</button></div>
      <p class="note">Slide the white line to a spot (or play and pause there) and press <b>Split</b>. Put the line on a part and press <b>Cut out</b>. Drag the blue ends to trim the start and end.</p>
    </details>
    <p class="filemeta">${esc(m.fileName)} · ${fmtBytes(m.size)}${m.kind === 'video' ? ' · video file, plays as audio' : ''}</p>
    <div class="m-row">${plId ? `<button class="btn ghost e-next" id="eNext">${ic('playnext', 16)}Play next</button>` : ''}<button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="eSave">Save</button></div>`);
  if ($('#eNext')) $('#eNext').onclick = () => { closeModal(); playNextFrom(m, plId); };   // (phones only — see .e-next: on a computer the button is on the row itself)
  /* ----- trim, the way video editors do it: slide the white line, Split there, then Cut out the part the line is on.
     The song between the two blue ends is a row of parts [a, …splits, b]; each part is either kept or cut out. Parts cannot overlap, by construction. ----- */
  const pv = new Audio(); pv.preload = 'metadata'; pv.src = mediaURL(m); $('#eTrim').appendChild(pv); pv.hidden = true;
  const MINP = .3, r1 = v => Math.round(v * 10) / 10, tfmt = v => fmtTime(Math.max(0, v));
  const TR = { d: m.duration > 0 ? m.duration : 0, a: m.trim?.a || 0, b: m.trim?.b || 0, pts: [], off: [false], ph: m.trim?.a || 0 };
  { const cuts = cutsOf(m.trim).map(c => [c[0], c[1]]).sort((p, q) => p[0] - q[0]), end = () => TR.b > 0 ? TR.b : Infinity;   // rebuild the parts from a saved trim
    for (const c of cuts) for (const t of c) if (t > TR.a + MINP && t < end() - MINP && !TR.pts.some(p => Math.abs(p - t) < MINP)) TR.pts.push(t);
    TR.pts.sort((p, q) => p - q); const B = [TR.a, ...TR.pts, end()]; TR.off = B.slice(1).map((e, i) => { const mid = isFinite(e) ? (B[i] + e) / 2 : B[i] + 1; return cuts.some(c => mid >= c[0] && mid < c[1]); }); }
  const bounds = () => [TR.a, ...TR.pts, TR.b], segAt = t => { const B = bounds(); for (let i = 0; i < B.length - 1; i++) if (t >= B[i] && t < B[i + 1]) return i; return -1; };
  const keptLen = () => { const B = bounds(); let n = 0; for (let i = 0; i < B.length - 1; i++) if (!TR.off[i]) n += B[i + 1] - B[i]; return n; };
  let raf = 0, built = -1;
  const layout = () => {
    raf = 0; const d = TR.d; if (!$('#trStrip')) return; if (!d) { $('#trKeep').textContent = 'Reading the song…'; return; }
    if (!(TR.b > 0) || TR.b > d) TR.b = d; TR.ph = clamp(TR.ph, 0, d);
    const pc = v => clamp(v / d * 100, 0, 100) + '%', B = bounds(), box = $('#trSegs'), cur = segAt(TR.ph);
    $('#trDimL').style.width = pc(TR.a); $('#trDimR').style.left = pc(TR.b); $('#trDimR').style.width = clamp(100 - TR.b / d * 100, 0, 100) + '%';
    $('#trA').style.left = pc(TR.a); $('#trB').style.left = pc(TR.b); $('#trPh').style.left = pc(TR.ph);
    if (built !== TR.pts.length) { built = TR.pts.length; box.innerHTML = TR.off.map(() => '<div class="tr-seg"></div>').join('') + TR.pts.map(() => '<div class="tr-pt"></div>').join(''); }   // (only rebuilt when a split is added or removed, so dragging stays smooth)
    const kids = box.children;
    TR.off.forEach((off, i) => { const el = kids[i]; el.style.left = pc(B[i]); el.style.width = clamp((B[i + 1] - B[i]) / d * 100, 0, 100) + '%'; el.className = 'tr-seg' + (off ? ' off' : '') + (i === cur && TR.pts.length ? ' sel' : ''); });
    TR.pts.forEach((p, i) => { kids[TR.off.length + i].style.left = pc(p); });
    const cutN = TR.off.filter(Boolean).length, on = TR.a > .05 || TR.b < d - .05 || cutN > 0;
    $('#trTime').textContent = `${tfmt(TR.ph)} / ${tfmt(d)}`;
    $('#trKeep').textContent = on ? `Plays for ${tfmt(keptLen())}${cutN ? ` · ${plural(cutN, 'part')} cut out` : ''}` : 'Whole song';
    $('#trState').textContent = on ? 'On' : 'Off';
    $('#trCut').textContent = cur >= 0 && TR.off[cur] ? 'Put back' : 'Cut out';
  };
  const paintTrim = () => { if (!raf) raf = requestAnimationFrame(layout); };
  const drawWave = pk => {
    const c = $('#trWave'); if (!c) return; const w = c.clientWidth || 300, h = c.clientHeight || 54, dpr = Math.min(2, devicePixelRatio || 1); c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h); g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#fff'; g.globalAlpha = .8;
    const bars = Math.max(20, Math.floor(w / 3));
    for (let i = 0; i < bars; i++) { const v = pk ? pk[Math.floor(i / bars * pk.length)] / 100 : .28 + .1 * Math.sin(i * .9), bh = Math.max(2, v * (h - 10)); g.fillRect(i * 3, (h - bh) / 2, 2, bh); }
  };
  const loadWave = async () => {   // the picture of the sound; skipped for very big files, where a plain line is drawn instead
    if (Array.isArray(m.pk) && m.pk.length) return m.pk;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC || m.size > 24e6 || m.kind === 'video') return null;
    const buf = await m.blob.arrayBuffer(), ctx = new OC(1, 2, 44100);
    const au = await new Promise((res, rej) => { try { const pr = ctx.decodeAudioData(buf, res, rej); if (pr && pr.catch) pr.catch(rej); } catch (e) { rej(e); } });
    const ch = au.getChannelData(0), N = 240, step = Math.max(1, Math.floor(ch.length / N)), pk = []; let max = 0;
    for (let i = 0; i < N; i++) { let v = 0; for (let j = i * step, e = Math.min(ch.length, j + step); j < e; j += 16) { const a = Math.abs(ch[j]); if (a > v) v = a; } pk.push(v); if (v > max) max = v; }
    if (!TR.d && au.duration > 0) TR.d = au.duration;
    return m.pk = pk.map(v => Math.round(v / (max || 1) * 100));
  };
  const showWave = () => { drawWave(m.pk || null); layout(); loadWave().then(pk => { if ($('#trWave')) { drawWave(pk); layout(); } }).catch(() => {}); };
  layout(); $('#eTrim').addEventListener('toggle', () => { if ($('#eTrim').open) showWave(); }); if ($('#eTrim').open) showWave();
  // where playing may be: the next spot at or after t that is kept (or -1 when nothing is left)
  const nextKept = t => { const B = bounds(); for (let i = 0; i < B.length - 1; i++) if (!TR.off[i] && t < B[i + 1] - .05) return Math.max(t, B[i]); return -1; };
  const seekPv = t => { try { pv.currentTime = t; } catch (e) {} };
  pv.addEventListener('loadedmetadata', () => { if (isFinite(pv.duration) && pv.duration > 0) { TR.d = pv.duration; layout(); } });
  pv.addEventListener('play', () => { if (Player.isPlaying()) Player.pause(); $('#trPlay').innerHTML = ic('pause', 16); });
  pv.addEventListener('pause', () => { const b = $('#trPlay'); if (b) b.innerHTML = ic('play', 16); });
  pv.addEventListener('timeupdate', () => {
    if (!$('#trPh') || pv.paused || !TR.d || TR.drag) return; const t = pv.currentTime, go = nextKept(t);   // the preview plays exactly what the song will play
    if (go < 0) { pv.pause(); TR.ph = nextKept(0) < 0 ? TR.a : nextKept(0); seekPv(TR.ph); }
    else if (go > t + .25) { seekPv(go); TR.ph = go; } else TR.ph = t;
    paintTrim();
  });
  $('#trPlay').onclick = () => { if (!pv.paused) return pv.pause(); let t = nextKept(TR.ph); if (t < 0) t = nextKept(0); if (t < 0) return; TR.ph = t; seekPv(t); pv.play().catch(() => {}); layout(); };
  const nudge = by => { if (!TR.d) return; TR.ph = clamp(Math.round((TR.ph + by) * 10) / 10, 0, TR.d); seekPv(TR.ph); layout(); };
  $('#trBack').onclick = () => nudge(-1); $('#trFwd').onclick = () => nudge(1);
  $('#trReset').onclick = () => { TR.a = 0; TR.b = TR.d; TR.pts = []; TR.off = [false]; layout(); };
  $('#trSplit').onclick = () => {
    const t = r1(TR.ph); if (!TR.d) return;
    if (!(t > TR.a + MINP && t < TR.b - MINP)) return toast('Slide the white line to where the split should be, between the two blue ends');
    if (TR.pts.some(p => Math.abs(p - t) < MINP)) return toast('There is already a split here');
    if (TR.pts.length >= 16) return toast('That is the most splits a song can have');
    const k = segAt(t); TR.pts.push(t); TR.pts.sort((p, q) => p - q); TR.off.splice(k + 1, 0, TR.off[k]); layout();
  };
  $('#trCut').onclick = () => {
    const i = segAt(TR.ph); if (!TR.d) return;
    if (i < 0) return toast('Put the white line on the part you want to cut out');
    if (!TR.off[i]) { if (!TR.pts.length) return toast('Press Split first, to mark where the part begins and ends'); if (TR.off.filter(x => !x).length <= 1) return toast('That would cut out the whole song'); }
    TR.off[i] = !TR.off[i]; layout();
  };
  $('#trStrip').addEventListener('pointerdown', e => {
    const d = TR.d; if (!d) return; e.preventDefault();
    const strip = $('#trStrip'), rect = strip.getBoundingClientRect(), at = ev => clamp((ev.clientX - rect.left) / rect.width, 0, 1) * d, px = v => rect.left + v / d * rect.width, X = e.clientX;
    // the nearest blue end or split within reach is dragged; anywhere else moves the white line
    const cand = [{ m: 'a', x: px(TR.a) }, { m: 'b', x: px(TR.b) }, ...TR.pts.map((p, i) => ({ m: 'pt', i, x: px(p) }))].sort((p, q) => Math.abs(p.x - X) - Math.abs(q.x - X));
    const hit = Math.abs(cand[0].x - X) <= 10 ? cand[0] : null; let lastSeek = 0; TR.drag = true;
    const move = ev => {
      const t = at(ev);
      if (!hit) { TR.ph = t; const now = Date.now(); if (now - lastSeek > 180) { lastSeek = now; seekPv(t); } }   // the line follows the finger at once; the sound catches up
      else if (hit.m === 'a') { TR.a = r1(clamp(t, 0, (TR.pts.length ? TR.pts[0] : TR.b) - MINP)); if (TR.a < .15) TR.a = 0; }
      else if (hit.m === 'b') { TR.b = r1(clamp(t, (TR.pts.length ? TR.pts[TR.pts.length - 1] : TR.a) + MINP, d)); if (TR.b > d - .15) TR.b = d; }
      else { const i = hit.i; TR.pts[i] = r1(clamp(t, (i ? TR.pts[i - 1] : TR.a) + MINP, (i < TR.pts.length - 1 ? TR.pts[i + 1] : TR.b) - MINP)); }   // a split can never pass its neighbours
      paintTrim();
    };
    const up = () => { TR.drag = false; strip.removeEventListener('pointermove', move); strip.removeEventListener('pointerup', up); strip.removeEventListener('pointercancel', up); if (!hit) seekPv(TR.ph); layout(); };
    try { strip.setPointerCapture(e.pointerId); } catch (er) {}
    strip.addEventListener('pointermove', move); strip.addEventListener('pointerup', up); strip.addEventListener('pointercancel', up);
    move(e);
  });
  const readTrim = () => {
    const d = TR.d; if (!d) return { trim: m.trim || null };
    const B = bounds(), off = TR.off.slice(); let i0 = 0, i1 = off.length - 1;
    while (i0 < i1 && off[i0]) i0++; while (i1 > i0 && off[i1]) i1--;   // parts cut off the very start or end simply move the start and the stop
    const a = B[i0], b = B[i1 + 1], x = [];
    for (let i = i0; i <= i1; i++) if (off[i]) { const l = x[x.length - 1]; if (l && Math.abs(l[1] - B[i]) < .01) l[1] = r1(B[i + 1]); else x.push([r1(B[i]), r1(B[i + 1])]); }
    const t = { a: a > .05 ? r1(a) : 0, b: b < d - .05 ? r1(b) : 0, x };
    return { trim: t.a || t.b || x.length ? t : null };
  };
  $('#eName').value = m.title; $('#eArtist').value = m.artist;
  $('#eLyr').onclick = () => { closeModal(); Lyr.edit(m); };
  const paint = () => { $('#eIconWrap').innerHTML = songIcon({ ...m, icon, title: $('#eName').value || m.title }).replace('<div class="qicon', '<div id="eIcon" class="qicon'); $('#eIcon').onclick = change; $('#eIconReset').hidden = !icon; };
  const change = () => pickImage((data, err) => { if (err) return toast(err); icon = data; paint(); }, { title: 'The song’s cover' });
  paint(); $('#eIconChange').onclick = change; $('#eIconReset').onclick = () => { icon = null; paint(); };
  const save = async () => {
    const tr = readTrim(); if (tr.trim) m.trim = tr.trim; else delete m.trim;
    { const t0 = m.title, a0 = m.artist; m.title = $('#eName').value.trim() || m.title; m.artist = $('#eArtist').value.trim() || 'Unknown artist'; m.icon = icon; if (m.title !== t0 || m.artist !== a0) { try { Lyr.renamed(m); } catch (e) {} } }
    await DB.put('media', m); closeModal(); if (Player.cur() === m) Player.applyAudio();
    renderQueue(); if ($('#page-playlists').classList.contains('on')) renderPlaylistsPage(); Player.render(true);
    toast('Saved');
  };
  $('#eSave').onclick = save;
  ['#eName', '#eArtist'].forEach(s => $(s).addEventListener('keydown', e => { if (e.key === 'Enter') save(); }));
}

/* =====================================================================
   Keyboard shortcuts
   ===================================================================== */
let capturing = null;
const comboOf = e => [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', e.code].filter(Boolean).join('+');
const KEY_NAMES = { Space: 'Space', ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Enter', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
const prettyKey = c => !c ? 'Not set' : c.split('+').map(p => KEY_NAMES[p] || p.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ')).join(' + ');
addEventListener('keydown', e => {
  if ($('#install').classList.contains('on')) return;   // the website (in a browser): Wave's own shortcuts are off there
  if (document.getElementById('recap')) return;   // while Wave Recap is up the keys belong to it (its own handler, below, takes them)
  if (!capturing && S.settings.keysOn && !e.repeat) {   // panic / widget keys: any screen, even with no song on or a video open
    const t = document.activeElement, typing = t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) && !['range', 'checkbox', 'color', 'file'].includes(t.type);
    const c = comboOf(e), sp = !typing && SPECIAL_KEYS.find(a => S.settings.keys[a] && S.settings.keys[a] === c);
    if (sp) { e.preventDefault(); e.stopPropagation(); runAction(sp); return; }
  }
  if (!capturing && !Bus.video && Studio.key(e)) { e.stopPropagation(); return; }   // (the Studio is the open page: Space, Delete and Ctrl+Z are its own)
  if (!capturing && Bus.video) { Bus.video.key(e); return; }   // while a video is open the keys belong to the video, not to the music shortcuts
  if (capturing) {
    e.preventDefault(); e.stopPropagation();
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    const k = capturing; capturing = null;
    if (e.key !== 'Escape') {
      const combo = e.key === 'Backspace' || e.key === 'Delete' ? '' : comboOf(e);
      if (combo) for (const [a, c] of Object.entries(S.settings.keys)) if (c === combo && a !== k) S.settings.keys[a] = '';
      S.settings.keys[k] = combo; saveSettings();
    }
    paintKeys(); syncGlobalKeys(); return;
  }
  if (e.key === 'Escape') { if (Hud.off) { Hud.show(); return; } if (Sel.on) { Sel.stop(); return; } closeModal(); Player.closeBig(); return; }
  const tag = document.activeElement?.tagName || '';
  if (!S.settings.keysOn || !$('#app').classList.contains('on') || $('#modal').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(tag) || document.activeElement?.isContentEditable) return;
  const combo = comboOf(e), action = Object.entries(S.settings.keys).find(([, c]) => c && c === combo)?.[0];
  if (!action) return;
  if (!Player.cur() && action !== 'big' && action !== 'hud') return;
  e.preventDefault();
  if (tag === 'BUTTON') document.activeElement.blur();   // stop Space from also clicking the focused button
  runAction(action);
}, true);
// a mouse click leaves no focus behind, so no box is drawn around the button and Space can't click it again
document.addEventListener('pointerup', e => { const b = e.target.closest && e.target.closest('button, [role="button"], a, .seg button'); if (b && b === document.activeElement && e.pointerType !== '') setTimeout(() => { if (document.activeElement === b) b.blur(); }, 0); }, true);
function paintKeys(){
  $$('[data-kb]').forEach(b => { const c = S.settings.keys[b.dataset.kb]; b.classList.toggle('wait', capturing === b.dataset.kb); b.classList.toggle('none', !c); b.textContent = capturing === b.dataset.kb ? 'Press a key…' : prettyKey(c); });
  $$('[data-ksnd]').forEach(b => { const id = (S.settings.keySounds || {})[b.dataset.ksnd], n = id && soundName(id); b.classList.toggle('set', !!n); b.innerHTML = n ? ic('music', 14) + esc(n) : '+ Sound'; b.setAttribute('aria-label', n ? 'Change the sound for this key' : 'Add a sound for this key'); });
  $$('[data-kbnote]').forEach(s => { s.textContent = keyNote(s.dataset.kbnote); });
}

