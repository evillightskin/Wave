/* ----- Ocean's Home: Continue listening and Your rotation up top; playlists, Recently loved and Wave picks below ----- */
function oceanHero(){
  const m0 = Player.cur(), on = !!m0 && Player.isPlaying(), jb = jumpBack(), m = m0 || (jb[0] && mediaById(jb[0].id)) || null;
  const most = Smart.songs('most'), kind = most.length >= 2 ? 'most' : 'recent', rot = (kind === 'most' ? most : Smart.songs('recent')).slice(0, 4);
  const key = ['oc', m && m.id, m && m.title, m && m.artist, m && m.icon ? m.icon.length : 0, on, !!m0, rot.map(x => x.id + x.title + (x.icon ? x.icon.length : 0) + (x.duration || 0)).join(), S.media.length].join('|');
  if (key === gHeroKey) return null;
  let s = 7; if (m) for (const ch of String(m.id)) s = (s * 31 + ch.charCodeAt(0)) | 0;
  const bars = m ? Array.from({ length: 44 }, (_, i) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return `<i style="height:${Math.round((.16 + .84 * Math.pow(Math.sin((i + .5) / 44 * Math.PI), .7) * (.3 + .7 * (s % 1000) / 1000)) * 100)}%"></i>`; }).join('') : '';
  const cont = m ? `<div class="oc-card glass">${songIcon(m, 'oc-cov')}<div class="oc-info"><b>${esc(m.title)}</b><span>${esc(m.artist)}</span><div class="oc-go">${m0 ? `<button class="btn primary" data-gh="toggle">${ic(on ? 'pause' : 'play', 16)}${on ? 'Pause' : 'Resume'}</button>` : `<button class="btn primary" data-sjump="${m.id}">${ic('play', 16)}Play</button>`}<div class="oc-wave" aria-hidden="true">${bars}</div></div></div></div>`
    : `<div class="oc-card glass oc-none"><div class="oc-info"><b>Nothing yet</b><span>${S.media.length ? 'Play a song and it waits for you here.' : 'Add some songs below to get started.'}</span></div></div>`;
  const rows = rot.length ? rot.map(x => `<div class="oc-rowi" data-smart-song="${x.id}" data-kind="${kind}" role="button" tabindex="0">${songIcon(x, 'oc-th')}<span class="meta"><b>${esc(x.title)}</b><small>${esc(x.artist)}</small></span><span class="dur">${fmtDur(effLen(x))}</span></div>`).join('') : '<p class="s-empty">The songs you play most line up here.</p>';
  return { key, html: `<div class="oc-top"><section class="oc-sec"><h2 class="oc-h">Continue listening</h2>${cont}</section><section class="oc-sec"><h2 class="oc-h">Your rotation</h2><div class="oc-list">${rows}</div></section></div>` };
}
function oceanRows(){
  const pls = sortedPls(), picks = wavePicks(), loved = Smart.songs('fav').slice(0, 6);
  const plCard = p => { const n = p.songs.filter(mediaById).length; return `<div class="s-pl" data-gopen="${p.id}" role="button" tabindex="0">${plIcon(p, 's-img')}<div class="s-cap"><b>${esc(p.name)}</b><small>${plural(n, 'song')}</small></div></div>`; };
  const row = (m, attr) => `<div class="oc-rowi" ${attr} role="button" tabindex="0">${songIcon(m, 'oc-th')}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span><span class="dur">${fmtDur(effLen(m))}</span></div>`;
  return `<div class="oc-mid"><div class="g-row s-row"><div class="g-row-h"><h2>Your playlists</h2></div><div class="s-scroll pls" data-drag>
      ${pls.map(plCard).join('')}<div class="s-pl s-new" data-gnew role="button" tabindex="0"><div class="s-img">${ic('plus', 34)}</div><div class="s-cap"><b>New playlist</b><small>Make one</small></div></div></div></div>
    <div class="g-row s-row"><div class="g-row-h"><h2>Recently loved</h2></div>${loved.length ? `<div class="s-scroll songs" data-drag>${loved.map(m => `<div class="s-song" data-smart-song="${m.id}" data-kind="fav" role="button" tabindex="0">${songIcon(m, 's-cov')}<b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>`).join('')}</div>` : '<p class="s-empty">Tap the heart on a song and it shows up here.</p>'}</div></div>
    <div class="g-row s-row"><div class="g-row-h"><h2>Wave picks</h2></div>${picks.length ? `<div class="oc-picks">${picks.map(id => mediaById(id)).filter(Boolean).map(m => row(m, `data-spick="${m.id}"`)).join('')}</div>` : '<p class="s-empty">Add a few songs and Wave picks 5 for you every day, from all your playlists.</p>'}</div>`;
}
function renderGHero(){
  const box = $('#gHero'); if (!box || !isGlass() || !S.user) { gHeroKey = ''; return; }
  if (isOcean()) { const o = oceanHero(); if (o) { gHeroKey = o.key; box.innerHTML = o.html; } return; }
  const m0 = Player.cur(), pls = sortedPls(), songs = S.media.length, on = !!m0 && Player.isPlaying(), m = m0 && (on || Player.barOn()) ? m0 : null;   // (a paused song that isn't on the bottom player any more is not shown here either)
  const key = [S.settings.theme, m?.id, m?.title, m?.artist, m?.icon ? m.icon.length + m.icon.slice(-32) : '', on, songs, pls.length, pls.slice(0, 3).map(p => p.id + p.updated + (p.icon ? p.icon.size : '')).join()].join('|'); if (key === gHeroKey) return; gHeroKey = key;
  const top = pls.find(p => p.songs.some(mediaById));
  const stat = (isPhantom() || isCosmic()) ? (songs ? `${songs.toLocaleString()} ${songs === 1 ? 'song' : 'songs'} in ${isPhantom() ? 'your ' : ''}library` : 'No songs yet') : [songs ? plural(songs, 'song') : 'No songs yet', pls.length ? plural(pls.length, 'playlist') : ''].filter(Boolean).join(' · ');   // (Phantom and Cosmic count the library in their own words)
  const right = m ? `<div class="gh-np" data-gh="big" role="button" tabindex="0" aria-label="Open big view">${songIcon(m)}<small>${on ? 'Now playing' : 'Paused'}</small><b>${esc(m.title)}</b><span>${esc(m.artist)}</span></div>`
    : '';   // (the loose stack of playlist cards that used to sit here looked like a glitch — a card shows only for a real song)
  box.innerHTML = `<p class="gh-sub">${stat}</p><div class="gh-btns">${m ? `<button class="btn primary" data-gh="toggle">${ic(on ? 'pause' : 'play', 18)}${on ? 'Pause' : 'Resume'}</button>` : top ? `<button class="btn primary" data-gh="play" data-id="${top.id}">${ic('play', 18)}<span class="gh-pl">Play ${esc(top.name)}</span></button>` : ''}
</div>${right}`;
}
function renderGHome(){
  if (!isGlass() || !S.user) { const r = $('#gRows'); if (r && r.innerHTML) r.innerHTML = ''; gHeroKey = ''; const h = $('#gHero'); if (h) h.innerHTML = ''; return; }
  renderGHero();
  if (hasRows()) { $('#gRows').innerHTML = isOcean() ? oceanRows() : isOpal() ? opalRows() : isPhantom() ? phantomRows() : isCosmic() ? cosmicRows() : isInk() ? inkRows() : rowsHTML(); requestAnimationFrame(() => window.paintEdges && window.paintEdges()); return; }
  const pls = sortedPls();
  $('#gRows').innerHTML = `<div class="g-row"><div class="g-row-h"><h2>Your playlists</h2></div><div class="g-scroll" data-drag>
    ${pls.map(p => { const n = p.songs.filter(mediaById).length; return `<div class="g-card glass" data-gopen="${p.id}" role="button" tabindex="0"><div class="gpw">${plIcon(p, 'gpc')}</div><b>${esc(p.name)}</b><small>${p.pinned ? 'Pinned · ' : ''}${plural(n, 'song')}</small></div>`; }).join('')}
    <div class="g-card g-new glass" data-gnew role="button" tabindex="0"><div class="gpw"><div class="gpc">${ic('plus', 34)}</div></div><b>New playlist</b><small>Make one</small></div></div></div>`;
  requestAnimationFrame(() => window.paintEdges && window.paintEdges());
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-gh],[data-gplay],[data-gopen],[data-gnew]'); if (!t || !isGlass()) return;
  if (t.dataset.gplay) { e.stopPropagation(); const p = plById(t.dataset.gplay); if (!p) return; if (Player.src?.type === 'playlist' && Player.src.id === p.id && Player.cur()) Player.toggle(); else Player.start(p.songs, { type: 'playlist', id: p.id }); setTimeout(renderGHome, 60); return; }
  if (t.dataset.gopen) { S.openPl = t.dataset.gopen; S.setView = false; S.songSearch = ''; setPage('playlists'); return; }
  if (t.hasAttribute('data-gnew')) { S.openPl = null; S.setView = false; setPage('playlists'); openPlaylistEditor(null); return; }
  switch (t.dataset.gh) {
    case 'toggle': Player.toggle(); break;
    case 'play': { const p = plById(t.dataset.id); if (p) Player.start(p.songs, { type: 'playlist', id: p.id }); break; }
    case 'big': Player.openBig(); break;
  }
  setTimeout(renderGHero, 60);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-gopen],[data-gnew],.gh-np')) e.target.click(); });

