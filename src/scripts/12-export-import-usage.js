/* =====================================================================
   Export / import (.wave files you can send to other people)
   ===================================================================== */
const MAGIC = 'WAVEMP4B';
function pack(meta, blobs){
  const files = []; let off = 0;
  for (const b of blobs) { files.push({ off, len: b.size, type: b.type }); off += b.size; }
  const head = new TextEncoder().encode(JSON.stringify({ ...meta, files })), len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, head.length);
  return new Blob([new TextEncoder().encode(MAGIC), len, head, ...blobs], { type: 'application/octet-stream' });
}
async function unpack(file){
  const pre = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (new TextDecoder().decode(pre.slice(0, 8)) !== MAGIC) throw new Error('not a Wave.mp4 file');
  const hl = new DataView(pre.buffer).getUint32(8), head = JSON.parse(await file.slice(12, 12 + hl).text()), base = 12 + hl;
  return { head, blobs: head.files.map(f => file.slice(base + f.off, base + f.off + f.len, f.type)) };
}
const safeName = s => String(s).replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().slice(0, 60) || 'Wave';
async function deliver(blob, name, text, saved){
  openModal(`<h3>Your file is ready</h3><p class="sub"><b>${esc(name)}</b> · ${fmtBytes(blob.size)}<br>${text || 'Send it to anyone with Wave.mp4 — they can bring it in with <b>Import</b>.'}${isIOS ? '<br>Tap Save file, then choose <b>Save to Files</b>.' : ''}</p>
    <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="dlSave">${ic('download', 16)}Save file</button></div>`);
  $('#dlSave').onclick = async () => {
    if (window.WaveAndroid && window.WaveAndroid.saveBegin) {   // the Android app: saved into Downloads, a piece at a time
      const A = window.WaveAndroid, b = $('#dlSave'); b.disabled = true; b.textContent = 'Saving…';
      try {
        if (!A.saveBegin(name, blob.type || 'application/octet-stream')) throw new Error('begin');
        const CH = 3 * 1024 * 1024;
        for (let o = 0; o < blob.size; o += CH) { const u = await blobToData(blob.slice(o, o + CH)); if (!A.saveChunk(u.slice(u.indexOf(',') + 1))) throw new Error('chunk'); }
        const where = A.saveEnd(); if (!where) throw new Error('end');
        closeModal(); toast('Saved to ' + where, 4200); saved?.();
      } catch (er) { try { A.saveCancel(); } catch (e2) {} b.disabled = false; b.innerHTML = `${ic('download', 16)}Save file`; toast('Couldn’t save the file — is there room on the phone?'); }
      return;
    }
    if (isIOS && navigator.canShare) {   // iPhone: the share sheet is the reliable way to put a file into Files / iCloud Drive
      try { const f = new File([blob], name, { type: 'application/octet-stream' }); if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); closeModal(); saved?.(); return; } }
      catch (er) { if (er && er.name === 'AbortError') return; }
    }
    const u = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: u, download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); closeModal(); saved?.();
  };
}
/* Full backup: one file with the profile, every song, playlists, settings and usage. A phone deletes a web app's storage together with the app,
   and gives web apps nowhere else to keep files, so a file the user saves themselves is the only thing that survives deleting Wave. */
