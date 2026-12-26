/* ----- your profile (Community): picture, banner, background (two colours or a picture), bio, favorite songs, badges and how long
   you've been a member. Kept with the account on this device and in "Back up everything". It can only be changed in the Community tab. ----- */
const BIO_MAX = 160, FAV_MAX = 5, PIC_TYPES = 'image/*,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp';
// Badges (icon = the inside of a 24×24 line drawing). They're never taken from backups or from what's saved in an
// account, so they can't be copied in — for now the only one is Developer (the Wave developer's account only).
const BADGES = {
  developer: { name: 'Developer', color: '#8b7bff', icon: '<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m13.5 4-3 16"/>' },
  tester: { name: 'Tester', color: '#f2a54a' },   // (no icon: just the word)
};
// Badges are given on the server only: @nightmare has Developer, @siah has Tester. Your own come with your Wave
// account when you sign in or open Community — never from a backup or anything saved on the device.
const badgesOf = id => (id === S.user && Online.acc && Array.isArray(Online.acc.badges) ? Online.acc.badges : []).filter(b => BADGES[b]);
function setMyBadges(list){
  const all = accounts(), a = all[S.user]; if (!a || !a.online) return;
  const b = (Array.isArray(list) ? list : []).filter(x => BADGES[x]); if (JSON.stringify(a.online.badges || []) === JSON.stringify(b)) return;
  a.online.badges = b; saveAccounts(all); refreshProfile();
}
const badgeHTML = id => { const b = BADGES[id]; return `<span class="prof-badge${b.icon ? '' : ' txt'}" style="--bc:${esc(b.color || '#5ee7ff')}">${b.icon ? `<svg viewBox="0 0 24 24" aria-hidden="true">${b.icon}</svg>` : ''}<span>${esc(b.name)}</span></span>`; };
const favSongs = acc => (Array.isArray(acc?.favs) ? acc.favs : []).map(mediaById).filter(Boolean).slice(0, FAV_MAX);
const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
const profCols = acc => { const c = Array.isArray(acc?.pcol) ? acc.pcol : []; return [isHex(c[0]) ? c[0].toLowerCase() : '#5865f2', isHex(c[1]) ? c[1].toLowerCase() : '#0f1225']; };
const profMode = acc => acc?.pstyle === 'image' ? (pbgURL ? 'pic' : '') : acc?.pstyle === 'colors' ? 'theme' : '';
function setAccQuiet(o){ const all = accounts(); if (all[S.user]) { Object.assign(all[S.user], o); saveAccounts(all); } }   // (no syncing)
function setAcc(o){ const all = accounts(); if (!all[S.user]) return; Object.assign(all[S.user], o); saveAccounts(all);
  if (['name', 'bio', 'favs', 'pcol', 'pstyle', 'favArtist'].some(k => k in o)) pushProfile(); if ('avatar' in o) pushPic('avatar'); if ('banner' in o) pushPic('banner'); if ('pbg' in o || 'pstyle' in o) pushPic('background'); }
