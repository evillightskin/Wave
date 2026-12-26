/* =====================================================================
   Build 50 — Auto-import: a folder on this computer that Wave keeps an eye on. A song put in it lands in the queue.
   Only where the system lets an app read a folder again later (the computer app, Chrome and Edge on a computer).
   Wave only ever reads from that folder.
   ===================================================================== */
const AutoImport = (() => {
  let st8 = null, loaded = '', busy = false, timer = 0, waiting = false;
  const can = () => typeof window.showDirectoryPicker === 'function' && !isIOS && !window.WaveAndroid;
  const key = () => 'autoimp.' + S.user;
  async function load(){ if (loaded === S.user) return st8; loaded = S.user; st8 = null; try { st8 = (await DB.get('kv', key())) || null; } catch (e) {} if (st8 && !st8.seen) st8.seen = {}; if (st8 && !st8.seenN) st8.seenN = {}; return st8; }
  async function save(){ try { await DB.put('kv', st8, key()); } catch (e) {} }
  async function allowed(ask){ if (!st8 || !st8.handle) return false; try { const h = st8.handle; if (!h.queryPermission) return true; let p = await h.queryPermission({ mode: 'read' }); if (p !== 'granted' && ask) p = await h.requestPermission({ mode: 'read' }); return p === 'granted'; } catch (e) { return false; } }
  const pend = new Map(); let round = 0, told = false;   // (pend: a file that may still be on its way in — its size the last time Wave looked)
  async function scan(quiet){
    if (busy || !S.user) return 0; await load(); if (!st8 || !st8.on || !st8.handle) return 0;
    // After Wave was closed and opened again the system wants a fresh OK for the folder. The computer app gives it by itself (nothing to press);
    // in a browser it has to come from a click, so there the note with "Allow" shows.
    if (!await allowed(false) && !(DESKTOP && await allowed(true))) { waiting = true; pill(); if (!told) { told = true; toast(`Auto-import is paused — Wave needs your OK to read “${st8.name}” again. Open Tools in your queue to allow it`, 6500); } return -1; }
    waiting = false; busy = true; const fresh = []; let dirty = false;
    try {
      const now = Date.now(), deep = !quiet || round++ % 6 === 0;   // (every sixth look — and every look you ask for — checks the files it already knows too: a new file that took an old file's name is found)
      for await (const [name, h] of st8.handle.entries()) {
        if (h.kind !== 'file' || name.startsWith('.')) continue;   // (folders inside it are left alone: only what you put straight into the folder comes in)
        const ext = String(name).split('.').pop().toLowerCase(); if (!AUDIO_EXT.includes(ext) && !VIDEO_EXT.includes(ext)) continue;   // songs — and music videos (until build 66 video files were passed over)
        if (!deep && st8.seenN[name] && !pend.has(name)) continue;   // (one already looked at is not opened every time — a big folder stays cheap to watch)
        let f; try { f = await h.getFile(); } catch (e) { continue; }
        if (!f.size) continue;
        const k = name + '|' + f.size; if (st8.seen[k]) { pend.delete(name); continue; }
        const age = now - f.lastModified, steady = pend.get(name) === f.size;
        if ((age >= 0 && age < 2500) || (age < 0 && !steady)) { pend.set(name, f.size); continue; }   // (still being copied in — or dated in the future: it comes in once its size has stopped changing)
        pend.delete(name); st8.seen[k] = 1; st8.seenN[name] = 1; dirty = true; if (S.media.some(m => m.fileName === name && m.size === f.size)) continue;   // (already in Wave)
        fresh.push(f); if (fresh.length >= 200) break;
      }
      if (fresh.length) { await addFiles(fresh); toast(`Auto-import: ${plural(fresh.length, 'new song')} from “${st8.name}” ${fresh.length === 1 ? 'is' : 'are'} in your queue`, 4200); }
      else if (!quiet) toast(`Nothing new in “${st8.name}”`);
      if (dirty) await save();
    } catch (e) { if (!quiet) toast('Wave couldn’t read that folder — it may have been moved or renamed'); }
    busy = false; pill(); return fresh.length;
  }
  function pill(){ const q = $('#qPanel .q-actions'); if (!q) return; let b = $('#aiPill'); const show = !!(st8 && st8.on && waiting);
    if (!show) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'aiPill'; b.className = 'ai-note'; b.innerHTML = `${ic('folder', 17)}<span>Auto-import is paused: Wave needs your OK to read “${esc(st8.name)}” again.</span><button type="button" class="btn sm ghost">Allow</button>`; b.querySelector('button').onclick = resume; (q.closest('.q-head') || q).insertAdjacentElement('afterend', b); } }
  async function resume(){ await load(); if (await allowed(true)) { waiting = false; pill(); const n = await scan(true); if (!n) toast(`Auto-import is on again — watching “${st8.name}”`); } else toast('Wave wasn’t allowed to read the folder'); }
  async function choose(){
    let h; try { h = await window.showDirectoryPicker({ id: 'wave-auto', mode: 'read' }); } catch (e) { return false; }
    await load(); st8 = { handle: h, name: h.name || 'your folder', on: true, seen: {}, seenN: {} }; waiting = false; await save(); start(); const n = await scan(true); if (!(n > 0)) toast(`Auto-import is on — watching “${st8.name}”. It is empty right now: put songs in it and they show up in your queue`, 5200); return true;
  }
  async function off(){ await load(); if (st8) { st8.on = false; await save(); } waiting = false; pill(); }
  function start(){ clearInterval(timer); timer = setInterval(() => { if (document.visibilityState === 'visible' && !$('#modal.on')) scan(true); }, 5000); }
  async function boot(){ if (!can() || !S.user) return; loaded = ''; await load(); if (st8 && st8.on && st8.handle) { start(); scan(true); } else pill(); }
  addEventListener('focus', () => { if (st8 && st8.on) scan(true); }); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st8 && st8.on) scan(true); });
  const line = () => !can() ? 'Needs the Wave computer app (or Chrome or Edge on a computer)' : st8 && st8.on ? (waiting ? `Paused — Wave needs your OK to read “${st8.name}” again` : `On — watching “${st8.name}”`) : 'Put songs in a folder and they show up in your queue by themselves';
  async function open(){
    await load(); const on = !!(st8 && st8.on && st8.handle);
    if (!can()) return openModal(`<h3>Auto-import from a folder</h3><p class="m-note">This needs the <b>Wave computer app</b> (or Wave opened in Chrome or Edge on a computer). Phones, tablets and other browsers don’t let an app look inside a folder again later, so there Wave can’t watch one.</p><p class="m-note">On this device, use <b>Add files</b>${$('#addFolder') && !$('#addFolder').hidden ? ' or <b>Add folder</b>' : ''} in your queue instead.</p><div class="m-row"><button class="btn primary" data-m="close">OK</button></div>`);
    openModal(`<h3>Auto-import from a folder</h3>
      <ol class="ai-steps"><li>Make a folder on this computer — call it anything, like <b>Wave songs</b>.</li><li>Choose that folder here, once.</li><li>From then on, every song or music video you put straight into that folder shows up in your <b>queue</b> by itself, within a few seconds, while Wave is open. (Folders inside it are not looked into.)</li></ol>
      <p class="m-note">Wave only <b>reads</b> the folder — it never changes, moves or deletes anything in it. Songs you already have are skipped. ${DESKTOP ? '' : 'After Wave is closed and opened again it may ask once for your OK to read the folder.'}</p>
      <div class="ai-state${on ? ' on' : ''}">${ic('folder', 20)}<span><b>${on ? `Watching “${esc(st8.name)}”` : 'Off'}</b><small>${on ? (waiting ? 'Paused until you allow it again' : 'New songs go to your queue') : 'No folder chosen'}</small></span></div>
      <div class="m-row">${on ? `<button class="btn ghost" id="aiOff">Turn off</button>${waiting ? '<button class="btn ghost" id="aiResume">Allow again</button>' : '<button class="btn ghost" id="aiNow">Check now</button>'}` : '<button class="btn ghost" data-m="close">Not now</button>'}<button class="btn primary" id="aiPick">${on ? 'Choose another folder' : 'Choose the folder'}</button></div>`);
    $('#aiPick').onclick = async () => { if (await choose()) open(); };
    if ($('#aiOff')) $('#aiOff').onclick = async () => { await off(); toast('Auto-import is off'); open(); };
    if ($('#aiNow')) $('#aiNow').onclick = () => scan(false);
    if ($('#aiResume')) $('#aiResume').onclick = async () => { await resume(); open(); };
  }
  return { can, open, scan, choose, off, boot, line, resume, get state(){ return st8 ? { on: !!st8.on, name: st8.name, waiting } : null; } };
})();

