/* ----- Ocean's visualizer: the row of bars on the Home card moves with the music (it used to be a still picture).
   It reads the sound that is really playing; where the device gives Wave no way to read it, the bars still move in
   time with a gentle swell while a song plays, and settle back to their resting shape when it stops. ----- */
const OcViz = (() => {
  let raf = 0, data = null, lv = [], live = false;
  function rest(el){ if (!live) return; live = false; if (el) for (const b of el.children) { b.style.height = b.dataset.h || b.style.height; b.style.transition = 'height .5s ease'; } }
  function frame(){
    raf = 0; const el = document.querySelector('.oc-wave'); let on = false; try { on = !!el && isOcean() && !document.hidden && Player.isPlaying() && el.getBoundingClientRect().width > 0; } catch (e) {}
    if (!on) { rest(el); return; }
    const bars = el.children, n = bars.length; if (!live) { live = true; lv = new Array(n).fill(0); for (const b of bars) { if (!b.dataset.h) b.dataset.h = b.style.height; b.style.transition = 'none'; } }
    let an = null, heard = false; try { an = Player.analyser; } catch (e) {}
    if (an) { if (!data || data.length !== an.frequencyBinCount) data = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(data); for (let i = 2; i < 200; i += 6) if (data[i] > 4) { heard = true; break; } }
    const t = performance.now() / 1000, top = an ? Math.min(data.length - 4, 420) : 0;
    for (let i = 0; i < n; i++) { let v;
      if (heard) { const a = 2 + Math.floor(Math.pow(i / n, 1.7) * top), b = Math.max(a + 1, 2 + Math.floor(Math.pow((i + 1) / n, 1.7) * top)); let s = 0; for (let k = a; k < b; k++) s += data[k]; v = Math.pow(s / (b - a) / 255, 1.25) * (1 + i / n * .5); }
      else v = .34 + .26 * Math.sin(t * 2.6 + i * .42) * Math.sin(t * 1.1 + i * .19) + .12 * Math.sin(t * 5.3 + i * 1.7);
      v = Math.max(0, Math.min(1, v)); lv[i] = v > lv[i] ? v : lv[i] * .86 + v * .14; bars[i].style.height = (8 + lv[i] * 92).toFixed(1) + '%'; }
    raf = requestAnimationFrame(frame);
  }
  setInterval(() => { if (!raf) { try { if (isOcean() && (live || Player.isPlaying()) && document.querySelector('.oc-wave')) raf = requestAnimationFrame(frame); } catch (e) {} } }, 350);
  return { get live(){ return live; }, get levels(){ return lv.slice(); } };
})();