async function exportEverything(){
  if (!S.user) return;
  const acc = accounts()[S.user] || {}, blobs = [], add = b => { blobs.push(b); return blobs.length - 1; };
  Stats.save();
  const bg = await DB.get('kv', 'bg').catch(() => null), banner = acc.banner ? await DB.get('kv', 'banner.' + S.user).catch(() => null) : null, pbg = acc.pbg ? await DB.get('kv', 'pbg.' + S.user).catch(() => null) : null;
  const meta = { kind: 'backup', version: 1, app: 'Wave.mp4', exported: Date.now(),
    profile: { name: acc.name, avatar: acc.avatar || null, tos: !!acc.tos, created: acc.created || Date.now(), bio: acc.bio || '', favs: acc.favs || [], banner: banner instanceof Blob ? add(banner) : null, pstyle: acc.pstyle || '', pcol: acc.pcol || null, pbg: pbg instanceof Blob ? add(pbg) : null },
    settings: S.settings, bg: bg instanceof Blob ? add(bg) : null, stats: Stats.data || null, resume: store.get('resume.' + S.user) || null,
    media: S.media.filter(m => m.blob).map(m => ({ id: m.id, order: m.order, title: m.title, artist: m.artist, icon: m.icon || null, fileName: m.fileName, ext: m.ext, type: m.type, kind: m.kind, size: m.size, duration: m.duration, trim: m.trim || null, lyr: m.lyr || null, inQueue: !!m.inQueue, added: m.added, fav: m.fav || 0, file: add(m.blob) })),
    playlists: S.playlists.map(pl => ({ id: pl.id, name: pl.name, songs: pl.songs, fx: pl.fx || null, pinned: pl.pinned || 0, fav: pl.fav || 0, created: pl.created, iconType: pl.iconType || '', icon: pl.icon ? add(pl.icon) : null })) };
  deliver(pack(meta, blobs), safeName(acc.name || 'Wave') + ' Wave backup.wave', `Your whole library: ${plural(meta.media.length, 'song')} and ${plural(meta.playlists.length, 'playlist')}. Keep it somewhere safe — after reinstalling Wave, tap <b>Restore it</b> on the first screen.`,
    () => { const all = accounts(); if (all[S.user]) { all[S.user].lastBackup = Date.now(); saveAccounts(all); } if ($('#page-settings').classList.contains('on')) renderSettings(); });
}
// fresh = from the first screen (creates or opens the profile in the backup); otherwise everything is added to the profile that is signed in
async function restoreBackup(head, blobs, fresh, tell){
  let id = S.user;
  if (fresh) {
    const all = accounts(), name = String(head.profile?.name || 'me').slice(0, 20);
    id = Object.keys(all).find(k => keyOf(all[k].name) === keyOf(name)) || uid();
    all[id] = { ...(all[id] || {}), name, avatar: head.profile?.avatar || all[id]?.avatar || null, tos: !!head.profile?.tos || !!all[id]?.tos, created: all[id]?.created || head.profile?.created || Date.now(), last: Date.now() };
    saveAccounts(all);
  }
  const [oldM, oldP] = await Promise.all([DB.all('media'), DB.all('playlists')]);
  const mine = new Set(oldM.filter(m => m.user === id).map(m => m.id)), taken = new Set(oldM.map(m => m.id)), map = {};
  let order = oldM.filter(m => m.user === id).reduce((a, m) => Math.max(a, m.order || 0), 0), n = 0;
  const list = (head.media || []).filter(x => x.file != null && blobs[x.file]);
  for (const x of list) {
    n++; if (tell && (n === 1 || n % 5 === 0 || n === list.length)) tell(`Restoring song ${n} of ${list.length}…`);
    if (x.id && mine.has(x.id)) { const o = oldM.find(m => m.id === x.id); if (o && o.trashed) { delete o.trashed; delete o.trashFrom; o.inQueue = x.inQueue !== false; await DB.put('media', o); } map[x.id] = x.id; continue; }   // already here (if it was waiting in the trash, the backup brings it back out)
    const nid = x.id && !taken.has(x.id) ? x.id : uid(); map[x.id] = nid;
    await DB.put('media', { id: nid, user: id, order: fresh ? (x.order || ++order) : ++order, title: x.title, artist: x.artist, icon: x.icon || null, fileName: x.fileName, ext: x.ext, type: x.type, kind: x.kind, size: x.size, duration: x.duration, ...(x.trim ? { trim: x.trim } : {}), ...(+x.fav > 0 ? { fav: +x.fav } : {}), ...(x.lyr && typeof x.lyr.text === 'string' ? { lyr: { text: x.lyr.text.slice(0, 60000), src: String(x.lyr.src || 'paste').slice(0, 12), ...(x.lyr.off ? { off: true } : {}) } } : {}), inQueue: !!x.inQueue, added: x.added || Date.now(), blob: new Blob([blobs[x.file]], { type: x.type || '' }) });
  }
  const plMine = new Set(oldP.filter(q => q.user === id).map(q => q.id)), plTaken = new Set(oldP.map(q => q.id)), pmap = {};
  for (const q of head.playlists || []) {
    if (q.id && plMine.has(q.id)) { const o = oldP.find(z => z.id === q.id); if (o && o.trashed) { delete o.trashed; await DB.put('playlists', o); } pmap[q.id] = q.id; continue; }
    const nid = q.id && !plTaken.has(q.id) ? q.id : uid(); pmap[q.id] = nid;
    await DB.put('playlists', { id: nid, user: id, name: q.name, songs: (q.songs || []).map(x => map[x]).filter(Boolean), fx: q.fx || { reverb: 0, room: 'hall' }, pinned: q.pinned || 0, ...(+q.fav > 0 ? { fav: +q.fav } : {}), created: q.created || Date.now(), updated: Date.now(), iconType: q.iconType || '', icon: q.icon != null && blobs[q.icon] ? new Blob([blobs[q.icon]], { type: q.iconType || '' }) : null });
  }
  if (!fresh && head.settings && Array.isArray(head.settings.myThemes) && S.user === id) {   // (added to a profile you already have: your settings stay, but the themes you made come along)
    try { const have = new Set((Array.isArray(S.settings.myThemes) ? S.settings.myThemes : []).map(t => t && t.id)), add = head.settings.myThemes.filter(t => t && typeof t === 'object' && t.id && t.look && !have.has(t.id)).slice(-24); if (add.length) { S.settings.myThemes = [...(Array.isArray(S.settings.myThemes) ? S.settings.myThemes : []), ...add].slice(-24); saveSettings(); } } catch (e) {}
  }
  if (fresh) {
    if (head.settings) { S.settings = { ...DEFAULTS, ...head.settings, keys: { ...DEFAULT_KEYS, ...(head.settings.keys || {}) } }; saveSettings(); }
    if (head.bg != null && blobs[head.bg]) { const bb = new Blob([blobs[head.bg]], { type: blobs[head.bg].type }); await DB.put('kv', bb, 'bg'); if (bgURL) URL.revokeObjectURL(bgURL); bgURL = URL.createObjectURL(bb); }
    if (head.stats && !store.get('stats.' + id)) store.set('stats.' + id, head.stats);
    { const pr = head.profile || {}, all = accounts(), a = all[id];   // the profile: bio, favorite songs (with the restored songs' ids) and banner
      if (a) { if (typeof pr.bio === 'string' && !a.bio) a.bio = pr.bio.slice(0, BIO_MAX); if (Array.isArray(pr.favs) && !(a.favs || []).length) a.favs = pr.favs.map(x => map[x]).filter(Boolean).slice(0, FAV_MAX);
        if (pr.banner != null && blobs[pr.banner] && !a.banner) { const bb = new Blob([blobs[pr.banner]], { type: blobs[pr.banner].type || 'image/jpeg' }); if (await DB.put('kv', bb, 'banner.' + id)) a.banner = Date.now(); }
        if (pr.pbg != null && blobs[pr.pbg] && !a.pbg) { const bb = new Blob([blobs[pr.pbg]], { type: blobs[pr.pbg].type || 'image/jpeg' }); if (await DB.put('kv', bb, 'pbg.' + id)) a.pbg = Date.now(); }
        if (!a.pstyle && ['colors', 'image'].includes(pr.pstyle)) a.pstyle = pr.pstyle;
        if (!a.pcol && Array.isArray(pr.pcol) && pr.pcol.every(isHex)) a.pcol = pr.pcol.slice(0, 2);
        saveAccounts(all); } }
    const r = head.resume; if (r && r.src) store.set('resume.' + id, { ...r, src: { ...r.src, id: pmap[r.src.id] || r.src.id }, ids: (r.ids || []).map(x => map[x] || x), order: (r.order || []).map(x => map[x] || x) });
    applySettings();
  }
  return { id, songs: list.length, playlists: (head.playlists || []).length };
}
$('#restoreBtn').addEventListener('click', () => $('#restoreIn').click());
$('#restoreIn').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('#loginErr').classList.remove('on');
  let data; try { data = await unpack(f); } catch (er) { return showErr('#loginErr', "That isn't a Wave.mp4 backup file."); }
  if (data.head.kind !== 'backup') return showErr('#loginErr', 'That file holds a ' + (data.head.kind === 'playlist' ? 'single playlist' : 'settings export') + ', not a full backup. Pick a username first, then bring it in with Import in Settings.');
  $('#loginBtn').disabled = $('#restoreBtn').disabled = true;
  try { const r = await restoreBackup(data.head, data.blobs, true, msg => hint('#userHint', '#userBox', msg, 'good')); startSession(r.id, true); resume(r.id); toast(`Welcome back — ${plural(r.songs, 'song')} and ${plural(r.playlists, 'playlist')} restored`, 3500); }
  catch (er) { showErr('#loginErr', "That backup couldn't be restored" + (/quota|space/i.test(String(er && er.name) + (er && er.message)) ? ': this device is out of storage.' : '.')); }
  $('#loginBtn').disabled = $('#restoreBtn').disabled = false;
});
// the last things the player did, small enough to fit one screenshot
function viewLog(){
  const rows = Log.lines.slice(-140).map(l => esc(l.replace(/ \| /, '\n   '))).join('\n');
  openModal(`<h3>Playback log</h3><p class="sub">Release ${RELEASE} · ${esc(deviceName())}. Take a screenshot of this right after something goes wrong.</p><pre style="max-height:56vh;overflow:auto;white-space:pre-wrap;word-break:break-word;font:10.5px/1.35 ui-monospace,Menlo,Consolas,monospace;background:var(--field);border:1px solid var(--line);border-radius:12px;padding:10px;margin:0 0 14px;color:var(--text)">${rows || 'Nothing has been played yet.'}</pre><div class="m-row"><button class="btn ghost" data-act="copyLog">Copy all</button><button class="btn primary" data-m="close">Done</button></div>`);
  const pre = $('#modal pre'); if (pre) pre.scrollTop = pre.scrollHeight;
}
async function copyLog(){
  const text = Log.text();
  try { await navigator.clipboard.writeText(text); toast('Playback log copied — paste it to the developer', 3000); }
  catch (er) { openModal(`<h3>Playback log</h3><p class="sub">Press and hold inside the box, choose Select All, then Copy.</p><textarea readonly style="width:100%;height:42vh;user-select:text;-webkit-user-select:text;font:12px/1.4 ui-monospace,Menlo,monospace;background:var(--field);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:10px">${esc(text)}</textarea><div class="m-row"><button class="btn primary" data-m="close">Done</button></div>`); }
}
async function exportPlaylist(p){
  const songs = p.songs.map(mediaById).filter(Boolean), blobs = [];
  const add = b => { blobs.push(b); return blobs.length - 1; };
  const meta = { kind: 'playlist', version: 1, app: 'Wave.mp4', exported: Date.now(),
    playlist: { name: p.name, iconType: p.iconType || '', icon: p.icon ? add(p.icon) : null, fx: p.fx || null },
    songs: songs.map(m => ({ title: m.title, artist: m.artist, icon: m.icon || null, fileName: m.fileName, ext: m.ext, type: m.type, kind: m.kind, size: m.size, duration: m.duration, trim: m.trim || null, lyr: m.lyr || null, file: add(m.blob) })) };
  toast('Packing your playlist…');
  deliver(pack(meta, blobs), safeName(p.name) + '.wave');
}
async function exportSettings(){
  const bg = await DB.get('kv', 'bg'), blobs = [];
  const meta = { kind: 'settings', version: 1, app: 'Wave.mp4', exported: Date.now(), settings: S.settings, bg: bg instanceof Blob ? (blobs.push(bg), 0) : null };
  deliver(pack(meta, blobs), 'Wave settings.wave');
}
$('#importIn').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !S.user) return;
  let data; try { data = await unpack(f); } catch (er) { return toast("That isn't a Wave.mp4 file"); }
  const { head, blobs } = data;
  if (head.kind === 'playlist') {
    let order = S.media.reduce((m, q) => Math.max(m, q.order || 0), 0);
    const ids = [];
    for (const s of head.songs || []) {
      if (s.file == null || !blobs[s.file]) continue;
      const m = { id: uid(), user: S.user, order: ++order, title: s.title, artist: s.artist, icon: s.icon, fileName: s.fileName, ext: s.ext, type: s.type, kind: s.kind, size: s.size, duration: s.duration, ...(s.trim ? { trim: s.trim } : {}), inQueue: false, blob: new Blob([blobs[s.file]], { type: s.type || '' }), added: Date.now() };
      S.media.push(m); await DB.put('media', m); ids.push(m.id);
    }
    scanVideo();
    const p = await createPlaylist(head.playlist?.name || 'Imported playlist', ids);
    if (head.playlist?.icon != null && blobs[head.playlist.icon]) { p.icon = new Blob([blobs[head.playlist.icon]], { type: head.playlist.iconType }); p.iconType = head.playlist.iconType; }
    if (head.playlist?.fx) p.fx = head.playlist.fx;
    await savePl(p); S.openPl = null; setPage('playlists'); toast(`Imported “${p.name}” with ${plural(ids.length, 'song')}`);
  } else if (head.kind === 'settings') {
    if (!await confirmBox('Import settings?', 'This replaces your current settings and background with the ones in this file.', 'Import')) return;
    S.settings = { ...DEFAULTS, ...head.settings, keys: { ...DEFAULT_KEYS, ...(head.settings?.keys || {}) } };
    if (head.bg != null && blobs[head.bg]) { const b = new Blob([blobs[head.bg]], { type: blobs[head.bg].type }); await DB.put('kv', b, 'bg'); if (bgURL) URL.revokeObjectURL(bgURL); bgURL = URL.createObjectURL(b); }
    saveSettings(); applySettings(); if ($('#page-settings').classList.contains('on')) { S.snapshot = JSON.stringify(S.settings); renderSettings(); } toast('Settings imported');
  } else if (head.kind === 'backup') {
    if (!await confirmBox('Restore this backup?', `It holds ${plural((head.media || []).length, 'song')} and ${plural((head.playlists || []).length, 'playlist')}. Everything is added to your library; songs and playlists you already have are left alone. Your settings stay as they are.`, 'Restore')) return;
    try { const r = await restoreBackup(head, blobs, false, msg => toast(msg, 1500)); await loadLibrary(); toast(`Restored ${plural(r.songs, 'song')} and ${plural(r.playlists, 'playlist')}`, 3000); }
    catch (er) { toast("That backup couldn't be restored — is the device out of storage?", 4000); }
  } else toast("That file type isn't supported");
});

