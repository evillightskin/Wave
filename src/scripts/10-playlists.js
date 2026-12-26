/* ---------- playlists ---------- */
async function savePl(p){ p.updated = Date.now(); await DB.put('playlists', p); }
async function createPlaylist(name, songs = []){
  const p = { id: uid(), user: S.user, name, icon: null, iconType: '', songs: [...new Set(songs)], fx: { reverb: 0, room: 'hall' }, created: Date.now(), updated: Date.now() };
  S.playlists.push(p); await DB.put('playlists', p); return p;
}
async function addToPlaylist(p, ids, fromQueue){
  const before = p.songs.length; p.songs = [...new Set([...p.songs, ...ids])]; await savePl(p);
  const n = p.songs.length - before;
  if (fromQueue && S.settings.removeFromQueue) await removeFromQueue(ids, true);
  Player.syncOrder(p.id, p.songs);
  toast(n ? `Added ${plural(n, 'song')} to ${p.name}` : `Already in ${p.name}`);
  renderPlaylistsPage();
}
async function removeFromPlaylist(plId, id){
  const p = plById(plId); if (!p) return;
  p.songs = p.songs.filter(x => x !== id); await savePl(p);
  if (Player.src?.id === plId) { if (Player.cur()?.id === id) Player.stop(); else Player.removeIds([id]); }
  await cleanup([id], { pl: plId }); if (!plTouch(p)) renderPlaylistsPage(); toast('Removed from playlist');
}
async function removeManyFromPlaylist(plId, ids){
  const p = plById(plId); if (!p) return 0; const gone = new Set(ids), had = p.songs.length;
  p.songs = p.songs.filter(x => !gone.has(x)); await savePl(p);
  if (Player.src?.id === plId) { const c = Player.cur(); if (c && gone.has(c.id)) Player.stop(); else Player.removeIds(ids); }
  await cleanup(ids, { pl: plId }); return had - p.songs.length;
}
// The open playlist lost a song: only its song count and its list are drawn again. The page itself — and with it the playlist's picture — is left
// as it is, so nothing blinks when you take out one song after another.
function plTouch(p){
  const page = $('#page-playlists'); if (!page || !p || S.openPl !== p.id || S.setView || !$('#plSongs')) return false;
  const sub = page.querySelector('.pl-hero .info .sub'), songs = p.songs.map(mediaById).filter(Boolean); if (!sub || !songs.length) return false;   // (the last song went: the page changes to its empty look)
  const total = songs.reduce((a, m) => a + (m.duration || 0), 0); sub.textContent = `${plural(songs.length, 'song')}${total ? ' · ' + fmtLong(total) : ''}`;
  paintSongList(p); renderGHome(); try { Player.render(true); } catch (e) {} return true;
}
function choosePlaylist(ids, fromQueue){
  const pls = sortedPls().filter(p => p.id !== S.openPl || fromQueue);
  openModal(`<h3>Add to playlist</h3><p class="sub">${plural(ids.length, 'song')}${fromQueue && S.settings.removeFromQueue ? ' · they’ll leave the queue once added' : ''}</p>
    ${pls.length ? `<div class="pick-list">${pls.map(p => `<button class="pick-row" data-pick="${p.id}">${plIcon(p)}<div class="meta"><div class="t">${esc(p.name)}</div><div class="r">${plural(p.songs.length, 'song')}</div></div>${ic('plus', 18)}</button>`).join('')}</div>` : ''}
    <div class="newpl"><input class="field" id="npName" maxlength="60" placeholder="New playlist name"><button class="btn primary sm" id="npCreate">Create</button></div>`);
  $$('[data-pick]').forEach(b => b.onclick = async () => { closeModal(); await addToPlaylist(plById(b.dataset.pick), ids, fromQueue); });
  const create = async () => { const n = $('#npName').value.trim(); if (!n) return $('#npName').focus(); closeModal(); const p = await createPlaylist(n); await addToPlaylist(p, ids, fromQueue); };
  $('#npCreate').onclick = create; $('#npName').onkeydown = e => { if (e.key === 'Enter') create(); };
  if (!pls.length && !TOUCH) setTimeout(() => $('#npName')?.focus(), 80);
}
function changePlIcon(p){
  pickImage(async (data, err) => {
    if (err) return toast(err);
    p.icon = data instanceof Blob ? data : dataToBlob(data); p.iconType = data instanceof Blob ? (data.type || 'image/gif') : 'image/jpeg';
    await savePl(p); renderPlaylistsPage(); toast('Playlist icon updated');
  }, { animated: true, title: 'The playlist’s cover' });
}
function openPlaylistEditor(p){
  const isNew = !p; let icon = p?.icon || null, iconType = p?.iconType || '';
  const preview = () => plIcon({ id: p?.id || 'new', name: $('#plName')?.value || p?.name || 'New', songs: p?.songs || [], updated: Math.random(), icon: icon instanceof Blob ? icon : null, iconType, iconData: typeof icon === 'string' ? icon : null }, 'picon" id="plIcon');
  openModal(`<h3>${isNew ? 'New playlist' : 'Edit playlist'}</h3>
    <div class="edit-top"><div id="plIconWrap"></div><div class="links"><button class="linkbtn" id="plIconChange">Change icon</button><button class="linkbtn muted" id="plIconReset">Remove icon</button><span class="note">Pictures, GIFs or short videos. GIFs and videos stay animated.</span></div></div>
    <label class="f"><span>Name</span><input class="field" id="plName" maxlength="60" placeholder="My playlist"></label>
    <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="plSave">${isNew ? 'Create' : 'Save'}</button></div>`);
  $('#plName').value = p?.name || '';
  const paint = () => { $('#plIconWrap').innerHTML = preview(); $('#plIcon').onclick = change; $('#plIconReset').hidden = !icon; };
  const change = () => pickImage((data, err) => { if (err) return toast(err); icon = data; iconType = data instanceof Blob ? (data.type || 'image/gif') : 'image/jpeg'; paint(); }, { animated: true, title: 'The playlist’s cover' });
  paint(); $('#plIconChange').onclick = change; $('#plIconReset').onclick = () => { icon = null; iconType = ''; paint(); };
  setTimeout(() => isNew && !TOUCH && $('#plName')?.focus(), 80);
  const save = async () => {
    const name = $('#plName').value.trim(); if (!name) return $('#plName').focus();
    const blob = typeof icon === 'string' ? dataToBlob(icon) : icon;
    if (isNew) { const np = await createPlaylist(name); np.icon = blob; np.iconType = iconType; await savePl(np); toast(`Created “${name}”`); }
    else { p.name = name; p.icon = blob; p.iconType = iconType; await savePl(p); Player.render(true); toast('Playlist saved'); }
    closeModal(); renderPlaylistsPage();
  };
  $('#plSave').onclick = save; $('#plName').onkeydown = e => { if (e.key === 'Enter') save(); };
}
// A playlist's sound: speed, pitch and reverb. Used whenever you play that playlist.
const SOUND_PRESETS = { normal: { speed: 1, pitch: 0, link: false, reverb: 0 }, slowed: { speed: .85, pitch: 0, link: true, reverb: 30, room: 'hall' }, nightcore: { speed: 1.25, pitch: 0, link: true, reverb: 0 } };
const semiOf = sp => Math.round(12 * Math.log2(sp) * 10) / 10;
// Speed, pitch, reverb and 8D for everything that isn't played from a playlist (the queue, smart playlists, Wave picks, one song)
function anyPl(){ if (!S.settings.anyFx || typeof S.settings.anyFx !== 'object') S.settings.anyFx = { reverb: 0, room: 'hall' }; return { id: '*any', any: true, name: 'Everything outside playlists', fx: S.settings.anyFx }; }
function fxOwner(){ const s = Player.src; return s ? ((s.type === 'playlist' && plById(s.id)) || anyPl()) : null; }   // (a playlist that was deleted while it plays: the settings for "everything else" apply — the buttons are never dead)
const fxLive = p => !!p && !!Player.src && (p.any ? !(Player.src.type === 'playlist' && plById(Player.src.id)) : Player.src.type === 'playlist' && Player.src.id === p.id);
// a playlist's own sound settings are only heard while THAT playlist plays: say so when something else is on
const fxElsewhere = p => !!p && !p.any && !fxLive(p) && !!Player.cur();
async function saveFx(p){ if (p.any) { S.settings.anyFx = p.fx; saveSettings(); } else await savePl(p); }
// the Shuffle pill of the open playlist: Shuffle → Smart shuffle → off (it only counts while that playlist is what is playing)
const shufOn = p => !!(S.settings.shuffle && Player.cur() && Player.src?.type === 'playlist' && Player.src.id === p.id);
function paintShufPill(){ const p = plById(S.openPl), b = document.querySelector('.pl-actions [data-pp="shuffle"]'); if (!p || !b) return; const on = shufOn(p); b.classList.toggle('is-on', on); const s = b.querySelector('span'); if (s) s.textContent = on && S.settings.shuffleSmart ? 'Smart shuffle' : 'Shuffle'; }
// on a phone the playlist shows Play, Shuffle and More — everything else is one tap away in here
function plMore(p){
  const rows = [...document.querySelectorAll('.pl-actions .pa-x')].map((b, i) => { const svg = b.querySelector('svg'); const lbl = (b.textContent || b.title || '').trim(); return `<button type="button" class="pm-row${b.classList.contains('is-on') ? ' on' : ''}" data-pm="${i}" ${b.disabled ? 'disabled' : ''}><span class="pm-ic">${svg ? svg.outerHTML : ''}</span><span class="pm-l">${esc(lbl)}</span>${b.classList.contains('is-on') ? `<span class="pm-on">${ic('check', 15)}</span>` : ''}</button>`; }).join('');
  openModal(`<h3>${esc(p.name)}</h3><div class="pm-list">${rows}</div><div class="m-row"><button class="btn primary" data-m="close">Done</button></div>`);
  $('#modal').querySelector('.pm-list').addEventListener('click', e => { const r = e.target.closest('[data-pm]'); if (!r) return; const b = document.querySelectorAll('.pl-actions .pa-x')[+r.dataset.pm]; closeModal(); if (b) setTimeout(() => b.click(), 60); });
}
// what only this playlist does while it plays
function openPlOpts(p){
  const st = S.settings, own = p.xfade != null, v = own ? +p.xfade || 0 : (+st.crossfade || 0), canX = CAN_SET_VOLUME || !isIOS;
  openModal(`<h3>Playback options · ${esc(p.name)}</h3>
    ${canX ? `<label class="snd-tog"><span><b>Its own crossfade</b><small>Off: this playlist uses the app’s crossfade (${+st.crossfade || 0} s, in Settings → Playback)</small></span><input type="checkbox" id="poOwn"${own ? ' checked' : ''}><span class="sw"></span></label>
    <div class="snd-row${own ? '' : ' off'}" id="poRow"><div class="top"><span>Crossfade for this playlist</span><b id="poV"></b></div><input type="range" id="poX" min="0" max="12" step="1" value="${v}" ${own ? '' : 'disabled'}></div>` : ''}
    <label class="snd-tog"><span><b>Resume each playlist where I left off</b><small>Pressing Play on a playlist goes back to the song and the spot you stopped at. For all your playlists</small></span><input type="checkbox" id="poRes"${st.plResume ? ' checked' : ''}><span class="sw"></span></label>
    <div class="m-row"><button class="btn primary" data-m="close">Done</button></div>`);
  const paint = () => { const x = $('#poX'); if (!x) return; $('#poV').textContent = +x.value ? x.value + ' s' : 'Off'; x.style.setProperty('--p', (+x.value / 12 * 100) + '%'); };
  const save = async () => { await DB.put('playlists', p); const b = document.querySelector('.pl-actions [data-pp="plopts"]'); if (b) b.classList.toggle('is-on', p.xfade != null || !!S.settings.plResume); };
  if (canX) { paint(); $('#poOwn').onchange = e => { if (e.target.checked) p.xfade = +$('#poX').value; else delete p.xfade; $('#poX').disabled = !e.target.checked; $('#poRow').classList.toggle('off', !e.target.checked); save(); };
    $('#poX').oninput = () => { paint(); if ($('#poOwn').checked) { p.xfade = +$('#poX').value; save(); } }; }
  $('#poRes').onchange = e => { setSetting('plResume', e.target.checked); save(); };
}
function openSound(p){
  p.fx = { reverb: 0, room: 'hall', ...(p.fx || {}) }; if (p.any) S.settings.anyFx = p.fx;
  const f = p.fx, engine = S.settings.fxEngine && !isIOS;
  // (build 68) the sheet only offers what this device can do. An iPhone or iPad can change the speed and skip silent parts, nothing
  // else (Apple stops Wave's sound effects whenever Wave isn't on the screen, so they are never switched on there); with the
  // sound effects engine switched off, or not working on this device, Mono audio says so instead of being a switch that does nothing.
  const noFx = (() => { try { return !!Player.fxOff; } catch (e) { return !engine; } })(), gone = isIOS ? ' style="display:none"' : '';
  f.speed = +f.speed > 0 ? +f.speed : 1; f.pitch = +f.pitch || 0; f.link = !!f.link;
  const sl = (id, min, max, step, v, pct) => `<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}" style="--p:${pct}%">`;
  openModal(`<h3>Speed &amp; pitch${p.any ? '' : ' · ' + esc(p.name)}</h3><p class="sub">${p.any ? 'Used for everything you play outside a playlist — the queue, smart playlists, Wave picks, a single song. (A playlist keeps its own.)' : 'Used whenever you play this playlist.'}${isIOS ? ' On an iPhone or iPad the speed is what can be changed here — pitch, reverb and mono are not available on them.' : engine ? '' : ' Pitch and reverb need “Sound effects engine” (Settings → Playback).'}</p>${fxElsewhere(p) ? `<p class="m-note snd-else">${ic('info', 16)}<span>What is playing right now isn’t from this playlist, so you won’t hear these changes until you play “${esc(p.name)}”.</span></p>` : ''}
    <div class="seg snd-pre" id="sndPre">${[['normal', 'Normal'], ['slowed', isIOS ? 'Slowed' : 'Slowed + reverb'], ['nightcore', 'Nightcore']].map(([k, l]) => `<button data-pre="${k}">${l}</button>`).join('')}</div>
    <div class="snd-row"><div class="top"><span>Speed</span><b id="sndSpV"></b></div>${sl('sndSp', .5, 1.5, .05, f.speed, (f.speed - .5) * 100)}</div>
    <label class="snd-tog"><span><b>Pitch follows speed</b><small>Slower sounds deeper, faster sounds higher — like slowed and nightcore songs</small></span><input type="checkbox" id="sndLink"${f.link ? ' checked' : ''}><span class="sw"></span></label>
    <div class="snd-row" id="sndPitchRow"${gone}><div class="top"><span>Pitch</span><b id="sndPiV"></b></div>${sl('sndPi', -12, 12, 1, f.pitch, (f.pitch + 12) / 24 * 100)}</div>
    <div class="snd-row"${gone}><div class="top"><span>Reverb</span><b id="sndRvV"></b></div>${sl('sndRv', 0, 100, 1, f.reverb, f.reverb)}</div>
    <div class="seg snd-room" id="sndRoom"${gone}>${[['room', 'Room'], ['hall', 'Hall'], ['cathedral', 'Cathedral']].map(([v, l]) => `<button data-room="${v}">${l}</button>`).join('')}</div>
    <div class="subhead snd-sub">For everything you play</div>
    ${isIOS ? `<div class="snd-tog" id="sndMonoNote" style="cursor:default"><span><b>Mono audio</b><small>On an iPhone or iPad this is the phone’s own switch: Settings → Accessibility → Audio &amp; Visual → Mono Audio</small></span></div>`
      : noFx ? `<label class="snd-tog" style="opacity:.55"><span><b>Mono audio</b><small>Needs “Sound effects engine” (Settings → Playback)</small></span><input type="checkbox" id="sndMono" disabled><span class="sw"></span></label>`
      : `<label class="snd-tog"><span><b>Mono audio</b><small>Left and right are mixed together, so both ears get the whole song</small></span><input type="checkbox" id="sndMono"${S.settings.mono ? ' checked' : ''}><span class="sw"></span></label>`}
    <label class="snd-tog"><span><b>Skip silent parts</b><small>Jumps over silence at the start, the end and in the middle of a song</small></span><input type="checkbox" id="sndQuiet"${S.settings.skipSilence ? ' checked' : ''}><span class="sw"></span></label>
    <div class="m-row"><button class="btn ghost" id="sndReset">${ic('reset', 16)}Reset</button><button class="btn primary" data-m="close">Done</button></div>`);
  { const mo = $('#sndMono'); if (mo) mo.onchange = e => setSetting('mono', e.target.checked); } $('#sndQuiet').onchange = e => { setSetting('skipSilence', e.target.checked); if (e.target.checked) { Quiet.ahead(); toast('Wave skips silent parts from now on', 2400); } };
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(async () => { await saveFx(p); if (!p.any) renderPlaylistsPage(); }, 250); if (fxLive(p)) { Player.applyAudio(); Player.render(true); } };
  const paint = () => {
    const fx2 = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
    $('#sndSpV').textContent = f.speed.toFixed(2) + '×';
    $('#sndPiV').textContent = f.link ? `${fx2(semiOf(f.speed), 1)} (follows speed)` : f.pitch ? `${fx2(f.pitch, 0)} semitone${Math.abs(f.pitch) === 1 ? '' : 's'}` : 'Normal';
    $('#sndRvV').textContent = f.reverb ? f.reverb + '%' : 'Off';
    $('#sndPi').disabled = f.link || !engine; $('#sndPitchRow').classList.toggle('off', f.link || !engine); $('#sndRv').disabled = !engine;
    if (f.link) { $('#sndPi').value = clamp(Math.round(semiOf(f.speed)), -12, 12); }
    [['sndSp', (f.speed - .5) * 100], ['sndPi', (+$('#sndPi').value + 12) / 24 * 100], ['sndRv', f.reverb]].forEach(([id, pc]) => $('#' + id).style.setProperty('--p', pc + '%'));
    $$('#sndRoom [data-room]').forEach(b => b.classList.toggle('on', b.dataset.room === (f.room || 'hall')));
    const pre = Object.entries(SOUND_PRESETS).find(([, v]) => Math.abs(v.speed - f.speed) < .001 && v.link === f.link && (v.link || v.pitch === f.pitch) && v.reverb === f.reverb);
    $$('#sndPre [data-pre]').forEach(b => b.classList.toggle('on', !!pre && b.dataset.pre === pre[0]));
  };
  $('#sndSp').oninput = e => { f.speed = Math.round(+e.target.value * 100) / 100; paint(); save(); };
  $('#sndPi').oninput = e => { f.pitch = +e.target.value; paint(); save(); };
  $('#sndRv').oninput = e => { f.reverb = +e.target.value; paint(); save(); };
  $('#sndLink').onchange = e => { f.link = e.target.checked; if (!f.link) f.pitch = 0; paint(); save(); };
  $$('#sndRoom [data-room]').forEach(b => b.onclick = () => { f.room = b.dataset.room; paint(); save(); });
  $$('#sndPre [data-pre]').forEach(b => b.onclick = () => { Object.assign(f, { room: 'hall' }, SOUND_PRESETS[b.dataset.pre]); $('#sndSp').value = f.speed; $('#sndPi').value = f.pitch; $('#sndRv').value = f.reverb; $('#sndLink').checked = f.link; paint(); save(); });
  $('#sndReset').onclick = () => { Object.assign(f, SOUND_PRESETS.normal, { room: 'hall' }); $('#sndSp').value = 1; $('#sndPi').value = 0; $('#sndRv').value = 0; $('#sndLink').checked = false; paint(); save(); };
  paint();
}
const soundSet = p => { const f = p.fx || {}; return (+f.speed > 0 && Math.abs(+f.speed - 1) > .001) || !!+f.pitch || !!+f.reverb; };
// 8D audio for a playlist: while it plays, the music circles around your head (best with headphones)
async function toggle8D(p){
  if (isIOS) return toastMust('8D audio isn’t available on an iPhone or iPad');   // (there is no such setting to switch on there)
  if (!S.settings.fxEngine) return toastMust('8D needs “Sound effects engine” — turn it on in Settings → Playback');
  p.fx = { ...(p.fx || { reverb: 0, room: 'hall' }), e8d: !(p.fx && p.fx.e8d) }; await saveFx(p);
  if (fxLive(p)) { Player.applyAudio(); Player.render(true); }
  if (!p.any) renderPlaylistsPage(); toast(p.fx.e8d ? (p.any ? '8D audio on — use headphones' : fxElsewhere(p) ? `8D audio is on for “${p.name}” — you’ll hear it when you play this playlist (something else is playing now)` : '8D audio on for this playlist — use headphones') : '8D audio off', p.fx.e8d && fxElsewhere(p) ? 5200 : undefined);
}
async function deletePlaylist(p){
  if (!await confirmBox(`Delete “${p.name}”?`, `The playlist goes to the trash, with its songs that aren’t in your queue or another playlist. You can restore it from Settings → Library → Trash for ${Trash.DAYS} days.`, 'Delete playlist', true)) return;
  S.playlists = S.playlists.filter(x => x.id !== p.id); await Trash.playlist(p);
  if (Player.src?.id === p.id) Player.stop();
  await cleanup(p.songs, { pl: p.id }); S.openPl = null; renderPlaylistsPage(); toast('Playlist moved to the trash');
}
function addSongsToOpen(p){
  const avail = S.media.filter(m => !p.songs.includes(m.id)).sort((a, b) => (b.inQueue !== false) - (a.inQueue !== false) || a.title.localeCompare(b.title));
  if (!avail.length) return toast(S.media.length ? 'Every song you have is already in this playlist' : 'Add songs to your queue on Home first');
  openModal(`<h3>Add songs</h3><p class="sub">Pick songs from your queue and other playlists.</p>
    <div class="pick-list">${avail.map(m => `<label class="pick-row"><input type="checkbox" value="${m.id}">${songIcon(m)}<div class="meta"><div class="t">${esc(m.title)}</div><div class="r">${esc(m.artist)}${m.inQueue !== false ? ' · in queue' : ''}</div></div><span class="dur">${fmtDur(m.duration)}</span></label>`).join('')}</div>
    <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="addSel" disabled>Add songs</button></div>`);
  const upd = () => { const n = $$('.pick-list input:checked').length; $('#addSel').disabled = !n; $('#addSel').textContent = n ? `Add ${plural(n, 'song')}` : 'Add songs'; };
  $$('.pick-list input').forEach(i => i.onchange = upd);
  $('#addSel').onclick = async () => { const ids = $$('.pick-list input:checked').map(i => i.value); closeModal(); const fromQ = ids.filter(id => mediaById(id)?.inQueue !== false); await addToPlaylist(p, ids, false); if (fromQ.length && S.settings.removeFromQueue) await removeFromQueue(fromQ, true); };
}
function renderBanner(){
  const el = $('#npBanner'); if (!el) return;
  const m = Player.cur(), src = Player.src;
  const show = S.settings.nowPlayingBanner && m && !S.openPl && !S.setView;   // (inside a playlist there's no banner — the playing one has its own card)
  el.hidden = !show; if (!show) return;
  el.innerHTML = `${songIcon(m)}<div class="meta"><small data-live-label>${Player.label()}</small><div class="t">${esc(m.title)} <span class="r" style="display:inline">· ${esc(m.artist)}</span></div><div class="r">from <b>${esc(Player.srcName())}</b></div></div><button class="btn sm primary" data-pl-act="goto"><span class="lbl">Go to it</span>${ic('arrow', 16)}</button>`;
}
function filteredSongs(p){ const q = S.songSearch.trim().toLowerCase(), songs = p.songs.map(mediaById).filter(Boolean); return q ? songs.filter(m => (m.title + ' ' + m.artist).toLowerCase().includes(q)) : songs; }
function paintSongList(p){
  const box = $('#plSongs'); if (!box) return;
  const all = p.songs.map(mediaById).filter(Boolean), songs = filteredSongs(p);
  box.innerHTML = all.length ? (songs.length ? songs.map(m => songRow(m, 'pl')).join('') : `<div class="empty">No songs match “${esc(S.songSearch)}”.</div>`)
    : `<div class="empty"><div class="big">${ic('music', 30)}</div><b>This playlist is empty</b>Add songs to it from your queue on Home: the + button on a song, or “Add all to playlist”.</div>`;
  Player.markPlaying(); Sel.refresh('#plSongs');
}
function renderPlaylistsPage(){
  const page = $('#page-playlists'); if (!S.user) return;
  try { PlBg.sync(); } catch (e) {}
  renderGHome();
  if (S.setView) return renderSetlist();
  const st = S.settings, p = S.openPl && plById(S.openPl);
  if (S.openPl && !p) S.openPl = null;
  if (p) {
    const songs = p.songs.map(mediaById).filter(Boolean), total = songs.reduce((a, m) => a + (m.duration || 0), 0);
    page.innerHTML = `<button class="back" data-pp="back">${ic('back', 18)}All playlists</button>
      <div class="np-banner glass" id="npBanner" hidden></div>
      <div class="pl-hero"><div class="iconwrap" data-pp="icon" tabindex="0" role="button" aria-label="Change playlist icon">${plIcon(p)}<div class="chg">${ic('camera', 26)}Change icon</div><span class="chgm">${ic('camera', 16)}</span></div>
        <div class="info"><small>Playlist</small><h1>${esc(p.name)}</h1><p class="sub">${plural(songs.length, 'song')}${total ? ' · ' + fmtLong(total) : ''}</p>
        <div class="pl-actions">
          <button class="btn sm primary" data-pp="play" ${songs.length ? '' : 'disabled'}>${ic('play', 16)}Play</button>
          <button class="btn sm ghost${shufOn(p) ? ' is-on' : ''}" data-pp="shuffle" ${songs.length ? '' : 'disabled'}>${ic('shuffle', 16)}<span>${shufOn(p) && st.shuffleSmart ? 'Smart shuffle' : 'Shuffle'}</span></button>
          <button class="btn sm ghost pa-more" data-pp="more" aria-haspopup="dialog">${ic('dots', 16)}More</button>
          <button class="btn sm ghost pa-x" data-pp="flow" title="Choose whether the music carries on to the next song by itself">${flowLabel()}</button>
          <button class="btn sm ghost pa-x${soundSet(p) ? ' is-on' : ''}" data-pp="sound">${ic('sliders', 16)}Speed &amp; pitch</button>
          ${isIOS ? '' : `<button class="btn sm ghost pa-x${p.fx && p.fx.e8d ? ' is-on' : ''}" data-pp="8d" aria-pressed="${!!(p.fx && p.fx.e8d)}">${ic('orbit', 16)}8D audio</button>`}
          <button class="btn sm ghost pa-x${p.xfade != null || st.plResume ? ' is-on' : ''}" data-pp="plopts">${ic('gear', 16)}Playback options</button>
          <button class="btn sm ghost pa-x" data-pp="sleep">${ic('moon', 16)}Sleep timer</button>
          <button class="btn sm ghost pa-x" data-pp="car">${ic('car', 16)}Car mode</button>
          <button class="btn sm ghost pa-x${p.bg ? ' is-on' : ''}" data-pp="plbg">${ic('image', 16)}Background</button>
          <button class="btn sm ghost pa-x" data-pp="export" ${songs.length ? '' : 'disabled'}>${ic('download', 16)}Export</button>
          <button class="btn sm ghost pa-x" data-pp="select" ${songs.length ? '' : 'disabled'}>${ic('check', 16)}Select</button>
          <button class="btn sm ghost pa-x" data-pp="edit">${ic('edit', 16)}Rename</button>
          <button class="btn sm ghost pa-x" data-pp="pin">${ic('pin', 16)}${p.pinned ? 'Unpin' : 'Pin'}</button>
          <button class="btn sm ghost pa-x favpl${p.fav ? ' is-on' : ''}" data-plheart="${p.id}" aria-pressed="${!!p.fav}">${ic('heart', 16)}${p.fav ? 'Favorite' : 'Add to favorites'}</button>
          <button class="btn sm ghost pa-x" data-pp="delete" title="Delete playlist">${ic('trash', 16)}<span class="pa-lbl">Delete playlist</span></button>
        </div></div></div>
      <div class="now-card glass" id="plNow" hidden></div>
      <section class="panel glass songs${st.songDensity === 'compact' ? ' compact' : ''}">
        ${songs.length ? `<div class="song-tools"><label class="search">${ic('search', 16)}<input id="songSearch" placeholder="Search this playlist" value="${esc(S.songSearch)}" autocomplete="off"></label><span class="note">Drag ${ic('grip', 12).replace('<svg', '<svg style="display:inline;vertical-align:-2px"')} to reorder</span></div>` : ''}
        <div id="plSongs"></div></section>`;
    paintSongList(p);
    const si = $('#songSearch'); if (si) si.oninput = () => { S.songSearch = si.value; paintSongList(p); };
    Player.render(true);
  } else {
    const layout = st.plLayout, q = S.plSearch.trim().toLowerCase();
    const pls = sortedPls().filter(pl => !q || pl.name.toLowerCase().includes(q));
    const items = pls.map(pl => { const n = pl.songs.filter(mediaById).length, pin = `<button class="pin${pl.pinned ? ' on' : ''}" data-pin="${pl.id}" title="${pl.pinned ? 'Unpin' : 'Pin to top'}" aria-label="${pl.pinned ? 'Unpin' : 'Pin to top'}">${ic('pin', 15)}</button>${Fav.plBtn(pl)}`, sub = `${pl.pinned ? '<span class="pinned">Pinned · </span>' : ''}${plural(n, 'song')}`;
      return layout === 'grid' ? `<div class="pl-card" role="button" tabindex="0" data-open="${pl.id}" draggable="false">${pin}${plIcon(pl)}<b>${esc(pl.name)}</b><small>${sub}</small></div>`
                               : `<div class="pl-row" role="button" tabindex="0" data-open="${pl.id}" draggable="false">${plIcon(pl)}<div class="meta"><b>${esc(pl.name)}</b><small>${sub}</small></div>${pin}${ic('fwd', 18)}</div>`; }).join('');
    page.innerHTML = `<div class="page-head"><h1 class="page-title">${esc(tabName('playlists'))}</h1>
        <div class="head-btns"><button class="btn sm ghost" data-pp="setlist" title="Line songs up in your own order without changing your playlists">${ic('rows', 16)}Setlist mode</button><button class="btn sm ghost" data-pp="import">${ic('download', 16)}Import</button><button class="btn sm primary" data-pp="new">${ic('plus', 16)}New playlist</button></div></div>
      <div class="np-banner glass" id="npBanner" hidden></div>
      ${Smart.rowHTML()}
      ${S.playlists.length ? `<div class="pl-toolbar">
          <label class="search">${ic('search', 16)}<input id="plSearch" placeholder="Search playlists" value="${esc(S.plSearch)}" autocomplete="off"></label>
          <div class="seg" role="group" aria-label="Layout"><button data-layout="grid" class="${layout === 'grid' ? 'on' : ''}" title="Grid">${ic('grid', 18)}</button><button data-layout="list" class="${layout === 'list' ? 'on' : ''}" title="List">${ic('rows', 18)}</button></div>
          ${layout === 'grid' ? `<div class="seg" role="group" aria-label="Size">${[['s', 'S'], ['m', 'M'], ['l', 'L']].map(([v, l]) => `<button data-gsize="${v}" class="${st.plGridSize === v ? 'on' : ''}" title="${{ s: 'Small', m: 'Medium', l: 'Large' }[v]}">${l}</button>`).join('')}</div>` : ''}
        </div>
        ${pls.length ? (layout === 'grid' ? `<div class="pl-grid ${st.plGridSize}">${items}</div>` : `<div class="pl-list">${items}</div>`) : `<div class="empty">No playlists match “${esc(S.plSearch)}”.</div>`}`
        : `<div class="empty"><div class="big">${ic('list', 30)}</div><b>No playlists yet</b>Make one here, or use the + button next to any song in your queue.<br><button class="btn sm primary" data-pp="new">${ic('plus', 16)}New playlist</button></div>`}`;
    const si = $('#plSearch'); if (si) si.oninput = () => { const pos = si.selectionStart; S.plSearch = si.value; renderPlaylistsPage(); const n = $('#plSearch'); n.focus(); n.setSelectionRange(pos, pos); };
  }
  renderBanner(); Player.markPlaying();
}
/* No hover descriptions: anything that would show a little text box under the mouse is turned into a label for screen readers instead. */
{ const fix = el => { if (!el.hasAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', el.getAttribute('title')); el.removeAttribute('title'); };
  const sweep = root => { if (root.nodeType !== 1) return; if (root.hasAttribute('title')) fix(root); root.querySelectorAll('[title]').forEach(fix); };
  sweep(document.documentElement);
  new MutationObserver(list => { for (const m of list) { if (m.type === 'attributes') { if (m.target.hasAttribute('title')) fix(m.target); } else m.addedNodes.forEach(sweep); } })
    .observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] }); }
