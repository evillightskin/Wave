/* =====================================================================
   Obsidian theme: black and white, with soft snow falling; a big welcome box, the queue strip, playlists as pictures,
   the songs you come back to (with how many times you played them), and Daily mixes that change every day.
   The playlist pictures are painted here (nothing is downloaded), the same every time for the same playlist.
   ===================================================================== */
function isObs(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'obsidian' && !DEMO); }
function isSak(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'sakura' && !DEMO); }
function isBlood(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'blood' && !DEMO); }
function isOcean(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'ocean' && !DEMO); }
function isOpal(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'opal' && !DEMO); }
// OLED mode paints every box true black. Opal is a light theme with dark lettering, so there it is left out (the switch is put away in Opal, too)
function oledOn(st){ st = st || S.settings; return !!(st && st.oled && !lightLook(st)); }
function isPhantom(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'phantom' && !DEMO); }
function isCosmic(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'cosmic' && !DEMO); }
// Cosmic is out for everyone (build 62; until then only Wave's owner could pick it)
function canCosmic(){ return !DEMO; }
function hasRows(){ return isObs() || isSak() || isBlood() || isOcean() || isOpal() || isPhantom() || isCosmic() || isInk(); }   // (the themes with the picture rows on Home)
const hasHole = () => !hasRows();   // (the black hole lives in OG and Glass; the other themes paint their own background)
const HOLE_KEYS = ['bhOn', 'stars', 'starDensity', 'lensing', 'quality'];   // (the settings that only the black hole uses: left alone while another theme is on)

/* ----- The falling effect (Settings → Falling effect): snow, rain, stars, petals, hearts or your own picture, drifting down
   over the background. Obsidian has soft snow unless you pick something else. ----- */
// While a colour is being dragged, the painted backgrounds keep the colours they had and repaint once the hand rests:
// repainting a whole scene for every step of the picker is what made everything stutter.
// The page scrolls inside #content and nowhere else. A browser will still scroll a frame around it "to show" something
// (a focused button, a row asked into view) even when that frame has no scroll bar — and then the top of the page is cut
// off until something happens to put it back. So: any frame around the page that finds itself scrolled goes straight back.
addEventListener('scroll', e => { const c = document.getElementById('content'); let t = e.target; if (t === document) t = document.scrollingElement || document.documentElement; if (!c || !t || t === c || !t.contains || !t.contains(c)) return; if (t.scrollTop) t.scrollTop = 0; if (t.scrollLeft) t.scrollLeft = 0; }, true);
const calmLook = (() => { let cur = null, pend = '', at = 0, obj = null; return st => { const k = st.bgColor + '|' + st.accent, now = performance.now(); if (cur == null) cur = k; if (k !== pend) { pend = k; at = now; } if (k !== cur && now - at > 170) cur = k; if (cur === k) return st; if (!obj || obj.__k !== cur || Object.getPrototypeOf(obj) !== st) { const i = cur.indexOf('|'); obj = Object.create(st); obj.bgColor = cur.slice(0, i); obj.accent = cur.slice(i + 1); obj.__k = cur; } return obj; }; })();
const colorSoon = (() => { let k, v, raf = 0; const run = () => { if (!raf) return; cancelAnimationFrame(raf); raf = 0; setSetting(k, v); }; const f = (key, val) => { if (raf && k !== key) run(); k = key; v = val; if (!raf) raf = requestAnimationFrame(() => { raf = 0; setSetting(k, v); }); }; f.flush = run; return f; })();

/* ----- Obsidian: black volcanic glass under falling snow. Painted by Wave, and kept very quiet: a cold light far above,
   long faint sheens across the dark, and along the bottom three ranges of broken glass, each shard catching a thin edge
   of that light. Your background colour stays the colour of the night (pure black on an OLED screen stays pure black
   everywhere but the shards), and the light takes a little of your accent. ----- */
const Obs = (() => {
  let back = null, key = '', t = 0, chk = 0;
  const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const hx = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mx = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function build(W, H, st){
    const dpr = Math.max(.75, Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(3.2e6 / Math.max(1, W * H))));
    back = document.createElement('canvas'); back.width = Math.max(1, Math.round(W * dpr)); back.height = Math.max(1, Math.round(H * dpr)); const g = back.getContext('2d'); g.scale(dpr, dpr);
    const bg = hx(st.bgColor || '#000000'), acc = hx(st.accent || '#ececec'), cold = mx(acc, [150, 172, 210], .6), U = Math.min(W, H), R = rnd(1907), tall = H > W * 1.15;
    // long, faint sheens across the dark — the way light slides over polished stone
    for (const [px, w, a] of [[.22, .2, .022], [.5, .09, .016], [.74, .26, .02]]) { g.save(); g.translate(W * px, H * .5); g.rotate(.44); const ww = U * w, gr = g.createLinearGradient(-ww, 0, ww, 0); gr.addColorStop(0, css(cold, 0)); gr.addColorStop(.5, css(cold, a)); gr.addColorStop(1, css(cold, 0)); g.fillStyle = gr; g.fillRect(-ww, -H * 1.5, ww * 2, H * 3); g.restore(); }
    // three ranges of broken glass along the bottom, the far one palest
    const ranges = tall ? [[.905, .05, .05, .6], [.94, .065, .03, .8], [.975, .085, .012, 1]] : [[.86, .085, .05, .6], [.915, .11, .03, .8], [.965, .14, .012, 1]];
    for (const [base, high, pale, rim] of ranges) { const y0 = H * base, pts = [[-30, H + 10]]; let x = -30;
      while (x < W + 40) { const w = U * (.035 + R() * .1), hgt = H * high * (.25 + R() * R() * 1.1), lean = (R() - .45) * w * .7; pts.push([x, y0 + R() * H * .012]); pts.push([x + w * .5 + lean, y0 - hgt]); x += w; } pts.push([x, y0], [W + 40, H + 10]);
      g.fillStyle = css(mx(bg, [255, 255, 255], pale)); g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill();
      for (let i = 1; i + 2 < pts.length - 1; i += 2) { const a = pts[i], pk = pts[i + 1], b = pts[i + 2], near = 1 - Math.min(1, Math.abs(pk[0] - W * .5) / (W * .7));
        g.fillStyle = css(cold, (.018 + .03 * near) * rim); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(pk[0], pk[1]); g.lineTo(pk[0] + (b[0] - pk[0]) * .18, pk[1] + (b[1] - pk[1]) * .5 + (H - pk[1]) * .3); g.lineTo(a[0], H + 10); g.closePath(); g.fill();   // the face turned to the light
        g.strokeStyle = css(mx(cold, [255, 255, 255], .4), (.1 + .22 * near) * rim); g.lineWidth = 1; g.beginPath(); g.moveTo(a[0] + (pk[0] - a[0]) * .25, a[1] + (pk[1] - a[1]) * .25); g.lineTo(pk[0], pk[1]); g.lineTo(pk[0] + (b[0] - pk[0]) * .12, pk[1] + (b[1] - pk[1]) * .12); g.stroke(); }
      const m = g.createLinearGradient(0, y0 - H * high, 0, H); m.addColorStop(0, css(cold, 0)); m.addColorStop(.55, css(cold, .022)); m.addColorStop(1, css(bg, .0)); g.fillStyle = m; g.fillRect(0, y0 - H * high, W, H); }   // a breath of mist between the ranges
    // the foot of the picture sinks back into the dark, so the bars at the bottom sit on black
    const f = g.createLinearGradient(0, H * .9, 0, H); f.addColorStop(0, css(bg, 0)); f.addColorStop(1, css(bg, .85)); g.fillStyle = f; g.fillRect(0, H * .9, W, H * .1);
  }
  function draw(ctx, W, H, dt, st, scene){
    if (!scene) return; const k = [Math.round(W), Math.round(H), st.bgColor, st.accent].join('|');
    chk += dt; if (chk > 200 && back) { chk = 0; try { if (back.getContext('2d').getImageData(back.width >> 1, back.height - 3, 1, 1).data[3] === 0) key = ''; } catch (e) {} }
    if (k !== key || !back) { key = k; build(W, H, st); }
    t += dt * (st.reduceMotion ? .3 : 1);
    // the cold light far above: it breathes, very slowly
    const acc = hx(st.accent || '#ececec'), cold = mx(acc, [150, 172, 210], .6), a = .085 + .03 * Math.sin(t * .0045), gr = ctx.createRadialGradient(W * .5, -H * .2, 0, W * .5, -H * .2, H * 1.15); gr.addColorStop(0, css(cold, a)); gr.addColorStop(.45, css(cold, a * .3)); gr.addColorStop(1, css(cold, 0)); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(back, 0, 0, W, H);
  }
  return { draw, reset(){ key = ''; }, check(){ chk = 1e9; } };
})();

