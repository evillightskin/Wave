/* =====================================================================
   Setlist mode — a custom ordered run of songs. It is only a list of song ids kept on the side:
   the library and the playlists are never changed by it.
   ===================================================================== */
const Setlist = {
  ids(){ return (store.get('setlist.' + S.user) || []).filter(id => mediaById(id)); },
  save(ids){ store.set('setlist.' + S.user, ids); }
};
const setRow = (m, i, n) => `<div class="song set" data-mid="${m.id}" data-ctx="set"><span class="grip" data-drag title="Drag to reorder">${ic('grip', 16)}</span><span class="ord">${i + 1}</span><button class="rowplay" data-sl="play" data-icon="play" title="Play from here">${ic('play', 15)}</button>${songIcon(m)}
  <div class="meta"><div class="t">${esc(m.title)}</div><div class="r">${esc(m.artist)}</div></div><div class="qinfo"><span class="dur">${fmtDur(effLen(m))}</span></div>
  <div class="qbtns"><button class="iconbtn" data-sl="up" title="Move up" aria-label="Move up" ${i ? '' : 'disabled'}>${ic('up', 18)}</button><button class="iconbtn" data-sl="down" title="Move down" aria-label="Move down" ${i < n - 1 ? '' : 'disabled'}>${ic('down', 18)}</button><button class="iconbtn del" data-sl="rm" title="Take out of the setlist" aria-label="Take out of the setlist">${ic('x', 18)}</button></div></div>`;
const pickRow = (m, at) => `<div class="song spick${at >= 0 ? ' sel' : ''}" data-mid="${m.id}" data-ctx="pick" role="button" tabindex="0"><span class="ord${at >= 0 ? '' : ' off'}">${at >= 0 ? at + 1 : ic('plus', 14)}</span>${songIcon(m)}
  <div class="meta"><div class="t">${esc(m.title)}</div><div class="r">${esc(m.artist)}</div></div><div class="qinfo"><span class="dur">${fmtDur(effLen(m))}</span></div></div>`;
function renderSetlist(){
  const page = $('#page-playlists');
  page.innerHTML = `<button class="back" data-pp="back">${ic('back', 18)}All playlists</button>
    <div class="np-banner glass" id="npBanner" hidden></div>
    <div class="page-head"><div><h1 class="page-title">Setlist mode</h1><p class="sub" style="margin-top:6px;max-width:560px">Line songs up in your own order and play them — good for trying a sequence or a themed session. Your library and playlists are not changed.</p></div>
      <div class="head-btns"><button class="btn sm ghost" data-sl="clear">Clear</button><button class="btn sm primary" data-sl="start">${ic('play', 16)}Start Setlist</button></div></div>
    <div class="now-card glass" id="plNow" hidden style="margin-top:16px"></div>
    <section class="panel glass songs" style="margin-top:16px"><div class="q-head"><div><h2>Your setlist</h2><p class="sub" id="slCount"></p></div></div><div id="slList"></div></section>
    <section class="panel glass songs" style="margin-top:16px"><div class="song-tools"><label class="search">${ic('search', 16)}<input id="slSearch" placeholder="Search your songs" value="${esc(S.setSearch || '')}" autocomplete="off"></label><span class="note">Tap a song to add it or take it out</span></div><div id="slPick"></div></section>`;
  $('#slSearch').oninput = e => { S.setSearch = e.target.value; paintSet(); };
  paintSet(); Player.render(true); renderBanner();
}
function paintSet(){
  if (!$('#slList')) return;
  const ids = Setlist.ids(), q = (S.setSearch || '').trim().toLowerCase(), total = ids.reduce((a, id) => a + effLen(mediaById(id)), 0);
  const lib = S.media.slice().sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })).filter(m => !q || (m.title + ' ' + m.artist).toLowerCase().includes(q));
  $('#slCount').textContent = ids.length ? `${plural(ids.length, 'song')}${total ? ' · ' + fmtLong(total) : ''} · drag or use the arrows to change the order` : 'Nothing picked yet';
  $('#slList').innerHTML = ids.length ? ids.map((id, i) => setRow(mediaById(id), i, ids.length)).join('') : `<div class="empty" style="padding:22px 12px">Tap songs below to add them. Each one gets a number — that is the order they play in.</div>`;
  $('#slPick').innerHTML = S.media.length ? (lib.length ? lib.map(m => pickRow(m, ids.indexOf(m.id))).join('') : `<div class="empty">No songs match “${esc(S.setSearch)}”.</div>`) : `<div class="empty">Add songs on Home first.</div>`;
  $$('#page-playlists [data-sl="clear"], #page-playlists [data-sl="start"]').forEach(b => b.disabled = !ids.length);
  Player.markPlaying();
}
async function setlistClick(act, id, ctx){
  const ids = Setlist.ids(), i = ids.indexOf(id), src = { type: 'setlist' }, mine = Player.src?.type === 'setlist' && !!Player.cur();
  if (act === 'start') { if (!ids.length) return; if (mine) Player.toggle(); else Player.start(ids, src); return; }
  if (act === 'play') { if (mine && Player.cur().id === id) Player.toggle(); else Player.start(ids, src, id); return; }
  if (act === 'clear') { if (!ids.length || !await confirmBox('Clear the setlist?', 'This only empties the setlist. Your songs and playlists stay as they are.', 'Clear')) return; ids.length = 0; }
  else if (act === 'up' && i > 0) [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
  else if (act === 'down' && i >= 0 && i < ids.length - 1) [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]];
  else if (act === 'rm' && i >= 0) ids.splice(i, 1);
  else if (ctx === 'pick' && !act) { if (i >= 0) ids.splice(i, 1); else ids.push(id); }
  else return;
  Setlist.save(ids); Player.syncSet(ids); paintSet();
}

