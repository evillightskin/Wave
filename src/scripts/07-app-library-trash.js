/* =====================================================================
   App
   ===================================================================== */
let clockT;
const curAcc = () => accounts()[S.user];
async function enterApp(id){
  S.user = id; S.openPl = null;
  try { const b1 = launchBack(), b2 = guardTheme(); if (b1 || b2) applySettings(); } catch (e) {}   // (Cosmic is only for the account it was made for: anyone else who opens Wave on it gets OG)
  const acc = curAcc();
  $('#greetName').textContent = acc.name;
  setTimeout(() => { try { Assist.syncWake(); } catch (e) {} }, 800);
  paintAvatar(); Stats.load(); Stats.open(); renderVersion(); loadBanner(); store.del('dev');   // (developer mode is gone: badges come from your Wave account)
  updateClock(); clearInterval(clockT); clockT = setInterval(updateClock, 1000);
  setPage('home'); show('app'); try { Lock.gate(); } catch (e) {}
  try { navigator.storage?.persist?.(); } catch (e) {}
  if (!db && !DEMO) setTimeout(() => toast("This browser isn't letting Wave save — your music won't stay after closing", 5000), 800);
  await loadLibrary();
  try { const r0 = store.get('resume.' + S.user), id0 = r0 && r0.order && r0.order[r0.i]; if (id0 && S.settings.resume !== false) await Promise.race([Mp3Fix.one(mediaById(id0), true), new Promise(z => setTimeout(z, 1500))]); } catch (e) {}   // (the song you left off in is put right before it is loaded)
  Player.restore(); renderMilestones(); Wg.render(); setTimeout(() => { try { Mp3Fix.sweep(); } catch (e) {} }, 6000);
  { const qp = $('#qPanel'); if (qp) { const open = !!store.get('qOpen'); qp.classList.toggle('q-open', open); $('#qMore')?.setAttribute('aria-expanded', open); } }
  if (Online.on && !DEMO) { const a = curAcc(); if (a.sendPic) { setAcc({ sendPic: undefined }); pushPic('avatar'); pushProfile(true); } checkInbox(); Mod.start(); }
  try { AutoImport.boot(); Ambient.boot(); PlPos.boot(); } catch (e) {}
  try { Clockwork.start(); FullScreen.boot(); } catch (e) {}
  if (S.welcome && S.welcome === S.user) { S.welcome = null; setTimeout(openInvite, 700); }   // a brand-new profile gets an invitation to the Discord server
  try { IosNote.boot(); } catch (e) {}
}
function openInvite(){
  openModal(`<h2>Welcome to Wave.mp4</h2>
    <p class="sub" style="margin:6px 0 16px;line-height:1.5">You're in. Come join the Discord server — updates, help, and everyone else who uses Wave.</p>
    <a class="btn primary full" href="https://discord.gg/nFFr3zE9Dg" target="_blank" rel="noopener noreferrer" data-m="close" style="margin-bottom:10px">Join the Discord server</a>
    <button class="btn ghost full" data-m="close">Maybe later</button>`);
}
function paintAvatar(){
  const acc = curAcc(); if (!acc) return;
  $$('.avatar').forEach(av => { av.title = acc.name; av.innerHTML = acc.avatar ? `<img src="${acc.avatar}" alt="">` : esc(initial(acc.name)); });
}
function updateClock(){
  const st = S.settings, now = new Date(), h = now.getHours();
  const late = h >= 22 || h < 4;   // morning from 4:00, afternoon from 12:00, "Late night?" from 22:00
  $('#greetWord').textContent = late ? 'Late night?' : h < 12 ? 'Good morning' : 'Good afternoon';
  $('#greetSep').textContent = late ? ' ' : ', ';
  const loc = Lang.code === 'en' ? undefined : Lang.code;
  $('#dateText').textContent = st.showDate ? now.toLocaleDateString(loc, { weekday: 'long', month: 'long', day: 'numeric' }) : '';
  $('#timeText').textContent = st.showTime ? now.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit', second: st.showSeconds ? '2-digit' : undefined, hour12: !st.clock24 }) : '';
  $('#dateDot').hidden = !(st.showDate && st.showTime);
  $('#dateLine').hidden = !(st.showDate || st.showTime);
}
function setPage(p, sure){
  if (p === 'studio' && STUDIO_OFF) p = 'home';   // (switched off for now)
  if (p === 'wrapped' || p === 'usage') { openSetAt('usage'); return; }   // (Usage lives in Settings now)
  const was = ($('.page.on')?.id || '').slice(5);
  Sel.stop();
  if (was && was !== p && p === 'settings') S.lastPage = was;
  if (was === 'community' && p !== 'community' && !DEMO) Net.sleep();   // (Community is the only part of Wave that uses the internet)
  document.body.classList.toggle('cm-on', p === 'community');
  setTimeout(() => { try { PlBg.sync(); } catch (e) {} }, 0);
  $$('.nav button[data-page]').forEach(b => b.classList.toggle('on', b.dataset.page === p));
  $$('.page').forEach(pg => pg.classList.toggle('on', pg.id === 'page-' + p));
  $('#content').scrollTop = 0;
  if (p === 'settings') { S.snapshot = JSON.stringify(S.settings); renderSettings(); }
  if (p === 'playlists') renderPlaylistsPage();
  if (p === 'home') { renderMilestones(); renderGHome(); }
  if (p === 'community') renderCommunity();
  if (p === 'cinema') { if (window.WaveCinema) WaveCinema.render(); else $('#page-cinema').innerHTML = `<h1 class="page-title">Cinema</h1><div class="empty"><div class="big">${ic('film', 30)}</div><b>Cinema isn\'t installed</b>The file cinema.js is missing next to index.html. Upload it and reopen Wave.</div>`; }
  else if (window.WaveCinema) WaveCinema.leave();
  try { if (p === 'studio') Studio.render(); else Studio.leave(); } catch (e) {}
}
$$('.nav button[data-page]').forEach(b => b.addEventListener('click', () => { if (b.dataset.page === 'playlists') { S.openPl = null; S.setView = false; S.songSearch = ''; } if (b.dataset.page === 'community') { S.cmView = 'home'; S.profEdit = false; } if (b.dataset.page === 'settings') { S.setOpen = false; $('#page-settings').classList.remove('sec-open'); } setPage(b.dataset.page); }));
function logout(){
  try { Mod.stop(); Recap.close(); Car.close(); Studio.close(); } catch (e) {}
  if (window.WaveCinema) WaveCinema.leave(true);
  if (Online.on && !DEMO) Net.signOut();
  Object.assign(CM, { tab: 'people', q: '', list: null, page: 0, more: false, friends: null, invites: null, person: null, err: '', hide: null, stale: false }); Online.inbox = { invites: 0, requests: 0 }; paintInbox(); S.cmView = null;
  Player.stop(); Stats.save(); Stats.data = null;
  store.del('session'); ss.del(); clearInterval(clockT); S.user = null; S.media = []; S.playlists = []; try { Assist.syncWake(); Assist.close(); } catch (e) {}
  $('#lUser').value = ''; $('#lPass').value = '';
  closeModal(); go('login');
}