/* =====================================================================
   Wrapped
   ===================================================================== */
function periodStart(kind){ const n = new Date(); let s; if (kind === 'week') { s = new Date(n); s.setDate(n.getDate() - (n.getDay() + 6) % 7); } else if (kind === 'month') s = new Date(n.getFullYear(), n.getMonth(), 1); else s = new Date(n.getFullYear(), 0, 1); s.setHours(0, 0, 0, 0); return s; }
function aggregate(kind){
  const start = dayKey(periodStart(kind)), days = Stats.data?.days || {};
  const tot = { app: 0, listen: 0, plays: 0, songs: {}, pls: {}, artists: {}, byDay: {}, byDayApp: {}, opens: 0, active: 0, h: new Array(24).fill(0) };
  for (const [k, d] of Object.entries(days)) {
    if (k < start) continue;
    tot.app += d.app; tot.listen += d.listen; tot.plays += d.plays; tot.byDay[k] = d.listen; tot.byDayApp[k] = d.app; tot.opens += d.opens || 0;
    if (d.app > 0 || d.listen > 0) tot.active++;
    if (d.h) d.h.forEach((v, i) => tot.h[i] += v || 0);
    for (const [id, s] of Object.entries(d.songs)) { const t = tot.songs[id] ||= { s: 0, p: 0 }; t.s += s.s; t.p += s.p; t.t = s.t; t.a = s.a; }
    for (const [id, s] of Object.entries(d.pls)) { const t = tot.pls[id] ||= { s: 0 }; t.s += s.s; t.n = s.n || t.n; }
    for (const [a, s] of Object.entries(d.artists)) tot.artists[a] = (tot.artists[a] || 0) + s;
  }
  return tot;
}
function chartData(kind, byDay){
  const s = periodStart(kind), out = [];
  if (kind === 'week') for (let i = 0; i < 7; i++) { const d = new Date(s); d.setDate(s.getDate() + i); out.push([d.toLocaleDateString(undefined, { weekday: 'short' }), byDay[dayKey(d)] || 0]); }
  else if (kind === 'month') { const n = new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate(); for (let i = 1; i <= n; i++) { const d = new Date(s.getFullYear(), s.getMonth(), i); out.push([i % 5 === 1 ? String(i) : '', byDay[dayKey(d)] || 0]); } }
  else for (let m = 0; m < 12; m++) { let sum = 0; for (const [k, v] of Object.entries(byDay)) if (+k.slice(5, 7) === m + 1) sum += v; out.push([new Date(2000, m, 1).toLocaleDateString(undefined, { month: 'narrow' }), sum]); }
  return out;
}
function dayStreak(){
  const days = Stats.data?.days || {}, used = k => dayUsed(days[k]);
  const d = new Date(); if (!used(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (used(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function renderWrapped(){
  const page = $('#usageBox'); if (!page || !S.user) return;
  Stats.save();
  const kind = S.wrapped, t = aggregate(kind), s0 = periodStart(kind);
  const label = kind === 'week' ? `Week of ${s0.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}` : kind === 'month' ? s0.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : String(s0.getFullYear());
  const topSongs = Object.entries(t.songs).sort((a, b) => b[1].s - a[1].s).slice(0, 5);
  const topPl = Object.entries(t.pls).sort((a, b) => b[1].s - a[1].s)[0];
  const topArtist = Object.entries(t.artists).filter(([a]) => a && a !== 'Unknown artist').sort((a, b) => b[1] - a[1])[0];
  const icon = (id, s) => { const m = mediaById(id); return songIcon(m || { title: s.t || '?', artist: s.a || '', icon: null }); };
  const bars = (data, cls) => { const max = Math.max(1, ...data.map(c => c[1])); return `<div class="chart${cls ? ' ' + cls : ''}">${data.map(([l, v]) => `<div title="${fmtLong(v)}"><i style="height:${(v / max * 100).toFixed(1)}%"></i><span>${esc(l)}</span></div>`).join('')}</div>`; };
  const head = `<div class="wr-head"><div><p class="wr-period">${esc(label)}</p></div>
    <div class="seg">${[['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([v, l]) => `<button data-wr="${v}" class="${kind === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
  if (t.app < 1 && !t.plays && t.listen < 1) { page.innerHTML = head + `<div class="empty"><div class="big">${ic('chart', 30)}</div><b>No usage yet</b>Use Wave this ${kind} and come back to see how much you use it and on which days.</div>`; return; }
  const ps = topPl && plById(topPl[0]);
  const busiest = Object.entries(t.byDayApp).sort((a, b) => b[1] - a[1])[0];
  const busyDate = busiest && busiest[1] > 0 ? new Date(busiest[0] + 'T12:00:00') : null;
  const wd = new Array(7).fill(0); for (const [k, v] of Object.entries(t.byDayApp)) wd[(new Date(k + 'T12:00:00').getDay() + 6) % 7] += v;
  const wdNames = [1, 2, 3, 4, 5, 6, 7].map(i => new Date(2024, 0, i).toLocaleDateString(undefined, { weekday: 'short' }));   // 1 Jan 2024 was a Monday
  const topWd = wd.indexOf(Math.max(...wd));
  const hasHours = t.h.some(v => v > 0), hourLbl = h => h % 6 ? '' : (h === 0 ? '12am' : h === 12 ? '12pm' : h < 12 ? h + 'am' : (h - 12) + 'pm');
  const topHour = t.h.indexOf(Math.max(...t.h)), hourName = h => (h % 12 || 12) + (h < 12 ? 'am' : 'pm');
  const streak = dayStreak();
  page.innerHTML = head + `<div class="wr-grid">
    <div class="wr-card wide glass wr-hero"><small>Time in Wave.mp4</small><div class="wr-big"><span>${fmtLong(t.app)}</span></div><p class="sub" style="margin-top:8px">Used on ${plural(t.active, 'day')}${t.opens ? ' · opened ' + plural(t.opens, 'time') : ''} · about ${fmtLong(t.app / Math.max(1, t.active))} on a day you use it</p></div>
    <div class="wr-card third glass"><small>Listening</small><div class="wr-big" style="font-size:28px">${fmtLong(t.listen)}</div><p class="sub">${plural(t.plays, 'song')} played · ${plural(Object.keys(t.songs).length, 'different song')}</p></div>
    <div class="wr-card third glass"><small>Busiest day</small>${busyDate ? `<div class="wr-big" style="font-size:24px">${esc(busyDate.toLocaleDateString(undefined, { weekday: 'long' }))}</div><p class="sub">${esc(busyDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))} · ${fmtLong(busiest[1])}</p>` : '<p class="sub">—</p>'}</div>
    <div class="wr-card third glass"><small>Days in a row</small><div class="wr-big" style="font-size:28px">${streak}</div><p class="sub">${streak > 1 ? 'days in a row with Wave open' : streak === 1 ? 'Come back tomorrow to make it two' : 'Open Wave tomorrow to start a streak'}</p></div>
    <div class="wr-card wide glass"><small>Time in the app ${kind === 'year' ? 'by month' : 'by day'}</small>${bars(chartData(kind, t.byDayApp), kind === 'month' ? 'tight' : '')}</div>
    ${kind !== 'week' ? `<div class="wr-card glass"><small>Which days you use it most</small>${bars(wd.map((v, i) => [wdNames[i], v]))}<p class="sub" style="margin-top:10px">${wd[topWd] > 0 ? 'Mostly on ' + esc(new Date(2024, 0, topWd + 1).toLocaleDateString(undefined, { weekday: 'long' })) + 's' : ''}</p></div>` : ''}
    ${hasHours ? `<div class="wr-card ${kind !== 'week' ? '' : 'wide '}glass"><small>Time of day</small>${bars(t.h.map((v, i) => [hourLbl(i), v]), 'tight')}<p class="sub" style="margin-top:10px">Mostly around ${hourName(topHour)}</p></div>` : ''}
    <div class="wr-card wide glass"><small>Listening ${kind === 'year' ? 'by month' : 'by day'}</small>${bars(chartData(kind, t.byDay), kind === 'month' ? 'tight' : '')}</div>
    <div class="wr-card glass"><small>Top artist</small>${topArtist ? `<div class="wr-big" style="font-size:24px;word-break:break-word">${esc(topArtist[0])}</div><p class="sub">${fmtLong(topArtist[1])}</p>` : '<p class="sub">Add artist names to your songs to see this.</p>'}</div>
    <div class="wr-card glass"><small>Top playlist</small>${topPl ? `<div class="wr-top">${ps ? plIcon(ps) : `<div class="picon" style="background:${grad(topPl[1].n || '?')};width:64px;height:64px;border-radius:14px">${ic('music', 26)}</div>`}<div class="meta"><b>${esc(ps?.name || topPl[1].n || 'Deleted playlist')}</b><span class="sub">${fmtLong(topPl[1].s)}</span></div></div>` : '<p class="sub">—</p>'}</div>
    <div class="wr-card glass"><small>Most played song</small>${topSongs[0] ? `<div class="wr-top">${icon(...topSongs[0])}<div class="meta"><b>${esc(topSongs[0][1].t)}</b><span class="sub">${esc(topSongs[0][1].a)}<br>${plural(topSongs[0][1].p, 'play')} · ${fmtLong(topSongs[0][1].s)}</span></div></div>` : '<p class="sub">—</p>'}</div>
    <div class="wr-card glass"><small>Top songs</small><div class="wr-list">${topSongs.map(([id, s], i) => `<div class="wr-li"><span class="n">${i + 1}</span>${icon(id, s)}<div class="meta"><div class="t">${esc(s.t)}</div><div class="r">${esc(s.a)} · ${fmtLong(s.s)}</div></div></div>`).join('') || '<p class="sub">—</p>'}</div></div>
  </div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-wr]'); if (b) { S.wrapped = b.dataset.wr; renderWrapped(); } });

