/* =====================================================================
   Build 51 — Studio, remade: a timeline you work on by hand.
   The song lies on a track as a clip. Tap a clip to select it; Split cuts it at the white line; Delete removes it;
   Volume, Fade and Speed change the selected clip, and you see the change drawn on the clip itself. A second song
   can lie underneath (a mashup) and so can your own voice. Snap to beat pulls the white line, cuts and clips onto
   the song's beats. Save writes everything into one new song — your originals are never changed.

   How it works: every song or recording is opened into memory once (a source). A clip is only a description
   (which source, from where to where, where it lies, how loud, its fades and speed), so undo is exact and nothing
   is lost by cutting. Playing and saving both build the same small graph of Web Audio nodes from those clips.
   ===================================================================== */
const Studio = (() => {
  const RULER = 30, GAP = 8, PADL = 14, LANE = { main: 76, mix: 58, voice: 58 }, NAMES = { main: 'Song', mix: 'Second song', voice: 'Voice' };
  const MINLEN = .12, MAXPPS = 260;
  let ac = null, ses = null, src = new Map(), clips = [], master = { bass: 0, treble: 0, reverb: 0 };
  let sel = '', head = 0, pps = 40, snapOn = false, hist = [], hi = -1, busy = '', panel = '', play = null, raf = 0, rec = null, q = '';
  let drag = null, C = null, ro = null, restartT = 0, imp = null, seq = 0, fitted = true;

  const page = () => $('#page-studio');
  const shown = () => { const p = page(); return !!(p && p.classList.contains('on')); };
  const scroller = () => $('#stScroll');
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const cdur = c => (c.out - c.in) / c.speed;
  const total = () => clips.reduce((m, c) => Math.max(m, c.at + cdur(c)), 0);
  const byId = id => clips.find(c => c.id === id) || null;
  const cur = () => byId(sel);
  const coarse = () => { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } };
  const fmt = (t, dec) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (dec ? s.toFixed(1).padStart(4, '0') : String(Math.floor(s + 1e-6)).padStart(2, '0')); };
  // how loud a clip is at a moment (seconds from the clip's start): its volume, shaped by its fades
  const envAt = (c, l) => { const d = cdur(c); let v = c.gain; if (c.fadeIn > 0 && l < c.fadeIn) v *= Math.max(0, l / c.fadeIn); if (c.fadeOut > 0 && l > d - c.fadeOut) v *= Math.max(0, (d - l) / c.fadeOut); return v; };

  /* ---------- sources ---------- */
  function makePeaks(buf){ const B = 256, n = buf.length, k = Math.ceil(n / B), mx = new Float32Array(k), nc = buf.numberOfChannels; for (let c = 0; c < nc; c++) { const d = buf.getChannelData(c); for (let i = 0, b = 0; i < n; b++) { let m = mx[b]; const e = Math.min(n, i + B); for (; i < e; i += 2) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > m) m = v; } mx[b] = m; } } return { mx, B }; }
  function addSource(buf, name){ const id = 's' + (++seq); src.set(id, { buf, peaks: makePeaks(buf), name: name || '', beats: null, bpm: 0 }); return id; }
  async function decode(blob){ if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); } const ab = await blob.arrayBuffer(); return await new Promise((ok, no) => { const p = ac.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); }); }
  const maxMin = () => (PHONE_VOLUME ? 15 : 45);

  /* ---------- beats: where the song's pulse falls (found once per source) ---------- */
  function findBeats(buf){
    const sr = buf.sampleRate, hop = Math.round(sr / 100), n = Math.min(buf.length, sr * 600), N = Math.floor(n / hop); if (N < 400) return { beats: [], bpm: 0 };
    const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, on = new Float32Array(N); let lp = 0, pl = 0, pf = 0; const a = 1 - Math.exp(-2 * Math.PI * 160 / sr);
    for (let i = 0; i < N; i++) { let el = 0, ef = 0; const s0 = i * hop; for (let j = 0; j < hop; j += 2) { const v = (L[s0 + j] + R[s0 + j]) * .5; lp += a * (v - lp); el += lp * lp; ef += v * v; }
      const ll = Math.log(1 + 4000 * el / hop), lf = Math.log(1 + 4000 * ef / hop); on[i] = Math.max(0, ll - pl) + .5 * Math.max(0, lf - pf); pl = ll; pf = lf; }
    const W = 50, o2 = new Float32Array(N); let sum = 0; for (let i = 0; i < N; i++) { sum += on[i]; if (i >= W) sum -= on[i - W]; const mean = sum / Math.min(i + 1, W); o2[i] = Math.max(0, on[i] - mean); }
    // tempo: the lag at which the pulse repeats best (70–180 beats a minute, leaning towards the middle)
    let best = 0, bl = 0; const lo = Math.round(6000 / 180), hi2 = Math.round(6000 / 70), M = Math.min(N, 6000), ac2 = l => { let s = 0; for (let i = l; i < M; i++) s += o2[i] * o2[i - l]; return s / (M - l); };
    const sc = []; for (let l = lo - 1; l <= hi2 + 1; l++) sc[l] = ac2(l);
    for (let l = lo; l <= hi2; l++) { const bpm = 6000 / l, w = Math.exp(-.5 * Math.pow(Math.log2(bpm / 120) / .9, 2)), v = sc[l] * w; if (v > best) { best = v; bl = l; } }
    if (!bl || best <= 0) return { beats: [], bpm: 0 };
    const y0 = sc[bl - 1], y1 = sc[bl], y2 = sc[bl + 1], den = y0 - 2 * y1 + y2, lag = bl + (den ? clampN(.5 * (y0 - y2) / den, -.5, .5) : 0);
    let bo = 0, bs = -1; for (let o = 0; o < bl; o++) { let s = 0; for (let t = o; t < M; t += lag) s += o2[Math.round(t)] || 0; if (s > bs) { bs = s; bo = o; } }
    let mean = 0; for (let i = 0; i < N; i++) mean += o2[i]; mean /= N;
    const beats = [], win = Math.max(1, Math.round(lag * .1)); let t = bo; while (t > lag) t -= lag;
    for (; t < N; t += lag) { const c = Math.round(t); let bi = c, bv = -1; for (let i = Math.max(0, c - win); i <= Math.min(N - 1, c + win); i++) if (o2[i] > bv) { bv = o2[i]; bi = i; } if (bv > mean * 2.5) t += (bi - t) * .35; beats.push(+(t * hop / sr).toFixed(3)); }
    return { beats, bpm: Math.round(6000 / lag * 10) / 10 };
  }
  function beatsOf(id){ const s = src.get(id); if (!s) return []; if (!s.beats) { try { const r = findBeats(s.buf); s.beats = r.beats; s.bpm = r.bpm; } catch (e) { s.beats = []; } } return s.beats; }
  // the beats as they lie on the timeline (through the clips of the Song track)
  function beatLine(){ const out = []; if (!snapOn) return out; for (const c of clips) { if (c.lane !== 'main') continue; const b = beatsOf(c.src); let i = 0, j = b.length; { let lo = 0, hi2 = b.length; while (lo < hi2) { const m = (lo + hi2) >> 1; if (b[m] < c.in) lo = m + 1; else hi2 = m; } i = lo; } for (; i < j && b[i] <= c.out; i++) out.push(c.at + (b[i] - c.in) / c.speed); } return out; }
  // pull a time onto something nearby: a beat, the edge of a clip, the start, the white line
  function snapT(t, skipId, noHead){ const lim = 9 / pps; let best = t, bd = lim; const tryT = x => { const d = Math.abs(x - t); if (d < bd) { bd = d; best = x; } };
    tryT(0); if (!noHead) tryT(head); for (const c of clips) { if (c.id === skipId) continue; tryT(c.at); tryT(c.at + cdur(c)); }
    if (snapOn) { const bl = beatLine(); let lo = 0, hi2 = bl.length; while (lo < hi2) { const m = (lo + hi2) >> 1; if (bl[m] < t) lo = m + 1; else hi2 = m; } if (lo < bl.length) tryT(bl[lo]); if (lo > 0) tryT(bl[lo - 1]); }
    return Math.max(0, best); }

  /* ---------- the clips ---------- */
  const newId = () => 'c' + (++seq);
  function reflow(){ const m = clips.filter(c => c.lane === 'main').sort((a, b) => a.at - b.at); let t = 0; for (const c of m) { c.at = t; t += cdur(c); } }
  function tidy(c){ const d = cdur(c); c.gain = clampN(+c.gain || 0, 0, 2); c.fadeIn = clampN(+c.fadeIn || 0, 0, d); c.fadeOut = clampN(+c.fadeOut || 0, 0, d); if (c.fadeIn + c.fadeOut > d) { const k = d / (c.fadeIn + c.fadeOut); c.fadeIn *= k; c.fadeOut *= k; } return c; }
  const snapNow = () => JSON.stringify({ clips, master });
  function snap(){ const s = snapNow(); if (hist[hi] === s) return; hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 100) hist.shift(); hi = hist.length - 1; }
  function commit(){ clips.forEach(tidy); reflow(); snap(); if (head > total()) head = total(); layout(); paint(); restartSoon(); }
  function travel(d){ const k = hi + d; if (k < 0 || k >= hist.length || busy) return false; hi = k; const o = JSON.parse(hist[hi]); clips = o.clips.filter(c => src.has(c.src)); master = { bass: 0, treble: 0, reverb: 0, ...o.master }; if (!byId(sel)) { sel = ''; panel = panel === 'sound' ? panel : ''; } if (head > total()) head = total(); layout(); paint(); restartSoon(); return true; }
  function clipAt(t, lane){ return clips.find(c => (!lane || c.lane === lane) && t > c.at + .0005 && t < c.at + cdur(c) - .0005) || null; }
  function split(){
    if (busy) return false; let c = cur(); if (!c || !(head > c.at && head < c.at + cdur(c))) c = clipAt(head, 'main') || clipAt(head);
    if (!c) { toast('Put the white line on the clip, where you want to cut it'); return false; }
    const l = head - c.at, d = cdur(c); if (l < MINLEN || d - l < MINLEN) { toast('That is too close to the edge of the clip to cut'); return false; }
    const cut = c.in + l * c.speed, b = { ...c, id: newId(), in: cut, at: c.at + l, fadeIn: 0 }; c.out = cut; c.fadeOut = 0; clips.splice(clips.indexOf(c) + 1, 0, b); sel = c.id; commit(); return true; }
  function del(){ const c = cur(); if (!c || busy) return false; clips = clips.filter(x => x !== c); sel = ''; panel = panel === 'sound' ? panel : ''; commit(); return true; }
  function dup(){ const c = cur(); if (!c || busy) return false; const b = { ...c, id: newId(), at: c.lane === 'main' ? c.at + 1e-6 : c.at + cdur(c) }; clips.splice(clips.indexOf(c) + 1, 0, b); sel = b.id; commit(); return true; }
  function setClip(id, patch, live){ const c = byId(id); if (!c) return false; const s = src.get(c.src), was = cdur(c);
    if (patch.speed != null) { c.speed = clampN(+patch.speed || 1, .5, 2); }
    if (patch.gain != null) c.gain = clampN(+patch.gain, 0, 2);
    if (patch.fadeIn != null) c.fadeIn = Math.max(0, +patch.fadeIn || 0); if (patch.fadeOut != null) c.fadeOut = Math.max(0, +patch.fadeOut || 0);
    if (patch.in != null) c.in = clampN(+patch.in, 0, c.out - MINLEN * c.speed); if (patch.out != null) c.out = clampN(+patch.out, c.in + MINLEN * c.speed, s ? s.buf.duration : c.out);
    if (patch.at != null && c.lane !== 'main') c.at = Math.max(0, +patch.at || 0);
    tidy(c); if (c.lane === 'main' && cdur(c) !== was) reflow();
    if (live) { layout(); paint(); restartSoon(); } else commit(); return true; }

  /* ---------- sound: one small graph, used for listening and for saving ---------- */
  function impulse(ctx){ const sr = ctx.sampleRate; if (imp && imp.sampleRate === sr) return imp; const n = Math.floor(sr * 2.3), b = ctx.createBuffer(2, n, sr); let a = 0x2545f491; const rnd = () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) / 4294967296) * 2 - 1; };
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = rnd() * Math.pow(1 - i / n, 2.6); } imp = b; return b; }
  function chain(ctx){ const inp = ctx.createGain(), bass = ctx.createBiquadFilter(), tre = ctx.createBiquadFilter(), dry = ctx.createGain(), wet = ctx.createGain(), conv = ctx.createConvolver(), out = ctx.createGain();
    bass.type = 'lowshelf'; bass.frequency.value = 140; tre.type = 'highshelf'; tre.frequency.value = 5200; conv.buffer = impulse(ctx);
    inp.connect(bass); bass.connect(tre); tre.connect(dry); tre.connect(conv); conv.connect(wet); dry.connect(out); wet.connect(out);
    const n = { inp, out, bass, tre, dry, wet }; setMaster(n); return n; }
  function setMaster(n){ n.bass.gain.value = master.bass; n.tre.gain.value = master.treble; n.wet.gain.value = master.reverb / 100 * .6; n.dry.gain.value = 1 - master.reverb / 100 * .2; }
  function schedule(ctx, dest, from, t0){ const nodes = [];
    for (const c of clips) { const s = src.get(c.src); if (!s) continue; const d = cdur(c); if (c.at + d <= from + .002) continue;
      const off = Math.max(0, from - c.at), when = t0 + Math.max(0, c.at - from), n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = s.buf; n.playbackRate.value = c.speed; n.connect(g); g.connect(dest);
      g.gain.setValueAtTime(envAt(c, off), when); for (const l of [c.fadeIn, d - c.fadeOut, d]) if (l > off + 1e-4) g.gain.linearRampToValueAtTime(envAt(c, l), when + (l - off));
      n.start(when, c.in + off * c.speed, Math.max(.005, (c.out - c.in) - off * c.speed)); nodes.push(n); }
    return nodes; }
  function stopAudio(){ cancelAnimationFrame(raf); raf = 0; if (play) { for (const n of play.nodes) { try { n.stop(); n.disconnect(); } catch (e) {} } try { play.ch.out.disconnect(); } catch (e) {} play = null; } paintTransport(); }
  const pos = () => play ? play.from + (ac.currentTime - play.t0) : head;
  async function playFrom(t){ if (!ses || busy) return; stopAudio(); if (!clips.length) return; if (t >= total() - .05) t = 0; try { await ac.resume(); } catch (e) {}
    try { if (Player.isPlaying()) Player.pause(); } catch (e) {}
    const ch = chain(ac); ch.out.connect(ac.destination); const t0 = ac.currentTime + .06; play = { t0, from: t, ch, nodes: schedule(ac, ch.inp, t, t0) }; head = t; paintTransport(); loop(); }
  function loop(){ cancelAnimationFrame(raf); if (!play) return; head = Math.max(play.from, pos()); const end = total() + (rec ? 3600 : 0);
    if (head >= end) { head = total(); stopAudio(); paint(); return; } follow(); paint(true); raf = requestAnimationFrame(loop); }
  function toggle(){ if (play) { head = Math.min(total(), pos()); stopAudio(); paint(); } else playFrom(head); }
  function restartSoon(){ if (!play) return; clearTimeout(restartT); restartT = setTimeout(() => { if (play && !rec) playFrom(Math.min(pos(), Math.max(0, total() - .1))); }, 140); }
  function seek(t){ head = clampN(t, 0, Math.max(total(), 0)); if (play && !rec) playFrom(head); else paint(true); }
  async function mixdown(){ const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = ac.sampleRate, len = Math.max(1, Math.ceil((total() + (master.reverb > 0 ? 2.4 : .05)) * sr)), oc = new OC(2, len, sr), ch = chain(oc); ch.out.connect(oc.destination); schedule(oc, ch.inp, 0, 0);
    const out = await oc.startRendering(); let peak = 0; for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > peak) peak = v; } } return { out, peak, g: peak > .995 ? .995 / peak : 1 }; }
  function wav(buf, g){ const n = buf.length, sr = buf.sampleRate, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
    const L = buf.getChannelData(0), R = buf.getChannelData(1), o16 = new Int16Array(b, 44); for (let i = 0, j = 0; i < n; i++) { let a = L[i] * g, c = R[i] * g; a = a > 1 ? 1 : a < -1 ? -1 : a; c = c > 1 ? 1 : c < -1 ? -1 : c; o16[j++] = a < 0 ? a * 32768 : a * 32767; o16[j++] = c < 0 ? c * 32768 : c * 32767; }
    return new Blob([b], { type: 'audio/wav' }); }

  /* ---------- the timeline: where things are ---------- */
  function lanes(){ const out = []; let y = RULER + 6; for (const id of ['main', 'mix', 'voice']) { if (id !== 'main' && !clips.some(c => c.lane === id) && !(id === 'voice' && rec)) continue; out.push({ id, y, h: LANE[id] }); y += LANE[id] + GAP; } out.bottom = y + 2; return out; }
  const viewW = () => { const s = scroller(); return s ? s.clientWidth : 600; };
  const fitPps = () => clampN((viewW() - PADL * 2 - 16) / Math.max(1, total()), .5, MAXPPS);
  function layout(){ const s = scroller(), sp = $('#stSpace'), cv = $('#stCv'); if (!s || !sp || !cv) return; if (fitted) pps = fitPps(); pps = clampN(pps, Math.min(fitPps(), MAXPPS), MAXPPS); const L = lanes(), W = viewW(), full = Math.max(W, Math.ceil(PADL * 2 + total() * pps + (pps > fitPps() * 1.02 ? W * .4 : 0)));
    sp.style.width = full + 'px'; sp.style.height = L.bottom + 'px'; cv.style.height = L.bottom + 'px'; }
  const tOf = x => (x + scroller().scrollLeft - PADL) / pps;
  const xOf = t => PADL + t * pps - scroller().scrollLeft;
  function follow(){ const s = scroller(); if (!s) return; const x = xOf(head), W = viewW(); if (x > W - 36) s.scrollLeft += W * .8; else if (x < 0) s.scrollLeft = Math.max(0, head * pps - 20); }
  function zoomBy(k, ax){ const s = scroller(); if (!s) return; const W = viewW(), x = ax == null ? clampN(xOf(head), 0, W) : ax, t = tOf(x), was = pps; pps = clampN(pps * k, fitPps(), MAXPPS); fitted = pps <= fitPps() * 1.001; if (pps === was) return; layout(); s.scrollLeft = Math.max(0, PADL + t * pps - x); paint(); }
  function fit(){ fitted = true; layout(); const s = scroller(); if (s) s.scrollLeft = 0; paint(); }
  function hit(x, y){ if (y < RULER) return { zone: 'ruler' }; const X0 = scroller().scrollLeft, hw0 = coarse() ? 20 : 11;
    for (const L of lanes()) { if (y < L.y || y > L.y + L.h) continue; const list = clips.filter(c => c.lane === L.id);
      for (let i = list.length - 1; i >= 0; i--) { const c = list[i], x0 = PADL + c.at * pps - X0, x1 = x0 + cdur(c) * pps; if (x < x0 - 1 || x > x1 + 1) continue; const hw = Math.min(hw0, (x1 - x0) / 3); return { zone: 'clip', c, edge: c.id === sel ? (x <= x0 + hw ? 'l' : x >= x1 - hw ? 'r' : '') : '' }; }
      return { zone: 'lane', lane: L.id }; }
    return { zone: 'none' }; }

  /* ---------- drawing ---------- */
  function colours(){ const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim(); C = { text: g('--text') || '#fff', muted: g('--muted') || '#9aa', accent: g('--accent') || '#5ad', accent2: g('--accent2') || g('--accent') || '#a7f', line: g('--line') || 'rgba(255,255,255,.14)', font: getComputedStyle(document.body).fontFamily || 'system-ui,sans-serif' }; }
  const laneCol = id => id === 'main' ? C.accent : id === 'mix' ? C.accent2 : '#ffb454';
  function rr(g, x, y, w, h, r){ r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r); g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath(); }
  function draw(){
    const cv = $('#stCv'), s = scroller(); if (!cv || !s || !ses) return; if (!C) colours();
    const W = viewW(), L = lanes(), H = L.bottom, dpr = Math.min(2, window.devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const X0 = s.scrollLeft, tA = Math.max(0, (X0 - PADL) / pps), tB = (X0 + W - PADL) / pps;
    // the ruler: round numbers, never closer than they can be read, never cut off at the edge
    const steps = [.1, .2, .5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200], step = steps.find(v => v * pps >= 74) || 1800, minor = step / (step === 15 || step === 30 ? 3 : step >= 60 ? 4 : 5);
    g.font = `600 11px ${C.font}`; g.textBaseline = 'middle'; g.fillStyle = C.muted; g.strokeStyle = C.line; g.lineWidth = 1; g.globalAlpha = 1;
    for (let k = Math.floor(tA / minor); k * minor <= tB; k++) { const t = k * minor, x = Math.round(PADL + t * pps - X0) + .5, big = Math.abs(t / step - Math.round(t / step)) < 1e-6; if (x < -1 || x > W + 1) continue; g.globalAlpha = big ? .9 : .45; g.beginPath(); g.moveTo(x, RULER - (big ? 11 : 5)); g.lineTo(x, RULER - 1); g.stroke();
      if (big) { const lab = fmt(t, step < 1), tw = g.measureText(lab).width; if (x + 5 + tw <= W - 4) { g.globalAlpha = .85; g.fillText(lab, x + 5, RULER - 17); } } }
    g.globalAlpha = 1;
    if (snapOn) { const bl = beatLine(); if (bl.length > 1 && (bl[1] - bl[0]) * pps >= 5) { g.fillStyle = C.accent; for (const t of bl) { if (t < tA - 1 || t > tB + 1) continue; g.beginPath(); g.arc(PADL + t * pps - X0, RULER - 3, 1.7, 0, 6.3); g.fill(); } } }
    for (const ln of L) {
      g.globalAlpha = 1; g.fillStyle = C.text; g.globalAlpha = .045; rr(g, 0, ln.y, W, ln.h, 12); g.fill(); g.globalAlpha = 1;
      const list = clips.filter(c => c.lane === ln.id), col = laneCol(ln.id), mid = ln.y + ln.h / 2, half = ln.h / 2 - 7;
      if (!list.length && !(ln.id === 'voice' && rec)) { g.fillStyle = C.muted; g.globalAlpha = .8; g.fillText(NAMES[ln.id], 14, mid); g.globalAlpha = 1; }
      for (const c of list) { const d = cdur(c), x0 = PADL + c.at * pps - X0, w = d * pps; if (x0 > W || x0 + w < 0) continue; const sc = src.get(c.src), on = c.id === sel;
        g.save(); rr(g, x0, ln.y, Math.max(2, w - 1), ln.h, 10); g.clip();
        g.fillStyle = col; g.globalAlpha = on ? .34 : .2; g.fillRect(x0, ln.y, w, ln.h);
        if (sc) { const pk = sc.peaks, a = Math.max(0, Math.floor(x0)), b = Math.min(W, Math.ceil(x0 + w)); g.globalAlpha = on ? 1 : .85; g.fillStyle = col; const sr = sc.buf.sampleRate, per = c.speed / pps * sr / pk.B;
          for (let px = a; px < b; px++) { const l = (px - x0) / pps, i0 = Math.floor((c.in + l * c.speed) * sr / pk.B), i1 = Math.max(i0 + 1, Math.ceil(i0 + per)); let m = 0; for (let i = i0; i < i1 && i < pk.mx.length; i++) if (pk.mx[i] > m) m = pk.mx[i]; const hgt = Math.max(.7, Math.min(half, m * Math.min(1.7, envAt(c, l)) * half)); g.fillRect(px, mid - hgt, 1, hgt * 2); } }
        // the fades, drawn where they are: a shaded corner with the slope of the fade
        g.globalAlpha = .42; g.fillStyle = '#000';
        if (c.fadeIn > 0) { const fw = c.fadeIn * pps; g.beginPath(); g.moveTo(x0, ln.y); g.lineTo(x0 + fw, ln.y); g.lineTo(x0, ln.y + ln.h); g.closePath(); g.fill(); }
        if (c.fadeOut > 0) { const fw = c.fadeOut * pps; g.beginPath(); g.moveTo(x0 + w, ln.y); g.lineTo(x0 + w - fw, ln.y); g.lineTo(x0 + w, ln.y + ln.h); g.closePath(); g.fill(); }
        g.globalAlpha = .95; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
        if (c.fadeIn > 0) { g.beginPath(); g.moveTo(x0, ln.y + ln.h - 1); g.lineTo(x0 + c.fadeIn * pps, ln.y + 1); g.stroke(); }
        if (c.fadeOut > 0) { g.beginPath(); g.moveTo(x0 + w, ln.y + ln.h - 1); g.lineTo(x0 + w - c.fadeOut * pps, ln.y + 1); g.stroke(); }
        // its name, and what was changed about it
        g.globalAlpha = 1; g.font = `650 11px ${C.font}`; const tags = []; if (Math.abs(c.gain - 1) > .005) tags.push(Math.round(c.gain * 100) + '%'); if (Math.abs(c.speed - 1) > .005) tags.push(c.speed.toFixed(2).replace(/0$/, '') + '×'); if (c.fadeIn > 0 || c.fadeOut > 0) tags.push('fade');
        let tx = Math.max(x0, 0) + 8; const room = Math.min(x0 + w, W) - tx - 6, nm = sc ? sc.name : '';
        if (room > 30) { g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 3; let lab = tags.length ? tags.join(' · ') : nm; if (tags.length && g.measureText(lab + '  ' + nm).width < room) lab = lab + '  ' + nm; while (lab.length > 1 && g.measureText(lab).width > room) lab = lab.slice(0, -2) + '…'; g.fillText(lab, tx, ln.y + 11); g.shadowBlur = 0; }
        g.restore();
        if (on) { g.strokeStyle = '#fff'; g.lineWidth = 2; rr(g, x0 + 1, ln.y + 1, Math.max(2, w - 3), ln.h - 2, 9); g.stroke(); g.fillStyle = '#fff'; const hh = Math.min(26, ln.h - 20); if (w > 26) { rr(g, x0 + 4, mid - hh / 2, 4, hh, 2); g.fill(); rr(g, x0 + w - 9, mid - hh / 2, 4, hh, 2); g.fill(); } }
      }
      if (ln.id === 'voice' && rec) { const x0 = PADL + rec.at * pps - X0, w = Math.max(3, (head - rec.at) * pps); g.fillStyle = '#ff4d5e'; g.globalAlpha = .55; rr(g, x0, ln.y, w, ln.h, 10); g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = `700 11px ${C.font}`; if (w > 70) g.fillText('Recording…', x0 + 8, mid); }
    }
    // the white line: where you are, and where Split cuts
    const hx = Math.round(PADL + head * pps - X0) + .5; if (hx >= -8 && hx <= W + 8) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 4; g.beginPath(); g.moveTo(hx, RULER - 6); g.lineTo(hx, H - 1); g.stroke(); g.shadowBlur = 0; g.fillStyle = '#fff'; rr(g, hx - 6, RULER - 13, 12, 11, 4); g.fill(); }
  }
  function paintTransport(){ const w = $('#stWrap'); if (!w || !ses) return; const b = w.querySelector('[data-st="play"]'); if (b) { b.innerHTML = ic(play ? 'pause' : 'play', 22); b.setAttribute('aria-label', play ? 'Pause' : 'Play'); b.title = play ? 'Pause (Space)' : 'Play (Space)'; } }
  function paint(light){ if (!ses || !shown()) return; draw(); const t = $('#stTime'); if (t) t.innerHTML = `${fmt(head, true)} <i>/ ${fmt(total(), true)}</i>`; if (light) return;
    const w = $('#stWrap'); if (!w) return; const c = cur(), over = !!(c && head > c.at && head < c.at + cdur(c)) || !!clipAt(head, 'main') || !!clipAt(head);
    w.querySelectorAll('.st2-tool').forEach(b => { b.disabled = rec ? b.dataset.st !== 'voice' : b.dataset.stNeed === 'clip' ? !c : b.dataset.st === 'split' ? !over : false; });
    const u = w.querySelector('[data-st="undo"]'), r = w.querySelector('[data-st="redo"]'); if (u) u.disabled = hi <= 0; if (r) r.disabled = hi >= hist.length - 1;
    const sn = w.querySelector('[data-st="snap"]'); if (sn) { sn.classList.toggle('on', snapOn); sn.setAttribute('aria-pressed', snapOn); }
    const rb = w.querySelector('[data-st="voice"]'); if (rb) { rb.classList.toggle('rec', !!rec); rb.querySelector('span').textContent = rec ? 'Stop' : 'Voice-over'; }
    w.querySelectorAll('[data-st-panel]').forEach(b => b.classList.toggle('on', b.dataset.stPanel === panel));
    paintTransport(); paintPanel(); hint(); }
  function hint(){ const h = $('#stHint'); if (!h) return; const c = cur(); h.textContent = rec ? 'Recording your voice over the song — press Stop when you are done. Headphones keep the song out of the recording.' : busy === 'save' ? 'Writing your new song…' : busy ? 'Opening…' : c ? (c.lane === 'main' ? 'Drag the white ends of the clip to shorten it. Split cuts it at the white line.' : 'Drag the clip to move it, or its white ends to shorten it.') : 'Tap a clip to select it. Tap anywhere on the timeline to move the white line.'; }

  /* ---------- the panels: Volume, Fade, Speed (for the selected clip) and Sound (for everything) ---------- */
  const row = (k, l, min, max, step, v, txt) => `<label class="st2-sl"><span>${l}<b data-st-val="${k}">${txt}</b></span><input type="range" data-st-set="${k}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${l}"></label>`;
  const FM = { gain: v => Math.round(v) + '%', fadeIn: v => +v ? (+v).toFixed(1) + ' s' : 'Off', fadeOut: v => +v ? (+v).toFixed(1) + ' s' : 'Off', speed: v => (v / 100).toFixed(2) + '×', bass: v => (v > 0 ? '+' : '') + v + ' dB', treble: v => (v > 0 ? '+' : '') + v + ' dB', reverb: v => +v ? v + '%' : 'Off' };
  function panelHTML(){ const c = cur(); if (panel === 'sound') return `<div class="st2-ph"><b>Sound of the whole song</b><button class="btn sm ghost" data-st="panelreset">Reset</button><button class="btn sm primary" data-st="panelclose">Done</button></div>${row('bass', 'Bass', -12, 12, 1, master.bass, FM.bass(master.bass))}${row('treble', 'Treble', -12, 12, 1, master.treble, FM.treble(master.treble))}${row('reverb', 'Reverb', 0, 100, 1, master.reverb, FM.reverb(master.reverb))}`;
    if (!c || !panel) return ''; const d = cdur(c), fmax = Math.max(.1, Math.min(12, Math.floor(d * 10) / 10)), head2 = t => `<div class="st2-ph"><b>${t}</b><button class="btn sm ghost" data-st="panelreset">Reset</button><button class="btn sm primary" data-st="panelclose">Done</button></div>`;
    if (panel === 'volume') return head2('Volume of this clip') + row('gain', 'Volume', 0, 200, 1, Math.round(c.gain * 100), FM.gain(c.gain * 100));
    if (panel === 'fade') return head2('Fade of this clip') + row('fadeIn', 'Fade in', 0, fmax, .1, Math.min(fmax, c.fadeIn).toFixed(1), FM.fadeIn(c.fadeIn)) + row('fadeOut', 'Fade out', 0, fmax, .1, Math.min(fmax, c.fadeOut).toFixed(1), FM.fadeOut(c.fadeOut));
    if (panel === 'speed') { const mainSrc = (clips.find(x => x.lane === 'main') || {}).src, a = mainSrc && src.get(mainSrc), b = src.get(c.src), can = c.lane === 'mix' && a && b && c.src !== mainSrc;
      return head2('Speed of this clip') + row('speed', 'Speed', 50, 200, 1, Math.round(c.speed * 100), FM.speed(c.speed * 100)) + `<div class="st2-chips">${[50, 75, 100, 125, 150, 200].map(v => `<button type="button" data-st-speed="${v}" class="${Math.round(c.speed * 100) === v ? 'on' : ''}">${(v / 100)}×</button>`).join('')}${can ? `<button type="button" data-st="match">Match the song’s tempo</button>` : ''}</div><p class="st2-note">Slower also sounds deeper, faster sounds higher.</p>`; }
    return ''; }
  function paintPanel(){ const p = $('#stPanel'); if (!p) return; if (panel !== 'sound' && !cur()) panel = ''; const key = panel + '|' + (panel === 'sound' ? '' : sel); if (!panel) { p.hidden = true; p.dataset.k = ''; p.innerHTML = ''; return; }
    if (p.dataset.k !== key || !p.innerHTML) { p.innerHTML = panelHTML(); p.dataset.k = key; p.hidden = false; p.querySelectorAll('input[type=range]').forEach(pc); return; }
    const c = cur(), vals = panel === 'sound' ? master : c ? { gain: c.gain * 100, fadeIn: c.fadeIn, fadeOut: c.fadeOut, speed: c.speed * 100 } : {};
    p.querySelectorAll('[data-st-set]').forEach(i => { const k = i.dataset.stSet; if (Math.abs(+i.value - +vals[k]) > .051) i.value = vals[k]; pc(i); const b = p.querySelector(`[data-st-val="${k}"]`); if (b) b.textContent = FM[k](+vals[k]); });
    p.querySelectorAll('[data-st-speed]').forEach(b => b.classList.toggle('on', c && Math.round(c.speed * 100) === +b.dataset.stSpeed)); }
  const pc = i => i.style.setProperty('--p', ((+i.value - +i.min) / Math.max(1e-6, +i.max - +i.min) * 100) + '%');
  function setFromPanel(k, v, done){ if (panel === 'sound') { master[k] = +v; if (play) setMaster(play.ch); if (done) { snap(); } paintPanel(); return; } const c = cur(); if (!c) return;
    setClip(c.id, k === 'gain' ? { gain: v / 100 } : k === 'speed' ? { speed: v / 100 } : { [k]: +v }, !done); if (!done) paintPanel(); }
  function resetPanel(){ if (panel === 'sound') { master = { bass: 0, treble: 0, reverb: 0 }; if (play) setMaster(play.ch); snap(); paint(); return; } const c = cur(); if (!c) return; setClip(c.id, panel === 'volume' ? { gain: 1 } : panel === 'fade' ? { fadeIn: 0, fadeOut: 0 } : { speed: 1 }); }
  function matchTempo(){ const c = cur(); if (!c) return; const m = clips.find(x => x.lane === 'main'); if (!m) return; beatsOf(m.src); beatsOf(c.src); const a = src.get(m.src).bpm * m.speed, b = src.get(c.src).bpm; if (!a || !b) return toast('Wave could not find a steady beat in one of the two songs');
    let r = a / b; while (r > 1.42) r /= 2; while (r < .71) r *= 2; setClip(c.id, { speed: clampN(r, .5, 2) }); toast(`Second song: ${b.toFixed(0)} → ${(b * r).toFixed(0)} beats a minute, like the song`, 3200); }

  /* ---------- the page ---------- */
  const tool = (a, icon, label, need, extra) => `<button type="button" class="st2-tool" data-st="${a}"${need ? ` data-st-need="${need}"` : ''}${extra || ''}>${ic(icon, 20)}<span>${label}</span></button>`;
  function pickerHTML(){
    const all = S.media.filter(m => m.kind !== 'video' && m.blob instanceof Blob && (!m.user || m.user === S.user)), k = q.trim().toLowerCase(), list = (k ? all.filter(m => (m.title + ' ' + m.artist).toLowerCase().includes(k)) : all).sort((a, b) => a.title.localeCompare(b.title)).slice(0, 300);
    return `<div class="st-wrap st-empty" id="stWrap"><div class="st-hero glass"><div class="st-hero-ic">${ic('studio', 34)}</div><h2>Studio</h2><p>Cut a song, fade it, change its speed and volume, lay a second song or your own voice over it — then save it as a new song. Your original is never changed.</p>
      <div class="st-hero-btns"><button class="btn primary" data-st="file">${ic('upload', 17)}Open a file from this device</button></div></div>
      <div class="st-pick glass"><div class="st-pick-top"><b>Or pick one of your songs</b><label class="st-q">${ic('search', 15)}<input type="search" id="stQ" placeholder="Search your songs" value="${esc(q)}" autocomplete="off"></label></div>
      <div class="st-list" id="stList">${listHTML(list, all.length)}</div></div>
      <p class="st-busy" id="stBusy" hidden></p></div>`;
  }
  const listHTML = (list, n) => list.length ? list.map(m => `<button class="st-row" data-st-song="${m.id}">${songIcon(m)}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span><em>${fmtDur(m.duration)}</em></button>`).join('') : `<p class="st-none">${n ? 'No song matches that.' : 'You have no songs yet — add some on Home, or open a file here.'}</p>`;
  function editorHTML(){
    return `<div class="st2" id="stWrap">
      <div class="st2-top glass"><button class="iconbtn" data-st="close" aria-label="Close this song" title="Close this song">${ic('x', 18)}</button><input class="st2-name" id="stName" maxlength="120" value="${esc(ses.name)}" aria-label="Name of the new song" autocomplete="off" spellcheck="false">
        <button class="iconbtn" data-st="undo" aria-label="Undo" title="Undo (Ctrl+Z)">${ic('undo', 18)}</button><button class="iconbtn" data-st="redo" aria-label="Redo" title="Redo (Ctrl+Y)">${ic('redo', 18)}</button><button class="btn sm primary st2-save" data-st="save">${ic('save', 16)}<span>Save as a new song</span></button></div>
      <div class="st2-body glass">
        <div class="st2-trans"><span class="st2-time" id="stTime"></span>
          <div class="st2-pp"><button class="iconbtn" data-st="start" aria-label="Back to the start" title="Back to the start">${ic('prev', 18)}</button><button class="st2-play" data-st="play" aria-label="Play">${ic('play', 22)}</button><button class="iconbtn" data-st="end" aria-label="To the end" title="To the end">${ic('next', 18)}</button></div>
          <div class="st2-zoom"><button class="st2-chip" data-st="snap" aria-pressed="false" title="The white line, cuts and clips jump onto the song’s beats">${ic('beat', 15)}<span>Snap to beat</span></button><button class="iconbtn" data-st="zoomout" aria-label="Zoom out" title="Zoom out">${ic('zoomout', 17)}</button><button class="st2-chip" data-st="fit" title="Show the whole song">Fit</button><button class="iconbtn" data-st="zoomin" aria-label="Zoom in" title="Zoom in">${ic('zoomin', 17)}</button></div></div>
        <div class="st2-scroll" id="stScroll" tabindex="0" aria-label="Timeline"><div class="st2-space" id="stSpace"><canvas id="stCv" class="st2-cv"></canvas></div></div>
        <div class="st2-panel" id="stPanel" hidden></div>
        <div class="st2-bar" id="stBar" role="toolbar" aria-label="Tools">${tool('split', 'cut', 'Split')}${tool('delete', 'trash', 'Delete', 'clip')}<button type="button" class="st2-tool" data-st-panel="volume" data-st-need="clip">${ic('vol', 20)}<span>Volume</span></button><button type="button" class="st2-tool" data-st-panel="fade" data-st-need="clip">${ic('fadein', 20)}<span>Fade</span></button><button type="button" class="st2-tool" data-st-panel="speed" data-st-need="clip">${ic('speed', 20)}<span>Speed</span></button>${tool('dup', 'copy', 'Duplicate', 'clip')}<i class="st2-sep"></i>${tool('addsong', 'plus', 'Add a song')}${tool('voice', 'mic', 'Voice-over')}<button type="button" class="st2-tool" data-st-panel="sound">${ic('sliders', 20)}<span>Sound</span></button></div>
      </div>
      <p class="st2-hint" id="stHint"></p><p class="st-busy" id="stBusy" hidden></p></div>`;
  }
  function render(force){ const p = page(); if (!p) return; if (!force && p.dataset.st === (ses ? 'ed' : 'pick') && p.firstChild) { if (ses) { colours(); layout(); paint(); } else { const l = $('#stList'); if (l) refreshList(); } return; }
    p.dataset.st = ses ? 'ed' : 'pick'; p.innerHTML = ses ? editorHTML() : pickerHTML(); if (ses) wire(); }
  function refreshList(){ const all = S.media.filter(m => m.kind !== 'video' && m.blob instanceof Blob && (!m.user || m.user === S.user)), k = q.trim().toLowerCase(); const l = $('#stList'); if (l) l.innerHTML = listHTML((k ? all.filter(m => (m.title + ' ' + m.artist).toLowerCase().includes(k)) : all).sort((a, b) => a.title.localeCompare(b.title)).slice(0, 300), all.length); }
  function wire(){ const s = scroller(), cv = $('#stCv'); colours(); layout(); paint();
    s.addEventListener('scroll', () => draw(), { passive: true });
    try { if (ro) ro.disconnect(); ro = new ResizeObserver(() => { if (!ses || !shown()) return; layout(); draw(); }); ro.observe(s); } catch (e) {}
    s.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left); } else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); s.scrollLeft += e.deltaY; } }, { passive: false });
    const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('touchstart', e => { const t = e.touches[0]; if (!t || busy) return; const r = cv.getBoundingClientRect(), h = hit(t.clientX - r.left, t.clientY - r.top); if (h.zone === 'ruler' || (h.zone === 'clip' && (h.edge || (h.c.lane !== 'main' && h.c.id === sel)))) e.preventDefault(); }, { passive: false });
    cv.addEventListener('pointerdown', e => { if (busy || rec || (e.button && e.pointerType === 'mouse')) return; const [x, y] = at(e), h = hit(x, y), mouse = e.pointerType === 'mouse'; drag = null;
      if (h.zone === 'ruler') { drag = { kind: 'scrub' }; seek(snapT(tOf(x), null, true)); }
      else if (h.zone === 'clip') { const c = h.c; if (h.edge) drag = { kind: 'trim' + h.edge, id: c.id, x0: x, o: { ...c } }; else if (c.lane !== 'main' && (mouse || c.id === sel)) drag = { kind: 'move', id: c.id, x0: x, y0: y, o: { ...c } }; else drag = { kind: 'tap', id: c.id, x0: x, y0: y };
        if (mouse && sel !== c.id) { sel = c.id; paint(); } }
      else drag = { kind: 'tap', id: '', x0: x, y0: y };
      if (drag && drag.kind !== 'tap') { try { cv.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); } });
    cv.addEventListener('pointermove', e => { const [x, y] = at(e); if (!drag) { if (e.pointerType === 'mouse') { const h = hit(x, y); cv.style.cursor = h.zone === 'clip' ? (h.edge ? 'ew-resize' : h.c.lane !== 'main' ? 'grab' : 'pointer') : h.zone === 'ruler' ? 'col-resize' : 'default'; } return; }
      if (drag.kind === 'scrub') return seek(snapT(tOf(x), null, true)); if (drag.kind === 'tap') return; const c = byId(drag.id), o = drag.o; if (!c) return; const dx = x - drag.x0; if (!drag.moved && Math.abs(dx) < 3) return; drag.moved = true; const dt = dx / pps, sc = src.get(c.src);
      if (drag.kind === 'move') { let a = Math.max(0, o.at + dt); const d = cdur(c), s1 = snapT(a, c.id), s2 = snapT(a + d, c.id) - d; a = Math.abs(s1 - a) <= Math.abs(s2 - a) ? s1 : Math.max(0, s2); c.at = a; }
      else if (drag.kind === 'triml') { if (c.lane === 'main') c.in = clampN(o.in + dt * o.speed, 0, o.out - MINLEN * o.speed); else { const left = snapT(clampN(o.at + dt, o.at - o.in / o.speed, o.at + cdur(o) - MINLEN), c.id); c.in = clampN(o.in + (left - o.at) * o.speed, 0, o.out - MINLEN * o.speed); c.at = o.at + (c.in - o.in) / o.speed; } tidy(c); if (c.lane === 'main') reflow(); }
      else { const right = snapT(o.at + cdur(o) + dt, c.id); c.out = clampN(o.in + (right - o.at) * o.speed, o.in + MINLEN * o.speed, sc ? sc.buf.duration : o.out); tidy(c); if (c.lane === 'main') reflow(); }
      layout(); draw(); });
    const up = e => { const d = drag; drag = null; if (!d) return; const [x, y] = at(e);
      if (d.kind === 'scrub') return; if (d.moved) return commit();
      if (Math.abs(x - d.x0) > 8 || Math.abs(y - (d.y0 == null ? y : d.y0)) > 8) return;   // (the timeline was being scrolled, not tapped)
      if (d.id) { if (sel !== d.id) sel = d.id; } else if (hit(x, y).zone !== 'ruler') { sel = ''; if (panel !== 'sound') panel = ''; }
      head = clampN(snapT(tOf(x), null, true), 0, total()); if (play) playFrom(head); paint(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { const d = drag; drag = null; if (d && d.moved) commit(); });
    cv.addEventListener('dblclick', e => { const [x, y] = at(e), h = hit(x, y); if (h.zone === 'clip') { sel = h.c.id; panel = 'volume'; paint(); } });
  }
  function setBusy(b, text){ busy = b; const el = $('#stBusy'), w = $('#stWrap'); if (el) { el.hidden = !b; el.textContent = text || ''; } if (w) w.classList.toggle('lock', !!b); hint(); }

  /* ---------- opening, adding a second song, recording a voice ---------- */
  async function openSong(m){
    if (busy) return false; try { if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); } } catch (e) { toast('This device can’t open the Studio'); return false; }
    setBusy('open', `Opening “${m.title}”…`);
    try { if (m.blob.size > 400e6) throw new Error('big'); const buf = await decode(m.blob); if (!buf || !buf.length) throw new Error('empty'); if (buf.duration > maxMin() * 60) throw new Error('long');
      stopAudio(); src = new Map(); clips = []; seq = 0; master = { bass: 0, treble: 0, reverb: 0 }; hist = []; hi = -1; sel = ''; head = 0; panel = ''; snapOn = false; fitted = true; rec = null;
      ses = { id: m.id || '', title: m.title, artist: /^unknown/i.test(m.artist || '') ? '' : (m.artist || ''), name: m.title + ' (edit)', icon: m.icon || null };
      const sid = addSource(buf, m.title); clips.push({ id: newId(), lane: 'main', src: sid, in: 0, out: buf.duration, at: 0, gain: 1, fadeIn: 0, fadeOut: 0, speed: 1 }); snap(); busy = ''; render(true); return true;
    } catch (e) { busy = ''; ses = ses && clips.length ? ses : null; render(true); toast(e.message === 'long' ? `That one is too long for the Studio (${maxMin()} minutes at most${PHONE_VOLUME ? ' on a phone' : ''})` : e.message === 'big' ? 'That file is too big for the Studio' : 'Wave couldn’t open that file as sound', 3600); return false; }
  }
  async function addSong(m){ if (busy || !ses) return false; setBusy('open', `Opening “${m.title}”…`);
    try { if (m.blob.size > 400e6) throw new Error('big'); const buf = await decode(m.blob); if (!buf || !buf.length) throw new Error('empty'); if (buf.duration > maxMin() * 60) throw new Error('long');
      const sid = addSource(buf, m.title), c = { id: newId(), lane: 'mix', src: sid, in: 0, out: buf.duration, at: Math.max(0, head >= total() - .05 ? 0 : head), gain: 1, fadeIn: 0, fadeOut: 0, speed: 1 }; clips.push(c); sel = c.id; setBusy(''); commit(); toast('Second song added underneath — drag it to where it should start', 3200); return true;
    } catch (e) { setBusy(''); toast(e.message === 'long' ? 'That one is too long for the Studio' : 'Wave couldn’t open that file as sound', 3200); return false; } }
  function pickSecond(){ const all = S.media.filter(m => m.kind !== 'video' && m.blob instanceof Blob && (!m.user || m.user === S.user)).sort((a, b) => a.title.localeCompare(b.title));
    openModal(`<h3>Add a song underneath</h3><p class="m-note">It plays together with your song — a mashup. Move it, cut it and set its volume like any other clip.</p><label class="st-q st2-mq">${ic('search', 15)}<input type="search" id="stQ2" placeholder="Search your songs" autocomplete="off"></label><div class="st-list st2-mlist" id="stList2"></div><div class="m-row"><button class="btn ghost" id="stFile2">${ic('upload', 15)}A file from this device</button><button class="btn primary" data-m="close">Cancel</button></div>`);
    const fill = () => { const k = ($('#stQ2').value || '').trim().toLowerCase(), list = (k ? all.filter(m => (m.title + ' ' + m.artist).toLowerCase().includes(k)) : all).slice(0, 200); $('#stList2').innerHTML = list.length ? list.map(m => `<button class="st-row" data-st-add="${m.id}">${songIcon(m)}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span><em>${fmtDur(m.duration)}</em></button>`).join('') : `<p class="st-none">${all.length ? 'No song matches that.' : 'You have no songs yet.'}</p>`; };
    fill(); $('#stQ2').oninput = fill; $('#stList2').onclick = e => { const b = e.target.closest('[data-st-add]'); if (!b) return; const m = mediaById(b.dataset.stAdd); closeModal(); if (m) addSong(m); };
    $('#stFile2').onclick = () => { closeModal(); pickFile(f => addSong({ title: f.name.replace(/\.[^.]+$/, ''), artist: '', blob: f })); }; }
  function pickFile(then){ const i = document.createElement('input'); i.type = 'file'; i.accept = 'audio/*,video/*,.mp3,.m4a,.wav,.flac,.ogg,.opus,.aac,.mp4,.webm'; i.onchange = () => { const f = i.files && i.files[0]; if (f) then(f); }; i.click(); }
  async function voice(){
    if (rec) return stopRec(); if (busy || !ses) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return toast('This device can’t record sound here');
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { return toast('Wave could not use the microphone — allow the microphone for Wave, then press Voice-over again', 4200); }
    let mr; try { mr = new MediaRecorder(stream); } catch (e) { stream.getTracks().forEach(t => t.stop()); return toast('This device can’t record sound here'); }
    const chunks = [], at = head >= total() - .05 ? 0 : head; mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = async () => { stream.getTracks().forEach(t => t.stop()); const was = rec; rec = null; stopAudio(); if (!was || was.cancel || !chunks.length) { layout(); paint(); return; }
      setBusy('open', 'Adding your recording…'); try { const buf = await decode(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); if (!buf || buf.duration < .15) throw new Error('short'); const sid = addSource(buf, 'Your voice'), c = { id: newId(), lane: 'voice', src: sid, in: 0, out: buf.duration, at, gain: 1, fadeIn: 0, fadeOut: 0, speed: 1 }; clips.push(c); sel = c.id; head = at; setBusy(''); commit(); }
      catch (e) { setBusy(''); layout(); paint(); toast('Wave couldn’t read that recording — try once more'); } };
    rec = { mr, stream, at }; sel = ''; panel = ''; head = at; layout(); try { mr.start(); } catch (e) { rec = null; stream.getTracks().forEach(t => t.stop()); return toast('This device can’t record sound here'); }
    await playFrom(at); if (!play) { const t0 = performance.now(); play = { t0: ac.currentTime, from: at, ch: { out: { disconnect(){} } }, nodes: [] }; loop(); }   // (nothing to play along to: the line still runs)
    paint(); }
  function stopRec(cancel){ if (!rec) return; rec.cancel = !!cancel; try { rec.mr.stop(); } catch (e) { rec.stream.getTracks().forEach(t => t.stop()); rec = null; stopAudio(); paint(); } }
  function close(){ stopRec(true); stopAudio(); ses = null; src = new Map(); clips = []; hist = []; hi = -1; sel = ''; head = 0; panel = ''; busy = ''; try { if (ro) ro.disconnect(); } catch (e) {} render(true); }
  async function save(){
    if (busy || !ses || !S.user || !clips.length) return false; if (rec) stopRec(); const name = (($('#stName') || {}).value || ses.name || '').trim() || ses.title + ' (edit)', artist = (ses.artist || '').trim() || 'Unknown artist';
    stopAudio(); setBusy('save', 'Writing your new song…'); await new Promise(r => setTimeout(r, 30));
    try { const { out, g } = await mixdown(), blob = wav(out, g), file = new File([blob], name.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 100) + '.wav', { type: 'audio/wav' });
      const before = new Set(S.media.map(m => m.id)); await addFiles([file]); const m = S.media.find(x => !before.has(x.id)); if (!m) throw new Error('add');
      m.title = name.slice(0, 120); m.artist = artist.slice(0, 120); if (ses.icon) m.icon = ses.icon; m.studio = true; if (!m.duration) m.duration = out.duration; await DB.put('media', m);
      try { renderQueue(); renderPlaylistsPage(); } catch (e) {} setBusy(''); saved(m); return true;
    } catch (e) { setBusy(''); toast('Wave couldn’t save that — this device may be out of space or memory', 4200); return false; }
  }
  function saved(m){ const pls = sortedPls();
    openModal(`<h3>Saved</h3><p class="m-note">“${esc(m.title)}” is a new song in your queue (${fmtDur(m.duration)} · ${fmtBytes(m.size || 0)}). Your original wasn’t changed.</p>
      ${pls.length ? `<div class="mk-l">Add it to a playlist<div class="st-pls">${pls.map(p => `<button type="button" class="st-chip" data-st-pl="${p.id}">${esc(p.name)}</button>`).join('')}</div></div>` : ''}
      <div class="m-row"><button class="btn ghost" data-m="close">Keep editing</button><button class="btn primary" id="stPlayNew">${ic('play', 15)}Play it</button></div>`);
    $$('[data-st-pl]').forEach(b => b.onclick = async () => { const p = plById(b.dataset.stPl); if (!p) return; await addToPlaylist(p, [m.id], true); b.classList.add('on'); b.disabled = true; });
    $('#stPlayNew').onclick = () => { closeModal(); const p = S.playlists.find(x => x.songs.includes(m.id)); if (p) Player.start(p.songs, { type: 'playlist', id: p.id }, m.id); else Player.start([m.id], { type: 'mix', name: 'Studio' }, m.id); }; }

  /* ---------- clicks and keys ---------- */
  function act(a){
    switch (a) {
      case 'file': pickFile(f => openSong({ title: f.name.replace(/\.[^.]+$/, ''), artist: '', blob: f })); break;
      case 'close': if (hi > 0) confirmBox('Close this song?', 'What you changed here is not saved yet. Your original song stays as it is.', 'Close', true).then(ok => { if (ok) close(); }); else close(); break;
      case 'play': toggle(); break; case 'start': seek(0); follow(); draw(); break; case 'end': if (play) { stopAudio(); } head = total(); follow(); paint(); break;
      case 'undo': travel(-1); break; case 'redo': travel(1); break; case 'save': save(); break;
      case 'split': split(); break; case 'delete': del(); break; case 'dup': dup(); break;
      case 'addsong': pickSecond(); break; case 'voice': voice(); break; case 'match': matchTempo(); break;
      case 'snap': snapOn = !snapOn; if (snapOn) { const m = clips.find(c => c.lane === 'main'); if (m) { beatsOf(m.src); const s = src.get(m.src); toast(s.bpm ? `Snap to beat is on — about ${Math.round(s.bpm)} beats a minute` : 'Wave could not find a steady beat in this song', 2600); if (!s.beats.length) snapOn = false; } } paint(); break;
      case 'zoomin': zoomBy(1.5); break; case 'zoomout': zoomBy(1 / 1.5); break; case 'fit': fit(); break;
      case 'panelclose': panel = ''; paint(); break; case 'panelreset': resetPanel(); break;
    } }
  document.addEventListener('click', e => { if (!shown()) return; const t = e.target.closest ? e.target : null; if (!t) return; let b;
    if ((b = t.closest('[data-st-song]'))) { const m = mediaById(b.dataset.stSong); if (m) openSong(m); }
    else if ((b = t.closest('[data-st-panel]'))) { if (b.disabled) return; panel = panel === b.dataset.stPanel ? '' : b.dataset.stPanel; paint(); }
    else if ((b = t.closest('[data-st-speed]'))) { const c = cur(); if (c) setClip(c.id, { speed: +b.dataset.stSpeed / 100 }); }
    else if ((b = t.closest('[data-st]'))) { if (!b.disabled) act(b.dataset.st); } });
  document.addEventListener('input', e => { if (!shown()) return; const t = e.target; if (t.id === 'stQ') { q = t.value; refreshList(); } else if (t.id === 'stName' && ses) ses.name = t.value; else if (t.dataset && t.dataset.stSet) { pc(t); setFromPanel(t.dataset.stSet, +t.value, false); } });
  document.addEventListener('change', e => { if (!shown()) return; const t = e.target; if (t.dataset && t.dataset.stSet) setFromPanel(t.dataset.stSet, +t.value, true); });
  function key(e){   // called first by Wave's shortcuts while the Studio is the open page; true = "mine"
    if (!shown() || !ses || $('#modal.on')) return false; const t = e.target, typing = t && (t.tagName === 'INPUT' && t.type !== 'range' || t.tagName === 'TEXTAREA' || t.isContentEditable); if (typing) return false;
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); travel(e.shiftKey ? 1 : -1); return true; } if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); travel(1); return true; }
    if (mod && (k === 'b' || k === 'B')) { e.preventDefault(); split(); return true; } if (mod && (k === 's' || k === 'S')) { e.preventDefault(); save(); return true; } if (mod) return false;
    if (k === ' ' || e.code === 'Space') { e.preventDefault(); toggle(); return true; }
    if (k === 's' || k === 'S') { e.preventDefault(); split(); return true; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); del(); return true; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') { if (t && t.type === 'range') return true; e.preventDefault(); seek(head + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 5 : 1)); follow(); draw(); return true; }
    if (k === 'Home') { e.preventDefault(); seek(0); follow(); draw(); return true; } if (k === 'End') { e.preventDefault(); head = total(); follow(); paint(); return true; }
    if (k === '+' || k === '=') { zoomBy(1.5); return true; } if (k === '-') { zoomBy(1 / 1.5); return true; }
    if (k === 'Escape' && (sel || panel)) { sel = ''; panel = ''; paint(); return true; }
    return false; }
  function leave(){ if (rec) stopRec(); if (play) { head = Math.min(total(), pos()); stopAudio(); } }
  return { render, leave, key, openSong, addSong, close, save, toggle, playFrom, split, del, dup, setClip, seek, travel, mixdown, voice, stopRec, matchTempo, findBeats, beatsOf, snapT, hit, xOf, tOf, zoomBy, fit, act,
    stop: () => stopAudio(), select(id){ sel = byId(id) ? id : ''; paint(); }, set snap(v){ snapOn = !!v; if (snapOn) { const m = clips.find(c => c.lane === 'main'); if (m) beatsOf(m.src); } paint(); }, set panel(v){ panel = v || ''; paint(); },
    get playing(){ return !!play; }, get open(){ return !!ses; }, get recording(){ return !!rec; },
    get state(){ return { clips: clips.map(c => ({ ...c, dur: cdur(c) })), sel, head, total: total(), pps, snap: snapOn, panel, hi, hist: hist.length, busy, master: { ...master }, lanes: lanes().map(l => l.id), bpm: (() => { const m = clips.find(c => c.lane === 'main'), s = m && src.get(m.src); return s ? s.bpm : 0; })() }; } };
})();

