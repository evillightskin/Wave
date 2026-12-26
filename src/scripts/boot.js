
/* Start-up animation. It runs before the rest of Wave so it shows straight away.
   Black hole: the disk forms, the logo comes out, then it all falls in. Or your own video (made in Settings → Start-up).
   With a start-up sound, Wave only opens once the sound has finished (10 seconds at most). */
window.WaveBoot = (() => {
  const LONG = 5, MIN = 4, OUT = .95;   // seconds: normal length, shortest with a sound, the falling-in at the end
  let b = null, raf = 0, waitT = 0, playing = false, t0 = 0, end = LONG, locked = false, kind = '', logo = null, vid = null, onEnd = [], cols = [[58, 139, 255], [123, 92, 255]];
  const now = () => performance.now() / 1000;
  const hex = (h, d) => /^#[0-9a-f]{6}$/i.test(h || '') ? h : d;
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, c, k) => a.map((v, i) => Math.round(v + (c[i] - v) * k));
  const css = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3), easeIn = x => Math.pow(Math.min(1, Math.max(0, x)), 3);
  const skipper = () => { if (playing && !locked) stop(true); };

  /* the two pictures of the disk, worked out pixel by pixel. They are plain functions of numbers, so a worker can do the work next to the page (the page stays free to draw) */
  function ringPx(R, q, C1, C2, hot){   // the glowing ring, seen from above; it is spun and squashed when drawn
    const S = Math.ceil(R * 3.6 * q) * 2, px = new Uint8ClampedArray(S * S * 4), m = S / 2, r0 = R * 1.4, r1 = R * 3.55, r0s = r0 * r0, r1s = r1 * r1;
    for (let y = 0; y < S; y++) { const dy = (y - m) / q; for (let x = 0; x < S; x++) {
      const dx = (x - m) / q, rs = dx * dx + dy * dy; if (rs < r0s || rs > r1s) continue;
      const r = Math.sqrt(rs), k = (r - r0) / (r1 - r0), a = Math.atan2(dy, dx);
      const edge = Math.min(1, (r - r0) / (R * .05)) * Math.pow(1 - k, 2.1);   // bright at the inside, fading out
      const u = r * 102 / R, lane = .5 + .5 * Math.sin(u * .64 + a * 2 + 1.1 * Math.sin(a * 3 + u * .03));   // (clean lanes of dust, the same count at any screen size; wide enough not to shimmer once the ring is squashed flat)
      const n = (.58 + .2 * Math.sin(a * 3 + u * .045) * Math.sin(a * 5 - u * .09) + .1 * Math.sin(a * 9 + u * .12)) * (.34 + .66 * Math.pow(lane, 1.9));
      const v = Math.max(0, edge * n * 1.3), k1 = Math.min(1, k * 2.4), k2 = Math.max(0, k * 1.6 - .5), i = (y * S + x) * 4;
      for (let c = 0; c < 3; c++) { const h = Math.round(hot[c] + (C1[c] - hot[c]) * k1); px[i + c] = Math.round(h + (C2[c] - h) * k2); }
      px[i + 3] = Math.min(255, v * 300);
    } }
    return { S, px };
  }
  function capPx(R, q, C1, hot){   // the far side of the disk, bent up over the top of the hole by gravity: thin clean lanes that fade out towards the sides
    const S = Math.ceil(R * 1.56 * q) * 2, px = new Uint8ClampedArray(S * S * 4), m = S / 2;
    const LN = [[1.072, 1, .0115], [1.118, .62, .0115], [1.168, .42, .0125], [1.224, .27, .0135], [1.287, .17, .015], [1.36, .1, .018]];   // [how far out (in hole radii), how bright, how thick]
    for (let y = 0; y < m; y++) for (let x = 0; x < S; x++) {
      const dx = (x - m) / q, dy = (y - m) / q, r = Math.sqrt(dx * dx + dy * dy), pr = r / R; if (pr < 1.03 || pr > 1.52) continue;
      const up = -dy / r, tp = up <= .05 ? 0 : Math.min(1, (up - .05) / .5), tk = tp * tp * (3 - 2 * tp);   // full over the top, gone before it reaches the sides
      let v = .085 * Math.exp(-(pr - 1.04) / .15);   // a faint glow under the lanes
      for (const [c0, a, w] of LN) { const z = (pr - c0) / w; v += a * Math.exp(-z * z); }
      const kk = Math.min(1, Math.max(0, (pr - 1.06) / .22)), i = (y * S + x) * 4;
      for (let c = 0; c < 3; c++) px[i + c] = Math.round(hot[c] + (C1[c] - hot[c]) * kk);
      px[i + 3] = Math.min(255, v * tk * 235);
    }
    return { S, px };
  }
  /* the black hole, drawn on a canvas. Times are in seconds from the start; `end` can be pushed back while it plays */
  function hole(cv, C1, C2){
    const g = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, disk = null, cap = null, diskR = 0, use = dpr, lite = false, judged = false, job = 0, wk = null; const gaps = [];
    const stars = Array.from({ length: 480 }, () => ({ r: Math.random(), a: Math.random() * Math.PI * 2, s: .5 + Math.random() * 1.6, tw: Math.random() * 6, c: Math.random() }));
    const white = [255, 255, 255], hot = [255, 236, 210];
    const toCanvas = (o, R, q) => { const c = document.createElement('canvas'); c.width = c.height = o.S; c.getContext('2d').putImageData(new ImageData(o.px, o.S, o.S), 0, 0); c.R0 = R; c.q0 = q; return c; };
    function build(R){   // (the ring is made sharper than the screen: it is squashed and spun, and its ends used to look soft)
      const q = Math.min(2.6, Math.max(1.6, dpr * 1.6), 1500 / (R * 3.6)), id = ++job; let got = false;
      const done = (a, c) => { if (got || id !== job) return; got = true; disk = toCanvas(a, R, q); cap = toCanvas(c, R, q); };
      const here = () => { if (!got && id === job) done(ringPx(R, q, C1, C2, hot), capPx(R, q, C1, hot)); };
      try {
        if (!wk) wk = new Worker(URL.createObjectURL(new Blob([`const ringPx=${ringPx};const capPx=${capPx};onmessage=e=>{const d=e.data,a=ringPx(d.R,d.q,d.C1,d.C2,d.hot),c=capPx(d.R,d.q,d.C1,d.hot);postMessage({id:d.id,a,c},[a.px.buffer,c.px.buffer])}`], { type: 'text/javascript' })));
        wk.onmessage = e => { if (e.data && e.data.id === id) done(e.data.a, e.data.c); }; wk.onerror = () => { wk = null; here(); };
        wk.postMessage({ id, R, q, C1, C2, hot }); setTimeout(here, 1200);   // (no answer: the page does it itself)
      } catch (e) { wk = null; here(); }
    }
    function fit(){ W = cv.clientWidth; H = cv.clientHeight; cv.width = W * use; cv.height = H * use; g.setTransform(use, 0, 0, use, 0, 0); const R = Math.min(W, H) * .095; if (R >= 4 && Math.abs(R - diskR) > 4) { diskR = R; build(R); } }   // (R is 0 while the screen has no size yet)
    fit(); addEventListener('resize', fit);
    let last = now(), given = 0, gsum = 0;
    const frame = () => {
      if (!b || b.hidden || kind !== 'hole') { removeEventListener('resize', fit); if (wk) { try { wk.terminate(); } catch (e) {} wk = null; } return; }   // (keeps drawing while it fades out)
      const T = now(), gap = T - last; if (last && gap > .09 && T - t0 < end - OUT && given < 1.2) { const lost = Math.min(gap - .016, 1.2 - given); given += lost; t0 += lost; if (end > LONG) end = Math.max(LONG, end - lost); }   // (Wave was busy for a moment — the picture carries on from where it was instead of jumping ahead; at most 1.2 s in all, so a slow computer is not kept waiting)
      const t = T - t0, dt = Math.min(.05, T - last); last = T;
      if (!judged && t > .45 && gap > 0) { gaps.push(gap); gsum += gap; if (gaps.length >= 22 || (gaps.length >= 6 && gsum > .9)) { judged = true; gaps.sort((x, y) => x - y); const gn = gaps.length, slow = gn >= 8 ? gaps.slice(0, gn - 2).reduce((x, y) => x + y, 0) / (gn - 2) > .028 : gaps[gn >> 1] > .028; if (slow) { lite = true; use = 1; b.classList.add('lite'); fit(); } } }   // (fewer than about 35 pictures a second: the lighter start-up — plain sharpness, half the stars, no soft blur)
      const inK = ease(t / 1.5), outK = easeIn((t - (end - OUT)) / (OUT * .8)), R = diskR * inK * (1 - outK);
      const cx = W / 2, cy = H * .43, far = Math.hypot(W, H) * .55, spin = t * .55 + outK * 3;
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
      // stars spiralling in (faster near the hole, all of them at the end)
      g.globalCompositeOperation = 'lighter';
      for (let si = 0; si < stars.length; si++) { const s = stars[si]; if (lite && (si & 1)) continue;
        const pull = .035 + .16 * (1 - s.r) + outK * 2.4;
        s.r -= s.r * pull * dt; s.a += (.04 + .25 * Math.pow(1 - s.r, 2)) * dt * 2;
        if (s.r < .03) { s.r = .9 + Math.random() * .2; s.a = Math.random() * Math.PI * 2; }
        const r = s.r * far, x = cx + Math.cos(s.a) * r, y = cy + Math.sin(s.a) * r * .62;
        if (Math.hypot(x - cx, (y - cy)) < diskR * 1.1 * inK) continue;
        const al = Math.min(1, t / 1.2) * (.35 + .65 * Math.abs(Math.sin(t * 1.3 + s.tw))) * (1 - outK * .6);
        g.fillStyle = css(s.c < .7 ? white : mix(white, C1, .6), al); g.fillRect(x, y, s.s, s.s);
      }
      if (R > 1 && disk) {
        // soft halo
        let gr = g.createRadialGradient(cx, cy, R * .8, cx, cy, R * 5.5); gr.addColorStop(0, css(C1, .22 * inK)); gr.addColorStop(1, css(C1, 0)); g.fillStyle = gr; g.fillRect(cx - R * 5.5, cy - R * 5.5, R * 11, R * 11);   // (only where the glow is — not the whole screen)
        const sc = R / disk.R0, Sz = disk.width, diskQ = disk.q0, Q = lite ? 'low' : 'high';
        const drawDisk = top => { g.save(); g.beginPath(); top ? g.rect(0, 0, W, cy) : g.rect(0, cy, W, H - cy); g.clip(); g.translate(cx, cy); g.scale(sc / diskQ, sc * .27 / diskQ); g.rotate(spin); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = Q; g.drawImage(disk, -Sz / 2, -Sz / 2); g.restore(); };
        drawDisk(true);   // the far side of the disk, behind the hole
        // the far side bent over the top by gravity: thin lanes above the hole
        if (cap) { const cs = cap.width * (R / cap.R0) / cap.q0; g.globalAlpha = Math.min(1, inK); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = Q; g.drawImage(cap, cx - cs / 2, cy - cs / 2, cs, cs); g.globalAlpha = 1; }
        // the event horizon and its thin photon ring
        g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
        g.globalCompositeOperation = 'lighter';
        gr = g.createRadialGradient(cx, cy, R * .985, cx, cy, R * 1.11); gr.addColorStop(0, css(hot, 0)); gr.addColorStop(.17, css(hot, .95)); gr.addColorStop(.42, css(C1, .4)); gr.addColorStop(1, css(C1, 0));   // (a fine bright line with only a little glow, so the rim is sharp)
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 1.11, 0, Math.PI * 2); g.moveTo(cx + R * .985, cy); g.arc(cx, cy, R * .985, 0, Math.PI * 2, true); g.fill();
        drawDisk(false);   // the near side, in front of the hole
      }
      // the flash as everything falls in
      const fl = Math.max(0, 1 - Math.abs(t - (end - .22)) / .22);
      if (fl > 0) { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .6); gr.addColorStop(0, css(white, .9 * fl)); gr.addColorStop(.25, css(C1, .5 * fl)); gr.addColorStop(1, css(C1, 0)); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      // the logo comes out of the dark below it
      if (logo) {
        const k = ease((t - 1.1) / 1.3), o = k * (1 - easeIn((t - (end - OUT)) / (OUT * .7)));
        logo.style.top = (cy + diskR * 1.85) + 'px'; logo.style.opacity = o.toFixed(3);
        logo.style.transform = `translateY(${(1 - k) * -diskR * 1.4}px) scale(${(.7 + .3 * k) * (1 - outK * .5)})`; logo.style.filter = lite ? '' : `blur(${((1 - k) * 10).toFixed(1)}px)`;
      }
      if (playing && t >= end - .3) stop(false);   // the fade starts as everything falls in
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function begin(st){
    b = b || document.getElementById('boot'); if (!b) return false;
    cancelAnimationFrame(raf); clearTimeout(waitT); if (vid) { try { vid.pause(); } catch (e) {} vid = null; }
    st = st || {};
    let bg = st.oled && st.theme !== 'opal' && !(st.theme === 'ink' && !st.inkNight) ? '#000000' : hex(st.bgColor, '#01020a');
    { const c = rgb(bg), L = (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;   // a light look: the start-up plays on a deep shade of the theme's own colour instead, so the black hole and the logo show
      if (L > .5) bg = '#' + mix(rgb(hex(st.accent, '#5ee7ff')), [0, 0, 0], .84).map(v => v.toString(16).padStart(2, '0')).join(''); }
    b.style.cssText = `--bt-bg:${bg};--a1:${hex(st.accent, '#5ee7ff')}`;
    b.classList.remove('out', 'lite'); b.hidden = false; playing = true; t0 = now(); onEnd = [];
    b.onclick = skipper; return true;
  }
  // kind: 'hole' or 'video'. opts.sound: seconds of start-up sound to wait for (0 = none). opts.preview: can always be clicked away
  function play(k, st, opts){
    opts = opts || {};
    if (!begin(st)) return '';
    const snd = Math.min(10, +opts.sound || 0);
    cols = [rgb(hex(st.bhColor, '#3a8bff')), rgb(hex(st.accent2, '#7b5cff'))];
    const mono = (st.theme === 'obsidian' || st.theme === 'phantom') && !st.myTheme; if (mono) cols = [rgb('#eceef2'), rgb('#8c8f98')]; b.classList.toggle('mono', mono);
    end = snd ? Math.max(k === 'video' ? 0 : MIN, snd + .35) : (k === 'video' ? 0 : k === 'plain' ? 1.6 : LONG); locked = !!snd && !opts.preview;
    b.classList.toggle('skippable', !locked);
    b.innerHTML = `<canvas></canvas><div class="bt-logo">Wave<b>.mp4</b></div><span class="bt-skip">Click to skip</span>`;
    logo = b.querySelector('.bt-logo');
    if (k === 'video') { kind = 'wait'; waitT = setTimeout(() => { if (kind === 'wait') { kind = 'hole'; end = Math.max(end, LONG); t0 = now(); hole(b.querySelector('canvas'), ...cols); } }, 2500); return 'video'; }   // waits for the video from storage; falls back to the black hole
    if (k === 'plain') {   // animation off but a start-up sound is set: just the name until the sound ends
      kind = 'plain'; logo.style.cssText = 'top:44%;transition:opacity .8s ease;'; requestAnimationFrame(() => { if (logo) logo.style.opacity = 1; });
      const tick = () => { if (!playing || kind !== 'plain') return; if (now() - t0 >= end - .3) { stop(false); return; } raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick);
      return 'plain';
    }
    kind = 'hole'; hole(b.querySelector('canvas'), ...cols);
    return 'hole';
  }
  // your own video: url + { a, b (seconds), fit: 'cover'|'contain', sound, vol }
  function video(url, cfg){
    if (!playing || !b) return;
    clearTimeout(waitT); cancelAnimationFrame(raf); kind = 'video';
    const a = Math.max(0, +cfg.a || 0), e = Math.max(a + .5, +cfg.b || a + 5);   // as long as you like
    b.innerHTML = '<span class="bt-skip">Click to skip</span>'; logo = null;
    const v = document.createElement('video'); vid = v; v.playsInline = true; v.preload = 'auto'; v.muted = !cfg.sound; v.volume = Math.min(1, Math.max(0, (cfg.vol ?? 100) / 100));
    if (cfg.fit === 'contain') v.className = 'fit'; b.prepend(v);
    let started = false;
    const fail = () => { if (vid !== v || started) return; v.remove(); vid = null; kind = 'hole'; b.insertAdjacentHTML('afterbegin', '<canvas></canvas><div class="bt-logo">Wave<b>.mp4</b></div>'); logo = b.querySelector('.bt-logo'); end = Math.max(end - (now() - t0), LONG); t0 = now(); hole(b.querySelector('canvas'), ...cols); };
    v.onerror = fail; setTimeout(() => { if (!started) fail(); }, 4000);
    v.onloadedmetadata = () => { try { v.currentTime = a; } catch (er) {} };
    v.onseeked = () => {
      if (started || vid !== v) return; started = true;
      const go = () => { v.classList.add('on'); end = Math.max(end, now() - t0 + (e - a) + .1); tick(); };
      v.play().then(go).catch(() => { v.muted = true; v.play().then(go).catch(fail); });
    };
    const tick = () => { if (!playing || vid !== v) return; if (v.currentTime >= e - .03 || v.ended) { try { v.pause(); } catch (er) {} } if (now() - t0 >= end - .3) { stop(false); return; } raf = requestAnimationFrame(tick); };
    v.src = url;
  }
  // a start-up sound began: keep Wave closed until it ends (from now)
  function holdFor(secs, unskippable){ if (!playing) return; const want = now() - t0 + Math.min(10, secs) + .2; if (want > end) end = want; if (unskippable) { locked = true; b.classList.remove('skippable'); } }
  function release(){ locked = false; if (b) b.classList.add('skippable'); }
  function stop(fast){
    if (!b || !playing) return;
    playing = false; locked = false; clearTimeout(waitT); if (fast || kind !== 'hole') cancelAnimationFrame(raf);
    b.style.transitionDuration = fast ? '.25s' : ''; b.classList.add('out');
    document.body.classList.add('boot-reveal'); setTimeout(() => document.body.classList.remove('boot-reveal'), 1100);
    const v = vid; vid = null;
    if (v && !v.muted) { const v0 = v.volume, s0 = now(); const fade = () => { const k = Math.min(1, (now() - s0) / (fast ? .25 : .9)); try { v.volume = v0 * (1 - k); } catch (e) {} if (k < 1) requestAnimationFrame(fade); }; fade(); }   // the video's sound fades too
    setTimeout(() => { if (playing) return; cancelAnimationFrame(raf); if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} } b.hidden = true; b.innerHTML = ''; b.classList.remove('out'); b.style.transitionDuration = ''; }, fast ? 280 : 1000);
    const fns = onEnd; onEnd = []; fns.forEach(f => { try { f(); } catch (e) {} });
  }
  return { play, video, holdFor, release, stop, onEnd: f => { if (playing) onEnd.push(f); else f(); }, get playing(){ return playing; }, get kind(){ return kind; }, get locked(){ return locked; } };
})();
(() => {
  try {
    const ua = navigator.userAgent, phone = /iPhone|iPad|iPod|Android|Mobile/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (phone || (navigator.webdriver && !window.__WAVE_TEST_BOOT)) return;   // (automated checks skip it unless they ask for it)
    const installed = !!window.waveDesktop || navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia(`(display-mode: ${m})`).matches);
    if (!installed) return;   // a browser shows the website, which has no start-up animation
    let st = {}; try { st = JSON.parse(localStorage.getItem('wave.settings') || '{}') || {}; } catch (e) {}
    let first = true; try { first = !sessionStorage.getItem('wave.booted'); sessionStorage.setItem('wave.booted', '1'); } catch (e) {}
    window.__waveFirstOpen = first;   // also decides whether the start-up sound plays
    const on = st.bootOn !== undefined ? st.bootOn : st.bootAnim !== 'none';
    if (first && on) window.__waveBootAnim = WaveBoot.play(st.bootStyle === 'video' && st.bootVideo ? 'video' : 'hole', st, { sound: st.bootSound ? (st.bootSound.dur || 10) : 0 });
    else if (first && st.bootSound) window.__waveBootAnim = WaveBoot.play('plain', st, { sound: st.bootSound.dur || 10 });
  } catch (e) {}
  // the Windows app waits for this when Windows opened Wave as a widget or minimized: the start-up plays first
  try { if (window.waveDesktop && window.waveDesktop.bootState) window.waveDesktop.bootState(!!window.__waveBootAnim); } catch (e) {}
})();
