/* =====================================================================
   Player — two audio elements (crossfade) through Web Audio (EQ, reverb, visualizer, volume)
   ===================================================================== */
const Bus = { video: null, onMusicPlay: null };   // lets the Cinema (cinema.js) and the music player stay out of each other's way
const Player = (() => {
  const els = [new Audio(), new Audio()];
  els.forEach(e => { e.preload = 'auto'; });
  const P = { active: 0, ids: [], order: [], i: -1, src: null, ctx: null, master: null, sleepGain: null, eq: null, dry: null, wet: null, conv: null, analyser: null,
    fades: [null, null], lvl: [1, 1], ft: [0, 0], xfading: false, failed: false, seeking: false, lastT: 0, renderedId: null, sleep: null, irs: {} };
  const st = () => S.settings;
  const el = () => els[P.active];
  /* iPhone has its own, much simpler playback path (the "s…" functions further down): ONE player, no hand-overs between two players,
     no muting, no automatic retries and nothing that touches the phone's sound settings. Computers and Android keep the engine below. */
  const SIMPLE = isIOS;
  P.want = null; P.wantTries = 0; P.wantAt = 0; P.back = false; P.ran = false; P.still = 0; P.endAt = 0; P.reTry = null; P.backAt = 0;
  P.holdOn = false; P.holdAt = 0; P.pausedAt = 0; P.stale = false;
  // what the listener wants ("play" or "pause"), kept separately from what the audio is doing, so a stuck song can be noticed and restarted
  P.intent = 'pause'; P.progAt = 0; P.progT = -1; P.tick = 0; P.skips = 0; P.errTry = null;
  const setIntent = v => { P.silAt = 0; P.silTries = 0; P.needOpen = false; P.intent = v; P.intentAt = P.progAt = Date.now(); P.stuckAt = 0; P.frozen = false; P.handFail = false; P.sysAt = 0; P.hold = false; P.quick = false; };
  P.hold = false; P.quick = false; P.intentAt = 0; P.dataAt = 0; P.lbl = '';
  const log = msg => { try { const e = els[P.active]; Log.add(`${msg} | p${P.active} rs${e.readyState} ns${e.networkState} ${e.paused ? 'paused' : 'run'}${e.muted ? ' muted' : ''}${e.ended ? ' ended' : ''} ${(e.currentTime || 0).toFixed(1)}/${isFinite(e.duration) ? e.duration.toFixed(0) : '?'} want:${P.intent}${P.hold ? ' HOLD' : ''}${P.holdOn ? ' SILENT-HOLD' : ''}${P.back ? ' BACK' : ''}${P.pendingSeek != null ? ' seek→' + (+P.pendingSeek).toFixed(1) : ''}${P.want != null ? ' want→' + (+P.want).toFixed(1) : ''}${AS ? ' as:' + (asState() || '?') : ''}${document.hidden ? ' bg' : ''}`); } catch (er) {} };
  P.pos = 0; P.seekTries = 0; P.seekAt = 0; P.hidAt = 0; P.stuckAt = 0; P.tries = 0; P.nextTry = 0; P.frozen = false; P.handFrom = -1; P.handAt = 0; P.handFail = false; P.selfAt = 0; P.sysAt = 0; P.sysInt = false; P.intAt = 0;
  const AS = isIOS && navigator.audioSession ? navigator.audioSession : null;   // iPhone: only looked at (for the log, and to tell "another app took the sound" from "headphones unplugged") — never changed
  const asState = () => (AS && typeof AS.state === 'string' ? AS.state : null);   // some iPhones have audioSession but no readable state (seen in a real log): then it is "unknown"
  const interrupted = () => asState() === 'interrupted';
  // "Hold": another app (TikTok, a call, Discord…) has the sound. Wave steps aside and waits — it never fights for the sound,
  // because every attempt to start would cut the other app off. It comes back when the phone says the other sound is over,
  // when the phone restarts the song itself, when you open Wave, or when you press play.
  const setHold = v => { if (!v) P.needOpen = false; if (P.hold !== v) { P.hold = v; log(v ? 'HOLD: another app has the sound' : 'hold over'); refresh(); } };
  function release(){ if (P.hold) { setHold(false); P.stuckAt = 0; } kick(); }
  if (AS) AS.addEventListener?.('statechange', () => {
    log('audio session → ' + (asState() || 'changed (state not readable on this phone)'));
    if (SIMPLE) {
      if (asState() === 'interrupted') { P.intAt = Date.now(); if (Date.now() - P.sysAt < 2500 && P.intent !== 'play' && st().autoResume) P.back = true; }
      else if (asState() === 'active') sBack('the other sound is over');
      return;
    }
    if (AS.state === 'interrupted') {
      P.intAt = Date.now();
      if (P.intent === 'play' && cur() && st().autoResume && (el().paused || Date.now() - P.sysAt < 2500)) { P.sysInt = true; setHold(true); }
    } else if (AS.state === 'active') release();
  });
  // Start a player.
  function go(e){
    if (SIMPLE) return sGo(e);
    P.selfAt = Date.now(); log('play()');
    try { Bus.onMusicPlay && Bus.onMusicPlay(); } catch (er) {}
    let pr; try { pr = e.play(); } catch (er) {}
    if (pr && pr.then) pr.then(() => applyPending(e)).catch(er => {
      log('play() refused: ' + (er && er.name));
      if (!er || er.name !== 'NotAllowedError' || e !== el() || P.intent !== 'play') return;
      if (interrupted()) setHold(true);
      else if (!P.stuckAt) { const now = Date.now(); P.stuckAt = now; P.tries = 0; P.nextTry = now + 600; P.quick = true; }   // refused for no visible reason: one quick second try
    });
    if (P.handFrom < 0) readySpare();   // after the song, so the song is the very first thing the phone is asked to play
  }
  // Start (again) whatever should be playing. Safe to call at any time; does nothing if you paused.
  function kick(){
    const e = el(); if (!cur() || P.intent !== 'play') return;
    if (e.ended) return onEnded(e);
    if (e.paused) go(e);
  }
  // An iPhone only lets a player start by itself once you've pressed play on it. Wave has two players (songs are handed from one to the other),
  // so the spare one gets "pressed" during your tap as well. It stays muted while it waits, so the lock screen never mistakes it for the song.
  function readySpare(){
    if (!isIOS || SIMPLE) return;
    const o = els[1 - P.active]; if (o.__unlocked) return;
    try { const pr = o.play(), ok = !o.paused; if (pr && pr.catch) pr.catch(() => {}); o.pause(); if (ok) o.__unlocked = true; } catch (er) {}
  }
  document.addEventListener('click', () => { if (isIOS && cur() && P.intent === 'play' && P.handFrom < 0) readySpare(); }, true);
  const keepMs = () => +st().keepReady < 0 ? Infinity : (+st().keepReady || 0) * 60000;
  const rest = () => { const ms = keepMs(); if (ms > 0) { Keep.start(); Keep.hold(ms); } else Keep.stop(); };   // after a pause: stay awake so the lock-screen Play button keeps working
  const cur = () => mediaById(P.order[P.i]);
  const peekNext = () => { if (!P.order.length) return null; const i = P.i < P.order.length - 1 ? P.i + 1 : st().repeat === 'all' ? 0 : -1; return i < 0 || i === P.i ? null : mediaById(P.order[i]); };   // (the song that plays after this one, if any)
  function ensureCtx(){
    if (P.ctx || P.failed || !st().fxEngine || isIOS) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw 0;
      const c = window.WaveAndroid ? new AC({ latencyHint: 'playback' }) : new AC();
      const low = c.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 220;
      const mid = c.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1200; mid.Q.value = .9;
      const high = c.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 4500;
      const dry = c.createGain(), wet = c.createGain(), conv = c.createConvolver(), master = c.createGain(), sleepGain = c.createGain(), analyser = c.createAnalyser();
      analyser.fftSize = 2048; analyser.smoothingTimeConstant = .8;
      low.connect(mid); mid.connect(high); high.connect(dry); high.connect(conv); conv.connect(wet);
      dry.connect(master); wet.connect(master); master.connect(sleepGain); analyser.connect(c.destination);
      const mono = c.createGain(); mono.channelCount = 1; mono.channelCountMode = 'explicit'; mono.channelInterpretation = 'speakers'; mono.connect(c.destination);   // Mono audio: left and right are mixed into one, and that goes to both ears
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .003; lim.release.value = .25;   // past 100%: keeps the loudest bits from crackling
      const direct = c.createGain(), limIn = c.createGain(), limOut = c.createGain(); limIn.gain.value = 0; limOut.gain.value = .93;   // (build 66: both ways to the speakers stay plugged in — up to 100% the plain one is open, past it the limiter's; they are faded over, never unplugged: that was a click each time the volume crossed 100%)
      sleepGain.connect(direct); direct.connect(analyser); sleepGain.connect(limIn); limIn.connect(lim); lim.connect(limOut); limOut.connect(analyser);
      const pre = c.createGain(); pre.connect(low);   // (both players meet here; the pitch shifter goes between this and the EQ when a playlist asks for it)
      els.forEach((e, k) => { const s = c.createMediaElementSource(e), g = c.createGain(); s.connect(g); g.connect(pre); P.fades[k] = g; g.gain.value = P.lvl[k]; e.volume = 1; });
      // 8D: the music slowly circles around your head (one full turn every 8 seconds). Two slow waves move a 3D sound source
      // in a circle; it's only in the path while a playlist with 8D on is playing.
      let pan = null;
      try {
        pan = c.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0; pan.channelCount = 1; pan.channelCountMode = 'explicit';
        if (!pan.positionX) throw 0;
        pan.positionX.value = 0; pan.positionY.value = 0; pan.positionZ.value = 0;
        const ox = c.createOscillator(), oz = c.createOscillator(), gx = c.createGain(), gz = c.createGain();
        oz.setPeriodicWave(c.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0])));   // (a cosine: together with the sine it draws a circle)
        ox.frequency.value = oz.frequency.value = 1 / 8; gx.gain.value = gz.gain.value = 1.6;
        ox.connect(gx); gx.connect(pan.positionX); oz.connect(gz); gz.connect(pan.positionZ);
        const t0 = c.currentTime + .05; ox.start(t0); oz.start(t0);
        pan.connect(sleepGain);
      } catch (e) { pan = null; }
      Object.assign(P, { ctx: c, master, sleepGain, eq: [low, mid, high], dry, wet, conv, analyser, lim, direct, limIn, gainSet: false, mono, isMono: false, boosted: false, pan, is8d: false, pre, shift: null, shifting: false, shiftLoad: null });
    } catch (e) { P.failed = true; }
    applyAudio();
  }
  function impulse(room){
    if (P.irs[room]) return P.irs[room];
    const c = P.ctx, len = { room: .9, hall: 2.4, cathedral: 4.8 }[room] || 2.4, n = Math.floor(c.sampleRate * len), buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, room === 'room' ? 3.2 : 2.4); }
    return P.irs[room] = buf;
  }
  const plFx = () => { const p = P.src?.type === 'playlist' ? plById(P.src.id) : null; return p ? (p.fx || null) : (P.src && S.settings.anyFx && typeof S.settings.anyFx === 'object' ? S.settings.anyFx : null); };   // (outside a playlist: the settings kept for "everything else")
  const on8d = () => !!(plFx() && plFx().e8d);
  // The pitch shifter (an audio worklet). It stretches the sound in time with a phase vocoder (each note's frequencies are kept
  // together, so it doesn't warble), then plays the stretched sound back faster or slower — same length as before, pitch moved.
  const SHIFTER = `  class WavePitch extends AudioWorkletProcessor {
    static get parameterDescriptors(){ return [{ name: 'ratio', defaultValue: 1, minValue: .25, maxValue: 4, automationRate: 'k-rate' }]; }
    constructor(){
      super();
      const N = this.N = 2048, H = N / 2; this.Ha = N / 8; this.FQ = 1 << 16;
      this.win = new Float64Array(N); for (let k = 0; k < N; k++) this.win[k] = .5 - .5 * Math.cos(2 * Math.PI * k / N);
      this.rev = new Uint32Array(N); for (let i = 0, j = 0; i < N; i++) { this.rev[i] = j; let b = N >> 1; while (b && (j & b)) { j ^= b; b >>= 1; } j |= b; }
      this.cs = new Float64Array(H); this.sn = new Float64Array(H); for (let i = 0; i < H; i++) { this.cs[i] = Math.cos(2 * Math.PI * i / N); this.sn[i] = Math.sin(2 * Math.PI * i / N); }
      this.re = new Float64Array(N); this.im = new Float64Array(N); this.mag = new Float64Array(H + 1); this.ph = new Float64Array(H + 1); this.peak = new Int32Array(H + 1);
      const mk = () => ({ inp: new Float64Array(N), last: new Float64Array(H + 1), syn: new Float64Array(H + 1), ola: new Float64Array(3 * N), nrm: new Float64Array(3 * N), q: new Float64Array(this.FQ) });
      this.ch = [mk(), mk()]; this.ip = 0; this.fill = 0; this.since = 0; this.hsAcc = 0; this.qw = 0; this.qr = 0; this.first = true;
    }
    fft(inv){
      const N = this.N, re = this.re, im = this.im, rev = this.rev, cs = this.cs, sn = this.sn;
      for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let size = 2; size <= N; size <<= 1) {
        const half = size >> 1, st = N / size;
        for (let i = 0; i < N; i += size) for (let j = 0, t = 0; j < half; j++, t += st) {
          const wr = cs[t], wi = inv ? sn[t] : -sn[t], a = i + j, b = a + half, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        }
      }
    }
    // one frame: stretch time by Hs/Ha with a phase-locked phase vocoder, add it into the output
    frame(c, Hs){
      const N = this.N, H = N / 2, Ha = this.Ha, re = this.re, im = this.im, win = this.win, mag = this.mag, ph = this.ph, pk = this.peak, TAU = 2 * Math.PI;
      for (let k = 0, j = this.ip; k < N; k++, j = (j + 1) & (N - 1)) { re[k] = c.inp[j] * win[k]; im[k] = 0; }   // (oldest sample first)
      this.fft(false);
      for (let k = 0; k <= H; k++) { mag[k] = Math.hypot(re[k], im[k]); ph[k] = Math.atan2(im[k], re[k]); }
      for (let k = 0; k <= H; k++) pk[k] = (k === 0 || mag[k] > mag[k - 1]) && (k === H || mag[k] >= mag[k + 1]) ? 1 : 0;
      for (let k = 0; k <= H; k++) if (pk[k]) {   // peaks: advance by their true frequency
        const om = TAU * k / N; let d = ph[k] - c.last[k] - om * Ha; d -= TAU * Math.round(d / TAU);
        c.syn[k] = this.first ? ph[k] : c.syn[k] + (om + d / Ha) * Hs;
      }
      for (let k = 0; k <= H; k++) if (!pk[k]) {   // the rest follow the peak they belong to (walk uphill)
        let q = k; for (let s = 0; s < 64 && !pk[q]; s++) q = (q < H && mag[q + 1] > mag[q]) ? q + 1 : (q > 0 && mag[q - 1] > mag[q]) ? q - 1 : q;
        c.syn[k] = pk[q] ? c.syn[q] + ph[k] - ph[q] : ph[k];
      }
      for (let k = 0; k <= H; k++) { c.last[k] = ph[k]; re[k] = mag[k] * Math.cos(c.syn[k]); im[k] = mag[k] * Math.sin(c.syn[k]); }
      for (let k = H + 1; k < N; k++) { re[k] = re[N - k]; im[k] = -im[N - k]; }
      this.fft(true);
      for (let k = 0; k < N; k++) { c.ola[k] += win[k] * re[k] / N; c.nrm[k] += win[k] * win[k]; }
      for (let k = 0; k < Hs; k++) { c.q[(this.qw + k) % this.FQ] = c.nrm[k] > 1e-3 ? c.ola[k] / c.nrm[k] : 0; }   // finished samples
      c.ola.copyWithin(0, Hs); c.ola.fill(0, c.ola.length - Hs); c.nrm.copyWithin(0, Hs); c.nrm.fill(0, c.nrm.length - Hs);
    }
    process(ins, outs, prm){
      const inp = ins[0], out = outs[0], n = out[0].length, r = prm.ratio[0], N = this.N, Ha = this.Ha, FQ = this.FQ;
      for (let i = 0; i < n; i++) {
        for (let ch = 0; ch < 2; ch++) this.ch[ch].inp[this.ip] = inp && inp.length ? (inp[ch] || inp[0])[i] : 0;
        this.ip = (this.ip + 1) & (N - 1);
        if (this.fill < N) this.fill++;
        if (++this.since >= Ha && this.fill >= N) {
          this.since = 0; this.hsAcc += Ha * r; const Hs = Math.max(1, Math.floor(this.hsAcc)); this.hsAcc -= Hs;
          for (let ch = 0; ch < 2; ch++) this.frame(this.ch[ch], Hs);
          this.qw = (this.qw + Hs) % FQ; this.first = false;
        }
        // play the stretched sound back r times faster: same length as the input, pitch moved by r
        const avail = (this.qw - Math.floor(this.qr) + FQ) % FQ;
        for (let ch = 0; ch < out.length; ch++) {
          const q = this.ch[Math.min(ch, 1)].q, a = Math.floor(this.qr), t = this.qr - a;
          out[ch][i] = avail > 2 ? q[a % FQ] * (1 - t) + q[(a + 1) % FQ] * t : 0;
        }
        if (avail > 2) { this.qr += r; if (this.qr >= FQ) this.qr -= FQ; }
        if (avail > N * 6) this.qr = (this.qw - N * 2 + FQ) % FQ;   // (never fall far behind)
      }
      return true;
    }
  }
  registerProcessor('wave-pitch', WavePitch);`;
  function setShift(ratio){
    if (!P.pre) return;
    const on = Math.abs(ratio - 1) > .001;
    if (on && !P.shift) {   // load the shifter the first time it's needed, then try again
      if (!P.shiftLoad && P.ctx.audioWorklet) P.shiftLoad = P.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([SHIFTER], { type: 'application/javascript' })))
        .then(() => { P.shift = new AudioWorkletNode(P.ctx, 'wave-pitch', { outputChannelCount: [2] }); P.shift.connect(P.eq[0]); applyAudio(); }).catch(() => {});
      return;
    }
    if (P.shift) P.shift.parameters.get('ratio').value = on ? ratio : 1;
    if (on === P.shifting) return;
    try { P.pre.disconnect(); P.pre.connect(on ? P.shift : P.eq[0]); P.shifting = on; } catch (e) {}
  }
  // what a playlist's sound settings ask for: speed (with or without its pitch), a separate pitch, and reverb
  function soundFor(s){
    const fx = plFx(), sp = fx && +fx.speed > 0 ? clamp(+fx.speed, .5, 1.5) : 1, semi = fx ? clamp(+fx.pitch || 0, -12, 12) : 0;
    if (!fx || (Math.abs(sp - 1) < .001 && !semi && !fx.link)) return { rate: clamp((+s.speed || 100) / 100, .25, 4), keep: s.keepPitch, ratio: 1 };   // (nothing set: Settings → Playback decides)
    if (fx.link) return { rate: sp, keep: false, ratio: 1 };   // pitch follows speed, like slowed / nightcore songs (the browser does it: best quality)
    return { rate: sp, keep: true, ratio: Math.pow(2, semi / 12) };
  }
  function set8D(on){ if (!P.pan || P.is8d === on) return; try { P.master.disconnect(); P.master.connect(on ? P.pan : P.sleepGain); P.is8d = on; } catch (e) {} }
  function fxFor(){ const fx = plFx(), r = clamp(+(fx && fx.reverb) || 0, 0, 100); return { reverb: Math.max(r, on8d() ? 14 : 0), room: (fx && ['room', 'hall', 'cathedral'].includes(fx.room)) ? fx.room : 'hall' }; }   // (8D adds a little room by itself)
  const canFade = () => !!P.master || CAN_SET_VOLUME;
  // (a playlist can have its own crossfade; without one, the app's setting is used)
  const xfSec = () => { const p = P.src?.type === 'playlist' ? plById(P.src.id) : null; return p && p.xfade != null ? Math.max(0, Math.min(12, +p.xfade || 0)) : (+st().crossfade || 0); };
  const songVol = () => 1;   // (build 57: a song's own volume was taken out — every song plays at your volume)
  const vol01 = () => S.pmute ? 0 : (PHONE_VOLUME ? 1 : st().volume / 100) * (P.duckBy || 1) * songVol();
  function duck(on){ const v = on ? .22 : 1; if ((P.duckBy || 1) === v) return; P.duckBy = v;
    if (P.master && P.ctx) { try { const a = vol01(), to = a <= 1 ? a * a : 2 * a - 1, g = P.master.gain, t = P.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); P.glideEnd = t + (on ? .14 : .5); g.linearRampToValueAtTime(to, P.glideEnd); boost(a > 1.001); return; } catch (e) {} }   // (a glide, not a jump: a jump is heard as a click)
    try { applyAudio(); } catch (e) {} }   // (while Wave Assistant listens, so it hears you and not the song)
  // up to 300% when the sound engine is on (it can make the sound louder than the file); otherwise 100%
  const volMax = () => PHONE_VOLUME ? 100 : (!isIOS && st().fxEngine && !P.failed && !!(window.AudioContext || window.webkitAudioContext)) ? 300 : 100;
  // the volume sliders: 100% sits in the middle. The left half is 0–100, the right half 100–300 (so the everyday part of the slider is not squeezed into a corner)
  const volPosMax = () => volMax() > 100 ? 200 : 100;
  const volToPos = v => { const M = volMax(); return M <= 100 ? Math.min(100, v) : v <= 100 ? v : 100 + (v - 100) * 100 / (M - 100); };
  const posToVol = p => { const M = volMax(); return M <= 100 ? Math.min(100, p) : p <= 100 ? p : Math.round(100 + (p - 100) * (M - 100) / 100); };
  const volPct = v => (volToPos(v) / volPosMax() * 100).toFixed(1);
  function boost(on){ if (!P.limIn || P.boosted === on) return; try { const t = P.ctx.currentTime, run = P.ctx.state === 'running'; for (const [g, v] of [[P.direct.gain, on ? 0 : 1], [P.limIn.gain, on ? 1 : 0]]) { g.cancelScheduledValues(t); if (run) { g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + .04); } else g.value = v; } P.boosted = on; } catch (e) {} }
  function setMono(on){ if (!P.mono || P.isMono === on) return; try { P.analyser.disconnect(); P.analyser.connect(on ? P.mono : P.ctx.destination); P.isMono = on; } catch (e) {} }
  function applyAudio(){
    const s = st(), v = vol01();
    if (P.master) {
      setMono(!!s.mono);
      { const g = P.master.gain, to = v <= 1 ? v * v : 2 * v - 1, t = P.ctx.currentTime;   // (past 100% it keeps getting louder at the same rate)
        try { g.cancelScheduledValues(t); } catch (e) {}
        if (P.glideEnd && t < P.glideEnd - .02) { g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, P.glideEnd); }   // (a glide is still on its way — it lands on the volume that is wanted NOW. Until build 62 it finished on the old volume: "mute" right after it left the music audible while the slider said 0)
        else if (!P.gainSet || P.ctx.state !== 'running') { g.value = to; P.gainSet = true; }   // (nothing is sounding yet: just set it)
        else { try { g.setTargetAtTime(to, t, .012); } catch (e) { g.value = to; } }   // (it starts from wherever the level is at that instant — no "set it here first", which could itself be a small step)
        P.gainTo = to; }
      boost(v > 1.001);
      P.eq[0].gain.value = s.eqBass; P.eq[1].gain.value = s.eqMid; P.eq[2].gain.value = s.eqTreble;
      const fx = fxFor(), w = fx.reverb / 100;
      if (P.conv.buffer !== impulse(fx.room)) P.conv.buffer = impulse(fx.room);
      P.wet.gain.value = w * 1.1; P.dry.gain.value = 1 - w * .45; set8D(on8d());
    } else els.forEach((e, k) => e.volume = clamp(P.lvl[k] * v, 0, 1));
    const snd = soundFor(s); setShift(P.master ? snd.ratio : 1);
    els.forEach(e => { e.playbackRate = snd.rate; e.preservesPitch = e.mozPreservesPitch = e.webkitPreservesPitch = snd.keep; });
  }
  function setLvl(k, v){ P.lvl[k] = v; clearInterval(P.ft[k]); if (P.fades[k]) { const g = P.fades[k].gain; g.cancelScheduledValues(P.ctx.currentTime); g.value = v; } else els[k].volume = clamp(v * vol01(), 0, 1); }
  function ramp(k, to, secs){
    if (secs <= 0 || !canFade()) return setLvl(k, to);
    if (P.fades[k]) { const g = P.fades[k].gain, t = P.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + secs); P.lvl[k] = to; return; }
    const from = P.lvl[k], start = performance.now(); clearInterval(P.ft[k]);
    P.ft[k] = setInterval(() => { const p = Math.min(1, (performance.now() - start) / (secs * 1000)); P.lvl[k] = from + (to - from) * p; els[k].volume = clamp(P.lvl[k] * vol01(), 0, 1); if (p >= 1) clearInterval(P.ft[k]); }, 40);
  }
  // smart shuffle: the same artist never comes twice in a row (as long as the songs allow it)
  const artKey = id => { const m = mediaById(id); return m ? String(m.artist || '').toLowerCase().split(/\s*(?:,|&| feat\.?| ft\.?| x )\s*/)[0].trim() || ('?' + id) : '?' + id; };
  function smartOrder(ids, first){
    const groups = new Map(); for (const id of ids) { if (id === first) continue; const k = artKey(id); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(id); }
    for (const g of groups.values()) for (let i = g.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [g[i], g[j]] = [g[j], g[i]]; }
    const out = first ? [first] : []; let last = first ? artKey(first) : null, left = ids.length - out.length;
    while (left > 0) {
      const live = [...groups.entries()].filter(([, g]) => g.length); let pool = live.filter(([k]) => k !== last); if (!pool.length) pool = live;
      const big = pool.reduce((a, b) => b[1].length > a[1].length ? b : a); let pick = big;
      if (big[1].length * 2 <= left) { let r = Math.random() * pool.reduce((n, [, g]) => n + g.length, 0); for (const e of pool) { r -= e[1].length; if (r < 0) { pick = e; break; } } }   // (the biggest group must go first only when it would otherwise be stuck together at the end)
      out.push(pick[1].pop()); last = pick[0]; left--; }
    return out;
  }
  function shuffled(ids, first){ if (st().shuffleSmart) return smartOrder(ids, first); const rest = ids.filter(x => x !== first); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } return first ? [first, ...rest] : rest; }

  function start(ids, src, startId){
    ids = ids.filter(id => mediaById(id)); if (!ids.length) return toast('Nothing to play here yet');
    let at = 0;   // "Resume each playlist": pressing play on a playlist goes back to the song and the spot you left it at
    if (!startId && src?.type === 'playlist' && st().plResume) { const r = PlPos.get(src.id), rm = r && mediaById(r.id); if (rm && ids.includes(r.id)) { startId = r.id; const d = rm.duration || 0; at = r.t > 4 && (!d || r.t < d - 8) ? r.t : 0; } }
    P.ids = ids.slice(); P.src = src; P.nextUp = []; P.guests = new Set(); if (src?.type === 'playlist') P.lastPl = src.id; applyAudio();
    if (st().shuffle && src?.type !== 'setlist') { P.order = shuffled(ids, startId || ids[Math.floor(Math.random() * ids.length)]); P.i = 0; }
    else { P.order = ids.slice(); P.i = Math.max(0, startId ? ids.indexOf(startId) : 0); }
    load(true, false, at);
  }
  // The old song is done: rewind the new one to its very start and make it audible.
  function bringIn(){
    const n = el(), o = els[1 - P.active]; P.handFrom = -1; P.xfading = false;
    if (n.muted) { P.selfAt = Date.now(); if (n.currentTime > 0) { try { n.currentTime = 0; } catch (er) {} } n.muted = false; P.lastT = 0; P.pos = 0; }
    o.muted = true;   // the finished player goes quiet for good, so the lock screen only ever follows the song that is on
  }
  function load(play, xfade, at, quiet){
    const m = cur(); if (!m) return stop();
    if (P.nextUp && P.nextUp.length) P.nextUp = P.nextUp.filter(id => id !== m.id);   // ("Play next": its turn has come)
    if (P.guests && P.guests.size) { const keep = id => id === m.id || !P.guests.has(id) || (P.nextUp || []).includes(id); if (!P.order.every(keep)) { P.order = P.order.filter(keep); P.i = P.order.indexOf(m.id); } for (const g of [...P.guests]) if (!P.order.includes(g)) P.guests.delete(g); }   // (a song that was only slipped in has played: it is not part of the round)
    try { Quiet.ahead(); } catch (e) {}   // (skip silent parts: this song and the next are listened to now)
    if (!(at > 0)) at = startAt(m);   // a trimmed song starts where its kept part starts
    if (SIMPLE) return sLoad(play, at, quiet);
    ensureCtx(); P.ctx?.resume?.();
    const s = st(), prevK = P.active, k = xfade ? 1 - prevK : prevK, e = els[k];
    if (!xfade) { els[1 - k].pause(); P.handFrom = -1; }
    e.muted = !!(play && xfade && !canFade()); if (!xfade) els[1 - k].muted = true;   // iPhone hand-over: the next song gets going silently, so two songs are never heard at once
    e.src = mediaURL(m); applyAudio(); P.lastT = P.pos = at || 0; P.progT = 0;   // a freshly loaded song only counts as moving once it really advances
    setPending(at > 0 ? at : null);   // applied as soon as the phone has loaded the file (iPhones load only when you press play)
    if (!play && !PHONE_VOLUME) { try { e.load(); } catch (er) {} }
    P.active = k; P.xfading = !!xfade;
    if (play) {
      if (xfade && canFade()) { const xs = xfSec() || 1; setLvl(k, 0); ramp(k, 1, xs); ramp(prevK, 0, xs); setTimeout(() => { if (P.active !== prevK) els[prevK].pause(); P.xfading = false; }, xs * 1000 + 150); }
      else if (xfade) { setLvl(k, 1); }   // iPhone hand-over: the old song plays to its very end while the new one gets going silently
      else { P.xfading = false; const smooth = s.smoothPause && canFade(); setLvl(k, smooth ? 0 : 1); if (smooth) ramp(k, 1, .35); }
      setIntent('play');
      if (xfade && !canFade()) { P.handFrom = prevK; P.handAt = Date.now(); }
      go(e);
      if (!quiet) Stats.play(m);
    } else setLvl(k, 1);
    saveResume(); render(); mediaSession();
  }
  // Jump to the remembered position. iPhones sometimes drop a jump that is made before the file is ready, so the target is kept
  // until the player has really been seen there, and the jump is repeated a few times if needed (never more than 6, at least 300 ms apart).
  const setPending = t => { P.pendingSeek = t; P.seekTries = 0; P.seekAt = 0; };
  function applyPending(e){
    if (P.pendingSeek == null || e !== el() || e.readyState < 1 || !isFinite(e.duration) || e.seeking) return;
    const t = Math.min(P.pendingSeek, Math.max(0, e.duration - .5)), now = Date.now();
    const jump = () => { try { e.currentTime = t; } catch (er) { return; } P.seekTries++; P.seekAt = now; log('jump to ' + t.toFixed(1) + ' (try ' + P.seekTries + ')'); };
    const done = why => { log(why); setPending(null); P.lastT = P.pos = e.currentTime; progress(); };
    if (!P.seekTries) return jump();
    if (now - P.seekAt < 700) return;
    if (e.currentTime > t - 1.5 && e.currentTime < t + (now - P.seekAt) / 1000 * (e.playbackRate || 1) + 1.5) return done('at the saved spot');
    if (e.readyState < 3) return;                         // still loading: never jump around while the phone is fetching the file
    if (P.seekTries >= 3) return done('saved spot not reached, carrying on');
    jump();                                               // the phone dropped the jump (it does that before a file is ready): repeat it now that the song is running
  }
  // While paused a player cannot move by itself. If it suddenly reports an earlier time, the phone has reset it (this happens after the app sat in the background for a while).
  const lostPlace = e => P.pendingSeek == null && P.pos > 2 && e.paused && !e.seeking && !e.ended && e.currentTime < P.pos - 2;
  const curTime = () => SIMPLE ? sCur() : (P.pendingSeek ?? (lostPlace(el()) ? P.pos : el().currentTime) ?? 0);
  function seekTo(t){ const e = el(); if (!cur()) return; if (SIMPLE) return sSeekTo(t); if (e.readyState >= 1 && isFinite(e.duration)) { setPending(null); e.currentTime = clamp(t, 0, e.duration - .25); P.lastT = P.pos = e.currentTime; } else { setPending(Math.max(0, t)); P.pos = P.pendingSeek; } progress(); saveResume(); }
  function play(){
    const e = el(); if (!cur()) return;
    if (SIMPLE) return sPlay();
    const wasFrozen = P.frozen; setIntent('play'); log('you pressed play');
    if (!e.paused && !e.ended && !wasFrozen) { refresh(); return; }
    ensureCtx(); P.ctx?.resume?.();
    if (e.error || e.networkState === 3 || !e.getAttribute('src')) { load(true, false, e.ended ? 0 : curTime(), true); return; }   // the phone threw the file away while the app was resting: load it again, at the same spot
    if (e.ended) { try { e.currentTime = 0; } catch (er) {} P.pos = 0; }
    else if (lostPlace(e)) setPending(P.pos);   // the phone reset the player while it was paused: go back to where you were
    if (wasFrozen && !e.paused) { P.selfAt = Date.now(); try { e.pause(); } catch (er) {} }
    applyPending(e);
    if (st().smoothPause && canFade()) { setLvl(P.active, 0); ramp(P.active, 1, .3); } else setLvl(P.active, 1);
    go(e); refresh();
  }
  function pause(){
    const e = el(); if (!cur()) return;
    if (SIMPLE) return sPause();
    setIntent('pause');
    if (P.handFrom >= 0) { const o = els[P.handFrom]; bringIn(); try { o.pause(); } catch (er) {} }
    if (P.pendingSeek == null && e.readyState >= 1 && !e.seeking && !e.ended && e.currentTime > 0) P.pos = e.currentTime;
    log('pause()');
    if (!e.paused && st().smoothPause && canFade()) { ramp(P.active, 0, .25); const k = P.active; setTimeout(() => { if (P.active === k) els[k].pause(); }, 260); }
    else { try { e.pause(); } catch (er) {} }
    refresh();
  }
  const toggle = () => (el().paused || el().ended || P.frozen) ? play() : pause();
  function next(auto, xfade){
    if (!P.order.length) return;
    if (P.sleep?.end === 'song' && auto) { finishSleep(); return; }
    if (P.i < P.order.length - 1) P.i++;
    else if (st().repeat === 'all') P.i = 0;
    else if (auto) { setIntent('pause'); rest(); el().pause(); try { el().currentTime = 0; } catch (e) {} P.lastT = P.pos = 0; saveResume(); render(); return; }
    else P.i = 0;
    load(true, xfade);
  }
  function prev(){
    if (!P.order.length) return;
    const back = () => { const a = startAt(cur()); if (SIMPLE) sSeekTo(a); else el().currentTime = a; };
    if (st().prevRestarts && el().currentTime > startAt(cur()) + 3) { back(); return; }
    if (P.i > 0) P.i--; else if (st().repeat === 'all') P.i = P.order.length - 1; else { back(); return; }
    load(true);
  }
  function seekBy(sec){ if (!cur()) return; seekTo(curTime() + sec); }
  function stop(){ setIntent('pause'); Keep.stop(); P.handFrom = -1; P.xfading = false; els.forEach(e => { e.muted = false; e.pause(); e.removeAttribute('src'); try { e.load(); } catch (er) {} }); setPending(null); P.want = null; P.back = false; P.holdOn = false; P.stale = false; els[0].loop = false; P.pos = 0; P.order = []; P.ids = []; P.nextUp = []; P.guests = new Set(); P.i = -1; P.src = null; cancelSleep(true); render(); $('#big').classList.remove('open'); }
  function toggleShuffle(){
    // one button, three steps: off → shuffle → smart shuffle (no artist twice in a row) → off
    const s = st(); if (!s.shuffle) { s.shuffle = true; s.shuffleSmart = false; } else if (!s.shuffleSmart) s.shuffleSmart = true; else { s.shuffle = false; s.shuffleSmart = false; } saveSettings();
    const c = P.order[P.i];
    if (c) { if (s.shuffle) { P.order = shuffled(P.ids, c); P.i = 0; } else { P.order = P.ids.slice(); P.i = Math.max(0, P.order.indexOf(c)); } keepNextUp(c); }
    toast(!s.shuffle ? 'Shuffle off' : s.shuffleSmart ? 'Smart shuffle on — no artist twice in a row' : 'Shuffle on — press again for smart shuffle', 2600); refresh(); try { paintShufPill(); } catch (e) {}
  }
  // "Play next": the song goes right after the one that is on (pressed for several songs: the last one pressed comes first). Shuffle, a new order of the playlist
  // and the like leave that short line where it is. A song from outside what is playing has its one turn and is gone again.
  function keepNextUp(c){ const up = (P.nextUp || []).filter(id => mediaById(id) && id !== c); P.nextUp = up; if (c == null) c = P.order[P.i]; let o = P.order.filter(id => !up.includes(id)); if (!o.includes(c) && c != null) o.splice(Math.max(0, Math.min(P.i, o.length)), 0, c); P.order = o; P.i = Math.max(0, o.indexOf(c)); if (up.length) P.order.splice(P.i + 1, 0, ...up); }
  function playNext(id){
    const m = mediaById(id), c = P.order[P.i]; if (!m || !cur()) return false;
    if (c === id) return 'on';
    if (!P.nextUp) P.nextUp = []; if (!P.guests) P.guests = new Set();
    if (!P.ids.includes(id)) P.guests.add(id);
    P.nextUp = [id, ...P.nextUp.filter(x => x !== id)]; keepNextUp(c);
    try { Quiet.ahead(); } catch (e) {} saveResume(); render(true); return true;
  }
  function cycleRepeat(){
    const s = st(); s.repeat = s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off'; saveSettings();
    if (s.repeat === 'all' && !s.autoplay) toastMust('Repeat all — but “One song” is switched on, so the music stops when a song ends. Press “One song” to go back to “Whole playlist”', 5200);   // (a note that says why the music will stop: shown even for a press on the bar)
    else { const t = $('#toast'); if (t && /^Repeat all — but/.test(t.textContent)) t.classList.remove('show');   // (that note is about a setting you have just left)
      toast({ off: 'Repeat off', all: 'Repeat all', one: 'Repeat this song' }[s.repeat]); } refresh();
  }
  function setVolume(v){ if (PHONE_VOLUME) return; const was = S.settings.volume; v = clamp(Math.round(v), 0, volMax());
    if (!Loud.seen) { Loud.seen = true; if (was > 100) Loud.okd = true; if (was > 200) Loud.okd2 = true; }   // (Wave opened with the volume already past 100 / 200: you chose that — it doesn't ask)
    if (Loud.hold) { syncVol(); return; }                                      // (the warning is up: nothing moves the volume until you answer it — not even a slider you are still holding)
    const stopAt = lvl => { Loud.hold = true; Loud.level = lvl; Loud.want = v; v = lvl * 100; try { document.activeElement && document.activeElement.matches('input[type=range]') && document.activeElement.blur(); } catch (e) {} };
    if (was <= 100 && v > 100 && !Loud.okd && loudWarning(1)) stopAt(1);
    else if (was <= 200 && v > 200 && !Loud.okd2 && loudWarning(2)) stopAt(2);   // (the second, red warning: past 200%)
    S.settings.volume = v; saveSettings(); applyAudio(); syncVol(); }
  let lastVol = 80;
  function toggleMute(){ const s = S.settings; if (s.volume) { lastVol = s.volume; setVolume(0); } else setVolume(lastVol || 80); refresh(); }
  function syncVol(){ const v = S.settings.volume, M = volMax(), PM = volPosMax(), pos = volToPos(v), pc = volPct(v) + '%'; $$('.volr').forEach(r => { if (+r.max !== PM) r.max = PM; if (document.activeElement !== r || Loud.hold) r.value = pos; r.style.setProperty('--p', pc); }); const sv = document.querySelector('[data-range="volume"]'); if (sv) { if (+sv.max !== M) sv.max = M; sv.value = v; sv.style.setProperty('--p', Math.min(100, v / M * 100).toFixed(1) + '%'); const lab = document.querySelector('[data-val="volume"]'); if (lab) lab.textContent = v + '%'; } $$('[data-pl-act="mute"]').forEach(b => b.innerHTML = ic(v ? 'vol' : 'mute', 19)); $$('[data-volpct]').forEach(x => { x.textContent = v + '%'; x.classList.toggle('boost', v > 100); x.classList.toggle('loud', v > 200); }); }

  /* ----- sleep timer ----- */
  function setSleep(min){
    const hush = performance.now() < sleepHush; sleepHush = 0;   // (set from the player bar: the moon on the bar lights up instead)
    cancelSleep(true);
    if (min === 'song') P.sleep = { end: 'song' };
    else if (min > 0) P.sleep = { end: Date.now() + min * 60000 };
    else { if (!hush) toast('Sleep timer off'); refresh(); return; }
    P.sleep.t = setInterval(tickSleep, 500); tickSleep();
    if (!hush) toast(min === 'song' ? 'Music stops after this song' : `Sleep timer: ${min} min`); refresh();
  }
  function remaining(){
    if (!P.sleep) return null;
    if (P.sleep.end === 'song') { const e = el(); return Math.max(0, ((e.duration || 0) - e.currentTime) / (st().speed / 100)); }
    return Math.max(0, (P.sleep.end - Date.now()) / 1000);
  }
  function setSleepGain(v, secs){
    if (P.sleepGain) { const g = P.sleepGain.gain, t = P.ctx.currentTime; const from = g.value; g.cancelScheduledValues(t); g.setValueAtTime(from, t);
      if (secs > 1.5 && v < from) { try { const n = 64, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = v + (from - v) * Math.pow(Math.cos(i / (n - 1) * Math.PI / 2), 1.7); g.setValueCurveAtTime(c, t + .01, Math.max(.1, secs - .03)); return; } catch (e) {} }   // (eases out the way a hand turns a volume knob down — no sudden drop at the end)
      g.linearRampToValueAtTime(v, t + Math.max(.05, secs)); }
    else { P.sleepMul = v; }
  }
  function tickSleep(){
    const r = remaining(); if (r == null) return;
    const fade = st().sleepFade;
    if (!P.sleep.fading && r <= fade && !el().paused && canFade()) { P.sleep.fading = true; if (P.sleepGain) setSleepGain(0, r); else { const startV = S.settings.volume, startT = Date.now(), dur = r * 1000; P.sleep.ff = setInterval(() => { const p = Math.min(1, (Date.now() - startT) / dur); els[P.active].volume = clamp((PHONE_VOLUME ? 1 : startV / 100) * (1 - p), 0, 1); }, 100); } }
    if (P.sleep.end !== 'song' && r <= 0) finishSleep();
    $$('[data-sleep-label]').forEach(x => x.textContent = fmtTime(r));
  }
  function finishSleep(){ setIntent('pause'); Keep.stop(); P.handFrom = -1; P.xfading = false; els.forEach(e => { e.muted = false; e.pause(); }); cancelSleep(true); toast('Sleep timer ended — good night', 3200); }
  function cancelSleep(silent){
    if (!P.sleep) return;
    clearInterval(P.sleep.t); clearInterval(P.sleep.ff); P.sleep = null;
    setSleepGain(1, .3); applyAudio();
    if (!silent) toast('Sleep timer off');
    refresh();
  }

  const LEAD = 0.6;   // iPhone: how long before the end of a song the next one is started (silently)
  function upNext(){ const s = st(); if (s.repeat === 'one') return P.i; if (!s.autoplay) return -1; if (P.i < P.order.length - 1) return P.i + 1; return s.repeat === 'all' ? 0 : -1; }
  if (SIMPLE) sWire(els[0]);
  else els.forEach((e, k) => {
    e.addEventListener('timeupdate', () => {
      if (k !== P.active) return;
      if (P.pendingSeek != null) { applyPending(e); if (P.pendingSeek != null) return; }
      progress(); try { Lyr.tick(e.currentTime || 0); } catch (er) {}
      const s = st(), m = cur(), t = e.currentTime, d = m && m.trim && m.trim.b > 0 && m.trim.b < e.duration ? m.trim.b : e.duration;
      const delta = t - P.lastT;
      if (!e.paused && delta > 0 && delta < 3) Stats.listen(m, P.src, delta / (s.speed / 100));
      P.lastT = t; if (!e.paused && !e.seeking) P.pos = t;
      if (abStep(e, t)) return;
      if (abOn()) { /* a part is repeating: the song never runs into the next one */ }
      else if (s.skipSilence && !P.xfading && !e.paused && !e.seeking && d && isFinite(d) && (P.skipJ = Quiet.jump(m, t, d)) && (P.skipJ === 'next' ? (s.autoplay && s.repeat !== 'one' && (P.i < P.order.length - 1 || s.repeat === 'all')) : true)) { if (P.skipJ === 'next') next(true); else seekTo(P.skipJ); }
      else if (canFade() && (P.xs = xfSec()) > 0 && s.autoplay && s.repeat !== 'one' && P.sleep?.end !== 'song' && !P.xfading && d && isFinite(d) && d > P.xs * 2 && d - t <= P.xs && (P.i < P.order.length - 1 || s.repeat === 'all')) next(true, true);
      else if (isIOS && !P.xfading && P.intent === 'play' && !e.paused && !e.seeking && P.sleep?.end !== 'song' && els[1 - k].__unlocked && isFinite(d) && d > 3 && (d - t) / (e.playbackRate || 1) <= LEAD) {
        // iPhone hand-off. An iPhone often refuses to START a song while the app is in the background and nothing is playing,
        // so the next song is started on the second player a moment before this one ends — while the music is still going.
        // It starts silent, and is rewound and made audible the instant this one finishes: no overlap, no gap you can hear.
        const ni = upNext(); if (ni >= 0) { const same = ni === P.i; P.i = ni; load(true, true, 0, same); }
      }
      if (k === P.active && cur() === m && trimStep(e, m, t)) return;
      if (Date.now() - (P.savedAt || 0) > 2000) { P.savedAt = Date.now(); saveResume(); }
      beat();
    });
    // the outgoing song finished (or the phone stopped it) during a hand-off
    const handDone = () => {
      if (P.handFrom !== k) return;
      const n = el(), started = n.currentTime > 0;
      if (P.intent !== 'play') { bringIn(); return; }
      if (n.paused) { P.handFrom = -1; P.xfading = false; P.active = k; load(true, false, 0, true); return; }   // the new player was refused: start the song on this one instead
      bringIn();
      if (!started) { const now = Date.now(); P.handFail = true; P.stuckAt = now; P.tries = 0; P.nextTry = now + 900; }   // accepted but nothing is moving yet: give it a moment, then switch players
    };
    e.addEventListener('ended', () => { if (k === P.active) onEnded(e); else handDone(); });
    e.addEventListener('play', () => { if (k !== P.active) return; if (P.intent !== 'play') { log('started by the phone'); setIntent('play'); } if (P.hold) setHold(false); refresh(); });
    ['progress', 'loadeddata', 'canplay', 'canplaythrough'].forEach(ev => e.addEventListener(ev, () => { if (k === P.active) P.dataAt = Date.now(); }));
    ['waiting', 'stalled', 'ended', 'error', 'loadedmetadata', 'playing', 'emptied'].forEach(ev => e.addEventListener(ev, () => { if (k === P.active) log('event ' + ev + (ev === 'error' && e.error ? ' code ' + e.error.code : '')); }));   // also covers the phone resuming the music itself, e.g. after a call
    e.addEventListener('pause', () => {
      if (k !== P.active) { handDone(); return; }
      // still paused when this arrives, and neither you nor Wave asked for it = the phone stopped the music
      if (e.paused && !e.ended && P.intent === 'play' && e.getAttribute('src') && Date.now() - P.selfAt > 600) {
        if (isIOS && st().autoResume) {
          // only a pause that cuts into music that was playing fine counts; while Wave is already waiting or working on it, nothing changes
          const now = Date.now();
          if (!P.hold && (!P.stuckAt || now - P.progAt < 1500)) {   // (the heartbeat can notice the stop a split second before this event arrives)
            P.sysAt = now; P.sysInt = !AS || interrupted() || now - P.intAt < 2500;
            log('paused by the phone' + (P.sysInt ? ' — another app has the sound' : ''));
            if (P.sysInt) setHold(true);                                         // wait politely
            else { P.stuckAt = now; P.tries = 0; P.nextTry = now + 2600; }      // no other app involved: decided in a moment (headphones unplugged → stay paused)
          }
        } else { log('paused from outside'); setIntent('pause'); }
      }
      saveResume(); refresh();
    });
    e.addEventListener('loadedmetadata', () => { if (k === P.active) { applyPending(e); progress(); } });
    e.addEventListener('canplay', () => { if (k === P.active) applyPending(e); });
    e.addEventListener('playing', () => { e.__unlocked = true; if (k === P.active) { P.skips = 0; P.errTry = null; applyPending(e); refresh(); } });
    e.addEventListener('seeked', () => { if (k === P.active) { progress(); desktopPresence(); } });
    e.addEventListener('ratechange', () => { if (k === P.active) progress(); });
    e.addEventListener('error', () => {
      if (k !== P.active || !e.getAttribute('src')) return;
      const m = cur(); if (!m) return;
      if (mend(m, () => load(P.intent === 'play', false, P.pendingSeek ?? P.pos ?? 0, true))) return;   // first aid, then the same song once more
      cantPlay();
    });
  });
  // A song would not load. First aid, in this order: Wave's own stored copy of the file (the file it was added from may have been moved, changed
  // or deleted since); then, for a file Wave gave a seek table, the file as it was before. Only when that does not help is the song skipped.
  function mend(m, again){
    if (P.errTry !== m.id) { P.errTry = m.id; P.errStep = 1; Own.adopt(m).then(() => { if (cur() === m) again(); }); return true; }
    if (P.errStep === 1 && m.sk === 2) { P.errStep = 2; Mp3Fix.undo(m).then(ok => { if (cur() !== m) return; if (ok) again(); else cantPlay(); }); return true; }
    return false;
  }
  function cantPlay(){
    if (P.intent !== 'play') return;
    if (++P.skips >= Math.min(4, P.order.length)) { setIntent('pause'); toast("These files can't be played on this device", 3500); refresh(); return; }
    toast("This device can't play that file — skipping"); next(true);
  }
  function onEnded(e){
    if (P.sleep?.end === 'song') return finishSleep();
    if (abOn()) { const A = P.ab.a; try { e.currentTime = A; } catch (er) {} P.lastT = P.pos = A; P.want = null; if (SIMPLE) P.progT = -1; setIntent('play'); go(e); return; }
    const a = startAt(cur());
    if (st().repeat === 'one') { try { e.currentTime = a; } catch (er) {} P.lastT = P.pos = a; P.want = null; if (SIMPLE) P.progT = -1; setIntent('play'); go(e); return; }
    if (st().autoplay) next(true);
    else {   // "one song at a time": stop here
      setIntent('pause'); rest();
      if (!e.ended) { P.selfAt = Date.now(); try { e.pause(); e.currentTime = a; } catch (er) {} }   // (stopped by its trim, not by the end of the file)
      P.lastT = P.pos = e.ended ? 0 : a; saveResume(); refresh();
    }
  }
  /* ----- A-B repeat: two marks on the song (A and B); the part between them plays over and over -----
     The marks belong to the song that is on and are gone when another song starts. Nothing is saved or changed. */
  const abD = () => { const e = el(), m = cur(); return m ? ((isFinite(e.duration) && e.duration) || m.duration || 0) : 0; };
  const abOf = () => { const m = cur(); if (P.ab && (!m || P.ab.id !== m.id)) { P.ab = null; paintAB(); } return P.ab; };
  const abOn = () => { const a = abOf(); return !!a && a.b != null; };
  const abLabel = () => { const a = abOf(); return !a ? 'A-B repeat' : a.b == null ? `A ${fmtTime(a.a)} — press for B` : `${fmtTime(a.a)} – ${fmtTime(a.b)}`; };
  const abPill = () => { const a = abOf(); return `<button class="pill abp${a ? (a.b != null ? ' on' : ' half') : ''}" data-pl-act="ab" title="A-B repeat: plays one part of the song over and over"><b>A-B</b><span data-ab-label>${a ? esc(abLabel()) : 'Repeat a part'}</span></button>`; };
  function abStep(e, t){   // called as the song moves: at B it goes back to A
    const a = abOf(); if (!a || a.b == null || e.paused || e.seeking) return false;
    if (t >= a.b) { log('A-B repeat: back to A'); seekTo(a.a); return true; }
    return false;
  }
  function abPress(){   // the button: 1st press = A (here), 2nd = B (here) and it starts repeating, 3rd = off
    const m = cur(); if (!m) { toast('Play a song first'); return; }
    const a = abOf(), t = curTime();
    if (!a) { P.ab = { id: m.id, a: Math.max(0, t), b: null }; toastMust(`A is at ${fmtTime(t)} — press A-B again where the part should end`, 3400); }
    else if (a.b == null) {
      const lo = Math.min(a.a, t), hi = Math.max(a.a, t);
      if (hi - lo < .5) { toast('That’s too short — let the song play a little further, then press again'); return; }
      a.a = lo; a.b = hi; seekTo(lo); if (!playing()) play(); toast(`Repeating ${fmtTime(lo)} – ${fmtTime(hi)}. Press A-B again to stop`, 3400);
    } else { P.ab = null; toast('A-B repeat off'); }
    paintAB();
  }
  function abSet(which, t){   // dragging a mark
    const a = abOf(), d = abD(); if (!a || !d) return;
    if (which === 'a') a.a = clamp(t, 0, (a.b ?? d) - .5); else if (a.b != null) a.b = clamp(t, a.a + .5, d);
    paintAB();
  }
  // the marks and the shaded part on every progress line, and what the A-B buttons say
  function paintAB(){
    const a = P.ab, d = a ? abD() : 0, k = a ? [a.id, a.a.toFixed(2), a.b == null ? '' : a.b.toFixed(2), Math.round(d)].join('|') : '';
    $$('.seekwrap').forEach(w => {
      let z = w.querySelector('.abz');
      if (!a || !d) { if (z) z.remove(); return; }
      if (!z) { z = document.createElement('div'); z.className = 'abz'; z.innerHTML = '<i class="abr"></i><b class="abh" data-abh="a">A</b><b class="abh" data-abh="b">B</b>'; w.appendChild(z); }
      if (z.dataset.k === k) return; z.dataset.k = k;
      const pa = clamp(a.a / d * 100, 0, 100), pb = a.b == null ? null : clamp(a.b / d * 100, 0, 100), [r, ha, hb] = z.children;
      ha.style.left = pa + '%'; hb.hidden = pb == null; if (pb != null) hb.style.left = pb + '%';
      r.hidden = pb == null; if (pb != null) { r.style.left = pa + '%'; r.style.width = (pb - pa) + '%'; }
    });
    $$('[data-pl-act="ab"]').forEach(b => { b.classList.toggle('on', !!a && a.b != null); b.classList.toggle('half', !!a && a.b == null); const l = b.querySelector('[data-ab-label]'); if (l) l.textContent = a ? abLabel() : 'Repeat a part'; const lab = 'A-B repeat' + (a ? ': ' + abLabel() : ''); if (b.dataset.tip != null) b.dataset.tip = lab; b.setAttribute('aria-label', lab); });
    P.abShown = !!a;
  }
  document.addEventListener('pointerdown', e => {
    const hnd = e.target.closest('.abh'); if (!hnd) return; const w = hnd.closest('.seekwrap'); if (!w) return;
    e.preventDefault(); e.stopPropagation(); const which = hnd.dataset.abh; hnd.classList.add('drag');
    const move = ev => { const r = w.getBoundingClientRect(), d = abD(); if (r.width && d) abSet(which, clamp((ev.clientX - r.left) / r.width, 0, 1) * d); };
    const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); hnd.classList.remove('drag');
      const a = abOf(); if (a && a.b != null && which === 'a' && !el().paused) seekTo(a.a); };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }, true);

  /* ----- trimmed songs: start late, stop early, jump over a part (the file itself is never changed) ----- */
  const startAt = m => (m && m.trim && m.trim.a > 0 ? m.trim.a : 0);
  function trimStep(e, m, t){
    const tr = m && m.trim; if (!tr || e.paused || e.seeking) return false;
    if (tr.b > 0 && t >= tr.b) { log('trim: end of the kept part'); onEnded(e); return true; }
    for (const c of cutsOf(tr)) if (t >= c[0] && t < c[1] - .3) { log('trim: jumping over a removed part'); try { e.currentTime = c[1]; } catch (er) {} break; }
    return false;
  }
  // "Skip silent parts" on iPhone (build 68: the switch was there but this player never looked at it). The same remembered map
  // of quiet parts as everywhere else: a quiet stretch is a plain jump, and a silent end goes to the next song the way a trimmed end does.
  function quietStep(e, m, t){
    const s = st(); if (!s.skipSilence || !m || e.paused || e.seeking || !P.ran) return false;
    const d = m.trim && m.trim.b > 0 && m.trim.b < e.duration ? m.trim.b : e.duration; if (!d || !isFinite(d)) return false;
    const j = Quiet.jump(m, t, d); if (!j) return false;
    if (j === 'next') { if (!(s.autoplay && s.repeat !== 'one' && (P.i < P.order.length - 1 || s.repeat === 'all'))) return false; log('skip silent parts: only silence is left'); onEnded(e); return true; }
    log('skip silent parts: jumping over a quiet part'); try { e.currentTime = j; P.lastT = P.pos = j; } catch (er) {}
    return false;
  }

  /* =====================================================================
     iPhone playback. Deliberately plain: one player; what the screen shows is always read straight from that player.
     - Going back to a saved spot is "best effort": Wave asks for the spot (a few times at most) and NEVER waits for it —
       the time, the buttons and the move to the next song keep working whether the phone obeys or not.
     - When the phone pauses the music (a call, another app's video), Wave just shows it as paused. It carries on when the
       phone restarts it, when the other sound ends, when you open Wave again, or when you press play. It never retries on a timer.
     ===================================================================== */
  /* Two facts about iPhone home-screen web apps (both are open WebKit bugs, see the notes in README):
     1. When a song ENDS while the app is in the background, the phone closes the app's sound channel and will not reopen it until the app is opened.
        → On iPhone a song never "ends": Wave swaps to the next file a blink before the end, while sound is still running (and `loop` is the safety net).
     2. When the music is PAUSED in the background, the phone freezes the app after a few seconds; Play on the lock screen then shows "playing" with no sound.
        → "Silent hold": when you pause from the lock screen, the same player keeps going with a tiny silent clip (for up to ten minutes),
          so the app stays awake and Play brings the real song back. It is never used after another app took the sound, and it can be turned off in Settings. */
  const HOLD_MS = 10 * 60 * 1000;
  const holdAllowed = () => SIMPLE && st().lockHold !== false;
  let silentURL = '';
  const silent = () => {
    if (silentURL) return silentURL;
    const sr = 8000, len = sr * 2, b = new ArrayBuffer(44 + len * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) v.setInt16(44 + i * 2, i % 2 ? 1 : -1, true);   // the quietest possible signal: cannot be heard, but it is "sound"
    return silentURL = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  };
  function sHoldStart(why){
    const e = els[0]; if (!cur() || P.holdOn) return;
    P.holdOn = true; P.holdAt = P.selfAt = Date.now(); P.want = null; log('silent hold: ' + why);
    e.loop = true; e.src = silent();
    let pr; try { pr = e.play(); } catch (er) {}
    if (pr && pr.catch) pr.catch(er => { log('silent hold refused: ' + (er && er.name)); if (P.holdOn && (!er || er.name !== 'AbortError')) sHoldStop('the phone refused it'); });
    mediaSessionState(); progress();
  }
  function sHoldStop(why){   // back to an ordinary pause, with the song loaded at its spot
    if (!P.holdOn) return; P.holdOn = false; log('silent hold over: ' + why);
    const e = els[0], m = cur(); P.selfAt = Date.now();
    try { e.pause(); } catch (er) {}
    e.loop = false;
    if (m) { e.src = mediaURL(m); P.ran = false; P.lastT = P.pos; P.progT = -1; sWant(P.pos); if (P.pos > .5) { try { e.currentTime = P.pos; } catch (er) {} } }
    P.stale = !!document.hidden; mediaSessionState(); refresh();
  }
  const sHoldTick = () => { if (Date.now() - P.holdAt > HOLD_MS) sHoldStop('ten minutes are over'); else if (!document.hidden) sHoldStop('Wave is on screen'); };
  const sLoopWanted = () => { const x = st(); if (P.sleep && P.sleep.end === 'song') return false; if (x.repeat === 'one') return true; return !!x.autoplay && (P.i < P.order.length - 1 || x.repeat === 'all'); };
  function sEndCheck(e, t, prev){
    const d = e.duration, lw = sLoopWanted() && !(isFinite(d) && d < 2); if (e.loop !== lw) e.loop = lw;
    if (!lw || !P.ran || e.paused || e.seeking || P.want != null || !isFinite(d)) return false;   // (P.ran: only once THIS file is really playing)
    if ((d - t <= .45 && t > 1) || (prev > d - 2.5 && t < 1.5 && prev - t > 1)) { log('end of the song → next one, without letting the sound stop'); onEnded(e); return true; }
    return false;
  }
  function sHidden(){   // Wave just went to the background
    const e = els[0], now = Date.now(); if (!cur() || P.holdOn || !(e.paused || e.ended)) return;
    P.stale = true;   // a paused player that sat in the background can "play" without sound on newer iPhones — it gets its file again on the next play
    // You paused, then left: the phone would freeze Wave within seconds and lock-screen Play would reach nothing (seen in a real log:
    // the press only arrived when the app was opened again). So keep the player awake. Only after YOUR pause, and only if it was recent —
    // then no other app can be playing yet, so nothing is taken away from anyone.
    const known = asState();
    if (!e.ended && P.intent !== 'play' && !P.back && holdAllowed() && P.pausedAt && now - P.pausedAt < HOLD_MS && (known == null || known === 'active')) sHoldStart('left Wave after pausing');
  }
  const sWant = t => { P.want = t > .5 ? t : null; P.wantTries = 0; P.wantAt = 0; };
  function sCur(){
    if (P.holdOn) return P.pos;
    const e = els[0], c = e.currentTime || 0; if (e.ended) return c;
    if (e.paused || !P.ran) { if (P.want != null) return P.want; if (P.pos > 2 && c < P.pos - 2 && !e.seeking) return P.pos; }   // not started yet, or the phone reset the paused player
    return c;
  }
  function sSeek(e){
    const t = P.want; if (t == null || P.holdOn || e.readyState < 1) return;
    const now = Date.now(), c = e.currentTime || 0;
    if (c > t - 2) { if (!e.paused && P.ran) { log('at the saved spot'); P.want = null; P.pos = c; } return; }
    if ((e.seeking && now - P.wantAt < 2500) || now - P.wantAt < 700) return;
    if (P.wantTries >= 3) { log('saved spot not reached — carrying on from here'); P.want = null; return; }
    try { e.currentTime = isFinite(e.duration) && e.duration > 1 ? Math.min(t, e.duration - 1) : t; } catch (er) { return; }
    P.wantTries++; P.wantAt = now; log('jump to ' + t.toFixed(1) + ' (try ' + P.wantTries + ')');
  }
  function sSeekTo(t){
    const e = els[0], d = e.duration; t = Math.max(0, t);
    P.progT = -1;
    if (P.holdOn) { P.lastT = P.pos = t; progress(); saveResume(); return; }
    if (e.readyState >= 1) { P.want = null; try { e.currentTime = isFinite(d) && d > 1 ? Math.min(t, d - .25) : t; } catch (er) {} P.lastT = P.pos = isFinite(d) && d > 1 ? Math.min(t, d - .25) : t; if (e.paused) sWant(P.pos); }
    else { sWant(t); P.pos = t; if (t <= .5) P.pos = 0; }
    progress(); saveResume();
  }
  function sGo(e){
    P.selfAt = Date.now(); log('play()');
    try { Bus.onMusicPlay && Bus.onMusicPlay(); } catch (er) {}
    let pr; try { pr = e.play(); } catch (er) {}
    if (pr && pr.then) pr.then(() => sSeek(e)).catch(er => {
      const name = er && er.name; log('play() refused: ' + name);
      if (name === 'AbortError' || e !== els[0] || !e.paused || P.intent !== 'play') return;   // (AbortError = a newer play/load took over)
      setIntent('pause'); P.back = name === 'NotAllowedError' && !!st().autoResume; refresh();   // be honest: it is not playing. It carries on when you come back.
    });
  }
  function sLoad(play, at, quiet){
    const m = cur(); if (!m) return stop();
    const e = els[0]; P.active = 0; P.xfading = false; P.handFrom = -1; P.selfAt = Date.now(); P.stale = false;
    P.lastT = P.pos = at || 0; P.progT = -1; P.ran = false; P.still = 0; P.endAt = 0; setPending(null);
    if (P.holdOn && !play && document.hidden) { P.want = null; saveResume(); render(); mediaSession(); progress(); return; }   // (next/previous while paused on the lock screen: stay paused, keep holding)
    P.holdOn = false;
    e.muted = false; e.loop = sLoopWanted(); e.src = mediaURL(m); applyAudio(); sWant(at || 0);
    if (at > .5) { try { e.currentTime = at; } catch (er) {} }   // asked before the file is open = "start here"
    if (play) { setIntent('play'); P.back = false; sGo(e); if (!quiet) Stats.play(m); }
    saveResume(); render(); mediaSession();
  }
  function sPlay(auto){
    const e = els[0], m = cur(); if (!m) return;
    setIntent('play'); P.back = false; log(auto ? 'carrying on' : 'you pressed play');
    if (P.holdOn) { log('silent hold → back to the song'); sLoad(true, P.pos, true); return; }
    if (!e.paused && !e.ended) { refresh(); return; }
    if (P.stale || e.error || e.networkState === 3 || !e.getAttribute('src')) { sLoad(true, e.ended ? 0 : sCur(), true); return; }   // the phone threw the file away while the app was resting
    if (e.ended) { const a = startAt(m); try { e.currentTime = a; } catch (er) {} P.lastT = P.pos = a; P.want = null; }
    else if (P.want == null && P.pos > 2 && (e.currentTime || 0) < P.pos - 2) sWant(P.pos);   // the phone reset the player while it was paused
    sGo(e); sSeek(e); refresh();
  }
  function sPause(){
    const e = els[0], now = Date.now(); if (P.holdOn) return;   // already paused
    const wasOn = !e.paused && !e.ended;
    if (P.want == null && e.readyState >= 1 && !e.seeking && !e.ended && e.currentTime > 0) P.pos = e.currentTime;
    setIntent('pause'); P.back = false; P.selfAt = P.pausedAt = now; log('pause()');
    if (wasOn && document.hidden && holdAllowed()) { saveResume(); sHoldStart('paused while Wave is in the background'); refresh(); return; }
    try { e.pause(); } catch (er) {}
    saveResume(); refresh();
  }
  // the lock-screen button while Wave is holding silently: whatever the button looks like, a press means "play"
  const thawed = () => Date.now() - (P.thawAt || 0) < 2500;
  const lockPause = () => {
    if (SIMPLE && thawed()) { log('ignored a lock-screen "pause" that was pressed while the phone had Wave frozen'); return; }   // (a real log showed these arriving in a burst the moment the app is opened)
    return (SIMPLE && P.holdOn && Date.now() - P.holdAt > 1200) ? play() : pause();
  };
  // one polite attempt to carry on after the phone paused the music; if the phone says no, it stays paused
  function sBack(why){
    const e = els[0], now = Date.now(); if (!P.back || !cur() || now - P.backAt < 1500) return;
    P.backAt = now; P.back = false; if (!e.paused || e.ended) return;
    log('carrying on: ' + why); sPlay(true);
  }
  function sWire(e){
    e.addEventListener('timeupdate', () => {
      const m = cur(); if (!m) return;
      if (P.holdOn) { sHoldTick(); return; }
      sSeek(e); try { Lyr.tick(e.currentTime || 0); } catch (er) {}
      const now = Date.now(), t = e.currentTime || 0, prev = P.lastT, delta = t - prev;
      if (!e.paused && delta > 0 && delta < 3) Stats.listen(m, P.src, delta / (st().speed / 100));
      if (P.want == null && abStep(e, t)) { P.lastT = t; return; }
      if (sEndCheck(e, t, prev)) return;
      P.lastT = t; if (!e.paused && !e.seeking && P.want == null) P.pos = t;
      progress();
      if (P.want == null && trimStep(e, m, t)) return;
      if (P.want == null && quietStep(e, m, t)) return;
      if (now - (P.savedAt || 0) > 2000) { P.savedAt = now; saveResume(); }
      sBeat();
    });
    e.addEventListener('ended', () => { if (P.holdOn) return; log('event ended'); P.endAt = 0; onEnded(e); });
    e.addEventListener('play', () => { if (P.holdOn) return; if (P.intent !== 'play' && !e.paused && Date.now() - P.selfAt > 700) { log('started by the phone'); setIntent('play'); } if (!e.paused) P.back = false; refresh(); });
    e.addEventListener('playing', () => { if (P.holdOn) return; log('event playing'); if (!P.ran) { P.lastT = e.currentTime || 0; P.progT = -1; } P.ran = true; P.skips = 0; P.errTry = null; sSeek(e); refresh(); });
    e.addEventListener('pause', () => {
      if (P.holdOn) { if (e.paused && Date.now() - P.selfAt > 600) sHoldStop('the phone took the sound'); return; }   // another app started playing: let it
      if (e.paused && !e.ended && P.intent === 'play' && e.getAttribute('src') && Date.now() - P.selfAt > 600) {   // still paused when this arrives, and neither you nor Wave asked for it
        const now = Date.now(), known = asState(), other = known == null || known === 'interrupted' || now - P.intAt < 2500;
        log('paused by the phone' + (other ? ' — another app has the sound' : ''));
        if (!e.seeking && e.currentTime > 0 && P.want == null) P.pos = e.currentTime;
        setIntent('pause'); P.sysAt = now; P.back = other && !!st().autoResume;
      }
      saveResume(); refresh();
    });
    e.addEventListener('loadedmetadata', () => { if (P.holdOn) return; log('event loadedmetadata'); const d = e.duration; if (P.want != null && isFinite(d) && d > 2 && P.want > d - 1) P.want = d - 1; sSeek(e); progress(); });
    e.addEventListener('canplay', () => sSeek(e));
    e.addEventListener('seeked', () => progress());
    e.addEventListener('ratechange', () => progress());
    ['waiting', 'stalled', 'emptied'].forEach(ev => e.addEventListener(ev, () => log('event ' + ev)));
    e.addEventListener('error', () => {
      log('event error' + (e.error ? ' code ' + e.error.code : ''));
      if (P.holdOn) { sHoldStop('the silent clip failed'); return; }
      if (!e.getAttribute('src')) return;
      const m = cur(); if (!m) return;
      if (mend(m, () => sLoad(P.intent === 'play', P.want ?? P.pos ?? 0, true))) return;   // first aid, then the same song once more
      cantPlay();
    });
  }
  // iPhone heartbeat: keeps the screen truthful and notices a song end that the phone never reported. It does not restart anything by itself.
  function sBeat(){
    const now = Date.now(); if (now - P.tick < 400) return;
    if (P.tick && now - P.tick > 4000) P.thawAt = now;   // nothing ran for a while: the phone had Wave frozen
    P.tick = now;
    if (P.sleep) tickSleep();
    const m = cur(); if (!m) return;
    if (P.holdOn) { sHoldTick(); return; }
    const e = els[0], c = e.currentTime || 0, was = P.progT, moved = was >= 0 && c !== was; P.progT = c;
    sSeek(e);
    if (was >= 0 && sEndCheck(e, c, was)) return;
    if (e.ended) {
      P.still = 0;
      if (P.intent === 'play') { if (!P.endAt) P.endAt = now; else if (now - P.endAt > 900) { P.endAt = 0; log('the end of the song was not reported → moving on'); onEnded(e); } }
    } else if (!e.paused) {
      P.endAt = 0;
      if (P.intent !== 'play' && moved && now - P.intentAt > 1500) { log('running although marked paused → marked playing'); setIntent('play'); P.back = false; }
      if (moved || e.seeking || !P.ran || P.want != null) P.still = 0;
      else if (++P.still >= 8 && c > 1) {   // "playing", but the time has not moved for about four seconds
        P.still = 0; const d = e.duration;
        if (!isFinite(d) || d - c < 20) { log('stopped moving at the end of the song → moving on'); onEnded(e); }   // some files are a little shorter than they claim and never report their end
        else if (P.reTry !== m.id) { P.reTry = m.id; log('stopped moving mid-song → opening the file again'); sLoad(true, c, true); }
      }
    } else {
      P.endAt = 0; P.still = 0;
      if (P.intent === 'play' && now - P.selfAt > 2500 && now - P.intentAt > 2500) { log('not running although marked playing → marked paused'); setIntent('pause'); }
    }
    if (!document.hidden) { progress(); if (stateLabel() !== P.lbl || playing() !== document.body.classList.contains('is-playing')) refresh(); }
  }
  const sReturn = () => {
    if (!cur()) return; const e = els[0];
    if (P.hidAt && Date.now() - P.hidAt > 4000 && !P.holdOn && (e.paused || e.ended)) P.thawAt = Date.now();   // coming back after being frozen
    if (P.holdOn) sHoldStop('Wave is on screen');
    if (e.ended && P.intent === 'play') { log('back on screen: the song had ended'); onEnded(e); }
    else if (P.back && e.paused) sBack('you opened Wave');
    refresh();
  };
  const setFrozen = v => { if (P.frozen !== v) { P.frozen = v; refresh(); } };
  const WAITS = [7000, 13000];   // after the first try: wait 7 s, then 13 s, then 30 s between tries
  // One recovery step: play → pause + play → load the song again → repeat. Deliberately slow: on a phone, poking a player that is
  // still opening its file only makes it start over.
  function recover(n){
    const e = el(), swap = P.handFail, step = swap ? 2 : n % 3;
    P.handFail = false; log('recover: ' + (swap ? 'switch player' : ['play', 'pause + play', 'reload'][step]));
    if (step === 0 || (step === 1 && (e.paused || e.readyState < 3))) go(e);
    else if (step === 1) { P.selfAt = Date.now(); try { e.pause(); } catch (er) {} go(e); }
    else {
      const keep = [P.stuckAt, P.tries, P.nextTry, P.frozen];
      const at = swap ? 0 : (P.pendingSeek ?? (e.currentTime > .3 ? e.currentTime : P.pos) ?? 0);
      if (isIOS && swap && els[1 - P.active].__unlocked) P.active = 1 - P.active;
      P.selfAt = Date.now(); load(true, false, at, true);
      [P.stuckAt, P.tries, P.nextTry, P.frozen] = keep;
    }
  }
  /* The song is running but the phone still says another app owns the sound. On an iPhone that is the "says playing, time goes up, no sound"
     state you get by pressing Play on the lock screen after TikTok or a call. Wave asks for the sound again (stop → re-declare "this is music"
     → start), twice. If the phone still refuses and Wave isn't on screen, it stops pretending: it pauses, goes back to where the silence began,
     and waits for you to open Wave, where the phone always hands the sound back. */
  P.silAt = 0; P.silTries = 0; P.silPos = 0; P.needOpen = false; P.repairUntil = 0;
  function sessionCheck(now, e){
    if (!P.silAt) { P.silAt = now; if (!P.silTries) P.silPos = e.currentTime; return; }
    if (now - P.silAt < 2500) return;
    if (P.silTries < 2) {
      P.silTries++; P.silAt = now; P.repairUntil = now + 1600; log('running but the phone has not given the sound back → asking again (' + P.silTries + ')');
      P.selfAt = now; try { e.pause(); } catch (er) {}
      setTimeout(() => { try { AS.type = 'auto'; AS.type = 'playback'; } catch (er) {} if (P.intent === 'play' && el() === e && !P.hold) go(e); }, 450);
      return;
    }
    if (!document.hidden) { P.silAt = now + 60000; return; }   // on screen there is sound; leave it
    log('still no sound in the background → paused until Wave is opened');
    P.selfAt = now; try { e.pause(); } catch (er) {}
    try { if (e.readyState >= 1 && isFinite(P.silPos) && P.silPos < e.currentTime) e.currentTime = P.silPos; } catch (er) {}
    P.pos = P.silPos; P.silAt = 0; P.silTries = 0; P.needOpen = true; setHold(true);
  }
  /* Heartbeat. Checks that music which should be playing really is. If another app has the sound it waits; if the song is still
     loading it waits; only when nothing has moved for a good while does it step in. It stops when you pause. */
  function beat(){
    if (SIMPLE) return sBeat();
    const now = Date.now(); if (now - P.tick < 400) return;
    const gapMs = P.tick ? now - P.tick : 0; P.tick = now;
    if (P.sleep) tickSleep();
    const m = cur(); if (!m) return;
    const e = el();
    if (P.handFrom >= 0 && now - P.handAt > 4000) { const o = els[P.handFrom]; bringIn(); try { o.pause(); } catch (er) {} }   // the old song never reported finishing
    if (P.pendingSeek != null) applyPending(e);
    if (!document.hidden) { progress(); if (stateLabel() !== P.lbl || playing() !== document.body.classList.contains('is-playing')) refresh(); }
    const moved = !e.paused && !e.ended && P.progT >= 0 && e.currentTime !== P.progT;
    if (P.intent !== 'play') {
      if (moved && !e.muted && !e.seeking && now - P.intentAt > 1500) { log('song is running although marked paused → marked playing'); setIntent('play'); refresh(); }   // the truth wins
      P.progAt = now; P.progT = e.currentTime; P.stuckAt = 0; P.handFail = false; if (P.frozen) setFrozen(false); return;
    }
    if (P.seeking || e.seeking) { P.progAt = now; P.progT = e.currentTime; return; }
    if (moved) { P.progT = e.currentTime; P.progAt = now; P.stuckAt = 0; P.handFail = false; P.sysAt = 0; P.quick = false; if (P.hold) setHold(false); if (P.frozen) setFrozen(false); if (interrupted()) sessionCheck(now, e); else { P.silAt = 0; P.silTries = 0; } return; }   // moving along fine
    if (P.progT < 0) P.progT = e.currentTime;
    if (e.ended) { if (now - P.progAt > 800 || gapMs > 5000) { P.progAt = now; onEnded(e); } return; }   // the "finished" signal got lost
    if (P.hold) { P.progAt = now; return; }                                         // another app has the sound: wait
    if (interrupted()) { if (now > P.repairUntil) setHold(true); return; }   // (not while Wave itself has stopped the song for a moment to ask for the sound again)
    if (gapMs > 5000) { P.progAt = now; if (!P.stuckAt) { P.stuckAt = now; P.tries = 0; P.nextTry = now + 1500; } }   // the app was asleep and the music isn't moving
    const d = e.duration;
    if (!e.paused && P.pendingSeek == null && isFinite(d) && e.currentTime > .5 && d - e.currentTime < 3 && now - P.progAt > 1500) { P.progAt = now; onEnded(e); return; }   // frozen right at the end: some files never report that they finished
    if (!P.stuckAt) { P.stuckAt = P.progAt; P.tries = 0; P.nextTry = P.progAt + 5000; }
    if (now - P.stuckAt > 3500) setFrozen(true);   // be honest on screen
    if (now < P.nextTry) return;
    if (P.sysAt && !P.sysInt && e.paused) { log('no other app involved (headphones?) → stays paused'); setIntent('pause'); refresh(); return; }
    const n = P.tries++; P.nextTry = now + (WAITS[n] || 30000);
    if (!P.handFail && !e.paused && e.readyState < 3 && now - P.dataAt < 8000) { log('still loading, leaving it alone'); return; }
    recover(n);
  }
  Keep.onBeat = beat;
  setInterval(beat, 1000);
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},500)'], { type: 'text/javascript' }))); w.onmessage = beat; } catch (er) {}

  setInterval(() => { if (P.intent === 'play' && document.hidden) Log.save(); }, 20000);
  /* ----- resume ----- */
  function saveResume(){ if (!S.user || !cur() || P.src?.type !== 'playlist') return; store.set('resume.' + S.user, { src: P.src, ids: P.ids, order: P.order, i: P.i, t: el().ended ? 0 : ((SIMPLE && P.want != null ? P.want : curTime()) || 0) }); }
  function restore(){
    const r = store.get('resume.' + S.user); if (!r || !st().resume || r.src?.type !== 'playlist' || !plById(r.src.id)) return;
    const order = (r.order || []).filter(id => mediaById(id)); if (!order.length) return;
    P.ids = (r.ids || order).filter(id => mediaById(id)); P.order = order; P.src = r.src; P.i = clamp(order.indexOf(r.order[r.i]), 0, order.length - 1);
    load(false, false, r.t);
  }

  /* ----- UI: rows, now-playing card, banner, big view ----- */
  const srcName = () => { const s = P.src; if (!s) return ''; return s.type === 'setlist' ? 'Setlist' : s.type === 'mix' ? (s.name || 'Daily mix') : (plById(s.id)?.name || 'a deleted playlist'); };
  const playing = () => SIMPLE ? (!!cur() && !P.holdOn && !els[0].paused && !els[0].ended) : (!!cur() && !el().paused && !el().ended && P.intent === 'play' && !P.frozen);
  const stateLabel = () => SIMPLE ? (playing() ? 'Now playing' : P.back ? 'Paused by your phone' : 'Paused') : playing() ? 'Now playing' : P.intent !== 'play' ? 'Paused' : P.hold ? (P.needOpen ? 'Open Wave to bring the sound back' : 'Waiting — another app is playing') : (!el().paused && el().readyState < 3 ? 'Loading…' : 'Resuming…');
  const repBtn = sz => { const s = st(); return `<button class="iconbtn${s.repeat !== 'off' ? ' on' : ''}" data-pl-act="repeat" title="Repeat">${ic('repeat', sz)}${s.repeat === 'one' ? '<sup>1</sup>' : ''}</button>`; };
  const castPill = () => `<button class="pill" data-pl-act="cast" title="Play on a TV, speaker or another device">${ic('cast', 14)}<span>Stream</span></button>`;
  const carPill = () => `<button class="pill" data-pl-act="car" title="Car mode">${ic('car', 14)}<span>Car mode</span></button>`;
  const sleepPill = () => `<button class="pill${P.sleep ? ' on' : ''}" data-pl-act="sleep" title="Sleep timer">${ic('moon', 14)}<span data-sleep-label>${P.sleep ? fmtTime(remaining()) : 'Sleep'}</span></button>`;
  function nowCardHTML(m){
    const s = st(), vol = s.volume;
    return `<div class="nc-top">${songIcon(m).replace('<div class="qicon', '<div data-pl-act="big" title="Open big view" class="qicon')}
        <div class="meta"><small>${stateLabel()}</small><div class="t">${esc(m.title)}</div><div class="r">${esc(m.artist)}</div></div>
        <button class="iconbtn" data-pl-act="big" title="Open big view">${ic('expand', 18)}</button></div>
      <div class="seekrow"><span data-t="cur">0:00</span><div class="seekwrap"><input type="range" class="seek" min="0" max="1000" value="0" aria-label="Seek"></div><span data-t="dur">${fmtDur(m.duration)}</span></div>
      <div class="nc-ctrls">
        <div class="grp">
          <button class="iconbtn${s.shuffle ? ' on' : ''}" data-pl-act="shuffle" title="Shuffle">${ic('shuffle', 18)}</button>
          <button class="iconbtn" data-pl-act="prev" title="Previous">${ic('prev', 20)}</button>
          <button class="playbtn" data-pl-act="toggle" title="Play or pause">${ic(playing() ? 'pause' : 'play', 20)}</button>
          <button class="iconbtn" data-pl-act="next" title="Next">${ic('next', 20)}</button>
          ${repBtn(18)}
        </div>
        ${PHONE_VOLUME ? '' : `<div class="nc-vol"><button class="iconbtn" data-pl-act="mute" title="Mute">${ic(vol ? 'vol' : 'mute', 19)}</button><input type="range" class="volr" min="0" max="${volPosMax()}" value="${volToPos(vol)}" style="--p:${volPct(vol)}%" aria-label="Volume"><span class="volpct${vol > 100 ? ' boost' : ''}${vol > 200 ? ' loud' : ''}" data-volpct>${vol}%</span></div>`}
        <div class="grp">${sleepPill()}${carPill()}${abPill()}${castPill()}</div>
      </div>`;
  }
  // the bar at the bottom of every page, like other music apps
  function paintBar(m, force){
    const b = $('#pbar'); if (!b) return;
    const on = barOn(m);
    b.hidden = !on; document.body.classList.toggle('has-pbar', on);
    if (!on) { b.innerHTML = ''; b.dataset.id = ''; return; }
    const so = S.settings, fxk = String(!!P.is8d) + (plFx() ? +plFx().speed || 1 : 1) + [so.pb8d, so.pbFlow, so.pbSound, so.autoplay, so.pbAB !== false].map(Number).join('');
    if (!force && b.dataset.id === m.id && b.dataset.e8 === fxk && b.innerHTML) return;
    b.dataset.id = m.id; b.dataset.e8 = fxk; const s = st(), vol = s.volume, [tl, tr] = pbExtras(m);
    b.innerHTML = `<div class="pb-who" data-pl-act="big" title="Open big view">${songIcon(m)}<div class="meta"><div class="t">${esc(m.title)}${P.is8d ? '<span class="chip8d">8D</span>' : ''}${(() => { const fx = plFx(), sp = fx && +fx.speed > 0 ? +fx.speed : 1; return Math.abs(sp - 1) > .001 ? `<span class="chip8d">${sp.toFixed(2).replace(/0$/, '')}×</span>` : ''; })()}</div><div class="r">${esc(m.artist)}</div></div></div>
      <div class="pb-mid"><div class="pb-ctl"><span class="pb-side l">${tl}<button class="iconbtn pb-x${s.shuffle ? ' on' : ''}" data-pl-act="shuffle" title="Shuffle">${ic('shuffle', 17)}</button></span><button class="iconbtn" data-pl-act="prev" title="Previous">${ic('prev', 19)}</button><button class="playbtn" data-pl-act="toggle" title="Play or pause">${ic(playing() ? 'pause' : 'play', 20)}</button><button class="iconbtn" data-pl-act="next" title="Next">${ic('next', 19)}</button><span class="pb-side r">${repBtn(17).replace('class="iconbtn', 'class="iconbtn pb-x')}${tr}</span></div>
        <div class="seekrow"><span data-t="cur">0:00</span><div class="seekwrap"><input type="range" class="seek" min="0" max="1000" value="0" aria-label="Seek"></div><span data-t="dur">${fmtDur(m.duration)}</span></div></div>
      <div class="pb-right">${PHONE_VOLUME ? '' : `<button class="iconbtn" data-pl-act="mute" aria-label="Mute">${ic(vol ? 'vol' : 'mute', 18)}</button><input type="range" class="volr" min="0" max="${volPosMax()}" value="${volToPos(vol)}" style="--p:${volPct(vol)}%" aria-label="Volume"><span class="volpct${vol > 100 ? ' boost' : ''}${vol > 200 ? ' loud' : ''}" data-volpct>${vol}%</span>`}<button class="iconbtn" data-pl-act="big" aria-label="Open big view">${ic('expand', 18)}</button></div>
      <button class="pb-close" data-pl-act="hidebar" aria-label="Hide the player bar">${ic('x', 14)}</button>`;
    tipBar(b); try { progress(); } catch (e) {}
  }
  function barOn(m = cur()){ return !!m && !!S.settings.playerBar && !!S.user && !(P.barHidden && !playing()); }   // is the song on the bottom player right now?
  function tipBar(b){ b.querySelectorAll('button,[data-pl-act]').forEach(x => { if (x.classList.contains('pb-close')) return; const l = x.getAttribute('aria-label') || x.getAttribute('title'); if (l) x.dataset.tip = l; }); }
  // Settings → Player bar: buttons from the playlist page you can add to the bar
  function pbExtras(m){   // heart on the left by Shuffle; sleep timer and car mode on the right by Repeat; the buttons switched on in Settings → Player bar are shared out so both sides stay even
    const so = S.settings, pl = fxOwner(), L = [], R = [], opt = [];
    if (m) L.push(Fav.btn(m, 17).replace('class="iconbtn favb', 'class="iconbtn pb-x pb-core favb'));
    R.push(`<button class="iconbtn pb-x pb-core${P.sleep ? ' on' : ''}" data-pl-act="sleep" aria-label="Sleep timer">${ic('moon', 17)}</button>`);
    if (so.pbFlow) opt.push(`<button class="iconbtn pb-x pb-opt${so.autoplay ? ' on' : ''}" data-pl-act="flow" aria-label="${so.autoplay ? 'Whole playlist' : 'One song'}">${ic(so.autoplay ? 'list' : 'note', 17)}</button>`);
    if (so.pbSound) opt.push(`<button class="iconbtn pb-x pb-opt${pl && soundSet(pl) ? ' on' : ''}" data-pl-act="sound" aria-label="Speed and pitch">${ic('sliders', 17)}</button>`);
    if (so.pb8d && !isIOS) opt.push(`<button class="iconbtn pb-x pb-opt pb-8d${P.is8d ? ' on' : ''}" data-pl-act="e8d" aria-label="8D audio">8D</button>`);
    if (so.pbAB !== false) { const a = abOf(); opt.push(`<button class="iconbtn pb-x pb-opt pb-8d pb-ab${a ? (a.b != null ? ' on' : ' half') : ''}" data-pl-act="ab" aria-label="A-B repeat${a ? ': ' + esc(abLabel()) : ''}">A-B</button>`); }
    for (const o of opt) (L.length < R.length ? L : R).push(o);
    return [L.slice().reverse().join(''), R.join('')];
  }
  function bigHTML(m){
    const s = st(), vol = s.volume;
    return `<div class="big-in">
      <div class="big-head"><button class="iconbtn" data-pl-act="close" title="Close">${ic('down', 26)}</button><div class="lbl">Playing from<button data-pl-act="goto">${esc(srcName())}</button></div><span class="big-acts">${Fav.btn(m, 19)}<button class="iconbtn" data-pl-act="notes" aria-label="Notes on this song">${ic('note', 19)}</button><button class="iconbtn" data-pl-act="rest" aria-label="Resting mode">${ic('moon', 19)}</button><button class="iconbtn" data-pl-act="edit" title="Edit song">${ic('edit', 19)}</button></span></div>
      <div class="big-body${PHONE_VOLUME ? ' single' : ''}">
        <div class="big-left">
          ${PHONE_VOLUME && Lyr.tabOn() ? Lyr.card(m) : `<div class="big-art">${songIcon(m)}</div>`}
          <div class="big-info"><div class="big-t">${esc(m.title)}</div><div class="big-r">${esc(m.artist)}</div></div>
          <div class="seekrow"><span data-t="cur">0:00</span><div class="seekwrap"><input type="range" class="seek" min="0" max="1000" value="0" aria-label="Seek"></div><span data-t="dur">${fmtDur(m.duration)}</span></div>
          <div class="big-ctrl">
            <button class="iconbtn${s.shuffle ? ' on' : ''}" data-pl-act="shuffle" title="Shuffle">${ic('shuffle', 22)}</button>
            <button class="iconbtn" data-pl-act="prev" title="Previous">${ic('prev', 28)}</button>
            <button class="playbtn" data-pl-act="toggle">${ic(playing() ? 'pause' : 'play', 28)}</button>
            <button class="iconbtn" data-pl-act="next" title="Next">${ic('next', 28)}</button>
            ${repBtn(22)}
          </div>
          ${PHONE_VOLUME ? '' : `<div class="nc-vol" style="max-width:none;width:100%;margin-top:12px"><button class="iconbtn" data-pl-act="mute">${ic(vol ? 'vol' : 'mute', 19)}</button><input type="range" class="volr" min="0" max="${volPosMax()}" value="${volToPos(vol)}" style="--p:${volPct(vol)}%" aria-label="Volume"><span class="volpct${vol > 100 ? ' boost' : ''}${vol > 200 ? ' loud' : ''}" data-volpct>${vol}%</span></div>`}
          <div class="big-extra">${sleepPill()}${carPill()}${abPill()}${castPill()}${Lyr.pillHTML()}${PHONE_VOLUME ? `<span class="phone-vol">${ic('vol', 14)}Use your phone’s volume buttons</span>` : ''}</div>
          ${PHONE_VOLUME ? `<p class="big-hint">Swipe up or down to change song</p>` : ''}
        </div>
        ${PHONE_VOLUME ? '' : Lyr.tabOn() ? `<div class="big-right">${Lyr.card(m)}</div>` : `<div class="big-right"><div class="viz-card glass upnext"><div class="viz-top"><b>Up next</b><small>Scroll to change song</small></div><div id="bigList">${bigListHTML()}</div></div></div>`}
      </div></div>`;
  }
  // big view (computer): the songs around the current one; scrolling anywhere on the page steps through them
  function bigListHTML(){
    const a = Math.max(0, Math.min(P.i - 2, P.order.length - 8)), b = Math.min(P.order.length - 1, a + 7); let h = '';
    for (let i = a; i <= b; i++) { const m = mediaById(P.order[i]); if (m) h += `<div class="bl-row${i === P.i ? ' on' : ''}" role="button" tabindex="0" data-jump-i="${i}">${songIcon(m)}<span class="meta"><span class="t">${esc(m.title)}</span><span class="r">${esc(m.artist)}</span></span><span class="dur">${fmtDur(effLen(m))}</span></div>`; }
    return h;
  }
  function stepBy(dir){
    if (!P.order.length) return; let i = P.i + dir;
    if (i < 0 || i >= P.order.length) { if (st().repeat === 'all' && P.order.length > 1) i = (i + P.order.length) % P.order.length; else return; }
    P.bigDir = dir; P.i = i; load(true);
  }
  function jumpTo(i){ if (i === P.i || !mediaById(P.order[i])) return; P.bigDir = i > P.i ? 1 : -1; P.i = i; load(true); }
  { let acc = 0, lastEv = 0, lastStep = 0;
    $('#big').addEventListener('wheel', e => {
      const b = $('#big'); if (isIOS || !b.classList.contains('open') || e.ctrlKey || !cur()) return;
      const fits = b.scrollHeight <= b.clientHeight + 2, atEdge = e.deltaY > 0 ? b.scrollTop + b.clientHeight >= b.scrollHeight - 2 : b.scrollTop <= 0;
      if (!fits && !atEdge) return;   // a short window scrolls the page first; at its edge, scrolling changes the song
      e.preventDefault();
      const now = Date.now(); if (now - lastEv > 260) acc = 0; lastEv = now;
      if (now - lastStep < 420) return;
      acc += e.deltaY; if (Math.abs(acc) < 40) return;
      lastStep = now; stepBy(acc > 0 ? 1 : -1); acc = 0;
    }, { passive: false });
    $('#big').addEventListener('click', e => { const r = e.target.closest('[data-jump-i]'); if (r) jumpTo(+r.dataset.jumpI); });
    // phones: swipe up for the next song, down for the previous one
    let ts = null;
    $('#big').addEventListener('touchstart', e => { const b = $('#big'); if (e.touches.length !== 1 || e.target.closest('input')) { ts = null; return; } ts = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now(), top: b.scrollTop }; }, { passive: true });
    $('#big').addEventListener('touchend', e => {
      const b = $('#big'), s0 = ts; ts = null; if (!s0 || !cur() || !b.classList.contains('open')) return;
      const t = e.changedTouches[0], dx = t.clientX - s0.x, dy = t.clientY - s0.y;
      if (Math.abs(dy) < 70 || Math.abs(dy) < Math.abs(dx) * 1.5 || Date.now() - s0.at > 800) return;
      const fits = b.scrollHeight <= b.clientHeight + 2, atEdge = dy < 0 ? s0.top + b.clientHeight >= b.scrollHeight - 2 : s0.top <= 0;
      if (fits || atEdge) stepBy(dy < 0 ? 1 : -1);
    }, { passive: true });
  }
  function render(force){
    const m = cur();
    document.body.classList.toggle('is-playing', playing());
    const nc = $('#plNow');
    try { renderGHero(); } catch (e) {}
    if (!m) { P.renderedId = null; if (nc) nc.hidden = true; $('#big').innerHTML = ''; paintBar(null); renderBanner(); markPlaying(); return; }
    paintBar(m, force);
    if (force || P.renderedId !== m.id) {
      P.renderedId = m.id;
      if (nc) { nc.innerHTML = nowCardHTML(m); }
      if ($('#big').classList.contains('open')) { $('#big').innerHTML = bigHTML(m); if (P.bigDir) $('#big .big-left')?.classList.add(P.bigDir > 0 ? 'in-up' : 'in-down'); }
      P.bigDir = 0;
    }
    if (nc) { nc.hidden = !(S.setView ? P.src?.type === 'setlist' : (P.src?.type === 'playlist' && P.src.id === S.openPl)); if (!nc.innerHTML) nc.innerHTML = nowCardHTML(m); }
    refresh();
    try { progress(); } catch (e) {}   // (a bar drawn again starts at 0:00 — put it straight back where the song is)
  }
  // light update: play/pause icons, toggles, labels — keeps inputs intact
  function refresh(){
    P.lbl = stateLabel();
    const m = cur(), s = st();
    if (P.barHidden && playing()) { P.barHidden = false; paintBar(m, true); }
    document.body.classList.toggle('is-playing', playing());
    $$('[data-pl-act="toggle"]').forEach(b => { const big = b.closest('.big-ctrl'); b.innerHTML = ic(playing() ? 'pause' : 'play', big ? 28 : 20); });
    $$('[data-pl-act="shuffle"]').forEach(b => { b.classList.toggle('on', s.shuffle); b.classList.toggle('smart', !!(s.shuffle && s.shuffleSmart)); const l = !s.shuffle ? 'Shuffle' : s.shuffleSmart ? 'Smart shuffle (no artist twice in a row)' : 'Shuffle is on'; b.title = l; b.setAttribute('aria-label', l); if (b.dataset.tip != null) b.dataset.tip = l; });
    $$('[data-pl-act="repeat"]').forEach(b => { b.classList.toggle('on', s.repeat !== 'off'); const sup = b.querySelector('sup'); if (s.repeat === 'one' && !sup) b.insertAdjacentHTML('beforeend', '<sup>1</sup>'); if (s.repeat !== 'one' && sup) sup.remove(); });
    $$('[data-pl-act="sleep"]').forEach(b => { b.classList.toggle('on', !!P.sleep); const l = b.querySelector('[data-sleep-label]'); if (l) l.textContent = P.sleep ? fmtTime(remaining()) : 'Sleep'; });
    $$('#plNow .nc-top small, [data-live-label]').forEach(x => x.textContent = stateLabel());
    syncVol(); progress(); markPlaying(); renderBanner(); mediaSessionState(); desktopPresence();
  }
  function progress(){
    const m = cur(); if (!m) return;
    const e = el(), real = !P.holdOn && isFinite(e.duration) && e.duration > 0, d = real ? e.duration : (m.duration || 0), t = Math.min(curTime(), d || Infinity), p = d ? t / d : 0;
    if (!P.seeking) $$('.seek').forEach(s => { s.value = Math.round(p * 1000); s.style.setProperty('--p', p * 100 + '%'); });
    $$('[data-t="cur"]').forEach(x => x.textContent = fmtTime(t));
    $$('[data-t="dur"]').forEach(x => x.textContent = fmtDur(d));
    try { Notes.tick(t); } catch (er) {}
    if (P.ab || P.abShown) { abOf(); paintAB(); }
    androidState();
    // the lock screen / Control Center gets the same numbers the app shows, straight from the file that's actually loaded
    try { if (d > 0 && !Bus.video && 'setPositionState' in navigator.mediaSession) navigator.mediaSession.setPositionState({ duration: d, position: clamp(t, 0, d), playbackRate: e.playbackRate || 1 }); } catch (er) {}
  }
  function markPlaying(){
    const id = cur()?.id, on = playing();
    // the big button at the top of a playlist (and "Start Setlist") says what is going on
    const mine = !!id && (S.setView ? P.src?.type === 'setlist' : (P.src?.type === 'playlist' && P.src.id === S.openPl));
    $$('#page-playlists [data-pp="play"], #page-playlists [data-sl="start"]').forEach(pb => { const want = mine && on ? 'Playing' : pb.dataset.sl ? 'Start Setlist' : 'Play'; if (pb.dataset.lbl !== want) { pb.dataset.lbl = want; pb.innerHTML = ic(want === 'Playing' ? 'pause' : 'play', 16) + want; pb.title = want === 'Playing' ? 'Playing — tap to pause' : want; } });
    $$('.song[data-mid]').forEach(r => { const me = r.dataset.mid === id; r.classList.toggle('playing', me); const b = r.querySelector('.rowplay'); if (b) { const want = me && on ? 'pause' : 'play'; if (b.dataset.icon !== want) { b.dataset.icon = want; b.innerHTML = ic(want, 15); b.title = want === 'pause' ? 'Pause' : 'Play'; } } });
  }
  function openBig(){ const m = cur(); if (!m) return; const b = $('#big'); b.innerHTML = bigHTML(m); b.classList.add('open'); P.renderedId = m.id; refresh(); }
  function closeBig(){ $('#big').classList.remove('open'); }

  document.addEventListener('input', e => {
    if (e.target.classList.contains('seek')) { P.seeking = true; e.target.style.setProperty('--p', e.target.value / 10 + '%'); const d = el().duration || cur()?.duration || 0; $$('[data-t="cur"]').forEach(x => x.textContent = fmtTime(d * e.target.value / 1000)); }
    if (e.target.classList.contains('volr')) setVolume(posToVol(+e.target.value));
  });
  document.addEventListener('change', e => {
    if (e.target.classList.contains('seek')) { const d = (isFinite(el().duration) && el().duration) || cur()?.duration || 0; if (d) seekTo(d * e.target.value / 1000); P.seeking = false; }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pl-act]'); if (!b) return;
    const a = b.dataset.plAct;
    if (a === 'goto') { e.stopPropagation(); closeBig(); gotoSource(); return; }
    ({ toggle, next: () => next(false), prev, shuffle: toggleShuffle, repeat: cycleRepeat, mute: toggleMute,
       big: openBig, close: closeBig, sleep: sleepMenu, cast: castMenu,
       fx: () => { const p = P.src?.type === 'playlist' ? plById(P.src.id) : null; if (p) openFx(p); },
       hidebar: () => { P.barHidden = true; paintBar(cur(), true); try { renderGHero(); } catch (e) {} desktopPresence(); },
       flow: () => { S.settings.autoplay = !S.settings.autoplay; saveSettings(); paintBar(cur(), true); toast(S.settings.autoplay ? 'Plays the whole playlist, one song after another' : 'One song at a time: the music stops when a song ends', 2800); },
       sound: () => { const p = fxOwner(); if (p) openSound(p); },
       e8d: () => { const p = fxOwner(); if (p) toggle8D(p).then?.(() => paintBar(cur(), true)); },
       car: () => Car.open(),
       ab: abPress, notes: () => Notes.open(cur()), rest: () => { closeBig(); Rest.open(); }, lyrics: () => Lyr.setTab(!Lyr.tabOn()),
       edit: () => { const m = cur(); if (m) openEditSong(m); } })[a]?.();
  });
  /* ----- play on another device: TV, speaker, headphones -----
     Apple devices get the system's AirPlay list. Elsewhere the browser can't send stored files to a TV by itself,
     so Wave lets you pick the sound output where the browser allows it, and shows how to connect a device where it doesn't. */
  let sinkId = '';
  const canSink = () => !!navigator.mediaDevices?.enumerateDevices && (P.ctx ? typeof P.ctx.setSinkId === 'function' : typeof el().setSinkId === 'function');
  let castTarget = null;
  async function setSink(id){
    const real = id === 'default' ? '' : id;
    try { if (castTarget) await castTarget.setSinkId(real); else if (P.ctx) await P.ctx.setSinkId(real); else await Promise.all(els.map(e => e.setSinkId(real))); sinkId = real; return true; } catch (er) { return false; }
  }
  async function castMenu(target){
    const vidEl = target instanceof HTMLMediaElement ? target : null;
    if (!vidEl && !cur()) { toast('Play a song first'); return; }
    const e = vidEl || el(); castTarget = vidEl;
    if (typeof e.webkitShowPlaybackTargetPicker === 'function') { try { e.webkitShowPlaybackTargetPicker(); return; } catch (er) {} }
    let outs = [];
    if (canSink()) { try { outs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications'); } catch (er) {} }
    const ua = navigator.userAgent, android = /Android/i.test(ua), mac = /Mac/i.test(navigator.platform || ua) && !isIOS;
    const how = isIOS ? ['Swipe down from the top-right corner of the screen, tap the AirPlay symbol in the corner of the music box, and pick your TV or speaker.', 'Bluetooth speakers and headphones: connect them in Settings → Bluetooth and the music follows.']
      : android ? ['Swipe down from the top of the screen. On the Wave player, tap the output button in its corner and pick your speaker, headphones or TV.', 'Chromecast or smart TV: open quick settings, tap Cast (Smart View on Samsung) and pick the TV. Everything the phone plays goes to it.']
      : mac ? ['Click Control Centre → Sound and pick your AirPlay TV, HomePod or Bluetooth speaker. Wave follows the Mac\'s sound output.']
      : ['Bluetooth speaker or headphones: Settings → Bluetooth & devices → Add device.', 'TV on an HDMI cable: plug it in and choose it as the sound output.', 'Wireless TV: press Windows + K and pick the TV.'];
    const list = outs.length ? `<div class="cast-list"><button class="cast-dev${!sinkId ? ' on' : ''}" data-sink="default">${ic('music', 18)}<span>This device (normal output)</span></button>${outs.map((d, i) => `<button class="cast-dev${sinkId === d.deviceId ? ' on' : ''}" data-sink="${esc(d.deviceId)}">${ic('cast', 18)}<span>${esc(d.label || 'Output ' + (i + 1))}</span></button>`).join('')}</div>` : '';
    openModal(`<h3>Play on another device</h3><p class="sub">${outs.length ? 'Pick where the sound should come out. Don\'t see your device? Connect it first:' : 'Wave plays through whatever this device is connected to. Connect a TV or speaker like this:'}</p>${list}<ul class="cast-how">${how.map(x => `<li>${x}</li>`).join('')}</ul><div class="m-row"><button class="btn primary" data-m="close">Done</button></div>`);
    $$('#modal [data-sink]').forEach(b => b.onclick = async () => {
      if (await setSink(b.dataset.sink)) { $$('#modal [data-sink]').forEach(x => x.classList.toggle('on', x === b)); toast('Now playing on ' + b.textContent.trim()); }
      else toast("Couldn't switch to that device");
    });
  }
  function sleepMenu(){
    const opts = [[5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], ['song', 'End of song']];
    openModal(`<h3>Sleep timer</h3><p class="sub">${P.sleep ? `Music stops in <b data-sleep-label>${fmtTime(remaining())}</b>.` : 'Pick when the music should stop.'} It fades out over the last ${st().sleepFade} seconds.</p>
      <div class="chips">${opts.map(([v, l]) => `<button data-sl="${v}">${l}</button>`).join('')}</div>
      <div class="newpl" style="margin-bottom:14px"><input class="field" id="slCustom" type="number" min="1" max="600" placeholder="Custom minutes"><button class="btn primary sm" id="slSet">Set</button></div>
      <div class="m-row">${P.sleep ? '<button class="btn ghost" id="slOff">Turn off</button>' : ''}<button class="btn ghost" data-m="close">Close</button></div>`);
    $$('[data-sl]').forEach(x => x.onclick = () => { closeModal(); setSleep(x.dataset.sl === 'song' ? 'song' : +x.dataset.sl); });
    $('#slSet').onclick = () => { const v = +$('#slCustom').value; if (v > 0) { closeModal(); setSleep(v); } else { try { $('#slCustom').focus(); } catch (e) {} toast('Type the minutes first, like 45'); } };
    if ($('#slOff')) $('#slOff').onclick = () => { closeModal(); cancelSleep(); };
  }
  function gotoSource(){
    if (P.src?.type === 'setlist') { S.openPl = null; S.setView = true; setPage('playlists'); return; }
    let id = P.src && P.src.type === 'playlist' && plById(P.src.id) ? P.src.id : null;
    if (!id) {   // Jump back in, Wave picks, the queue: the playlist the song is in (the one it was last played from first)
      const mid = P.order[P.i], has = sortedPls().filter(p => p.songs.includes(mid));
      id = (has.find(p => p.id === P.lastPl) || has[0])?.id || null;
      if (!id) { setPage('home'); return; }
    }
    S.openPl = id; S.setView = false; S.songSearch = ''; setPage('playlists');
    setTimeout(() => { const el = document.querySelector(`#page-playlists .song[data-mid="${P.order[P.i]}"]`), c = $('#content'); if (!el || !c || !el.offsetParent) return; const r = el.getBoundingClientRect(), cr = c.getBoundingClientRect(); c.scrollTo({ top: Math.max(0, c.scrollTop + (r.top - cr.top) - (cr.height - r.height) / 2), behavior: 'smooth' }); }, 80);   // (only the page itself scrolls — never the frame around it)
  }

  /* ----- lock screen / notification controls ----- */
  const artCache = new Map();
  function artFor(m){
    if (m.icon) return m.icon;
    if (artCache.has(m.id)) return artCache.get(m.id);
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), h = hash(m.title + m.artist) % 360;
    const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, `hsl(${h},75%,58%)`); g.addColorStop(1, `hsl(${(h + 50) % 360},70%,34%)`);
    x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.fillStyle = 'rgba(255,255,255,.93)'; x.font = 'bold 240px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(initial(m.title), 256, 270);
    const u = c.toDataURL('image/png'); artCache.set(m.id, u); return u;
  }
  function mediaSession(){ androidState(true); try {
    const m = cur(); if (!m || !('mediaSession' in navigator) || Bus.video) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: m.title, artist: m.artist, album: srcName() + ' · Wave.mp4', artwork: [{ src: artFor(m), sizes: '512x512', type: m.icon ? 'image/jpeg' : 'image/png' }] });
  } catch (e) {} }
  let lastPresence = '';
  function desktopPresence(){
    const d = window.waveDesktop; if (!d) return;
    const m = cur(), e = el(), on = !!m && playing() && !!S.user;
    // (between two songs the next one is still loading for a moment: that is neither paused nor idle — leave the status as it is, for a few seconds at most)
    if (m && !on && S.user && P.intent === 'play' && !P.barHidden) { if (!P.presWait) P.presWait = Date.now(); if (Date.now() - P.presWait < 4000) { clearTimeout(P.presT); P.presT = setTimeout(desktopPresence, 4100); return; } } else P.presWait = 0;
    if (on) P.idleAt = 0; else if (!P.idleAt) P.idleAt = Date.now();
    const vid = Bus.video && Bus.video.now ? Bus.video.now() : null;
    const so = S.settings, begun = (e.currentTime || P.pos || 0) > .5, paused = !!m && !on && !!S.user && !vid && so.rpcPaused !== false && begun && !P.barHidden;   // (a song that hasn't started yet, or whose player you closed with X, isn't “paused”: that's idle)
    const info = S.user && so.rpcOn === false ? { off: true, playing: false }
      : on || paused ? { playing: on, paused: !on, title: m.title, artist: m.artist, playlist: srcName(), position: e.currentTime || 0, duration: (isFinite(e.duration) && e.duration) || m.duration || 0, rate: e.playbackRate || 1 }
      : !S.user ? { playing: false, idle: true, status: 'launcher', since: P.idleAt }
      : vid ? { playing: false, idle: true, status: 'cinema', title: vid.title, since: vid.since }
      : { playing: false, idle: true, since: P.idleAt };
    // Settings → Discord RPC: the song's own cover (or the Wave picture), and the Discord and Download buttons under your status
    info.line = 'name'; info.timeline = true;
    if (m && (on || paused) && so.rpcArt !== false) { const a = PresArt.get(m); if (a) info.art = a; }
    info.buttons = PRESENCE_BUTTONS.filter(b => b.label === 'Discord' ? so.rpcBtnDiscord !== false : so.rpcBtnDownload !== false);
    const key = info.off ? 'off' : (on || paused) ? [on ? 'on' : 'paused', info.title, info.artist, info.playlist, on ? Math.round((Date.now() / 1000 - info.position / info.rate) / 3) : 0, Math.round(info.duration), info.rate, info.line, info.timeline, info.art || '', info.buttons.map(b => b.label).join('+')].join('|') : (info.idle ? (info.status || 'idle') + (info.title || '') + info.since + info.buttons.map(b => b.label).join('+') : 'off');
    if (key === lastPresence) return; lastPresence = key;
    try { d.presence(info); } catch (er) {}
  }
  if (window.waveDesktop) setInterval(desktopPresence, 10000);
  // The Android app: its notification and lock-screen player show what Wave says here (Android's WebView has no lock-screen
  // player of its own). Sent when something changes, and the position every few seconds while playing.
  let andKey = '', andArt = '', andAt = 0;
  function androidState(force){
    const A = window.WaveAndroid; if (!A || !A.state) return;
    const m = Bus.video ? null : cur(), e = el(), on = !!m && playing();
    const d = m ? ((isFinite(e.duration) && e.duration) || m.duration || 0) : 0, t = m ? Math.min(curTime(), d || Infinity) : 0;
    const key = m ? [m.id, m.title, m.artist, on, Math.round(d)].join('|') : 'none', now = Date.now();
    if (!force && key === andKey && (!on || now - andAt < 5000)) return;
    andKey = key; andAt = now;
    const st = { has: !!m, title: m ? m.title : '', artist: m ? m.artist : '', album: m ? srcName() : '', playing: on, pos: t || 0, dur: d || 0, rate: e.playbackRate || 1 };
    if (m) { const ak = m.id + (m.icon ? m.icon.length : 0); if (ak !== andArt) { andArt = ak; st.art = artFor(m); } }
    try { A.state(JSON.stringify(st)); } catch (er) {}
  }
  function remote(cmd, arg){   // the Android notification / lock screen / headphone buttons
    const v = Bus.video;
    if (cmd === 'play') v ? v.play() : play(); else if (cmd === 'pause') v ? v.pause() : lockPause(); else if (cmd === 'toggle') toggle();
    else if (cmd === 'next') v ? v.next() : next(false); else if (cmd === 'prev') v ? v.prev() : prev(); else if (cmd === 'seek' && isFinite(arg)) v ? v.seekTo(+arg) : seekTo(+arg);
    setTimeout(() => androidState(true), 120);
  }
  function mediaSessionState(){ androidState(); if (Bus.video) return; try { navigator.mediaSession.playbackState = cur() ? (playing() ? 'playing' : 'paused') : 'none'; if (!cur()) navigator.mediaSession.metadata = null; } catch (e) {} }
  // keep the screen honest: whenever you come back to the app (or once a second while it's open), re-read what the audio is really doing
  const resync = () => {
    if (SIMPLE) return sReturn();
    if (!cur()) return;
    const away = P.hidAt ? Date.now() - P.hidAt : 0; P.hidAt = 0;
    if (P.hold) setHold(false);   // you opened Wave: it may take the sound back
    kick(); P.progAt = Date.now(); if (P.stuckAt) P.nextTry = Date.now() + 1200; refresh();
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resync(); else { P.hidAt = Date.now(); P.thawAt = 0; saveResume(); if (SIMPLE) sHidden(); } });   // (thawAt: a press after Wave went to the background again is a real one, not a stale one from the freeze)
  addEventListener('pagehide', () => saveResume());
  addEventListener('pageshow', resync); addEventListener('focus', resync);
  try { const ms = navigator.mediaSession;
    const to = (music, vid) => (...a) => { if (SIMPLE && P.tick && Date.now() - P.tick > 4000) P.thawAt = Date.now(); return Bus.video ? Bus.video[vid](...a) : music(...a); };
    ms.setActionHandler('play', to(play, 'play')); ms.setActionHandler('pause', to(lockPause, 'pause'));
    ms.setActionHandler('nexttrack', to(() => next(false), 'next')); ms.setActionHandler('previoustrack', to(prev, 'prev'));
    ms.setActionHandler('seekto', to(d => seekTo(d.seekTime), 'seekTo'));
    // no seekforward/seekbackward handlers: on iPhone they replace the lock screen's next/previous buttons with ±10s
  } catch (e) {}

  return { get sleeping(){ return !!P.sleep; }, peekNext, start, toggle, play, pause, next: () => next(false), prev, seekBy, seekTo, stop, remote, androidState, setSleep, duck, get ducked(){ return (P.duckBy || 1) < 1; }, barOn, songVol, get monoOn(){ return !!P.isMono; }, get monoNode(){ return P.mono || null; }, get fxOff(){ return SIMPLE || !st().fxEngine || !!P.failed || !(window.AudioContext || window.webkitAudioContext); },
    upNext(){ if (!P.order.length || P.i < 0) return null; const k = P.i < P.order.length - 1 ? P.i + 1 : 0; return P.order.length > 1 || st().repeat === 'all' ? mediaById(P.order[k]) : null; }, get sleepLeft(){ return !P.sleep ? 0 : P.sleep.end === 'song' ? -1 : Math.max(0, P.sleep.end - Date.now()); }, abPress, abSet, abClear(){ P.ab = null; paintAB(); }, get ab(){ return abOf() ? { ...P.ab } : null; },
    pos(){ const e = el(), m = cur(); return { t: m ? (e.currentTime || 0) : 0, d: m ? ((isFinite(e.duration) && e.duration) || m.duration || 0) : 0 }; }, get order(){ return P.order.slice(); }, render, refresh, markPlaying, applyAudio, restore, cur, setVolume, volMax, is8D: () => !!P.is8d, soundState: () => ({ rate: els[P.active].playbackRate, keep: els[P.active].preservesPitch, shifting: !!P.shifting, ratio: P.shift ? P.shift.parameters.get('ratio').value : 1, reverb: P.wet ? Math.round(P.wet.gain.value / 1.1 * 100) : 0 }), audioState: () => ({ engine: !!P.master, gain: P.master ? P.master.gain.value : null, gainTo: P.master ? P.gainTo ?? null : null, limiter: P.limIn ? +P.limIn.gain.value.toFixed(3) : null, boosted: !!P.boosted, sleepFading: !!(P.sleep && P.sleep.fading), sleepGain: P.sleepGain ? +P.sleepGain.gain.value.toFixed(3) : null }), eqState: () => (P.eq ? P.eq.map(f => +f.gain.value.toFixed(2)) : null), xfading: () => !!P.xfading, toggleMute, toggleShuffle, cycleRepeat, openBig, closeBig, sleepMenu,
    get src(){ return P.src; }, get analyser(){ return P.analyser; }, isPlaying: playing, uses: u => els.some(e => e.getAttribute('src') === u), get latency(){ try { const c = P.ctx; return c && c.state === 'running' ? Math.min(.4, (c.outputLatency || 0) + (c.baseLatency || 0)) : 0; } catch (e) { return 0; } }, label: stateLabel, srcName, gotoSource, castMenu, presence: () => desktopPresence(), resession(){ mediaSession(); mediaSessionState(); progress(); },
    syncSet(ids){   // the setlist was reordered or changed while it is playing
      if (P.src?.type !== 'setlist' || !P.order.length) return; const c = P.order[P.i], was = P.i;
      const next = ids.filter(id => mediaById(id)); if (!next.includes(c)) next.splice(Math.min(was, next.length), 0, c);   // the song that is on stays on
      P.ids = next.slice(); P.order = next; P.i = next.indexOf(c);
    },
    removeIds(ids){ if (!P.order.length) return; const c = P.order[P.i]; if (ids.includes(c)) { stop(); return; } P.order = P.order.filter(x => !ids.includes(x)); P.ids = P.ids.filter(x => !ids.includes(x)); P.nextUp = (P.nextUp || []).filter(x => !ids.includes(x)); P.i = P.order.indexOf(c); },
    syncOrder(plId, songs){ if (P.src?.type !== 'playlist' || P.src.id !== plId || !P.order.length) return; const c = P.order[P.i]; P.ids = songs.filter(id => mediaById(id)); if (!st().shuffle) { P.order = P.ids.slice(); P.i = Math.max(0, P.order.indexOf(c)); keepNextUp(c); } },
    playNext, get nextUp(){ return (P.nextUp || []).slice(); } };
})();