/* ----- Sakura: a night garden painted by Wave itself — a cherry tree in bloom, the moon, far mountains and a pagoda
   by a still lake — with blossom the wind carries off the tree. Nothing is a picture file: the sky follows your
   background colour and the blossom your accent. The tree is one tree: a trunk standing on the near bank, every bough
   growing out of the wood below it. Clouds and skylines are grown from noise, and the lake mirrors what is above it
   through its ripples. The scene is painted once and stands perfectly still; each frame only moves the glints on the
   water and the petals the wind carries off. ----- */
const Sak = (() => {
  const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hx = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mx = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let back = null, limbs = null, clusters = [], glints = [], key = '', petals = [], far = [], t = 0, wind = .6, gust = 0, gustTo = 0, pinks = null, softPetal = null, M = null, HZ = 0, sprites = null, spriteKey = '';
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  // noise that never repeats where you can see it: smooth random values, layered at finer and finer scales (each layer turned, so no grid shows)
  function noise(seed){
    const R = rnd(seed), N = 256, tb = new Float32Array(N * N); for (let i = 0; i < N * N; i++) tb[i] = R();
    const at = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), r0 = (yi & 255) * N, r1 = ((yi + 1) & 255) * N, x0 = xi & 255, x1 = (xi + 1) & 255, a = tb[r0 + x0], b = tb[r0 + x1], c = tb[r1 + x0], d = tb[r1 + x1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    return (x, y, oct) => { let s = 0, amp = .5, n = 0; for (let o = 0; o < oct; o++) { s += at(x + o * 17.31, y + o * 9.17) * amp; n += amp; amp *= .5; const nx = (x * .8 - y * .6) * 2.03, ny = (x * .6 + y * .8) * 2.03; x = nx; y = ny; } return s / n; };
  }
  // a soft round (or flattened) puff of colour: glows, mist
  const puff = (g, x, y, rx, ry, c, a) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, css(c, a)); gr.addColorStop(.5, css(c, a * .5)); gr.addColorStop(1, css(c, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 6.2832); g.fill(); g.restore(); };
  function ridge(g, W, H, base, amp, top, foot, fbm, off, freq, wood){
    const n = Math.ceil(W / 3); let minY = base; const ys = [];
    g.beginPath(); g.moveTo(0, H);
    for (let i = 0; i <= n; i++) { const u = i / n, y = base - amp * (fbm(u * freq + off, off * .37, 5) - .3) * 1.7 - (wood ? (fbm(u * 140 + off, 1.5, 2) - .5) * H * .014 : 0); if (y < minY) minY = y; ys.push(y); g.lineTo(u * W, y); }
    g.lineTo(W, H); g.closePath();
    const gr = g.createLinearGradient(0, minY, 0, base + amp * .2); gr.addColorStop(0, top); gr.addColorStop(1, foot); g.fillStyle = gr; g.fill();
    return x => ys[Math.max(0, Math.min(n, Math.round(x / W * n)))];
  }
  // a conifer: ragged tiers, never quite the same twice
  function pine(g, x, base, h, col, R){ const w = h * (.28 + R() * .14), tiers = 4 + Math.floor(R() * 3), lean = (R() - .5) * h * .05; g.fillStyle = col; g.beginPath(); g.moveTo(x + lean, base - h);
    for (let i = 1; i <= tiers; i++) { const y = base - h + h * i / (tiers + .3), ww = w * i / tiers * (.8 + R() * .4); g.lineTo(x + ww + lean * (1 - i / tiers), y); g.lineTo(x + ww * (.3 + R() * .2), y - h * .03); } g.lineTo(x + w * .08, base); g.lineTo(x - w * .08, base);
    for (let i = tiers; i >= 1; i--) { const y = base - h + h * i / (tiers + .3), ww = w * i / tiers * (.8 + R() * .4); g.lineTo(x - ww * (.3 + R() * .2), y - h * .03); g.lineTo(x - ww + lean * (1 - i / tiers), y); } g.closePath(); g.fill(); }
  // clouds, grown from noise: thin veils, lit silver-pink on the side that faces the moon
  function paintClouds(g, W, H, m, P, fbm, hz){
    const U = Math.min(W, H), cw = Math.ceil(W / 2.5), ch = Math.ceil(hz / 2.5), c = mk(cw, ch), q = c.getContext('2d'), im = q.createImageData(cw, ch), d = im.data;
    const dk = mx(P.bg, P.acc, .1), md = mx(P.bg, P.acc, .28), lt = mx(P.acc, [255, 240, 248], .6), sx = 1 / (U * .7), sy = 1 / (U * .17);
    const dens = (X, Y) => { const wx = (fbm(X * sx * .7 + 31, Y * sy * .7 + 7, 3) - .5) * 1.1, n = fbm(X * sx + wx, Y * sy + wx * .6 + 5.1, 6), dy = (Y - m.y) / m.r, dxm = (X - m.x) / m.r;
      let cover = .05 + .15 * Math.exp(-Math.pow((dy - 1.05) / .5, 2)) + .1 * Math.exp(-Math.pow((Y / hz - .64) / .1, 2)) + .08 * Math.exp(-Math.pow((dy + 1.2) / .45, 2));
      cover -= .2 * Math.exp(-(dxm * dxm + dy * dy) / 1.3); cover *= 1 - .6 * ss(.8, 1, Y / hz);
      return ss(.56 - cover, .84 - cover, n); };
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const X = (x + .5) * W / cw, Y = (y + .5) * hz / ch, de = dens(X, Y); if (de < .004) continue;
      const vx = m.x - X, vy = m.y - Y, dm = Math.hypot(vx, vy) || 1, st = U * .03, d2 = dens(X + vx / dm * st, Y + vy / dm * st);
      const near = Math.exp(-Math.max(0, dm / m.r - 1) * .34), edge = cl((de - d2) * 3 + (1 - de) * .4), li = cl(near * (edge * .7 + .06), 0, .8), i = (y * cw + x) * 4;
      for (let k = 0; k < 3; k++) { const v = dk[k] + (md[k] - dk[k]) * cl(near + .1); d[i + k] = v + (lt[k] - v) * li; }
      d[i + 3] = Math.pow(de, .9) * 200;
    }
    q.putImageData(im, 0, 0); g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, hz); g.restore();
  }

  function pagoda(g, cx, base, h, P){
    const dark = css(mx(P.bg, [0, 0, 0], .62)), wall = css(mx(P.bg, [0, 0, 0], .48)), edge = css(mx(P.bg, P.acc, .42), .5), tiers = 5, lights = [], PR = rnd(77);
    let y = base; const bw0 = h * .3;
    g.fillStyle = dark; g.fillRect(cx - bw0 * .72, base - h * .035, bw0 * 1.44, h * .035 + 2); g.fillRect(cx - bw0 * .6, base - h * .05, bw0 * 1.2, h * .016);
    y -= h * .05;
    for (let i = 0; i < tiers; i++) {
      const k = 1 - i * .12, bw = bw0 * k, th = h * (.1 - i * .004), rw = bw * 1.78, rh = th * .56;
      g.fillStyle = wall; g.fillRect(cx - bw / 2, y - th, bw, th);
      g.fillStyle = dark; g.fillRect(cx - bw / 2 - 2, y - th * .22, bw + 4, th * .09);
      for (let j = 0; j <= 4; j++) g.fillRect(cx - bw / 2 + bw * j / 4 - 1, y - th, 2, th);   // posts
      const nw = Math.max(2, 4 - Math.floor(i / 2)), gap = bw / (nw + 1), ww = Math.max(2, bw * .06), wh = th * .44, wy = y - th * .8;
      for (let j = 1; j <= nw; j++) { const wx = cx - bw / 2 + gap * j - ww / 2, on = PR() < .62, br = on ? .5 + PR() * .5 : 0;
        if (!on) { g.fillStyle = css(mx(P.bg, [0, 0, 0], .75)); g.fillRect(wx, wy, ww, wh); continue; }
        puff(g, wx + ww / 2, wy + wh / 2, th * .55, th * .55, P.win, .2 * br);
        const wg = g.createLinearGradient(0, wy, 0, wy + wh); wg.addColorStop(0, css(mx(P.win, [255, 226, 200], .4), .9 * br)); wg.addColorStop(1, css(mx(P.win, [150, 40, 40], .4), .85 * br)); g.fillStyle = wg; g.fillRect(wx, wy, ww, wh);
        g.fillStyle = dark; g.fillRect(wx + ww / 2 - .5, wy, 1, wh); g.fillRect(wx, wy + wh * .5, ww, 1);   // the lattice
        if (i === 0) lights.push({ x: wx + ww / 2, w: ww }); }
      y -= th;
      g.fillStyle = dark; g.beginPath();
      g.moveTo(cx - rw / 2, y - rh * .6);
      g.quadraticCurveTo(cx - rw * .42, y + rh * .2, cx - bw * .5, y + rh * .22); g.lineTo(cx + bw * .5, y + rh * .22);
      g.quadraticCurveTo(cx + rw * .42, y + rh * .2, cx + rw / 2, y - rh * .6);
      g.quadraticCurveTo(cx + rw * .36, y - rh * .2, cx + bw * .28, y - rh * .95); g.lineTo(cx - bw * .28, y - rh * .95);
      g.quadraticCurveTo(cx - rw * .36, y - rh * .2, cx - rw / 2, y - rh * .6); g.fill();
      g.strokeStyle = edge; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - bw * .28, y - rh * .95); g.quadraticCurveTo(cx - rw * .36, y - rh * .2, cx - rw / 2, y - rh * .6); g.stroke();   // moonlight on the side of the roof that faces the moon
      g.beginPath(); g.moveTo(cx - bw * .28, y - rh * .95); g.lineTo(cx + bw * .28, y - rh * .95); g.stroke();
      if (i === 0 || i === 2) for (const sx of [-1, 1]) { const lx = cx + sx * rw * .46, ly = y + rh * .05; g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.moveTo(lx, ly - rh * .5); g.lineTo(lx, ly + rh * .35); g.stroke();   // a lantern at each corner
        puff(g, lx, ly + rh * .55, th * .42, th * .42, P.win, .22); g.fillStyle = css(mx(P.win, [255, 220, 200], .3)); g.fillRect(lx - th * .045, ly + rh * .35, th * .09, th * .14); }
      y -= rh * .9;
    }
    const sh = h * .17; g.fillStyle = dark; g.fillRect(cx - h * .005, y - sh, h * .01, sh);
    for (let i = 0; i < 7; i++) { const ry = y - sh * (.12 + i * .1), rw = h * (.026 - i * .002); g.fillRect(cx - rw, ry, rw * 2, h * .005); }
    g.beginPath(); g.arc(cx, y - sh, h * .009, 0, 6.2832); g.fill();
    P.lights = lights;
  }

  function paintBack(g, W, H, P, dpr){
    const { bg, acc } = P, R = rnd(7), U = Math.min(W, H), hz = Math.round(H * .745), fbm = noise(2024); HZ = hz;
    let gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, css(mx(bg, [0, 0, 0], .5))); gr.addColorStop(.42, css(mx(bg, acc, .045))); gr.addColorStop(.8, css(mx(bg, acc, .15))); gr.addColorStop(1, css(mx(bg, acc, .27)));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // stars: mostly tiny, a few brighter ones with a glow
    for (let i = 0; i < Math.round(W * hz / 2400); i++) { const x = R() * W, y = Math.pow(R(), 1.25) * hz * .94, fade = 1 - y / hz, s = R() < .05 ? 1.6 : R() < .3 ? 1 : .65;
      g.fillStyle = css(mx([255, 246, 250], acc, .12), (.18 + R() * .8) * fade); g.beginPath(); g.arc(x, y, s, 0, 6.2832); g.fill(); if (s > 1.5) puff(g, x, y, 6, 6, [255, 240, 248], .2 * fade); }
    // the moon: wide halo, soft seas and craters, darker at the rim
    const tall = W < 620 && H > W * 1.25;   // (a phone held upright: the moon sits lower and to the right, clear of the date and the greeting)
    const m = { x: W * (tall ? .8 : .665), y: tall ? Math.max(H * .355, 262) : H * .225, r: Math.max(38, Math.min(104, U * .085)) }; M = m;
    puff(g, m.x, m.y, m.r * 9, m.r * 9, mx(acc, [255, 235, 245], .3), .15); puff(g, m.x, m.y, m.r * 3.4, m.r * 3.4, mx(acc, [255, 242, 248], .5), .24); puff(g, m.x, m.y, m.r * 1.5, m.r * 1.5, [255, 246, 250], .35);
    const mc = mx([250, 244, 247], acc, .1);
    gr = g.createRadialGradient(m.x - m.r * .28, m.y - m.r * .3, m.r * .08, m.x, m.y, m.r); gr.addColorStop(0, css(mx(mc, [255, 255, 255], .7))); gr.addColorStop(.72, css(mc)); gr.addColorStop(1, css(mx(mc, mx(bg, acc, .5), .42)));
    g.fillStyle = gr; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 6.2832); g.fill();
    g.save(); g.beginPath(); g.arc(m.x, m.y, m.r, 0, 6.2832); g.clip();
    const sea = mx(mc, [96, 78, 96], .85);
    [[-.32, -.22, .34], [.12, -.38, .26], [.3, .06, .3], [-.1, .28, .36], [-.46, .2, .2], [.42, .42, .18], [0, -.02, .2]].forEach(([dx, dy, rr]) => puff(g, m.x + dx * m.r, m.y + dy * m.r, rr * m.r, rr * m.r * (.7 + R() * .4), sea, .2 + R() * .08));
    for (let i = 0; i < 16; i++) { const a = R() * 6.2832, d = Math.sqrt(R()) * m.r * .9, cr = m.r * (.025 + R() * .06), x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d; puff(g, x, y, cr, cr, sea, .28); g.strokeStyle = css([255, 255, 255], .1); g.lineWidth = 1; g.beginPath(); g.arc(x, y, cr * .8, .6, 2.6); g.stroke(); }
    g.restore();
    paintClouds(g, W, H, m, P, fbm, hz);
    // far mountains, each range a little clearer than the one behind, with mist lying between them
    ridge(g, W, H, hz - H * .02, H * .24, css(mx(bg, acc, .2)), css(mx(bg, acc, .3)), fbm, 3.1, 1.9);
    ridge(g, W, H, hz, H * .15, css(mx(bg, acc, .11)), css(mx(bg, acc, .25)), fbm, 9.4, 2.8);
    gr = g.createLinearGradient(0, hz - H * .07, 0, hz); gr.addColorStop(0, css(acc, 0)); gr.addColorStop(1, css(mx(bg, acc, .34), .26)); g.fillStyle = gr; g.fillRect(0, hz - H * .07, W, H * .07);
    // the far shore: wooded, with the pagoda on its headland
    const px = W * .835, dark = css(mx(bg, [0, 0, 0], .58)), r2 = rnd(11);
    const shore = ridge(g, W, H, hz + H * .022, H * .075, dark, dark, fbm, 17.3, 6, true);
    g.fillStyle = dark; g.beginPath(); g.moveTo(px - W * .17, hz + 3);
    for (let i = 0; i <= 60; i++) { const u = i / 60 * 2 - 1; g.lineTo(px + u * W * .17, hz + 3 - Math.pow(Math.max(0, 1 - u * u), .7) * H * .05 - (fbm(u * 6 + 3, 2, 3) - .5) * H * .012); } g.closePath(); g.fill();
    for (let x = -10; x < W + 20; x += 3 + r2() * 12) { const near = Math.abs(x - px) < W * .16; if (Math.abs(x - px) < W * .034) continue; if (!near && fbm(x * .004, 9, 2) < .46) continue;
      const u = (x - px) / (W * .17), by = near ? hz + 3 - Math.pow(Math.max(0, 1 - u * u), .7) * H * .05 + 4 : shore(x) + 5; pine(g, x, by, H * (.014 + r2() * r2() * .042) * (near ? 1.35 : 1), dark, r2); }
    const pg = mk(W * dpr * .4, H * dpr * .62), pq = pg.getContext('2d'), ph = Math.min(H * .46, W * .3); pq.scale(dpr, dpr); pq.translate(-px + W * .2, -(hz - H * .58));
    pagoda(pq, px, hz - H * .04, ph, P);
    g.save(); try { g.filter = 'blur(.5px)'; } catch (e) {} g.drawImage(pg, px - W * .2, hz - H * .58, W * .4, H * .62); g.restore();
    puff(g, px, hz - H * .08, W * .13, H * .16, P.win, .05);
    gr = g.createLinearGradient(0, hz - H * .16, 0, hz + 4); gr.addColorStop(0, css(mx(bg, acc, .34), 0)); gr.addColorStop(1, css(mx(bg, acc, .3), .34)); g.fillStyle = gr; g.fillRect(px - W * .2, hz - H * .16, W * .4, H * .16 + 4);   // night mist at its foot
    g.fillStyle = dark; g.fillRect(0, hz, W, 3);
    // the lake: what is above it, mirrored — each line of the mirror pushed a little sideways by the ripples, more the nearer it is to you
    const rh = H - hz - 3, wy = hz + 3, snap = mk(W * dpr, rh * dpr), sg = snap.getContext('2d');
    sg.drawImage(g.canvas, 0, Math.round((hz - rh) * dpr), Math.round(W * dpr), Math.round(rh * dpr), 0, 0, snap.width, snap.height);
    gr = g.createLinearGradient(0, wy, 0, H); gr.addColorStop(0, css(mx(bg, acc, .12))); gr.addColorStop(.5, css(mx(bg, acc, .04))); gr.addColorStop(1, css(mx(bg, [0, 0, 0], .55)));
    g.fillStyle = gr; g.fillRect(0, wy, W, H - wy);
    g.save(); g.beginPath(); g.rect(0, wy, W, H - wy); g.clip(); g.globalAlpha = .62;
    for (let y = 0; y < rh; y++) { const k = y / rh, off = (Math.sin(y * (.9 - k * .5) + fbm(y * .05, 3, 2) * 9) * (1 + k * 9) + (fbm(y * .21, 7, 3) - .5) * (4 + k * 34)), st = 1 + k * .25;
      g.drawImage(snap, 0, Math.max(0, Math.round((rh - 1 - y * st / (1 + .25)) * dpr)), snap.width, Math.max(1, Math.round(dpr)), off - 12, wy + y, W + 24, 1.02); }
    g.restore();
    gr = g.createLinearGradient(0, wy, 0, H); gr.addColorStop(0, css(mx(bg, [0, 0, 0], .3), .22)); gr.addColorStop(1, css(mx(bg, [0, 0, 0], .6), .86)); g.fillStyle = gr; g.fillRect(0, wy, W, H - wy);
    // long, soft ripples: dark troughs and the odd pale crest
    const r3 = rnd(19); g.lineCap = 'round';
    for (let y = wy + 2; y < H; y += 2 + r3() * 5) { const k = (y - wy) / (H - wy), n = 1 + Math.floor(r3() * 3); for (let j = 0; j < n; j++) { const w = W * (.02 + r3() * .1) * (.5 + k * 1.2), x = r3() * W, pale = r3() < .3;
      const lg = g.createLinearGradient(x, 0, x + w, 0), c0 = pale ? mx(acc, [255, 240, 248], .35) : mx(bg, [0, 0, 0], .55), a0 = pale ? .05 + .05 * (1 - k) : .16 + k * .16; lg.addColorStop(0, css(c0, 0)); lg.addColorStop(.5, css(c0, a0)); lg.addColorStop(1, css(c0, 0));
      g.strokeStyle = lg; g.lineWidth = .8 + k * 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + (r3() - .5) * 1.5, x + w, y); g.stroke(); } }
    // the moon's path on the water (it glitters: see draw) and the lit windows
    glints = [];
    for (let y = wy + 2; y < H; y += 2 + r3() * 4) { const k = (y - wy) / (H - wy), w = m.r * (.7 + k * 3) * (.3 + r3() * .7); const x = m.x + (r3() - .5) * m.r * (.5 + k * 2.4);
      { const lg = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); lg.addColorStop(0, css(mc, 0)); lg.addColorStop(.5, css(mc, .2 * (1 - k * .7))); lg.addColorStop(1, css(mc, 0)); g.fillStyle = lg; g.fillRect(x - w / 2, y, w, 1.1 + k); } if (r3() < .6) glints.push({ x, y, w: w * (.3 + r3() * .5), a: .5 * (1 - k * .6), ph: r3() * 6.28, sp: .5 + r3() }); }
    for (const L of P.lights || []) for (let y = wy + 2; y < wy + H * .16; y += 3 + r3() * 4) { const k = (y - wy) / (H * .16); g.fillStyle = css(P.win, .3 * (1 - k)); g.fillRect(L.x - L.w * (1 + k * 2) * r3(), y, L.w * 2 * (1 + k * 2) * (.4 + r3() * .6), 1.2); }
    puff(g, W * .5, wy, W * .7, H * .035, mx(bg, acc, .5), .2);   // mist on the water line
    // darker where the words are (left and top), and around the edges
    gr = g.createLinearGradient(0, 0, W * .6, 0); gr.addColorStop(0, css(mx(bg, [0, 0, 0], .4), .6)); gr.addColorStop(1, css(bg, 0)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(W * .58, H * .42, Math.min(W, H) * .35, W * .58, H * .42, Math.max(W, H) * .85); gr.addColorStop(0, css(bg, 0)); gr.addColorStop(1, css(mx(bg, [0, 0, 0], .6), .75)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // grain, so nothing looks airbrushed
    const GN = 256, gn = mk(GN, GN), nq = gn.getContext('2d'), nim = nq.createImageData(GN, GN); for (let i = 0; i < GN * GN; i++) { const v = 128 + (R() - .5) * 150; nim.data[i * 4] = nim.data[i * 4 + 1] = nim.data[i * 4 + 2] = v; nim.data[i * 4 + 3] = 255; } nq.putImageData(nim, 0, 0);
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .075; g.fillStyle = g.createPattern(gn, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
  }

  // the cherry tree: a trunk standing on the near bank, its boughs growing out of it and branching into twigs heavy with blossom
  function paintTree(g, W, H, P, dpr){
    const R = rnd(23), U = Math.min(W, H), all = [], spots = [];
    const bark = mx([58, 34, 42], P.bg, .18), barkDark = mx(bark, [0, 0, 0], .45), rim = mx([214, 170, 190], P.acc, .35);
    const spot = (p, r, tip, depth) => spots.push({ x: p.x + (R() - .5) * 6, y: p.y + (R() - .5) * 6, r: U * r, tip, depth });
    // one branch: a path that wanders a little and bends as told; then its side branches (depth 1) and twigs (depth 2)
    function grow(x, y, a, len, w, depth, bend, reach){
      const steps = Math.max(5, Math.round(len / 8)), pts = [{ x, y, a }];
      for (let i = 0; i < steps; i++) { a += bend / steps + (R() - .5) * (depth === 0 ? .07 : .12); x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps; pts.push({ x, y, a }); }
      const w1 = w * (depth >= 2 ? .35 : depth === 1 ? .3 : .34); all.push({ pts, w0: w, w1, depth });
      const at = f => { const i = Math.min(steps, Math.max(0, Math.round(steps * f))); return [pts[i], w + (w1 - w) * i / steps]; };
      if (depth === 0) {   // side branches, left and right in turn, shorter towards the tip
        const n = Math.max(4, Math.round(len / (U * .085)));
        for (let k = 0; k < n; k++) { const f = .2 + (k + R() * .6) / n * .78, [p, wi] = at(f), side = k % 2 ? 1 : -1, ca = p.a + side * (.55 + R() * .5);
          grow(p.x, p.y, ca, U * (.1 + R() * .1) * (1.15 - f * .5) * reach, Math.max(2, wi * .5), 1, side > 0 ? .5 : (Math.PI / 2 - ca) * .28, reach); }
        const [tp, tw] = at(1); grow(tp.x, tp.y, tp.a + .25, U * .12 * reach, Math.max(2, tw * .8), 1, .5, reach);
      } else if (depth === 1) {   // twigs that droop under their blossom
        const n = 3 + Math.floor(R() * 2);
        for (let k = 0; k < n; k++) { const f = .3 + (k + R() * .7) / n * .7, [p, wi] = at(f), ca = p.a + (k % 2 ? 1 : -1) * (.5 + R() * .5);
          grow(p.x, p.y, ca, U * (.035 + R() * .05) * reach, Math.max(1.1, wi * .55), 2, (Math.PI / 2 - ca) * .45, reach); }
        for (let f = .5; f <= 1; f += .25) spot(at(f)[0], .019 + R() * .011, f, 1);
      } else { for (let f = .3; f <= 1.01; f += .35) spot(at(f)[0], (.017 + R() * .012) * (f > .9 ? 1.15 : 1), f, 2); }
    }
    // the trunk: up out of the bank, leaning a little, with a slow bend — the boughs start inside its wood, so they are part of it
    const wideT = W >= 900, tw = U * (wideT ? .07 : .1);
    function trunk(x, y, a, len, w, bend, taper){ const steps = Math.max(8, Math.round(len / 9)), pts = [{ x, y, a }]; for (let i = 0; i < steps; i++) { a += bend / steps + Math.sin(i * .3 + 1) * .012 + (R() - .5) * .04; x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps; pts.push({ x, y, a }); }
      all.push({ pts, w0: w, w1: w * taper, depth: -1 }); return f => { const i = Math.min(steps, Math.max(0, Math.round(steps * f))); return [pts[i], w + (w * taper - w) * i / steps]; }; }
    if (wideT) {
      const at = trunk(W * .092, H * 1.05, -Math.PI / 2 - .2, H * .57, tw, .16, .6);
      const b = (f, a, len, k, bend, reach) => { const [p, wi] = at(f); grow(p.x, p.y, a, len, wi * k, 0, bend, reach); };
      b(1, -1.36, U * .9, .86, 1.3, 1);          // the big bough: up, then over along the top
      b(.96, -2.05, U * .34, .6, -.2, .8);       // up and out of the top-left corner
      b(.62, -2.7, U * .2, .42, -.25, .75);      // a low one to the left
      P.root = { x: W * .092, y: H * 1.05 };
    } else {   // phones: the trunk climbs the left edge, its bough reaching across the top, above the greeting
      const at = trunk(-U * .02, H * .62, -Math.PI / 2 + .12, H * .5, tw, -.2, .7), [p, wi] = at(1);
      grow(p.x, p.y, -.72, W * 1.0, wi * .82, 0, .74, .5); P.root = null;
    }
    // the near bank the tree stands on, and its roots
    if (P.root) { const rx = P.root.x, soil = css(mx(P.bg, [0, 0, 0], .7)); g.fillStyle = soil; g.beginPath(); g.moveTo(-10, H + 10); g.lineTo(-10, H * .93);
      for (let i = 0; i <= 40; i++) { const u = i / 40; g.lineTo(u * W * .34, H * (.93 + .075 * u * u) + Math.sin(u * 23) * H * .003); } g.lineTo(W * .34, H + 10); g.closePath(); g.fill();
      for (let i = 0; i < 150; i++) { const x = R() * W * .33, u = x / (W * .34), y0 = H * (.93 + .075 * u * u) + 2, hh = U * (.008 + R() * .022); g.strokeStyle = soil; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + hh * .1, y0 - hh * .6, x + hh * (.2 + R() * .4), y0 - hh); g.stroke(); }
 }
    // branches: thick first, each a tapered shape with moonlight along its upper edge
    all.sort((a, b) => a.depth - b.depth);
    for (const b of all) {
      const n = b.pts.length, L = [], Rr = [];
      for (let i = 0; i < n; i++) { const p = b.pts[i], fl = b.depth === -1 ? 1 + .85 * Math.pow(Math.max(0, 1 - i / (n * .26)), 2) : 1, w = (b.w0 + (b.w1 - b.w0) * i / (n - 1)) / 2 * fl, nx = -Math.sin(p.a), ny = Math.cos(p.a); L.push([p.x - nx * w, p.y - ny * w]); Rr.push([p.x + nx * w, p.y + ny * w]); }
      g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]); for (let i = n - 1; i >= 0; i--) g.lineTo(Rr[i][0], Rr[i][1]); g.closePath();
      g.fillStyle = css(mx(bark, barkDark, .3)); g.fill();
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = css(mx(bark, barkDark, .3)); g.lineWidth = 1; g.stroke();
      b.L = L; b.R = Rr;
    }
    // light and shade go on after all the wood is down, so they run across the joints instead of stopping at them
    for (const b of all) { const n = b.pts.length, L = b.L, Rr = b.R;
      const right = b.depth === -1, up = right ? Rr : (L.reduce((s, p) => s + p[1], 0) < Rr.reduce((s, p) => s + p[1], 0) ? L : Rr), dn = up === L ? Rr : L;   // the side that faces the moon (for the trunk: its right)
      const i0 = b.depth === -1 ? 0 : Math.min(n - 2, 2);   // (not at the very start of a bough, which sits inside the wood it grows from)
      if (b.w0 > 5) { g.strokeStyle = css(barkDark, .55); g.lineWidth = Math.max(1, b.w0 * .3); g.beginPath(); for (let i = i0; i < n; i++) { const x = dn[i][0] + (up[i][0] - dn[i][0]) * .16, y = dn[i][1] + (up[i][1] - dn[i][1]) * .16; i > i0 ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }   // the shaded side
      g.strokeStyle = css(rim, b.depth >= 2 ? .4 : b.depth === -1 ? .3 : .46); g.lineWidth = Math.max(.9, b.w0 * (b.depth === -1 ? .05 : .09)); g.beginPath(); for (let i = i0; i < n; i++) { const x = up[i][0] + (dn[i][0] - up[i][0]) * .07, y = up[i][1] + (dn[i][1] - up[i][1]) * .07; i > i0 ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      if (b.w0 > 10) { g.strokeStyle = css(barkDark, .5); g.lineWidth = 1; for (let k = 0; k < (b.depth === -1 ? 8 : 5); k++) { const f = b.depth === -1 ? .1 + k * .11 : .2 + k * .14; g.beginPath(); for (let i = 0; i < n; i += 2) { const x = L[i][0] + (Rr[i][0] - L[i][0]) * f + (R() - .5) * 2, y = L[i][1] + (Rr[i][1] - L[i][1]) * f + (R() - .5) * 2; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }   // bark lines on the thick ones
    }
    // bark: the trunk gets a grain — ridges running along it, lit on the side of the moon (grown from noise)
    { const tr = all.find(b => b.depth === -1); if (tr && tr.L) { const xs = tr.L.concat(tr.R).map(p => p[0]), ys = tr.L.concat(tr.R).map(p => p[1]), bx = Math.floor(Math.max(-40, Math.min(...xs)) - 2), by = Math.floor(Math.max(-40, Math.min(...ys)) - 2), bw2 = Math.ceil(Math.min(W + 40, Math.max(...xs)) + 2 - bx), bh2 = Math.ceil(Math.min(H + 40, Math.max(...ys)) + 2 - by);
      if (bw2 > 4 && bh2 > 4) { const fbk = noise(515), s = Math.min(1, 700 / Math.max(bw2, bh2) + .35), cw = Math.max(2, Math.round(bw2 * s)), ch = Math.max(2, Math.round(bh2 * s)), c = mk(cw, ch), q = c.getContext('2d'), im = q.createImageData(cw, ch), d = im.data, f = 1 / s * (900 / Math.max(600, U));
        const ht = (x, y) => Math.abs(fbk(x * .055, y * .0085, 4) * 2 - 1) + fbk(x * .16, y * .05, 2) * .3;
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = x * f, Y = y * f, h0 = ht(X, Y), l = cl(.5 + (ht(X + 1.4, Y) - h0) * 3.2), i = (y * cw + x) * 4;
          if (l > .5) { d[i] = rim[0]; d[i + 1] = rim[1]; d[i + 2] = rim[2]; d[i + 3] = (l - .5) * 2 * 62; } else { d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = (.5 - l) * 2 * 96; } }
        q.putImageData(im, 0, 0); g.save(); g.beginPath(); g.moveTo(tr.L[0][0], tr.L[0][1]); for (const p of tr.L) g.lineTo(p[0], p[1]); for (let i = tr.R.length - 1; i >= 0; i--) g.lineTo(tr.R[i][0], tr.R[i][1]); g.closePath(); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(c, bx, by, bw2, bh2); g.restore(); } } }
    // blossom: every cluster is painted straight onto the tree — it never moves
    const deep = mx(mx(P.acc, [120, 34, 76], .55), P.bg, .3), mids = [P.acc, mx(P.acc, [255, 255, 255], .22), mx(P.acc, [206, 90, 140], .3)], light = mx(P.acc, [255, 250, 252], .62), core = mx(P.acc, [196, 58, 108], .65), fs = Math.max(3.4, U * .0056);
    // where the greeting is written the blossom is thin and dim, so the words stay easy to read
    const wide = W >= 900, inText = s => wide ? ((s.x + s.r > W * .1 && s.x < W * .47 && s.y + s.r > H * .115 && s.y < H * .46) || (s.x + s.r * .6 > W * .125 && s.y >= H * .46)) : (s.y + s.r * .5 > H * .042 && s.x < W * .8) || s.y > H * .2;
    // …and it thins out towards them (smaller, fainter clusters) instead of stopping at a straight line
    const fm = U * .06, depthIn = s => wide ? Math.min(...[[s.x + s.r - W * .1, W * .47 - s.x, s.y + s.r - H * .115, H * .46 - s.y], [s.x + s.r * .6 - W * .125, s.y - H * .46]].map(z => Math.min(...z)).filter(v => v > 0), 1e9) : 1e9;
    let vis = spots.filter(s => s.x > -s.r && s.y > -s.r * 1.5 && s.x < W + s.r && s.y < H + s.r).map(s => { if (!inText(s)) return s; const dp = depthIn(s); if (!(dp < fm)) return null; const k = 1 - dp / fm; return { ...s, r: s.r * (.4 + .45 * k), dim: (s.dim || 1) * (.45 + .4 * k) }; }).filter(Boolean);
    if (vis.length > 330) { const keep = 330 / vis.length; vis = vis.filter(() => R() < keep); }
    clusters = vis.map(s => {
      const r = s.r, cx = s.x, cy = s.y, q = g; q.save(); q.globalAlpha = s.dim || 1; const A = s.dim || 1;
      puff(q, cx, cy, r * 1.6, r * 1.6, P.acc, .1 * A);
      const fl = (x, y, sz, col, a, rot) => { q.globalAlpha = a * A; q.fillStyle = css(col); for (let k = 0; k < 5; k++) { const pa = rot + k * 1.2566; q.beginPath(); q.ellipse(x + Math.cos(pa) * sz * .6, y + Math.sin(pa) * sz * .6, sz * .6, sz * .42, pa, 0, 6.2832); q.fill(); } };
      const at = spread => { const a = R() * 6.2832, d = Math.sqrt(R()) * r * spread; return [cx + Math.cos(a) * d * 1.15, cy + Math.sin(a) * d * .95]; };
      const n = Math.round(5 + r * .42);
      for (let i = 0; i < n; i++) { const [x, y] = at(1); fl(x, y, fs * (.9 + R() * .4), deep, .78, R() * 6.28); }
      for (let i = 0; i < n * 1.25; i++) { const [x, y] = at(.86); fl(x, y, fs * (.85 + R() * .35), mids[Math.floor(R() * 3)], .92, R() * 6.28); }
      for (let i = 0; i < n * .7; i++) { const [x, y] = at(.66), X = x + r * .12, Y = y - r * .12, sz = fs * (.8 + R() * .3); fl(X, Y, sz, light, .96, R() * 6.28); q.globalAlpha = .9 * A; q.fillStyle = css(core); q.beginPath(); q.arc(X, Y, sz * .24, 0, 6.2832); q.fill(); }
      q.restore();
      return { x: s.x, y: s.y, r };
    });
  }

  // one petal, painted once and then only moved: a notched tip, deeper pink at the stem, a pale edge, a vein and a soft shine
  function petalSprite(col, kind){
    const N = 72, c = mk(N, N), q = c.getContext('2d'), deep = mx(col, [206, 70, 124], .5), pale = mx(col, [255, 250, 252], .7), edge = mx(col, [150, 44, 92], .45);
    const one = (w, h) => {
      q.beginPath(); q.moveTo(0, h); q.bezierCurveTo(-w * 1.12, h * .5, -w * 1.2, -h * .5, -w * .3, -h); q.quadraticCurveTo(-w * .1, -h * .96, 0, -h * .7); q.quadraticCurveTo(w * .1, -h * .96, w * .3, -h); q.bezierCurveTo(w * 1.2, -h * .5, w * 1.12, h * .5, 0, h); q.closePath();
      const gr = q.createLinearGradient(0, h, 0, -h); gr.addColorStop(0, css(deep)); gr.addColorStop(.38, css(col)); gr.addColorStop(1, css(pale)); q.fillStyle = gr; q.fill();
      q.save(); q.clip();
      const sh = q.createRadialGradient(-w * .45, -h * .25, 0, -w * .45, -h * .25, w * 1.1); sh.addColorStop(0, 'rgba(255,255,255,.42)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = sh; q.fillRect(-w * 1.3, -h, w * 2.6, h * 2);   // the lit side
      const dk = q.createLinearGradient(-w, 0, w, 0); dk.addColorStop(.55, css(edge, 0)); dk.addColorStop(1, css(edge, .34)); q.fillStyle = dk; q.fillRect(-w * 1.3, -h, w * 2.6, h * 2);                                                   // the far side, a touch darker
      q.restore();
      q.lineCap = 'round'; q.strokeStyle = css(edge, .5); q.lineWidth = Math.max(.8, w * .05);
      q.beginPath(); q.moveTo(0, h * .96); q.quadraticCurveTo(w * .04, h * .1, 0, -h * .6); q.stroke();                                                   // the vein down the middle
      q.strokeStyle = css(edge, .22); q.lineWidth = Math.max(.6, w * .035);
      for (const sgn of [-1, 1]) for (const f of [.45, .05]) { q.beginPath(); q.moveTo(0, h * f + h * .25); q.quadraticCurveTo(sgn * w * .3, h * f, sgn * w * .62, h * f - h * .42); q.stroke(); }   // side veins
      q.strokeStyle = css(pale, .55); q.lineWidth = Math.max(.7, w * .04); q.beginPath(); q.moveTo(-w * .3, -h); q.bezierCurveTo(-w * 1.2, -h * .5, -w * 1.12, h * .5, 0, h); q.stroke();   // a thin light rim
    };
    q.translate(N / 2, N / 2);
    if (kind === 'flower') {   // now and then a whole flower lets go
      for (let k = 0; k < 5; k++) { q.save(); q.rotate(k * 1.2566); q.translate(0, -N * .215); one(N * .13, N * .2); q.restore(); }
      q.fillStyle = css(mx(col, [196, 58, 108], .7)); q.beginPath(); q.arc(0, 0, N * .055, 0, 6.2832); q.fill();
      q.strokeStyle = css(mx(col, [255, 226, 150], .7), .9); q.lineWidth = 1; for (let k = 0; k < 9; k++) { const a = k * .698 + .2; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a) * N * .1, Math.sin(a) * N * .1); q.stroke(); q.beginPath(); q.arc(Math.cos(a) * N * .1, Math.sin(a) * N * .1, 1.1, 0, 6.2832); q.fillStyle = css([255, 232, 170], .95); q.fill(); }
    } else one(N * .3, N * .44);
    return c;
  }
  function spritesFor(colHex){
    const k = (colHex || '') + '|' + pinks.map(c => c.join()).join('|'); if (k === spriteKey && sprites) return sprites;
    const cols = colHex ? [hx(colHex), mx(hx(colHex), [255, 255, 255], .3), mx(hx(colHex), [255, 255, 255], .55)] : pinks;
    spriteKey = k; sprites = { petal: cols.map(c => petalSprite(c, 'petal')), flower: cols.map(c => petalSprite(c, 'flower')) }; return sprites;
  }

  function build(W, H, st){
    const P = { bg: hx(st.bgColor), acc: hx(st.accent), lights: [] }; P.win = mx(P.acc, [255, 112, 92], .5);
    const dpr = Math.max(.75, Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(4.4e6 / Math.max(1, W * H))))   /* (a 4K screen would otherwise need a picture so large the system may throw it away — which showed as a black background) */;
    back = mk(W * dpr, H * dpr); const g = back.getContext('2d'); g.scale(dpr, dpr); paintBack(g, W, H, P, dpr);
    limbs = mk(W * dpr, H * dpr); const g2 = limbs.getContext('2d'); g2.scale(dpr, dpr); paintTree(g2, W, H, P, dpr);
    pinks = [mx(P.acc, [255, 255, 255], .4), P.acc, mx(P.acc, [255, 232, 242], .66)];
    softPetal = mk(64, 64); const sp = softPetal.getContext('2d'); puff(sp, 32, 32, 30, 17, mx(P.acc, [255, 240, 246], .4), .75);   // a big, out-of-focus petal close to you
    petals = []; far = []; sprites = null; spriteKey = '';
  }
  function petal(W, H, any){
    const b = clusters.length && Math.random() < .75 ? clusters[Math.floor(Math.random() * clusters.length)] : null, d = Math.random(), flower = Math.random() < .07;
    return { x: b ? b.x + (Math.random() - .5) * b.r : Math.random() * W * .9 - W * .1, y: any ? Math.random() * H : b ? b.y : -20, d, flower,
      s: (flower ? 7 : 4.2) + d * d * (flower ? 8 : 9), vy: .25 + d * .7, vx: .2 + Math.random() * .5, rot: Math.random() * 6.2832, vr: (Math.random() - .5) * .06, fl: Math.random() * 6.2832, vf: .025 + Math.random() * .045,
      sw: Math.random() * 6.2832, vs: .012 + Math.random() * .02, k: Math.floor(Math.random() * 3), a: .6 + d * .4 };
  }
  let chk = 0;
  function draw(ctx, W, H, dt, st, scene){
    const k = [Math.round(W), Math.round(H), st.bgColor, st.accent].join('|');
    // every few seconds: is the painted picture still there? (after a long time, or when memory runs short, the system can empty it — then it is painted again)
    chk += dt; if (chk > 200 && back) { chk = 0; try { if (back.getContext('2d').getImageData(back.width >> 1, 2, 1, 1).data[3] === 0) key = ''; } catch (e) {} }
    if (k !== key || !back) { key = k; build(W, H, st); }
    const calm = st.reduceMotion ? .3 : 1; t += dt * calm;
    // the wind: a slow swell with the odd gust
    if (Math.random() < .0022 * dt) gustTo = 1;                       // (a gust builds up and dies down — it never jumps)
    gustTo = Math.max(0, gustTo - .005 * dt); gust += (gustTo - gust) * Math.min(1, .035 * dt);
    wind = .55 + .3 * Math.sin(t * .006) + .18 * Math.sin(t * .017 + 1.3) + gust * 1.3;
    if (scene) {
      ctx.drawImage(back, 0, 0, W, H);
      for (const q of glints) { const a = q.a * Math.max(0, Math.sin(t * .045 * q.sp + q.ph)); if (a > .03) { ctx.fillStyle = `rgba(255,246,250,${a.toFixed(3)})`; ctx.fillRect(q.x - q.w / 2, q.y, q.w, 1.4); } }
      ctx.drawImage(limbs, 0, 0, W, H);   // the tree and its blossom: still
      ctx.globalAlpha = 1;
    }
    if (!st.fallFx || st.fallFx === 'theme') {
      const amt = (st.fallAmount ?? 100) / 100, sp = (st.fallSpeed ?? 100) / 100 * calm, sz = (st.fallSize ?? 100) / 100;
      const want = Math.round(Math.min(200, W * H / 17000) * amt), col = st.fallColor ? hx(st.fallColor) : null;
      while (petals.length < want) petals.push(petal(W, H, true));
      if (petals.length > want) petals.length = want;
      const SP = spritesFor(st.fallColor);
      for (const p of petals) {
        p.sw += p.vs * dt * sp; p.fl += p.vf * dt * sp * (1 + gust * .8);
        p.x += (p.vx + wind * (1.1 + p.d) + Math.sin(p.sw) * .45) * dt * sp; p.y += (p.vy + Math.sin(p.fl) * .22 - gust * .12 * p.d) * dt * sp; p.rot += (p.vr + Math.cos(p.sw) * .012) * dt * sp * (1 + gust);
        if (p.y > H + 24 || p.x > W + 34) Object.assign(p, petal(W, H, false));
        const s = p.s * sz, f = Math.cos(p.fl), fx = p.flower ? .55 + .45 * Math.abs(f) : (Math.abs(f) < .14 ? (f < 0 ? -.14 : .14) : f);   // it turns over as it falls
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(fx, 1);
        ctx.globalAlpha = p.a * (fx < 0 ? .86 : 1);
        ctx.drawImage((p.flower ? SP.flower : SP.petal)[p.k], -s * 1.1, -s * 1.1, s * 2.2, s * 2.2);
        ctx.restore();
      }
      // a few big, blurred petals drifting past close to you
      const wantFar = Math.round(7 * amt); while (far.length < wantFar) far.push({ x: Math.random() * W, y: Math.random() * H, s: 26 + Math.random() * 30, vy: 1 + Math.random(), vx: 1.4 + Math.random(), rot: Math.random() * 6.28, vr: (Math.random() - .5) * .02, a: .14 + Math.random() * .14 }); if (far.length > wantFar) far.length = wantFar;
      if (!st.fallColor) for (const p of far) { p.x += (p.vx + wind * 2) * dt * sp; p.y += p.vy * dt * sp; p.rot += p.vr * dt * sp; if (p.y > H + 60 || p.x > W + 60) { p.x = Math.random() * W * .8 - W * .2; p.y = -60; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = p.a; ctx.drawImage(softPetal, -p.s * sz, -p.s * sz, p.s * 2 * sz, p.s * 2 * sz); ctx.restore(); }
      ctx.globalAlpha = 1;
    } else { petals = []; far = []; }
  }
  return { draw, reset(){ key = ''; }, check(){ chk = 1e9; }, get clusters(){ return clusters.length; } };
})();