/* =====================================================================
   Library: media files + playlists
   ===================================================================== */
const AUDIO_EXT = 'mp3 m4a m4b aac wav wave flac ogg oga opus spx wma aif aiff aifc alac amr awb ape wv tta ac3 eac3 dts mp2 mpa caf au snd ra mka weba dsf'.split(' ');
const VIDEO_EXT = 'mp4 m4v mov qt webm mkv avi divx wmv asf 3gp 3g2 flv f4v ts mts m2ts mpg mpeg mpe vob ogv rm rmvb dv mxf'.split(' ');
const MIME = { mp3:'audio/mpeg', m4a:'audio/mp4', aac:'audio/aac', wav:'audio/wav', flac:'audio/flac', ogg:'audio/ogg', oga:'audio/ogg', opus:'audio/ogg; codecs=opus', wma:'audio/x-ms-wma', aif:'audio/aiff', aiff:'audio/aiff', mp4:'video/mp4', m4v:'video/mp4', mov:'video/quicktime', webm:'video/webm', mkv:'video/x-matroska', avi:'video/x-msvideo', wmv:'video/x-ms-wmv', '3gp':'video/3gpp', flv:'video/x-flv', ts:'video/mp2t', ogv:'video/ogg', mka:'audio/x-matroska', weba:'audio/webm' };
const extOf = n => (String(n).match(/\.([^.\/]+)$/) || [, ''])[1].toLowerCase();
const isMedia = f => /^(audio|video)\//.test(f.type || '') || AUDIO_EXT.includes(extOf(f.name)) || VIDEO_EXT.includes(extOf(f.name));
const probe = document.createElement('audio');
const canPlay = (type, ext) => !!probe.canPlayType(type || MIME[ext] || '');
const mediaById = id => S.media.find(m => m.id === id);
const plById = id => S.playlists.find(p => p.id === id);
const queue = () => S.media.filter(m => m.inQueue !== false).sort((a, b) => a.order - b.order);
const urls = new Map();
function mediaURL(m){ if (m.url) return m.url; if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.blob)); return urls.get(m.id); }
/* ----- Wave's own copy -----
   A song you have just added is first held as the file it came from (your Downloads, the auto-import folder, a USB stick, a phone's file picker).
   If that file is moved, renamed, changed or deleted afterwards — or the phone takes its permission back — it can't be read any more, although Wave
   has stored its own copy: the song "can't be played" until Wave is restarted, and nothing about it can be saved. So as soon as the copy is stored,
   Wave lets go of the outside file and uses its own copy. The same step is the first aid when a song will not load. */
