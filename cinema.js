/* Wave.mp4 — Cinema: watch your own video files, offline.
   This file is separate from index.html on purpose: if anything in here ever breaks, the music player keeps working.
   It only uses the small set of helpers the main app shares as window.WaveAPI. */
(() => {
  const A = window.WaveAPI; if (!A) return;
  const { $, $$, esc, ic, toast, openModal, closeModal, confirmBox, S, DB, uid, store, isIOS, fmtTime, fmtBytes, plural, grad, Player, Bus } = A;
  const page = $('#page-cinema'); if (!page) return;

  const css = document.createElement('style');
  css.textContent = `
.cine-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px 14px}
@media (min-width:900px){.cine-grid{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}}
.cine-poster{position:relative;display:block;width:100%;aspect-ratio:16/9;border-radius:calc(14px*var(--rk));overflow:hidden;border:1px solid var(--line);background:#000;padding:0}
.cine-poster img{width:100%;height:100%;object-fit:cover;display:block}
.cine-ph{position:absolute;inset:0;display:grid;place-items:center;color:rgba(255,255,255,.9)}
.cine-len{position:absolute;right:6px;bottom:8px;background:rgba(0,0,0,.72);color:#fff;font-size:11px;font-weight:700;padding:2px 6px;border-radius:6px}
.cine-prog{position:absolute;left:0;bottom:0;height:3px;background:var(--accent)}
.cine-meta{display:flex;align-items:center;gap:6px;margin-top:8px}
.cine-meta .t{flex:1;min-width:0;font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cine-meta button{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:var(--muted);flex:none}
.cine-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.cine-top b{flex:1;min-width:0;font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cine-back{width:40px;height:40px;border-radius:50%;border:1px solid var(--line);background:var(--panel);display:grid;place-items:center;flex:none;color:var(--text)}
.cine-stage{position:relative;width:100%;aspect-ratio:16/9;max-height:62vh;background:#000;border-radius:calc(18px*var(--rk));overflow:hidden;margin:0 auto}
.cine-stage video{width:100%;height:100%;object-fit:contain;display:block;background:#000}
.cine-seek{display:flex;align-items:center;gap:10px;margin:14px 0 6px;font-size:12px;font-weight:700;color:var(--muted);font-variant-numeric:tabular-nums}
.cine-seek input{flex:1;min-width:0}
.cine-vol{display:flex;align-items:center;gap:10px;max-width:420px;margin:0 auto 14px;font-size:12px;font-weight:700;color:var(--muted);font-variant-numeric:tabular-nums}
.cine-vol input{flex:1;min-width:0}
.cine-vol button{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;color:var(--text);flex:none}
.cine-vol span{min-width:44px;text-align:right}.cine-vol span.boost{color:var(--accent)}
.cine-volnote{text-align:center;font-size:12.5px;color:var(--muted);margin:0 0 14px}
.cine-ctl{display:flex;align-items:center;justify-content:center;gap:clamp(2px,2vw,16px);margin:8px 0 14px}
.cine-ctl button{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:var(--text);position:relative;flex:none}
.cine-ctl button.on{color:var(--accent)}
.cine-ctl .main{width:60px;height:60px;background:var(--accent);color:#001018}
.cine-ctl .skip{font-size:12px;font-weight:800;border:1px solid var(--line)}
.cine-ctl .one::after{content:'1';position:absolute;right:5px;top:3px;font-size:10px;font-weight:800;color:var(--accent)}
.cine-extra{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
@media (max-width:400px){.cine-ctl{gap:3px}.cine-ctl button{width:36px;height:36px}.cine-ctl .main{width:50px;height:50px}.cine-ctl .skip{font-size:11px}}
.cine-opts{display:grid;gap:8px;margin-bottom:16px}
.cine-opts button{padding:13px 14px;border-radius:calc(14px*var(--rk));border:1px solid var(--line);background:var(--field);font-weight:600;font-size:15px;color:var(--text);text-align:left}
.cine-opts button.on{border-color:var(--accent);color:var(--accent)}
.cine-warn{font-size:11.5px;font-weight:700;color:#ffb347;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cine-note{margin:12px 0 0;padding:12px 14px;border:1px solid rgba(255,179,71,.45);background:rgba(255,179,71,.08);border-radius:calc(14px*var(--rk));font-size:13.5px;line-height:1.45;color:var(--text)}
.cine-note b{color:#ffb347}
.cine-name{width:100%;background:var(--field);color:var(--text);border:1px solid var(--line);border-radius:calc(14px*var(--rk));padding:12px 14px;font:inherit;font-size:16px;margin-bottom:16px;user-select:text;-webkit-user-select:text}`;
  document.head.appendChild(css);

  const pick = Object.assign(document.createElement('input'), { type: 'file', multiple: true, hidden: true, id: 'cineIn', accept: 'video/*,.mp4,.m4v,.mov,.qt,.webm,.mkv,.avi,.divx,.wmv,.asf,.3gp,.3g2,.flv,.f4v,.ts,.mts,.m2ts,.mpg,.mpeg,.mpe,.vob,.ogv,.rm,.rmvb,.dv,.mxf' });
  document.body.appendChild(pick);

  const C = { user: null, items: [], cur: null, v: null, urls: new Map(), prefs: { pos: {}, shuffle: false, repeat: 'off', audio: {} }, sleep: null, since: 0, saved: 0, drag: false };
  const key = () => 'cinema.' + S.user;
  const savePrefs = () => { try { store.set(key(), C.prefs); } catch (e) {} };
  const byId = id => C.items.find(x => x.id === id);
  const urlOf = m => { if (!C.urls.has(m.id)) C.urls.set(m.id, URL.createObjectURL(m.blob)); return C.urls.get(m.id); };
  const VEXT = A.VIDEO_EXT || ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'avi'];
  const isVideo = f => /^video\//.test(f.type) || VEXT.includes((String(f.name).match(/\.([^.]+)$/) || [, ''])[1].toLowerCase());

  async function load(){
    C.user = S.user;
    C.prefs = Object.assign({ pos: {}, shuffle: false, repeat: 'off', audio: {} }, store.get(key()) || {});
    C.items = (await DB.all('media')).filter(m => m.user === S.user && m.cinema && m.blob).sort((a, b) => (a.added || 0) - (b.added || 0));
    checkSound();
  }

  /* ---------- sound check ----------
     A video file is a box holding a picture track and a sound track, and the sound can be stored in many formats. Phones and browsers
     only play some of them: movies often carry Dolby (AC-3 / E-AC-3) or DTS sound, which a computer browser cannot play, so the picture
     runs silently. Wave reads which format a file uses, says so up front, and double-checks while playing. */
  const SOUND = { 'mp4a': ['AAC', 'mp4a.40.2'], 'ac-3': ['Dolby Digital (AC-3)', 'ac-3'], 'ec-3': ['Dolby Digital Plus (E-AC-3)', 'ec-3'], 'dtsc': ['DTS', 'dtsc'], 'dtsh': ['DTS-HD', 'dtsh'], 'dtsl': ['DTS-HD', 'dtsl'], 'dtse': ['DTS Express', 'dtse'],
    'mlpa': ['Dolby TrueHD', 'mlpa'], 'Opus': ['Opus', 'opus'], 'fLaC': ['FLAC', 'flac'], 'alac': ['Apple Lossless', 'alac'], '.mp3': ['MP3', 'mp3'], 'samr': ['AMR', 'samr'], 'sowt': ['PCM', ''], 'twos': ['PCM', ''], 'lpcm': ['PCM', ''] };
  const four = (dv, o) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
  // returns the format code of the first sound track in an MP4/MOV file, 'none' if it has no sound track, '' if it can't tell
  async function audioKind(blob){
    try {
      const size = blob.size, rd = async (o, n) => new DataView(await blob.slice(o, Math.min(size, o + n)).arrayBuffer());
      let off = 0, moov = null;
      for (let g = 0; g < 400 && off + 8 <= size; g++) {
        const h = await rd(off, 16); if (h.byteLength < 8) break;
        let sz = h.getUint32(0), hdr = 8; const type = four(h, 4);
        if (!g && !['ftyp', 'moov', 'mdat', 'free', 'skip', 'wide', 'pnot', 'styp'].includes(type)) return '';
        if (sz === 1) { if (h.byteLength < 16) break; sz = h.getUint32(8) * 4294967296 + h.getUint32(12); hdr = 16; } else if (sz === 0) sz = size - off;
        if (sz < hdr) break;
        if (type === 'moov') { moov = { off, sz }; break; }
        off += sz;
      }
      if (!moov || moov.sz > 96 * 1048576 || moov.off + moov.sz > size) return '';
      const dv = await rd(moov.off, moov.sz);
      const kids = (a, b) => { const out = []; let p = a; for (let g = 0; g < 20000 && p + 8 <= b; g++) { let sz = dv.getUint32(p), hdr = 8; const type = four(dv, p + 4); if (sz === 1) { if (p + 16 > b) break; sz = dv.getUint32(p + 8) * 4294967296 + dv.getUint32(p + 12); hdr = 16; } else if (sz === 0) sz = b - p; if (sz < hdr || p + sz > b) break; out.push({ type, p, hdr, end: p + sz }); p += sz; } return out; };
      const find = (box, t) => kids(box.p + box.hdr, box.end).find(x => x.type === t);
      for (const tr of kids(dv.getUint32(0) === 1 ? 16 : 8, dv.byteLength)) {
        if (tr.type !== 'trak') continue;
        const mdia = find(tr, 'mdia'), hdlr = mdia && find(mdia, 'hdlr'); if (!hdlr || four(dv, hdlr.p + hdlr.hdr + 8) !== 'soun') continue;
        const minf = find(mdia, 'minf'), stbl = minf && find(minf, 'stbl'), stsd = stbl && find(stbl, 'stsd'); if (!stsd || stsd.p + stsd.hdr + 16 > stsd.end) continue;
        return four(dv, stsd.p + stsd.hdr + 12);
      }
      return 'none';
    } catch (e) { return ''; }
  }
  const tester = document.createElement('video');
  // '' = fine or unknown; otherwise a short reason why this device will stay silent
  function soundProblem(code){
    if (!code) return '';
    if (code === 'none') return 'This file has no sound track';
    const k = SOUND[code]; if (!k) return '';
    if (!k[1]) return '';
    return tester.canPlayType(`video/mp4; codecs="${k[1]}"`) || tester.canPlayType(`audio/mp4; codecs="${k[1]}"`) ? '' : k[0] + ' sound';
  }
  const soundOf = m => C.prefs.audio[m.id] ?? m.audio ?? '';
  let checking = false;
  async function checkSound(){
    if (checking) return; checking = true; let dirty = false;
    for (const m of C.items.slice()) { if (C.prefs.audio[m.id] !== undefined || m.audio !== undefined) continue; C.prefs.audio[m.id] = await audioKind(m.blob); dirty = true; }
    checking = false;
    if (dirty) { savePrefs(); if (!C.cur && page.classList.contains('on')) render(); }
  }

  /* length + a still picture for the card (best effort: some phones won't hand over a frame until the video is played) */
  function probe(file){
    return new Promise(res => {
      const v = document.createElement('video'), u = URL.createObjectURL(file), out = { duration: 0, poster: null }; let done = false;
      const fin = () => { if (done) return; done = true; clearTimeout(t); try { v.removeAttribute('src'); v.load(); } catch (e) {} URL.revokeObjectURL(u); res(out); };
      const t = setTimeout(fin, 5000);
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadedmetadata = () => { out.duration = isFinite(v.duration) ? v.duration : 0; try { v.currentTime = Math.min(12, out.duration * .15) || .1; } catch (e) { fin(); } };
      v.onseeked = () => {
        try {
          const w = 480, h = Math.max(1, Math.round(w * ((v.videoHeight / v.videoWidth) || 9 / 16))), c = Object.assign(document.createElement('canvas'), { width: w, height: h });
          c.getContext('2d').drawImage(v, 0, 0, w, h); out.poster = c.toDataURL('image/jpeg', .72);
        } catch (e) {}
        fin();
      };
      v.onerror = fin; v.src = u;
    });
  }
  async function add(files){
    const picked = [...files].filter(isVideo);
    if (!picked.length) { toast("Those aren't video files"); return; }
    const vids = A.prepareFiles ? await A.prepareFiles(picked, 'video') : picked;   // the desktop app makes a playable copy of other formats (AVI, WMV, MKV, Dolby/DTS sound…)
    if (!vids.length) return;
    let n = 0, failed = 0;
    for (const f of vids) {
      toast(`Adding video ${++n} of ${vids.length}…`, 60000);
      const info = await probe(f), audio = await audioKind(f);
      const rec = { id: uid(), user: S.user, cinema: true, audio, title: f.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim() || 'Video', fileName: f.name, type: f.type || '', size: f.size, duration: info.duration, poster: info.poster, added: Date.now() + n, blob: f };
      let ok = false; try { ok = await DB.put('media', rec); } catch (e) {}
      if (ok) { try { const own = await DB.get('media', rec.id); if (own && own.blob instanceof Blob && own.blob.size) rec.blob = own.blob; } catch (e) {} C.items.push(rec); }   // (stored: Wave plays its own copy from here on, not the file the video was added from — that one may be moved or deleted)
      else failed++;
    }
    toast(failed ? `${failed === vids.length ? 'Those videos' : plural(failed, 'video')} couldn't be saved — this device may be out of storage` : `${plural(vids.length, 'video')} added`, 3200);
    render();
  }
  pick.addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length && S.user) add(f); });

  /* ---------- the list ---------- */
  function card(m){
    const pos = C.prefs.pos[m.id] || 0, pct = m.duration > 0 ? Math.min(100, pos / m.duration * 100) : 0;
    return `<div class="cine-card" data-id="${esc(m.id)}">
      <button class="cine-poster" data-c="open" aria-label="Play ${esc(m.title)}" style="${m.poster ? '' : 'background:' + grad(m.title)}">${m.poster ? `<img src="${m.poster}" alt="" draggable="false">` : `<span class="cine-ph">${ic('film', 34)}</span>`}
        ${m.duration > 0 ? `<span class="cine-len">${fmtTime(m.duration)}</span>` : ''}${pct > 1 ? `<i class="cine-prog" style="width:${pct.toFixed(1)}%"></i>` : ''}</button>
      <div class="cine-meta"><div class="t" title="${esc(m.title)}">${esc(m.title)}</div><button data-c="menu" aria-label="More">${ic('dots', 18)}</button></div>${soundProblem(soundOf(m)) ? `<div class="cine-warn">No sound on this device</div>` : ''}
    </div>`;
  }
  function render(){
    if (!S.user) return;
    if (C.user !== S.user) { closePlayer(true); return load().then(render); }
    if (C.cur) return;   // the player is on screen
    const size = C.items.reduce((a, m) => a + (m.size || 0), 0);
    page.innerHTML = `<div class="wr-head"><div><h1 class="page-title">${esc(A.tabName ? A.tabName('cinema') : 'Cinema')}</h1><p class="wr-period">${C.items.length ? plural(C.items.length, 'video') + ' · ' + fmtBytes(size) : 'Your own videos, offline'}</p></div>
      <button class="btn sm primary" data-c="add">${ic('plus', 16)}Add videos</button></div>
      ${C.items.length ? `<div class="cine-grid">${C.items.map(card).join('')}</div>` : `<div class="empty"><div class="big">${ic('film', 30)}</div><b>No videos yet</b>Add MP4 or other video files from this device. They are stored here and play with no internet.</div>`}`;
  }

  /* ---------- the player ---------- */
  const pill = (act, icon, text, on) => `<button class="pill${on ? ' on' : ''}" data-c="${act}">${ic(icon, 14)}<span>${text}</span></button>`;
  function open(id, autoplay = true){
    const m = byId(id); if (!m) return;
    savePos();
    C.cur = id; C.since = Date.now();
    page.innerHTML = `<div class="cine-player">
      <div class="cine-top"><button class="cine-back" data-c="back" aria-label="Back to Cinema">${ic('back', 20)}</button><b>${esc(m.title)}</b></div>
      <div class="cine-stage"><video id="cineVid" playsinline webkit-playsinline preload="metadata" x-webkit-airplay="allow"></video></div>
      <div class="cine-seek"><span data-ct="cur">0:00</span><input type="range" id="cineSeek" min="0" max="1000" value="0" aria-label="Position"><span data-ct="dur">${m.duration > 0 ? fmtTime(m.duration) : '0:00'}</span></div>
      <div class="cine-ctl">
        <button data-c="shuffle" title="Shuffle">${ic('shuffle', 20)}</button>
        <button data-c="prev" title="Previous video">${ic('prev', 22)}</button>
        <button data-c="rew" class="skip" title="Back 10 seconds">−10</button>
        <button data-c="toggle" class="main" title="Play or pause">${ic('play', 26)}</button>
        <button data-c="fwd" class="skip" title="Forward 10 seconds">+10</button>
        <button data-c="next" title="Next video">${ic('next', 22)}</button>
        <button data-c="repeat" title="Repeat">${ic('repeat', 20)}</button>
      </div>
      ${CAN_VOL ? `<div class="cine-vol"><button data-c="mute" title="Mute" aria-label="Mute">${ic('vol', 19)}</button><input type="range" id="cineVol" min="0" max="200" step="5" value="${volOf()}" aria-label="Volume (up to 200%)"><span id="cineVolPct">${volOf()}%</span></div>` : `<p class="cine-volnote">Use your phone's volume buttons to make it louder or quieter.</p>`}
      <div class="cine-extra">${pill('sleep', 'moon', 'Sleep')}${pill('cast', 'cast', 'Stream')}${pill('full', 'expand', 'Full screen')}</div>
      <div id="cineNote"></div>
    </div>`;
    C.heard = false; C.playedMs = 0; C.tick = 0; note(soundProblem(soundOf(m)));
    const v = C.v = $('#cineVid'), want = C.prefs.pos[id] || 0;
    v.addEventListener('loadedmetadata', () => { if (want > 5 && isFinite(v.duration) && want < v.duration - 15) { try { v.currentTime = want; } catch (e) {} } paint(); }, { once: true });
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('play', () => { try { if (Player.isPlaying()) Player.pause(); } catch (e) {} try { if (C.ac && C.ac.state === 'suspended') C.ac.resume(); } catch (e) {} paint(); status(); });
    v.addEventListener('pause', () => { savePos(); paint(); status(); });
    v.addEventListener('ended', onEnded);
    v.addEventListener('error', () => { if (v.getAttribute('src')) toast("This device can't play that video file", 3500); });
    v.addEventListener('click', toggle);
    const seek = $('#cineSeek');
    seek.addEventListener('input', () => { C.drag = true; seek.style.setProperty('--p', seek.value / 10 + '%'); if (isFinite(v.duration)) { v.currentTime = seek.value / 1000 * v.duration; paintTime(); } });
    const vr = $('#cineVol'); if (vr) vr.addEventListener('input', () => { C.prefs.vol = +vr.value; if (v.muted && +vr.value > 0) v.muted = false; savePrefs(); applyVol(); });
    v.addEventListener('volumechange', paintVol);
    applyVol();
    seek.addEventListener('change', () => { C.drag = false; });
    v.src = urlOf(m);
    Bus.video = api; session(m);
    if (autoplay) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
    paint(); $('#content').scrollTop = 0;
  }
  // tell the person plainly when (and why) a video is silent here
  function note(why){
    const box = $('#cineNote'); if (!box) return;
    box.innerHTML = why ? `<div class="cine-note"><b>No sound on this device.</b> ${esc(why)}${why.includes('no sound track') ? '.' : `, and ${window.waveDesktop ? 'the computer app' : isIOS ? 'this phone' : 'this browser'} can't play that format. The picture still plays. To get sound, convert the file so its audio is AAC (the free app HandBrake can do it: pick the audio codec "AAC") and add it again.`}</div>` : '';
  }
  function paintTime(){
    const v = C.v; if (!v) return;
    const cur = page.querySelector('[data-ct=cur]'), dur = page.querySelector('[data-ct=dur]'), seek = $('#cineSeek');
    if (cur) cur.textContent = fmtTime(v.currentTime || 0);
    if (dur && isFinite(v.duration)) dur.textContent = fmtTime(v.duration);
    if (seek && !C.drag && isFinite(v.duration) && v.duration > 0) { const p = v.currentTime / v.duration; seek.value = Math.round(p * 1000); seek.style.setProperty('--p', p * 100 + '%'); }   // the filled line behind the dot
  }
  /* ---------- volume: 0–100% is the normal volume; above 100% the sound is amplified (up to double) ---------- */
  const CAN_VOL = (() => { try { const a = document.createElement('video'); a.volume = .5; return Math.abs(a.volume - .5) < .01; } catch (e) { return false; } })();   // iPhones only allow the side buttons
  const volOf = () => { const x = +C.prefs.vol; return isFinite(x) && C.prefs.vol != null ? Math.max(0, Math.min(200, x)) : 100; };
  function boostFor(v){   // routes this video through an amplifier the first time more than 100% is asked for
    if (v.__gain) return v.__gain;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      C.ac = C.ac || new AC(); const src = C.ac.createMediaElementSource(v), g = C.ac.createGain(); src.connect(g); g.connect(C.ac.destination);
      if (C.ac.state === 'suspended') C.ac.resume().catch(() => {});
      return v.__gain = g;
    } catch (e) { return null; }
  }
  function applyVol(){
    const v = C.v; if (!v || !CAN_VOL) return; const x = Bus.pmute ? 0 : volOf();   // panic mute silences videos too
    const g = x > 100 ? boostFor(v) : v.__gain;
    try { v.volume = Math.min(1, x / 100); if (g) g.gain.value = Math.max(1, x / 100); } catch (e) {}
    paintVol();
  }
  function paintVol(){
    const v = C.v, r = $('#cineVol'), l = $('#cineVolPct'); if (!v || !r) return; const x = volOf(), m = page.querySelector('[data-c=mute]');
    if (document.activeElement !== r) r.value = x; r.style.setProperty('--p', x / 2 + '%');
    if (l) { l.textContent = v.muted ? 'Muted' : x + '%'; l.classList.toggle('boost', x > 100 && !v.muted); }
    if (m) m.innerHTML = ic(v.muted || !x ? 'mute' : 'vol', 19);
  }
  function paint(){
    const v = C.v; if (!v) return;
    const q = s => page.querySelector(s), run = !v.paused && !v.ended;
    const t = q('[data-c=toggle]'); if (t) t.innerHTML = ic(run ? 'pause' : 'play', 26);
    q('[data-c=shuffle]')?.classList.toggle('on', !!C.prefs.shuffle);
    const r = q('[data-c=repeat]'); if (r) { r.classList.toggle('on', C.prefs.repeat !== 'off'); r.classList.toggle('one', C.prefs.repeat === 'one'); r.title = { off: 'Repeat: off', all: 'Repeat: all videos', one: 'Repeat: this video' }[C.prefs.repeat]; }
    const s = q('[data-c=sleep]'); if (s) { s.classList.toggle('on', !!C.sleep); s.querySelector('span').textContent = !C.sleep ? 'Sleep' : C.sleep.end ? 'After this video' : fmtTime(Math.max(0, (C.sleep.at - Date.now()) / 1000)); }
    paintTime();
    try { navigator.mediaSession.playbackState = run ? 'playing' : 'paused'; } catch (e) {}
  }
  function onTime(){
    const v = C.v; if (!v) return;
    paintTime();
    // double-check with the player itself: after a few seconds of running, has it produced any sound data at all?
    const now = Date.now(); if (!v.paused && C.tick && now - C.tick < 1500) C.playedMs += now - C.tick; C.tick = now;
    if (!C.heard && C.playedMs > 3500 && typeof v.webkitAudioDecodedByteCount === 'number') {
      C.heard = true;
      if (v.webkitAudioDecodedByteCount === 0 && !v.muted && !$('#cineNote .cine-note')) { const m = byId(C.cur), code = m && soundOf(m), k = SOUND[code]; note(code === 'none' ? 'This file has no sound track' : k ? k[0] + ' sound' : 'Its sound is stored in a format'); }
    }
    if (Date.now() - C.saved > 4000) { C.saved = Date.now(); savePos(); }
    try { if (isFinite(v.duration) && v.duration > 0) navigator.mediaSession.setPositionState({ duration: v.duration, position: Math.min(v.currentTime, v.duration), playbackRate: v.playbackRate || 1 }); } catch (e) {}
  }
  function savePos(){
    const v = C.v; if (!C.cur || !v || !isFinite(v.currentTime) || !(v.readyState >= 1)) return;
    C.prefs.pos[C.cur] = isFinite(v.duration) && v.currentTime > v.duration - 10 ? 0 : v.currentTime; savePrefs();
  }
  function session(m){
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: m.title, artist: 'Cinema · Wave.mp4', artwork: m.poster ? [{ src: m.poster, sizes: '480x270', type: 'image/jpeg' }] : [] }); } catch (e) {}
  }
  const status = () => { try { Player.presence && Player.presence(); } catch (e) {} };   // Discord status follows the video straight away
  function toggle(){ const v = C.v; if (!v) return; if (v.paused || v.ended) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } else v.pause(); }
  function skip(sec){ const v = C.v; if (!v || !isFinite(v.duration)) return; v.currentTime = Math.max(0, Math.min(v.duration - .2, v.currentTime + sec)); paintTime(); }
  // dir: +1 next, -1 previous. auto = the video finished by itself
  function step(dir, auto){
    const ids = C.items.map(x => x.id), i = ids.indexOf(C.cur); if (i < 0 || !ids.length) return false;
    let j;
    if (C.prefs.shuffle && ids.length > 1 && dir > 0) { do { j = Math.floor(Math.random() * ids.length); } while (j === i); }
    else { j = i + dir; if (j >= ids.length) { if (auto && C.prefs.repeat !== 'all') return false; j = 0; } if (j < 0) j = ids.length - 1; }
    if (ids.length === 1 && !auto) { const v = C.v; if (v) { v.currentTime = 0; } return true; }
    open(ids[j]); return true;
  }
  function onEnded(){
    const v = C.v; if (!v) return;
    C.prefs.pos[C.cur] = 0; savePrefs();
    if (C.sleep && C.sleep.end) { C.sleep = null; paint(); toast('Sleep timer: stopped after this video'); return; }
    if (C.prefs.repeat === 'one') { v.currentTime = 0; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); return; }
    if (!step(1, true)) paint();
  }
  function sleepMenu(){
    const opts = [[0, 'Off'], [15, '15 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1 hour 30 minutes'], [-1, 'When this video ends']];
    const now = C.sleep ? (C.sleep.end ? -1 : C.sleep.min) : 0;
    openModal(`<h3>Sleep timer</h3><p class="sub">Pause the video automatically.</p><div class="cine-opts">${opts.map(([m, l]) => `<button data-sl="${m}" class="${m === now ? 'on' : ''}">${l}</button>`).join('')}</div><div class="m-row"><button class="btn ghost" data-m="close">Close</button></div>`);
    $$('#modal [data-sl]').forEach(b => b.onclick = () => { const m = +b.dataset.sl; C.sleep = m === 0 ? null : m < 0 ? { end: true } : { at: Date.now() + m * 60000, min: m }; closeModal(); paint(); toast(m === 0 ? 'Sleep timer off' : m < 0 ? 'Stops when this video ends' : `Pauses in ${b.textContent}`); });
  }
  setInterval(() => {
    if (!C.sleep || !C.v) return;
    if (C.sleep.at && Date.now() >= C.sleep.at) { C.sleep = null; C.v.pause(); toast('Sleep timer: video paused', 3000); }
    paint();
  }, 1000);
  function full(){
    const v = C.v; if (!v) return;
    try {
      if (isIOS && v.webkitEnterFullscreen) v.webkitEnterFullscreen();
      else if (v.requestFullscreen) { v.controls = true; v.requestFullscreen(); }
      else if (v.webkitRequestFullscreen) { v.controls = true; v.webkitRequestFullscreen(); }
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    } catch (e) {}
  }
  document.addEventListener('fullscreenchange', () => { if (C.v && !document.fullscreenElement) C.v.controls = false; });
  function closePlayer(silent){
    if (!C.cur) return;
    savePos();
    const v = C.v;
    if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} }
    C.cur = null; C.v = null; C.sleep = null; Bus.video = null;
    try { Player.resession(); Player.refresh(); } catch (e) {}
    status();
    if (!silent) render();
  }
  // leaving the Cinema tab (or logging out) stops the video
  function leave(reset){
    closePlayer(true);
    if (reset) { C.urls.forEach(u => URL.revokeObjectURL(u)); C.urls.clear(); C.user = null; C.items = []; page.innerHTML = ''; }
  }
  const api = {
    play(){ const v = C.v; if (v) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } },
    pause(){ if (C.v) C.v.pause(); },
    applyVol(){ applyVol(); if (C.v && !CAN_VOL) C.v.muted = !!Bus.pmute; },
    next(){ step(1); }, prev(){ step(-1); },
    seekTo(d){ if (C.v && d && isFinite(d.seekTime)) C.v.currentTime = d.seekTime; },
    now(){ const m = C.cur && byId(C.cur); return m && C.v && !C.v.paused && !C.v.ended ? { title: m.title, since: C.since } : null; },
    key(e){
      if (!C.v || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || $('#modal').classList.contains('on')) return false;
      if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return false;   // a focused button does its own thing
      if (e.key === ' ' || e.key === 'k') toggle(); else if (e.key === 'ArrowRight') skip(10); else if (e.key === 'ArrowLeft') skip(-10); else if (e.key === 'f') full(); else return false;
      e.preventDefault(); return true;
    }
  };
  Bus.onMusicPlay = () => { if (C.v && !C.v.paused) C.v.pause(); };

  /* ---------- card menu ---------- */
  function menu(id){
    const m = byId(id); if (!m) return;
    openModal(`<h3>${esc(m.title)}</h3><p class="sub">${m.duration > 0 ? fmtTime(m.duration) + ' · ' : ''}${fmtBytes(m.size || 0)}</p><div class="cine-opts"><button data-mn="rename">Rename</button><button data-mn="del" style="color:#ff5a5a">Delete video</button></div><div class="m-row"><button class="btn ghost" data-m="close">Close</button></div>`);
    $('#modal [data-mn=rename]').onclick = () => {
      openModal(`<h3>Rename video</h3><input class="cine-name" id="cineName" maxlength="120" value="${esc(m.title)}"><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="cineSave">Save</button></div>`);
      const save = async () => { const t = $('#cineName').value.trim(); if (!t) return; m.title = t; try { await DB.put('media', m); } catch (e) {} closeModal(); render(); };
      $('#cineSave').onclick = save; $('#cineName').addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
    };
    $('#modal [data-mn=del]').onclick = async () => {
      closeModal();
      if (!await confirmBox('Delete this video?', `"${m.title}" is removed from Wave on this device. The original file in your Files or Photos is not touched.`, 'Delete')) return;
      try { await DB.del('media', m.id); } catch (e) {}
      C.items = C.items.filter(x => x.id !== m.id); delete C.prefs.pos[m.id]; delete C.prefs.audio[m.id]; savePrefs();
      if (C.urls.has(m.id)) { URL.revokeObjectURL(C.urls.get(m.id)); C.urls.delete(m.id); }
      toast('Video deleted'); render();
    };
  }

  page.addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    const id = b.closest('[data-id]')?.dataset.id;
    switch (b.dataset.c) {
      case 'add': pick.click(); break;
      case 'open': open(id); break;
      case 'menu': menu(id); break;
      case 'back': closePlayer(); break;
      case 'toggle': toggle(); break;
      case 'rew': skip(-10); break;
      case 'fwd': skip(10); break;
      case 'next': step(1); break;
      case 'prev': step(-1); break;
      case 'shuffle': C.prefs.shuffle = !C.prefs.shuffle; savePrefs(); paint(); toast(C.prefs.shuffle ? 'Shuffle on' : 'Shuffle off'); break;
      case 'repeat': C.prefs.repeat = { off: 'all', all: 'one', one: 'off' }[C.prefs.repeat] || 'off'; savePrefs(); paint(); toast({ off: 'Repeat off', all: 'Repeat all videos', one: 'Repeat this video' }[C.prefs.repeat]); break;
      case 'sleep': sleepMenu(); break;
      case 'cast': Player.castMenu(C.v); break;
      case 'full': full(); break;
      case 'mute': if (C.v) { C.v.muted = !C.v.muted; paintVol(); } break;
    }
  });
  addEventListener('pagehide', savePos);

  window.WaveCinema = { render, leave, audioKind, soundProblem };
  if (page.classList.contains('on')) render();
})();