let bannerURL = null, pbgURL = null;
async function loadBanner(){   // the banner and the background picture
  [bannerURL, pbgURL].forEach(u => { if (u) URL.revokeObjectURL(u); }); bannerURL = pbgURL = null;
  const acc = curAcc(); if (!acc) return;
  if (acc.banner) { const b = await DB.get('kv', 'banner.' + S.user); if (b instanceof Blob) bannerURL = URL.createObjectURL(b); }
  if (acc.pbg) { const b = await DB.get('kv', 'pbg.' + S.user); if (b instanceof Blob) pbgURL = URL.createObjectURL(b); }
}
// "Joined today · Dec 15, 2026" on the day you made the account (by the calendar, not 24 hours), then "Member since Dec 14, 2026"
// "@nightmare · in Wave since December 2026" (a guest: "Guest on this device since …")
const SINCE = { nightmare: Date.UTC(2026, 8, 1, 12) };   // (Wave's owner: here since September 2026, before accounts existed)
function joinedLine(acc, bare){   // (bare: without the username — where it is already shown right above)
  const o = acc && acc.online, t = (o && SINCE[o.username]) || (o && Date.parse(o.joined)) || acc.created || 0;
  const when = t > 1.6e12 ? new Date(t).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
  if (o) return bare ? (when ? `In Wave since ${when}` : '') : `@${o.username}` + (when ? ` · in Wave since ${when}` : '');
  return (acc.guest && !bare ? 'Guest on this device' : 'On this device') + (when ? ` since ${when}` : '');
}
// "In Wave since December 2026": the short line that sits next to a username
function sinceShort(t, user){ t = (user && SINCE[user]) || t || 0; return t > 1.6e12 ? 'In Wave since ' + new Date(t).toLocaleDateString(undefined, { month: 'long', year: 'numeric', ...(user && SINCE[user] ? { timeZone: 'UTC' } : {}) }) : ''; }
function memberSince(t, user){
  if (user && SINCE[user]) return `<b>Member since</b> ${new Date(SINCE[user]).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}`;
  if (!(t > 1.6e12)) return '';   // (no real date kept for this account)
  const d = new Date(t), date = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  return d.toDateString() === new Date().toDateString() ? `<b>Joined today</b> · ${date}` : `<b>Member since</b> ${date}`;
}
function profileCardHTML(acc){
  const favs = favSongs(acc), bd = badgesOf(S.user), mode = profMode(acc), [c1, c2] = profCols(acc), since = memberSince(acc.created, acc.online && acc.online.username);
  const style = mode === 'theme' ? `--c1:${c1};--c2:${c2}` : mode === 'pic' ? `background-image:url('${pbgURL}')` : '';
  return `<div class="pc glass${mode ? ' ' + mode : ''}" id="profCard" style="${style}">
    <div class="pc-banner"${bannerURL ? ` style="background-image:url('${bannerURL}')"` : ''}></div>
    <div class="pc-av">${acc.avatar ? `<img src="${esc(acc.avatar)}" alt="">` : esc(initial(acc.name || '?'))}</div>
    <div class="pc-in">
      <div class="pc-name"><span>${esc(acc.name || '')}</span></div>${acc.online && acc.online.username ? `<small class="pc-user"><span class="pc-at">@${esc(acc.online.username)}</span><i id="profSince">${esc(sinceShort(Date.parse(acc.online.joined) || acc.created, acc.online.username))}</i></small>` : ''}${bd.length ? `<div class="prof-badges big" id="profBadges">${bd.map(badgeHTML).join('')}</div>` : ''}
      <p class="pc-bio${acc.bio ? '' : ' none'}" id="profBioShow">${acc.bio ? esc(acc.bio) : 'No bio yet'}</p>
      ${acc.favArtist ? `<div class="pc-sec"><small>Favorite artist</small><b class="pc-artist">${esc(acc.favArtist)}</b></div>` : ''}
      ${favs.length ? `<div class="pc-sec"><small>Favorite songs</small><div class="pc-favs">${favs.map(m => `<div class="pc-fav">${songIcon(m)}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span></div>`).join('')}</div></div>` : ''}
      ${since && !(acc.online && acc.online.username) ? `<div class="pc-sec pc-since">${ic('people', 16)}<span id="profSince">${since}</span></div>` : ''}
    </div></div>`;
}
function profEditorHTML(acc){
  const mode = acc.pstyle === 'image' ? 'image' : acc.pstyle === 'colors' ? 'colors' : 'default', [c1, c2] = profCols(acc), favs = favSongs(acc), n = (acc.bio || '').length, bd = badgesOf(S.user);
  const row = (title, sub, right, body) => `<div class="cm-row"><div class="top"><span>${title}${sub ? `<small>${sub}</small>` : ''}</span>${right || ''}</div>${body || ''}</div>`;
  const pickBtns = (has, up, del, what) => `<div class="cm-btns">${has ? `<button class="btn sm ghost" data-act="${del}">Remove</button>` : ''}<button class="btn sm ${has ? 'ghost' : 'primary'}" data-act="${up}">${ic('image', 16)}${has ? 'Change' : 'Upload'}${what ? ' ' + what : ''}</button></div>`;
  return `<div class="cm-edit glass" id="profEdit">
    <div class="cm-head"><b>Edit profile</b><button class="btn sm primary" data-act="profDone">${ic('check', 16)}Done</button></div>
    ${row('Profile picture', 'Move and zoom it after you pick one', `<button class="btn sm ghost" data-act="profPic">${ic('camera', 16)}Change</button>`)}
    ${row('Banner', 'A wide picture across the top', pickBtns(!!acc.banner, 'bannerUp', 'bannerDel'))}
    ${row('Background', 'Two colors that blend into each other, or a picture', '', `<div class="seg" id="pstyleSeg">${[['default', 'Default'], ['colors', 'Colors'], ['image', 'Picture']].map(([v, l]) => `<button data-pstyle="${v}" class="${mode === v ? 'on' : ''}">${l}</button>`).join('')}</div>`
      + (mode === 'colors' ? `<div class="cm-cols">${[['Top', c1], ['Bottom', c2]].map(([l, c], i) => `<label class="cm-col"><input type="color" data-pcol="${i}" value="${c}" aria-label="${l} color"><span>${l}<small data-pcolhex="${i}">${c}</small></span></label>`).join('')}</div>` : '')
      + (mode === 'image' ? (acc.pbg && pbgURL ? `<div class="cm-bgpic"><span class="th" style="background-image:url('${pbgURL}')"></span><small style="color:var(--muted)">Your background picture</small>${pickBtns(true, 'pbgUp', 'pbgDel')}</div>` : `<button class="cm-upload" data-act="pbgUp">${ic('upload', 22)}Upload a picture</button>`) : ''))}
    ${row('Bio', 'A few words about you', '', `<div class="bio-box"><textarea id="profBio" maxlength="${BIO_MAX}" rows="3" placeholder="Say something about yourself">${esc(acc.bio || '')}</textarea><span class="cnt${n >= BIO_MAX ? ' full' : ''}" id="bioCount">${n}/${BIO_MAX}</span></div>`)}
    ${row('Favorite artist', 'Shows on your profile', '', `<input class="field" id="profArtist" maxlength="60" placeholder="Who do you listen to most?" value="${esc(acc.favArtist || '')}" aria-label="Favorite artist">`)}
    ${row('Favorite songs', `Up to ${FAV_MAX} songs from your playlists`, `<button class="btn sm ${favs.length ? 'ghost' : 'primary'}" data-act="favPick">${ic('music', 16)}${favs.length ? 'Change' : 'Choose'}</button>`,
      favs.length ? `<div class="cm-favs">${favs.map(m => `<div class="pc-fav">${songIcon(m)}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span><button class="iconbtn" data-favdel="${m.id}" aria-label="Take ${esc(m.title)} off">${ic('x', 16)}</button></div>`).join('')}</div>` : '')}
    ${row('Badges', bd.length ? 'Given to your account by Wave' : 'No badges yet. Badges you get show under your name', '', bd.length ? `<div class="prof-badges big">${bd.map(badgeHTML).join('')}</div>` : '')}
  </div>`;
}
function renderCommunity(){
  const pg = $('#page-community'); if (!pg) return;
  const acc = curAcc() || {};
  if (S.cmView === 'me') {   // your full profile (later the same view shows anyone you tap in the list)
    const ed = !!S.profEdit && !DEMO;
    if (!ed) { pg.innerHTML = `<div class="cm-view"><button class="btn sm ghost cm-back" data-act="cmBack">${ic('back', 16)}${esc(tabName('community'))}</button>${profileCardHTML(acc)}${DEMO ? '' : `<button class="btn sm primary cm-edbtn" data-act="profEdit">${ic('edit', 16)}Edit profile</button>`}</div>`; return; }
    pg.innerHTML = `<button class="btn sm ghost cm-back" data-act="cmBack">${ic('back', 16)}${esc(tabName('community'))}</button>
      <div class="cm-full${ed ? ' editing' : ''}"><div class="cm-top${ed ? ' editing' : ''}"><div class="cm-me">${profileCardHTML(acc)}${ed ? '' : `<button class="btn sm primary" data-act="profEdit">${ic('edit', 16)}Edit profile</button>`}</div>${ed ? profEditorHTML(acc) : ''}</div></div>`;
    const t = $('#profBio'); if (t) fitBio(t);
    return;
  }
  if (Online.on && !DEMO) return renderCommunityOnline(pg);
  const ghost = w => `<div class="cm-ghost"><span class="g-av"></span><span class="g-l"><i style="width:${w}%"></i><i style="width:${Math.round(w * .6)}%"></i></span><span class="g-b"></span></div>`;
  pg.innerHTML = `<div class="cm-bar"><h1 class="page-title">${esc(tabName('community'))}</h1>
      <button class="cm-mebtn glass" data-act="myProfile"><span class="av">${acc.avatar ? `<img src="${esc(acc.avatar)}" alt="">` : esc(initial(acc.name || '?'))}</span><span><b>${esc(acc.name || '')}</b><small>Your profile</small></span>${ic('fwd', 18)}</button></div>
    <div class="cm-people glass">
      <div class="cm-ptop"><span><b>People on Wave</b><small>Everyone who has Wave</small></span><span class="cm-search" aria-disabled="true">${ic('search', 16)}Search people</span></div>
      <div class="cm-tabs"><span class="on">Everyone</span><span>Friends</span><span>Requests</span></div>
      <div class="cm-list"><div class="cm-ghosts">${[46, 34, 52, 40, 30, 44].map(ghost).join('')}</div>
        <div class="soon small"><div class="soon-ic">${ic('people', 30)}</div><b>Make your Wave account</b><p>See everyone on Wave and add friends. Your music stays on this device.</p>${DEMO ? '' : `<div class="btnrow" style="justify-content:center;margin-top:12px"><button class="btn primary" data-ol="claim">Make your account</button><button class="btn ghost" data-ol="claimIn">Sign in</button></div>`}</div></div>
    </div>`;
}
function refreshProfile(){ try { if ($('#accName')) rerenderKeepScroll(); } catch (e) {}   // (the Account tab shows the picture and the banner too)
  try { ProfPop.paint(); } catch (e) {}
  const p = $('#page-community'); if (!p || !p.classList.contains('on')) return; const c = $('#content'), y = c.scrollTop; renderCommunity(); c.scrollTop = y; }