const flowLabel = () => S.settings.autoplay ? `${ic('list', 16)}Whole playlist` : `${ic('note', 16)}One song`;
const sortedPls = () => S.playlists.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.pinned && b.pinned ? a.pinned - b.pinned : (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || a.created - b.created));
async function togglePin(p){ p.pinned = p.pinned ? 0 : Date.now(); await savePl(p); renderPlaylistsPage(); toast(p.pinned ? `Pinned “${p.name}” to the top` : `Unpinned “${p.name}”`); }
$('#page-playlists').addEventListener('click', e => {
  const pn = e.target.closest('[data-pin]'); if (pn) { e.stopPropagation(); togglePin(plById(pn.dataset.pin)); return; }
  const o = e.target.closest('[data-open]'); if (o) { S.openPl = o.dataset.open; S.songSearch = ''; renderPlaylistsPage(); $('#content').scrollTop = 0; return; }
  const l = e.target.closest('[data-layout]'); if (l) { S.settings.plLayout = l.dataset.layout; saveSettings(); renderPlaylistsPage(); return; }
  const gs = e.target.closest('[data-gsize]'); if (gs) { S.settings.plGridSize = gs.dataset.gsize; saveSettings(); renderPlaylistsPage(); return; }
  if (S.setView) { const sl = e.target.closest('[data-sl]'), srow = e.target.closest('.song[data-ctx="set"], .song[data-ctx="pick"]'); if (sl || srow) { if (!e.target.closest('[data-drag]') && !(performance.now() - (window.__rowDragAt || -1e9) < 500)) setlistClick(sl?.dataset.sl, srow?.dataset.mid, srow?.dataset.ctx); return; } }
  const b = e.target.closest('[data-pp]'); if (!b) return;
  const p = plById(S.openPl);
  switch (b.dataset.pp) {
    case 'back': S.openPl = null; S.setView = false; S.songSearch = ''; renderPlaylistsPage(); break;
    case 'setlist': S.openPl = null; S.setView = true; S.setSearch = ''; renderPlaylistsPage(); $('#content').scrollTop = 0; break;
    case 'flow': S.settings.autoplay = !S.settings.autoplay; saveSettings(); b.innerHTML = flowLabel(); toast(S.settings.autoplay ? 'Plays the whole playlist, one song after another' : 'One song at a time: the music stops when a song ends', 2800); break;
    case 'new': openPlaylistEditor(null); break;
    case 'import': $('#importIn').click(); break;
    case 'icon': changePlIcon(p); break;
    case 'play': if (Player.cur() && Player.src?.type === 'playlist' && Player.src.id === p.id) Player.toggle(); else Player.start(p.songs, { type: 'playlist', id: p.id }); break;
    case 'select': Sel.start('#plSongs'); break;
    case 'shuffle': if (shufOn(p)) Player.toggleShuffle();   // (press again: smart shuffle, then off)
      else { S.settings.shuffle = true; S.settings.shuffleSmart = false; saveSettings(); Player.start(p.songs, { type: 'playlist', id: p.id }); paintShufPill(); } break;
    case 'more': plMore(p); break;
    case 'plopts': openPlOpts(p); break;
    case 'add': addSongsToOpen(p); break;
    case 'fx': case 'sound': openSound(p); break;
    case '8d': toggle8D(p); break;
    case 'edit': openPlaylistEditor(p); break;
    case 'pin': togglePin(p); break;
    case 'sleep': Player.sleepMenu(); break;
    case 'car': Car.open(p); break;
    case 'tools': Tools.open(p); break;
    case 'plbg': if (p) PlBg.open(p); break;
    case 'export': if (p) PlExport.open(p); break;
    case 'delete': deletePlaylist(p); break;
  }
});
$('#page-playlists').addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.matches('.iconwrap')) changePlIcon(plById(S.openPl)); else if (e.target.matches('[data-open]')) { S.openPl = e.target.dataset.open; S.songSearch = ''; renderPlaylistsPage(); } });
// nothing in the app can be picked up and dragged (images, cards, links); files from outside can still be dropped in
addEventListener('dragstart', e => { if (e.target.closest?.('#app, #big, #modal, #auth, #install')) e.preventDefault(); });

