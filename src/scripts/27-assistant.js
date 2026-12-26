/* =====================================================================
   Wave Assistant: say (or type) what you want — “play my most listened song”, “next”, “volume 50”…
   It only knows things Wave can really do. Voice uses the phone's own speech (Android app), Windows' own
   speech recognizer (computer app, works offline), or the browser's.
   ===================================================================== */
/* ----- Wave's own voices (computer app 1.6.9 and newer) -----
   Windows comes with two or three voices that sound alike. These are real, different voices: each is one file the
   computer app fetches from Wave's GitHub page (with a small speech engine the first time) and keeps, so afterwards they
   work with no internet. The speaking itself happens right here, in a background thread — nothing is sent anywhere.
   (Voices: Piper, MIT licence. Speech engine: ONNX Runtime and eSpeak NG.) */
function talkWorker(){
  let B = '', bin = {}, sess = null, cfg = null, cur = '', ready = false;
  const get = async f => bin[f] || (bin[f] = await (await fetch(B + f)).arrayBuffer());
  async function engine(){
    if (ready) return;
    importScripts(B + 'ort.wasm.min.js', B + 'piper_phonemize.js');
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = B;
    await Promise.all([get('piper_phonemize.wasm'), get('piper_phonemize.data')]); ready = true;
  }
  async function voice(id){
    if (cur === id && sess) return;
    if (sess) { try { await sess.release(); } catch (e) {} sess = null; cur = ''; }
    cfg = await (await fetch(B + id + '.onnx.json')).json();
    sess = await ort.InferenceSession.create(B + id + '.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); cur = id;
  }
  async function phonemes(text){   // the sounds of the sentence, as the numbers the voice understands
    let out = [];
    const mod = await createPiperPhonemize({ print: l => { try { out = out.concat(JSON.parse(l).phoneme_ids || []); } catch (e) {} }, printErr: () => {},
      wasmBinary: bin['piper_phonemize.wasm'], getPreloadedPackage: () => bin['piper_phonemize.data'].slice(0), locateFile: f => B + f });
    mod.callMain(['-l', cfg.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
    return out;
  }
  async function say(m){
    await engine(); await voice(m.voice);
    const ids = await phonemes(m.text); if (!ids.length) throw new Error('nothing to say');
    const inf = cfg.inference || {}, feeds = {
      input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new ort.Tensor('float32', Float32Array.from([m.ns ?? inf.noise_scale ?? .667, (inf.length_scale ?? 1) * (m.slow || 1), inf.noise_w ?? .8]), [3]) };
    if (cfg.num_speakers > 1) feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
    const res = await sess.run(feeds), pcm = new Float32Array(res.output.data);
    return { pcm, rate: cfg.audio.sample_rate };
  }
  let chain = Promise.resolve();
  self.onmessage = e => { const m = e.data;
    if (m.t === 'base') { B = m.base; return; }
    chain = chain.then(async () => {
      try {
        if (m.t === 'warm') { await engine(); await voice(m.voice); postMessage({ t: 'ok', n: m.n }); }
        else if (m.t === 'say') { const r = await say(m); postMessage({ t: 'pcm', n: m.n, pcm: r.pcm, rate: r.rate }, [r.pcm.buffer]); }
      } catch (er) { postMessage({ t: 'err', n: m.n, msg: String(er && er.message || er) }); }
    });
  };
}
const Talk = (() => {
  // (a fourth entry tunes a voice: slow = pace, ns = how steady it sounds, gain = loudness)
  const LIST = [['en_GB-jenny_dioco-medium', 'Wave Mommy', 'Soft, calm woman · voice: Jenny (Dioco)', { slow: 1.08, ns: .55, gain: 1.6 }], ['en_US-kristin-medium', 'Kristin', 'American woman'], ['en_US-ljspeech-medium', 'Linda', 'American woman'], ['en_GB-cori-medium', 'Cori', 'English woman'], ['en_GB-alba-medium', 'Alba', 'Scottish woman'],
    ['en_US-joe-medium', 'Joe', 'American man · deep voice'], ['en_US-john-medium', 'John', 'American man'], ['en_US-bryce-medium', 'Bryce', 'American man'], ['en_US-norman-medium', 'Norman', 'American man · deep voice'], ['en_GB-northern_english_male-medium', 'Nathan', 'Northern English man']];
  const SAMPLES = 'https://evillightskin.github.io/Wave/voices/samples/', MB = 63, ENGINE_MB = 30;
  const can = () => !!(DESKTOP && DESKTOP.speech && DESKTOP.api >= 9);
  let st = { engine: false, voices: [], busy: null }, prog = null, w = null, n = 0, wait = {}, au = null, auDone = null, turn = 0, idleT = 0, demo = null;
  const idOf = v => String(v || '').startsWith('wave:') ? String(v).slice(5) : '';
  const ready = id => !!id && st.engine && st.voices.includes(id);
  const cur = () => { const id = idOf(S.settings.assistVoice); return can() && ready(id) ? id : ''; };
  const inSettings = () => !!document.querySelector('.vlist');
  async function refresh(){ if (!can()) return st; try { const r = await DESKTOP.speech.status(); if (r && Array.isArray(r.voices)) { const was = JSON.stringify(st); st = r; if (JSON.stringify(st) !== was && inSettings()) rerenderKeepScroll(); } } catch (e) {} return st; }
  function quit(){ clearTimeout(idleT); if (w) { try { w.terminate(); } catch (e) {} w = null; } for (const k in wait) { const f = wait[k]; delete wait[k]; f({ t: 'err', msg: 'closed' }); } }
  function worker(){
    clearTimeout(idleT); idleT = setTimeout(quit, 6 * 60000);   // after a while without speaking it lets go of the voice (and its memory)
    if (w) return w;
    w = new Worker(URL.createObjectURL(new Blob(['(' + talkWorker + ')()'], { type: 'text/javascript' })));
    w.onmessage = e => { const m = e.data, f = wait[m.n]; if (f) { delete wait[m.n]; f(m); } };
    w.onerror = () => quit();
    w.postMessage({ t: 'base', base: new URL('__voices/', location.href).href });
    return w;
  }
  const ask = (m, ms = 45000) => new Promise(res => { m.n = ++n; const to = setTimeout(() => { delete wait[m.n]; res({ t: 'err', msg: 'timeout' }); }, ms); wait[m.n] = r => { clearTimeout(to); res(r); }; try { worker().postMessage(m); } catch (e) { clearTimeout(to); delete wait[m.n]; res({ t: 'err', msg: 'no worker' }); } });
  const warm = id => { id = id || cur(); return id ? ask({ t: 'warm', voice: id }, 90000) : Promise.resolve(null); };   // (gets the voice ready, so the first answer isn't late)
  const tune = id => (LIST.find(v => v[0] === id) || [])[3] || {};
  function wav(pcm, rate, gain = 1){
    const pad = Math.round(rate * .16), total = pcm.length + pad;   // (a breath of silence after the last word: some devices cut a clip a hair before its end)
    const b = new ArrayBuffer(44 + total * 2), v = new DataView(b), str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + total * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, total * 2, true);
    const fin = Math.min(pcm.length >> 2, Math.round(rate * .006)), fout = Math.min(pcm.length >> 2, Math.round(rate * .05));   // (a few thousandths of a second of fade at each end: no click when it starts or stops)
    for (let i = 0; i < pcm.length; i++) { const edge = i < fin ? i / fin : i >= pcm.length - fout ? (pcm.length - 1 - i) / fout : 1, s = Math.max(-1, Math.min(1, pcm[i] * gain * edge)); v.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true); }
    return new Blob([b], { type: 'audio/wav' });
  }
  function hush(){ if (au) { try { au.pause(); URL.revokeObjectURL(au.src); } catch (e) {} au = null; } const f = auDone; auDone = null; if (f) { try { f(); } catch (e) {} } }
  // says it with a Wave voice. Resolves false when that didn't work (then the device's own voice says it)
  const kept = new Map(), slowOf = rate => 100 / Math.max(50, Math.min(200, rate || 100));
  // (short sentences Wave says often are worked out before they are needed and kept, so there is no wait when the moment comes)
  async function prep(texts, id, rate){ if (!id || !ready(id)) return; for (const text of texts) { const k = id + '|' + slowOf(rate) + '|' + text; if (kept.has(k)) continue; kept.set(k, null); const r = await ask({ t: 'say', voice: id, text, slow: slowOf(rate) * (tune(id).slow || 1), ns: tune(id).ns }); if (r && r.t === 'pcm') kept.set(k, r); else kept.delete(k); if (kept.size > 12) kept.delete(kept.keys().next().value); } }
  async function say(text, id, rate, done){   // (done: called once, when it has finished speaking or won't speak)
    const my = ++turn; hush();
    const fin = () => { const d = done; done = null; if (d) { try { d(); } catch (e) {} } };
    const r = kept.get(id + '|' + slowOf(rate) + '|' + text) || await ask({ t: 'say', voice: id, text, slow: slowOf(rate) * (tune(id).slow || 1), ns: tune(id).ns });
    if (my !== turn) { fin(); return true; }   // (something newer is being said)
    if (!r || r.t !== 'pcm') { fin(); return false; }
    try { const a = new Audio(URL.createObjectURL(wav(r.pcm, r.rate, tune(id).gain || 1))); au = a; auDone = fin; a.onended = () => { if (au === a) hush(); }; await a.play(); let pk = 0; for (let i = 0; i < r.pcm.length; i += 7) { const q = Math.abs(r.pcm[i]); if (q > pk) pk = q; } Talk.last = { id, text, secs: r.pcm.length / r.rate, peak: pk }; return true; } catch (e) { hush(); return false; }
  }
  function stop(){ turn++; hush(); }
  // ▶ on a voice: a short recording of it, so you can hear it before getting it
  function sample(id, btn){
    const same = demo && demo.id === id; if (demo) { try { demo.a.pause(); } catch (e) {} demo.btn && demo.btn.classList.remove('on'); demo = null; } if (same) return;
    stop(); try { speechSynthesis.cancel(); } catch (e) {}
    if (ready(id)) { say('Hi, I’m Wave. Playing your most listened song.', id, S.settings.assistRate || 100); return; }
    const a = new Audio(SAMPLES + id + '.mp3'); demo = { id, a, btn }; btn && btn.classList.add('on');
    const end = () => { if (demo && demo.a === a) { btn && btn.classList.remove('on'); demo = null; } };
    a.onended = end; a.onerror = () => { end(); toast('Couldn’t play that — check your internet'); }; a.play().catch(() => {});
  }
  async function get(id){
    if (!can() || prog) return; prog = { id, got: 0, total: 0 }; if (inSettings()) rerenderKeepScroll();
    let r = null; try { r = await DESKTOP.speech.get(id); } catch (e) {}
    prog = null; await refresh();
    if (r && r.ok && ready(id)) { setSetting('assistVoice', 'wave:' + id); const nm = (LIST.find(v => v[0] === id) || [])[1] || 'The voice'; toast(nm + ' is ready — Wave speaks with it now', 3200, 'assist'); warm(id).then(() => say('Hi, I’m ' + 'Wave. This is how I sound.', id, S.settings.assistRate || 100)); }
    else if (!r || r.why !== 'stopped') toast(r && r.why === 'busy' ? 'Another voice is still being fetched' : 'Couldn’t get that voice — check your internet and try again', 3600);
    if (inSettings()) rerenderKeepScroll();
  }
  function stopGet(){ try { DESKTOP.speech.stop(); } catch (e) {} }
  async function remove(id){
    if (!can()) return; if (idOf(S.settings.assistVoice) === id) { setSetting('assistVoice', ''); stop(); quit(); }
    try { await DESKTOP.speech.remove(id); } catch (e) {} await refresh(); if (inSettings()) rerenderKeepScroll();
  }
  if (DESKTOP && DESKTOP.speech && DESKTOP.speech.onProgress) DESKTOP.speech.onProgress(p => { if (!prog || !p || p.id !== prog.id) return; prog = { id: p.id, got: +p.got || 0, total: +p.total || 0 };
    const c = document.querySelector('.vcard[data-vid="' + p.id + '"]'); if (!c) return; const pc = prog.total ? Math.min(100, Math.round(prog.got / prog.total * 100)) : 0, bar = c.querySelector('[data-vbar]'), lab = c.querySelector('[data-vpc]'); if (bar) bar.style.width = pc + '%'; if (lab) lab.textContent = pc + '%'; });
  return { LIST, MB, ENGINE_MB, can, idOf, ready, cur, refresh, warm, prep, get kept(){ return [...kept.values()].filter(Boolean).length; }, say, stop, sample, get, stopGet, remove, quit, state: () => st, progress: () => prog, get speaking(){ return !!au; }, last: null };
})();
const Assist = (() => {
  let busy = false, wakeOn = false;
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, 'a hundred': 100, 'one hundred': 100, 'an hour': 60, 'half an hour': 30 };
  const num = w => { w = String(w || '').trim(); if (/^\d+$/.test(w)) return +w; if (w in WORDS) return WORDS[w]; const p = w.split(' '); if (p.length === 2 && p[0] in WORDS && p[1] in WORDS) return WORDS[p[0]] + WORDS[p[1]]; return NaN; };
  const score = (q, s) => { q = norm(q); s = norm(s); if (!q || !s) return 0; if (q === s) return 1; if (s.startsWith(q) || q.startsWith(s)) return .9 * Math.min(q.length, s.length) / Math.max(q.length, s.length) + .08;
    if (s.includes(q) || q.includes(s)) return .8 * Math.min(q.length, s.length) / Math.max(q.length, s.length) + .05;
    const qa = q.split(' '), sa = s.split(' '), hit = qa.filter(w => sa.includes(w)).length; return hit / Math.max(qa.length, sa.length) * .75; };
  const songs = () => S.media.filter(m => m.kind !== 'video');
  function findSong(q){ let best = null, b = 0; const by = q.match(/^(.+?) by (.+)$/);
    for (const m of songs()) { const s = by ? (score(by[1], m.title) * .65 + score(by[2], m.artist) * .35) : Math.max(score(q, m.title), score(q, m.title + ' ' + m.artist) * .95, score(q, m.artist + ' ' + m.title) * .95); if (s > b) { b = s; best = m; } }
    return b >= .5 ? best : null; }
  function findPl(q){ let best = null, b = 0; for (const p of S.playlists) { const s = score(q, p.name); if (s > b) { b = s; best = p; } } return b >= .55 ? best : null; }
  function byArtist(q){ const a = songs().filter(m => score(q, m.artist) >= .8); return a.length ? a : null; }
  const mostPlayed = () => jumpBack().sort((a, b) => b.plays - a.plays)[0]?.id || null;
  let lastReply = '', fromVoice = false, pillT = 0;
  // the voices this device has (English ones first)
  const voices = () => { try { return speechSynthesis.getVoices().filter(v => v && v.name).sort((a, b) => (/^en/i.test(b.lang) - /^en/i.test(a.lang)) || a.name.localeCompare(b.name)); } catch (e) { return []; } };
  const voiceOf = () => Talk.idOf(S.settings.assistVoice) ? null : voices().find(v => v.voiceURI === S.settings.assistVoice || v.name === S.settings.assistVoice) || null;
  // while Wave is talking the music stays down, so you can hear the answer
  let talkT = 0;
  function talkEnd(){ clearTimeout(talkT); setTimeout(() => { let sys = false; try { sys = !!speechSynthesis.speaking; } catch (e) {} if (!hearing && !busy && !Talk.speaking && !sys) Player.duck(false); }, 80); }
  function talkStart(){ Player.duck(true); clearTimeout(talkT); talkT = setTimeout(talkEnd, 12000); }
  function ownVoice(text){
    if (!('speechSynthesis' in window)) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text), v = voiceOf();
      if (v) { u.voice = v; u.lang = v.lang; } u.pitch = 1; u.rate = Math.max(.5, Math.min(2, 1.02 * (S.settings.assistRate || 100) / 100)); u.onend = u.onerror = talkEnd; talkStart(); speechSynthesis.speak(u); } catch (e) { talkEnd(); }
  }
  // Wave says it: with the Wave voice you picked, or else with the device's own voice
  const spoken = text => String(text).replace(/[“”"]/g, '').replace(/\s*—\s*/g, ', ').replace(/\b8D\b/g, 'eight D');
  const FIXED = ['I didn’t hear you.', 'Sorry, I didn’t catch that.'];
  function prepFixed(){ try { const id = Talk.cur(); if (id && S.settings.assistTalk !== false) Talk.prep(FIXED.map(spoken), id, S.settings.assistRate || 100); } catch (e) {} }
  function speak(text, force){
    return;   // (build 51: no spoken answers)
    if (!force && S.settings.assistTalk === false) return;
    const say = spoken(text), id = Talk.cur();
    if (!id) { Talk.stop(); return ownVoice(say); }
    try { speechSynthesis.cancel(); } catch (e) {}
    talkStart(); Talk.say(say, id, S.settings.assistRate || 100, talkEnd).then(ok => { if (!ok) ownVoice(say); });
  }
  try { if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => { if ($('#voiceDrop') && !$('#voiceDrop.open')) rerenderKeepScroll(); }); } catch (e) {}
  // the pill at the top: big and moving while Wave is listening, then what it heard and what it did
  const LISTEN_MS = 10000;   // you have ten seconds to say what you want
  function pill(kind, text, ms){
    let el = $('#asPill'); if (!el) { el = document.createElement('div'); el.id = 'asPill'; el.setAttribute('role', 'status'); $('#app').appendChild(el); }
    clearTimeout(pillT); if (!kind) { el.classList.remove('on'); document.body.classList.remove('as-pill'); return; }
    el.dataset.k = kind; document.body.classList.add('as-pill');
    el.innerHTML = kind === 'listening' ? `<span class="ap-ic">${ic('mic', 18)}</span><span class="ap-bars"><i></i><i></i><i></i><i></i><i></i></span><span>${esc(text)}</span>` : `<span class="ap-ic">${ic('mic', 16)}</span><span>${esc(text)}</span>`;
    el.classList.add('on');
    if (ms) pillT = setTimeout(() => { el.classList.remove('on'); document.body.classList.remove('as-pill'); }, ms);
  }
  // two rising notes = "go ahead", two falling = "never mind"
  function chime(down){ try { const A = window.AudioContext || window.webkitAudioContext, c = chime.c || (chime.c = new A()), t0 = c.currentTime + .01; if (c.state === 'suspended') c.resume();
    [[down ? 784 : 880, 0], [down ? 523 : 1320, .11]].forEach(([f, at]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(down ? .09 : .14, t0 + at + .015); g.gain.exponentialRampToValueAtTime(.001, t0 + at + .22); o.connect(g); g.connect(c.destination); o.start(t0 + at); o.stop(t0 + at + .25); });
    chime.n = (chime.n || 0) + 1; } catch (e) {} }
  // Wave is listening for a command right now: a sound, the music goes quiet, and it shows on the screen
  let hearing = false, hearT = 0, armed = false;
  function hearStart(ms){
    hearing = true; clearTimeout(hearT); try { Talk.stop(); speechSynthesis.cancel(); } catch (e) {}
    chime(); Player.duck(true); try { Talk.warm(); } catch (e) {} prepFixed();
    pill('listening', 'Listening… say what you want', ms || LISTEN_MS); paintBtn();
    hearT = setTimeout(() => hearEnd(true), (ms || LISTEN_MS) + 600);   // (the computer app says when the time is up; this is only the fallback — it used to wait 2.5 seconds more)
  }
  function hearEnd(miss){
    const was = hearing; hearing = false; clearTimeout(hearT); Player.duck(false); paintBtn();
    if (miss && was) { if (S.settings.assistTalk !== false && canSpeak()) { pill(null); speak('I didn’t hear you.'); chime(true); } else pill('bad', 'I didn’t hear you — type “Hey Wave” to try again', 3400); }
  }
  const canSpeak = () => false;
  function reply(text, ok = true){
    lastReply = text; const r = $('#asReply'); if (r) { r.hidden = false; r.textContent = text; r.classList.toggle('bad', !ok); if (pendingBtn) { const b = document.createElement('button'), f = pendingBtn[1]; b.type = 'button'; b.className = 'btn sm primary as-go'; b.textContent = pendingBtn[0]; b.onclick = f; r.appendChild(b); } } pendingBtn = null;
    const aloud = fromVoice && S.settings.assistTalk !== false && canSpeak();   // (it says it: no need to also show it)
    if (aloud) pill(null);
    else if ($('#asPill.on')) pill(ok ? 'done' : 'bad', text, 3200);
    else if (!$('#assist.on')) toast(text, 2600, 'assist');
    if (fromVoice) speak(text);
    return ok;
  }
  const playSong = (m, label) => { const have = new Set(songs().map(x => x.id)), pl = (S.playlists || []).find(p => p.user === S.user && (p.songs || []).includes(m.id));   // (it plays from the playlist the song is in, and says so — or from all your songs)
    if (pl) Player.start(pl.songs.filter(id => have.has(id)), { type: 'playlist', id: pl.id }, m.id); else Player.start(songs().map(x => x.id), { type: 'mix', id: 'all', name: 'All your songs' }, m.id); return reply(`${label || 'Playing'} “${m.title}” by ${m.artist}`); };
  const playPl = (p, shuffle) => { if (!p.songs.some(mediaById)) return reply(`“${p.name}” is empty`, false); if (shuffle && !S.settings.shuffle) Player.toggleShuffle(); Player.start(p.songs, { type: 'playlist', id: p.id }); return reply(`${shuffle ? 'Shuffling' : 'Playing'} your playlist “${p.name}”`); };
  const shuffleAll = () => { const ids = songs().map(m => m.id); if (!ids.length) return reply('Add some music first', false); if (!S.settings.shuffle) Player.toggleShuffle(); Player.start(ids, { type: 'mix', id: 'assist', name: 'All your music' }); return reply('Shuffling all your music'); };
  const PAGES = { home: 'home', playlists: 'playlists', playlist: 'playlists', studio: 'studio', editor: 'studio', cinema: 'cinema', videos: 'cinema', community: 'community', friends: 'community', settings: 'settings', usage: 'usage', stats: 'usage' };
  const HEARD = [[/^(paws|pos|pores|pours|paused|pawns|pause s|pauses|applause|paul s|pauls|pawz|porous|boss|pass|parts|pars)\b/, 'pause'], [/^(necks|nex|nexts|text|nest|neck|next one|next 1|necks song)\b/, 'next'], [/^(skit|scip|skipp|skipped|skips|sip|ski|skype)\b/, 'skip'],
    [/^(plate|pray|clay|blay|playing|plays|played|pley|lay|flay)\b/, 'play'], [/^(resumed|resumes|resum|result|reassume|assume|presume)\b/, 'resume'], [/^(shovel|shuffel|shuffles|shuffled|truffle|scuffle|shuttle)\b/, 'shuffle'],
    [/^(moot|newt|mutes|muted|mewt|mute it)$/, 'mute'], [/^(volume app|volume of|volume ap|volume cup|volumes up)$/, 'volume up'], [/^(volume done|volume town|volume dawn|volumes down)$/, 'volume down'], [/^(turn it app|turn it of|turn up)$/, 'turn it up'],
    [/^(lyric|leer ix|lyrics s|lyricks|lear ics|lirics)$/, 'lyrics'], [/^(previews|previous one|precious|preview)$/, 'previous'], [/\b(a d|80|eighty|ate d|eight the|8 the|ad audio|80 audio)$/, '8d'], [/^(lauder|louder louder|loud er|lowder)$/, 'louder'], [/^(quiet er|quite er|quieter quieter|choir)$/, 'quieter'],
    [/^(car mod|card mode|car mood|carmode|cart mode|core mode)$/, 'car mode'], [/^(un pause|on pause|unpaws|and pause)$/, 'unpause'], [/^(stop it|stopped|stops|stop p|top)$/, 'stop']];
  const SIMPLE = ['pause', 'play', 'resume', 'next', 'previous', 'skip', 'shuffle', 'mute', 'unmute', 'louder', 'quieter', 'stop', 'lyrics', 'restart', 'rewind', 'help', 'home', 'volume up', 'volume down', 'car mode', 'sleep timer', 'next song', 'previous song', 'pause the music', 'stop the music', 'play music'];
  const lev = (a, b) => { const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9; let prev = Array.from({ length: n + 1 }, (_, i) => i); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; };
  const mine = q => songs().some(m => norm(m.title) === q) || S.playlists.some(p => norm(p.name) === q);
  function unHear(q){ if (!q || mine(q)) return q; for (const [re, to] of HEARD) if (re.test(q)) { const r = q.replace(re, to).trim(); if (r !== q) return r; } return q; }
  // nothing matched: is it one letter away from a plain command? ("pauze", "nexts", "shuffel")
  const spokenNum = s => { const raw = (rawText.match(/\d+(?:[.,]\d+)?/) || [])[0]; if (raw) return parseFloat(raw.replace(',', '.')); const m = String(s).match(/^(.*?)\s*point\s+(.+)$/); if (m) { const a = m[1] ? num(m[1]) : 0, d = m[2].split(' ').map(w => num(w)).filter(v => isFinite(v) && v < 10).join(''); return isFinite(a) && d ? parseFloat(a + '.' + d) : NaN; } return num(s); };
  const nearCmd = q => { if (q.length < 4 || mine(q)) return ''; let best = '', bd = 9; for (const c of SIMPLE) { const d = lev(q, c); if (d < bd) { bd = d; best = c; } } return bd <= (q.length >= 7 ? 2 : 1) && best !== q ? best : ''; };
  function run(raw, voice, quiet){
    fromVoice = !!voice; rawText = String(raw || '').trim();
    let q = norm(raw).replace(/^(hey|hi|ok|okay|yo) wave\b ?/, '').replace(/^wave\b ?/, '').replace(/^((please|can you|could you|would you|will you|i want you to|i need you to|id like you to|i want to|i wanna|i need to|id like to|lets|go ahead and|just) )+/, '').replace(/( (please|for me|thanks|thank you))+$/, '').replace(/\s+/g, ' ').trim();
    q = unHear(q);
    const q0 = norm(raw).replace(/^(hey|hi|ok|okay|yo) wave\b ?/, '').trim();   // (what was said, before “can you…” and the like were taken off the front)
    if (!q) return quiet ? false : reply('Type what you want — try “play my most listened song”.', false);
    const m = Player.cur();
    let done = false, notFound = ''; const R2 = (re, f) => { if (!done && q.match(re)) { done = true; f(q.match(re)); } };
    R2(/^(help|what can you do|what do you do|commands|what can i say)$/, () => { open(); const h = $('#asHelp'); if (h) h.open = true; reply('Here’s what you can type'); });
    R2(/^(?!(what|whats|which|who|whos|tell me|do you know|name|how)\b).*(\b(most (listened|played)|top|favou?rite|number one)\b.*\b(song|track|tune)\b|\b(song|track) i (listen|play)(ed)? (to )?(the )?most\b)/, () => { const id = mostPlayed(); const s = id && mediaById(id); if (!s) return reply('Play some songs first — then I’ll know your favourite', false); playSong(s, 'Playing your most listened song,'); });
    R2(/^(pause|stop|halt|freeze|hold on|wait|hush|shush|stop playing|quit playing|make it stop|thats enough|enough)( (the|my|this|that|all the|all))?( (music|song|songs|track|tune|playback|player|audio|sound|playing|it|everything))?( (now|right now|for now|for a (sec|second|minute|moment|bit)))?$/, () => { if (!m) return reply('Nothing is playing', false); if (!Player.isPlaying()) return reply('It’s already paused'); Player.pause(); reply('Paused'); });
    R2(/^(stop|pause) (after|at the end of) (this|the) (song|track|one)$|^(stop|pause) when (this|the) song (ends|is over|finishes)$/, () => { if (!m) return reply('Nothing is playing', false); Player.setSleep('song'); reply('I’ll stop when this song ends'); });
    R2(/^(resume|continue|unpause|keep playing|keep going|carry on|go on|play|play music|play the music|play my music|play it|play again|start|start the music|start playing|go|resume (the |my )?(music|song|playback)|continue (the |my )?(music|song|playing)|un pause)$/, () => { if (m) { Player.play(); reply('Playing'); } else shuffleAll(); });
    R2(/^(next|skip|next song|next track|next one|skip this|skip it|skip this song|skip this one|skip song|skip the song|play the next song|play next|play the next one|go to the next song|go next|change the song|another song|different song)$/, () => { if (!m) return reply('Nothing is playing', false); Player.next(); reply('Next song'); });
    R2(/^(previous|back|go back|last song|previous song|previous track|previous one|the one before|play the previous song|play the last song|go to the previous song|go back a song|go back one)$/, () => { if (!m) return reply('Nothing is playing', false); Player.prev(); reply('Previous song'); });
    R2(/^(restart|start over|replay|play it again|restart the song|start the song over|from the start)$/, () => { if (!m) return reply('Nothing is playing', false); Player.seekTo(0); reply('From the start'); });
    R2(/^(volume up|turn it up|louder|turn up the volume|turn the volume up|raise the volume|increase the volume)$/, () => { Player.setVolume(S.settings.volume + 10); reply(`Volume ${S.settings.volume}%`); });
    R2(/^(volume down|turn it down|quieter|softer|turn down the volume|turn the volume down|lower the volume|decrease the volume)$/, () => { Player.setVolume(S.settings.volume - 10); reply(`Volume ${S.settings.volume}%`); });
    R2(/^(max volume|maximum volume|full volume|volume max|volume all the way up)$/, () => { Player.setVolume(100); reply('Volume 100%'); });
    R2(/^(set )?(the )?volume (to |at )?(.+?)( percent| %)?$/, x => { const n = num(x[4]); if (!isFinite(n)) return reply('Type a number, like “volume 50”', false); Player.setVolume(n); reply(`Volume ${S.settings.volume}%`); });
    R2(/^(mute|be quiet|silence|mute it|mute the music)$/, () => { if (S.settings.volume) Player.toggleMute(); reply('Muted'); });
    R2(/^(unmute|sound on|unmute it)$/, () => { if (!S.settings.volume) Player.toggleMute(); reply(`Volume ${S.settings.volume}%`); });
    R2(/^(shuffle|turn on shuffle|shuffle on|turn shuffle on)$/, () => { if (!S.settings.shuffle) Player.toggleShuffle(); reply('Shuffle on'); });
    R2(/^(turn off shuffle|shuffle off|turn shuffle off|stop shuffling|no shuffle)$/, () => { if (S.settings.shuffle) Player.toggleShuffle(); reply('Shuffle off'); });
    R2(/^(shuffle|play) (all|everything|all my music|my music|all my songs|my songs|my library|something|anything|some music|random|random music|a random song)$/, () => shuffleAll());
    R2(/^(repeat (this|the) song|repeat one|loop (this|the) song|repeat it|loop it|on repeat)$/, () => { let n = 0; while (S.settings.repeat !== 'one' && n++ < 3) Player.cycleRepeat(); reply('Repeating this song'); });
    R2(/^(repeat all|repeat on|turn on repeat|repeat the playlist|loop the playlist)$/, () => { let n = 0; while (S.settings.repeat !== 'all' && n++ < 3) Player.cycleRepeat(); reply('Repeat all'); });
    R2(/^(repeat off|turn off repeat|stop repeating|no repeat)$/, () => { let n = 0; while (S.settings.repeat !== 'off' && n++ < 3) Player.cycleRepeat(); reply('Repeat off'); });
    R2(/^(turn )?(on |off )?(8 ?d|eight d)( audio)?( on| off)?$/, x => { const p = fxOwner(); if (!p) return reply('Play something first — then I can turn 8D on', false);
      const want = /off/.test(q) ? false : /on/.test(q) ? true : !(p.fx && p.fx.e8d); if (!!(p.fx && p.fx.e8d) !== want) toggle8D(p); else reply(want ? '8D is already on' : '8D is already off'); });
    R2(/^(like|love|heart|favou?rite|save) (this|it|this song|the song|this one|that)$|^add (this|it|this song) to (my )?(favou?rites|likes|liked songs)$|^i (like|love) this( song| one)?$/, async () => { if (!m) return reply('Nothing is playing', false); if (m.fav) return reply('It’s already in your Favorites'); await Fav.toggle(m.id); reply('Added to your Favorites'); });
    R2(/^(unlike|unheart|unfavou?rite|dislike) (this|it|this song|the song)$|^(remove|take) (this|it|this song) (from|out of) (my )?(favou?rites|likes|liked songs)$/, async () => { if (!m) return reply('Nothing is playing', false); if (!m.fav) return reply('It isn’t in your Favorites'); await Fav.toggle(m.id); reply('Removed from your Favorites'); });
    R2(/^(play|shuffle|put on|start) (my |the )?(favou?rites|liked songs|likes|hearted songs|favou?rite songs)$/, x => { const ids = S.media.filter(s => s.fav && s.kind !== 'video').sort((a, b) => b.fav - a.fav).map(s => s.id); if (!ids.length) return reply('You haven’t given any song a heart yet', false); if (x[1] === 'shuffle' && !S.settings.shuffle) Player.toggleShuffle(); Player.start(ids, { type: 'mix', id: 'favs', name: 'Favorites' }); reply(`Playing your ${plural(ids.length, 'favorite')}`); });
    R2(/^(open |start |turn on |go to |enter |switch to )?(the )?(car|driving|drive) mode( on)?$/, () => { close(); if (Car.open()) reply('Car mode'); else reply('Add some songs first', false); });
    R2(/^(close|exit|leave|stop|turn off|end|quit) (the )?(car|driving|drive) mode$|^(car|driving) mode off$/, () => { Car.close(); reply('Car mode off'); });
    R2(/^(open|go to|show|show me|take me to) (the |my )?(studio|editor|song editor|music editor)( page| tab)?$|^(studio|the studio)$/, () => { if (STUDIO_OFF) return reply('The Studio is switched off for now', false); close(); if (S.settings.tabStudio === false) setSetting('tabStudio', true); setPage('studio'); reply('Opening the Studio'); });
    R2(/^(normal|regular|original|reset( the)?) speed$|^speed (normal|back to normal|reset|off)$|^(reset|normal) (the )?(speed and pitch|pitch and speed)$/, () => { const p = fxOwner(); if (!p) return reply('Play something first', false); p.fx = { ...(p.fx || { reverb: 0, room: 'hall' }), speed: 1, pitch: 0 }; saveFx(p); if (fxLive(p)) { Player.applyAudio(); Player.render(true); } reply('Normal speed'); });
    R2(/^(speed( it)? up|faster|go faster|make it faster|play (it )?faster|slow( it)? down|slower|go slower|make it slower|play (it )?slower)$/, () => { const p = fxOwner(); if (!p) return reply('Play something first', false); const up = /fast|up/.test(q), cur0 = (p.fx && +p.fx.speed) || 1, v = Math.max(.5, Math.min(2, Math.round((cur0 + (up ? .1 : -.1)) * 100) / 100)); p.fx = { ...(p.fx || { reverb: 0, room: 'hall' }), speed: v }; saveFx(p); if (fxLive(p)) { Player.applyAudio(); Player.render(true); } reply(`Speed ${v.toFixed(2).replace(/0$/, '')}×`); });
    R2(/^(set )?(the )?(playback )?speed (to |at )?(.+?)( percent| times| x)?$/, x => { const p = fxOwner(); if (!p) return reply('Play something first', false); let n = spokenNum(x[5]); if (!isFinite(n)) return reply('Type a speed, like “speed 1.25” or “speed 80 percent”', false); if (n > 4) n /= 100; n = Math.max(.5, Math.min(2, Math.round(n * 100) / 100)); p.fx = { ...(p.fx || { reverb: 0, room: 'hall' }), speed: n }; saveFx(p); if (fxLive(p)) { Player.applyAudio(); Player.render(true); } reply(`Speed ${n.toFixed(2).replace(/0$/, '')}×`); });
    R2(/^(open |show |change )?(the )?(speed and pitch|speed pitch|pitch and speed|sound settings)$/, () => { const p = fxOwner(); if (!p) return reply('Play something first', false); close(); openSound(p); reply('Speed and pitch'); });
    R2(/^(go|jump|skip|seek|move) to (the )?(start|beginning|middle|halfway|half way|end)$/, x => { if (!m) return reply('Nothing is playing', false); const d = Player.pos().d || 0, w = x[3]; Player.seekTo(/start|begin/.test(w) ? 0 : /end/.test(w) ? Math.max(0, d - 10) : d / 2); reply(/start|begin/.test(w) ? 'From the start' : /end/.test(w) ? 'Near the end' : 'Halfway'); });
    R2(/^(go|jump|skip|seek|move) to (\d+|[a-z]+)( minutes?| min)?( and)?( (\d+|[a-z ]+?))?( seconds?| sec)?$/, x => { if (!m) return reply('Nothing is playing', false); const a = num(x[2]), b = x[6] ? num(x[6]) : 0; if (!isFinite(a) || !isFinite(b)) { done = false; return; } const t = x[3] || x[6] ? a * 60 + b : a; Player.seekTo(t); reply(`At ${fmtTime(t)}`); });
    R2(/^(whats|what is|what s) (next|up next|coming next|the next song|playing next|after this)$|^what comes next$/, () => { const n = Player.upNext(); reply(n ? `Next is “${n.title}” by ${n.artist}` : 'Nothing is lined up after this', !!n); });
    R2(/^(whats|what is) the volume$|^how loud is it$/, () => reply(`Volume is ${S.settings.volume}%`));
    R2(/^(open|show|expand|go)( the)? (big|full|full screen|large) (player|view|screen)$|^(full ?screen|expand|big player|open the player|now playing)$/, () => { if (!m) return reply('Nothing is playing', false); close(); Player.openBig(); reply('Here it is'); });
    R2(/^(close|hide|shrink|minimi[sz]e)( the)? (big |full |full screen )?(player|view)$/, () => { Player.closeBig(); reply('Closed'); });
    R2(/^(clear|hide|clean)( up)? (the )?(screen|everything|hud)$|^(just )?(show )?(the )?background only$/, () => { close(); Hud.hide(); reply('Screen cleared — press H or tap to bring it back'); });
    R2(/^(show|bring back|unhide) (the )?(screen|everything|hud|buttons)( again| back)?$/, () => { Hud.show(); reply('Back'); });
    R2(/^(find|look for|check for|show)( my| the)? (duplicates?|duplicate songs|doubles)$/, () => { close(); Dupes.open(); reply('Looking for duplicates'); });
    R2(/^(fix|clean|clean up|tidy|tidy up|correct)( up)?( my| the)? (song )?(names|titles|song names|names and artists|artists)$/, () => { close(); const s = Player.src, p = s && s.type === 'playlist' ? plById(s.id) : null; FixNames.open(Tools.songsOf(p), p); reply('Here’s what I’d change'); });
    R2(/^(turn |switch )?(on |off )?(the )?(background|ambient|idle) (sound|sounds|music|noise)( on| off)?$/, () => { const on = /\boff\b/.test(q) ? false : /\bon\b/.test(q) ? true : !S.settings.ambOn; if (on && !S.settings.ambOwnName) { close(); openSetAt('background'); return reply('Choose your sound here first', false); } setSetting('ambOn', on); reply(on ? 'Background sound on — it plays when no music is' : 'Background sound off'); });
    R2(/^(open |show |play )?(me )?(my |the )?(wave )?recap$/, () => { if (!Recap.can()) return reply('Recap isn’t open to everyone yet', false); close(); Recap.open(); reply('Your Recap'); });
    R2(/^(whats|what is|what song is|who is|who sings|whos) (playing|this|this song|on|singing|singing this)?( song| now| right now)?$|^what song is (this|playing)$|^whats this song$/, () => { if (!m) return reply('Nothing is playing right now', false); reply(`This is “${m.title}” by ${m.artist}`); });
    R2(/^((set )?(a )?sleep timer|stop (the music )?in|turn (the music )?off in|sleep in) (for |in )?(.+?)( minutes?| mins?| hours?)?$/, x => { let n = num(x[7]); if (/hour/.test(x[8] || '') || /hour/.test(x[7])) n = (isFinite(n) ? n : 1) * 60; if (!isFinite(n) || n <= 0) return reply('How many minutes? Try “sleep timer 30 minutes”', false); Player.setSleep(n); reply(`The music stops in ${n} minutes`); });
    R2(/^(cancel|stop|turn off|remove) (the )?sleep timer$/, () => { Player.setSleep(0); reply('Sleep timer off'); });
    R2(/^(add|leave|make|write) (a )?note (that )?(says |saying )?(.+)$/, async x => { if (!m) return reply('Play a song to leave a note on it', false); await Notes.add(m, Player.pos().t, x[5]); reply(`Note added at ${fmtTime(Player.pos().t)}`); });
    R2(/^(skip|go|jump|fast) ?(forward|ahead)( by)?( (.+?) seconds?)?$/, x => { if (!m) return reply('Nothing is playing', false); const n = x[5] ? num(x[5]) : 10; Player.seekBy(isFinite(n) ? n : 10); reply(`Forward ${isFinite(n) ? n : 10} seconds`); });
    R2(/^(rewind|go back|jump back|skip back)( by)? (.+?) seconds?$/, x => { if (!m) return reply('Nothing is playing', false); const n = num(x[3]); Player.seekBy(-(isFinite(n) ? n : 10)); reply(`Back ${isFinite(n) ? n : 10} seconds`); });
    R2(/^rewind$/, () => { if (!m) return reply('Nothing is playing', false); Player.seekBy(-10); reply('Back 10 seconds'); });
    R2(/^add (this|it|this song|the song) to (my |the )?(playlist )?(.+?)( playlist)?$/, async x => { if (!m) return reply('Nothing is playing', false); const p = findPl(x[4]); if (!p) return reply(`I couldn’t find a playlist called “${x[4]}”`, false); if (p.songs.includes(m.id)) return reply(`“${m.title}” is already in ${p.name}`); await addToPlaylist(p, [m.id], false); reply(`Added “${m.title}” to ${p.name}`); });
    R2(/^(make|create|new|start) (a |me a )?(new )?playlist (called |named )?(.+)$/, async x => { const name = raw.replace(/^.*?playlist (called |named )?/i, '').trim().slice(0, 60) || x[5]; if (S.playlists.some(p => norm(p.name) === norm(name))) return reply(`You already have a playlist called ${name}`, false); const now = Date.now(), p = { id: uid(), user: S.user, name, icon: null, iconType: '', songs: [], fx: { reverb: 0, room: 'hall' }, pinned: 0, created: now, updated: now }; S.playlists.push(p); await DB.put('playlists', p); try { renderGHome(); if ($('#page-playlists.on')) renderPlaylistsPage(); } catch (e) {} reply(`Made a playlist called ${name}`); });
    R2(/^(switch to|change to|go to|use|turn on|give me|i want)( the)? (o ?g|glass|obsidian|sakura|blood ?moon|blood|red moon|ocean|sea|opal|pearl|phantom|cosmic|i\.? ?n\.? ?k)( (?:theme|look|background|backdrop|bg|wallpaper|style|skin))?$|^(o ?g|glass|obsidian|sakura|blood ?moon|blood|red moon|ocean|sea|opal|pearl|phantom|cosmic|i\.? ?n\.? ?k) (?:theme|look|background|backdrop|bg|wallpaper|style|skin)$|^(?:switch|change|set|put|make|turn)(?: the| my)? (?:theme|look|background|backdrop|bg|wallpaper|style|skin)(?: to| into| as)?(?: the)? (o ?g|glass|obsidian|sakura|blood ?moon|blood|red moon|ocean|sea|opal|pearl|phantom|cosmic|i\.? ?n\.? ?k)(?: (?:theme|look|background|backdrop|bg|wallpaper|style|skin|one))?$/, x => { const t0 = x[3] || x[5] || x[6], t = /blood|red/.test(t0) ? 'blood' : /ocean|sea/.test(t0) ? 'ocean' : /opal|pearl/.test(t0) ? 'opal' : /^o ?g$/.test(t0) ? 'og' : /^i\.? ?n\.? ?k$/.test(t0) ? 'ink' : t0, th = themesNow().find(y => y[0] === t); if (!th) return reply('There is no theme called that here', false); pickTheme(t); if ($('#page-settings.on')) rerenderKeepScroll(); reply(`${th[1]} theme`); });
    R2(/^(make it |let it |start the |turn on (the )?)(snow|rain|stars|hearts)( falling| effect)?$/, x => { const k = x[3]; setSetting('fallFx', k); reply({ snow: 'Let it snow', rain: 'Here comes the rain', stars: 'Stars falling', hearts: 'Hearts falling' }[k]); });
    R2(/^(stop|turn off|no more) (the )?(snow|rain|stars|hearts|falling|falling effect)$/, () => { setSetting('fallFx', hasRows() ? 'none' : 'theme'); reply('Stopped'); });
    R2(/^(what time is it|whats the time|what is the time|tell me the time)$/, () => reply('It’s ' + new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })));
    R2(/^how (many songs|much music) do i have$/, () => reply(`You have ${plural(songs().length, 'song')} and ${plural(S.playlists.length, 'playlist')}`));
    R2(/^how (long|much) (is|time is) left$|^how long is this song$/, () => { if (!m) return reply('Nothing is playing', false); const p = Player.pos(); reply(`${fmtTime(Math.max(0, p.d - p.t))} left of ${fmtTime(p.d)}`); });
    R2(/^(never ?mind|cancel|nothing|close)$/, () => { close(); pill(null); });
    R2(/^(leave|exit|close|stop|end|quit) (the )?(resting|rest|relax|sleep) mode$/, () => { Rest.close(); reply('Back to Wave'); });
    R2(/^((show|open|turn on|put on)( me)?( the)? )?lyrics( on)?$|^(show|what are) the words$/, () => { if (Lyr.show()) reply(Lyr.get(Player.cur()) ? 'Lyrics' : 'No lyrics for this song yet — you can add them here'); else reply('Play a song first', false); });
    R2(/^(hide|close|turn off|no)( the)? lyrics$|^lyrics off$/, () => { Lyr.setTab(false); reply('Lyrics hidden'); });
    R2(/^(add|edit|paste|change|import)( the| some| my)? lyrics$/, () => { if (Player.cur()) { Lyr.edit(Player.cur()); reply('Paste or import the words here'); } else reply('Play a song first', false); });
    R2(/^(?!(what|whats|how|explain|tell me|why|is|does)\b).*\b(resting|rest|relax|relaxing|sleep|chill) mode\b|^(rest|relax|go to sleep)$/, () => { Rest.open(); reply('Resting mode — move the mouse or tap for the music'); });
    R2(/^(open|go to|show|show me|take me to) (the |my )?(home|playlists?|studio|editor|cinema|videos|community|friends|settings|usage|stats)( page| tab)?$/, x => { const p = PAGES[x[3]]; close(); if (p === 'usage') openSetAt('usage'); else setPage(p); reply(`Opening ${x[3]}`); });
    R2(/^(go home|home)$/, () => { close(); setPage('home'); reply('Home'); });
    R2(/^(open |turn on |start )?(the )?widget( mode)?$/, () => { if (!Widget.available) return reply('Widget mode is in the computer app', false); Widget.toggle(); reply('Widget mode'); });
    R2(/^(play )?(the )?wave picks$/, () => { const ids = wavePicks(); if (!ids.length) return reply('Add some songs first', false); Player.start(ids, { type: 'mix', id: 'picks', name: 'Wave picks' }); reply('Playing today’s Wave picks'); });
    R2(/^(play )?jump back in$/, () => { const ids = jumpBack().map(x => x.id); if (!ids.length) return reply('Play some songs first', false); Player.start(ids, { type: 'mix', id: 'jump', name: 'Jump back in' }); reply('Playing the songs you came back to'); });
    R2(/^(play|shuffle|start|put on|open) (my |the )?(playlist )?(.+?)( playlist)?$/, x => {
      const shuffle = x[1] === 'shuffle', name = x[4], isPl = !!(x[3] || x[5]) || x[1] === 'open';
      const p = findPl(name), s = isPl ? null : findSong(name);
      if (p && (isPl || !s || score(name, p.name) >= score(name, s.title))) return x[1] === 'open' ? (close(), S.openPl = p.id, S.setView = false, setPage('playlists'), reply(`Opening “${p.name}”`)) : playPl(p, shuffle);
      if (s) return playSong(s);
      const a = byArtist(name); if (a) { Player.start(a.map(x => x.id), { type: 'mix', id: 'assist', name: a[0].artist }); return reply(`Playing songs by ${a[0].artist}`); }
      done = false; notFound = name; });   // (not a song or playlist: maybe it's a question or a part of Wave — see “understand” below)
    if (!done && !run.again) { const c = nearCmd(q); if (c) { run.again = true; try { return run(c, voice, quiet); } finally { run.again = false; } } }   // (one letter off a plain command: that is what was meant)
    if (!done) { try { done = !!understand(q, q0); } catch (e) { done = false; } }
    if (!done && !quiet) reply(notFound && /^(play|shuffle|put on|start) /.test(q) ? `I couldn’t find “${notFound}” in your music` : 'I’m not sure about that one. I can play your music, change any setting by its name, and answer questions about Wave — type “help” for examples.', false);
    return done;
  }
  /* ----- Things said in your own words (build 46) -----
     When what you said isn't one of the exact commands above, Wave works it out, in this order:
       1. your music and your listening — "how much time is left", "what's next", "how long did I listen today";
       2. any switch, slider, choice or colour in Settings, by its name — "turn on mono audio", "set crossfade to 5",
          "is autoplay on", "make the accent colour red";
       3. any part of Wave, by its name — "open appearance", "where do I change the font";
       4. questions about Wave itself — how it works, the terms, donating, who made it, what it can and can't do. The
          answers are written from the same text as the How it works, Terms and Credits boxes;
       5. a song, playlist or artist it recognises in what you said.
     Everything is worked out here, on your device: Wave doesn't send what you say anywhere, and it only knows Wave and
     your music — it can't look things up on the internet. */
  const LINKS = { donate: 'https://cash.app/$pcxclipz', discord: 'https://discord.gg/nFFr3zE9Dg' };
  let pendingBtn = null;   // a button shown under the answer in the assistant's box
  const visit = url => { try { if (window.WaveAndroid) { const l = document.createElement('a'); l.href = url; l.target = '_blank'; l.rel = 'noopener noreferrer'; document.body.appendChild(l); l.click(); l.remove(); } else window.open(url, '_blank', 'noopener'); } catch (e) {} };   // (on Android a link is the way out to the browser, like the Donate button)
  // a link opens straight away when you asked out loud or said "open…"; otherwise the answer gets a button for it
  const link = (q, url, label) => { if (fromVoice || /^(open|join|take me|go to|launch|bring me|donate|let me donate)\b/.test(q)) visit(url); else pendingBtn = [label, () => visit(url)]; };
  const secsText = s => { s = Math.round(s); const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60); return hh ? plural(hh, 'hour') + (mm ? ' and ' + plural(mm, 'minute') : '') : mm ? plural(mm, 'minute') : s > 0 ? 'less than a minute' : 'no time at all'; };
  const statDays = () => (Stats.data && Stats.data.days) || {};
  function period(q){ const back = n => { const x = new Date(); x.setDate(x.getDate() - n); return dayKey(x); };
    if (/\byesterday\b/.test(q)) return ['yesterday', k => k === back(1)];
    if (/\b(week|7 days|seven days)\b/.test(q)) return ['in the last 7 days', k => k > back(7)];
    if (/\b(month|30 days|thirty days)\b/.test(q)) return ['in the last 30 days', k => k > back(30)];
    if (/\b(year|all time|ever|in total|altogether|overall|so far|in all)\b/.test(q)) return ['in all', () => true];
    return ['today', k => k === dayKey()]; }
  const sumDays = (pick, f) => Object.entries(statDays()).reduce((n, [k, d]) => pick(k) ? n + (+f(d) || 0) : n, 0);
  function topOf(pick, field){ const t = {}, names = {}; for (const [k, d] of Object.entries(statDays())) { if (!pick(k)) continue; const o = d[field] || {}; for (const id in o) { t[id] = (t[id] || 0) + (field === 'artists' ? +o[id] || 0 : +o[id].s || 0); if (o[id] && o[id].t) names[id] = o[id]; } } const e = Object.entries(t).sort((a, b) => b[1] - a[1])[0]; return e ? { id: e[0], secs: e[1], info: names[e[0]] } : null; }
  const playsOf = id => Object.values(statDays()).reduce((n, d) => n + ((d.songs && d.songs[id] && +d.songs[id].p) || 0), 0);
  const COLORS = { red: '#ef4444', blue: '#3b82f6', green: '#22c55e', pink: '#f472b6', purple: '#a855f7', violet: '#8b5cf6', orange: '#fb923c', yellow: '#facc15', gold: '#eab308', white: '#ffffff', black: '#000000', teal: '#14b8a6', cyan: '#22d3ee', gray: '#9ca3af', grey: '#9ca3af', brown: '#92400e', lime: '#84cc16', magenta: '#d946ef', turquoise: '#2dd4bf', navy: '#1e3a8a', maroon: '#7f1d1d' };
  // ---- Settings by name ----
  const ctrlWords = o => norm(String(o.l || '').replace(/&/g, ' and '));
  const ALIAS = [[/^(the )?(community|friends)( tab| page)?$/, 'tabCommunity'], [/^(the )?cinema( tab| page)?$/, 'tabCinema'], [/^(the )?(player bar|bottom player|bottom bar|play bar|mini player bar)$/, 'playerBar'],
    [/^(auto ?play|autoplay next|play next automatically)$/, 'autoplay'], [/^mono( audio| sound| mode)?$/, 'mono'], [/^(all )?notifications?$/, 'notify'], 
    [/^(talk(ing)? back|your voice|speaking|voice replies|voice answers|spoken answers)$/, 'assistTalk'], [/^(the )?bass$/, 'eqBass'], [/^(the )?(treble|highs)$/, 'eqTreble'], [/^(the )?(mids?|middle)$/, 'eqMid'], [/^(the )?cross ?fade$/, 'crossfade'],
    [/^(start(ing)? with (the |my )?(pc|computer|windows)|auto ?start|launch (at|on) start ?up|open (at|on) start ?up|start ?up launch)$/, 'autoStart'], [/^(the )?discord( status| rpc| presence| rich presence)?$/, 'rpcOn'], [/^(the )?(equali[sz]er|eq)( preset)?$/, 'eqPreset'],
    [/^(the )?(playback |song |music )?speed$/, 'speed'], [/^(the )?(falling effect|what falls)$/, 'fallFx'], [/^(the )?(black ?hole)$/, 'bhOn'], [/^(the )?(start ?up|boot|intro) (animation|video)$/, 'bootOn'], [/^(the )?(accent|main|theme) colou?r$/, 'accent'], [/^(the )?background colou?r$/, 'bgColor'], [/^(the )?text colou?r$/, 'textColor'],
    [/^(the )?(date)$/, 'showDate'], [/^(the )?(clock|time)$/, 'showTime'], [/^(the )?seconds$/, 'showSeconds'], [/^(24 hour|twenty four hour|military) (clock|time)$/, 'clock24'], [/^(the )?(fps|frame rate)( counter)?$/, 'showFps'], [/^(the )?(key ?board )?shortcuts?$/, 'keysOn'], [/^(song )?notes$/, 'notesShow'], [/^(the )?(a b|ab)( repeat)?( button)?$/, 'pbAB'], [/^(the )?(interface|text|ui|font) size$/, 'fontScale'], [/^(the )?(corners?|roundness|rounded corners)$/, 'radius'], [/^(the )?blur$/, ['blur', 'panelBlur']], [/^(the )?(smooth (play|pause)|fade)$/, 'smoothPause']];
  const PRI = ['playback', 'appearance', 'pbar', 'notify', 'assistant', 'fall', 'desktop', 'discord', 'keys', 'startup', 'rest', 'notes', 'background', 'performance', 'blackhole'];
  let ctrlAll = false;   // (true while looking for a setting that exists but isn't offered right now)
  function ctrls(){ const out = []; for (const g of (ctrlAll ? UI : visibleUI())) for (const o of g.items) { if (!o || !o.k || !o.l || !['toggle', 'range', 'seg', 'tiles', 'color'].includes(o.t)) continue; if (!ctrlAll) { try { if (o.when && !o.when(S.settings)) continue; } catch (e) { continue; } } out.push({ o, g }); } return out; }
  const hiddenCtrl = name => { ctrlAll = true; let c = null; try { c = findCtrl(name); } catch (e) {} ctrlAll = false; return c; };
  function findCtrl(name, types, min){
    const full = norm(name).replace(/^(the|my|a|an) /, '').trim(); name = full.replace(/ (setting|option|switch|toggle|slider|feature|mode)$/, '').trim(); if (!name) return null;
    const all = ctrls().filter(c => !types || types.includes(c.o.t)), al = ALIAS.find(([re]) => re.test(name)); if (al) { const c = [].concat(al[1]).map(k => all.find(c => c.o.k === k)).find(Boolean); if (c) return c; }
    let best = null, b = 0; for (const c of all) { const w = ctrlWords(c.o), gw = norm(c.g.g); let s = Math.max(score(name, w), score(full, w), score(name, gw + ' ' + w) * .97, score(name, w + ' ' + gw) * .97, score(name, w.replace(/^(show|use|play|keep|turn off|open) (the )?/, '')) * .98);
      s -= Math.max(0, PRI.indexOf(c.g.id)) * .002; if (s > b) { b = s; best = c; } }
    return b >= (min || .56) ? best : null; }
  const ctrlValue = o => { const v = S.settings[o.k]; if (o.t === 'toggle') return v ? 'on' : 'off'; if (o.t === 'range') return v + (o.u || ''); if (o.t === 'seg' || o.t === 'tiles') { const e = (o.opts || []).find(x => String(x[0]) === String(v)); return e ? String(e[1]) : String(v); } return String(v); };
  const ctrlLabel = o => String(o.l).replace(/[“”]/g, '');
  function setCtrl(c, v){ const o = c.o; setSetting(o.k, v); if (o.k === 'lang') { try { Lang.set(v); } catch (e) {} } if ($('#page-settings.on')) { try { rerenderKeepScroll(); } catch (e) {} } if (o.k === 'resume' && !v && S.user) store.del('resume.' + S.user);
    return reply(`${ctrlLabel(o)}: ${ctrlValue(o)}${o.reload ? ' — restart Wave to apply it' : ''}`); }
  function rangeTo(c, word){ const o = c.o, min = +o.min, max = +(typeof o.max === 'number' ? o.max : o.max), cur = +S.settings[o.k] || 0, step = Math.max(+o.step || 1, Math.round((max - min) / 10));
    word = String(word || '').replace(/\b(percent|seconds?|secs?|minutes?|pixels?|px|db|decibels?|times|x)\b/g, '').trim();
    let v = /^(max|maximum|full|highest|all the way( up)?|the most)$/.test(word) ? max : /^(min|minimum|lowest|zero|nothing|none|off|all the way down|the least)$/.test(word) ? min : /^(up|more|higher|increase)$/.test(word) ? cur + step : /^(down|less|lower|decrease)$/.test(word) ? cur - step : /^minus /.test(word) ? -num(word.slice(6)) : num(word);
    if (!isFinite(v)) return reply(`Type a number for ${ctrlLabel(o)} — it goes from ${min} to ${max}`, false);
    if (o.k === 'volume') { Player.setVolume(v); return reply(`Volume ${S.settings.volume}%`); }
    return setCtrl(c, clamp(Math.round(v / (+o.step || 1)) * (+o.step || 1), min, max)); }
  function choiceTo(c, word){ const o = c.o, opts = o.opts || []; let best = null, b = 0; for (const e of opts) { const s = Math.max(score(word, String(e[1])), norm(String(e[0])) === norm(word) ? 1 : 0); if (s > b) { b = s; best = e; } }
    if (!best || b < .5) return reply(`${ctrlLabel(o)} can be ${opts.map(e => String(e[1])).join(', ')}`, false); return setCtrl(c, best[0]); }
  function colorTo(c, word){ const w = norm(word).replace(/ /g, ''), hex = COLORS[w] || (/^#?[0-9a-f]{6}$/.test(String(word).trim().toLowerCase()) ? '#' + String(word).trim().toLowerCase().replace('#', '') : null);
    if (!hex) return reply('Type a colour like red, blue, pink, purple, green, orange, white or black', false); if (c.o.k === 'textColor') setSetting('autoText', false); return setCtrl(c, hex); }
  function settingsTalk(q){
    let x;
    // "turn on X" / "turn X off" / "enable X" / "hide X" …
    if ((x = q.match(/^(?:turn|switch|put) (on|off) (.+)$/)) || (x = q.match(/^(?:turn|switch|put) (.+) (on|off)$/)) && (x = [0, x[2], x[1]]) || (x = q.match(/^(enable|activate|show|use|start using|bring back|unhide) (.+)$/)) && (x = [0, 'on', x[2]]) || (x = q.match(/^(disable|deactivate|hide|stop using|dont use|dont show|get rid of|remove|no more) (.+)$/)) && (x = [0, 'off', x[2]])) {
      const on = x[1] === 'on', c = findCtrl(x[2], ['toggle']);
      if (c) { if (c.o.k === 'assistOn' && !on) return reply('I’ll stay — you can hide my button in Settings → Wave Assistant'), true; setCtrl(c, c.o.k === 'noGlow' ? !on : on); return true; }
      const r = findCtrl(x[2], ['range']); if (r && !on) { rangeTo(r, 'min'); return true; }
      const hid = !r && hiddenCtrl(x[2]); if (hid && hid.o.t === 'toggle') { reply(`${ctrlLabel(hid.o)} isn’t available right now — it depends on the theme or the device you’re using`, false); return true; }
    }
    // "set X to Y" / "change X to Y" / "make X Y" / "X to Y"
    if ((x = q.match(/^(?:set|change|put|switch|make|turn) (.+?) (?:to|at|as|into) (.+)$/)) || (x = q.match(/^(.+?) (?:to|at) (.+)$/)) || (x = q.match(/^(?:set|change|make) (.+?) (max|maximum|min|minimum|higher|lower|more|less|up|down)$/))) {
      const c = findCtrl(x[1]); if (c) { const t = c.o.t; if (t === 'toggle') { const on = /^(on|yes|true|enabled?|show|visible)$/.test(x[2]), off = /^(off|no|false|disabled?|hide|hidden)$/.test(x[2]); if (on || off) { setCtrl(c, on); return true; } } else if (t === 'range') { rangeTo(c, x[2]); return true; } else if (t === 'color') { colorTo(c, x[2]); return true; } else { choiceTo(c, x[2]); return true; } }
    }
    if ((x = q.match(new RegExp('^(?:make|turn|set|change|paint) (.+?) (?:colou?r )?(' + Object.keys(COLORS).join('|') + ')$')))) { const c = findCtrl(x[1], ['color']) || findCtrl(x[1] + ' color', ['color']); if (c) { colorTo(c, x[2]); return true; } }
    // "more bass" / "less blur" / "increase the crossfade" / "bass up"
    if ((x = q.match(/^(more|less|increase|decrease|raise|lower|turn up|turn down|boost|reduce) (.+)$/)) || (x = q.match(/^(.+) (up|down)$/)) && (x = [0, x[2], x[1]])) { const c = findCtrl(x[2], ['range']); if (c && c.o.k !== 'volume') { rangeTo(c, /^(more|increase|raise|turn up|boost|up)$/.test(x[1]) ? 'up' : 'down'); return true; } }
    // "is X on" / "what is X set to" / "whats my X"
    if ((x = q.match(/^is (.+?) (on|off|enabled|disabled|turned on|turned off|showing|hidden)$/)) || (x = q.match(/^(?:what is|whats|what s|how (?:much|high|low|fast|big) is)(?: the| my)? (.+?) (?:set to|set at|at|on)$/))) { const c = findCtrl(x[1]); if (c) { reply(`${ctrlLabel(c.o)} is ${ctrlValue(c.o)}`); return true; } }
    if ((x = q.match(/^(?:what is|whats|what s|how (?:much|high|low|fast|big) is)(?: the| my)? (.+)$/))) { const c = findCtrl(x[1], ['range', 'seg', 'tiles', 'color'], .8); if (c) { if (!/^(what is|whats|what s) (the|my) /.test(q) && wikiTalk(q)) return true; reply(`${ctrlLabel(c.o)} is ${ctrlValue(c.o)}`); return true; } }
    return false;
  }
  // ---- Parts of Wave by name ----
  const AREAS = [[/^(the )?(big view|big player|full ?screen( player)?|now playing( screen)?|expand(ed)? (view|player))$/, () => { if (!Player.cur()) return reply('Play a song first', false); close(); Player.openBig(); reply('Big view'); }],
    [/^(the )?(terms|terms of service|terms and conditions|tos|rules)$/, () => { close(); openTerms(); reply('Here are the Terms'); }], [/^(the )?(how it works|guide|tutorial|instructions|help page)$/, () => { close(); openHow(); reply('Here’s how Wave works'); }], [/^(the )?credits$/, () => { close(); openCredits(); reply('Here are the credits'); }],
    [/^(my )?(profile|my profile page)$/, () => { close(); S.cmView = 'me'; setPage('community'); reply('Your profile'); }], [/^(the )?(notes|song notes|my notes)$/, () => { const s = Player.cur(); if (!s) return reply('Play a song to see its notes', false); close(); Notes.open(s); reply('Notes for this song'); }],
    [/^(the )?(sleep timer)( menu)?$/, () => { close(); Player.sleepMenu(); reply('Sleep timer'); }], [/^(the )?(donate|donation)( page| link| button)?$/, () => { visit(LINKS.donate); reply('Opening Cash App — thank you!'); }], [/^(the )?discord( server| invite| link)?$/, () => { visit(LINKS.discord); reply('Opening the Discord server'); }],
    [/^(the )?(website|site|download page|downloads)$/, () => { visit('https://evillightskin.github.io/Wave/'); reply('Opening the Wave website'); }]];
  function areaTalk(q){
    const x = q.match(/^(?:open|go to|show|show me|take me to|bring up|pull up|launch|see|view|i want to see|where is|where are|where s|wheres|find)(?: the| my)? (.+?)(?: page| tab| settings?| section| screen| menu| options)?$/); if (!x) return false;
    const name = x[1].trim(), a = AREAS.find(([re]) => re.test(name)); if (a) { a[1](); return true; }
    let best = null, b = 0; for (const g of visibleUI()) { const s = Math.max(score(name, g.g), score(name.replace(/ settings?$/, ''), g.g)); if (s > b) { b = s; best = g; } }
    if (best && b >= .6) { close(); openSetAt(best.id); reply(`Settings → ${best.g}`); return true; }
    const c = findCtrl(name); if (c) { close(); openSetAt(c.g.id); reply(`${ctrlLabel(c.o)} is in Settings → ${c.g.g}`); return true; }
    return false;
  }
  // "where/how do I change X" → the place in Settings that has it
  function whereTalk(q){
    const x = q.match(/^(?:where|how) (?:do|can|would|should) (?:i|you|we) (?:change|set|turn (?:on|off)|switch|adjust|edit|pick|choose|find|get to|customi[sz]e|enable|disable|use|hide|show) (?:the |my |a |an )?(.+?)(?: setting| option)?$/) || q.match(/^where (?:is|are|s)(?: the| my)? (.+?)(?: setting| option)s?$/); if (!x) return false;
    if (/^(background|theme|themes|look|font|fonts|language|name|user ?name|password|voice|profile|picture|colou?rs?)$/.test(x[1])) return false;   // (these have a fuller answer further down)
    const c = findCtrl(x[1]); if (!c) return false; close(); openSetAt(c.g.id); reply(`${ctrlLabel(c.o)} is in Settings → ${c.g.g} — it’s ${ctrlValue(c.o)} right now. Or just tell me what to set it to.`); return true;
  }
  // ---- Your music and your listening ----
  let rawText = '';   // what was typed or heard, capitals and all (for names)
  function musicTalk(q){
    const m = Player.cur(), has = re => re.test(q), np = () => reply('Nothing is playing right now', false); let x;
    if (has(/\b(whats|what is|what s|which (song|one) is|what song is|what plays|what comes|what will play|whats coming|what is coming)( up)? next\b|\b(the )?next (song|track|one)\b.*\b(what|which|called|name)\b|^(what|which) (is|s) (the )?next (song|track)$|^next song name$|^(whats|what is) (up )?after this( song)?$/)) { if (!m) return np(), true; const n = Player.upNext(); reply(n ? `Next is “${n.title}” by ${n.artist}` : 'This is the last song — nothing comes after it'), true; return true; }
    if (has(/\bhow (much|long)\b.*\b(left|remain|remaining|to go)\b|\btime (is )?(left|remaining)\b|\bwhen (does|will) (this|the|it)( song| track)? (end|finish|stop)\b|\bhow long (until|till|before) (it|this|the song) (ends|is over|finishes)\b/)) { if (!m) return np(), true; const p = Player.pos(); reply(`${fmtTime(Math.max(0, p.d - p.t))} left — it’s ${fmtTime(p.d)} long`); return true; }
    if (has(/\bhow long is (this|the|that)( song| track| one)?\b|\b(length|duration) of (this|the)( song| track)?\b|^how long is it$/)) { if (!m) return np(), true; reply(`“${m.title}” is ${fmtTime(Player.pos().d)} long`); return true; }
    if (has(/\b(how far|where am i|what (time|minute|part)|how much (of|have i)).*\b(song|track|in|into|through|heard|played)\b|^how far( in| along)?$/) && m) { const p = Player.pos(); reply(`${fmtTime(p.t)} of ${fmtTime(p.d)}`); return true; }
    if (has(/\bhow many times\b.*\b(play|played|listen|listened|heard)\b/)) { const s = (x = q.match(/(?:to|played|heard) (.+)$/)) && !/^(this|it|this song|that|the song)( song)?$/.test(x[1]) ? findSong(x[1].replace(/^(the song |song )/, '')) : m; if (!s) return np(), true; const n = playsOf(s.id); reply(n ? `You’ve played “${s.title}” ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}` : `You haven’t played “${s.title}” all the way yet`); return true; }
    if (has(/\b(what|which|whats|who|whos|who is)\b.*\b(most (listened|played|heard)|top|favou?rite|number one|listen to (the )?most|play (the )?most)\b|\bmy (top|most (played|listened)|favou?rite) (song|track|artist|singer|band)\b/) && !has(/^play\b/)) { const [lab, pick] = period(/\b(today|yesterday|week|month)\b/.test(q) ? q : 'all time');
      if (has(/artist|singer|band|who/)) { const t = topOf(pick, 'artists'); reply(t && t.secs > 0 ? `Your most listened artist ${lab === 'in all' ? '' : lab + ' '}is ${t.id} — ${secsText(t.secs)}`.replace('  ', ' ') : 'Listen to a few songs first — then I’ll know', !!t); return true; }
      if (has(/playlist/)) { const t = topOf(pick, 'pls'), p = t && plById(t.id); reply(p ? `Your most played playlist is “${p.name}” — ${secsText(t.secs)}` : 'Play a playlist for a while first — then I’ll know', !!p); return true; }
      const t = topOf(pick, 'songs'), s = t && mediaById(t.id); reply(s ? `Your most listened song ${lab === 'in all' ? '' : lab + ' '}is “${s.title}” by ${s.artist} — ${secsText(t.secs)}`.replace('  ', ' ') : 'Listen to a few songs first — then I’ll know your favourite', !!s); return true; }
    if (has(/\bhow (long|much|many (hours|minutes))\b.*\b(listen|listened|listening|played|music)\b|\b(listening|play) time\b/)) { const [lab, pick] = period(q), s = sumDays(pick, d => d.listen); reply(`You’ve listened for ${secsText(s)} ${lab}`); return true; }
    if (has(/\bhow (long|much)\b.*\b(used|use|using|on wave|in wave|on the app|in the app|screen time)\b|\bscreen time\b/)) { const [lab, pick] = period(q), s = sumDays(pick, d => d.app); reply(`Wave has been open for ${secsText(s)} ${lab}`); return true; }
    if (has(/\bhow many (songs|tracks)\b.*\b(played|listened|heard)\b.*\b(today|yesterday|week|month)\b|\bhow many (songs|tracks) (did|have) i (play|played|listen|listened|hear|heard)\b/)) { const [lab, pick] = period(q), n = sumDays(pick, d => d.plays); reply(`You’ve played ${plural(n, 'song')} ${lab}`); return true; }
    if (has(/\bstreak\b|\bdays in a row\b|\bhow many days\b.*\b(row|straight|streak|opened|used)\b/)) { const n = dayStreak(); reply(n ? `Your streak is ${plural(n, 'day')} in a row` : 'No streak yet — it starts today'); return true; }
    if ((x = q.match(/\bhow many (?:songs|tracks)\b.*\b(?:by|from|of) (.+?)(?: do i have| are there| have i got)?$/)) && !/^(this|the) (playlist|queue)/.test(x[1])) { const pl = /playlist$/.test(x[1]) || /\bin\b/.test(q) ? findPl(x[1].replace(/ playlist$/, '')) : null; if (pl) { reply(`“${pl.name}” has ${plural(pl.songs.filter(mediaById).length, 'song')}`); return true; } const a = byArtist(x[1]); reply(a ? `You have ${plural(a.length, 'song')} by ${a[0].artist}` : `I couldn’t find any songs by “${x[1]}”`, !!a); return true; }
    if ((x = q.match(/\bhow many (?:songs|tracks)\b.*\b(?:in|on) (?:the |my )?(.+?)(?: playlist)?$/))) { const pl = /^(this|it|this one|here|the current)$/.test(x[1]) ? (Player.src?.type === 'playlist' ? plById(Player.src.id) : S.openPl ? plById(S.openPl) : null) : findPl(x[1]); if (!pl && /^(this|it|this one|here|the current)$/.test(x[1])) { reply('You’re not playing a playlist right now', false); return true; } if (pl) { const ids = pl.songs.filter(mediaById), secs = ids.reduce((n, id) => n + (mediaById(id).duration || 0), 0); reply(`“${pl.name}” has ${plural(ids.length, 'song')}${secs ? ' — ' + secsText(secs) + ' of music' : ''}`); return true; } }
    if (has(/\bhow many (songs|tracks|music)\b|\bhow much music\b|\bhow big is my library\b/)) { const all = songs(), secs = all.reduce((n, s) => n + (s.duration || 0), 0); reply(`You have ${plural(all.length, 'song')} in ${plural(S.playlists.length, 'playlist')}${secs ? ' — ' + secsText(secs) + ' of music' : ''}`); return true; }
    if (has(/\bhow many playlists\b/)) { reply(`You have ${plural(S.playlists.length, 'playlist')}`); return true; }
    if (has(/\bhow many (videos|movies|films)\b/)) { const n = S.media.filter(v => v.kind === 'video').length; reply(`You have ${plural(n, 'video')}`); return true; }
    if (has(/\b(what|which|whats) playlists\b|\b(list|name|tell me) (my |all my |the )?playlists\b|^my playlists$/)) { const n = S.playlists.map(p => p.name); reply(n.length ? `Your playlists: ${n.slice(0, 8).join(', ')}${n.length > 8 ? ` and ${n.length - 8} more` : ''}` : 'You don’t have any playlists yet — type “make a playlist called …”', !!n.length); return true; }
    if (has(/\b(what|which|whats) playlist\b|\bplaying from\b|\bwhere is this (song )?(playing )?from\b/)) { if (!m) return np(), true; reply(`This is playing from ${Player.src?.type === 'playlist' ? 'your playlist “' + Player.srcName() + '”' : Player.srcName() || 'your music'}`); return true; }
    if (has(/\b(what|which) (artist|band|singer)\b|^who is (it|this|that)$/) || has(/\b(who|whos)\b/) && !has(/\b(wave|you|your|app|nightmare|i|my|me)\b/) && has(/\b(sing|sings|singing|sang|artist|made|wrote|this|that|it|playing|by|plays)\b/)) { if (!m) return np(), true; reply(`This is ${m.artist} — “${m.title}”`); return true; }
    if (has(/^(what|whats|which)( is| s)?( this| the| that)? (song|track|tune|music)( is)?( this| that| it| playing| on| called)*( now| right now)?$|\bwhat (am i|are we|is it|s it) (listening to|hearing|playing)\b|\b(name|title) of (this|the|that) (song|track|tune)\b|^(whats|what is|what s) (this|that|playing|on)( called| song| now| right now)*$|^(song name|name this song|name that song|what is this called|whats this called)$/) && (m || !has(/^(whats|what is|what s) (this|that)$/))) { if (!m) return np(), true; reply(`This is “${m.title}” by ${m.artist}${Player.isPlaying() ? '' : ' — paused'}`); return true; }
    if (has(/\b(is (it|the music|the song|anything|something|music) (playing|paused|on)|are you playing|is anything on)\b/)) { reply(m ? (Player.isPlaying() ? `Yes — “${m.title}” by ${m.artist}` : `“${m.title}” is paused`) : 'Nothing is playing right now'); return true; }
    if (has(/\b(whats|what is|what s|how (loud|high|low) is|tell me) (the |my )?volume\b|^how loud( is it)?$|^volume$/)) { reply(PHONE_VOLUME ? 'Volume follows your phone’s buttons here' : `Volume is at ${S.settings.volume}%${m && m.vol > 0 ? ` — and this song is set to ${m.vol}% of that` : ''}`); return true; }
    if (has(/\bis (it on |the )?shuffle\b|\bshuffle (on|off)\?*$|^am i (on|in) shuffle$|\bis it shuffl/)) { reply(`Shuffle is ${S.settings.shuffle ? 'on' : 'off'}`); return true; }
    if (has(/\bis (it on |the )?repeat\b|^am i (on|in) repeat$|\bis (it|this) (looping|repeating)\b/)) { const ab = Player.ab; reply(ab && ab.b != null ? `A-B repeat is on, from ${fmtTime(ab.a)} to ${fmtTime(ab.b)}` : `Repeat is ${S.settings.repeat === 'one' ? 'on for this song' : S.settings.repeat === 'all' ? 'on for the whole playlist' : 'off'}`); return true; }
    if (has(/\bis (8 ?d|eight d)( audio)? on\b/)) { reply(`8D is ${Player.is8D() ? 'on' : 'off'}`); return true; }
    if (has(/\bis (the |a |my )?sleep timer (on|set|running|going|active)\b|\bsleep timer\b.*\b(left|remaining|status)\b|\bhow (long|much)\b.*\bsleep timer\b|\bwhen (does|will) the (music|sleep timer) (stop|end|go off)\b|\bis there a sleep timer\b/)) { const l = Player.sleepLeft; reply(l < 0 ? 'The music stops when this song ends' : l > 0 ? `The music stops in ${secsText(l / 1000)}` : 'No sleep timer is set — type “sleep timer 30 minutes”'); return true; }
    if (!PHONE_VOLUME && (x = q.match(/\b(louder|turn (?:it|that|this|the (?:music|volume|sound|song)) up|(?:volume|sound|music) up|crank it|pump it up|raise (?:it|the volume)|too quiet|cant hear (?:it|the music|anything)|quieter|softer|turn (?:it|that|this|the (?:music|volume|sound|song)) down|(?:volume|sound|music) down|too loud|lower (?:it|the volume)|not so loud|keep it down)\b/))) {
      const up = /louder|up|crank|pump|raise|too quiet|cant hear/.test(x[1]), step = (/\b(a bit|a little|slightly|a tad|a touch|just a)\b/.test(q) ? 5 : /\b(a lot|way|much|really)\b/.test(q) ? 20 : 10) * (up ? 1 : -1);
      const v0 = S.settings.volume; Player.setVolume(up ? Math.max(v0, Math.min(100, v0 + step)) : Math.max(0, v0 + step)); reply(up && v0 >= 100 ? `Volume is at ${S.settings.volume}% — type a number to go higher, like “volume 120”` : `Volume ${S.settings.volume}%`); return true; }   // (“louder” stops at 100%; past that you ask for it by number)
    // editing the song that is on
    if ((x = q.match(/^(?:rename|call|name) (?:this|the|that)(?: song| track| one)? (?:to |as )?(.+)$/)) || (x = q.match(/^(?:change|set) (?:this|the|that) (?:songs?|tracks?) (?:name|title) to (.+)$/))) { if (!m) return np(), true; const name = (rawText.match(/\b(?:to|as)\s+(.+)$/i) || [0, x[1]])[1].trim().slice(0, 120); if (!name) return false; m.title = name; DB.put('media', m); try { renderQueue(); if ($('#page-playlists').classList.contains('on')) renderPlaylistsPage(); Player.render(true); } catch (e) {} reply(`This song is now called “${name}”`); return true; }
    if ((x = q.match(/^(?:change|set) (?:this|the|that) (?:songs?|tracks?)? ?artist to (.+)$/)) || (x = q.match(/^(?:this|the) (?:song|track) is by (.+)$/))) { if (!m) return np(), true; const name = (rawText.match(/\b(?:to|by)\s+(.+)$/i) || [0, x[1]])[1].trim().slice(0, 120); m.artist = name; DB.put('media', m); try { renderQueue(); if ($('#page-playlists').classList.contains('on')) renderPlaylistsPage(); Player.render(true); } catch (e) {} reply(`“${m.title}” is now by ${name}`); return true; }
    if (has(/^(edit|change|fix) (this|the|that) (song|track)$|^(rename|edit) (this|it|this song|the song)$|^(change|set) (this|the) (songs?|tracks?) (picture|cover|art|artwork|image)$|^trim (this|the|that) (song|track)$/)) { if (!m) return np(), true; close(); openEditSong(m); reply('Here’s the song’s editor — name, artist, picture, lyrics and Trim'); return true; }
    // A-B repeat
    if (has(/^(start |turn on |set |do )?(an? )?(a b|ab|a to b)( repeat| loop)?$|^(repeat|loop) (this|a|one|that) (part|bit|section)$|^(mark|set|start) (point )?a$|^(start|begin) (the )?(loop|part) here$/)) { if (!m) return np(), true; const a = Player.ab; if (a && a.b != null) { reply(`Already repeating ${fmtTime(a.a)} to ${fmtTime(a.b)} — type “stop A-B repeat” to end it`); return true; } Player.abPress(); const n = Player.ab; reply(n && n.b != null ? `Repeating ${fmtTime(n.a)} to ${fmtTime(n.b)}` : n ? `A is at ${fmtTime(n.a)} — type “set B” where the part should end` : 'Let the song play a little further, then type it again', !!n); return true; }
    if (has(/^(mark|set) (point )?b$|^(end|stop) (the )?(loop|part) here$/)) { if (!m) return np(), true; const a = Player.ab; if (!a) { reply('Type “set A” first, where the part should start', false); return true; } if (a.b == null) Player.abPress(); const n = Player.ab; reply(n && n.b != null ? `Repeating ${fmtTime(n.a)} to ${fmtTime(n.b)}` : 'That’s too short — let it play a little further, then type “set B”', !!(n && n.b != null)); return true; }
    if (has(/^(stop|end|turn off|cancel|clear|no more) (the )?(a b|ab|a to b|loop|part)( repeat| loop)?$|^(a b|ab)( repeat)? off$/)) { const a = Player.ab; if (a) { Player.abClear(); reply('A-B repeat off'); } else reply('A-B repeat isn’t on'); return true; }
    if (has(/^(close|leave|exit|hide|minimi[sz]e) (the )?(big view|big player|full ?screen|now playing)$/)) { Player.closeBig(); reply('Closed'); return true; }
    if (has(/\b(what time is it|whats the time|what is the time|tell me the time|current time|time is it|what day is it|what day is today|whats the date|what is the date|todays date|what date is it|what is today)\b/)) { const d = new Date(); reply(has(/day|date/) ? 'It’s ' + d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : 'It’s ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })); return true; }
    return false;
  }
  // ---- Questions about Wave itself ----
  const KB = [
    [/\bdonat|\bsupport (you|wave|the (app|dev|developer|creator)|nightmare)\b|\bcash ?app\b|\b(give|send) (you |him |them )?money\b|\b(tip|pay) (you|the|wave)\b|\bis (wave|it|this|the app)( mp4)? free\b|\b(does|do) (wave|it|i|you)\b.*\b(cost|pay|price|charge)\b|\bhow much (does|is) (wave|it|this)\b|\bpremium\b|\bsubscription\b/,
      q => { link(q, LINKS.donate, 'Open Cash App'); return 'Wave is free. If you want to support it, you can donate through Cash App to $pcxclipz — the Donate button at the top of Home. Donations are gifts: they don’t unlock anything and can’t be refunded.'; }],
    [/\b(terms|conditions|tos|agreement|legal|policy|policies)\b|\bwhat (did|do) i agree\b|\b(the|any|what are the) rules\b|\bam i allowed\b|\bis (it|this|wave) legal\b|\bcopyright\b/,
      () => { close(); openTerms(); return 'In short: Wave only plays files you add, and you’re responsible for having the right to them. Your music stays on your device — only your account and the profile you choose to show are kept on Wave’s server. Wave comes as it is, with no warranty. I’ve opened the full Terms.'; }],
    [/\b(privacy|private|my data|personal (data|info)|collect|tracking|track me|spy|listening to me|recording me|sell my)\b|\bwhere (is|are|does) (my |the )?(music|songs|files|data|stuff)\b.*\b(stored|kept|saved|go|live)\b|\bdo you (upload|send|share|store|keep|save|see)\b|\bis (my (music|data)|it) (safe|uploaded|private|secure)\b|\bcan (anyone|people|others) see\b/,
      () => 'Your music, playlists, settings and listening numbers stay on this device — nothing is uploaded. Only your account and the profile you choose to show are kept on Wave’s server, so friends can find you. What you type to me is worked out on this device too.'],
    [/\bwho (made|created|built|developed|designed|is behind|owns|wrote|coded|programmed)\b|\bwho s the (dev|developer|creator|owner)\b|\bwho is the (dev|developer|creator|owner)\b|\bcredits?\b|\bwho is nightmare\b|\b(the )?testers?\b/,
      q => { if (!fromVoice) { close(); openCredits(); } return 'Wave was made by Nightmare — lightskinsuicide on Discord. The app testers are Siah Wonger and Yadiel Rodriguez.'; }],
    [/\bdiscord (status|rpc|presence|activity|profile)\b|\brich presence\b|\b(show|display|put)\b.*\bon (my )?discord\b/,
      () => window.WaveAndroid ? 'The Discord status is part of the computer app — phones can’t show it.' : (close(), openSetAt('discord'), 'In the computer app, Wave shows the song you’re playing on your Discord profile while Discord is open. I’ve opened Settings → Discord RPC, where you can switch it on or off.')],
    [/\bdiscord\b|\b(get|need|want|find) (some )?(help|support)\b|\bcontact\b|\breport (a |an |this )?(bug|problem|issue|error)\b|\b(send|give) feedback\b|\bsuggest(ion)?s?\b|\b(talk|speak) to (someone|somebody|a person|the dev|the developer|nightmare)\b|\bcustomer (service|support)\b/,
      q => { link(q, LINKS.discord, 'Join the Discord server'); return 'The Wave Discord server is the place for help, problems and ideas — Nightmare reads it.'; }],
    [/\b(offline|internet|wi ?fi|mobile data|connection|online)\b|\bwithout (data|signal|service)\b|\bairplane mode\b/,
      () => 'Yes — Wave works with no internet. Your music is stored on this device and plays anywhere. Only the Community tab, checking for updates and fetching a new voice for me use the internet.'],
    [/\bhow (do|can|would) (i|you|we) (add|put|move|get)\b.*\b(to|in|into|on) (a |my |the )?playlist\b/, () => 'Press the + on a song in the Queue and pick the playlist. While a song is playing you can also tell me “add this to” and the playlist’s name.'],
    [/\bhow (do|can|would|should) (i|you|we) (add|upload|import|get|put|load|bring)\b.*\b(music|songs?|files?|tracks?|mp3s?|albums?|folders?)\b|^(add|upload|import) (some |my |more )?(music|songs|files|tracks)$|\bwhere (do|can) i (add|upload|import|put)\b/,
      () => { close(); setPage('home'); return 'On Home, press Add files and pick songs or a whole folder — any audio or video file works. They wait in the Queue until you add them to a playlist.'; }],
    [/\bhow (do|can|would) (i|you|we) (make|create|start|build|add) (a |an |my |my own |new |a new )*playlist\b/, () => 'Go to Playlists and press New playlist — or just tell me: “make a playlist called Road trip”.'],
    [/\bhow (do|can|would) (i|you|we) (delete|remove|get rid of|erase)\b.*\b(song|track|playlist|music|video)s?\b|^(delete|remove|erase|get rid of|trash|bin)\b.*\b(song|track|playlist|music|video|it|this|that)s?\b/, () => 'Open the playlist: the × next to a song takes that song out, and the bin at the top deletes the whole playlist. I don’t delete things for you — it can’t be undone.'],
    [/^(?!.*\b(profile|avatar|pfp|banner|my picture|my name|user ?name)\b).*(\bhow (do|can|would) (i|you|we) (rename|edit|change)\b.*\b(song|track|title|artist|cover|picture|name of)\b|\b(song|album) (cover|picture|art|artwork)\b)/, () => 'Press the pencil next to a song: you can change its name, artist and picture, add its lyrics, and trim it.'],
    [/\b(what|which) (kind of |type of |types of |sort of )?(file ?types?|formats?|files)\b|\b(does|can) (it|wave|you) (play|open|support|read)\b.*\b(mp3|mp4|flac|wav|m4a|ogg|aac|opus|wma|mov|mkv|webm|videos?)\b|\bsupported (files|formats)\b/,
      () => 'Any audio or video file this device can play — MP3, M4A, WAV, FLAC, OGG, AAC, MP4, WebM and more. In playlists a video plays as sound; in Cinema it plays with its picture.'],
    [/\b(back ?up|export|restore|transfer)\b|\bmove (my |all my )?(music|songs|playlists|stuff|data)\b|\b(new|another|different|other) (phone|computer|pc|device|laptop)\b|\bsave (my|all my) (music|data|playlists|stuff)\b|\b(share|send) (a |my )?playlist\b/,
      () => { close(); openSetAt('backup'); return 'Settings → Backup & sharing saves everything — or one playlist — in a file you can open on another device. I’ve opened it.'; }],
    [/\b(delete|remove|erase|wipe|close|deactivate) (my )?(account|profile)\b|\b(reset|wipe|erase|clear|delete) (wave|everything|all|my data|all my data|the app|settings|all settings)\b|\bfactory reset\b|\bstart (all )?over\b|\bstart from scratch\b/,
      () => { close(); openSetAt('reset'); return 'That’s in Settings → Reset. I’ve opened it, but I won’t press those buttons for you — they can’t be undone.'; }],
    [/\b(log|sign) ?(out|off)\b|\b(switch|change) (account|user)s?\b|\bdifferent account\b/, () => { close(); openSetAt('account'); return 'Log out is at the top of Home and in Settings → Account, which I’ve opened. Your music stays on this device.'; }],
    [/\b(change|reset|forgot|forgotten|new|lost) (my )?(password|pass)\b|\brecovery e ?mail\b|\b(add|change|set) (my |an |a )?e ?mail\b/, () => { close(); openSetAt('account'); return 'Password and recovery email are in Settings → Account, which I’ve opened. If you’re locked out, “Forgot password” on the sign-in screen sends a link to your recovery email.'; }],
    [/\b(change|edit|set|update) (my )?(user ?name|name|display name|nickname)\b|\bwhat can my name be\b/, () => { close(); openSetAt('account'); return 'Your name is changed in Settings → Account — 3 to 20 letters, numbers or underscores. I’ve opened it.'; }],
    [/\b(profile|avatar|pfp|banner|bio)\b|\bprofile (picture|pic|photo)\b|\bmy picture\b/, () => { close(); S.cmView = 'me'; setPage('community'); return 'Your profile — picture, banner, colours, bio and favourites — is edited on the Community page. I’ve opened it.'; }],
    [/\bwhat (is|s) my (user ?name|name|account)\b|\bwho am i\b|\bwhat am i called\b|\bwhats my (user ?name|name)\b|\bwhich account\b|\bam i (logged|signed) in\b/, () => { const a = curAcc(); return a && !a.guest && a.name ? `You’re signed in as ${a.name}` : a && a.name ? `You’re using Wave as ${a.name}` : 'You’re using Wave as a guest'; }],
    [/\bwhen did i (join|sign up|start|make my account|create my account)\b|\bhow long have i (been|had|used)\b.*\b(member|account|wave|here)\b|\bmember since\b/, () => { const a = curAcc(); let l = ''; try { l = a ? joinedLine(a) : ''; } catch (e) {} return l || 'I can’t tell — guests don’t have a join date'; }],
    [/\b(what|which|how many) themes?\b|\b(change|switch|pick|choose|different|another|new)\b.*\b(theme|look|style|skin)\b|\bhow (do|can) i (change|make)\b.*\b(look|colou?rs?|theme)\b|\bdark mode\b|\blight mode\b/,
      () => { close(); openSetAt('themes'); const n = themesNow().map(t => t[1]), w = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n.length] || n.length; return `There are ${w} themes: ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}. Tell me “blood moon theme”, or pick one in Settings → Themes, which I’ve opened. Colours, font and background are in Appearance, and work in every theme.`; }],
    [/\b(background|wallpaper)\b.*\b(picture|image|photo|video|change|set|custom|own)\b|\b(change|set|custom|own)\b.*\b(background|wallpaper)\b/, () => { close(); openSetAt('background'); return 'Settings → Background lets you use your own picture or video behind Wave, and darken or blur it. I’ve opened it.'; }],
    [/\b(font|fonts|typeface|lettering)\b/, () => { close(); openSetAt('appearance'); return 'Fonts are in Settings → Appearance, which I’ve opened — there are a lot to pick from.'; }],
    [/\b(language|languages|translate|translation|spanish|french|german|portuguese|italian|japanese|korean|chinese|russian|hindi|espanol|english)\b/,
      q => { const NAMES = { english: 'en', spanish: 'es', espanol: 'es', french: 'fr', portuguese: 'pt', german: 'de', italian: 'it', dutch: 'nl', polish: 'pl', turkish: 'tr', romanian: 'ro', swedish: 'sv', russian: 'ru', ukrainian: 'uk', indonesian: 'id', vietnamese: 'vi', filipino: 'fil', tagalog: 'fil', japanese: 'ja', korean: 'ko', chinese: 'zh', hindi: 'hi' };
        const w = Object.keys(NAMES).find(n => new RegExp('\\b' + n + '\\b').test(q)); if (w && /\b(change|switch|set|use|put|make|speak|in|to)\b/.test(q)) { const c = NAMES[w]; setSetting('lang', c); try { Lang.set(c); } catch (e) {} if ($('#page-settings.on')) { try { rerenderKeepScroll(); } catch (e) {} } return `Wave is now in ${(LANGS.find(l => l[0] === c) || [0, w])[1]}. Song names and what you type are never changed.`; }
        close(); openSetAt('appearance'); return `Wave’s buttons and menus come in ${LANGS.length} languages — Settings → Appearance → Language, or tell me “change the language to Spanish”. I only understand English myself.`; }],
    [/\bwhat version\b|\bwhich version\b|\bversion (number|of wave)\b|\bbuild( number)?\b|\bwhat release\b|\bwave version\b|\bam i up to date\b/, () => `This is Wave Release ${RELEASE}${DESKTOP ? ` — computer app ${PC_VERSION}` : window.WaveAndroid ? ' — the Android app' : ''}. Type “check for updates” to look for a newer one.`],
    [/\b(check|look|search|any|is there|get|install|download)\b.*\bupdates?\b|\bupdate (wave|the app|it|now)\b|\bnew(er)? version\b|\bwhats new\b|\blatest version\b/, () => { close(); openSetAt('about'); setTimeout(() => { try { checkUpdates(); } catch (e) {} }, 400); return 'Checking for updates — it’s in Settings → About.'; }],
    [/\b(download|find|get|search for|look up|buy)\b.*\b(songs?|music|albums?|tracks?)\b|\b(spotify|youtube|apple music|soundcloud|deezer|tidal|pandora)\b|\bstream(ing)? (music|songs)\b|\bwhere (do|can) i get (music|songs)\b/, () => 'Wave doesn’t download or stream music — it plays the files you already have on this device. Add them on Home with Add files.'],
    [/\b(iphone|ios|ipad|apple|android|samsung|phone|mobile|tablet|mac|macbook|windows|linux|chromebook|chrome ?os|pc|computer|laptop|desktop)\b.*\b(app|version|download|support|work|works|available|get|use|install|run)\b|\b(is there|do you have|got) an? (app|version)\b|\bwhere (do|can) i (download|get|install)\b|\bhow (do|can) i (download|install|get) (wave|the app|it)\b|\bapk\b/,
      q => { link(q, 'https://evillightskin.github.io/Wave/', 'Open the Wave website'); return 'Wave is an app for Windows, Linux and Chromebooks, and an APK for Android — all on the Wave website. There’s no iPhone or Mac app yet.'; }],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\bcinema\b|\bcinema (tab|page|mode)\b|\b(watch|play|add)\b.*\b(videos?|movies?|films?)\b/, () => 'Cinema is for watching your own video files: add an MP4 or other video and it plays with its picture, with skip, shuffle, repeat, a sleep timer and Stream. Type “open cinema”.'],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\bcommunity\b|\b(add|find|make|search for|look for)\b.*\b(friends?|people|users?)\b|\bfriend requests?\b|\bother (people|users)\b|\bmy friends\b/,
      () => S.settings.tabCommunity === false ? 'Community is where your profile lives and where you find people and add friends. Its tab is switched off — tell me “turn on the community tab”, or use Settings → Appearance.' : 'Community is where your profile lives: search for people by name, open their profile and send a friend request. Type “open community”.'],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\busage\b|\busage (page|tab)\b|\bmy (stats|statistics|numbers)\b/, () => { close(); openSetAt('usage'); return 'Usage shows how long you listen and use Wave, on which days, and your top songs, artists and playlists. Those numbers never leave your device. I’ve opened it — or ask me, like “how long did I listen this week?”'; }],
    [/\bmilestones?\b/, () => 'Milestones on Home count songs added, songs played, the days you opened Wave and your streak. They’re worked out and kept on this device only.'],
    [/\bwidget mode\b|\b(what is|whats|what s) (the |a )?widget\b|\bmini ?player\b|\bsmall (player|window)\b|\bpicture in picture\b|\balways on top\b|\bfloating (player|window)\b/, () => DESKTOP ? 'Widget mode shrinks Wave to a small player that can stay on top of other windows. Type “widget mode”, or press the button at the bottom of the side panel.' : 'Widget mode — a small player that stays on top of other windows — is part of the computer app.'],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\b(resting|rest|relax) mode\b/, () => 'Resting mode turns Wave into a black screen that shows the time and how long you’ve been resting, while the music keeps playing. Wave stops drawing everything else, so your device has almost nothing to do. Type “resting mode”, or press Z.'],
    [/\b(what are|what is|whats|what s|how do|how does|how can|explain|tell me about)\b.*\bnotes?\b|\btime ?stamps?\b|\bcomment on (a|the|this) song\b/, () => 'Song notes are little messages you leave at a moment in a song, like on SoundCloud — they pop up when the song gets there. Press N, or tell me “add a note that says …” while the song plays.'],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\b(a b|ab)\b|\bhow (do|can) i (repeat|loop|replay)\b.*\b(part|section|bit|piece|chorus|verse)\b|\b(repeat|loop) (just )?(a |one |the )?(part|section|chorus|verse)\b/, () => 'A-B repeat plays one part of a song over and over. Press A-B (or the B key) where the part starts and again where it ends — or tell me “set A”, then “set B”. “Stop A-B repeat” ends it.'],
    [/\b(what is|whats|what s|how does|how do i (use|set)|explain|tell me about)\b.*\bsleep timer\b|\bfall(ing)? asleep\b|\bstop (the music |playing )?(by itself|automatically|after a while)\b/, () => 'The sleep timer fades the music out and stops it after a while. Tell me “sleep timer 30 minutes”, or “stop the music in an hour”.'],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\b(8 ?d|eight d)\b/, () => '8D audio makes the music slowly circle around your head — best with headphones. It’s set per playlist: play a playlist and type “turn on 8D”.'],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\bmono\b|\bone (ear ?bud|ear ?phone|ear|headphone)\b|\bonly (one|left|right) (ear|side|speaker)\b/, () => 'Mono audio mixes left and right together, so both ears get the whole song — good with one earbud, or songs that only play on one side. Tell me “turn on mono audio”.'],
    [/\b(what is|whats|what s|how does|explain|tell me about)\b.*\bcross ?fade\b/, () => 'Crossfade blends the end of one song into the start of the next. Tell me “set crossfade to 5”, or “turn off crossfade”.'],
    [/\b(equali[sz]er|bass boost|more bass|treble)\b|\beq\b/, () => { close(); openSetAt('playback'); return 'The equalizer — bass, mids and treble, with presets — is in Settings → Playback, which I’ve opened. Or tell me “more bass” or “set the equalizer to vocal”.'; }],
    [/\btrim\b|\bcut\b.*\b(song|part|intro|outro|start|end|beginning)\b|\bshorten\b|\bskip the (intro|outro)\b/, () => 'Press the pencil next to a song, then Trim: drag the ends to start later or stop earlier, and cut parts out of the middle. The file itself is never changed.'],
    [/\b(key ?board|shortcuts?|hot ?keys?|key ?binds?|keys)\b/, q => { const x = q.match(/\b(?:key|shortcut|hotkey|button) (?:for|to) (.+)$/) || q.match(/\bhow do i (.+?) with (?:the )?keyboard$/); if (x) { let best = null, b = 0; for (const a of KEY_ACTIONS) { const s = score(x[1], a[1]); if (s > b) { b = s; best = a; } } if (best && b >= .45) return `${best[1]}: ${prettyKey((S.settings.keys || {})[best[0]])}`; }
        if (isTouchOnly) return 'Keyboard shortcuts are for computers — there’s nothing to press on a phone.'; close(); openSetAt('keys'); return `Play and pause is ${prettyKey((S.settings.keys || {}).toggle || (S.settings.keys || {}).play)}, A opens me, B is A-B repeat and N adds a note. All of them are in Settings → Keyboard shortcuts, which I’ve opened — you can change every one.`; }],
    [/\b(lyrics|sing along|words to (this|the) song)\b/, () => 'Wave shows a song’s lyrics with the line being sung lit up: open the big player and press Lyrics, or press L — or type “show lyrics”. It uses the words inside the song file when there are some; otherwise paste them or import a file (Edit song → Lyrics), or switch on “Look for lyrics online” in Settings → Lyrics. Press H and the words stay on the cleared screen.'],
    [/\b(cast|casting|chromecast|airplay|bluetooth|tv|television|speaker|speakers|another device|stream to)\b/, () => 'Play a playlist and press Stream on its player to send the sound to a TV, speaker or headphones — your device’s own casting or Bluetooth does the sending.'],
    [/\b(wave picks|jump back in)\b/, () => 'Wave picks is five songs chosen for you each day from all your playlists. Jump back in is the songs you’ve been coming back to. Both are on Home — type “play Wave picks”.'],
    [/\b(slowed|sped up|nightcore|speed up|slow down|slower|faster|pitch|reverb|echo)\b|\bslow\b.*\bdown\b|\bspeed\b.*\bup\b/, () => 'Speed & pitch and reverb belong to a playlist: play one and use the Speed & pitch button on the player — slowed, sped up, or anything in between, with or without the pitch changing. Playback speed for everything is in Settings → Playback: tell me “set speed to 90”.'],
    [/\b(lag|laggy|lagging|stutter|stutters|choppy|fps|frame rate|performance|battery|overheat|overheating|freez\w*)\b|\b(is|so|too|very|really|running|runs|feels|gets|got|kinda|pretty) (slow|hot)\b/, () => { close(); openSetAt('performance'); return 'Settings → Performance, which I’ve opened, makes Wave lighter: lower the frame rate, reduce motion, or pause the background when you’re not using it. Obsidian and Sakura have no black hole to draw at all.'; }],
    [/\b(wont|will not|doesnt|does not|cant|cannot|isnt|not) (play|playing|work|working|load|loading|hear|open|start)\b|\bno sound\b|\b(broken|bug|glitch|crash|crashes|crashing|error|stuck|problem|issue)\b/, q => { link(q, LINKS.discord, 'Report it on Discord'); return 'First check the volume here and on your device, and that the file plays elsewhere on this device — some file types don’t play everywhere. If it keeps happening, tell us on the Discord server.'; }],
    [/\b(customi[sz]e|personali[sz]e|make it mine|rearrange|move (the |things |boxes )|layout|home (boxes|page layout)|picture widgets?|widgets? on home)\b/, () => { close(); openSetAt('appearance'); return 'Settings → Appearance, which I’ve opened, is where you make Wave yours: colours, font, your own side-panel icons, the order of the tabs and of the boxes on Home, and pictures of any size on Home.'; }],
    [/\bhey wave\b|\bwake word\b|\bhow (do|can) i (talk|speak) to you\b|\b(do|can|are) you (hear|listen|listening)\b|\bmicrophone\b|\bmic\b/, () => 'I take typed commands only: press the Wave Assistant button at the top (or the A key), type what you want and press Enter. I don’t listen to the microphone.'],
    [/\b(your|a different|another|change the|new) voice\b|\bsound(s)? (different|like)\b|\bvoices\b/, () => 'I don’t have a voice: you type what you want, I do it and show a short line.'],
    [/\bwho are you\b|\bwhat are you\b|\b(whats|what is|what s) your name\b|\bare you (an? )?(ai|a i|robot|bot|human|person|real|alive|chat ?gpt|siri|alexa)\b|\bwhat is wave assistant\b|\bintroduce yourself\b/, () => 'I’m Wave Assistant. I live inside Wave, on your device: I can play your music, change any setting and answer questions about Wave and what you listen to. I’m not an internet AI — I can’t look things up online.'],
    [/\b(how does|how do) (wave|this|the app|it|you|this app)( mp4)? work\b|\bhow (do|can|should) i (use|start|begin|get started)\b|\bwhat (is|s|does) (wave|this app|this|the app)( mp4)?( do| for| about)?$|\bwhat is this\b|\bgetting started\b|\btutorial\b|\binstructions\b|\bguide\b|\bwhat can (wave|this app|it) do\b|\bfeatures\b|\bhow it works\b/,
      () => { close(); openHow(); return 'Wave plays your own music files, offline. Add files on Home, put them in a playlist, then open the playlist and press a song. There’s also Cinema for videos, themes, a sleep timer, notes, resting mode and more — I’ve opened How it works.'; }],
    [/^(hi|hello|hey|hey there|hi there|yo|sup|whats up|what s up|good (morning|afternoon|evening)|howdy|hola)( wave)?$/, () => { const s = Player.cur(); return s ? `Hi! “${s.title}” is ${Player.isPlaying() ? 'playing' : 'ready'} — what do you need?` : 'Hi! What should I play?'; }],
    [/^(thanks|thank you|thank you so much|thanks a lot|thx|ty|cheers|nice|nice one|good job|well done|great|cool|awesome|perfect|love (you|it)|you(re| are) (the best|great|awesome|amazing))( wave)?$/, () => 'Any time.'],
    [/^(how are you|how are you doing|hows it going|how s it going|you good|you okay|are you ok(ay)?)$/, () => 'Ready when you are. What should I play?'],
    [/^(bye|goodbye|good night|goodnight|see you|see ya|later|thats all|that s all|im done|i m done)( wave)?$/, () => { setTimeout(close, 1200); return 'See you.'; }],
    [/\bjokes?\b|\bmake me laugh\b|\bsay something funny\b/, () => 'Why did the playlist break up with the radio? It wanted to pick its own songs.'],
    [/\b(weather|forecast|temperature outside|news|headlines|sports? scores?|who won|stock|bitcoin|capital of|president|prime minister|how old is|how tall is|translate|calculate|what is \d|whats \d|plus|minus|multiplied|divided by|square root|search (the web|the internet|google|online)|google|wikipedia|look (it|that|this) up|open (youtube|spotify|chrome|tiktok|instagram|netflix)|call |text |send a message|set an alarm|remind me|directions to|navigate to)\b/, () => 'That’s outside what I know. I live inside Wave: I can play your music, change any setting and answer questions about Wave and what you listen to — but I can’t look things up online or use other apps.'],
    [/\bwhat can (you|i) (do|say|ask)\b|\bwhat do you (do|know|understand)\b|\bhelp\b|\bcommands?\b|\bwhat are you (able|capable)\b/, () => { open(); const hl = $('#asHelp'); if (hl) hl.open = true; return 'Ask me to play anything in your music, to change any setting by its name, or about Wave itself — how it works, the terms, donating, your listening numbers, what’s next. Here are some examples.'; }]
  ];
  function wikiTalk(q){ for (const [re, f] of KB) if (re.test(q)) { const a = f(q); if (a) { reply(a); return true; } } return false; }
  // the last try: a song, playlist or artist somewhere in what you said ("can I hear some Slipknot", "I want Psychosocial")
  function guessMusic(q){
    const x = q.match(/^(?:i want|i wanna|i d like|id like|i would like|give me|let me|can i|lets)?\s*(?:to )?(?:hear|listen to|have|get|play|put on|some|a little|a bit of)\s+(?:some |a little |a bit of |the song |the track |the artist |something by |songs by |music by |anything by )?(.+)$/); if (!x) return false;
    const name = x[1].replace(/ (please|now|right now|for me)$/, ''); if (/^(something|anything|music|some music|a song|songs|some songs|whatever|random|something random|something good|my music|tunes|some tunes)$/.test(name)) { shuffleAll(); return true; }
    const p = findPl(name), s = findSong(name);
    if (s && (!p || score(name, s.title) >= score(name, p.name))) { playSong(s); return true; } if (p) { playPl(p); return true; }
    const a = byArtist(name); if (a) { Player.start(a.map(v => v.id), { type: 'mix', id: 'assist', name: a[0].artist }); reply(`Playing songs by ${a[0].artist}`); return true; }
    return false;
  }
  function understand(q, q0){
    const ask = q.replace(/^(so|um|uh|well|and|also|ok|okay|alright|right|now|then|hmm|wave)\s+/g, '').replace(/^(tell me|do you know|i need to know|i d like to know|id like to know|i would like to know|i want to know|let me know|i was wondering|i wonder|just wondering|quick question|question|explain to me|remind me)\s+(about |if |whether |what |how )?/, (s, _a, b) => (b && /what|how/.test(b) ? b : '')).replace(/\s+(thanks|thank you|right now|at the moment|currently|exactly)$/g, '').trim() || q;
    return musicTalk(ask) || settingsTalk(ask) || whereTalk(ask) || areaTalk(ask) || wikiTalk(ask) || (!!q0 && q0 !== ask && wikiTalk(q0)) || guessMusic(ask);
  }
  // the words Windows listens for (it's most accurate with a list of what can be said)
  function phrases(){
    const clean = s => String(s || '').replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim(), out = new Set();
    ['play my most listened song', 'play my most listened to song', 'play my most played song', 'play my top song', 'play my favorite song', 'pause', 'stop', 'resume', 'play', 'continue', 'next', 'next song', 'skip', 'skip this song', 'previous', 'previous song', 'go back', 'restart the song', 'volume up', 'volume down', 'turn it up', 'turn it down', 'louder', 'quieter', 'mute', 'unmute', 'max volume', 'shuffle', 'shuffle on', 'shuffle off', 'shuffle my music', 'shuffle everything', 'play something', 'play anything', 'repeat this song', 'repeat all', 'repeat off', 'turn on 8D', 'turn off 8D', 'what is playing', 'what song is this', 'cancel the sleep timer', 'resting mode', 'ocean resting mode', 'forest resting mode', 'meadow resting mode', 'black resting mode', 'leave resting mode', 'open settings', 'go home', 'open playlists', 'open cinema', 'open community', 'open usage', 'widget mode', 'play wave picks', 'play jump back in', 'what can you do', 'help', 'skip forward', 'skip ahead', 'rewind', 'what time is it', 'how many songs do I have', 'how long is left', 'stop listening', 'never mind', 'cancel', 'sakura theme', 'obsidian theme', 'glass theme', 'switch to sakura', 'switch to obsidian', 'switch to glass', 'make it rain', 'make it snow', 'stop the rain', 'stop the snow', 'restart', 'play it again', 'start over'].forEach(p => out.add(p));
    [10, 15, 30, 60].forEach(n => { out.add(`skip forward ${n} seconds`); out.add(`go back ${n} seconds`); });
    ASKS.forEach(a => out.add(a));
    try { for (const c of ctrls()) { const w = clean(ctrlWords(c.o)); if (!w || w.split(' ').length > 6) continue; if (c.o.t === 'toggle') { out.add(`turn on ${w}`); out.add(`turn off ${w}`); out.add(`is ${w} on`); } else if (c.o.t === 'range') { out.add(`more ${w}`); out.add(`less ${w}`); } }
      for (const g of visibleUI()) { const w = norm(g.g); if (w) { out.add(`open ${w}`); out.add(`open ${w} settings`); } } } catch (e) {}
    ['mono audio', 'the community tab', 'the cinema tab', 'crossfade', 'autoplay', 'notifications', 'the player bar'].forEach(w => { out.add(`turn on ${w}`); out.add(`turn off ${w}`); });
    for (let v = 20; v <= 200; v += 10) out.add(`set this songs volume to ${v}`);
    [0, 2, 3, 5, 8, 10].forEach(n => out.add(`set crossfade to ${n}`));
    for (let v = 10; v <= 200; v += 10) { out.add(`volume ${v}`); out.add(`set volume to ${v} percent`); }
    [5, 10, 15, 20, 30, 45, 60, 90].forEach(n => { out.add(`sleep timer ${n} minutes`); out.add(`stop the music in ${n} minutes`); });
    S.playlists.slice(0, 200).forEach(p => { const n = clean(p.name); if (!n) return; out.add(`play ${n} playlist`); out.add(`play playlist ${n}`); out.add(`play my ${n} playlist`); out.add(`shuffle ${n}`); out.add(`open ${n}`); out.add(`add this to ${n}`); out.add(`add this song to ${n}`); });
    songs().slice(0, 1500).forEach(m => { const t = clean(m.title), a = clean(m.artist); if (!t) return; out.add(`play ${t}`); if (a && a !== 'Unknown artist') { out.add(`play ${t} by ${a}`); out.add(`play ${a}`); } });
    return [...out].slice(0, 6000);
  }
  // (questions Windows should be ready to hear word for word; anything else after “Hey Wave” is worked out from what it thinks you said)
  const ASKS = ['how can i donate', 'how do i donate', 'i want to donate', 'is wave free', 'how does the app work', 'how does wave work', 'how do i use wave', 'what are the terms and conditions', 'what are the terms', 'show me the terms', 'open the terms', 'what are the rules', 'who made wave', 'who made you', 'show the credits', 'open the credits', 'who are you', 'what can you do', 'what can i ask', 'help',
    'how much time is left', 'how much time is left in the song', 'how much time is left in this song', 'how long is left', 'how long is this song', 'whats next', 'what song is next', 'what is the next song', 'whats playing', 'what song is this', 'who sings this', 'who is this', 'what playlist is this', 'how many songs do i have', 'how many playlists do i have', 'how many songs are in this playlist', 'how many times have i played this', 'what is my most listened song', 'who is my most listened artist', 'what is my top song', 'what is my top artist',
    'how long have i listened today', 'how long did i listen today', 'how long have i listened this week', 'how long have i listened this month', 'how much have i listened today', 'whats my streak', 'what is my streak', 'whats the volume', 'what is the volume', 'is shuffle on', 'is repeat on', 'is the sleep timer on', 'what time is it', 'what day is it', 'whats the date',
    'does wave work offline', 'do i need internet', 'where is my music stored', 'is my music private', 'how do i add music', 'how do i add songs', 'how do i make a playlist', 'how do i add a song to a playlist', 'how do i delete a song', 'how do i delete a playlist', 'how do i edit a song', 'what files can it play', 'how do i back up my music', 'how do i change the theme', 'what themes are there', 'how do i change the background', 'how do i change my name', 'how do i change my password', 'whats my username', 'when did i join',
    'what version is this', 'check for updates', 'is there an update', 'is there a phone app', 'is there an iphone app', 'where can i download wave', 'what is cinema', 'what is community', 'what is usage', 'what is widget mode', 'what is resting mode', 'what are song notes', 'what is a b repeat', 'what is the sleep timer', 'what is eight d', 'what is mono audio', 'what is crossfade', 'what are the keyboard shortcuts', 'does wave have lyrics', 'how do i play on my tv', 'how do i get help', 'join the discord', 'open the discord', 'how do i report a bug',
    'set a', 'set b', 'a b repeat', 'stop a b repeat', 'repeat this part', 'make this song louder', 'make this song quieter', 'reset this songs volume', 'open big view', 'close big view', 'open my profile', 'open the notes', 'more bass', 'less bass', 'more treble', 'less treble', 'hello', 'thank you', 'thanks', 'good night', 'tell me a joke', 'how are you'];
  const SAY = [['Music', ['play my most listened song', 'play <song>', 'play <song> by <artist>', 'play <playlist> playlist', 'shuffle <playlist>', 'shuffle everything', 'play Wave picks', 'play jump back in']],
    ['Controls', ['pause', 'resume', 'next', 'previous', 'restart', 'skip forward 30 seconds', 'go back 10 seconds', 'volume 50', 'louder', 'quieter', 'mute', 'shuffle on / off', 'repeat this song', 'repeat off', 'turn on 8D']],
    ['This song', ['what’s playing?', 'how much time is left?', 'what’s next?', 'how many times have I played this?', 'set A … set B (repeat a part)', 'add this to <playlist>', 'add a note that says …']],
    ['Settings — any of them, by name', ['turn on mono audio', 'turn off notifications', 'set crossfade to 5', 'more bass', 'make the accent colour pink', 'is autoplay on?', 'turn on the community tab', 'open appearance', 'where do I change the font?']],
    ['Your listening', ['how long did I listen today?', 'what’s my most listened song?', 'who’s my top artist this week?', 'what’s my streak?', 'how many songs do I have?']],
    ['About Wave', ['how does the app work?', 'what are the terms and conditions?', 'how can I donate?', 'who made Wave?', 'does it work offline?', 'where is my music stored?', 'check for updates', 'how do I get help?']],
    ['Wave', ['sleep timer 30 minutes', 'resting mode', 'make a playlist called …', 'sakura theme', 'make it rain', 'open settings', 'what time is it?']]];
  const SR = () => !DESKTOP && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const voiceKind = () => '';   // (build 63: no way of speaking to Wave any more)
  function state(s, msg){ const p = $('#assist'); if (p) p.dataset.st = s; const e = $('#asState'); if (e && msg) e.textContent = msg; }
  function heard(){ busy = false; }    // (an older computer or Android app may still report speech: it is ignored)
  function missed(){ busy = false; }
  function listen(){ open(); }
  // the box: a place to type, the answer, and a few ideas (build 63: typed commands only — the mic button, "Hey Wave" and the wake word are gone)
  function open(){
    let p = $('#assist'); if (!p) { p = document.createElement('div'); p.id = 'assist'; p.className = 'assist'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Wave Assistant'); $('#app').appendChild(p); }
    p.innerHTML = `<div class="as-head"><b>${ic('spark', 18)}Wave Assistant</b><button class="iconbtn" data-as="close" aria-label="Close">${ic('x', 18)}</button></div>
      <p class="as-state" id="asState">Type what you want Wave to do.</p>
      <form class="as-type" id="asForm"><input class="field" id="asIn" placeholder="Try “play my most listened song”" autocomplete="off" spellcheck="false"><button class="btn primary sm" type="submit">${ic('arrow', 16)}</button></form>
      <div class="as-reply" id="asReply" hidden></div>
      <div class="as-try">${['Play my most listened song', 'Next', 'Volume 50', 'What’s playing?', 'Resting mode'].map(x => `<button data-as-try="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <details class="as-help" id="asHelp"><summary>Everything you can type</summary><div>${SAY.map(([h, l]) => `<b>${h}</b><p>${l.map(esc).join(' · ')}</p>`).join('')}</div></details>`;
    p.classList.add('on'); p.dataset.st = 'idle';
    $('#asForm').onsubmit = e => { e.preventDefault(); const v = $('#asIn').value; if (!v.trim()) return; $('#asIn').value = ''; state('idle', `“${v}”`); run(v); };
    if (!matchMedia('(hover:none)').matches) setTimeout(() => $('#asIn')?.focus(), 50);
  }
  function close(){ const p = $('#assist'); if (p) p.classList.remove('on'); if (busy) Player.duck(false); busy = false; }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-act="assist"]')) { $('#assist.on') ? close() : open(); return; }
    const b = e.target.closest('[data-as],[data-as-try]'); if (!b) { const p = $('#assist.on'); if (p && !p.contains(e.target) && !e.target.closest('#modal,#rest')) close(); return; }
    if (b.dataset.asTry) { state('idle', `“${b.dataset.asTry}”`); run(b.dataset.asTry); return; }
    if (b.dataset.as === 'close') close();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#assist.on')) close(); });
  // “Hey Wave”, always listening (Windows app): heard commands come here
  // (the listener in computer app 1.6.7 acted on ordinary talk, so “Hey Wave” is only switched on from 1.6.8)
  const canWake = () => false;   // (build 63: "Hey Wave" is gone — syncWake() below tells the computer app's listener to stop, once)
  // your own wake word: plain words only, at most four of them ("hey wave" always keeps working)
  const cleanWake = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ').slice(0, 30);
  const wakeWord = () => { const w = cleanWake(S.settings.assistWakeWord); return w && w !== 'hey wave' && w !== 'okay wave' && w.replace(/ /g, '').length >= 3 ? w : ''; };
  function setWakeWord(v){ const w = cleanWake(v); if (w && w.replace(/ /g, '').length < 3) return toast('That is too short for Wave to hear reliably — use at least three letters'); S.settings.assistWakeWord = w; saveSettings(); syncWake.done = false; syncWake(); try { rerenderKeepScroll(); } catch (e) {} toast(w ? `Wave now also listens for “${w}”` : 'Wave only listens for “Hey Wave” now', 2800); }
  function syncWake(){
    if (!DESKTOP || !DESKTOP.voice) return;
    const want = false;
    if (!syncWake.done || want !== wakeOn || want) { syncWake.done = true; wakeOn = want; armed = false; if (!want) hearEnd(); try { DESKTOP.voice.wake(want, want ? phrases() : [], { level: S.settings.assistSure || 'normal', wait: LISTEN_MS / 1000, wakeWord: wakeWord() }); } catch (e) {} paintBtn(); }
  }
  const V = DESKTOP && DESKTOP.voice;
  if (V && V.onReady) V.onReady(() => { if (busy) { chime(); Player.duck(true); state('listening', 'Listening… say what you want'); } });
  if (V && V.onWake) V.onWake(() => { if (S.user && wakeOn) hearStart(); });
  if (V && V.onMiss) V.onMiss(() => { if (hearing) hearEnd(true); else pill(null); });
  if (V && V.onHeard) V.onHeard(text => { if (!S.user || !wakeOn) return; hearEnd(); if (S.settings.assistTalk !== false && canSpeak()) pill(null); else pill('heard', `“${text}”`, 4000); state('idle', `“${text}”`); run(text, true); });
  // (computer app 1.6.9) something was said after “Hey Wave” that isn't word for word one of the commands: Wave tries to make sense of it
  if (V && V.onGuess) V.onGuess(text => { if (!S.user || !wakeOn) return; const was = hearing, aloud = S.settings.assistTalk !== false && canSpeak(); hearEnd(); if (aloud) pill(null); else pill('heard', `“${text}”`, 4000);
    if (!run(text, true, true)) { if (was) chime(true); if (aloud && was) speak('Sorry, I didn’t catch that.'); else pill('bad', 'Didn’t catch that — type “Hey Wave” again', 2800); } });
  if (V && V.onArmed) V.onArmed(() => { armed = true; paintBtn(); });
  if (V && V.onError) V.onError(why => { armed = false; hearEnd(); paintBtn(); if (!wakeOn || onError.told === why) return; onError.told = why;
    toast(why === 'no-mic' ? '“Hey Wave” can’t hear you: no microphone was found' : why === 'no-recognizer' || why === 'no-speech' ? '“Hey Wave” needs Windows’ English speech recognizer (Windows Settings → Time & language → Speech)' : '“Hey Wave” stopped listening — switch it off and on again in Settings', 5200); });
  function onError(){}
  function paintBtn(){ const on = wakeOn && (armed || !(V && V.onArmed)); $$('[data-act="assist"]').forEach(b => { b.hidden = S.settings.assistOn === false || DEMO; b.classList.toggle('armed', on && !hearing); b.classList.toggle('hearing', hearing); }); }
  return { setWakeWord, wakeWord, run, open, close, listen, heard, missed, phrases, syncWake, paintBtn, toggle(){ $('#assist.on') ? close() : open(); }, voiceKind, canWake, voices, speak, hearStart, hearEnd, get hearing(){ return hearing; }, get chimes(){ return chime.n || 0; }, get last(){ return lastReply; } };
})();
function openSetAt(id){ S.setCur = id; S.setOpen = true; setPage('settings'); $('#page-settings').classList.add('sec-open'); if (!setPanes()) setTimeout(() => document.getElementById('set-' + id)?.scrollIntoView({ block: 'start' }), 60); }