function renderSettings(){
  if (Online.on) setTimeout(paintEmailRow, 0);
  const glass = setPanes();
  $('#setNav').innerHTML = glass ? glassSetNav() : visibleUI().map(g => `<button data-jump="${g.id}">${ic(g.icon, 16)}${esc(g.g)}</button>`).join('') + supportLink('set-sup');
  $('#setList').innerHTML = visibleUI().map(g => `<section class="group glass" id="set-${g.id}"><h4>${ic(g.icon, 19)}${esc(g.g)}</h4>${g.items.map(ctrlHTML).join('')}</section>`).join('');
  if (glass) showSetGroup(S.setCur, true);
  $('#page-settings').classList.toggle('sec-open', !!S.setOpen);   // (phones: the list of sections first, then one section)
  paintAvatar(); paintBgPreview(); updateUndo(); paintKeys();
  try { renderWrapped(); } catch (e) {}
  try { SetFind.after(); } catch (e) {}
}
function rerenderKeepScroll(){ const c = $('#content'), y = c.scrollTop, y2 = $('#setList').scrollTop; renderSettings(); c.scrollTop = y; $('#setList').scrollTop = y2; }
function paintBgPreview(){
  const p = $('#bgPrev'); if (!p) return;
  const on = S.settings.bgImage && bgURL;
  p.style.backgroundImage = on ? `url("${bgURL}")` : 'none'; p.textContent = on ? '' : 'No custom background';
  $('#bgRemoveBtn').disabled = !on;
}
function updateUndo(){ const b = $('#undoBtn'); if (b) b.disabled = JSON.stringify(S.settings) === S.snapshot; }
function setSetting(k, v){
  if (k === 'volume') { Player.setVolume(v); try { updateUndo(); } catch (e) {} return; }
  S.settings[k] = v;
  if (k === 'eqPreset' && EQ_PRESETS[v]) [S.settings.eqBass, S.settings.eqMid, S.settings.eqTreble] = EQ_PRESETS[v];
  if (['eqBass', 'eqMid', 'eqTreble'].includes(k)) { const cur = [S.settings.eqBass, S.settings.eqMid, S.settings.eqTreble].join(); const match = Object.entries(EQ_PRESETS).find(([, a]) => a.join() === cur); S.settings.eqPreset = match ? match[0] : 'custom'; $$('[data-seg="eqPreset"]').forEach(b => b.classList.toggle('on', b.dataset.v === S.settings.eqPreset)); }
  saveSettings(); applySettings(); updateUndo();
  if (['songDensity', 'nowPlayingBanner'].includes(k)) renderPlaylistsPage();
  if (k === 'playerBar' || /^pb(8d|Flow|Sound|AB)$/.test(k)) { Player.render(true); if (k === 'playerBar') { try { renderGHero(); } catch (e) {} } }
  if (k === 'mono') Player.applyAudio();
  if (k === 'schedOn') { S.settings.schedSlot = ''; if (v) Sched.tick(); }
  if (k === 'alarmOn' && v) Alarm.armed();
  if (k === 'fullScreen') FullScreen.set(!!v, true);
  if (k === 'theme') { renderGHome(); Player.render(true); }
  if (/^assist(On|Wake|Sure)$/.test(k)) { Assist.paintBtn(); Assist.syncWake(); }
  if (k === 'autoStart' || k === 'autoStartAs') syncAutoStart();
  if (k === 'globalKeys' || k === 'keysOn') syncGlobalKeys();
  if (k === 'widgetTop' || k === 'widgetPlace' || k === 'widgetAlpha' || k === 'font') Widget.sync();
  if (k === 'font') { const d = $('#fontDrop'); if (d) rerenderKeepScroll(); }
  if (k === 'cursorSize' || k === 'cursorPoint') applyCursor();
  if (['cursorFx', 'cursorFxColor', 'cursorFxSize', 'accent'].includes(k)) CurFx.apply();
}
$('#setNav').addEventListener('click', e => { const b = e.target.closest('[data-jump]'); if (b && setPanes()) { showSetGroup(b.dataset.jump); S.setOpen = true; $('#page-settings').classList.add('sec-open'); return; } if (b) $('#set-' + b.dataset.jump).scrollIntoView({ behavior: S.settings.reduceMotion ? 'auto' : 'smooth', block: 'start' }); });
const list = $('#setList');
list.addEventListener('input', e => {
  const r = e.target.closest('[data-range]'), c = e.target.closest('[data-color]');
  if (r) { const k = r.dataset.range, o = allCtrls.find(x => x.k === k); r.style.setProperty('--p', rangeP(o, +r.value)); list.querySelector(`[data-val="${k}"]`).textContent = r.value + o.u; setSetting(k, +r.value); }
  if (c) { c.previousElementSibling.textContent = c.value; colorSoon(c.dataset.color, c.value); }
});
list.addEventListener('change', e => {
  if (e.target.matches('[data-color]')) colorSoon.flush();   // (the colour you let go of is in place before anything is drawn again)
  if (e.target.matches('[data-color="btnColor"]')) rerenderKeepScroll();
  if (e.target.matches('[data-lang]')) { setSetting('lang', e.target.value); Lang.set(e.target.value); }
});   // (shows “Use the accent” once you've picked a colour)
list.addEventListener('click', e => {
  const tp = e.target.closest('[data-theme-pick]'); if (tp) { const t = tp.dataset.themePick; if (S.settings.theme !== t || S.settings.myTheme) { themeSwap(() => { pickTheme(t); S.setCur = 'themes'; S.setOpen = true; rerenderKeepScroll(); }); toast(t === 'glass' ? 'Glass theme on — everything works the same, it just looks new' : t === 'obsidian' ? 'Obsidian theme on' : t === 'sakura' ? 'Sakura theme on' : t === 'blood' ? 'Blood Moon theme on' : t === 'ocean' ? 'Ocean theme on — the sky follows your clock' : t === 'opal' ? 'Opal theme on' : t === 'phantom' ? 'Phantom theme on' : t === 'cosmic' ? 'Cosmic theme on' : t === 'ink' ? 'I.N.K theme on — white by day, black at night' : 'Back to the OG look'); } return; }
  const kb = e.target.closest('[data-kb]'); if (kb) { capturing = capturing === kb.dataset.kb ? null : kb.dataset.kb; paintKeys(); return; }
  const hm = e.target.closest('[data-hbmove]'); if (hm) { const [id, d] = hm.dataset.hbmove.split(':'), ord = homeOrder(), i = ord.indexOf(id), j = i + +d; if (i >= 0 && j >= 0 && j < ord.length) { [ord[i], ord[j]] = [ord[j], ord[i]]; S.settings.homeOrder = ord; saveSettings(); applyLayout(); rerenderKeepScroll(); } return; }
  const hs = e.target.closest('[data-hbset]'); if (hs) { const [what, id] = hs.dataset.hbset.split(':'), key = what === 'size' ? 'homeHalf' : 'homeHide'; S.settings[key] = { ...(S.settings[key] || {}), [id]: !(S.settings[key] || {})[id] }; saveSettings(); applyLayout(); rerenderKeepScroll(); return; }
  const tm = e.target.closest('[data-tabmove]'); if (tm) { const [id, d] = tm.dataset.tabmove.split(':'), ord = tabOrder(), i = ord.indexOf(id), j = i + +d; if (i >= 0 && j >= 0 && j < ord.length) { [ord[i], ord[j]] = [ord[j], ord[i]]; S.settings.tabOrder = ord; saveSettings(); applyLayout(); rerenderKeepScroll(); } return; }
  const t = e.target.closest('[data-tog]'); if (t) { const k = t.dataset.tog, o = allCtrls.find(x => x.k === k); setSetting(k, !S.settings[k]); t.querySelector('.tog').classList.toggle('on', S.settings[k]); if (o?.rerender) rerenderKeepScroll(); if (o?.reload) toast('Restart Wave.mp4 to apply this change', 3200); if (k === 'resume' && !S.settings.resume && S.user) store.del('resume.' + S.user); return; }
  const s = e.target.closest('[data-seg]'); if (s) { const k = s.dataset.seg, raw = s.dataset.v, o = allCtrls.find(x => x.k === k); setSetting(k, isNaN(+raw) ? raw : +raw); s.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === s)); if (o?.rerender) rerenderKeepScroll(); }
});

