/* =====================================================================
   Song notes: leave a note at any moment of a song, like comments on SoundCloud.
   They show as small marks on the progress line (point at one to read it) and pop up when the song gets there.
   ===================================================================== */
const Notes = (() => {
  let lastT = -1, lastId = '', popT = 0;
  const list = m => Array.isArray(m && m.notes) ? m.notes : [];
  async function add(m, t, text){
    text = String(text || '').trim().slice(0, 200); if (!m || !text) return false;
    m.notes = [...list(m), { id: uid(), t: Math.max(0, Math.round(t * 10) / 10), text, at: Date.now() }].sort((a, b) => a.t - b.t);
    await DB.put('media', m); paint(true); return true;
  }
  async function del(m, id){ m.notes = list(m).filter(n => n.id !== id); await DB.put('media', m); paint(true); }
  // the marks on every progress line of the song that's on
  function paint(force){
    const m = Player.cur(), d = m ? Player.pos().d : 0, ns = list(m);
    const k = m ? m.id + '|' + ns.map(n => n.id).join() + '|' + Math.round(d) : '';
    $$('.seekwrap').forEach(w => {
      let box = w.querySelector('.nmarks');
      if (!m || !ns.length || !d) { if (box) box.remove(); return; }
      if (!box) { box = document.createElement('div'); box.className = 'nmarks'; w.appendChild(box); }
      if (box.dataset.k === k && !force) return; box.dataset.k = k;
      box.innerHTML = ns.map(n => `<i data-note="${n.id}" style="left:${Math.min(100, n.t / d * 100).toFixed(2)}%" data-tip="${esc(fmtTime(n.t) + ' · ' + n.text)}"></i>`).join('');
    });
  }
  // a few times a second, with where the song is: a note pops up when the song reaches it
  function tick(t){
    const m = Player.cur(); if (!m) return;
    paint();
    if (m.id !== lastId) { lastId = m.id; lastT = t; return; }
    if (S.settings.notesShow !== false && S.settings.notify !== false && !(S.settings.notifyOff || {}).notes && Player.isPlaying() && t > lastT && t - lastT < 2) { const hit = list(m).find(n => n.t > lastT && n.t <= t); if (hit) pop(hit); }
    lastT = t;
  }
  function pop(n){
    let el = $('#notePop'); if (!el) { el = document.createElement('div'); el.id = 'notePop'; el.setAttribute('role', 'status'); $('#app').appendChild(el); }
    el.innerHTML = `${ic('note', 16)}<span><b>${fmtTime(n.t)}</b>${esc(n.text)}</span>`; el.classList.add('on');
    clearTimeout(popT); popT = setTimeout(() => el.classList.remove('on'), 4500);
  }
  // the notes box: every note on this song, and a new one at the moment you're at
  function open(m){
    m = m || Player.cur(); if (!m) return toast('Play a song to leave a note on it');
    const playing = () => Player.cur()?.id === m.id, at = playing() ? Player.pos().t : 0;
    const body = () => list(m).length ? list(m).map(n => `<div class="note-row"><button class="note-t" data-notego="${n.t}">${fmtTime(n.t)}</button><span class="note-x">${esc(n.text)}</span><button class="iconbtn" data-notedel="${n.id}" aria-label="Delete this note">${ic('trash', 16)}</button></div>`).join('') : '<p class="sub note-none">No notes on this song yet.</p>';
    openModal(`<h3>Notes on “${esc(m.title)}”</h3><p class="sub">They show on the progress line and pop up when the song gets there.</p>
      <div class="note-list" id="noteList">${body()}</div>
      <label class="note-new"><span class="note-at" id="noteAt">${fmtTime(at)}</span><input id="noteIn" maxlength="200" placeholder="Write a note…" autocomplete="off" aria-label="Your note"></label>
      <div class="m-row"><button class="btn ghost" data-m="close">Close</button><button class="btn primary" id="noteAdd">${ic('plus', 16)}Add note</button></div>`);
    const tm = setInterval(() => { const a = $('#noteAt'); if (!a) return clearInterval(tm); if (playing()) a.textContent = fmtTime(Player.pos().t); }, 400);
    const go = async () => { const i = $('#noteIn'), v = i.value; if (!v.trim()) return i.focus(); const t = playing() ? Player.pos().t : at; await add(m, t, v); const nl = $('#noteList'); if (nl) { i.value = ''; nl.innerHTML = body(); } toast('Note added at ' + fmtTime(t)); };
    $('#noteAdd').onclick = go; $('#noteIn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    $('#noteList').onclick = async e => { const g = e.target.closest('[data-notego]'), x = e.target.closest('[data-notedel]');
      if (g && playing()) Player.seekTo(+g.dataset.notego);
      if (x) { await del(m, x.dataset.notedel); const nl = $('#noteList'); if (nl) nl.innerHTML = body(); } };
    setTimeout(() => $('#noteIn')?.focus(), 60);
  }
  document.addEventListener('click', e => { const i = e.target.closest('.nmarks [data-note]'); if (!i) return; e.preventDefault(); const m = Player.cur(), n = m && list(m).find(x => x.id === i.dataset.note); if (n) { Player.seekTo(n.t); pop(n); } });
  return { add, del, open, tick, paint, list };
})();

