/* =====================================================================
   Online: accounts and Community (Supabase)
   Your music never leaves this device. The server keeps accounts, profiles and friends.
   Nothing is checked on a timer: everything is fetched when you open it or do something, and if the server can't be
   reached, everything that plays music keeps working.
   ===================================================================== */
const SB = { url: 'https://lshhahnufwjqiflmqbht.supabase.co', key: 'sb_publishable_YB_sBKgpl26-cgpJvRzLcQ_tbxCe_Jk', site: 'https://evillightskin.github.io/Wave/', dom: 'users.wave-mp4.invalid' };
const NO_NET = "Can't reach Wave's server. Check your internet and try again.";
/* =====================================================================
   Build 49 — favorites, smart playlists, cover pictures from song files, the duplicate finder, your own themes
   (with share codes) and Wave Recap. Everything here works on what is already on this device; nothing is sent anywhere.
   ===================================================================== */
const Fav = (() => {
  function paint(id){ const m = mediaById(id), on = !!(m && m.fav); $$(`[data-heart="${id}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Remove from Favorites' : 'Add to Favorites'); b.setAttribute('aria-pressed', String(on)); }); }
  async function toggle(id){ const m = mediaById(id); if (!m) return; if (m.fav) delete m.fav; else m.fav = Date.now(); paint(id); try { await DB.put('media', m); } catch (e) {} toast(m.fav ? 'Added to Favorites' : 'Removed from Favorites'); Smart.refresh(); }
  async function togglePl(id){ const p = plById(id); if (!p) return; if (p.fav) delete p.fav; else p.fav = Date.now(); try { await DB.put('playlists', p); } catch (e) {} toast(p.fav ? 'Playlist added to your favorites' : 'Playlist removed from your favorites'); try { renderPlaylistsPage(); } catch (e) {} }
  const btn = (m, size = 18) => `<button class="iconbtn favb${m.fav ? ' on' : ''}" data-heart="${m.id}" title="${m.fav ? 'Remove from Favorites' : 'Add to Favorites'}" aria-pressed="${!!m.fav}">${ic('heart', size)}</button>`;
  const plBtn = p => `<button class="plfav${p.fav ? ' on' : ''}" data-plheart="${p.id}" title="${p.fav ? 'Remove from your favorites' : 'Add to your favorites'}" aria-label="${p.fav ? 'Remove from your favorites' : 'Add to your favorites'}" aria-pressed="${!!p.fav}">${ic('heart', 15)}</button>`;
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-heart]'); if (b) { e.preventDefault(); e.stopPropagation(); toggle(b.dataset.heart); return; } const q = e.target.closest && e.target.closest('[data-plheart]'); if (q) { e.preventDefault(); e.stopPropagation(); togglePl(q.dataset.plheart); } }, true);
  return { toggle, togglePl, btn, plBtn, paint };
})();

/* ----- Smart playlists: lists Wave keeps for you — they fill themselves ----- */
const Smart = (() => {
  const KINDS = [['fav', 'Favorites', 'heart', 'Songs you gave a heart', 'Tap the heart on a song and it lands here.'], ['most', 'Most played', 'chart', 'What you play the most', 'Play some music and your most played songs gather here.'], ['recent', 'Recently added', 'plus', 'The newest songs in your library', 'Add some songs and the newest ones show up here.'], ['never', 'Never played', 'moon', 'Songs you haven’t played yet', 'Nothing left unplayed — you’ve heard them all.']];
  const mine = () => S.media.filter(m => !m.user || m.user === S.user);
  function plays(){ const out = {}; for (const d of Object.values(Stats.data?.days || {})) for (const [id, s] of Object.entries(d.songs || {})) out[id] = (out[id] || 0) + (+s.p || 0); return out; }
  function songs(kind){
    const all = mine(), pc = kind === 'most' || kind === 'never' ? plays() : null;
    if (kind === 'fav') return all.filter(m => m.fav).sort((a, b) => b.fav - a.fav);
    if (kind === 'most') return all.filter(m => pc[m.id] > 0).sort((a, b) => pc[b.id] - pc[a.id] || a.title.localeCompare(b.title)).slice(0, 50);
    if (kind === 'recent') return all.slice().sort((a, b) => (b.added || 0) - (a.added || 0) || (b.order || 0) - (a.order || 0)).slice(0, 50);
    if (kind === 'never') return all.filter(m => !(pc[m.id] > 0)).sort((a, b) => (b.added || 0) - (a.added || 0) || (b.order || 0) - (a.order || 0));
    return [];
  }
  const rowHTML = () => mine().length ? `<div class="smart-row" id="smartRow"><div class="smart-h">Smart playlists<small>They fill themselves</small></div><div class="smart-cards">${KINDS.map(([k, n, icn]) => `<button class="smart-card glass" data-smart="${k}"><span class="sm-ic">${ic(icn, 20)}</span><b>${n}</b><small>${plural(songs(k).length, 'song')}</small></button>`).join('')}</div></div>` : '<div id="smartRow" hidden></div>';
  function open(kind){
    const K = KINDS.find(x => x[0] === kind); if (!K) return; const list = songs(kind), pc = kind === 'most' ? plays() : null;
    openModal(`<h3 class="sm-title">${ic(K[2], 20)}<span>${K[1]}</span></h3><p class="m-note">${K[3]} · ${plural(list.length, 'song')}</p>
      <div class="lyr-tools"><button class="btn sm primary" data-smart-play="${kind}" ${list.length ? '' : 'disabled'}>${ic('play', 16)}Play</button><button class="btn sm ghost" data-smart-shuffle="${kind}" ${list.length ? '' : 'disabled'}>${ic('shuffle', 16)}Shuffle</button></div>
      <div class="smart-list">${list.length ? list.map((m, i) => `<div class="sm-song" data-smart-song="${m.id}" data-kind="${kind}" role="button" tabindex="0"><span class="n">${i + 1}</span>${songIcon(m)}<div class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>${pc ? `<span class="pc">${plural(pc[m.id], 'play')}</span>` : ''}${Fav.btn(m, 16)}</div>`).join('') : `<div class="empty">${K[4]}</div>`}</div>
      <div class="m-row"><button class="btn ghost" data-m="close">Close</button></div>`);
  }
  function play(kind, startId, shuffle){ const K = KINDS.find(x => x[0] === kind), ids = songs(kind).map(m => m.id); if (!K || !ids.length) return false; if (shuffle) { S.settings.shuffle = true; saveSettings(); } Player.start(ids, { type: 'mix', id: 'smart:' + kind, name: K[1] }, startId || undefined); closeModal(); return true; }
  document.addEventListener('click', e => { const t = e.target.closest ? e.target : null; if (!t) return; let b;
    if ((b = t.closest('[data-smart]'))) open(b.dataset.smart);
    else if ((b = t.closest('[data-smart-play]'))) play(b.dataset.smartPlay);
    else if ((b = t.closest('[data-smart-shuffle]'))) play(b.dataset.smartShuffle, null, true);
    else if ((b = t.closest('[data-smart-song]'))) play(b.dataset.kind, b.dataset.smartSong); });
  function refresh(){ const r = $('#smartRow'); if (r) r.outerHTML = rowHTML(); try { if (isOcean()) { gHeroKey = ''; renderGHome(); } } catch (e) {} }
  return { KINDS, songs, plays, rowHTML, open, play, refresh };
})();

/* ----- Cover pictures: the picture that comes inside a song file (MP3, M4A, FLAC) ----- */
const Cover = (() => {
  const u32 = (d, o) => ((d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) >>> 0, ss = (d, o) => ((d[o] & 127) << 21) | ((d[o + 1] & 127) << 14) | ((d[o + 2] & 127) << 7) | (d[o + 3] & 127);
  const img = d => { if (!d || d.length < 64) return null; const jpg = d[0] === 0xFF && d[1] === 0xD8, png = d[0] === 0x89 && d[1] === 0x50 && d[2] === 0x4E, webp = d[0] === 0x52 && d[1] === 0x49 && d[8] === 0x57; return jpg || png || webp ? new Blob([d], { type: jpg ? 'image/jpeg' : png ? 'image/png' : 'image/webp' }) : null; };
  function id3(d){
    if (d[0] !== 0x49 || d[1] !== 0x44 || d[2] !== 0x33) return null; const ver = d[3], end = Math.min(d.length, 10 + ss(d, 6)); let o = 10; if (ver > 2 && (d[5] & 0x40)) o += ver === 4 ? ss(d, 10) : u32(d, 10) + 4;
    while (o + (ver === 2 ? 6 : 10) < end) {
      const hdr = ver === 2 ? 6 : 10, id = String.fromCharCode(...d.subarray(o, o + (ver === 2 ? 3 : 4))), len = ver === 2 ? (d[o + 3] << 16) | (d[o + 4] << 8) | d[o + 5] : ver === 4 ? ss(d, o + 4) : u32(d, o + 4);
      if (!len || !/^[A-Z0-9]{3,4}$/.test(id)) break; const b = o + hdr, e = b + len; if (e > d.length) break;
      if (id === 'APIC' || id === 'PIC') { const enc = d[b]; let p = b + 1; if (id === 'PIC') p += 3; else { while (p < e && d[p]) p++; p++; } p++;
        if (enc === 1 || enc === 2) { while (p + 1 < e && (d[p] || d[p + 1])) p += 2; p += 2; } else { while (p < e && d[p]) p++; p++; }
        for (let k = Math.max(b + 2, p - 4); k < Math.min(e - 4, p + 12); k++) if ((d[k] === 0xFF && d[k + 1] === 0xD8) || (d[k] === 0x89 && d[k + 1] === 0x50)) { p = k; break; }   // (some writers are a byte or two off)
        const r = img(d.subarray(p, e)); if (r) return r; }
      o = e;
    }
    return null;
  }
  function flac(d){
    if (d[0] !== 0x66 || d[1] !== 0x4C || d[2] !== 0x61 || d[3] !== 0x43) return null; let o = 4;
    while (o + 4 <= d.length) { const last = d[o] & 0x80, type = d[o] & 0x7F, len = (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3], b = o + 4; if (b + len > d.length) break;
      if (type === 6) { let p = b + 4; p += 4 + u32(d, p); p += 4 + u32(d, p) + 16; const n = u32(d, p); p += 4; const r = img(d.subarray(p, p + n)); if (r) return r; }
      o = b + len; if (last) break; }
    return null;
  }
  function mp4(d){
    const box = (b, e, name) => { let o = b; while (o + 8 <= e) { let size = u32(d, o), h = 8; const t = String.fromCharCode(d[o + 4], d[o + 5], d[o + 6], d[o + 7]); if (size === 1) { size = u32(d, o + 8) * 4294967296 + u32(d, o + 12); h = 16; } else if (size === 0) size = e - o; if (size < h) return null; if (t === name) return [o + h, Math.min(e, o + size)]; o += size; } return null; };
    let r = box(0, d.length, 'moov'); for (const [n, skip] of [['udta', 0], ['meta', 0], ['ilst', 4], ['covr', 0], ['data', 0]]) { if (!r) return null; r = box(r[0] + skip, r[1], n); }
    return r ? img(d.subarray(r[0] + 8, r[1])) : null;
  }
  async function fromBlob(blob){
    try {
      if (!(blob instanceof Blob) || blob.size < 256) return null; const h = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      if (h[0] === 0x49 && h[1] === 0x44 && h[2] === 0x33) return id3(new Uint8Array(await blob.slice(0, Math.min(blob.size, 10 + ss(h, 6), 16e6)).arrayBuffer()));
      if (h[0] === 0x66 && h[1] === 0x4C && h[2] === 0x61 && h[3] === 0x43) return flac(new Uint8Array(await blob.slice(0, Math.min(blob.size, 12e6)).arrayBuffer()));
      if (h[4] === 0x66 && h[5] === 0x74 && h[6] === 0x79 && h[7] === 0x70) return blob.size > 160e6 ? null : mp4(new Uint8Array(await blob.arrayBuffer()));
    } catch (e) {}
    return null;
  }
  async function icon(blob){   // the picture, made small enough to keep with the song
    const pic = await fromBlob(blob); if (!pic) return null;
    try { const bm = await createImageBitmap(pic), s = Math.min(1, 360 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * s)); c.height = Math.max(1, Math.round(bm.height * s)); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); if (bm.close) bm.close(); return c.toDataURL('image/jpeg', .84); } catch (e) { return null; }
  }
  async function fill(list, step){ let n = 0, i = 0; for (const m of list) { i++; if (!m.icon && m.blob instanceof Blob) { const u = await icon(m.blob); if (u) { m.icon = u; n++; try { await DB.put('media', m); } catch (e) {} } } if (step) step(i, list.length, n); } return n; }
  return { fromBlob, icon, fill };
})();

/* ----- The duplicate finder: the same file more than once, and different files with the same name ----- */
const Dupes = (() => {
  const nk = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  function print(d){ let a = 2166136261, b = 5381; for (let i = 0; i < d.length; i++) { a = Math.imul(a ^ d[i], 16777619); b = (Math.imul(b, 33) ^ d[i]) | 0; } return (a >>> 0).toString(16) + '.' + (b >>> 0).toString(16) + '.' + d.length; }
  const same = (x, y) => { if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
  let scope = null, scopeName = '';
  async function scan(step, only){
    const all = S.media.filter(m => (!m.user || m.user === S.user) && (!only || only.has(m.id))), bySize = new Map(), files = [], inFile = new Map();
    for (const m of all) if (m.blob instanceof Blob) { const k = m.blob.size; if (!bySize.has(k)) bySize.set(k, []); bySize.get(k).push(m); }
    const cands = [...bySize.values()].filter(g => g.length > 1); let done = 0; const total = cands.reduce((a, g) => a + g.length, 0);
    for (const g of cands) { const groups = [];   // (same size: now read them and compare every byte)
      for (const m of g) { const d = new Uint8Array(await m.blob.arrayBuffer()), fp = print(d); let hit = groups.find(x => x.fp === fp && same(x.d, d)); if (hit) hit.list.push(m); else groups.push({ fp, d, list: [m] }); if (step) step(++done, total); }
      for (const x of groups) if (x.list.length > 1) { files.push(x.list); x.list.forEach(m => inFile.set(m.id, files.length - 1)); } }
    const byName = new Map(); for (const m of all) { const k = nk(m.title) + '|' + nk(m.artist); if (k.length < 3) continue; if (!byName.has(k)) byName.set(k, []); byName.get(k).push(m); }
    const names = [...byName.values()].filter(g => g.length > 1 && !(g.every(m => inFile.has(m.id)) && new Set(g.map(m => inFile.get(m.id))).size === 1));
    return { files, names, checked: all.length };
  }
  const where = m => { const w = S.playlists.filter(p => p.songs.includes(m.id)).map(p => p.name); if (m.inQueue !== false) w.push('the queue'); return w.length ? 'in ' + w.join(', ') : 'not in any playlist'; };
  // keep one, remove the others: every playlist that had a removed copy gets the kept one in its place
  async function merge(keepId, dropIds){
    const keep = mediaById(keepId); if (!keep) return 0; let n = 0;
    for (const id of dropIds) { const d = mediaById(id); if (!d || id === keepId) continue;
      for (const p of S.playlists) if (p.songs.includes(id)) { p.songs = p.songs.map(x => x === id ? keepId : x).filter((x, i, a) => a.indexOf(x) === i); p.updated = Date.now(); await DB.put('playlists', p); }
      if (d.inQueue !== false && keep.inQueue === false) keep.inQueue = true;
      if (!keep.fav && d.fav) keep.fav = d.fav; if (!keep.icon && d.icon) keep.icon = d.icon; if (!(keep.lyr && keep.lyr.text) && d.lyr && d.lyr.text) keep.lyr = d.lyr;
      d.inQueue = false; await DB.put('media', d); await cleanup([id]); n++; }
    await DB.put('media', keep); try { Lyr.forget(keepId); renderQueue(); renderPlaylistsPage(); renderGHome(); Player.markPlaying(); } catch (e) {}
    return n;
  }
  const groupHTML = (g, gi, kind) => `<div class="dp-group" data-dp-group="${kind}${gi}"><div class="dp-rows">${g.map((m, i) => `<label class="dp-row"><input type="radio" name="dp-${kind}${gi}" value="${m.id}" ${i === 0 ? 'checked' : ''}>${songIcon(m)}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)} · ${fmtBytes(m.size || (m.blob && m.blob.size) || 0)}${m.duration ? ' · ' + fmtDur(m.duration) : ''} · ${esc(where(m))}</small></span><em>Keep</em></label>`).join('')}</div><button class="btn sm ghost" data-dp-merge="${kind}${gi}">Keep the marked one, remove the other${g.length > 2 ? ' ' + (g.length - 1) : ''}</button></div>`;
  function open(only, label){ scope = only && only.length ? new Set(only) : only ? new Set() : null; scopeName = label || ''; return show(); }
  async function show(){
    openModal(`<h3>Duplicates${scope ? ' in ' + esc(scopeName) : ''}</h3><p class="m-note" id="dpState">Looking through your songs…</p><div class="dp-body" id="dpBody"></div><div class="m-row"><button class="btn ghost" data-m="close">Close</button></div>`);
    const r = await scan((i, n) => { const s = $('#dpState'); if (s) s.textContent = `Comparing files… ${i} of ${n}`; }, scope); if (!$('#dpBody')) return;
    const n = r.files.length + r.names.length; $('#dpState').textContent = n ? `${plural(r.checked, 'song')} checked · ${plural(n, 'set')} of duplicates` : `${plural(r.checked, 'song')} checked — no duplicates found.`;
    $('#dpBody').innerHTML = (r.files.length ? `<h4>The same file more than once</h4><p class="dp-note">These are exactly the same, byte for byte. Removing a copy loses nothing: playlists that had it get the one you keep.</p>${r.files.map((g, i) => groupHTML(g, i, 'f')).join('')}` : '')
      + (r.names.length ? `<h4>The same name, different files</h4><p class="dp-note">Same title and artist, but not the same file — they may be different versions. Listen before removing one.</p>${r.names.map((g, i) => groupHTML(g, i, 'n')).join('')}` : '');
  }
  document.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-dp-merge]'); if (!b) return; const g = b.closest('.dp-group'), keep = g.querySelector('input:checked'), ids = [...g.querySelectorAll('input')].map(i => i.value); if (!keep) return;
    if (!await confirmBox('Remove the other copies?', 'The marked song stays. The others are removed from Wave, and every playlist that had one gets the song you keep instead.', 'Remove', true)) { show(); return; }
    const n = await merge(keep.value, ids.filter(i => i !== keep.value)); toast(`Removed ${plural(n, 'copy').replace('copys', 'copies')}`); show(); });
  return { scan, merge, open, nk };
})();

/* ----- Library tools (Settings → Library): cover pictures and duplicates ----- */
async function coverSweep(){
  const list = S.media.filter(m => (!m.user || m.user === S.user) && !m.icon && m.blob instanceof Blob); if (!list.length) return toast('Every song already has a picture');
  toast(`Looking inside ${plural(list.length, 'song')}…`, 60000); const n = await Cover.fill(list);
  toast(n ? `Found a picture inside ${plural(n, 'song')}` : 'None of those files carry a picture', 3600); if (n) { try { renderQueue(); renderPlaylistsPage(); renderGHome(); Player.render(true); } catch (e) {} }
}