/* ----- a playlist saved outside Wave: a .m3u list (for other players), or a ZIP with the song files and that list ----- */
const PlExport = (() => {
  const safe = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 120) || 'song';
  const noArtist = a => /^(unknown( artist)?|various( artists)?|<unknown>|n\/?a|none|-)?$/i.test(String(a || '').trim());
  const songsOf = p => p.songs.map(mediaById).filter(m => m && m.blob instanceof Blob);
  function names(songs){ const used = new Set(); return songs.map(m => { const ext = String(m.ext || (m.fileName || '').split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3', base = safe((noArtist(m.artist) ? '' : m.artist + ' - ') + m.title); let n = base + '.' + ext, i = 2; while (used.has(n.toLowerCase())) n = `${base} (${i++}).${ext}`; used.add(n.toLowerCase()); return n; }); }
  const m3u = (p, songs, files) => '#EXTM3U\n#PLAYLIST:' + String(p.name).replace(/[\r\n]+/g, ' ') + '\n' + songs.map((m, i) => `#EXTINF:${Math.round(m.duration || 0) || -1},${noArtist(m.artist) ? '' : String(m.artist).replace(/[\r\n]+/g, ' ') + ' - '}${String(m.title).replace(/[\r\n]+/g, ' ')}\n${files[i]}`).join('\n') + '\n';
  // a ZIP with nothing squeezed (songs are compressed already): the files are only wrapped, so even a big playlist needs little memory
  const TAB = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  async function crcOf(blob){ let c = 0xFFFFFFFF; const CH = 8 * 1048576; for (let o = 0; o < blob.size; o += CH) { const u = new Uint8Array(await blob.slice(o, o + CH).arrayBuffer()); for (let i = 0; i < u.length; i++) c = TAB[(c ^ u[i]) & 255] ^ (c >>> 8); await new Promise(r => setTimeout(r)); } return (c ^ 0xFFFFFFFF) >>> 0; }
  async function zip(entries, tell){
    const enc = new TextEncoder(), parts = [], central = [], d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(); let off = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i], nm = enc.encode(e.name), size = e.blob.size; if (tell) tell(i + 1, entries.length); const crc = await crcOf(e.blob);
      const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, nm.length, true);
      const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
      parts.push(lh.buffer, nm, e.blob); central.push(ch.buffer, nm); off += 30 + nm.length + size;
    }
    let cs = 0; for (const c of central) cs += c.byteLength;
    const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }
  const listBlob = p => { const songs = songsOf(p); return new Blob([m3u(p, songs, names(songs))], { type: 'audio/x-mpegurl' }); };
  async function zipBlob(p, tell){ const songs = songsOf(p), files = names(songs); return zip([...songs.map((m, i) => ({ name: files[i], blob: m.blob })), { name: safe(p.name) + '.m3u', blob: new Blob([m3u(p, songs, files)], { type: 'audio/x-mpegurl' }) }], tell); }
  function open(p){
    const songs = songsOf(p), bytes = songs.reduce((a, m) => a + m.blob.size, 0), big = bytes > 3.9e9 || songs.length > 60000;
    if (!songs.length) return toast('This playlist has no songs to export');
    openModal(`<h3>Export “${esc(p.name)}”</h3><p class="sub">${plural(songs.length, 'song')}. Save this playlist as a file you can keep, move or open in another player.</p><div class="px-opts">
      <button type="button" class="px-opt" data-px="m3u"><span>${ic('list', 20)}</span><b>.m3u list</b><small>Only the list of songs, in the order they play. The song files are not inside it.</small></button>
      <button type="button" class="px-opt" data-px="zip"${big ? ' disabled' : ''}><span>${ic('box', 20)}</span><b>ZIP with the songs</b><small>${big ? 'This playlist is too big for one ZIP (4 GB at most).' : `The song files and the list together in one file · ${fmtBytes(bytes)}.`}</small></button></div>
      <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button></div>`);
    $('#modal').querySelector('.px-opts').onclick = async e => {
      const b = e.target.closest('[data-px]'); if (!b || b.disabled) return;
      if (b.dataset.px === 'm3u') return deliver(listBlob(p), safe(p.name) + '.m3u', 'A list of this playlist’s songs. Other music players can open it when the song files sit in the same folder under the names in the list.');
      openModal(`<h3>Packing “${esc(p.name)}”</h3><p class="sub" id="pxMsg">Getting the songs ready…</p>`);
      try { const z = await zipBlob(p, (i, n) => { const m = $('#pxMsg'); if (m) m.textContent = i <= songs.length ? `Song ${i} of ${songs.length}…` : 'Finishing…'; }); deliver(z, safe(p.name) + '.zip', 'The song files as they are, and a .m3u list of their order. Trims, notes and sound effects you set in Wave stay in Wave.'); }
      catch (er) { closeModal(); toast('Couldn’t pack this playlist — is there room on this device?'); }
    };
  }
  return { open, names, m3u, zip, listBlob, zipBlob, songsOf };
})();
/* ----- things Wave does by the clock: the theme schedule and the alarm ----- */
const hmOf = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || '')); return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : null; };
const hmText = v => { const n = typeof v === 'number' ? v : hmOf(v); if (n == null) return ''; const d = new Date(); d.setHours(Math.floor(n / 60), n % 60, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !S.settings.clock24 }); };
function timePick(attrs, v, lab){
  const n = hmOf(v) == null ? 420 : hmOf(v), h = Math.floor(n / 60), m = n % 60, h24 = !!S.settings.clock24, two = x => String(x).padStart(2, '0');
  const o = (val, txt, on) => `<option value="${val}"${on ? ' selected' : ''}>${txt}</option>`;
  const hs = h24 ? Array.from({ length: 24 }, (_, i) => o(i, two(i), i === h)).join('') : Array.from({ length: 12 }, (_, i) => o(i + 1, i + 1, (h % 12 || 12) === i + 1)).join('');
  return `<span class="tpick" role="group" aria-label="${esc(lab)}"><input type="hidden" ${attrs} value="${two(h)}:${two(m)}"><select class="field" data-tp="h" aria-label="Hour">${hs}</select><i aria-hidden="true">:</i><select class="field" data-tp="m" aria-label="Minute">${Array.from({ length: 60 }, (_, i) => o(i, two(i), i === m)).join('')}</select>${h24 ? '' : `<select class="field" data-tp="ap" aria-label="AM or PM">${o('am', 'AM', h < 12)}${o('pm', 'PM', h >= 12)}</select>`}</span>`;
}
document.addEventListener('change', e => {
  const t = e.target; if (!t || !t.dataset || !t.dataset.tp) return; const box = t.closest('.tpick'), out = box && box.querySelector('input[type=hidden]'); if (!out) return;
  const g = k => box.querySelector(`[data-tp="${k}"]`), ap = g('ap'); let h = +g('h').value || 0; const m = +g('m').value || 0;
  if (ap) h = (h % 12) + (ap.value === 'pm' ? 12 : 0);
  out.value = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); out.dispatchEvent(new Event('change', { bubbles: true }));
});
const Sched = (() => {
  const rows = () => { const st = S.settings; if (!Array.isArray(st.schedRows)) st.schedRows = []; return st.schedRows; };
  const all = () => [...themesNow().map(([id, n]) => [id, n]), ...MyThemes.list().map(t => ['my:' + t.id, t.name])];
  const label = id => (all().find(x => x[0] === id) || [0, 'a theme that is gone'])[1];
  const valid = r => !!r && hmOf(r.at) != null && all().some(x => x[0] === r.th);
  const current = () => S.settings.myTheme && MyThemes.list().some(t => t.id === S.settings.myTheme) ? 'my:' + S.settings.myTheme : (S.settings.theme || 'og');
  // the time that came most recently (before the first time of the day, that is still yesterday's last one), and the one after it
  function active(now = new Date()){
    const rs = rows().filter(valid).slice().sort((a, b) => hmOf(a.at) - hmOf(b.at)); if (!rs.length) return null;
    const m = now.getHours() * 60 + now.getMinutes(), day = new Date(now); let i = -1; rs.forEach((x, k) => { if (hmOf(x.at) <= m) i = k; });
    if (i < 0) { i = rs.length - 1; day.setDate(day.getDate() - 1); }
    return { row: rs[i], next: rs[(i + 1) % rs.length], only: rs.length === 1, key: `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}|${rs[i].at}|${rs[i].th}` };
  }
  function apply(th){ if (current() === th) return false; if (th.startsWith('my:')) return MyThemes.use(th.slice(3)) !== false; pickTheme(th); return true; }
  function tick(){
    const st = S.settings; if (!st.schedOn || DEMO || !S.user) return; const a = active(); if (!a || a.key === st.schedSlot) return;   // (once for each time: if you change the theme yourself afterwards, it stays until the next time)
    st.schedSlot = a.key; let changed = false; try { changed = apply(a.row.th); } catch (e) {} saveSettings();
    if (changed) { try { if ($('#schBox') || $('.th-cards')) rerenderKeepScroll(); } catch (e) {} toast(`Theme schedule: ${label(a.row.th)}`, 2600); } else paintNow();
  }
  const nowLine = () => { const a = S.settings.schedOn ? active() : null; return !a ? 'No times yet — add one and choose its theme.' : a.only ? `${label(a.row.th)} all day (add a second time to switch).` : `Now: ${label(a.row.th)}, until ${hmText(a.next.at)} — then ${label(a.next.th)}.`; };
  function paintNow(){ const e = $('#schNow'); if (e) e.textContent = nowLine(); }
  function html(){
    const opts = sel => all().map(([id, n]) => `<option value="${esc(id)}"${id === sel ? ' selected' : ''}>${esc(n)}</option>`).join('');
    return `<div class="stack" id="schBox"><div class="sch-rows">${rows().map((r, i) => `<div class="sch-row">${timePick(`data-sch="at" data-i="${i}"`, hmOf(r.at) != null ? r.at : '08:00', 'Time')}<select class="field" data-sch="th" data-i="${i}" aria-label="Theme at that time">${all().some(x => x[0] === r.th) ? '' : '<option value="" selected>Choose a theme</option>'}${opts(r.th)}</select><button type="button" class="iconbtn" data-act="schDel" data-i="${i}" aria-label="Remove this time">${ic('x', 16)}</button></div>`).join('')}</div>
      <div class="btnrow"><button class="btn sm ghost" data-act="schAdd">${ic('plus', 15)}Add a time</button></div><p class="sub sch-now" id="schNow">${esc(nowLine())}</p></div>`;
  }
  const changed = () => { S.settings.schedSlot = ''; saveSettings(); tick(); try { if ($('#schBox')) rerenderKeepScroll(); } catch (e) {} };
  function add(){ const rs = rows(); if (rs.length >= 12) return toast('12 times at most'); const last = rs.length ? hmOf(rs[rs.length - 1].at) : null, t = last == null ? 8 * 60 : (last + 12 * 60) % 1440; rs.push({ at: String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'), th: current() }); changed(); }
  function del(i){ const rs = rows(); if (i >= 0 && i < rs.length) { rs.splice(i, 1); changed(); } }
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || !t.dataset.sch) return; const r = rows()[+t.dataset.i]; if (!r) return; if (t.dataset.sch === 'at') { if (hmOf(t.value) == null) return; r.at = t.value; } else { if (!t.value) return; r.th = t.value; } changed(); });
  return { tick, html, add, del, active, label, get current(){ return current(); } };
})();
const Alarm = (() => {
  let ringing = null;
  const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const songs = () => S.media.filter(m => m.kind !== 'video' || true).slice().sort((a, b) => String(a.title).localeCompare(String(b.title)));
  // what to play: the playlist or the song you chose — or, if that is gone, everything
  function source(){
    const v = String(S.settings.alarmSrc || ''), id = v.slice(v.indexOf(':') + 1);
    if (v.startsWith('pl:')) { const p = plById(id); if (p && p.songs.some(mediaById)) return { ids: p.songs.filter(mediaById), src: { type: 'playlist', id: p.id }, name: p.name }; }
    if (v.startsWith('song:')) { const m = mediaById(id); if (m) return { ids: [m.id], src: { type: 'mix', id: 'alarm', name: 'Alarm' }, name: m.title }; }
    const first = S.playlists.find(p => p.songs.some(mediaById)); if (first && !v) return { ids: first.songs.filter(mediaById), src: { type: 'playlist', id: first.id }, name: first.name };
    const allIds = S.media.filter(m => m.blob instanceof Blob).map(m => m.id); return allIds.length ? { ids: allIds, src: { type: 'mix', id: 'all', name: 'All your songs' }, name: 'All your songs' } : null;
  }
  const whenLine = () => { const t = hmOf(S.settings.alarmAt); if (t == null) return 'Choose a time.'; const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), done = S.settings.alarmLast === today(); return `Rings ${m < t && !done ? 'today' : 'tomorrow'} at ${hmText(t)}. Wave has to be open then — it can be minimised or in widget mode${window.WaveAndroid || PHONE_VOLUME ? '. On a phone, keep Wave on the screen and the phone plugged in: a sleeping phone stops Wave’s clock' : ''}.`; };
  function html(){
    const v = String(S.settings.alarmSrc || ''), pls = S.playlists.filter(p => p.songs.some(mediaById));
    const opt = (val, name) => `<option value="${esc(val)}"${val === v ? ' selected' : ''}>${esc(name)}</option>`;
    return `<div class="stack" id="almBox"><div class="sch-row alm"><div class="alm-f"><span class="alm-k">Wake-up time</span>${timePick('data-alm="at"', hmOf(S.settings.alarmAt) != null ? S.settings.alarmAt : '07:00', 'Wake-up time')}</div><div class="alm-f"><span class="alm-k">What to play</span><select class="field" data-alm="src" aria-label="What to play">${source() ? '' : '<option value="">Add some songs first</option>'}${pls.length ? `<optgroup label="A playlist">${pls.map(p => opt('pl:' + p.id, p.name)).join('')}</optgroup>` : ''}${S.media.length ? `<optgroup label="One song">${songs().map(m => opt('song:' + m.id, m.title + (m.artist ? ' — ' + m.artist : ''))).join('')}</optgroup>` : ''}</select></div></div>
      <p class="sub sch-now" id="almNow">${esc(whenLine())}</p><div class="btnrow"><button class="btn sm ghost" data-act="alarmTest">${ic('play', 15)}Try it now</button></div></div>`;
  }
  function armed(){ const st = S.settings; if (!st.alarmSrc) { const s0 = source(); if (s0 && s0.src.type === 'playlist') st.alarmSrc = 'pl:' + s0.src.id; } const t = hmOf(st.alarmAt), d = new Date(); st.alarmLast = t != null && d.getHours() * 60 + d.getMinutes() >= t ? today() : ''; saveSettings(); }   // (switched on after today's time: the first ring is tomorrow)
  function stop(){ if (!ringing) return; ringing = null; const e = $('#alarmCard'); if (e) { e.classList.remove('on'); setTimeout(() => e.remove(), 260); } }
  function ring(test){
    const s0 = source(); if (!s0) { if (test) toast('Add some songs first — then the alarm has something to play'); return false; }
    try { if (S.settings.volume < 20 && !PHONE_VOLUME) Player.setVolume(50); } catch (e) {}
    try { Player.start(s0.ids, s0.src, s0.ids[0]); } catch (e) { return false; }
    stop(); ringing = { at: Date.now() }; try { closeModal(); } catch (e) {}
    const el = document.createElement('div'); el.id = 'alarmCard'; el.className = 'alarm'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', 'Alarm');
    el.innerHTML = `<div class="al-box"><div class="al-ic">${ic('clock', 30)}</div><p class="al-k">${test ? 'This is how your alarm rings' : 'Alarm'}</p><h2>${esc(hmText(new Date().getHours() * 60 + new Date().getMinutes()))}</h2><p class="al-t">Playing <b>${esc(s0.name)}</b></p><div class="al-btns"><button type="button" class="btn ghost" data-al="stop">Stop the music</button><button type="button" class="btn primary" data-al="keep">Keep it playing</button></div></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
    el.addEventListener('click', e => { const b = e.target.closest('[data-al]'); if (!b) return; if (b.dataset.al === 'stop') { try { Player.pause(); } catch (er) {} } stop(); });
    return true;
  }
  function tick(){
    const st = S.settings; if (!st.alarmOn || DEMO || !S.user) return; const t = hmOf(st.alarmAt); if (t == null) return;
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), k = today(d); if (st.alarmLast === k || m < t || m - t > 10) return;   // (more than ten minutes late — the computer was asleep: that ring is skipped)
    st.alarmLast = k; saveSettings(); ring(false); try { if ($('#almBox')) rerenderKeepScroll(); } catch (e) {}
  }
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || !t.dataset.alm) return; const st = S.settings; if (t.dataset.alm === 'at') { if (hmOf(t.value) == null) return; st.alarmAt = t.value; } else st.alarmSrc = t.value; armed(); const n = $('#almNow'); if (n) n.textContent = whenLine(); });
  addEventListener('keydown', e => { if (ringing && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } }, true);
  return { tick, html, ring, stop, armed, source, get ringing(){ return !!ringing; } };
})();
const Clockwork = (() => { let t = 0; const beat = () => { try { Sched.tick(); } catch (e) {} try { Alarm.tick(); } catch (e) {} }; return { start(){ clearInterval(t); t = setInterval(beat, 15000); setTimeout(beat, 1200); }, stop(){ clearInterval(t); t = 0; }, beat }; })();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { try { Clockwork.beat(); } catch (e) {} } });
/* ----- full screen: Wave fills the whole screen and the window's own bar at the top is hidden ----- */
const FullScreen = (() => {
  const native = () => (DESKTOP && typeof DESKTOP.fullScreen === 'function' ? DESKTOP : null);   // (computer app 1.6.12 and newer: the window itself goes full screen, and stays that way the next time Wave opens)
  const can = () => !DEMO && !window.WaveAndroid && !isIOS && (!!native() || (!!DESKTOP && !!document.documentElement.requestFullscreen));
  let now = false;
  function heard(v){ now = !!v; if (!!S.settings.fullScreen !== now) { S.settings.fullScreen = now; saveSettings(); try { if ($('#page-settings.on')) rerenderKeepScroll(); } catch (e) {} } }
  function set(want, byHand){
    if (!can() || want === now) return; const n = native();
    if (n) { try { Promise.resolve(n.fullScreen(want)).then(v => { if (typeof v === 'boolean') now = v; }).catch(() => {}); } catch (e) {} now = want; return; }
    if (!byHand) return;   // (an older computer app: the page can only do this right after a click or a key press)
    try { const p = want ? document.documentElement.requestFullscreen() : document.exitFullscreen(); if (p && p.catch) p.catch(() => heard(!!document.fullscreenElement)); } catch (e) {}
  }
  try { const n = native(); if (n && n.onFullScreen) n.onFullScreen(heard); } catch (e) {}
  document.addEventListener('fullscreenchange', () => { if (!native()) heard(!!document.fullscreenElement); });
  addEventListener('keydown', e => { if (e.key !== 'F11' || !can() || e.repeat) return; e.preventDefault(); setSetting('fullScreen', !S.settings.fullScreen); try { if ($('#page-settings.on')) rerenderKeepScroll(); } catch (er) {} });
  return { can, set, boot(){ if (S.settings.fullScreen && native()) set(true); }, get on(){ return now; } };
})();
/* ----- "Set up Wave for this device": a short speed check, then the settings that suit what it found ----- */
const AutoTune = (() => {
  const KEYS = ['quality', 'fps', 'blur', 'starDensity', 'pauseIdle', 'lensing', 'reduceMotion'];
  const rate = ms => new Promise(done => { let n = 0, t0 = 0; const step = t => { if (!t0) t0 = t; n++; if (t - t0 >= ms) return done((n - 1) * 1000 / (t - t0)); requestAnimationFrame(step); }; requestAnimationFrame(step); });
  function choose(fps, hz, d){
    const slow = fps < hz * .62 || d.cores <= 2 || (d.mem && d.mem <= 2), fast = fps >= hz * .93 && d.cores >= 6 && (!d.mem || d.mem >= 8) && !d.phone;
    if (slow) return { tier: 'light', set: { quality: 'low', fps: 30, blur: false, starDensity: 50, pauseIdle: true, lensing: false, reduceMotion: fps < hz * .35 } };
    if (fast) return { tier: 'full', set: { quality: 'high', fps: hz > 75 ? 0 : 60, blur: true, starDensity: 100, pauseIdle: false, lensing: true, reduceMotion: false } };
    return { tier: 'balanced', set: { quality: 'medium', fps: 60, blur: true, starDensity: d.phone ? 70 : 100, pauseIdle: !!d.phone, lensing: !d.phone, reduceMotion: false } };
  }
  const NAMES = { light: 'Light — everything that costs speed is turned down', balanced: 'Balanced — good looks, easy on the device', full: 'Full — everything on, this device has speed to spare' };
  const QN = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' };
  let busy = false;
  async function run(){
    if (busy) return; busy = true; const st = S.settings, before = Object.fromEntries(KEYS.map(k => [k, st[k]])), hole = hasHole();
    openModal(`<h3>Setting up Wave for this device</h3><p class="sub" id="atMsg">Checking how fast this device draws…</p><div class="at-bar"><i id="atBar"></i></div>`);
    const bar = p => { const b = $('#atBar'); if (b) b.style.width = p + '%'; };
    try {
      bar(8); const hz0 = await rate(500); bar(30);   // how often this screen can draw at all (with nothing heavy turned up)
      Object.assign(st, { quality: 'high', fps: 0, blur: true, starDensity: 100, lensing: true, pauseIdle: false, reduceMotion: false }); applySettings(); try { BH.repaint(); } catch (e) {}
      await rate(300); bar(45); const fps = await rate(1400); bar(92);   // …and how often with Wave's full look on
      const hz = Math.max(30, Math.min(240, Math.round(Math.max(hz0, fps) / 5) * 5)), d = { cores: navigator.hardwareConcurrency || 4, mem: navigator.deviceMemory || 0, phone: !!(window.WaveAndroid || PHONE_VOLUME) }, c = choose(fps, hz, d);
      if (!hole) HOLE_KEYS.forEach(k => { if (k in before) c.set[k] = before[k]; });   // (a theme with its own background: the black hole's options are left exactly as they were)
      Object.assign(st, c.set); saveSettings(); applySettings(); try { BH.repaint(); } catch (e) {} updateUndo(); bar(100);
      const same = KEYS.every(k => before[k] === st[k]);
      openModal(`<h3>Wave is set up for this device</h3><p class="sub">It drew ${Math.round(fps)} pictures a second with everything on${d.cores ? `, on ${d.cores} processor cores` : ''}${d.mem ? ` and ${d.mem >= 8 ? '8 GB or more' : d.mem + ' GB'} of memory` : ''}.</p>
        <div class="at-res"><b>${NAMES[c.tier]}</b><ul>${hole ? `<li>Black hole detail: ${QN[st.quality]}</li>` : ''}<li>Frame rate limit: ${st.fps ? st.fps + ' a second' : 'none'}</li><li>See-through blur: ${st.blur ? 'on' : 'off'}</li>${hole ? `<li>Light bending around the black hole: ${st.lensing ? 'on' : 'off'}</li>` : ''}<li>Pause the background when idle: ${st.pauseIdle ? 'on' : 'off'}</li>${st.reduceMotion ? '<li>Reduce motion: on</li>' : ''}</ul></div>
        <p class="sub" style="margin-top:10px">${same ? 'Those are the settings you already had.' : 'You can still change any of these on this page.'}</p><div class="m-row">${same ? '' : `<button class="btn ghost" id="atUndo">Put it back</button>`}<button class="btn primary" data-m="close">Done</button></div>`);
      const u = $('#atUndo'); if (u) u.onclick = () => { Object.assign(st, before); saveSettings(); applySettings(); try { BH.repaint(); } catch (e) {} closeModal(); try { rerenderKeepScroll(); } catch (e) {} toast('Your settings are back as they were'); };
      try { rerenderKeepScroll(); } catch (e) {}
    } catch (e) { Object.assign(st, before); saveSettings(); applySettings(); closeModal(); toast('The check could not finish — nothing was changed'); }
    busy = false;
  }
  return { run, choose, rate, KEYS };
})();
/* ----- Tools (in the queue): fix names, find duplicates, auto-import ----- */
const Tools = (() => {
  const songsOf = p => p ? p.songs.map(mediaById).filter(Boolean) : queue();
  async function open(p){
    try { await AutoImport.scan(true); } catch (e) {}
    const where = p ? 'this playlist' : 'your queue';
    openModal(`<h3>Tools</h3><p class="m-note">${p ? `For “${esc(p.name)}”.` : 'For your queue.'}</p><div class="tl-list">
      <button class="tl-item" data-tool="names">${ic('wand', 22)}<span><b>Fix song names and artists</b><small>Takes out “(Official Video)”, track numbers and the like, and puts artist and title the right way round. You see every change first</small></span></button>
      <button class="tl-item" data-tool="dupes">${ic('search', 22)}<span><b>Find duplicates</b><small>The same song more than once in ${where}</small></span></button>
      <button class="tl-item" data-tool="covers">${ic('image', 22)}<span><b>Cover pictures</b><small>Many song files carry their own cover picture. Wave uses it as the song’s picture — songs that already have a picture are left alone</small></span></button>
      <button class="tl-item" data-tool="folder">${ic('folder', 22)}<span><b>Auto-import from a folder</b><small>${esc(AutoImport.line())}</small></span></button>
      ${FixNames.canUndo ? `<button class="tl-item" data-tool="undo">${ic('undo', 22)}<span><b>Undo the last name fix</b><small>Puts back the names from before</small></span></button>` : ''}</div>
      <div class="m-row"><button class="btn ghost" data-m="close">Close</button></div>`);
    $('#modal').querySelectorAll('[data-tool]').forEach(b => b.onclick = async () => { const t = b.dataset.tool, list = songsOf(p);
      if (t === 'names') FixNames.open(list, p); else if (t === 'dupes') Dupes.open(list.map(m => m.id), p ? `“${p.name}”` : 'your queue'); else if (t === 'folder') AutoImport.open(); else if (t === 'covers') { closeModal(); coverSweep(); }
      else if (t === 'undo') { const n = await FixNames.undoLast(); closeModal(); toast(n ? `Put back ${plural(n, 'name')}` : 'Nothing to undo'); } });
  }
  return { open, songsOf };
})();

/* =====================================================================
   Build 50 — Background sound: something quiet for when no music is playing. It is made by Wave as it goes
   (so it never ends and never repeats), or it is your own file, looped with a soft cross-fade.
   It steps aside the moment a song starts, and comes back a few seconds after the music stops.
   ===================================================================== */
const Ambient = (() => {
  let want = false, idleSince = 0, unlocked = false, own = { a: null, b: null, url: '', t: 0 }, ownBlob = undefined, poll = 0;
  const st = () => S.settings;
  const level = () => Math.max(0, Math.min(1, (st().ambVol == null ? 40 : st().ambVol) / 100)) * .85 * ((() => { try { return Player.ducked ? .3 : 1; } catch (e) { return 1; } })());
  // two players taking turns, each fading into the other, so the loop has no gap
  async function ownFile(){ if (ownBlob !== undefined) return ownBlob; try { const b = await DB.get('kv', 'amb.' + S.user); ownBlob = b instanceof Blob ? b : null; } catch (e) { ownBlob = null; } return ownBlob; }
  function ownStop(){ clearInterval(own.t); own.t = 0; for (const k of ['a', 'b']) if (own[k]) { try { own[k].pause(); own[k].removeAttribute('src'); } catch (e) {} own[k] = null; } if (own.url) { try { URL.revokeObjectURL(own.url); } catch (e) {} own.url = ''; } }
  async function ownStart(){
    if (own.a || own.starting) return; own.starting = true; const b = await ownFile(); own.starting = false; if (!b || !want || own.a) return; own.url = URL.createObjectURL(b);
    const mk = () => { const a = new Audio(own.url); a.preload = 'auto'; a.volume = 0; return a; }; own.a = mk(); own.b = mk(); let cur = own.a, other = own.b, X = 3;
    try { await cur.play(); } catch (e) { ownStop(); return; }
    own.t = setInterval(() => { const tgt = want ? level() : 0, d = cur.duration; if (!isFinite(d) || d <= 0) { cur.volume = Math.max(0, Math.min(1, cur.volume + (tgt - cur.volume) * .1)); if (!want && cur.volume < .01) ownStop(); return; }
      X = Math.min(3, d / 4); const left = d - cur.currentTime;
      if (left <= X && other.paused) { try { other.currentTime = 0; other.play().catch(() => {}); } catch (e) {} }
      if (left <= X) { const f = 1 - Math.max(0, left / X); cur.volume = Math.max(0, Math.min(1, tgt * Math.cos(f * Math.PI / 2))); other.volume = Math.max(0, Math.min(1, tgt * Math.sin(f * Math.PI / 2))); if (left <= .06 || cur.ended) { try { cur.pause(); } catch (e) {} const x = cur; cur = other; other = x; } }
      else { cur.volume = Math.max(0, Math.min(1, cur.volume + (tgt - cur.volume) * .1)); if (!other.paused && other !== cur) { try { other.pause(); } catch (e) {} } }
      if (!want && cur.volume < .01) ownStop(); }, 60);
  }
  function apply(){
    const on = !!st().ambOn && !DEMO && !!S.user && !!st().ambOwnName;
    let busy = false; try { busy = Player.isPlaying() || !!Bus.video || !!$('#recap') || (typeof Studio !== 'undefined' && Studio.playing) || document.visibilityState !== 'visible'; } catch (e) {}
    if (busy || !on) idleSince = 0; else if (!idleSince) idleSince = Date.now();
    want = on && !busy && unlocked && Date.now() - idleSince >= 3500;
    if (want) ownStart();   // (its own timer fades it out and stops it once it is no longer wanted)
  }
  const unlock = () => { if (unlocked) return; unlocked = true; apply(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));
  function boot(){ ownBlob = undefined; ownStop(); clearInterval(poll); poll = setInterval(apply, 700); }
  async function pickFile(){ const i = document.createElement('input'); i.type = 'file'; i.accept = 'audio/*,.mp3,.m4a,.wav,.ogg,.flac,.opus,.aac'; i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return; if (f.size > 60e6) return toast('That file is big for a background sound — pick one under 60 MB');
      if (!await DB.put('kv', f, 'amb.' + S.user)) return; ownStop(); ownBlob = f; S.settings.ambOwnName = f.name.replace(/\.[^.]+$/, '').slice(0, 60); setSetting('ambOn', true); toast(`“${S.settings.ambOwnName}” is your background sound now`); try { rerenderKeepScroll(); } catch (e) {} }; i.click(); }
  async function clearFile(){ try { await DB.del('kv', 'amb.' + S.user); } catch (e) {} ownStop(); ownBlob = null; delete S.settings.ambOwnName; setSetting('ambOn', false); try { rerenderKeepScroll(); } catch (e) {} }
  return { boot, apply, pickFile, clearFile, get playing(){ return !!(want && own.a); }, get state(){ return { want, kind: own.a ? 'own' : '', unlocked }; } };
})();