const Net = (() => {
  let cl = null, loading = null;
  const LIBS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js', 'https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.min.js'];
  const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => res(); s.onerror = () => { s.remove(); rej(new Error('offline')); }; document.head.appendChild(s); });
  // The server's code library is only loaded the first time something online is used (never for just playing music).
  async function client(fromLink){
    if (cl) return cl;
    if (window.__WaveNet) return (cl = window.__WaveNet);   // (the automated tests' stand-in for the server)
    if (!loading) loading = (async () => {
      for (const u of LIBS) { if (window.supabase && window.supabase.createClient) break; try { await script(u); } catch (e) {} }
      if (!(window.supabase && window.supabase.createClient)) throw new Error('offline');
      return window.supabase.createClient(SB.url, SB.key, { auth: { storageKey: 'wavenet-auth', persistSession: true, autoRefreshToken: false, detectSessionInUrl: !!fromLink, flowType: 'implicit' } });
    })();
    try { cl = await loading; } catch (e) { loading = null; throw e; }
    return cl;
  }
  const offline = e => !navigator.onLine || /fetch|network|offline|load failed|timed? ?out|ERR_/i.test(String(e && (e.message || e)));
  const MAIL_DOWN = 'Wave’s mail service could not send the email, so nothing was changed. This is on Wave’s side, not yours. Try again later.';
  const why = (e, fallback) => offline(e) ? NO_NET : /error sending .*email|sending .*email/i.test(String(e && e.message)) ? MAIL_DOWN : (fallback || (e && e.message) || 'Something went wrong. Try again in a moment.');
  // Leaving Community: nothing stays connected (no live connection, no sign-in refreshing) until you come back.
  function sleep(){ if (!cl) return; try { cl.realtime.disconnect(); } catch (e) {} try { cl.auth.stopAutoRefresh(); } catch (e) {} }
  async function rpc(fn, args){ const c = await client(); const { data, error } = await c.rpc(fn, args || {}); if (error) throw error; return data; }
  async function session(){ try { const c = await client(); const { data } = await c.auth.getSession(); return data && data.session || null; } catch (e) { return null; } }
  async function myId(){ const s = await session(); return s && s.user ? s.user.id : null; }
  async function me(){ const c = await client(), id = await myId(); if (!id) return null; const { data, error } = await c.from('profiles').select('*').eq('id', id).single(); if (error) throw error; return data; }
  async function available(name){ try { return !!(await rpc('username_available', { p_username: keyOf(name) })); } catch (e) { return null; } }
  async function signIn(name, pass){
    try {
      const c = await client(), dev = await Mod.device(); let r;
      try { r = await rpc('sign_in_email', { p_username: keyOf(name), p_password: pass, p_device: dev }); }
      catch (e) { if (!Mod.missing(e)) throw e; r = await rpc('sign_in_email', { p_username: keyOf(name), p_password: pass }); }   // (a server that doesn't have build 49's moderation step yet)
      if (r && !r.ok && ['banned', 'suspended', 'device'].includes(r.reason)) return { error: Mod.text(r.reason, r.why, r.until), field: 'user', blocked: [r.reason, r.why || '', r.until || null] };
      if (!r || !r.ok) return { error: r && r.reason === 'locked' ? 'Too many wrong passwords. Wait 15 minutes, then try again.' : r && r.reason === 'no_account' ? 'There is no account with that username.' : "That password isn't right.", field: r && r.reason === 'no_account' ? 'user' : 'pass' };
      const { error } = await c.auth.signInWithPassword({ email: r.email, password: pass });
      if (error) return /banned/i.test(error.message) ? { error: Mod.text('banned'), field: 'user', blocked: ['banned', '', null] } : { error: /invalid/i.test(error.message) ? "That password isn't right." : why(error), field: 'pass' };
      return { profile: await me() };
    } catch (e) { return { error: why(e) }; }
  }
  async function signUp(name, pass){
    try {
      const c = await client(), u = keyOf(name), dev = await Mod.device(), shut = await Mod.peek();
      if (shut) return { error: Mod.text('device', shut.reason), field: 'user', blocked: ['device', shut.reason || '', null] };
      if ((await available(u)) === false) return { error: 'That username is already taken.', field: 'user' };
      const { data, error } = await c.auth.signUp({ email: u + '@' + SB.dom, password: pass, options: { data: { username: name.trim(), device: dev } } });
      if (error) return { error: /registered|exists|duplicate|saving new user/i.test(error.message) ? 'That username is already taken.' : /password/i.test(error.message) ? error.message : why(error), field: /password/i.test(error.message) ? 'pass' : 'user' };
      if (!data || !data.session) return { error: 'Your account was made, but the server is waiting for an email confirmation. (Supabase → Authentication → Email: turn off “Confirm email”.)' };
      return { profile: await me() };
    } catch (e) { return { error: why(e) }; }
  }
  async function signOut(){ try { const c = await client(); await c.auth.signOut({ scope: 'local' }); } catch (e) {} }
  // The recovery email: Supabase sends a link to the new address; it only counts once that link is opened.
  async function emailInfo(){ const s = await session(); if (!s) return null; const u = s.user, real = u.email && !u.email.endsWith('@' + SB.dom) ? u.email : ''; return { email: real, pending: u.new_email || '' }; }
  async function addEmail(email){
    try {
      const c = await client(); const { data, error } = await c.auth.updateUser({ email }, { emailRedirectTo: SB.site });
      if (error) return { error: /already|registered|exists/i.test(error.message) ? 'Another Wave account already uses that email.' : /invalid|format/i.test(error.message) ? "That email address doesn't look right." : why(error) };
      return { pending: (data && data.user && data.user.new_email) || email };
    } catch (e) { return { error: why(e) }; }
  }
  async function forgot(name){ try { return await rpc('request_password_reset', { p_username: keyOf(name) }); } catch (e) { return { status: 'error', error: why(e) }; } }
  async function setPassword(pass){ try { const c = await client(); const { error } = await c.auth.updateUser({ password: pass }); return error ? { error: /different|same/i.test(error.message) ? 'Use a password you haven’t used before.' : why(error) } : {}; } catch (e) { return { error: why(e) }; } }
  async function saveProfile(fields){ const c = await client(), id = await myId(); if (!id) return; const { error } = await c.from('profiles').update(fields).eq('id', id); if (error) throw error; }
  // pictures go to the "avatars" storage folder named after your account; at most 512 KB each
  async function uploadCover(key, blob){   // a song's cover for your Discord status (Settings → Discord RPC → Track artwork)
    const c = await client(), id = await myId(); if (!id || !blob) return null;
    const path = `${id}/rpc/${key}.jpg`, { error } = await c.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw error;
    return c.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  }
  async function uploadPic(kind, blob){
    const c = await client(), id = await myId(); if (!id || !blob) return null;
    const path = `${id}/${kind}.jpg`, { error } = await c.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '60' });
    if (error) throw error;
    const url = c.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
    await saveProfile({ [kind + '_url']: url }); return url;
  }
  const PAGE = 24, COLS = 'id,username,display_name,avatar_url,favorite_artist,created_at,badges';
  async function people(q, page, skip){
    const c = await client(), mine = await myId(); let b = c.from('profiles').select(COLS).order('username').range(page * PAGE, page * PAGE + PAGE - 1); if (mine) b = b.neq('id', mine);   // (never yourself)
    { const ids = (skip || []).filter(x => /^[0-9a-f-]{36}$/i.test(String(x))).slice(0, 120); if (ids.length && typeof b.not === 'function') b = b.not('id', 'in', '(' + ids.join(',') + ')'); }   /* (the people you already have are on the Friends tab: the server is not asked to send them again) */
    q = keyOf(q || '').replace(/[^a-z0-9_.]/g, ''); if (q) b = b.ilike('username', '%' + q + '%');
    const { data, error } = await b; if (error) throw error; return data || [];
  }
  async function person(id){ const c = await client(); const { data, error } = await c.from('profiles').select('*').eq('id', id).single(); if (error) throw error; return data; }
  return {
    client, rpc, sleep, session, myId, me, available, signIn, signUp, signOut, emailInfo, addEmail, forgot, setPassword, uploadCover, saveProfile, uploadPic, people, person, why, PAGE,
    friends: () => rpc('my_friends'), addFriend: id => rpc('send_friend_request', { p_to: id }), accept: id => rpc('accept_friend_request', { p_from: id }), unfriend: id => rpc('remove_friend', { p_other: id }),
  };
})();