/* =====================================================================
   Resting mode (build 47): one calm, black screen while the music keeps playing.
   It shows the time and how long you've been resting — nothing else moves. While it is up, Wave stops drawing its
   background and everything behind it (so the computer or phone has almost nothing to do), and the time shifts a few
   pixels now and then so it never burns into the screen. Move the mouse or tap for the song and its buttons.
   ===================================================================== */
const Rest = (() => {
  let on = false, since = 0, tick = 0, hideT = 0;
  const two = n => String(n).padStart(2, '0');
  const span = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + two(m) : m) + ':' + two(s % 60); };
  function info(){
    if (!on) return;
    const np = $('#restNp'), m = Player.cur(), c = $('#restClock'), tm = $('#restTimer'), secs = (Date.now() - since) / 1000;
    if (np) { const h = m ? `<b>${esc(m.title)}</b><span>${esc(m.artist)}</span>` : '<span>Nothing playing</span>'; if (np.dataset.h !== h) { np.dataset.h = h; np.innerHTML = h; } }
    const tb = $('#rest [data-rest="toggle"]'), st = Player.isPlaying() ? 'pause' : 'play'; if (tb && tb.dataset.st !== st) { tb.dataset.st = st; tb.innerHTML = ic(st, 22); }
    if (c) { c.hidden = S.settings.restClock === false; c.textContent = new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: !S.settings.clock24 }); }
    if (tm) tm.textContent = span(secs);
    const mid = $('#rest .rest-mid'); if (mid) { const k = Math.floor(secs / 60); mid.style.transform = `translate(${[0, 10, -8, 6, -12, 4][k % 6]}px, ${[0, -8, 10, 12, -6, -12][(k + 2) % 6]}px)`; }   // (a few pixels each minute: nothing stays lit in one place)
  }
  function wake(){ const el = $('#rest'); if (!el) return; el.classList.add('ui'); clearTimeout(hideT); hideT = setTimeout(() => el.classList.remove('ui'), 3200); }
  async function open(){
    if (on) return;
    let el = $('#rest'); if (!el) { el = document.createElement('div'); el.id = 'rest'; document.body.appendChild(el); }
    el.innerHTML = `<div class="rest-mid"><div class="rest-clock" id="restClock"></div><div class="rest-timer"><small>Resting for</small><b id="restTimer">0:00</b></div></div>
      <div class="rest-bar"><div class="rest-np" id="restNp"></div><div class="rest-btns"><button class="iconbtn" data-rest="prev" aria-label="Previous">${ic('prev', 20)}</button><button class="rest-play" data-rest="toggle" aria-label="Play or pause">${ic('play', 22)}</button><button class="iconbtn" data-rest="next" aria-label="Next">${ic('next', 20)}</button></div>
      <button class="btn sm ghost" data-rest="close">${ic('x', 15)}Leave resting mode</button></div>
      <div class="rest-hint">Move the mouse or tap for the music · Esc to leave</div>`;
    on = true; since = Date.now(); el.classList.add('on'); document.body.classList.add('resting'); info(); wake();
    clearInterval(tick); tick = setInterval(info, 1000);
    try { if (DESKTOP && !document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch (er) {}
  }
  function close(){
    if (!on) return; on = false; clearInterval(tick); clearTimeout(hideT);
    const el = $('#rest'); if (el) { el.classList.remove('on', 'ui'); el.innerHTML = ''; }
    document.body.classList.remove('resting');
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (er) {}
  }
  document.addEventListener('pointermove', () => { if (on) wake(); });
  document.addEventListener('pointerdown', e => { if (!on) return; wake(); const b = e.target.closest('[data-rest]'); if (!b) return;
    ({ toggle: () => Player.toggle(), next: () => Player.next(), prev: () => Player.prev(), close })[b.dataset.rest]?.(); setTimeout(info, 80); });
  document.addEventListener('keydown', e => { if (!on) return; if (e.key === 'Escape') { e.preventDefault(); close(); } else wake(); }, true);
  return { open, close, toggle(){ on ? close() : open(); }, get on(){ return on; }, get secs(){ return on ? (Date.now() - since) / 1000 : 0; } };
})();