/* =====================================================================
   Milestones (Home): things you have done in Wave, the days you logged in, and your streak. Kept on this device only.
   ===================================================================== */
const MILES = [
  ['song1', 'Add your first song', 'songs', 1],
  ['inpl', 'Put a song in a playlist', 'inPl', 1],
  ['play10', 'Play 10 songs', 'plays', 10],
  ['play100', 'Play 100 songs', 'plays', 100],
  ['streak7', '7-day login streak', 'best', 7],
  ['streak30', '30-day login streak', 'best', 30]
];
function dayUsed(d){ return !!d && (d.app > 0 || d.listen > 0 || d.opens > 0); }
// a login day: you opened Wave (or came back to it) that day — not a day it only sat open or kept playing past midnight
function loginDay(d){ return !!d && d.opens > 0; }
function mileNumbers(saved){
  const days = Stats.data?.days || {}, keys = Object.keys(days).filter(k => loginDay(days[k])).sort();
  let plays = 0, listen = 0; for (const d of Object.values(days)) { plays += d.plays || 0; listen += d.listen || 0; }
  let best = 0, run = 0, prev = null;
  for (const k of keys) { const t = new Date(k + 'T12:00:00').getTime(); run = prev != null && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  const d = new Date(); if (!loginDay(days[dayKey(d)])) d.setDate(d.getDate() - 1);
  let streak = 0; while (loginDay(days[dayKey(d)])) { streak++; d.setDate(d.getDate() - 1); }
  const pk = saved?.peak || {};   // usage numbers older than about a year are dropped, so the highest totals seen are remembered here
  return { songs: S.media.length, pls: S.playlists.length, inPl: S.playlists.some(p => p.songs.some(id => mediaById(id))) ? 1 : 0,
    plays: Math.max(plays, pk.plays || 0), hours: Math.max(listen / 3600, pk.hours || 0), best: Math.max(best, pk.best || 0), logged: Math.max(keys.length, pk.logged || 0), streak };
}
/* ----- Picture widgets on Home: your own pictures — square, wide or tall — moved and zoomed the way you want.
   Kept on this device (the pictures in Wave's storage, the list with your profile). ----- */
const Wg = (() => {
  const SHAPES = { square: { W: 700, H: 700, l: 'Square' }, wide: { W: 1400, H: 700, l: 'Wide' }, tall: { W: 700, H: 1400, l: 'Tall' } };
  const key = () => 'widgets.' + S.user, list = () => (store.get(key()) || []).filter(w => w && w.id && SHAPES[w.shape]), save = l => store.set(key(), l);
  const urls = new Map();
  async function url(id){
    if (urls.has(id)) return urls.get(id);
    const b = await DB.get('kv', 'wg.' + id).catch(() => null), u = b instanceof Blob ? URL.createObjectURL(b) : ''; urls.set(id, u); return u;
  }
  // the pictures sit right on Home (no box): drag a picture's corner to make it bigger or smaller
  const BASE = { square: 240, wide: 440, tall: 220 };
  async function render(){
    const box = $('#wgBox'); if (!box || !S.user) return;
    const ws = list(), tiles = await Promise.all(ws.map(async (w, i) => { const u = await url(w.id); return u ? `<div class="wg-tile ${w.shape}" data-wg="${w.id}" style="width:${Math.round(w.w || BASE[w.shape])}px;aspect-ratio:${SHAPES[w.shape].W}/${SHAPES[w.shape].H}"><img src="${u}" alt="" draggable="false">
      <div class="wg-tools"><button data-wga="left" ${i ? '' : 'disabled'} aria-label="Move it left">${ic('back', 14)}</button><button data-wga="right" ${i < ws.length - 1 ? '' : 'disabled'} aria-label="Move it right">${ic('fwd', 14)}</button><button data-wga="redo" aria-label="Change the picture">${ic('image', 14)}</button><button data-wga="del" aria-label="Remove it">${ic('x', 14)}</button></div>
      <span class="wg-size" data-wgsize aria-hidden="true"></span></div>` : ''; }));
    box.innerHTML = tiles.join('') + `<button class="wg-add${ws.length ? ' small' : ''}" data-wga="add" aria-label="Add a picture">${ic('plus', 16)}<span>Add a picture</span></button>`;
  }
  // resizing: the corner handle, keeping the picture's shape
  { let rz = null;
    document.addEventListener('pointerdown', e => { const h = e.target.closest('[data-wgsize]'); if (!h) return; const t = h.closest('[data-wg]'); e.preventDefault(); rz = { t, id: t.dataset.wg, x: e.clientX, w: t.offsetWidth, max: Math.max(160, $('#wgBox').clientWidth), pid: e.pointerId }; try { h.setPointerCapture(e.pointerId); } catch (er) {} t.classList.add('sizing'); });
    document.addEventListener('pointermove', e => { if (!rz || e.pointerId !== rz.pid) return; const w = Math.max(110, Math.min(rz.max, rz.w + e.clientX - rz.x)); rz.t.style.width = Math.round(w) + 'px'; });
    const done = e => { if (!rz || (e && e.pointerId !== rz.pid)) return; const r = rz; rz = null; r.t.classList.remove('sizing'); const ws = list(), w = ws.find(x => x.id === r.id); if (w) { w.w = Math.round(r.t.offsetWidth); save(ws); } };
    document.addEventListener('pointerup', done); document.addEventListener('pointercancel', done);
  }
  const shape = () => new Promise(res => {
    openModal(`<h3>Add a picture to Home</h3><p class="sub">Pick its shape, then the picture. You can move and zoom it next, and make it any size on Home by dragging its corner.</p>
      <div class="wg-shapes">${Object.entries(SHAPES).map(([k, v]) => `<button class="wg-shape" data-shape="${k}"><i class="${k}"></i><b>${v.l}</b></button>`).join('')}</div>
      <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button></div>`);
    let got = false; $$('#modal [data-shape]').forEach(b => b.onclick = () => { got = true; closeModal(); res(b.dataset.shape); });
    const mo = new MutationObserver(() => { if (!document.querySelector('#modal .wg-shapes')) { mo.disconnect(); if (!got) res(null); } }); mo.observe($('#modal'), { childList: true });
  });
  // pick a picture and fit it to the shape; resolves to the picture (a Blob), or null if you changed your mind
  const picture = sh => new Promise(res => pickFile('image/*', async f => {
    if (!f) return res(null);
    if (f.size > 30 * 1048576) { toast('That picture is too big (30 MB at most)'); return res(null); }
    const u = URL.createObjectURL(f), img = await loadImg(u); if (!img || !img.naturalWidth) { URL.revokeObjectURL(u); toast("That picture can't be used"); return res(null); }
    const c = await cropImage(img, { ...SHAPES[sh], title: 'Your picture' }); URL.revokeObjectURL(u); if (!c) return res(null);
    let b = null; try { b = dataToBlob(c.toDataURL('image/jpeg', .88)); } catch (e) {} res(b);
  }));
  async function act(a, id){
    const ws = list(), i = ws.findIndex(w => w.id === id);
    if (a === 'add') {
      const sh = await shape(); if (!sh) return; const b = await picture(sh); if (!b) return;
      const nid = uid(); if (!await DB.put('kv', b, 'wg.' + nid)) return toast("Couldn't save it — this device may be out of space");
      save([...list(), { id: nid, shape: sh, w: BASE[sh] }]); render(); toast('Picture added to Home');
    }
    if (i < 0) return;
    if (a === 'left' || a === 'right') { const j = a === 'left' ? i - 1 : i + 1; if (j < 0 || j >= ws.length) return; [ws[i], ws[j]] = [ws[j], ws[i]]; save(ws); render(); }
    if (a === 'redo') { const b = await picture(ws[i].shape); if (!b) return; await DB.put('kv', b, 'wg.' + id); const old = urls.get(id); if (old) URL.revokeObjectURL(old); urls.delete(id); render(); }
    if (a === 'del') { if (!await confirmBox('Remove this picture?', 'It is taken off Home.', 'Remove', true)) return; await DB.del('kv', 'wg.' + id).catch(() => {}); const old = urls.get(id); if (old) URL.revokeObjectURL(old); urls.delete(id); save(ws.filter(w => w.id !== id)); render(); }
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-wga]'); if (!b || !b.closest('#wgBox')) return; act(b.dataset.wga, b.closest('[data-wg]')?.dataset.wg); });
  return { render, list };
})();
function renderMilestones(){
  const box = $('#mileBox'); if (!box || !S.user || !Stats.data) return;
  const saved = store.get('miles.' + S.user), n = mileNumbers(saved), got = { ...(saved?.got || {}) }, fresh = [];
  for (const [id, name, key, need] of MILES) if (n[key] >= need && !got[id]) { got[id] = Date.now(); fresh.push(name); }
  const peak = { plays: n.plays, hours: n.hours, best: n.best, logged: n.logged };
  if (!saved || fresh.length || JSON.stringify(peak) !== JSON.stringify(saved.peak)) store.set('miles.' + S.user, { got, peak });
  if (saved && fresh.length && !DEMO) setTimeout(() => toast(fresh.length === 1 ? `Milestone reached: ${fresh[0]}` : `${fresh.length} milestones reached`, 3200, 'miles'), 1400);   // (after any "added…" message)
  if (!$('#page-home').classList.contains('on')) return;
  // only days you actually logged in are shown: today, then each new day as you keep coming back (the last seven)
  const days = Stats.data.days, today = dayKey(new Date()), keys = [...new Set([...Object.keys(days).filter(k => loginDay(days[k])), today])].sort().slice(-7);
  const chips = keys.map(k => { const d = new Date(k + 'T12:00:00'); return `<i class="${k === today ? 'today' : ''}">${d.toLocaleDateString(undefined, { weekday: 'short' })} ${d.getDate()}</i>`; }).join('');
  box.innerHTML = `<div class="m-head"><h2>Milestones</h2><span>${MILES.filter(m => got[m[0]]).length} of ${MILES.length}</span></div>
    <div class="m-line"><span class="m-streak"><b>${n.streak}</b>day login streak</span><div class="m-days">${chips}</div></div>
    <div class="m-pills">${MILES.map(([id, name, key, need]) => { const ok = !!got[id]; return `<span class="mp${ok ? ' done' : ''}">${ic('check', 13)}${name}${need > 1 && !ok ? ` · ${Math.min(need, Math.floor(n[key]))}/${need}` : ''}</span>`; }).join('')}</div>`;
}