/* ---------- your account on this device ⇄ your Wave account ---------- */
const Online = {
  get acc(){ const a = curAcc(); return a && a.online || null; },
  get on(){ return !!this.acc; },
  inbox: { invites: 0, requests: 0 }
};
const PASS_MIN = 8;
const urlToData = u => fetch(u).then(r => r.ok ? r.blob() : null).then(b => b ? blobToData(b) : null).catch(() => null);
// Your profile on this device is found by the account it belongs to (or, the first time, by the same username), so your
// music, playlists and picture carry on. A brand-new device gets a new profile.
async function linkAccount(p){
  const all = accounts(); let id = Object.keys(all).find(k => all[k].online && all[k].online.uid === p.id);
  if (!id) id = Object.keys(all).filter(k => !all[k].online && keyOf(all[k].name) === p.username).sort((a, b) => (all[b].last || 0) - (all[a].last || 0))[0];
  if (!id) { id = uid(); all[id] = { name: p.display_name || p.username, avatar: null, tos: false, created: Date.parse(p.created_at) || Date.now() }; }
  const a = all[id], seen = a.online && a.online.uid === p.id ? a.online.mod : undefined; a.online = { uid: p.id, username: p.username, badges: Array.isArray(p.badges) ? p.badges.filter(b => BADGES[b]) : [], joined: p.created_at || null }; if (seen) a.online.mod = seen; a.last = Date.now(); delete a.salt; delete a.hash; delete a.guest;
  if (!a.avatar && p.avatar_url) a.avatar = await urlToData(p.avatar_url);
  if (!a.bio && p.bio) a.bio = p.bio;
  if (!a.favArtist && p.favorite_artist) a.favArtist = p.favorite_artist;
  saveAccounts(all); return id;
}
// what others see of you (only sent when something changed, a moment after you change it)
let pushT = 0;
function pushProfile(now){
  if (!Online.on || DEMO) return; clearTimeout(pushT);
  pushT = setTimeout(async () => {
    const a = curAcc(); if (!a || !a.online) return;
    const [c1, c2] = profCols(a), hex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : null;
    const f = { display_name: String(a.name || a.online.username).slice(0, 32), bio: String(a.bio || '').slice(0, 190), favorite_artist: String(a.favArtist || '').slice(0, 60),
      favorite_songs: favSongs(a).slice(0, 6).map(m => ({ title: String(m.title || '').slice(0, 80), artist: String(m.artist || '').slice(0, 80) })),
      color1: a.pstyle === 'colors' ? hex(c1) : null, color2: a.pstyle === 'colors' ? hex(c2) : null };
    try { await Net.saveProfile(f); } catch (e) {}
  }, now ? 0 : 1500);
}
// pictures: shrunk to fit the server's 512 KB limit
async function fitJpeg(src, maxW){
  const img = await loadImg(typeof src === 'string' ? src : URL.createObjectURL(src)); if (!img) return null;
  const k = Math.min(1, maxW / img.naturalWidth), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  for (const q of [.86, .78, .68, .55]) { const b = dataToBlob(c.toDataURL('image/jpeg', q)); if (b.size < 500e3) return b; }
  return null;
}
async function pushPic(kind){
  if (!Online.on || DEMO) return; const a = curAcc(); if (!a) return;
  try {
    if (kind === 'avatar' && a.avatar) await Net.uploadPic('avatar', await fitJpeg(a.avatar, 400));
    if (kind === 'banner') { const b = a.banner ? await DB.get('kv', 'banner.' + S.user) : null; if (b instanceof Blob) await Net.uploadPic('banner', await fitJpeg(b, 1200)); else await Net.saveProfile({ banner_url: null }); }
    if (kind === 'background') {   // only sent again when the picture itself changed
      const b = a.pstyle === 'image' && a.pbg ? await DB.get('kv', 'pbg.' + S.user) : null;
      if (b instanceof Blob) { if (a.pbgSent !== a.pbg) { await Net.uploadPic('background', await fitJpeg(b, 900)); setAccQuiet({ pbgSent: a.pbg }); } }
      else if (a.pbgSent) { await Net.saveProfile({ background_url: null }); setAccQuiet({ pbgSent: 0 }); }
    }
  } catch (e) {}
}

