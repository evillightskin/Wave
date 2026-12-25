/* ---------- queue ---------- */
async function addFiles(fileList){
  if (!S.user) return;
  const all = [...fileList], picked = all.filter(isMedia).sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }));
  const skipped = all.length - picked.length;
  if (!picked.length) { toast(skipped ? 'No audio or video files found there' : 'Nothing to add'); return; }
  const files = await prepareFiles(picked, 'audio');   // the desktop app converts files that can't play as they are
  if (!files.length || !S.user) return;
  let order = S.media.reduce((m, q) => Math.max(m, q.order || 0), 0);
  const added = files.map(f => {
    const ext = extOf(f.name), { title, artist } = parseName(f.name);
    return { id: uid(), user: S.user, order: ++order, title, artist, icon: null, fileName: f.name, ext, type: f.type || MIME[ext] || '', inQueue: true,
      kind: (f.type || '').startsWith('video') || VIDEO_EXT.includes(ext) ? 'video' : 'audio', size: f.size, duration: 0, blob: f, added: Date.now() };
  });
  S.media.push(...added); renderQueue();
  toast(`Added ${plural(files.length, 'file')} to your queue${skipped ? ` (skipped ${skipped} non-media)` : ''}`);
  await DB.putMany('media', added); scanVideo();
  for (const it of added) await Own.adopt(it);   // (stored: from here on Wave uses its own copy, not the file each song was added from)
  let i = 0;
  const worker = async () => { while (i < added.length) { const it = added[i++]; try { await Mp3Fix.one(it, true); } catch (e) {} it.duration = await getDuration(it.blob); if (mediaById(it.id) === it) await DB.put('media', it); $$(`.song[data-mid="${it.id}"] .dur`).forEach(d => d.textContent = fmtDur(it.duration)); updateQueueTotals(); } };
  await Promise.all([worker(), worker(), worker()]);
  if (S.settings.autoCover !== false) { try { const n = await Cover.fill(added.filter(m => mediaById(m.id))); if (n) { renderQueue(); try { Player.render(true); } catch (e) {} } } catch (e) {} }   // (the picture that came inside the file)
}
function updateQueueTotals(){
  const q = queue(), n = q.length, total = q.reduce((a, x) => a + (x.duration || 0), 0), size = q.reduce((a, x) => a + (x.size || 0), 0);
  $('#qCount').innerHTML = n ? `${plural(n, 'song')} waiting<span class="q-tail"> · add them to a playlist to play</span>` : 'Nothing here yet';
  $('#qTotal').textContent = n ? `${total ? fmtLong(total) + ' · ' : ''}${fmtBytes(size)}` : '';
}
function renderQueue(){
  const q = queue();
  $('#qList').innerHTML = q.length ? q.map(m => songRow(m, 'queue')).join('') :
    `<button class="drop" id="dropZone"><span class="big">${ic('upload', 30)}</span><b>Drop songs or folders here</b>or tap to choose files. Any audio or video file works. Videos play as audio only.</button>`;
  $('#addAllPl').hidden = !q.length; $('#selBtn').hidden = !q.length; $('#qFoot').hidden = !q.length; $('#qPanel')?.classList.toggle('q-empty', !q.length);
  updateQueueTotals(); renderMilestones(); Sel.refresh('#qList'); renderGHome();
}
async function removeFromQueue(ids, silent){
  try { if (Preview.on && ids.includes(Preview.id)) Preview.stop(true); } catch (e) {}   // (the song you are hearing a preview of leaves the queue: it stops)
  const stay = [];   // (songs a playlist still has: only their "in the queue" mark is saved. The others are saved once, on their way to the trash)
  for (const id of ids) { const m = mediaById(id); if (!m) continue; m.inQueue = false; if (S.playlists.some(p => p.songs.includes(id))) stay.push(m); }
  if (stay.length) await DB.putMany('media', stay);
  await cleanup(ids, { queue: true }); renderQueue(); Player.markPlaying();
  if (!silent) toast(ids.length === 1 ? 'Removed from queue' : `Removed ${plural(ids.length, 'song')} from queue`);
}
$('#addFiles').onclick = () => $('#fileIn').click();
$('#addFolder').onclick = () => $('#folderIn').click();
$('#qTools').onclick = () => Tools.open(null);
$('#fileIn').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
$('#folderIn').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
if (!('webkitdirectory' in $('#folderIn')) || isIOS) $('#addFolder').hidden = true;
$('#qList').addEventListener('click', e => { if (e.target.closest('#dropZone')) $('#fileIn').click(); });
$('#addAllPl').onclick = () => choosePlaylist(queue().map(m => m.id), true);
$('#selBtn').onclick = () => Sel.on ? Sel.stop() : Sel.start('#qList');
// choosing several songs at once (in the queue or a playlist): tap them, then change their artist or add them to a playlist
const Sel = {
  on: false, box: '', ids: new Set(),
  rows(){ const b = this.box && $(this.box); return b ? $$('.song[data-mid]', b) : []; },
  start(box){ this.stop(); this.on = true; this.box = box; this.ids.clear(); this.paint(); },
  stop(){
    if (!this.on) return; this.on = false; this.ids.clear();
    $$('.songs.selecting').forEach(b => b.classList.remove('selecting')); $$('.song.sel').forEach(r => r.classList.remove('sel'));
    $('#selBar').hidden = true; const sb = $('#selBtn'); if (sb) sb.classList.remove('on');
  },
  toggle(id){ this.ids.has(id) ? this.ids.delete(id) : this.ids.add(id); this.paint(); },
  refresh(box){ if (this.on && this.box === box) { const have = new Set(this.rows().map(r => r.dataset.mid)); [...this.ids].forEach(id => { if (!have.has(id)) this.ids.delete(id); }); this.paint(); } },
  paint(){
    const b = this.box && $(this.box); if (!this.on || !b) return this.stop();
    const list = b.closest('.songs') || b; list.classList.add('selecting');
    const rows = this.rows(); rows.forEach(r => r.classList.toggle('sel', this.ids.has(r.dataset.mid)));
    const n = this.ids.size; $('#selBar').hidden = false;
    $('#selCount').textContent = n ? `${n} selected` : 'Tap songs to choose them';
    $('#selAll').textContent = n && n === rows.length ? 'Select none' : 'Select all';
    $$('#selBar [data-selneed]').forEach(x => x.disabled = !n);
    const sb = $('#selBtn'); if (sb) sb.classList.toggle('on', this.box === '#qList');
  }
};
document.addEventListener('click', e => {
  if (!Sel.on) return;
  const r = e.target.closest('.songs.selecting .song[data-mid]'); if (!r) return;
  e.preventDefault(); e.stopPropagation(); Sel.toggle(r.dataset.mid);
}, true);
$('#selAll').onclick = () => { const rows = Sel.rows(); if (Sel.ids.size === rows.length) Sel.ids.clear(); else rows.forEach(r => Sel.ids.add(r.dataset.mid)); Sel.paint(); };
$('#selBar').addEventListener('click', e => {
  const b = e.target.closest('[data-sel]'); if (!b) return;
  if (b.dataset.sel === 'done') return Sel.stop();
  const ids = [...Sel.ids].filter(id => mediaById(id)); if (!ids.length) return;
  if (b.dataset.sel === 'pl') { choosePlaylist(ids, Sel.box === '#qList'); return; }
  if (b.dataset.sel === 'del') { bulkDelete(ids, Sel.box === '#qList'); return; }
  bulkArtist(ids);
});
// several songs at once: out of the queue, or out of the playlist that is open. (A song that is nowhere else afterwards waits in the trash, like one removed with its ✕.)
async function bulkDelete(ids, inQueue){
  const p = inQueue ? null : (S.openPl && plById(S.openPl)); if (!inQueue && !p) return;
  const n = ids.length;
  if (!await confirmBox(inQueue ? `Delete ${plural(n, 'song')} from your queue?` : `Delete ${plural(n, 'song')} from “${p.name}”?`,
    (inQueue ? 'Songs that are also in a playlist stay in that playlist.' : 'Songs that are also in your queue or in another playlist stay there.') + ` The others go to the trash, where they wait ${Trash.DAYS} days.`, `Delete ${n}`, true)) return;
  Sel.stop(); if (n > 15) toast('Deleting…', 60000);
  if (inQueue) { await removeFromQueue(ids, true); toast(`Deleted ${plural(n, 'song')} from your queue`); }
  else { const k = await removeManyFromPlaylist(p.id, ids); renderPlaylistsPage(); toast(`Deleted ${plural(k, 'song')} from ${p.name}`); }
}
function bulkArtist(ids){
  const songs = ids.map(mediaById).filter(Boolean), same = songs.every(m => m.artist === songs[0].artist) ? songs[0].artist : '';
  openModal(`<h3>Change artist</h3><p class="sub">For ${plural(songs.length, 'song')}. Handy when a whole album came in with the wrong name.</p>
    <label class="f"><span>Artist</span><input class="field" id="bkArtist" maxlength="120" placeholder="Artist name" value="${esc(same && same !== 'Unknown artist' ? same : '')}"></label>
    <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="bkSave">Change ${songs.length}</button></div>`);
  const inp = $('#bkArtist'); setTimeout(() => { inp.focus(); inp.select(); }, 50);
  const save = async () => {
    const a = inp.value.trim() || 'Unknown artist';
    songs.forEach(m => { m.artist = a; }); await DB.putMany('media', songs);
    closeModal(); Sel.stop();
    renderQueue(); if ($('#page-playlists').classList.contains('on')) renderPlaylistsPage(); Player.render(true);
    toast(`Artist changed to ${a} for ${plural(songs.length, 'song')}`);
  };
  $('#bkSave').onclick = save; inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
}
// hide everything but the background (the black hole or your picture); any click or Esc brings it all back
const Hud = {
  off: false,
  hide(){ if (this.off) return; this.off = true; Sel.stop(); closeModal(); Player.closeBig(); document.documentElement.classList.add('hud-off'); try { PlBg.sync(); } catch (e) {} try { Lyr.paint(); } catch (e) {} const h = $('#hudHint'); h.classList.remove('go'); void h.offsetWidth; h.classList.add('go'); },
  show(){ if (!this.off) return; this.off = false; const de = document.documentElement; de.classList.add('hud-in'); de.classList.remove('hud-off'); requestAnimationFrame(() => requestAnimationFrame(() => de.classList.remove('hud-in'))); $('#hudHint').classList.remove('go'); try { PlBg.sync(); } catch (e) {} try { Lyr.paint(); } catch (e) {} },
  toggle(){ this.off ? this.show() : this.hide(); }
};
addEventListener('pointerdown', e => { if (Hud.off) { e.preventDefault(); e.stopPropagation(); Hud.show(); Hud.justShown = true; setTimeout(() => { Hud.justShown = false; }, 600); } }, true);
addEventListener('click', e => { if (Hud.justShown) { e.preventDefault(); e.stopPropagation(); Hud.justShown = false; } }, true);   // (that click only brings Wave back)
$('#clearQ').onclick = async () => {
  const q = queue(); if (!await confirmBox('Clear your queue?', `This removes ${plural(q.length, 'song')} from your queue. Songs that are also in a playlist stay in that playlist.`, 'Clear queue', true)) return;
  await removeFromQueue(q.map(m => m.id), true); toast('Queue cleared');
};

async function filesFromDrop(dt){
  const entries = [...(dt.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!entries.length) return [...(dt.files || [])];
  const out = [];
  async function walk(en){
    if (en.isFile) { const f = await new Promise(r => en.file(r, () => r(null))); if (f) out.push(f); }
    else if (en.isDirectory) { const rd = en.createReader(); let batch; do { batch = await new Promise(r => rd.readEntries(r, () => r([]))); for (const c of batch) await walk(c); } while (batch.length); }
  }
  for (const en of entries) await walk(en);
  return out;
}
let dragN = 0;
const canDrop = e => S.user && $('#app').classList.contains('on') && !$('#modal').classList.contains('on') && [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (!canDrop(e)) return; dragN++; $('#dropAll').classList.add('on'); });
addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; $('#dropAll').classList.remove('on'); } });
addEventListener('dragover', e => { if (canDrop(e)) e.preventDefault(); });
addEventListener('drop', async e => { if (!canDrop(e)) return; e.preventDefault(); dragN = 0; $('#dropAll').classList.remove('on'); setPage('home'); addFiles(await filesFromDrop(e.dataTransfer)); });