list.addEventListener('input', e => {
  const t = e.target.closest('[data-tabname]'); if (!t) return;
  const names = { ...(S.settings.tabNames || {}) }, v = t.value.replace(/\s+/g, ' ').slice(0, 16); if (v.trim()) names[t.dataset.tabname] = v; else delete names[t.dataset.tabname];
  S.settings.tabNames = names; saveSettings(); applyLayout();
});
list.addEventListener('change', e => { if (e.target.closest('[data-tabname]')) { renderPlaylistsPage(); if (window.WaveCinema && $('#page-cinema').classList.contains('on')) WaveCinema.render(); } });
document.addEventListener('click', e => { $$('.fdrop.open').forEach(d => { if (!d.contains(e.target)) { d.classList.remove('open'); d.querySelector('.fd-list').hidden = true; } }); });
document.addEventListener('click', e => { const b = e.target.closest('[data-voicepick]'); if (!b) return; setSetting('assistVoice', b.dataset.voicepick); rerenderKeepScroll(); Assist.speak('This is how I sound.', true); });
document.addEventListener('click', e => {   // Wave's own voices: hear, get, use, remove
  const b = e.target.closest('[data-vplay],[data-vget],[data-vuse],[data-vdel],[data-vstop]'); if (!b) return; const d = b.dataset;
  if (d.vplay) Talk.sample(d.vplay, b);
  else if (d.vget) Talk.get(d.vget);
  else if ('vstop' in d) Talk.stopGet();
  else if (d.vuse) { setSetting('assistVoice', 'wave:' + d.vuse); rerenderKeepScroll(); Assist.speak('This is how I sound.', true); }
  else if (d.vdel) Talk.remove(d.vdel);
});
document.addEventListener('click', e => { const b = e.target.closest('[data-nkind]'); if (!b) return; const off = { ...(S.settings.notifyOff || {}) }, k = b.dataset.nkind; if (off[k]) delete off[k]; else off[k] = true; setSetting('notifyOff', off); if (k === 'friends') paintInbox(); rerenderKeepScroll(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-langpick]'); if (!b) return; const c = b.dataset.langpick; setSetting('lang', c); Lang.set(c); rerenderKeepScroll(); });
list.addEventListener('click', e => {
  const ks = e.target.closest('[data-ksnd]'); if (ks) keySoundMenu(ks.dataset.ksnd);
});
function keySoundMenu(action){
  const label = (KEY_ACTIONS.find(([k]) => k === action) || [, 'this key'])[1], cur = (S.settings.keySounds || {})[action], lib = S.settings.soundLib || [];
  openModal(`<h3>Sound for “${esc(label)}”</h3><p class="sub">Plays when you press ${esc(prettyKey(S.settings.keys[action]))}.</p>
    ${lib.length ? `<div class="pick-list">${lib.map(m => `<button class="pick-row" data-pick="${m.id}"><span class="meta"><span class="t">${esc(m.name)}</span></span>${m.id === cur ? ic('check', 18) : ''}</button>`).join('')}</div>` : ''}
    <div class="btnrow" style="margin-bottom:10px"><button class="btn sm primary" id="ksUp">${ic('upload', 16)}Upload a sound</button>${cur ? '<button class="btn sm ghost" id="ksAll">Use it for every key</button><button class="btn sm ghost" id="ksNone">No sound</button>' : ''}</div>
    <div class="m-row"><button class="btn ghost" data-m="close">Done</button></div>`);
  const set = async id => { S.settings.keySounds = { ...(S.settings.keySounds || {}), [action]: id || undefined }; if (!id) delete S.settings.keySounds[action]; else S.settings.keySoundsOn = true; saveSettings(); await Snd.gc(); paintKeys(); rerenderKeepScroll(); };
  $$('[data-pick]').forEach(b => b.onclick = async () => { await set(b.dataset.pick); closeModal(); });
  $('#ksUp').onclick = () => pickFile('audio/*,.mp3,.m4a,.wav,.ogg,.opus,.flac,.aac', async f => { try { const m = await Snd.add(f); await set(m.id); closeModal(); toast('Sound set for “' + label + '”'); } catch (er) { toast(String(er)); } });
  if ($('#ksAll')) $('#ksAll').onclick = async () => { S.settings.keySounds = Object.fromEntries(KEY_ACTIONS.map(([k]) => [k, cur])); saveSettings(); await Snd.gc(); paintKeys(); rerenderKeepScroll(); closeModal(); toast('Every shortcut now plays this sound'); };
  if ($('#ksNone')) $('#ksNone').onclick = async () => { await set(null); closeModal(); };
}
document.addEventListener('click', async e => {
  const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
  const gp = e.target.closest('[data-gopage]'); if (gp) { setPage(gp.dataset.gopage); return; }
  const eye = e.target.closest('[data-eye]');
  if (eye) { const inp = document.getElementById(eye.dataset.eye); const vis = inp.type === 'password'; inp.type = vis ? 'text' : 'password'; eye.innerHTML = ic(vis ? 'eyeoff' : 'eye', 20); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  switch (a.dataset.act) {
    case 'logout': logout(); break;
    case 'lockset': Lock.setup(); break;
    case 'lockoff': Lock.off(); break;
    case 'locknow': Lock.show(); break;
    case 'wakeword': Assist.setWakeWord(($('#wakeWordIn') || {}).value || ''); break;
    case 'terms': openTerms(); break;
    case 'how': openHow(); break;
    case 'backupAll': exportEverything(); break;
    case 'restoreAll': $('#importIn').click(); break;
    case 'copyLog': copyLog(); break;
    case 'viewLog': viewLog(); break;
    case 'credits': openCredits(); break;
    case 'setBack': S.setOpen = false; $('#page-settings').classList.remove('sec-open'); break;
    case 'setClose': setPage(S.lastPage && S.lastPage !== 'settings' ? S.lastPage : 'home'); break;
    case 'bgUpload': $('#bgIn').click(); break;
    case 'bgRemove': await DB.del('kv', 'bg'); if (bgURL) URL.revokeObjectURL(bgURL); bgURL = null; setSetting('bgImage', false); paintBgPreview(); toast('Background removed'); break;
    case 'presetSaver': { const o = { quality: 'low', fps: 30, blur: false, starDensity: 50, pauseIdle: true, lensing: false }; if (!hasHole()) HOLE_KEYS.forEach(k => delete o[k]); Object.assign(S.settings, o); } saveSettings(); applySettings(); rerenderKeepScroll(); toast('Battery saver on'); break;
    case 'presetBest': { const o = { quality: 'ultra', fps: 0, blur: true, starDensity: 150, pauseIdle: false, lensing: true, stars: true, bhOn: true }; if (!hasHole()) HOLE_KEYS.forEach(k => delete o[k]); Object.assign(S.settings, o); } saveSettings(); applySettings(); rerenderKeepScroll(); toast('Best looking settings on'); break;
    case 'resetKeys': S.settings.keys = { ...DEFAULT_KEYS }; saveSettings(); paintKeys(); syncGlobalKeys(); toast('Shortcuts reset'); break;
    case 'widgetOn': Widget.toggle(); break;
    case 'saveName': saveName(); break;
    case 'curUpload': pickFile('image/*,.png,.gif,.svg,.webp,.ico,.cur', async f => {
      if (f.size > 3 * 1048576) return toast('That picture is too big (3 MB at most)');
      const url = await blobToDataURL(f), img = url && await loadImg(url); if (!img || !img.width) return toast("That picture can't be used as a pointer");
      if (!await DB.put('kv', new Blob([await f.arrayBuffer()], { type: f.type || 'image/png' }), 'cursor')) return toast("Couldn't save it — this device may be out of space");
      curURL = url; S.settings.cursor = { name: baseName(f.name) }; saveSettings(); await applyCursor(); rerenderKeepScroll(); toast('Your pointer is on');
    }); break;
    case 'curFxUpload': pickFile('image/*,.png,.gif,.svg,.webp', async f => {
      if (f.size > 3 * 1048576) return toast('That picture is too big (3 MB at most)');
      const url = await blobToDataURL(f), img = url && await loadImg(url); if (!img || !img.width) return toast("That picture can't be used");
      if (!await DB.put('kv', new Blob([await f.arrayBuffer()], { type: f.type || 'image/png' }), 'curfx')) return toast("Couldn't save it — this device may be out of space");
      curFxURL = url; CurFx.pic(img); S.settings.cursorFxPic = { name: baseName(f.name) }; saveSettings(); CurFx.apply(); rerenderKeepScroll(); toast('Your effect is on — move your mouse');
    }); break;
    case 'iconPick': DeskIcon.pick(); break;
    case 'iconReset': DeskIcon.reset(); break;
    case 'fallUpload': pickFile('image/*,.png,.gif,.svg,.webp', async f => {
      if (f.size > 3 * 1048576) return toast('That picture is too big (3 MB at most)');
      const url = await blobToDataURL(f), img = url && await loadImg(url); if (!img || !img.width) return toast("That picture can't be used");
      if (!await DB.put('kv', new Blob([await f.arrayBuffer()], { type: f.type || 'image/png' }), 'fallpic')) return toast("Couldn't save it — this device may be out of space");
      fallURL = url; Fall.setPic(img); S.settings.fallPic = { name: baseName(f.name) }; saveSettings(); rerenderKeepScroll(); toast('Your picture is falling now');
    }); break;
    case 'fallRemove': await DB.del('kv', 'fallpic'); fallURL = null; Fall.setPic(null); S.settings.fallPic = null; saveSettings(); rerenderKeepScroll(); toast('Falling picture removed'); break;
    case 'curFxRemove': await DB.del('kv', 'curfx'); curFxURL = null; CurFx.pic(null); S.settings.cursorFxPic = null; saveSettings(); CurFx.apply(); rerenderKeepScroll(); toast('Effect picture removed'); break;
    case 'hudOff': Hud.hide(); break;
    case 'btnColorReset': setSetting('btnColor', ''); rerenderKeepScroll(); break;
    case 'lyrColorReset': setSetting('lyrColor', ''); rerenderKeepScroll(); break;
    case 'themeReset': resetThemeLook(); rerenderKeepScroll(); toast('Back to the theme’s colours'); break;
    case 'restGo': Rest.open(); break;
    case 'dupes': Dupes.open(); break;
    case 'trash': Trash.open(); break;
    case 'autoTune': AutoTune.run(); break;
    case 'schAdd': Sched.add(); break;
    case 'schDel': Sched.del(+a.dataset.i); break;
    case 'alarmTest': Alarm.ring(true); break;
    case 'plbgSet': { const sel = $('#plbgSel'), p = sel && plById(sel.value); if (p) PlBg.open(p); break; }
    case 'covers': coverSweep(); break;
    case 'ambpick': Ambient.pickFile(); break;
    case 'ambclear': Ambient.clearFile(); break;
    case 'recap': Recap.open(); break;
    case 'mtMake': MyThemes.maker(); break;
    case 'mtSave': MyThemes.save(); break;
    case 'mtCode': MyThemes.useCode(); break;
    case 'voiceTry': Assist.speak('Hi, I’m Wave. Playing your most listened song.', true); break;
    case 'editProfile': ProfPop.open(); break;
    case 'myProfile': S.cmView = 'me'; S.profEdit = false; refreshProfile(); $('#content').scrollTop = 0; break;
    case 'cmBack': S.cmView = 'home'; S.profEdit = false; refreshProfile(); $('#content').scrollTop = 0; break;
    case 'profEdit': S.profEdit = true; refreshProfile(); break;
    case 'profDone': if (ProfPop.on) { ProfPop.close(); break; } S.profEdit = false; refreshProfile(); break;
    case 'profPic': pickFile(PIC_TYPES, f => profPicture('avatar', f)); break;
    case 'bannerUp': pickFile(PIC_TYPES, f => profPicture('banner', f)); break;
    case 'bannerDel': await DB.del('kv', 'banner.' + S.user); setAcc({ banner: 0 }); await loadBanner(); refreshProfile(); toast('Banner removed'); break;
    case 'pbgUp': pickFile(PIC_TYPES, f => profPicture('pbg', f)); break;
    case 'pbgDel': await DB.del('kv', 'pbg.' + S.user); setAcc({ pbg: 0 }); await loadBanner(); refreshProfile(); toast('Background picture removed'); break;
    case 'favPick': pickFavs(); break;
    case 'curRemove': await DB.del('kv', 'cursor'); curURL = null; S.settings.cursor = null; saveSettings(); await applyCursor(); rerenderKeepScroll(); toast('Back to the normal pointer'); break;
    case 'fontDrop': { const d = a.closest('.fdrop'), l = d.querySelector('.fd-list'); l.hidden = !l.hidden; d.classList.toggle('open', !l.hidden); if (!l.hidden) { const on = l.querySelector('.on'); if (on) l.scrollTop = on.offsetTop - 80; } break; }
    case 'bootPreview': previewBoot(); break;
    case 'bootVidUpload': pickFile('video/*,.mp4,.m4v,.mov,.webm,.mkv,.avi,.wmv', async f => {
      if (f.size > 300 * 1048576) return toast('That video is too big (300 MB at most) — a short clip works best');
      const ready = await prepareFiles([f], 'video'); if (ready.length) bootVideoEditor(ready[0]);
    }); break;
    case 'bootVidEdit': bootVideoEditor(null); break;
    case 'bootVidRemove': await DB.del('kv', 'bootvid'); S.settings.bootVideo = null; S.settings.bootStyle = 'hole'; saveSettings(); rerenderKeepScroll(); toast('Your video was removed — the black hole plays again'); break;
    case 'convStop': convStopped = true; if (ConvBox.id && DESK2) DESK2.media.stop(ConvBox.id); break;
    case 'bootPlay': if (bootSnd) stopBootSound(); else playBootSound(true); break;
    case 'bootRemove': stopBootSound(); await DB.del('kv', 'bootsnd'); S.settings.bootSound = null; saveSettings(); rerenderKeepScroll(); toast('Start-up sound removed'); break;
    case 'bootUpload': pickFile('audio/*,.mp3,.m4a,.wav,.ogg,.opus,.flac,.aac', async f => {
      try { const { blob, dur } = await Snd.check(f, 15); if (!await DB.put('kv', blob, 'bootsnd')) throw "Couldn't save it — this device may be out of space"; S.settings.bootSound = { name: baseName(f.name), dur: Math.round(Math.min(10, dur) * 10) / 10 }; saveSettings(); rerenderKeepScroll(); toast(dur > 10 ? 'Start-up sound set — the first 10 seconds will play' : 'Start-up sound set'); } catch (er) { toast(String(er)); }
    }); break;
    case 'fontUpload': pickFile('.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2', async f => {
      if (f.size > 15 * 1048576) return toast('That font file is too big (15 MB at most)');
      if (!await loadMyFont(f)) return toast("That file isn't a font Wave can use");
      if (!await DB.put('kv', new Blob([await f.arrayBuffer()], { type: f.type || 'font/ttf' }), 'myfont')) return toast("Couldn't save it — this device may be out of space");
      S.settings.myFont = { name: baseName(f.name) }; setSetting('font', 'mine'); rerenderKeepScroll(); toast('Your font is on');
    }); break;
    case 'fontRemove': await DB.del('kv', 'myfont'); S.settings.myFont = null; if (S.settings.font === 'mine') S.settings.font = 'system'; saveSettings(); applySettings(); rerenderKeepScroll(); toast('Your font was removed'); break;
    case 'ksndAll': pickFile('audio/*,.mp3,.m4a,.wav,.ogg,.opus,.flac,.aac', async f => {
      try { const m = await Snd.add(f); S.settings.keySounds = Object.fromEntries(KEY_ACTIONS.map(([k]) => [k, m.id])); S.settings.keySoundsOn = true; saveSettings(); await Snd.gc(); rerenderKeepScroll(); toast('Every shortcut now plays “' + m.name + '”'); } catch (er) { toast(String(er)); }
    }); break;
    case 'ksndClear': S.settings.keySounds = {}; saveSettings(); await Snd.gc(); rerenderKeepScroll(); toast('Key sounds removed'); break;
    case 'changePic': pickImage((data, err) => { if (err) return toast(err); const all = accounts(); all[S.user].avatar = data; saveAccounts(all); paintAvatar(); toast('Profile picture updated'); }, { round: true, title: 'Your profile picture' }); break;
    case 'expPl':
      if (!S.playlists.length) { toast('Make a playlist first'); break; }
      openModal(`<h3>Export a playlist</h3><p class="sub">Pick one. The file includes the songs, so it can be big.</p><div class="pick-list">${sortedPls().map(p => { const sz = p.songs.map(mediaById).filter(Boolean).reduce((s, m) => s + (m.size || 0), 0); return `<button class="pick-row" data-exp="${p.id}">${plIcon(p)}<div class="meta"><div class="t">${esc(p.name)}</div><div class="r">${plural(p.songs.length, 'song')} · ${fmtBytes(sz)}</div></div>${ic('upload', 18)}</button>`; }).join('')}</div><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button></div>`);
      $$('[data-exp]').forEach(b => b.onclick = () => exportPlaylist(plById(b.dataset.exp))); break;
    case 'expSet': exportSettings(); break;
    case 'imp': $('#importIn').click(); break;
    case 'resetLayout': S.settings.homeOrder = HB_IDS.slice(); S.settings.homeHalf = {}; S.settings.homeHide = {}; S.settings.tabOrder = TAB_IDS.slice(); S.settings.tabNames = {}; saveSettings(); applySettings(); renderSettings(); toast('Layout is back to normal'); break;
    case 'undo': S.settings = { ...DEFAULTS, ...JSON.parse(S.snapshot) }; saveSettings(); applySettings(); rerenderKeepScroll(); renderPlaylistsPage(); Player.render(true); toast('Settings put back'); break;
    case 'defaults':
      if (!await confirmBox('Reset to default settings?', 'Every setting goes back to how Wave.mp4 came, including colors, playback, shortcuts and your custom background. Your account, queue and playlists are not touched.', 'Reset settings')) break;
      await DB.del('kv', 'bg'); if (bgURL) URL.revokeObjectURL(bgURL); bgURL = null;
      S.settings = { ...DEFAULTS, keys: { ...DEFAULT_KEYS } }; saveSettings(); applySettings(); rerenderKeepScroll(); renderPlaylistsPage(); Player.render(true); syncGlobalKeys(); syncAutoStart(); applyCursor(); CurFx.pic(null); curFxURL = null; CurFx.apply(); toast('Settings reset to default'); break;
    case 'factory':
      if (!await confirmBox('Factory reset Wave.mp4?', 'This permanently deletes everything on this device: every account, every queue and playlist, your stats, backgrounds and all settings. This cannot be undone.', 'Delete everything', true)) break;
      await factoryReset(); break;
  }
});
// which picture is behind Wave: the one that belongs to the own theme in use (if it has one), otherwise your own background
async function loadBg(){ const st = S.settings; let b = null; try { const t = st.myTheme && MyThemes.list().find(x => x.id === st.myTheme); if (t && t.pic) b = await DB.get('kv', 'mtbg.' + t.id); if (!(b instanceof Blob)) b = await DB.get('kv', 'bg'); } catch (e) {} if (bgURL) URL.revokeObjectURL(bgURL); bgURL = b instanceof Blob ? URL.createObjectURL(b) : null; applySettings(); try { paintBgPreview(); } catch (e) {} }
function showBg(blob){ if (bgURL) URL.revokeObjectURL(bgURL); bgURL = blob ? URL.createObjectURL(blob) : null; applySettings(); }
const bgIn = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'bgIn' });
document.body.appendChild(bgIn);
bgIn.addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!(f.type || '').startsWith('image/')) return toast("That file isn't a picture");
  const u = URL.createObjectURL(f), img = await loadImg(u); if (!img || !img.naturalWidth) { URL.revokeObjectURL(u); return toast("That picture can't be used"); }
  const k = Math.min(1, 2400 / Math.max(innerWidth, innerHeight)), W = Math.round(innerWidth * Math.max(1, devicePixelRatio || 1) * k) || 1920, H = Math.round(innerHeight * Math.max(1, devicePixelRatio || 1) * k) || 1080;
  const c = await cropImage(img, { W, H, title: 'Your background' }); URL.revokeObjectURL(u); if (!c) return;   // (cancelled)
  let blob = null; try { blob = dataToBlob(c.toDataURL('image/jpeg', .9)); } catch (er) {} if (!blob) return toast("That picture can't be used");
  await DB.put('kv', blob, 'bg'); if (bgURL) URL.revokeObjectURL(bgURL); bgURL = URL.createObjectURL(blob);
  setSetting('bgImage', true); paintBgPreview(); toast('Background updated');
});
async function factoryReset(){
  Player.stop();
  await DB.clear('media'); await DB.clear('kv'); await DB.clear('playlists');
  urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
  if (bgURL) URL.revokeObjectURL(bgURL); bgURL = null;
  Stats.data = null; store.wipe(); ss.del();
  S.settings = { ...DEFAULTS, keys: { ...DEFAULT_KEYS } }; S.user = null; S.media = []; S.playlists = [];
  applySettings(); logout(); toast('Wave.mp4 was reset to factory settings');
}