const fitBio = t => { t.style.height = 'auto'; t.style.height = Math.min(220, Math.max(92, t.scrollHeight + 2)) + 'px'; };
/* ----- your profile as a pop-up (Settings → Account → Edit my profile): the card and everything you can change on it, right where you are.
   Nothing else is opened for it: no Community tab, no list of other people. ----- */
const ProfPop = (() => {
  let el = null;
  const body = () => { const acc = curAcc() || {}; return `<div class="pp-box" role="dialog" aria-modal="true" aria-label="Your profile"><div class="cm-top editing"><div class="cm-me">${profileCardHTML(acc)}</div>${profEditorHTML(acc)}</div></div>`; };
  function paint(){
    if (!el) return; const box = el.querySelector('.pp-box'), y = box ? box.scrollTop : 0, a = document.activeElement, id = a && el.contains(a) ? a.id : '', sel = id && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
    el.innerHTML = `<div class="pp-bg" data-pp-close></div>${body()}`; const b2 = el.querySelector('.pp-box'); if (b2) b2.scrollTop = y; const t = el.querySelector('#profBio'); if (t) fitBio(t);
    if (id) { const n = el.querySelector('#' + CSS.escape(id)); if (n) { try { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) n.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  }
  function open(){
    if (DEMO || el || !S.user) return false;
    S.profEdit = false; if (S.cmView === 'me') S.cmView = 'home'; const pg = $('#page-community'); if (pg && !pg.classList.contains('on')) pg.innerHTML = '';   // (one copy of the editor on the page at a time)
    el = document.createElement('div'); el.id = 'profPop'; $('#modal').insertAdjacentElement('beforebegin', el); paint(); requestAnimationFrame(() => el && el.classList.add('on')); return true;
  }
  function close(){ if (!el) return; const x = el; el = null; x.classList.remove('on'); setTimeout(() => x.remove(), 220); try { if ($('#accName')) rerenderKeepScroll(); } catch (e) {} }
  document.addEventListener('click', e => { if (el && e.target.closest && e.target.closest('[data-pp-close]')) close(); });
  addEventListener('keydown', e => { if (el && e.key === 'Escape' && !$('#modal.on') && !document.documentElement.classList.contains('locked')) { e.preventDefault(); e.stopPropagation(); close(); } }, true);
  return { open, close, paint, get on(){ return !!el; } };
})();
// a picture for the profile: pick it, then move and zoom it in the cropper
const PROF_PICS = {
  avatar: { W: 400, H: 400, round: true, title: 'Your profile picture', done: 'Profile picture updated' },
  banner: { key: 'banner', W: 1500, H: 500, title: 'Your banner', done: 'Banner saved' },
  pbg: { key: 'pbg', W: 900, H: 1200, title: 'Your background picture', done: 'Background picture saved' }
};
async function profPicture(kind, f){
  const o = PROF_PICS[kind]; if (!f || !o) return;
  if (!(f.type || '').startsWith('image/') && !/\.(jpe?g|png|gif|webp|bmp|avif|heic|heif)$/i.test(f.name || '')) return toast("That file isn't a picture. Choose a JPG, PNG or similar.");
  if (f.size > 25 * 1048576) return toast('That picture is too big (25 MB at most)');
  const u = URL.createObjectURL(f), img = await loadImg(u);
  if (!img || !img.naturalWidth) { URL.revokeObjectURL(u); return toast("That picture can't be used"); }
  const c = await cropImage(img, o); URL.revokeObjectURL(u); if (!c) return;   // (cancelled)
  if (kind === 'avatar') { setAcc({ avatar: c.toDataURL('image/jpeg', .88) }); paintAvatar(); refreshProfile(); return toast(o.done); }
  let blob = null; try { blob = dataToBlob(c.toDataURL('image/jpeg', .86)); } catch (e) {}   // (made right away, so it's saved the moment you press Save)
  if (!blob || !await DB.put('kv', blob, o.key + '.' + S.user)) return toast("Couldn't save it — this device may be out of space");
  setAcc(kind === 'banner' ? { banner: Date.now() } : { pbg: Date.now(), pstyle: 'image' }); await loadBanner(); refreshProfile(); toast(o.done);
}
/* ----- your own app icon (the computer app, from 1.6.15): a picture of yours on Wave's window, the taskbar and its shortcuts.
   The picture is cut square here and handed to the app; nothing is sent anywhere. ----- */
const DeskIcon = (() => {
  let info = { can: false, custom: false, url: '', shortcuts: false };
  const api = () => (DESK2 && DESK2.api >= 13 && DESK2.icon) || null;
  const can = () => !!api();
  const redraw = () => { try { if ($('#page-settings.on')) rerenderKeepScroll(); } catch (e) {} };
  async function load(){ const a = api(); if (!a) return info; try { const r = await a.get(); if (r) info = r; } catch (e) {} redraw(); return info; }
  function pick(){ const a = api(); if (!a) return; pickFile('image/*', async f => {
    if (f.size > 25 * 1048576) return toast('That picture is too big (25 MB at most)');
    const u = URL.createObjectURL(f), img = await loadImg(u); if (!img || !img.naturalWidth) { URL.revokeObjectURL(u); return toast("That picture can't be used"); }
    const c = await cropImage(img, { W: 512, H: 512, title: 'Wave’s icon' }); URL.revokeObjectURL(u); if (!c) return;   // (cancelled: nothing changes)
    let r = null; try { r = await a.set(c.toDataURL('image/png')); } catch (e) {}
    if (!r || !r.ok) return toast('Wave couldn’t change its icon', 3200);
    info = r; redraw(); toast(r.shortcuts ? 'New icon — Windows can take a moment to show it everywhere' : 'New icon', 4200); }); }
  async function reset(){ const a = api(); if (!a) return; let r = null; try { r = await a.set(null); } catch (e) {} if (!r || !r.ok) return toast('Wave couldn’t change its icon', 3200); info = r; redraw(); toast('Back to Wave’s own icon'); }
  return { can, load, pick, reset, get info(){ return info; } };
})();
// The cropper: the frame has the shape of the result. Drag to move the picture, zoom with the slider or the mouse wheel.
// Zooming out further than the frame is fine: the empty space gets a blurred copy of the picture. Resolves to a canvas, or null.
function cropImage(img, o){ return new Promise(done => {
  const W = o.W, H = o.H, iw = img.naturalWidth, ih = img.naturalHeight;
  const md = $('#modal'), under = md.classList.contains('on') ? [...md.childNodes] : null;   // (a box that's already open waits underneath)
  if (under) under.forEach(n => n.remove());
  const cover = Math.max(W / iw, H / ih), fit = Math.min(W / iw, H / ih), most = cover * 4, span = Math.log(most / fit);
  let s = cover, ox = 0, oy = 0, over = false, raf = 0;
  const toV = x => Math.round(Math.log(x / fit) / span * 1000), fromV = v => fit * Math.exp(v / 1000 * span);
  openModal(`<h3>${esc(o.title)}</h3><p class="sub">Drag to move it. Zoom in or out to change its size.</p>
    <div class="crop-box${o.round ? ' round' : ''}" id="cropBox" style="aspect-ratio:${W}/${H};max-width:min(100%, calc(min(56vh, 560px) * ${(W / H).toFixed(3)}))"><canvas id="cropCv"></canvas></div>
    <div class="crop-zoom">${ic('image', 15)}<input type="range" id="cropZoom" min="0" max="1000" value="${toV(s)}" aria-label="Zoom">${ic('image', 22)}</div>
    <div class="m-row"><button class="btn ghost" id="cropReset">${ic('reset', 16)}Reset</button><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="cropSave">Save</button></div>`);
  if (W / H > 1.2) $('#modal .m-card').classList.add('wide');
  const box = $('#cropBox'), cv = $('#cropCv'), zoom = $('#cropZoom');
  const finish = v => { if (over) return; over = true; mo.disconnect(); ro.disconnect(); cancelAnimationFrame(raf);
    if (under) { md.innerHTML = ''; under.forEach(n => md.appendChild(n)); md.classList.add('on'); placeModal(); }   // the box underneath comes back as it was
    done(v); };
  const mo = new MutationObserver(() => { if (!document.getElementById('cropBox')) finish(null); }); mo.observe($('#modal'), { childList: true, subtree: true });   // closed some other way = cancelled
  const keep = () => { const mx = Math.max(0, (iw * s - W) / 2), my = Math.max(0, (ih * s - H) / 2); ox = clamp(ox, -mx, mx); oy = clamp(oy, -my, my); };
  function draw(g, k){
    const w = iw * s, h = ih * s;
    g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (w < W - .5 || h < H - .5) { const cw = iw * cover * 1.12, ch = ih * cover * 1.12; g.filter = `blur(${Math.round(Math.max(W, H) / 36 * k)}px) brightness(.72)`; g.drawImage(img, (W - cw) / 2, (H - ch) / 2, cw, ch); g.filter = 'none'; }
    g.imageSmoothingQuality = 'high'; g.drawImage(img, W / 2 + ox - w / 2, H / 2 + oy - h / 2, w, h);
  }
  const paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const dpr = Math.min(2, devicePixelRatio || 1), bw = box.clientWidth || 1, cw = Math.round(bw * dpr), ch = Math.round(bw * H / W * dpr); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; } draw(cv.getContext('2d'), cw / W); zoom.style.setProperty('--p', (zoom.value / 10) + '%'); }); };
  const ro = new ResizeObserver(paint); ro.observe(box);
  const zoomTo = (ns, px = 0, py = 0) => { ns = clamp(ns, fit, most); ox = px - (px - ox) * ns / s; oy = py - (py - oy) * ns / s; s = ns; keep(); zoom.value = toV(s); paint(); };   // (px, py: the point that stays put)
  zoom.addEventListener('input', () => zoomTo(fromV(+zoom.value)));
  let drag = null;
  box.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; box.classList.add('drag'); box.setPointerCapture(e.pointerId); e.preventDefault(); });
  box.addEventListener('pointermove', e => { if (!drag) return; const k = W / (box.clientWidth || 1); ox += (e.clientX - drag.x) * k; oy += (e.clientY - drag.y) * k; drag = { x: e.clientX, y: e.clientY }; keep(); paint(); });
  const up = () => { drag = null; box.classList.remove('drag'); }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', e => { e.preventDefault(); const b = box.getBoundingClientRect(), k = W / b.width; zoomTo(s * Math.exp(-e.deltaY * .0015), (e.clientX - b.left - b.width / 2) * k, (e.clientY - b.top - b.height / 2) * k); }, { passive: false });
  $('#cropReset').onclick = () => { s = cover; ox = oy = 0; zoom.value = toV(s); paint(); };
  $('#cropSave').onclick = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), 1); closeModal(); finish(c); };
  paint();
}); }
function pickFavs(){
  const songs = [...new Set(S.playlists.flatMap(p => p.songs))].map(mediaById).filter(Boolean).sort((a, b) => a.title.localeCompare(b.title));
  if (!songs.length) return toast('Put some songs in a playlist first');
  let pick = (curAcc()?.favs || []).filter(id => songs.some(m => m.id === id)).slice(0, FAV_MAX);
  openModal(`<h3>Favorite songs</h3><p class="sub">Pick up to ${FAV_MAX} songs from your playlists to show on your profile.</p>
    <div class="fav-pick" id="favPick">${songs.map(m => `<button class="fav-row" data-fav="${m.id}">${songIcon(m)}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span><span class="fav-tick"></span></button>`).join('')}</div>
    <div class="m-row"><span class="sub" id="favN"></span><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="favSave">Save</button></div>`);
  const paint = () => { $$('#favPick [data-fav]').forEach(b => { const i = pick.indexOf(b.dataset.fav); b.classList.toggle('on', i >= 0); b.querySelector('.fav-tick').textContent = i >= 0 ? i + 1 : ''; }); $('#favN').textContent = `${pick.length} of ${FAV_MAX}`; };
  $('#favPick').onclick = e => { const b = e.target.closest('[data-fav]'); if (!b) return; const id = b.dataset.fav; if (pick.includes(id)) pick = pick.filter(x => x !== id); else if (pick.length >= FAV_MAX) return toast(`${FAV_MAX} songs at most — take one off first`); else pick.push(id); paint(); };
  $('#favSave').onclick = () => { setAcc({ favs: pick }); closeModal(); refreshProfile(); toast(pick.length ? 'Favorite songs saved' : 'Favorite songs cleared'); };
  paint();
}
let bioT = 0, colT = 0;
document.addEventListener('input', e => {
  if (e.target.id === 'profBio') {
    const t = e.target, v = t.value.slice(0, BIO_MAX), cnt = $('#bioCount'); cnt.textContent = `${v.length}/${BIO_MAX}`; cnt.classList.toggle('full', v.length >= BIO_MAX); fitBio(t);
    const show = $('#profBioShow'); if (show) { show.textContent = v.trim() || 'No bio yet'; show.classList.toggle('none', !v.trim()); }
    clearTimeout(bioT); bioT = setTimeout(() => setAcc({ bio: v.trim() }), 400);
  }
  const pc = e.target.closest && e.target.closest('[data-pcol]');
  if (pc) {   // the two background colours: the card follows as you pick
    const i = +pc.dataset.pcol, card = $('#profCard'), hex = $(`[data-pcolhex="${i}"]`); if (card) card.style.setProperty(i ? '--c2' : '--c1', pc.value); if (hex) hex.textContent = pc.value;
    clearTimeout(colT); colT = setTimeout(() => { const c = profCols(curAcc()); c[i] = pc.value; setAcc({ pcol: c }); }, 250);
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'profBio') { clearTimeout(bioT); setAcc({ bio: e.target.value.slice(0, BIO_MAX).trim() }); }
  if (e.target.id === 'profArtist') { setAcc({ favArtist: e.target.value.slice(0, 60).trim() }); }
  const pc = e.target.closest && e.target.closest('[data-pcol]'); if (pc) { clearTimeout(colT); const c = profCols(curAcc()); c[+pc.dataset.pcol] = pc.value; setAcc({ pcol: c }); }
});
document.addEventListener('click', e => {
  const d = e.target.closest('[data-favdel]'); if (d) { setAcc({ favs: (curAcc()?.favs || []).filter(x => x !== d.dataset.favdel) }); refreshProfile(); return; }
  const ps = e.target.closest('[data-pstyle]'); if (ps) {
    const v = ps.dataset.pstyle, acc = curAcc() || {};
    setAcc({ pstyle: v === 'default' ? '' : v, ...(v === 'colors' && !Array.isArray(acc.pcol) ? { pcol: profCols(acc) } : {}) }); refreshProfile();   // (Picture shows an upload button — your files open only when you click it)
  }
});
