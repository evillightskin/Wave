/* =====================================================================
   Community: people on Wave, profiles, friends and requests
   ===================================================================== */
const CM = { tab: 'people', q: '', list: null, page: 0, more: false, friends: null, invites: null, person: null, loading: false, err: '' };
const pAv = (p, cls = 'av') => `<span class="${cls}">${p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" loading="lazy">` : esc(initial((p && (p.display_name || p.username)) || '?'))}</span>`;
const pName = p => esc(p.display_name || p.username || '');
async function cmLoad(what){
  CM.loading = true; CM.err = ''; paintCM();
  try {
    if (!(await Net.session())) throw new Error('signin');
    if (CM.friends === null && what !== 'friends') CM.friends = await Net.friends() || [];
    if (what === 'people' || what === 'more') { /* (everyone on Wave, a page at a time — never yourself) */ if (what === 'people' || !CM.hide) CM.hide = new Set((CM.friends || []).map(f => f.user_id).filter(Boolean)); const rows = (await Net.people(CM.q, what === 'more' ? CM.page + 1 : 0, [...CM.hide])).filter(x => x.id !== Online.acc?.uid); if (what === 'more') { CM.page++; CM.list = (CM.list || []).concat(rows); } else { CM.page = 0; CM.list = rows; } CM.more = rows.length === Net.PAGE; }
    if (what === 'friends') CM.friends = await Net.friends() || [];
    { const me = (CM.list || []).find(x => x.id === Online.acc?.uid); if (me) setMyBadges(me.badges); else if (!CM.meChecked) { CM.meChecked = true; Net.me().then(p => p && setMyBadges(p.badges)).catch(() => {}); } }   // (your badges, as the server has them)
    Online.inbox.requests = (CM.friends || []).filter(f => f.status === 'pending' && f.direction === 'in').length; paintInbox();
  } catch (e) { CM.err = /signin|permission denied|jwt|not_signed_in|401/i.test(String(e && (e.message || e))) ? 'signin' : Net.why(e); }
  CM.loading = false; paintCM();
}
const relOf = id => { const f = (CM.friends || []).find(x => x.user_id === id); return !f ? 'none' : f.status === 'accepted' ? 'friends' : f.direction === 'out' ? 'sent' : 'asked'; };
function relBtn(id, small){
  const r = relOf(id), sm = small ? ' sm' : '';
  if (id === Online.acc?.uid) return '';
  if (r === 'friends') return `<button class="btn${sm} ghost" data-cm="unfriend" data-id="${id}">${ic('check', 15)}Friends</button>`;
  if (r === 'sent') return `<button class="btn${sm} ghost" data-cm="cancel" data-id="${id}">Requested</button>`;
  if (r === 'asked') return `<button class="btn${sm} primary" data-cm="accept" data-id="${id}">Accept</button><button class="btn${sm} ghost" data-cm="decline" data-id="${id}">Decline</button>`;
  return `<button class="btn${sm} primary" data-cm="add" data-id="${id}">${ic('plus', 15)}Add friend</button>`;
}
function personRow(p, extra){
  const id = p.id || p.user_id;
  if (id && id === Online.acc?.uid) { const a = curAcc() || {}; p = { ...p, display_name: a.name || p.display_name, avatar_url: a.avatar || p.avatar_url }; }
  return `<div class="cm-row-p" data-cm="open" data-id="${id}">${pAv(p)}<span class="who"><b>${pName(p)}</b><small>@${esc(p.username)}${p.favorite_artist ? ` · loves ${esc(p.favorite_artist)}` : ''}</small></span><span class="acts">${extra != null ? extra : relBtn(p.id || p.user_id, true)}</span></div>`; }
function cmNotOnline(){
  return `<div class="cm-people glass ol-claim"><div class="soon small"><div class="soon-ic">${ic('people', 30)}</div><b>Make your Wave account</b><p>Add friends and see everyone's profiles. Your music stays on this device.</p>
    <div class="btnrow" style="justify-content:center;margin-top:12px"><button class="btn primary" data-ol="claim">Make your account</button><button class="btn ghost" data-ol="claimIn">Sign in</button></div></div></div>`;
}
function cmPeopleHTML(){
  if (CM.list === null && !CM.loading && !CM.err) { setTimeout(() => cmLoad('people')); }
  const hide = CM.hide || new Set(), rows = (CM.list || []).filter(p => p.id !== Online.acc?.uid && !hide.has(p.id));   // (everyone on Wave except you — and except the people you already have: friends and requests are on the Friends tab only)
  return `<div class="cm-ptop"><span><b>People on Wave</b><small>Tap anyone to see their profile</small></span><form class="cm-search" id="cmSearch">${ic('search', 16)}<input id="cmQ" placeholder="Search usernames" value="${esc(CM.q)}" autocapitalize="off" spellcheck="false" aria-label="Search people"></form></div>
    <div class="cm-list">${rows.map(p => personRow(p)).join('') || (CM.loading ? '' : `<p class="cm-empty">${CM.q ? (hide.size ? 'Nobody else with that username. Your friends and requests are on the Friends tab.' : 'Nobody with that username.') : (hide.size ? 'Nobody else here yet. Your friends are on the Friends tab.' : 'Nobody else here yet.')}</p>`)}
    ${CM.more ? `<button class="btn ghost full" data-cm="more">Show more</button>` : ''}</div>`;
}
function cmFriendsHTML(){
  if (CM.friends === null && !CM.loading && !CM.err) setTimeout(() => cmLoad('friends'));
  const f = CM.friends || [], acc = f.filter(x => x.status === 'accepted'), inc = f.filter(x => x.status === 'pending' && x.direction === 'in'), out = f.filter(x => x.status === 'pending' && x.direction === 'out');
  const sec = (t, list, extra) => list.length ? `<div class="cm-sec"><small>${t} · ${list.length}</small>${list.map(p => personRow(p, extra(p))).join('')}</div>` : '';
  return `<div class="cm-list">${sec('Friend requests', inc, p => `<button class="btn sm primary" data-cm="accept" data-id="${p.user_id}">Accept</button><button class="btn sm ghost" data-cm="decline" data-id="${p.user_id}">Decline</button>`)}
    ${sec('Friends', acc, p => '')}
    ${sec('Requests you sent', out, p => `<button class="btn sm ghost" data-cm="cancel" data-id="${p.user_id}">Cancel</button>`)}
    ${!f.length && !CM.loading ? `<p class="cm-empty">No friends yet. Find people on the Everyone tab and add them.</p>` : ''}</div>`;
}
function cmPersonHTML(){
  const p = CM.person; if (!p) return `<p class="cm-empty">Loading…</p>`;
  const favs = Array.isArray(p.favorite_songs) ? p.favorite_songs : [], since = memberSince(Date.parse(p.created_at), p.username);
  const mode = p.background_url ? 'pic' : p.color1 && p.color2 ? 'theme' : '', style = mode === 'pic' ? `background-image:url('${esc(p.background_url)}')` : mode === 'theme' ? `--c1:${p.color1};--c2:${p.color2}` : '';
  return `<div class="pc glass${mode ? ' ' + mode : ''}" style="${style}"><div class="pc-banner"${p.banner_url ? ` style="background-image:url('${esc(p.banner_url)}')"` : ''}></div>
    <div class="pc-av">${p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : esc(initial(p.display_name || p.username))}</div>
    <div class="pc-in"><div class="pc-name"><span>${pName(p)}</span></div><small class="pc-user"><span class="pc-at">@${esc(p.username)}</span><i>${esc(sinceShort(Date.parse(p.created_at), p.username))}</i></small>
      ${Array.isArray(p.badges) && p.badges.length ? `<div class="prof-badges big">${p.badges.filter(b => BADGES[b]).map(badgeHTML).join('')}</div>` : ''}
      <p class="pc-bio${p.bio ? '' : ' none'}">${p.bio ? esc(p.bio) : 'No bio yet'}</p>
      ${p.favorite_artist ? `<div class="pc-sec"><small>Favorite artist</small><b class="pc-artist">${esc(p.favorite_artist)}</b></div>` : ''}
      ${favs.length ? `<div class="pc-sec"><small>Favorite songs</small><div class="pc-favs">${favs.map(m => `<div class="pc-fav">${songIcon({ title: m.title || '?', artist: m.artist || '' })}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span></div>`).join('')}</div></div>` : ''}
      <div class="btnrow pc-acts">${relBtn(p.id)}</div>
    </div></div>`;
}
// The Community page (signed in). Your own profile and its editor stay as they were (S.cmView === 'me').
function renderCommunityOnline(pg){
  const acc = curAcc() || {}, t = CM.tab;
  if (S.cmView && S.cmView.startsWith('user:')) {
    pg.innerHTML = `<div class="cm-view"><button class="btn sm ghost cm-back" data-cm="back">${ic('back', 16)}${esc(tabName('community'))}</button>${cmPersonHTML()}</div>`; return;
  }
  const n = Online.inbox;
  pg.innerHTML = `<div class="cm-bar"><h1 class="page-title">${esc(tabName('community'))}</h1>
      <button class="cm-mebtn glass" data-act="myProfile"><span class="av">${acc.avatar ? `<img src="${esc(acc.avatar)}" alt="">` : esc(initial(acc.name || '?'))}</span><span><b>${esc(acc.name || '')}</b><small>@${esc(Online.acc.username)} · your profile</small></span>${ic('fwd', 18)}</button></div>
    <div class="cm-people glass">
      <div class="cm-tabs" role="tablist">${[['people', 'Everyone'], ['friends', 'Friends', n.requests]].map(([k, l, c]) => `<button class="${t === k ? 'on' : ''}" data-cm="tab" data-tab="${k}" role="tab" aria-selected="${t === k}">${l}${c ? `<i class="cnt">${c}</i>` : ''}</button>`).join('')}</div>
      <div id="cmBody">${CM.err === 'signin' ? `<div class="cm-err">Your sign-in ran out on this device. <button class="btn sm primary" data-ol="claimIn">Sign in again</button></div>` : CM.err ? `<div class="cm-err">${esc(CM.err)} <button class="btn sm ghost" data-cm="retry">Try again</button></div>` : ''}${t === 'friends' ? cmFriendsHTML() : cmPeopleHTML()}${CM.loading ? '<div class="cm-load"><i></i><i></i><i></i></div>' : ''}</div>
    </div>`;
}
function paintCM(){ const pg = $('#page-community'); if (!pg || !pg.classList.contains('on')) return; const c = $('#content'), y = c.scrollTop; renderCommunity(); c.scrollTop = y; const q = $('#cmQ'); if (q && CM.typing) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
async function openPerson(id){ S.cmView = 'user:' + id; CM.person = null; paintCM(); $('#content').scrollTop = 0; try { const [p] = await Promise.all([Net.person(id), CM.friends ? null : Net.friends().then(f => { CM.friends = f || []; })]); CM.person = p; } catch (e) { CM.person = null; toast(Net.why(e)); S.cmView = null; } paintCM(); }
async function friendAct(kind, id){
  try {
    const r = kind === 'add' ? await Net.addFriend(id) : kind === 'accept' ? await Net.accept(id) : await Net.unfriend(id);
    toast({ sent: 'Friend request sent', accepted: 'You are now friends', removed: kind === 'unfriend' ? 'Removed from friends' : kind === 'decline' ? 'Request declined' : 'Request cancelled', already_friends: "You're already friends", already_sent: 'Request already sent', too_many: 'You have too many requests waiting — cancel some first', not_found: 'That request is gone' }[r] || 'Done');
    CM.friends = await Net.friends() || []; CM.stale = true;   /* (the Everyone list is tidied the next time it is opened — the row you just pressed stays where it is) */
    Online.inbox.requests = CM.friends.filter(f => f.status === 'pending' && f.direction === 'in').length; paintInbox();
  } catch (e) { toast(Net.why(e)); }
  paintCM();
}
document.addEventListener('submit', e => { if (e.target.id !== 'cmSearch') return; e.preventDefault(); CM.q = $('#cmQ').value.trim(); CM.typing = false; cmLoad('people'); });
let cmQT = 0;
document.addEventListener('input', e => { if (e.target.id !== 'cmQ') return; clearTimeout(cmQT); cmQT = setTimeout(() => { CM.q = e.target.value.trim(); CM.typing = true; cmLoad('people'); }, 450); });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-cm]'); if (!b) return;
  const k = b.dataset.cm, id = b.dataset.id;
  if (k !== 'open') e.stopPropagation();
  if (k === 'tab') { CM.tab = b.dataset.tab; CM.err = ''; if (CM.tab === 'friends') CM.friends = null; else if (CM.tab === 'people' && CM.stale) { CM.list = null; CM.stale = false; } paintCM(); return; }
  if (k === 'open') { if (e.target.closest('button')) return; if (id === Online.acc?.uid) { S.cmView = 'me'; S.profEdit = false; refreshProfile(); $('#content').scrollTop = 0; return; } return openPerson(id); }
  if (k === 'back') { S.cmView = null; CM.person = null; paintCM(); return; }
  if (k === 'more') return cmLoad('more');
  if (k === 'retry') { CM.err = ''; CM.list = CM.tab === 'people' ? null : CM.list; CM.friends = CM.tab === 'friends' ? null : CM.friends; paintCM(); return; }
  if (k === 'unfriend' && !(await confirmBox('Remove friend?', 'You can add each other again later.', 'Remove', true))) return;
  if (['add', 'accept', 'decline', 'cancel', 'unfriend'].includes(k)) return friendAct(k, id);
});


function startAuth(){
  const id = store.get('session') || ss.get();
  if (id && accounts()[id]) resume(id); else go('login');
}
(async function init(){
  applySettings(); Fit.measure(); [150, 600, 1500].forEach(ms => setTimeout(Fit.measure, ms));
  if (!isPreview) { try { navigator.serviceWorker.register('sw.js'); } catch (e) {} }
  if (!DEMO) await openDB();
  await loadBg();
  restoreMyFont(); startBootVideo(); playBootSound(false); paintWidgetBtns(); loadCursor(); loadFallPic(); loadNavIcons(); setTimeout(() => { try { Assist.syncWake(); } catch (e) {} }, 1500); setTimeout(() => { try { Talk.refresh(); } catch (e) {} }, 2500);
  if (!DEMO && S.settings.lang && S.settings.lang !== 'en') Lang.set(S.settings.lang);   // (Settings → Appearance → Language)
  if (DESK2 && DESK2.bootDone) WaveBoot.onEnd(() => DESK2.bootDone());   // Windows opened Wave as a widget / minimized: switch once the start-up is over
  if (DESK2) {
    DESK2.keys.onKey(a => { if (SPECIAL_KEYS.includes(a)) runAction(a); });
    if (DESK2.app && DESK2.app.onReady) DESK2.app.onReady(v => toast(`Wave ${v} is ready to install — Settings → About`, 6000, 'update'));   // a new version of the app downloaded itself
    DESK2.onPanic(v => { if (!v) { Panic.on = false; $('#panicCover').hidden = true; } });   // brought back by opening Wave again
    syncGlobalKeys(); Widget.sync(); try { DeskIcon.load(); } catch (e) {}
    DESK2.autoStart.get().then(r => { if (r && (r.on !== !!S.settings.autoStart || (r.on && r.as !== S.settings.autoStartAs))) { S.settings.autoStart = !!r.on; if (r.on) S.settings.autoStartAs = r.as; saveSettings(); } }).catch(() => {});
  }
  if (!DEMO && isAuthLink()) openAuthLink();   // a link from a Wave email (reset password / recovery email)
  else if (DEMO) startDemo();   // the live preview on the website
  else if (PHONE_BLOCK) { renderInstall(); show('install'); }   // Android in a browser: the website only, however Wave was opened (the Android app is the way in)
  else if (isInstalled()) startAuth();
  else { renderInstall(); show('install'); }
})();
/* ----- the live preview: the website's 10 songs (30-second previews from Apple, played straight from Apple), 3 playlists,
   a few days of listening — and settings, adding files and logging out are locked ----- */
const DEMO_SONGS = [['Last Resort', 'Papa Roach'], ['Blinding Lights', 'The Weeknd'], ['Mr. Brightside', 'The Killers'], ['Numb', 'Linkin Park'], ['HUMBLE.', 'Kendrick Lamar'],
  ['Lose Yourself', 'Eminem'], ['SICKO MODE', 'Travis Scott'], ['Smells Like Teen Spirit', 'Nirvana'], ['Bohemian Rhapsody', 'Queen'], ['In the End', 'Linkin Park']];
/* ----- Discord status extras ----- */
const PRESENCE_BUTTONS = [{ label: 'Discord', url: 'https://discord.gg/nFFr3zE9Dg' }, { label: 'Download', url: 'https://evillightskin.github.io/Wave/' }];
// The song's cover for the Discord card: Discord can only show pictures that are online, so it's looked up on Apple's
// music search by the song's name and artist (once per song; kept on this device). Only with Track artwork on.
// The song's cover on Discord: only the cover you gave the song in Wave (never one found online). Discord can only show a
// picture that's on the internet, so with a Wave account a small copy (256×256) goes to your folder on Wave's server, once
// per picture. Guests, and songs without a cover, get the Wave picture.
const PresArt = (() => {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('wave.rpcArt') || '{}') || {}; localStorage.removeItem('wave.presArt'); } catch (e) {}
  const busy = new Set();
  function small(src){
    return new Promise(res => { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), s = Math.min(im.naturalWidth, im.naturalHeight);
      g.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 256, 256); c.toBlob(b => res(b), 'image/jpeg', .86); } catch (e) { res(null); } }; im.onerror = () => res(null); im.src = src; });
  }
  function get(m){
    if (!m || !m.icon || typeof m.icon !== 'string' || !Online.on || !Online.acc || DEMO) return null;
    const k = hash(m.icon).toString(36) + m.icon.length.toString(36);
    if (k in saved) return saved[k] || null;
    if (!busy.has(k)) { busy.add(k); (async () => {
      let url = ''; try { const b = await small(m.icon); if (b) url = await Net.uploadCover(k, b) || ''; } catch (e) {}
      if (url) { saved[k] = url; const ks = Object.keys(saved); if (ks.length > 500) delete saved[ks[0]]; try { localStorage.setItem('wave.rpcArt', JSON.stringify(saved)); } catch (e) {} }
      busy.delete(k); if (url) Player.presence();
    })(); }
    return null;
  }
  return { get };
})();
function demoLookup(t, a){
  return new Promise(res => {
    const norm = x => String(x || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
    const cb = '__waveDemo' + Math.random().toString(36).slice(2), sc = document.createElement('script'); let done = false, to = 0;
    const fin = v => { if (done) return; done = true; clearTimeout(to); window[cb] = () => {}; sc.remove(); res(v); };
    window[cb] = j => {
      const list = ((j && j.results) || []).filter(r => r && /^https:\/\//.test(r.previewUrl || '') && norm(r.trackName).startsWith(norm(t)) && norm(r.artistName).includes(norm(a)));
      const pick = list.find(r => r.trackExplicitness !== 'explicit') || list[0];
      fin(pick ? { url: pick.previewUrl, art: /^https:\/\//.test(pick.artworkUrl100 || '') ? pick.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x600bb.') : null } : null);   // the real cover art too
    };
    to = setTimeout(() => fin(null), 6000); sc.onerror = () => fin(null);
    sc.src = `https://itunes.apple.com/search?term=${encodeURIComponent(t + ' ' + a)}&media=music&entity=song&limit=15&callback=${cb}`;
    document.head.appendChild(sc);
  });
}
function demoSilence(){   // 30 seconds of silence, for a song whose preview can't be reached (no internet)
  const n = 8000 * 30, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, x) => { for (let i = 0; i < x.length; i++) b[o + i] = x.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
async function startDemo(){
  const id = 'demo', now = Date.now(), found = await Promise.all(DEMO_SONGS.map(([t, a]) => demoLookup(t, a)));
  let quiet = null;
  DEMO_SONGS.forEach(([t, a], i) => {   // (the songs are only in the playlists — the queue on Home starts empty)
    const url = found[i]?.url || (quiet ||= demoSilence());
    memDB.media.set('dm' + i, { id: 'dm' + i, user: id, order: i + 1, title: t, artist: a, icon: found[i]?.art || null, fileName: t + '.m4a', ext: 'm4a', type: 'audio/mp4', inQueue: false, kind: 'audio', size: 960000 + i * 37000, duration: 30, url, added: now - i * 1000 });
  });
  [['Late Night Drive', [1, 2, 6, 3, 9]], ['Gym', [5, 0, 4, 9, 6]], ['Classics', [8, 7, 2, 3]]].forEach(([n, ix], k) =>
    memDB.playlists.set('dp' + k, { id: 'dp' + k, user: id, name: n, icon: null, iconType: '', songs: ix.map(i => 'dm' + i), fx: { reverb: 0, room: 'hall' }, pinned: k === 0 ? now : 0, created: now - (3 - k) * 864e5, updated: now }));
  const days = {};   // a few days of listening, so Home and Usage look like they do after a week of use
  for (let d = 6; d >= 1; d--) {
    const k = dayKey(new Date(now - d * 864e5)), h = new Array(24).fill(0); h[20] = 1500 + d * 90; h[21] = 1200; h[16] = 600;
    days[k] = { app: 3300 + d * 170, listen: 2400 + d * 230, plays: 14 + d * 3, opens: 1 + (d % 2), h, songs: Object.fromEntries(DEMO_SONGS.slice(0, 6).map(([t, a], i) => ['dm' + i, { s: 300 + i * 40 + d * 20, p: 2 + (i + d) % 4, t, a }])), pls: { dp0: { s: 1400 + d * 60, n: 'Late Night Drive' } }, artists: Object.fromEntries(DEMO_SONGS.slice(0, 6).map(([t, a], i) => [a, 300 + i * 40])) };
  }
  store.set('stats.' + id, { days });
  saveAccounts({ [id]: { name: 'Guest', avatar: null, tos: true, created: now - 7 * 864e5 } });
  S.settings.fxEngine = false;   // the previews come from Apple: played as they are, with no sound effects in between
  const note = $('#demoNote'); if (note) note.hidden = false;
  $('#setList').setAttribute('inert', '');
  await enterApp(id);
}
if (DEMO) {
  const nope = () => toast('Adding your own files works in the Wave app — this is just a preview');
  const pick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function(){ if (this.type === 'file') return nope(); return pick.apply(this, arguments); };
  if (HTMLInputElement.prototype.showPicker) { const sp = HTMLInputElement.prototype.showPicker; HTMLInputElement.prototype.showPicker = function(){ if (this.type === 'file') return nope(); return sp.apply(this, arguments); }; }
  ['dragover', 'drop'].forEach(ev => addEventListener(ev, e => { e.preventDefault(); e.stopImmediatePropagation(); if (ev === 'drop') nope(); }, true));
  document.addEventListener('click', e => { if (e.target.closest('[data-act="logout"]')) { e.preventDefault(); e.stopImmediatePropagation(); toast('This is a preview — there’s nothing to log out of'); } }, true);
  ['click', 'input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('#setList')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true));   // settings stay locked (profile, banner and favorites too), even for clicks made by a script
  addEventListener('message', e => {   // the website pauses the preview when you leave it, and stops drawing it while it's out of sight
    if (e.origin !== location.origin) return; const d = e.data || {};
    if (d.wave === 'demo-pause' && Player.isPlaying()) Player.toggle();
    if (d.wave === 'demo-visible') demoHidden = !d.v;
  });
}
/* The Android app has downloaded a newer Wave while this (older) one is on the screen. It used to wait for the next time
   Wave was opened from nothing — so opening Wave after a week away showed last week's Wave, and a Wave that was never
   closed stayed old. Now it is used (the page loads again, about a second) as soon as that costs nothing:
     · nothing touched yet and no song loaded (Wave has only just opened): at once;
     · otherwise when you leave Wave with nothing going on, or when you come back to it and no music is playing
       (your song and your spot come back, as they do whenever Wave opens — so only with "Resume where you left off" on);
     · and failing all that, the next time Wave opens, as before. Music that is playing is never interrupted. */
const AndUp = (() => {
  let touched = false, waiting = false, done = false;
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { touched = true; }, { capture: true, passive: true });
  const has = () => { try { return !!Player.cur(); } catch (e) { return true; } };
  const playing = () => { try { return !!Player.isPlaying(); } catch (e) { return true; } };
  const busy = () => { try {   // something is open or half typed: not now
    if (document.querySelector('#modal.on,#big.open,#car.on,#rest.on,#assist.on') || Studio.open) return true;
    return $$('input,textarea').some(i => i.offsetWidth > 0 && !/^(checkbox|radio|range|file|button|submit|color)$/.test(i.type) && i.value);
  } catch (e) { return true; } };
  const untouched = () => !touched && !has();
  const calm = () => !has() && !busy();                                                          // leaving Wave: nothing to lose
  const back = () => !playing() && !busy() && (!has() || S.settings.resume !== false);          // coming back: the song and the spot return
  function use(){
    if (done || !window.WaveAndroid) return false; done = true;
    try { if (typeof window.WaveAndroid.apply === 'function') window.WaveAndroid.apply(); else window.WaveAndroid.update(); return true; } catch (e) { done = false; return false; }
  }
  function later(){ if (!waiting) toast('A newer Wave is ready — it’s used the next time you open Wave', 5200, 'update'); waiting = true; }
  function got(){
    if (done) return;
    if (!untouched()) return later();
    toast('Updating Wave…', 2400, 'update'); setTimeout(() => { if (!untouched() || !use()) later(); }, 350);
  }
  document.addEventListener('visibilitychange', () => {
    if (!waiting || done) return;
    if (document.hidden) { if (calm()) use(); }
    else if (back()) { toast('Updating Wave…', 2400, 'update'); setTimeout(() => { if (back()) use(); }, 350); }
  });
  return { got, untouched, calm, back, get waiting(){ return waiting; } };
})();
/* The Android app talks to Wave through these two: its media buttons (notification, lock screen, headphones), "a newer Wave
   was downloaded", and the phone's Back button (closes what's open, then goes Home; on Home the app goes to the background). */
window.__waveNative = (cmd, arg) => {
  try { if (ApkUp.native(cmd, arg)) return; } catch (e) {}
  if (cmd === 'updated') { AndUp.got(); return; }
  if (cmd === 'noisy') { if (Player.isPlaying()) Player.pause(); return; }   // (headphones unplugged)
  if (cmd === 'voice') { Assist.heard(String(arg || '')); return; }   // (Wave Assistant: the phone's speech prompt)
  if (cmd === 'voice-error') { Assist.missed(arg); return; }
  Player.remote(cmd, arg);
};
window.__waveBack = () => {
  try {
    if ($('#modal')?.classList.contains('on')) { closeModal(); return true; }
    if ($('#big')?.classList.contains('open')) { Player.closeBig ? Player.closeBig() : $('#big').classList.remove('open'); return true; }
    if (!$('#app')?.classList.contains('on')) return false;
    const cur = ($('.page.on')?.id || '').slice(5);
    if (cur === 'community' && S.cmView && S.cmView !== 'home') { S.cmView = 'home'; setPage('community', true); return true; }
    if (cur === 'settings' && S.setOpen && setPanes() && phoneLayout()) { S.setOpen = false; $('#page-settings').classList.remove('sec-open'); return true; }   // (Android's Back: from a section to the list of sections)
    if (cur && cur !== 'home') { setPage('home'); return true; }
  } catch (e) {}
  return false;
};
/* ----- option switches (.seg): the highlight slides to the choice you make — the same in every switch, and also when the page is drawn again ----- */
const Seg = (() => {
  const last = new Map(), seen = new WeakSet();   // (where each switch's highlight was last, so it can glide from there)
  const keyOf = el => { if (el.id) return '#' + el.id; const b = el.querySelector('button'); if (!b) return ''; const k = Object.keys(b.dataset)[0] || ''; return k + (k === 'seg' ? ':' + b.dataset.seg : ''); };
  function place(th, r, glide){ th.style.transition = glide ? '' : 'none'; th.style.transform = `translate(${r.x}px,${r.y}px)`; th.style.width = r.w + 'px'; th.style.height = r.h + 'px'; if (th.classList.contains('off')) th.classList.remove('off'); if (!glide) { void th.offsetWidth; th.style.transition = ''; } }
  function sync(el, still){
    if (!el.isConnected) return; let th = null; for (const c of el.children) if (c.classList.contains('seg-th')) { th = c; break; }
    const fresh = !th; if (fresh) { th = document.createElement('i'); th.className = 'seg-th off'; th.setAttribute('aria-hidden', 'true'); el.appendChild(th); }
    let on = null; for (const c of el.children) if (c.tagName === 'BUTTON' && c.classList.contains('on')) { on = c; break; }
    const k = keyOf(el);
    if (!on) { if (!th.classList.contains('off')) th.classList.add('off'); if (!el.dataset.sg) el.dataset.sg = '1'; last.delete(k); return; }
    if (!on.offsetWidth) return;   // (not on screen yet: its size is not known — it is placed when it shows)
    const r = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight }, was = last.get(k), calm = !!S.settings.reduceMotion || still, now = performance.now();
    const same = (p, q) => p.x === q.x && p.y === q.y && p.w === q.w && p.h === q.h, bare = p => ({ x: p.x, y: p.y, w: p.w, h: p.h });
    if (!el.dataset.sg) el.dataset.sg = '1';
    if (!fresh && !th.classList.contains('off')) {   // already showing: glide to the new choice (nothing to do if it is where it should be)
      if (was && same(was, r)) return;
      place(th, r, !calm); last.set(k, { ...r, from: was && !calm ? bare(was) : null, t: now }); return;
    }
    // a switch that has just been drawn (again): its highlight starts where it was, so the change is one smooth move
    const from = was && !same(was, r) ? bare(was) : was && was.from && now - was.t < 340 ? was.from : null;
    if (from && !calm) { place(th, from, false); place(th, r, true); } else place(th, r, false);
    last.set(k, { ...r, from: null, t: now });
  }
  function adopt(el){
    if (seen.has(el)) return; seen.add(el);
    const mine = n => !!(n && n.classList && n.classList.contains('seg-th'));   // (the highlight's own changes are not a reason to place it again)
    try { new MutationObserver(ms => { if (ms.some(m => m.type === 'childList' ? ![...m.addedNodes, ...m.removedNodes].every(mine) : !mine(m.target))) sync(el); }).observe(el, { attributes: true, attributeFilter: ['class'], subtree: true, childList: true }); } catch (e) {}
    try { if ('ResizeObserver' in window) new ResizeObserver(() => sync(el, true)).observe(el); } catch (e) {}
    sync(el);
  }
  const scan = () => { try { document.querySelectorAll('.seg').forEach(adopt); } catch (e) {} };   // (right after the page changes, before it is painted: a new switch never shows without its highlight)
  try { new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) return scan(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}   // (only when something new was put on the page — not for a clock or a time that just changed its words)
  addEventListener('resize', () => { try { document.querySelectorAll('.seg[data-sg]').forEach(el => sync(el, true)); } catch (e) {} });
  scan();
  return { scan, sync };
})();
window.WaveAPI = { AndUp, Own, readable, plIconURL, plTouch, bulkDelete, removeManyFromPlaylist, renderPlaylistsPage, renderQueue, Mp3Fix, ApkUp, Preview, launchLook, launchBack, Snd, Opal, Phantom, Cosmic, Ink, InkPal, isInk, isLight, lightLook, inkFlip, inkWatch, resetThemeLook, oledOn, DeskIcon, isOpal, isPhantom, isCosmic, canCosmic, themesNow, guardTheme, SetFind, ProfPop, themeSwap, hasHole, Seg, Sched, Alarm, Clockwork, FullScreen, AutoTune, hmOf, pickTheme, Trash, PlBg, PlExport, loadLibrary, savePl, removeFromQueue, removeFromPlaylist, deletePlaylist, curAcc, plById, BH, DEMO, Lock, Preview, Quiet, PlPos, plMore, openPlOpts, get demoHidden(){ return demoHidden; }, Net, CM, Online, Fall, Wg, Sak, Blood, Ocean, Obs, Notes, Rest, Lyr, Lyrics, Fav, Smart, Cover, Dupes, MyThemes, Recap, Mod, OcViz, Car, Tools, FixNames, AutoImport, Ambient, Studio, parseName, queue, addFiles, mediaById, coverSweep, logout, Assist, Talk, openSetAt, applyNavIcons, setSetting, applySettings, get Stats(){ return Stats; }, openEditSong, Lang, LANGS, jumpBack, wavePicks, renderGHome, setPage, $, $$, esc, ic, toast, openModal, closeModal, confirmBox, S, DB, uid, store, isIOS, fmtTime, fmtBytes, plural, grad, Player, Bus, Log, version: APP_VERSION, release: RELEASE, build: BUILD, prepareFiles, AUDIO_EXT, VIDEO_EXT, tabName };