const Own = (() => {
  const later = [];   // addresses that were still loaded in the player when their song changed files: freed once nothing uses them
  const using = u => { try { return Player.uses(u); } catch (e) { return false; } };
  function tidy(){ for (let i = later.length - 1; i >= 0; i--) if (!using(later[i])) { try { URL.revokeObjectURL(later[i]); } catch (e) {} later.splice(i, 1); } }
  function drop(id){ const u = urls.get(id); if (u) { urls.delete(id); later.push(u); } tidy(); }
  async function adopt(m){
    try {
      if (!db || DEMO || !m || !m.id) return false;
      const rec = await DB.get('media', m.id);
      if (!rec || !(rec.blob instanceof Blob) || !rec.blob.size) return false;
      if (mediaById(m.id) !== m) return false;
      m.blob = rec.blob; if (!m.size) m.size = rec.blob.size; drop(m.id); return true;
    } catch (e) { return false; }
  }
  return { adopt, drop, tidy, get waiting(){ return later.length; } };
})();
/* Video files (MP4, MOV, M4V) carry a picture track next to the sound. An iPhone treats those as video: it reads the whole picture too,
   which is slow from storage and is exactly what gets stalled or paused when the app is in the background.
   Wave finds the picture track(s) and labels them as unused space in the copy it hands to the player (4 bytes each; your file is not changed),
   so the phone sees a normal audio file. */