/* ---------- the sign-in screens ---------- */
const nameOk = n => NAME_RE.test(String(n || '').trim());
function busy(btn, label){ const b = $(btn); if (!b) return () => {}; const was = b.innerHTML; b.disabled = true; b.textContent = label; return () => { b.disabled = false; b.innerHTML = was; }; }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginErr').classList.remove('on');
  const name = $('#lUser').value.trim(), pass = $('#lPass').value;
  if (!nameOk(name)) { hint('#userHint', '#userBox', 'Usernames are 3–20 letters, numbers, _ or .', 'bad'); return showErr('#loginErr', name ? "That isn't a Wave username." : 'Type your username.'); }
  if (!pass) return showErr('#loginErr', 'Type your password.');
  const done = busy('#loginBtn', 'Signing in…'), r = await Net.signIn(name, pass); done();
  if (r.error) { if (r.field === 'pass') $('#lPass').select(); if (r.blocked) Mod.notice(...r.blocked); return showErr('#loginErr', r.error); }
  const id = await linkAccount(r.profile); $('#lPass').value = ''; Mod.justSignedIn(); Lock.passOnce();   // (the password proved it is them: the PIN is not asked this one time)
  startSession(id, true); resume(id);
});
$('#lUser').addEventListener('input', () => { $('#loginErr').classList.remove('on'); const n = $('#lUser').value.trim(); hint('#userHint', '#userBox', !n || nameOk(n) ? '' : 'Usernames are 3–20 letters, numbers, _ or .', n && !nameOk(n) ? 'bad' : ''); });
$('#toSignUp').onclick = () => { $('#suUser').value = $('#lUser').value.trim(); go('signup'); suCheck(); };
// Continue as a guest: your music, playlists and settings on this device, no account (make one any time later — the same
// profile carries on). Community needs an account.
$('#guestBtn').onclick = () => {
  const all = accounts(); let id = Object.keys(all).find(k => all[k].guest && !all[k].online);
  if (!id) { id = uid(); all[id] = { name: 'Guest', avatar: null, tos: false, created: Date.now(), guest: true }; saveAccounts(all); }
  startSession(id, true); resume(id);
};
$('#toSignIn').onclick = () => go('login');
$('#forgotBtn').onclick = () => { $('#fgUser').value = $('#lUser').value.trim(); $('#fgOut').hidden = true; go('forgot'); };
$('#fgBack').onclick = () => go('login');
// sign up: is the username free? (asked once you stop typing)
let suT = 0, suSeq = 0;
function suCheck(){
  clearTimeout(suT); const n = $('#suUser').value.trim(), seq = ++suSeq;
  if (!n) return hint('#suUserHint', '#suUserBox', '3–20 characters: letters, numbers, _ or .');
  if (!nameOk(n)) return hint('#suUserHint', '#suUserBox', 'Only letters, numbers, _ and . (3–20 characters)', 'bad');
  hint('#suUserHint', '#suUserBox', 'Checking…');
  suT = setTimeout(async () => { const ok = await Net.available(n); if (seq !== suSeq) return; hint('#suUserHint', '#suUserBox', ok === true ? `“${n}” is free` : ok === false ? `“${n}” is already taken` : NO_NET, ok === true ? 'good' : 'bad'); }, 350);
}
$('#suUser').addEventListener('input', () => { $('#suErr').classList.remove('on'); suCheck(); });
function passCheck(){
  const p1 = $('#suPass').value, p2 = $('#suPass2').value, left = PASS_MIN - p1.length;
  hint('#suPassHint', '#suPassBox', !p1 ? '' : left > 0 ? `${left} more character${left === 1 ? '' : 's'}` : 'Long enough', !p1 ? '' : left > 0 ? 'bad' : 'good');
  hint('#suPass2Hint', '#suPass2Box', !p2 ? '' : p1 === p2 ? 'The passwords match' : p1.startsWith(p2) ? 'Keep typing…' : "The passwords don't match", !p2 ? '' : p1 === p2 ? 'good' : p1.startsWith(p2) ? '' : 'bad');
}
$('#suPass').addEventListener('input', () => { $('#suErr').classList.remove('on'); passCheck(); });
$('#suPass2').addEventListener('input', () => { $('#suErr').classList.remove('on'); passCheck(); });
$('#signupForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#suErr').classList.remove('on');
  const name = $('#suUser').value.trim(), p1 = $('#suPass').value, p2 = $('#suPass2').value;
  if (!nameOk(name)) return showErr('#suErr', 'Pick a username: 3–20 letters, numbers, _ or .');
  if (p1.length < PASS_MIN) return showErr('#suErr', `Use a password of at least ${PASS_MIN} characters.`);
  if (p1 !== p2) return showErr('#suErr', "The two passwords aren't the same.");
  const done = busy('#suBtn', 'Making your account…'), r = await Net.signUp(name, p1); done();
  if (r.error) { if (r.blocked) Mod.notice(...r.blocked); else if (r.field === 'user') suCheck(); return showErr('#suErr', r.error); }
  S.newAcc = name; $('#suPass').value = $('#suPass2').value = ''; passCheck(); $('#rcEmail').value = ''; $('#rcOut').hidden = true; $('#rcSave').hidden = $('#rcSkip').hidden = false; $('#rcDone').hidden = true;
  go('recover');
});
// optional recovery email, then back to sign in
async function afterSignUp(msg){ await Net.signOut(); $('#lUser').value = S.newAcc || ''; $('#lPass').value = ''; S.newAcc = null; go('login'); if (msg) toast(msg, 4200); }
$('#rcSkip').onclick = () => afterSignUp('Account made. Sign in to start.');
$('#rcDone').onclick = () => afterSignUp('Sign in to start.');
$('#recoverForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#rcErr').classList.remove('on');
  const email = $('#rcEmail').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showErr('#rcErr', "That email address doesn't look right.");
  const done = busy('#rcSave', 'Saving…'), r = await Net.addEmail(email); done();
  if (r.error) return showErr('#rcErr', r.error);
  $('#rcOut').innerHTML = `${ic('check', 18)}<span>We sent a link to <b>${esc(r.pending)}</b>. Open it to finish adding your recovery email.</span>`; $('#rcOut').hidden = false;
  $('#rcSave').hidden = $('#rcSkip').hidden = true; $('#rcDone').hidden = false;
});
$('#forgotForm').addEventListener('submit', async e => {
  e.preventDefault(); const name = $('#fgUser').value.trim(), out = $('#fgOut');
  if (!nameOk(name)) { out.className = 'ok-box bad'; out.textContent = 'Type your username (3–20 letters, numbers, _ or .).'; out.hidden = false; return; }
  const done = busy('#fgBtn', 'Checking…'), r = await Net.forgot(name) || {}; done();
  const T = { sent: `We sent a password reset link to ${esc(r.hint || 'your recovery email')}. Open it on any device to pick a new password.`,
    wait: `A reset link was already sent to ${esc(r.hint || 'your recovery email')} a few times. Check your inbox (and spam), or try again in an hour.`,
    no_email: "This account doesn't have a recovery email, so its password can't be reset. Wave has no other way to check it's yours — you'd need to make a new account.",
    no_account: 'There is no account with that username.', error: esc(r.error || NO_NET) };
  out.className = 'ok-box' + (r.status === 'sent' ? '' : ' bad'); out.innerHTML = T[r.status] || T.error; out.hidden = false;
});