/* reorder songs by dragging the grip (mouse or touch).
   The dragged row never moves in the page — its neighbours move around it — so fast drags can't lose track of the pointer. */
$('#page-playlists').addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-drag]'); if (!h || e.button > 0) return;
  const row = h.closest('.song'), isSet = row.dataset.ctx === 'set';
  if (!isSet && S.songSearch.trim()) { toast('Clear the search to reorder songs'); return; }
  e.preventDefault();
  const box = row.parentElement, p = isSet ? null : plById(S.openPl), content = $('#content');
  row.classList.add('dragging'); document.body.classList.add('dragging-rows');
  let startY = e.clientY, lastY = e.clientY, raf = 0, ended = false, moved = false; const y0 = e.clientY, x0 = e.clientX;
  const step = () => {
    raf = 0; if (ended) return;
    const cr = content.getBoundingClientRect(); let sc = 0;
    if (lastY < cr.top + 70) sc = -Math.ceil((cr.top + 70 - lastY) / 6); else if (lastY > cr.bottom - 70) sc = Math.ceil((lastY - cr.bottom + 70) / 6);
    if (sc) { const b4 = content.scrollTop; content.scrollTop += clamp(sc, -18, 18); startY -= content.scrollTop - b4; }
    let dy = lastY - startY;
    for (let guard = 0; guard < 200; guard++) {
      const next = row.nextElementSibling, prev = row.previousElementSibling;
      if (next?.classList.contains('song') && dy > next.offsetHeight / 2) { box.insertBefore(next, row); startY += next.offsetHeight; }
      else if (prev?.classList.contains('song') && -dy > prev.offsetHeight / 2) { box.insertBefore(prev, row.nextSibling); startY -= prev.offsetHeight; }
      else break;
      dy = lastY - startY;
    }
    row.style.transform = `translateY(${dy}px)`;
    if (sc) raf = requestAnimationFrame(step);
  };
  const move = ev => { lastY = ev.clientY; if (Math.abs(ev.clientY - y0) > 3 || Math.abs(ev.clientX - x0) > 3) moved = true; if (!raf) raf = requestAnimationFrame(step); };
  const up = async () => {
    if (ended) return; ended = true; if (moved) window.__rowDragAt = performance.now();   // (the click that follows a drag — wherever the mouse was let go — is not a press on the song)
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('blur', up);
    cancelAnimationFrame(raf);
    row.style.transform = ''; row.classList.remove('dragging'); document.body.classList.remove('dragging-rows');
    if (isSet) { const ids = $$('#slList .song').map(r => r.dataset.mid); Setlist.save(ids); Player.syncSet(ids); paintSet(); return; }
    const order = $$('#plSongs .song').map(r => r.dataset.mid), missing = p.songs.filter(id => !order.includes(id)), next = [...order, ...missing];
    if (next.join() !== p.songs.join()) { p.songs = next; await savePl(p); Player.syncOrder(p.id, p.songs); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up);
});