const fourcc = (dv, o) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
async function videoTraks(blob){
  try {
    const size = blob.size; if (size < 64) return [];
    const rd = async (o, n) => new DataView(await blob.slice(o, Math.min(size, o + n)).arrayBuffer());
    let off = 0, moov = null;
    for (let g = 0; g < 400 && off + 8 <= size; g++) {
      const h = await rd(off, 16); if (h.byteLength < 8) break;
      let sz = h.getUint32(0), hdr = 8; const type = fourcc(h, 4);
      if (!g && !['ftyp', 'moov', 'mdat', 'free', 'skip', 'wide', 'pnot'].includes(type)) return [];   // not an MP4/MOV file
      if (sz === 1) { if (h.byteLength < 16) break; sz = h.getUint32(8) * 4294967296 + h.getUint32(12); hdr = 16; } else if (sz === 0) sz = size - off;
      if (sz < hdr) break;
      if (type === 'moof') return [];   // streamed-style file: leave it alone
      if (type === 'moov') { moov = { off, sz }; break; }
      off += sz;
    }
    if (!moov || moov.sz > 96 * 1048576 || moov.off + moov.sz > size) return [];
    const dv = await rd(moov.off, moov.sz);
    const kids = (a, b) => { const out = []; let p = a; for (let g = 0; g < 20000 && p + 8 <= b; g++) { let sz = dv.getUint32(p), hdr = 8; const type = fourcc(dv, p + 4); if (sz === 1) { if (p + 16 > b) break; sz = dv.getUint32(p + 8) * 4294967296 + dv.getUint32(p + 12); hdr = 16; } else if (sz === 0) sz = b - p; if (sz < hdr || p + sz > b) break; out.push({ type, p, hdr, end: p + sz }); p += sz; } return out; };
    const top = kids(dv.getUint32(0) === 1 ? 16 : 8, dv.byteLength);
    if (top.some(x => x.type === 'mvex')) return [];
    const vid = []; let audio = 0;
    for (const tr of top) {
      if (tr.type !== 'trak') continue;
      const inTrak = kids(tr.p + tr.hdr, tr.end), mdia = inTrak.find(x => x.type === 'mdia'); if (!mdia) continue;
      const hdlr = kids(mdia.p + mdia.hdr, mdia.end).find(x => x.type === 'hdlr'); if (!hdlr || hdlr.p + hdlr.hdr + 12 > hdlr.end) continue;
      const kind = fourcc(dv, hdlr.p + hdlr.hdr + 8);
      if (kind === 'soun') { if (inTrak.some(x => x.type === 'tref')) return []; audio++; }
      else if (kind === 'vide') vid.push(moov.off + tr.p + 4);
    }
    return audio && vid.length ? vid : [];
  } catch (e) { return []; }
}
function audioOnly(blob, offs){
  const parts = [], free = new Uint8Array([0x66, 0x72, 0x65, 0x65]); let p = 0;
  for (const o of offs.slice().sort((a, b) => a - b)) { parts.push(blob.slice(p, o), free); p = o + 4; }
  parts.push(blob.slice(p));
  return new Blob(parts, { type: /^video\/mp4$/i.test(blob.type) ? 'audio/mp4' : blob.type });
}
let VT = null, vtBusy = false;
async function scanVideo(){
  if (vtBusy) return; vtBusy = true;
  try {
    if (!VT) VT = (await DB.get('kv', 'vt').catch(() => null)) || {};
    let dirty = false;
    for (const m of S.media.slice()) {
      if (m.vt !== undefined) continue;
      if (VT[m.id]) m.vt = VT[m.id];
      else { m.vt = m.blob ? await videoTraks(m.blob) : []; VT[m.id] = m.vt; dirty = true; }
      if (isIOS && m.vt.length && urls.has(m.id) && Player.cur()?.id !== m.id) { URL.revokeObjectURL(urls.get(m.id)); urls.delete(m.id); }   // next time it is loaded, the audio-only copy is used
    }
    if (dirty) await DB.put('kv', VT, 'vt').catch(() => {});
  } catch (e) {}
  vtBusy = false;
  if (S.media.some(m => m.vt === undefined)) scanVideo();
}
// One address per playlist picture, for as long as it is that picture. (Until build 62 every save of the playlist — each song taken out — made a new
// address, so the picture was loaded again: it blinked, and a moving one started over.)
const plIconSeen = new Map();
function plIconURL(p){
  const had = plIconSeen.get(p.id); if (had && had[0] === p.icon) return had[1];
  if (had) { const old = had[1]; setTimeout(() => { try { URL.revokeObjectURL(old); } catch (e) {} }, 8000); }
  const u = URL.createObjectURL(p.icon); plIconSeen.set(p.id, [p.icon, u]); return u;
}
function parseName(n){
  const base = n.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = base.split(/\s+[-–—]\s+/);
  return parts.length > 1 ? { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() } : { artist: 'Unknown artist', title: base || n };
}
function getDuration(blob){ return new Promise(r => {
  const a = document.createElement('audio'), u = URL.createObjectURL(blob); let done = false;
  const fin = d => { if (done) return; done = true; a.removeAttribute('src'); try { a.load(); } catch (e) {} URL.revokeObjectURL(u); r(isFinite(d) ? d : 0); };
  a.preload = 'metadata'; a.onloadedmetadata = () => fin(a.duration); a.onerror = () => fin(0); setTimeout(() => fin(0), 8000); a.src = u;
}); }
async function loadLibrary(){
  const [media, pls] = await Promise.all([DB.all('media'), DB.all('playlists')]);
  const old = media.filter(m => m.vox || m.voxNo); if (old.length) { old.forEach(m => { delete m.vox; delete m.voxNo; }); DB.putMany('media', old); }   // (copies left by the removed "Vocals" feature: freed)
  const mine = media.filter(m => m.user === S.user && !m.cinema), myPls = pls.filter(p => p.user === S.user);
  S.media = mine.filter(m => !m.trashed);
  S.trash = { media: mine.filter(m => m.trashed), pls: myPls.filter(p => p.trashed) };   // (deleted in the last 30 days: kept, but out of sight)
  for (const m of S.media) if (m.mv) { DB.del('kv', 'mv.' + m.id); delete m.mv; DB.put('media', m); }   // (music videos belonged to the Ambient theme, which was taken out)
  S.playlists = myPls.filter(p => !p.trashed).sort((a, b) => a.created - b.created);
  try { await Trash.purge(); } catch (e) {}
  renderQueue(); renderPlaylistsPage(); scanVideo();
}
// a song that is in no playlist and not in the queue any more leaves the library: it goes to the trash, where it waits 30 days ("from": where it was taken out of, so Restore can put it back there)
async function cleanup(ids, from){
  for (const id of ids) {
    const m = mediaById(id); if (!m) continue;
    if (m.inQueue !== false || S.playlists.some(p => p.songs.includes(id))) continue;
    Player.removeIds([id]);
    S.media = S.media.filter(x => x.id !== id); await Trash.song(m, from);
    if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
  }
}
/* ----- Trash: a deleted song or playlist waits here for 30 days before it is really gone ----- */
const Trash = (() => {
  const DAYS = 30, KEEP = DAYS * 864e5;
  const box = () => S.trash || (S.trash = { media: [], pls: [] });
  const left = x => Math.max(1, Math.ceil(((x.trashed || 0) + KEEP - Date.now()) / 864e5));
  const count = () => box().media.length + box().pls.length;
  const size = () => box().media.reduce((a, m) => a + ((m.blob && m.blob.size) || 0), 0);
  async function song(m, from){ m.trashed = Date.now(); m.trashFrom = from || null; m.inQueue = false; box().media.push(m); await DB.put('media', m); }
  async function playlist(p){ p.trashed = Date.now(); box().pls.push(p); await DB.put('playlists', p); }
  // back where it was: the playlist it was taken out of if that is still there, otherwise the queue
  async function restoreSong(id, quiet){
    const b = box(), m = b.media.find(x => x.id === id); if (!m) return false; b.media = b.media.filter(x => x !== m);
    const f = m.trashFrom, p = f && f.pl ? plById(f.pl) : null; delete m.trashed; delete m.trashFrom;
    if (p) { m.inQueue = false; if (!p.songs.includes(m.id)) { p.songs.push(m.id); await savePl(p); } } else m.inQueue = true;
    if (!S.media.some(x => x.id === m.id)) S.media.push(m); await DB.put('media', m); if (!quiet) after(); return p ? p.name : true;
  }
  async function restorePl(id){
    const b = box(), p = b.pls.find(x => x.id === id); if (!p) return false; b.pls = b.pls.filter(x => x !== p); delete p.trashed;
    for (const sid of p.songs) { const m = b.media.find(x => x.id === sid); if (!m) continue; b.media = b.media.filter(x => x !== m); delete m.trashed; delete m.trashFrom; m.inQueue = false; if (!S.media.some(x => x.id === m.id)) S.media.push(m); await DB.put('media', m); }
    p.songs = p.songs.filter(sid => mediaById(sid)); S.playlists.push(p); S.playlists.sort((a, c) => a.created - c.created); await DB.put('playlists', p); after(); return true;
  }
  async function wipeSong(m){ box().media = box().media.filter(x => x !== m); await DB.del('media', m.id); }
  async function wipePl(p){ box().pls = box().pls.filter(x => x !== p); await DB.del('playlists', p.id); try { await DB.del('kv', 'plbg.' + p.id); } catch (e) {} }
  async function purge(){ const b = box(), now = Date.now(); for (const m of b.media.slice()) if (now - (m.trashed || 0) >= KEEP) await wipeSong(m); for (const p of b.pls.slice()) if (now - (p.trashed || 0) >= KEEP) await wipePl(p); }
  async function empty(){ for (const m of box().media.slice()) await wipeSong(m); for (const p of box().pls.slice()) await wipePl(p); }
  function after(){ try { renderQueue(); renderPlaylistsPage(); Player.markPlaying(); } catch (e) {} try { if ($('#trashBtn')) rerenderKeepScroll(); } catch (e) {} }
  const when = x => { const n = left(x); return n === 1 ? 'removed for good tomorrow' : `${n} days left`; };
  function listHTML(q){
    const b = box(), all = [...b.pls.map(p => ({ p, t: p.trashed || 0 })), ...b.media.map(m => ({ m, t: m.trashed || 0 }))].sort((x, y) => y.t - x.t);
    if (!all.length) return `<p class="tb-none">The trash is empty.</p>`;
    const f = String(q || '').trim().toLowerCase(), items = f ? all.filter(it => (it.p ? it.p.name : it.m.title + ' ' + (it.m.artist || '')).toLowerCase().includes(f)) : all;
    if (!items.length) return `<p class="tb-none">Nothing in the trash matches “${esc(String(q).trim())}”.</p>`;
    return `<div class="tb-list">${items.map(it => it.p
      ? `<div class="tb-row" data-tb-pl="${it.p.id}"><span class="tb-ic">${ic('list', 18)}</span><span class="tb-t"><b>${esc(it.p.name)}</b><small>Playlist · ${plural(it.p.songs.length, 'song')} · ${when(it.p)}</small></span><button class="btn sm ghost" data-tb="restore">Restore</button><button class="btn sm ghost tb-del" data-tb="delete" aria-label="Delete “${esc(it.p.name)}” for good">${ic('trash', 15)}</button></div>`
      : `<div class="tb-row" data-tb-song="${it.m.id}"><span class="tb-ic">${it.m.icon ? `<img src="${it.m.icon}" alt="">` : ic('music', 18)}</span><span class="tb-t"><b>${esc(it.m.title)}</b><small>${esc(it.m.artist || '')}${it.m.artist ? ' · ' : ''}${when(it.m)}</small></span><button class="btn sm ghost" data-tb="restore">Restore</button><button class="btn sm ghost tb-del" data-tb="delete" aria-label="Delete “${esc(it.m.title)}” for good">${ic('trash', 15)}</button></div>`).join('')}</div>`;
  }
  // (keep: what you had typed in the search and how far the list was scrolled — so the trash comes back exactly where you were after a question)
  function open(keep){
    const k = keep && typeof keep.top === 'number' ? keep : null;
    openModal(`<h3>Trash</h3><p class="sub" id="tbSub"></p><label class="search tb-find" id="tbFindBox" hidden>${ic('search', 16)}<input id="tbFind" placeholder="Search the trash" autocomplete="off" spellcheck="false" maxlength="80"></label><div id="tbBody"></div><div class="m-row"><button class="btn ghost" id="tbEmpty">${ic('trash', 15)}Empty the trash</button><button class="btn primary" data-m="close">Done</button></div>`);
    if (k) { const c = $('#modal .m-card'); if (c) c.style.animation = 'none'; }   // (back from a question: the box does not slide in again)
    const find = $('#tbFind'); find.value = k ? k.q || '' : '';
    const paint = top => { const n = count(), was = $('#tbBody .tb-list'), at = top != null ? top : was ? was.scrollTop : 0;
      $('#tbSub').textContent = `Songs and playlists you delete wait here for ${DAYS} days, then they are removed for good.` + (n ? ` They use ${fmtBytes(size())} on this device until then.` : '');
      $('#tbFindBox').hidden = !n; $('#tbBody').innerHTML = listHTML(find.value); $('#tbEmpty').hidden = !n;
      const l = $('#tbBody .tb-list'); if (l) l.scrollTop = at; };   // (the list stays where you were)
    const here = () => ({ q: find.value, top: ($('#tbBody .tb-list') || {}).scrollTop || 0 });
    paint(k ? k.top : 0);
    find.oninput = () => paint(0);
    $('#tbBody').onclick = async e => {
      const b = e.target.closest('[data-tb]'); if (!b) return; const row = b.closest('.tb-row'), pid = row.dataset.tbPl, sid = row.dataset.tbSong;
      if (b.dataset.tb === 'restore') { b.disabled = true; if (pid) { await restorePl(pid); toast('Playlist restored'); } else { const r = await restoreSong(sid); toast(typeof r === 'string' ? `Restored to “${r}”` : 'Restored to your queue'); } if ($('#tbBody')) paint(); return; }
      const p = pid && box().pls.find(x => x.id === pid), m = sid && box().media.find(x => x.id === sid), nm = p ? p.name : m ? m.title : ''; if (!p && !m) return;
      const at = here();
      if (!await confirmBox(`Delete “${nm}” for good?`, p ? 'The playlist is removed from this device now. This can’t be undone. Its songs that are in the trash stay there.' : 'The song is removed from this device now. This can’t be undone.', 'Delete for good', true)) return open(at);
      if (p) await wipePl(p); else await wipeSong(m); after(); open(at);
    };
    $('#tbEmpty').onclick = async () => { const n = count(); if (!n) return; const at = here(); if (!await confirmBox('Empty the trash?', `${plural(n, 'thing')} in it ${n === 1 ? 'is' : 'are'} removed from this device now. This can’t be undone.`, 'Empty the trash', true)) return open(at); await empty(); after(); toast('The trash is empty'); open(); };
  }
  return { DAYS, song, playlist, restoreSong, restorePl, purge, empty, open, count, left, size, get media(){ return box().media; }, get pls(){ return box().pls; } };
})();

