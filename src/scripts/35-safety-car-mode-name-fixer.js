/* =====================================================================
   Build 49 — keeping Wave safe. An account's standing (signed out by the admin, warned, suspended, banned, a blocked
   device) and, for the admin only, the page that does those things. Wave's server decides everything: this part only
   asks and shows. Nothing here runs for guests, and nothing is asked before the server has the moderation functions.
   ===================================================================== */
const Mod = (() => {
  const KEY = 'wave.device', EVERY = 150e3;
  let dev = '', admin = false, ready = null, timer = 0, busy = false, lastAt = 0, fresh = false;
  const missing = e => !!e && (e.code === 'PGRST202' || /could not find the function|schema cache/i.test(String(e.message || e)));
  const hex32 = s => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s);
  // A random code for this device (not a serial number; it says nothing about you). It is what lets a ban hold on a device.
  async function device(){
    if (dev) return dev; let d = '';
    try { d = localStorage.getItem(KEY) || ''; } catch (e) {}
    if (!hex32(d)) { try { const k = await DB.get('kv', 'device'); if (hex32(k)) d = k; } catch (e) {} }
    if (!hex32(d)) d = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(KEY, d); } catch (e) {} try { Promise.resolve(DB.put('kv', d, 'device')).catch(() => {}); } catch (e) {}
    return (dev = d);
  }
  const when = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
  const day = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };
  const LINES = {
    banned: ['This account is banned', 'This Wave account has been banned and can’t be used.'],
    suspended: ['This account is suspended', 'This Wave account is suspended for now.'],
    device: ['This device is blocked', 'Wave accounts can’t be used or made on this device.'],
    kick: ['You were signed out', 'Wave’s admin signed this account out. You can sign in again.'],
    warn: ['A message from Wave’s admin', '']
  };
  const line = (kind, until) => kind === 'suspended' && until && when(until) ? `This Wave account is suspended until ${when(until)}.` : (LINES[kind] || LINES.kick)[1];
  const text = (kind, why, until) => line(kind, until) + (why ? ' Reason: ' + String(why).slice(0, 300) : '');
  function notice(kind, why, until){
    const L = LINES[kind] || LINES.kick, soft = kind === 'warn' || kind === 'kick';
    openModal(`<h3>${L[0]}</h3>${line(kind, until) ? `<p class="m-note">${esc(line(kind, until))}</p>` : ''}${why ? `<div class="mod-why"><small>${kind === 'warn' ? 'Message' : 'Reason'}</small>${esc(String(why).slice(0, 300))}</div>` : ''}${soft ? '' : `<p class="m-note mod-foot">If you think this is a mistake, ask in Wave’s Discord server. Your music files on this device are not deleted.</p>`}<div class="m-row">${soft ? '' : `<a class="btn ghost" href="${DISCORD_URL}" target="_blank" rel="noopener noreferrer">Discord</a>`}<button class="btn primary" data-m="close">OK</button></div>`);
  }
  const repaint = () => { try { if ($('#page-settings')) rerenderKeepScroll(); } catch (e) {} };
  function saveSeen(k, w){ const all = accounts(), a = all[S.user]; if (!a || !a.online) return; a.online.mod = { k: k || '', w: w || '' }; saveAccounts(all); }
  function out(kind, why, until){ stop(); try { Recap.close(); } catch (e) {} logout(); notice(kind, why, until); }
  function handle(r){
    const a = Online.acc; if (!a || !r || typeof r !== 'object') return;
    const was = admin; admin = r.admin === true; if (was !== admin) repaint();
    if (r.state === 'banned' || r.state === 'suspended' || r.state === 'device') return out(r.state, r.reason, r.until);
    const k = r.kicked_at || '', w = r.warned_at || '', seen = a.mod || {}, justIn = fresh; fresh = false;
    if (k && k !== (seen.k || '') && !justIn) { saveSeen(k, seen.w); return out('kick', r.kick_reason); }   // (signed out by the admin since this device last asked)
    saveSeen(k, w);
    if (w && w !== (seen.w || '') && r.warning) notice('warn', r.warning);
  }
  async function check(force){
    if (DEMO || busy || !S.user || !Online.on || !navigator.onLine) return;
    if (!force && Date.now() - lastAt < (ready === false ? 600e3 : 45e3)) return;   // (a server without the moderation functions is only asked now and then)
    busy = true; lastAt = Date.now(); const user = S.user, a = Online.acc;
    try {
      const d = await device(), s = await Net.session();
      const r = await Net.rpc('wave_mod_check', s ? { p_device: d } : { p_device: d, p_uid: a.uid });
      const was = ready; ready = true; if (S.user === user) { handle(r); if (was === false) repaint(); }
    } catch (e) { if (missing(e)) { const was = ready; ready = false; if (was !== false) repaint(); } }
    busy = false;
  }
  // before making an account: is this device blocked? (the server refuses anyway; this is so the right words can be shown)
  async function peek(){ try { const r = await Net.rpc('wave_mod_check', { p_device: await device() }); return r && r.state === 'device' ? r : null; } catch (e) { return null; } }
  function start(){ clearInterval(timer); if (DEMO || !Online.on) return; timer = setInterval(() => { if (!document.hidden) check(); }, EVERY); setTimeout(() => check(true), 900); }
  function stop(){ clearInterval(timer); timer = 0; admin = false; A.users = A.log = null; A.q = ''; A.err = ''; A.tab = 'people'; }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('focus', () => check()); addEventListener('online', () => check());

  /* ---------- the admin's page (Settings → Admin). Only shown to the admin; the server checks every action again. ---------- */
  const A = { q: '', users: null, log: null, err: '', busy: false, tab: 'people', seq: 0, cur: null, acting: false };
  const setupNeeded = () => ready === false && !!Online.acc && Online.acc.username === 'nightmare';
  const shown = () => !DEMO && !!S.user && (admin || setupNeeded());
  async function load(){
    if (!admin) return; const seq = ++A.seq; A.busy = true; paint();
    try { const [u, l] = await Promise.all([Net.rpc('wave_mod_users', { p_q: A.q, p_limit: 100 }), Net.rpc('wave_mod_log', { p_limit: 80 })]); if (seq !== A.seq) return; A.users = Array.isArray(u) ? u : []; A.log = Array.isArray(l) ? l : []; A.err = ''; }
    catch (e) { if (seq !== A.seq) return; A.err = Net.why(e, 'Wave’s server refused that.'); }
    A.busy = false; paint();
  }
  const standing = u => { const m = u.mod || {}; return u.admin ? ['Admin', 'ok'] : m.state === 'banned' ? ['Banned', 'bad'] : m.state === 'suspended' ? ['Suspended until ' + when(m.until), 'warn'] : (m.devices_blocked || u.devices_blocked > 0) ? ['Devices blocked', 'warn'] : ['Good standing', '']; };
  const ACT = { kick: 'Signed out', warn: 'Warned', suspend: 'Suspended', ban: 'Banned', lift: 'Lifted the ban or suspension of', block_devices: 'Blocked the devices of', unblock_devices: 'Unblocked the devices of', clear_profile: 'Cleared the profile of' };
  const userRow = u => { const [st, cls] = standing(u); return `<div class="adm-user"><div class="meta"><b>@${esc(u.username)}${u.display_name && u.display_name !== u.username ? `<i>${esc(u.display_name)}</i>` : ''}</b><small>Joined ${esc(day(u.created_at))} · ${u.devices ? plural(u.devices, 'device') + ' known' : 'no device known yet'}${u.last_seen ? ' · last seen ' + esc(when(u.last_seen)) : ''}</small></div><span class="adm-st ${cls}">${esc(st)}</span>${u.admin ? '' : `<button class="btn sm ghost" data-adm-open="${esc(u.id)}">Moderate</button>`}</div>`; };
  const logRow = l => `<div class="adm-log"><b>${esc(ACT[l.action] || l.action)} @${esc(l.target_name || '?')}</b><small>${esc(when(l.at))}${l.until ? ' · until ' + esc(when(l.until)) : ''}${l.detail ? ' · ' + esc(l.detail) : ''}</small>${l.reason ? `<p>${esc(l.reason)}</p>` : ''}</div>`;
  function inner(){
    if (!admin) return setupNeeded() ? `<div class="adm-setup"><b>One step left</b><p>The admin page’s part of Wave’s database isn’t installed yet, so there is nothing to show. Once it is installed, open Wave again and this page fills in.</p></div>` : '';
    const mine = Online.acc && Online.acc.uid, others = (A.users || []).filter(u => u.id !== mine);   // (your own account is not listed: there is nothing to do with it here)
    const rows = A.tab === 'people' ? (A.users == null ? `<div class="empty">${A.err ? '' : 'Loading…'}</div>` : others.length ? others.map(userRow).join('') : `<div class="empty">${A.q ? `Nobody matches “${esc(A.q)}”.` : 'Nobody else is on Wave yet.'}</div>`)
      : (A.log == null ? `<div class="empty">${A.err ? '' : 'Loading…'}</div>` : A.log.length ? A.log.map(logRow).join('') : `<div class="empty">Nothing yet. Everything you do here is listed on this tab.</div>`);
    return `<p class="adm-note">Only your account sees this page, and Wave’s server checks every action again. People are shown the reason you type.</p>
      <div class="adm-top"><div class="seg" role="group" aria-label="Show"><button data-adm-tab="people" class="${A.tab === 'people' ? 'on' : ''}">People</button><button data-adm-tab="log" class="${A.tab === 'log' ? 'on' : ''}">History</button></div>${A.tab === 'people' ? `<label class="search">${ic('search', 16)}<input id="admQ" placeholder="Search by username or name" value="${esc(A.q)}" autocomplete="off" maxlength="40"></label>` : '<span class="sp"></span>'}<button class="iconbtn" data-adm-refresh aria-label="Refresh">${ic('refresh', 18)}</button></div>
      ${A.err ? `<div class="adm-err">${esc(A.err)}</div>` : ''}<div class="adm-list">${rows}</div>`;
  }
  function paint(){ const b = $('#admBox'); if (!b) return; const q = b.querySelector('#admQ'), f = q && document.activeElement === q, pos = f ? q.selectionStart : 0; b.innerHTML = inner(); if (f) { const n = b.querySelector('#admQ'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } } }
  const panelHTML = () => { if (admin && A.users == null && !A.busy) setTimeout(load, 0); return `<div class="adm" id="admBox">${inner()}</div>`; };
  const LENS = [[3600e3, '1 hour'], [43200e3, '12 hours'], [86400e3, '1 day'], [259200e3, '3 days'], [604800e3, '7 days'], [1209600e3, '14 days'], [2592000e3, '30 days'], [7776000e3, '90 days'], [31536000e3, '1 year']];
  function open(id){
    const u = (A.users || []).find(x => x.id === id); if (!u || u.admin) return; A.cur = id;
    const m = u.mod || {}, [st] = standing(u), locked = m.state === 'banned' || m.state === 'suspended', blocked = !!m.devices_blocked || u.devices_blocked > 0;
    const b = (kind, title, sub, cls = '') => `<button class="adm-act ${cls}" data-adm-act="${kind}"><b>${title}</b><small>${sub}</small></button>`;
    openModal(`<h3>@${esc(u.username)}</h3><p class="m-note">${esc(st)}${locked && m.reason ? ' — ' + esc(m.reason) : ''} · ${u.devices ? plural(u.devices, 'device') + ' known' : 'no device known yet'}</p>
      <label class="mk-l">Reason or message <span class="adm-opt">— they are shown this</span><textarea class="field adm-why" id="admWhy" maxlength="300" placeholder="Why, in a sentence"></textarea></label>
      <div class="adm-acts">
        ${locked ? b('lift', `Lift the ${m.state === 'banned' ? 'ban' : 'suspension'}`, 'They can sign in again.', 'good') : ''}
        ${blocked ? b('unblock_devices', 'Unblock their devices', 'Sign-ins and new accounts work again on the devices this account used.', 'good') : ''}
        ${b('warn', 'Send a warning', 'They see your message the next time Wave is open. Nothing else changes.')}
        ${b('kick', 'Sign them out', 'Ends their sign-in on every device. They can sign in again.')}
        <div class="adm-act row"><span><b>Suspend</b><small>No signing in until the time is up; then it ends by itself.</small></span><select class="field" id="admLen" aria-label="For how long">${LENS.map(([ms, l]) => `<option value="${ms}" ${ms === 86400e3 ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm ghost" data-adm-act="suspend">Suspend</button></div>
        ${b('ban', 'Ban', 'The account can’t be used any more, and the devices it has used (or tries next) are blocked: no sign-ins and no new accounts from them.', 'danger')}
        ${blocked ? '' : b('block_devices', 'Block their devices only', 'The account stays, but no sign-ins and no new accounts from the devices it has used.')}
        ${b('clear_profile', 'Clear their profile', 'Name back to the username; bio, favorites, colours and pictures removed.')}
      </div><p class="lyr-state" id="admState" role="status"></p><div class="m-row"><button class="btn ghost" data-m="close">Close</button></div>`);
  }
  const SURE = { ban: 'Press again to ban', clear_profile: 'Press again to clear the profile', block_devices: 'Press again to block the devices' };
  const ERR = { admin: 'That account is an admin.', no_user: 'That account no longer exists.', bad_until: 'Pick how long the suspension lasts.', no_text: 'Type the message first.', bad_action: 'Wave’s server doesn’t know that action.' };
  async function act(kind, btn){
    const u = (A.users || []).find(x => x.id === A.cur), state = $('#admState'); if (!u || A.acting || !state) return; const why = (($('#admWhy') || {}).value || '').trim();
    if (kind === 'warn' && !why) { state.textContent = 'Type the message first.'; $('#admWhy').focus(); return; }
    if (SURE[kind] && btn.dataset.sure !== '1') { $$('#modal [data-sure]').forEach(x => { delete x.dataset.sure; const t = x.querySelector('b'); if (t && x.dataset.was) t.textContent = x.dataset.was; }); btn.dataset.sure = '1'; const t = btn.querySelector('b'); btn.dataset.was = t.textContent; t.textContent = SURE[kind]; return; }
    A.acting = true; state.textContent = 'Working…';
    try {
      const args = { p_target: u.id, p_action: kind, p_reason: why || null }; if (kind === 'suspend') args.p_until = new Date(Date.now() + (+$('#admLen').value || 86400e3)).toISOString();
      const r = await Net.rpc('wave_mod_act', args); let extra = '';
      if (r && r.ok && kind === 'ban') { try { const r2 = await Net.rpc('wave_mod_act', { p_target: u.id, p_action: 'block_devices', p_reason: why || null }); if (r2 && r2.ok) extra = r2.devices ? ` · ${plural(r2.devices, 'device')} blocked` : ''; } catch (e) {} }
      if (!r || !r.ok) state.textContent = ERR[r && r.error] || 'That didn’t work.';
      else { closeModal(); const done = { warn: 'Warning sent to', kick: 'Signed out', suspend: 'Suspended', ban: 'Banned', lift: 'Lifted for', block_devices: `${plural(r.devices || 0, 'device')} blocked for`, unblock_devices: 'Devices unblocked for', clear_profile: 'Profile cleared for' }[kind]; toast(`${done} @${u.username}${extra}${kind === 'block_devices' && r.skipped ? ` (${r.skipped} skipped: yours too)` : ''}`, 3600); load(); }
    } catch (e) { state.textContent = /not allowed|permission/i.test(String(e && e.message)) ? 'Wave’s server says this account isn’t the admin.' : Net.why(e, 'Wave’s server refused that.'); }
    A.acting = false;
  }
  let qT = 0;
  document.addEventListener('click', e => { const t = e.target.closest ? e.target : null; if (!t) return; let b;
    if ((b = t.closest('[data-adm-tab]'))) { A.tab = b.dataset.admTab; paint(); }
    else if ((b = t.closest('[data-adm-refresh]'))) load();
    else if ((b = t.closest('[data-adm-open]'))) open(b.dataset.admOpen);
    else if ((b = t.closest('[data-adm-act]'))) act(b.dataset.admAct, b); });
  document.addEventListener('input', e => { if (!e.target || e.target.id !== 'admQ') return; A.q = e.target.value.slice(0, 40); clearTimeout(qT); qT = setTimeout(load, 300); });
  return { device, missing, text, notice, check, peek, start, stop, load, panelHTML, shown, open, when, justSignedIn(){ fresh = true; },
    get admin(){ return admin; }, get ready(){ return ready; }, get state(){ return A; }, _handle: handle };
})();

/* =====================================================================
   Build 50 — Car mode: the song that is playing, huge, with three big buttons. Nothing small to aim at.
   ===================================================================== */
const Car = (() => {
  let timer = 0, lock = null;
  const wake = async () => { try { if (navigator.wakeLock && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) {} };
  const clock = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !S.settings.clock24 });
  function paint(){
    const el = $('#car'); if (!el) return; const m = Player.cur(), p = Player.pos(), on = Player.isPlaying(), id = m ? m.id + '|' + (m.icon ? 1 : 0) + '|' + m.title + '|' + m.artist : '';
    if (el.dataset.id !== id) { el.dataset.id = id; const art = el.querySelector('.car-art');
      art.innerHTML = m && m.icon ? `<img src="${m.icon}" alt="">` : `<span>${esc(m ? initial(m.title) : '♪')}</span>`; art.style.background = m && !m.icon ? grad(m.title + m.artist) : '';
      el.querySelector('.car-t').textContent = m ? m.title : 'Nothing is playing'; el.querySelector('.car-a').textContent = m ? m.artist : 'Open a playlist and press play'; }
    let from = ''; try { from = m ? Player.srcName() : ''; } catch (e) {}
    el.querySelector('.car-from').textContent = from ? 'Playing from ' + from : '';
    const pb = el.querySelector('[data-car="toggle"]'); if (pb.dataset.on !== String(on)) { pb.dataset.on = String(on); pb.innerHTML = ic(on ? 'pause' : 'play', 64); pb.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
    el.querySelector('.car-fill').style.width = (p.d ? Math.min(100, p.t / p.d * 100) : 0) + '%';
    el.querySelector('.car-now').textContent = fmtTime(p.t); el.querySelector('.car-len').textContent = p.d ? fmtTime(p.d) : '';
    el.querySelector('.car-clock').textContent = clock();
    el.querySelector('[data-car="shuffle"]').classList.toggle('on', !!S.settings.shuffle);
    const h = el.querySelector('[data-car="heart"]'); h.classList.toggle('on', !!(m && m.fav)); h.hidden = !m;
  }
  function open(p){
    if (!S.user) return false;
    if (!Player.cur()) { const pl = p || sortedPls().find(q => q.songs.some(id => mediaById(id))); if (pl && pl.songs.length) Player.start(pl.songs, { type: 'playlist', id: pl.id }); else { toast('Add songs to a playlist first — Car mode shows what is playing'); return false; } }
    if ($('#car')) return true;
    try { closeModal(); Player.closeBig(); } catch (e) {}
    const el = document.createElement('div'); el.id = 'car'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Car mode');
    el.innerHTML = `<div class="car-top"><button class="car-exit" data-car="close">${ic('x', 26)}<span>Exit</span></button><span class="car-clock"></span></div>
      <div class="car-main"><div class="car-art"></div><div class="car-meta"><div class="car-t"></div><div class="car-a"></div><div class="car-from"></div></div></div>
      <div class="car-seek" data-car="seek" role="slider" aria-label="Where the song is" tabindex="-1"><div class="car-fill"></div></div><div class="car-times"><span class="car-now"></span><span class="car-len"></span></div>
      <div class="car-ctl"><button data-car="prev" aria-label="Previous song">${ic('prev', 56)}</button><button class="car-play" data-car="toggle" aria-label="Play"></button><button data-car="next" aria-label="Next song">${ic('next', 56)}</button></div>
      <div class="car-more"><button data-car="shuffle" aria-label="Shuffle">${ic('shuffle', 34)}<span>Shuffle</span></button><button data-car="heart" aria-label="Favorite">${ic('heart', 34)}<span>Favorite</span></button>${PHONE_VOLUME ? '' : `<button data-car="voldown" aria-label="Quieter">${ic('vol1', 34)}<span>Quieter</span></button><button data-car="volup" aria-label="Louder">${ic('vol', 34)}<span>Louder</span></button>`}</div>`;
    document.body.appendChild(el); document.documentElement.classList.add('car-on'); requestAnimationFrame(() => el.classList.add('on'));
    paint(); clearInterval(timer); timer = setInterval(paint, 400); wake();
    if (!S.settings.carSeen) { S.settings.carSeen = true; saveSettings(); toast('Car mode: set your music up before you drive, and keep your eyes on the road', 5200); }
    return true;
  }
  function close(){ const el = $('#car'); if (!el) return; clearInterval(timer); timer = 0; el.remove(); document.documentElement.classList.remove('car-on'); try { if (lock) lock.release(); } catch (e) {} lock = null; }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-car]'); if (!b || !$('#car')) return; const a = b.dataset.car, m = Player.cur();
    if (a === 'close') close(); else if (a === 'toggle') Player.toggle(); else if (a === 'next') Player.next(); else if (a === 'prev') Player.prev();
    else if (a === 'shuffle') Player.toggleShuffle(); else if (a === 'heart') { if (m) Fav.toggle(m.id); }
    else if (a === 'volup') Player.setVolume((S.settings.volume || 0) + 10); else if (a === 'voldown') Player.setVolume((S.settings.volume || 0) - 10);
    else if (a === 'seek') { const r = b.getBoundingClientRect(), p = Player.pos(); if (p.d && r.width) Player.seekTo(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * p.d); }
    setTimeout(paint, 60); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('#car') && !$('#modal.on')) { e.preventDefault(); e.stopPropagation(); close(); } }, true);
  document.addEventListener('visibilitychange', () => { if ($('#car')) wake(); });
  return { open, close, paint, get on(){ return !!$('#car'); } };
})();

/* =====================================================================
   Build 50 — Fix song names and artists. Works from the names alone (nothing is looked up unless you ask),
   so it shows every change first and you untick what looks wrong.
   ===================================================================== */
const FixNames = (() => {
  const JW = /^(official|offical|oficial|officiel|offizielles?|remaster(?:ed)?|music|video|videoclip|clip|audio|lyrics?|letra|visuali[sz]er|mv|m\/v|hd|hq|uhd|4k|8k|\d{3,4}p|\d{2,3}\s?kbps|mp3|with|free|download|dl|out|now|premiere|explicit|high|quality|full|song|\d{4})$/i;
  const STRONG = /^(official|offical|oficial|officiel|offizielles?|video|videoclip|audio|lyrics?|letra|visuali[sz]er|mv|m\/v|hd|hq|uhd|4k|8k|\d{3,4}p|\d{2,3}\s?kbps|mp3|download|dl|premiere|explicit)$/i;
  const words = s => String(s).split(/[\s,._:;!+&|/\\-]+/).filter(Boolean);
  const junk = s => { const w = words(s); return w.length > 0 && w.every(x => JW.test(x)) && w.some(x => STRONG.test(x)); };
  const SITE = /\b[a-z0-9-]{2,}\.(com|net|org|co|io|me|cc|ru|in|biz|info|xyz|to|fm|tv|pk|ng|site|online|app)\b/i;
  const CREDIT = /^\s*(?:dir(?:ected)?\.?|shot|filmed|edited|video|visuals?|prod(?:uced)?\.?)\s+(?:by\s+)?[@\w]/i;   /* ("(Directed by …)", "(Shot by @…)", "(Prod. by …)": who made the video, not part of the song's name) */
  const unknown = a => /^(unknown( artist)?|various( artists)?|<unknown>|n\/?a|none|-)?$/i.test(String(a || '').trim());
  const nk = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
  // one name, tidied: brackets that only say "official video", site names, a video id, a track number, underscores
  function tidy(s, isTitle){
    let t = String(s || '').replace(/\.(mp3|m4a|flac|ogg|opus|wav|aac|wma|webm|mp4|mkv)$/i, '').replace(/_+/g, ' ');
    t = t.replace(/\s*[-–—|]\s*YouTube(?:\s+Music)?\s*$/i, '').replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]\s*)+|(?:\s*[\p{Extended_Pictographic}\uFE0F\u200D])+$/gu, '');   /* (what a browser adds to a saved video's name; little pictures at either end) */
    t = t.replace(/\s*[\(\[\{【]([^\)\]\}】]*)[\)\]\}】]/g, (all, inner) => junk(inner) || SITE.test(inner) || CREDIT.test(inner) || !inner.trim() ? ' ' : all);
    t = t.replace(/\s+\((\d)\)\s*$/, '');   /* ("Song (1)": the same file saved twice) */
    t = t.replace(/\s*\[([A-Za-z0-9_-]{11})\]\s*$/, (all, id) => /[0-9_-]/.test(id) || /[a-z][A-Z]/.test(id) ? '' : all);   // (the id a video downloader leaves at the end)
    t = t.split(/\s+(?:\||\/\/|•|｜)\s+/).filter(p => !junk(p) && !(SITE.test(p) && words(p).length <= 2)).join(' | ');
    if (isTitle) t = t.replace(/^\s*(?:\d{1,3}\s*[.)\]]\s+|\d{1,3}\s*[-–—]\s+|0\d\s+(?=\S)|\[\d{1,3}\]\s*|track\s*\d{1,3}\s*[-.:]?\s+)/i, '');
    for (let i = 0; i < 3; i++) t = t.replace(/\s+(?:(?:official|oficial)\s+(?:music\s+|lyrics?\s+|hd\s+)?(?:video|audio|visuali[sz]er|mv)|(?:official|oficial)|(?:music|lyrics?)\s+video|(?:with\s+)?lyrics|hd|hq|uhd|4k|\d{3,4}p|\d{2,3}\s?kbps)\s*$/i, '');
    return t.replace(/\s{2,}/g, ' ').replace(/^[\s\-–—|:•.]+|[\s\-–—|:•]+$/g, '').trim();
  }
  function artistTidy(a){ let t = tidy(a, false).replace(/\s*-\s*topic$/i, '');
    if (/vevo$/i.test(t) && t.length > 4) t = t.replace(/\s*vevo$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2');   // (a video channel's name: "ArtistNameVEVO")
    return t.replace(/\s+official$/i, '').trim(); }
  // what Wave would change for one song — or null when it is fine as it is
  function fix(m, seen){
    let title = String(m.title || '').trim(), artist = unknown(m.artist) ? '' : String(m.artist || '').trim(), why = [];
    const t0 = title, a0 = artist;
    if (artist && junk(artist.replace(/[\(\)\[\]]/g, ' '))) artist = '';
    title = tidy(title, true); if (artist) artist = artistTidy(artist.replace(/^\s*(?:\d{1,3}\s*[.)\]]\s+|0\d\s+(?=\S)|\[\d{1,3}\]\s*)/, ''));   // (a track number that ended up on the artist: "01. Artist")
    let parts = title.split(/\s+[-–—]\s+/).map(x => x.trim()).filter(x => x && !junk(x) && !(SITE.test(x) && words(x).length <= 3));   /* (a download site's name in front is not the artist) */
    if (parts.length === 1 && !artist) { const one = parts[0].split(/\s+[-–—](?=\S)|(?<=\S)[-–—]\s+/).map(x => x.trim()).filter(Boolean); if (one.length === 2 && one.every(x => /[a-z]/i.test(x))) parts = one; }   /* ("Artist- Title", "Artist -Title": a dash with a space on one side) */
    const unq = x => { const q = /^["“”'‘’«»](.+)["“”'‘’«»]$/.exec(x); return q && !/["“”«»]/.test(q[1]) ? q[1].trim() : x; };
    if (parts.length > 1) {
      if (!artist) { artist = artistTidy(parts[0]); title = unq(tidy(parts.slice(1).join(' - '), true)); why.push('split'); }
      else if (nk(parts[0]) === nk(artist)) title = tidy(parts.slice(1).join(' - '), true);
      else if (nk(parts[parts.length - 1]) === nk(artist)) title = tidy(parts.slice(0, -1).join(' - '), true);
      else title = parts.join(' - ');
    } else if (parts.length === 1) title = parts[0];
    if (artist && title && seen) { const A = (seen.get(nk(title)) || 0) - (nk(m.artist) === nk(title) ? 1 : 0), B = (seen.get(nk(artist)) || 0) - (nk(m.artist) === nk(artist) ? 1 : 0);
      if (A >= 1 && B <= 0) { const x = title; title = artist; artist = x; why.push('swap'); } }   // (you have other songs by "the title", and none by "the artist": they are the wrong way round)
    if (!title) title = t0; const artistOut = artist || (unknown(m.artist) ? m.artist : a0) || 'Unknown artist';
    if (title === t0 && artistOut === String(m.artist || '')) return null;
    if (!why.length) why.push('tidy');
    return { id: m.id, title, artist: artistOut, why };
  }
  function plan(list){ const seen = new Map(); for (const m of S.media) if (!unknown(m.artist)) { const k = nk(artistTidy(m.artist)); if (k) seen.set(k, (seen.get(k) || 0) + 1); } return list.filter(m => m).map(m => fix(m, seen)).filter(Boolean); }   /* (music videos are songs here too: their names are the ones that most need it) */
  let undo = null;
  async function apply(changes){
    const back = []; for (const c of changes) { const m = mediaById(c.id); if (!m) continue; back.push({ id: m.id, title: m.title, artist: m.artist }); m.title = c.title.slice(0, 120); m.artist = c.artist.slice(0, 120); delete m.lyrMiss; try { await DB.put('media', m); } catch (e) {} try { Lyr.forget(m.id); } catch (e) {} }
    if (back.length) undo = back; try { renderQueue(); renderPlaylistsPage(); renderGHome(); Player.render(true); } catch (e) {} return back.length;
  }
  async function undoLast(){ if (!undo) return 0; const b = undo; undo = null; const n = await apply(b); undo = null; return n; }
  // the lyrics site knows which way round a song goes: ask it about the songs Wave wasn't sure of (only when you press the button)
  async function askOnline(list, step, going){
    const out = [], base = 'https://lrclib.net/api/search?'; let n = 0, failed = false, at = 0;
    const get = async q => { const r = await fetch(base + new URLSearchParams(q)); if (!r.ok) throw new Error('x'); const j = await r.json(); return Array.isArray(j) ? j : []; };
    const has = async (t, a) => (await get({ track_name: t, artist_name: a })).some(x => nk(x.trackName) === nk(t) && nk(x.artistName).includes(nk(a)));
    // a song with no artist at all: the lyrics site knows who sings a song of exactly this name and this length — only taken when every answer of that length names the same artist
    const who = async (t, dur) => { if (!dur) return ''; const l = (await get({ track_name: t })).filter(x => nk(x.trackName) === nk(t) && x.duration && Math.abs(x.duration - dur) <= 2 && !unknown(x.artistName)); if (!l.length) return '';
      const first = x => nk(String(x.artistName).split(/\s*[;,/]\s*|\s+(?:feat\.?|ft\.?|featuring|x|&)\s+/i)[0]), k = first(l[0]); return k && l.every(x => first(x) === k) ? String(l.sort((x, y) => String(x.artistName).length - String(y.artistName).length)[0].artistName).trim() : ''; };
    const one = async m => { const t = tidy(m.title, true), a = unknown(m.artist) ? '' : artistTidy(m.artist); if (!t) return;
      if (!a) { const w = await who(t, Math.round(+m.duration || 0)); if (w) out.push({ id: m.id, title: t, artist: w.slice(0, 120), why: ['found', 'online'] }); return; }
      if (await has(t, a)) return; if (await has(a, t)) out.push({ id: m.id, title: a, artist: t, why: ['swap', 'online'] }); };
    const worker = async () => { while (at < list.length && !failed && (!going || going())) { const m = list[at++]; try { await one(m); } catch (e) { failed = true; } if (step) step(++n, list.length); } };
    await Promise.all([worker(), worker(), worker()]);   // (three at a time: a long queue is done in a minute or two, and the lyrics site is not flooded)
    return { out, failed, checked: n };
  }
  const WHY = { swap: 'Artist and title were the wrong way round', split: 'The artist was inside the song name', tidy: 'Tidied up', found: 'Artist found from the song’s name and length', online: 'the lyrics site knows it this way' };
  const rowHTML = c => { const m = mediaById(c.id); return m ? `<label class="fx-row"><input type="checkbox" value="${c.id}" checked><span class="fx-txt"><s>${esc(m.title)}<i> · ${esc(m.artist)}</i></s><b>${esc(c.title)}<i> · ${esc(c.artist)}</i></b><small>${esc(c.why.filter(w => w !== 'online').map(w => WHY[w]).join(' · '))}${c.why.includes('online') ? ' — ' + WHY.online : ''}</small></span></label>` : ''; };
  function open(list, p){
    list = (list || []).filter(Boolean); let changes = plan(list); const where = p ? `“${esc(p.name)}”` : 'your queue';
    const canAsk = S.settings.lyrOnline !== false && navigator.onLine !== false && !DEMO;
    const draw = () => { const b = $('#fxBody'); if (!b) return; b.innerHTML = changes.length ? changes.map(rowHTML).join('') : `<p class="fx-none">${list.length ? 'Nothing to fix here — these names already look right.' : 'There are no songs here yet.'}</p>`; $('#fxGo').disabled = !changes.length; count(); };
    const count = () => { const n = $('#modal').querySelectorAll('.fx-row input:checked').length, g = $('#fxGo'); if (g) { g.textContent = n ? `Change ${plural(n, 'song')}` : 'Nothing ticked'; g.disabled = !n; } };
    openModal(`<h3>Fix song names and artists</h3><p class="m-note">For ${where}. Wave works these out from the names alone, so it <b>won’t be right every time</b> — untick anything that looks wrong. Nothing changes until you press the button, and the files themselves are never touched.</p>
      <div class="fx-body" id="fxBody"></div>
      ${canAsk && list.length ? `<p class="fx-ask"><button type="button" class="btn sm ghost" id="fxAsk">${ic('search', 15)}Check artist and title order online</button><small id="fxAskNote">Asks LRCLIB (the lyrics site) whether a song is known the other way round, and who sings a song that has no artist. Sends only names.</small></p>` : ''}
      <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="fxGo">Change</button></div>`);
    draw(); $('#fxBody').addEventListener('change', count);
    $('#fxGo').onclick = async () => { const ids = new Set([...$('#modal').querySelectorAll('.fx-row input:checked')].map(i => i.value)), n = await apply(changes.filter(c => ids.has(c.id))); closeModal(); toast(n ? `Fixed ${plural(n, 'song')} — Tools → Undo puts the old names back` : 'Nothing was changed', 4200); };
    const ask = $('#fxAsk'); if (ask) ask.onclick = async () => { ask.disabled = true; const done = new Set(changes.filter(c => c.why.includes('swap')).map(c => c.id)), todo = list.filter(m => m && !done.has(m.id)).map(m => { const c = changes.find(x => x.id === m.id); return c ? { id: m.id, title: c.title, artist: c.artist, duration: m.duration } : m; }), note = $('#fxAskNote'), body = $('#fxBody');   /* (every song, however long the queue — and asked about by its tidied name) */
      const r = await askOnline(todo, (i, n) => { if (note && note.isConnected) note.textContent = `Asking… ${i} of ${n}`; }, () => !!body && body.isConnected); if (!$('#fxBody') || $('#fxBody') !== body) return;
      for (const c of r.out) { const old = changes.find(x => x.id === c.id); changes = changes.filter(x => x.id !== c.id); changes.push(old && !c.why.includes('swap') ? { ...c, why: [...new Set([...old.why.filter(w => w !== 'tidy'), ...c.why])] } : c); } draw();
      if (note) note.textContent = r.failed ? 'Couldn’t reach the lyrics site — try again when you’re online.' : r.out.length ? `Checked ${plural(todo.length, 'song')} — found ${r.out.length} more to fix.` : `Checked ${plural(todo.length, 'song')} — nothing more to fix.`; ask.disabled = false; };
  }
  return { open, plan, fix, tidy, artistTidy, apply, undoLast, askOnline, get canUndo(){ return !!undo; } };
})();