/* =====================================================================
   Fit the whole screen (iPhone/iPad home-screen apps).
   iOS lays the page out one status bar too short, which leaves an empty strip under the tab bar.
   Measure the real screen and stretch the page to it. Re-checked when the phone is rotated.
   ===================================================================== */
const Fit = (() => {
  const root = document.documentElement;
  const fullH = () => matchMedia('(orientation: portrait)').matches ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  function measure(){
    let gap = 0;
    try {
      if (isIOS && isInstalled() && document.body) {
        const full = fullH();
        if (root.classList.contains('gapfix')) {
          // already stretched (set before the first frame): keep it unless it now overshoots the real screen
          gap = document.body.getBoundingClientRect().height > full + 2 ? 0 : parseFloat(root.style.getPropertyValue('--gap')) || 0;
        } else {
          const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;visibility:hidden;height:0;padding-top:var(--sat)';
          document.body.appendChild(probe); const sat = parseFloat(getComputedStyle(probe).paddingTop) || 0; probe.remove();
          const g = full - root.clientHeight;
          if (sat > 0 && g > 2 && g <= 120) gap = g;
        }
        if (matchMedia('(orientation: portrait)').matches && !DEMO) { try { gap ? localStorage.setItem('wave.gapfix', JSON.stringify({ full, gap })) : localStorage.removeItem('wave.gapfix'); } catch (e) {} }
      }
    } catch (e) {}
    root.style.setProperty('--gap', gap + 'px'); root.classList.toggle('gapfix', gap > 0);
    BH.refresh();
  }
  function remeasure(){ root.classList.remove('gapfix'); root.style.setProperty('--gap', '0px'); setTimeout(measure, 350); }
  addEventListener('orientationchange', remeasure);
  addEventListener('pageshow', () => { if (!root.classList.contains('gapfix')) measure(); });
  // the page itself never scrolls (only the lists inside it do); snap back if the keyboard or a jump nudged it
  const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !['range', 'checkbox', 'file', 'color'].includes(a.type); };
  const kbUp = () => { const vv = window.visualViewport; return !!vv && root.clientHeight - vv.height > 120; };
  const settle = () => { if ((scrollY || scrollX) && !(typing() && kbUp())) scrollTo(0, 0); };   // only the keyboard may move the page, and only while it is up
  addEventListener('scroll', settle, { passive: true });
  document.addEventListener('focusout', () => setTimeout(settle, 80));
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { setTimeout(settle, 60); setTimeout(settle, 400); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) measure(); });
  return { measure, recheck: measure };   // once stretched it stays that way until the phone is rotated
})();