/* ---------- Settings → Account: your Wave account ---------- */
function onlineAccountHTML(){
  const o = Online.acc;
  if (!o) return `<div class="stack"><div class="top"><span>Wave account<small>Make one (or sign in) to use Community. Your music stays on this device.</small></span></div><div class="btnrow"><button class="btn sm primary" data-ol="claim">${ic('user', 16)}Make your Wave account</button><button class="btn sm ghost" data-ol="claimIn">I already have one</button></div></div>`;
  return `<div class="stack"><div class="top"><span>Wave account<small>Your recovery email and your password</small></span></div>
    <div class="ol-rows"><div class="ol-row"><span>Recovery email<small id="olEmail">Checking…</small></span><button class="btn sm ghost" data-ol="email">Change</button></div>
    <div class="ol-row"><span>Password<small>At least ${PASS_MIN} characters</small></span><button class="btn sm ghost" data-ol="pass">Change</button></div></div></div>`;
}
async function paintEmailRow(){
  const el = $('#olEmail'); if (!el) return;
  const i = await Net.emailInfo(); if (!$('#olEmail')) return;
  el.innerHTML = !i ? 'Sign in again to see it' : i.pending ? `Waiting for you to open the link sent to <b>${esc(i.pending)}</b>` : i.email ? esc(i.email) : '<span class="ol-warn">None — a lost password can\'t be reset</span>';
  const b = document.querySelector('[data-ol="email"]'); if (b) b.textContent = i && (i.email || i.pending) ? 'Change' : 'Add';
}
function emailModal(){
  openModal(`<h3>Recovery email</h3><p class="sub">If you forget your password, Wave sends a reset link here. We send a link to this address first — it counts once you open it.</p>
    <input class="field" id="olMail" type="email" autocomplete="email" placeholder="you@example.com" aria-label="Email">
    <p class="dev-err" id="olMailErr"></p><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="olMailGo">Send link</button></div>`);
  $('#olMail').focus();
  $('#olMailGo').onclick = async () => {
    const v = $('#olMail').value.trim(), err = $('#olMailErr'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return err.textContent = "That email address doesn't look right.";
    const done = busy('#olMailGo', 'Sending…'), r = await Net.addEmail(v); done(); if (r.error) return err.textContent = r.error;
    closeModal(); toast('Link sent — open it to finish adding your email', 4200); paintEmailRow();
  };
}
function passModal(){
  openModal(`<h3>Change password</h3><p class="sub">At least ${PASS_MIN} characters.</p>
    <input class="field" id="olP1" type="password" autocomplete="new-password" placeholder="New password" aria-label="New password" style="margin-bottom:8px">
    <input class="field" id="olP2" type="password" autocomplete="new-password" placeholder="The same again" aria-label="New password again">
    <p class="dev-err" id="olPErr"></p><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="olPGo">Save</button></div>`);
  $('#olP1').focus();
  $('#olPGo').onclick = async () => {
    const a = $('#olP1').value, b = $('#olP2').value, err = $('#olPErr');
    if (a.length < PASS_MIN) return err.textContent = `At least ${PASS_MIN} characters.`; if (a !== b) return err.textContent = "The two passwords aren't the same.";
    const done = busy('#olPGo', 'Saving…'), r = await Net.setPassword(a); done(); if (r.error) return err.textContent = r.error;
    closeModal(); toast('Password changed');
  };
}
// a profile that has been on this device since before accounts: make an account for it, or sign in to one
function claimModal(signIn){
  const acc = curAcc() || {}, guess = nameOk(acc.name) ? acc.name : '';
  openModal(`<h3>${signIn ? 'Sign in to your Wave account' : 'Make your Wave account'}</h3><p class="sub">${signIn ? 'This profile, with all its music, becomes that account’s profile on this device.' : 'Your music, playlists and profile on this device stay as they are.'}</p>
    <label class="f"><span>Username</span><input class="field" id="clUser" autocapitalize="off" spellcheck="false" maxlength="20" value="${esc(guess)}"></label><p class="hint" id="clHint"></p>
    <input class="field" id="clP1" type="password" autocomplete="${signIn ? 'current-password' : 'new-password'}" placeholder="Password" aria-label="Password" style="margin:8px 0">
    ${signIn ? '' : `<input class="field" id="clP2" type="password" autocomplete="new-password" placeholder="Password again" aria-label="Password again">`}
    <p class="dev-err" id="clErr"></p><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="clGo">${signIn ? 'Sign in' : 'Make account'}</button></div>`);
  let t = 0; const chk = () => { clearTimeout(t); const n = $('#clUser').value.trim(); if (signIn || !nameOk(n)) { $('#clHint').textContent = n && !nameOk(n) ? '3–20 letters, numbers, _ or .' : ''; return; } t = setTimeout(async () => { const ok = await Net.available(n); if ($('#clHint')) $('#clHint').textContent = ok === true ? `“${n}” is free` : ok === false ? `“${n}” is already taken` : NO_NET; }, 350); };
  $('#clUser').addEventListener('input', chk); chk();
  $('#clGo').onclick = async () => {
    const n = $('#clUser').value.trim(), p1 = $('#clP1').value, err = $('#clErr');
    if (!nameOk(n)) return err.textContent = 'Usernames are 3–20 letters, numbers, _ or .';
    if (!signIn) { if (p1.length < PASS_MIN) return err.textContent = `Use a password of at least ${PASS_MIN} characters.`; if (p1 !== $('#clP2').value) return err.textContent = "The two passwords aren't the same."; }
    const done = busy('#clGo', signIn ? 'Signing in…' : 'Making it…'), r = signIn ? await Net.signIn(n, p1) : await Net.signUp(n, p1); done();
    if (r.error) return err.textContent = r.error;
    const all = accounts(), other = Object.keys(all).find(k => k !== S.user && all[k].online && all[k].online.uid === r.profile.id);
    if (other) { closeModal(); await Net.signOut(); return toast('That account already has its own profile on this device — log out and sign in to it instead', 5200); }
    all[S.user].online = { uid: r.profile.id, username: r.profile.username };
    if (all[S.user].guest) { delete all[S.user].guest; all[S.user].name = r.profile.display_name || r.profile.username; $('#greetName').textContent = all[S.user].name; }   // (a guest becomes this account)
    saveAccounts(all);
    closeModal(); toast(signIn ? 'Signed in — Community is on' : 'Account made — add a recovery email in Settings → Account', 4200);
    pushProfile(true); pushPic('avatar'); pushPic('banner'); refreshOnlineViews();
  };
}
function refreshOnlineViews(){ if ($('#page-settings')?.classList.contains('on')) rerenderKeepScroll(); refreshProfile(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ol]'); if (!b) return;
  const k = b.dataset.ol;
  if (k === 'email') emailModal(); else if (k === 'pass') passModal(); else if (k === 'claim') claimModal(false); else if (k === 'claimIn') claimModal(true);
});

/* ---------- links from emails (they open the Wave website): reset your password, recovery email added ---------- */
const isAuthLink = () => /(^|[#&?])(type=(recovery|email_change|signup|magiclink)|error_code=|error_description=)/.test(location.hash + '&' + location.search);
async function openAuthLink(){
  const h = new URLSearchParams(location.hash.slice(1)), type = h.get('type'), errMsg = h.get('error_description');
  const box = $('#linkCard'), set = html => { box.innerHTML = html; };
  show('linkPage');
  if (errMsg) return set(`<h2>That link didn't work</h2><p class="sub">${/expired|invalid/i.test(errMsg) ? 'It has expired or was already used.' : esc(errMsg.replace(/\+/g, ' '))} In Wave, ask for a new one (Forgot password? on the sign-in screen, or Settings → Account for your email).</p>`);
  set(`<h2>One moment…</h2><p class="sub">Checking your link.</p>`);
  let c; try { c = await Net.client(true); } catch (e) { return set(`<h2>No connection</h2><p class="sub">${NO_NET}</p>`); }
  const { data } = await c.auth.getSession(); history.replaceState(null, '', location.pathname);
  if (!data || !data.session) return set(`<h2>That link didn't work</h2><p class="sub">It has expired or was already used. Ask Wave for a new one.</p>`);
  if (type !== 'recovery') { await Net.signOut(); return set(`<h2>${ic('check', 26)} Email added</h2><p class="sub">Your recovery email is saved. If you ever forget your password, use “Forgot password?” on Wave's sign-in screen.</p>`); }
  set(`<h2>Pick a new password</h2><p class="sub">For your Wave account. At least ${PASS_MIN} characters.</p>
    <input class="field" id="rsP1" type="password" autocomplete="new-password" placeholder="New password" aria-label="New password" style="margin-bottom:8px">
    <input class="field" id="rsP2" type="password" autocomplete="new-password" placeholder="The same again" aria-label="New password again">
    <div class="err" id="rsErr"></div><button class="btn primary full" id="rsGo" style="margin-top:12px">Save new password</button>`);
  $('#rsGo').onclick = async () => {
    const a = $('#rsP1').value, b = $('#rsP2').value; $('#rsErr').classList.remove('on');
    if (a.length < PASS_MIN) return showErr('#rsErr', `At least ${PASS_MIN} characters.`); if (a !== b) return showErr('#rsErr', "The two passwords aren't the same.");
    const done = busy('#rsGo', 'Saving…'), r = await Net.setPassword(a); done(); if (r.error) return showErr('#rsErr', r.error);
    await Net.signOut(); set(`<h2>${ic('check', 26)} Password changed</h2><p class="sub">Open Wave and sign in with your new password.</p>`);
  };
}

/* ---------- once you're in: invites and friend requests waiting for you (asked once, not on a timer) ---------- */
async function checkInbox(){
  if (!Online.on || DEMO) return;
  if (!(await Net.session())) return;   // (signed out on the server: Community asks you to sign in again)
  try {
    const [fr, me] = await Promise.all([Net.friends(), Net.me().catch(() => null)]);
    if (me) setMyBadges(me.badges);   // (your badges as the server has them — given only there)
    Online.inbox = { invites: 0, requests: (fr || []).filter(f => f.status === 'pending' && f.direction === 'in').length };
    paintInbox();
  } catch (e) {}
}
function paintInbox(){ const quiet = S.settings.notify === false || (S.settings.notifyOff || {}).friends, n = quiet ? 0 : Online.inbox.invites + Online.inbox.requests, b = document.querySelector('.nav button[data-page="community"]'); if (!b) return; let d = b.querySelector('.ol-dot'); if (!n) { if (d) d.remove(); return; } if (!d) { d = document.createElement('i'); d.className = 'ol-dot'; b.appendChild(d); } d.textContent = n > 9 ? '9+' : n; }

