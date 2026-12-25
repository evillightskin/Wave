/* ----- I.N.K: brush and paper. Two versions — black ink on white paper by day, white ink on black paper at night — with broad brush sweeps
   in two opposite corners, splashes, the odd drop that lands and soaks in, and a little ink person who lives on your Home page.
   Everything is drawn here by Wave, stroke by stroke: no picture is downloaded or copied. ----- */
const Ink = (() => {
  const { hex, css, can, rng, noise, fbm, secs } = TH58;
  let key = '', base = null, G = null, t = 0, drops = [], motes = [], drips = [], nextDrop = 1.2, nextDrip = 5, forced = null, wantKey = '', wantAt = 0;
  const lum = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;
  /* which version the clock asks for: white from 7 in the morning until 7 in the evening, black for the night */
  const wantNight = d => { const h = forced != null ? forced : (d = d || new Date(), d.getHours() + d.getMinutes() / 60); return h < 7 || h >= 19; };
  /* a smooth line through the given points, as n samples that know their direction */
  function path(pts, n){
    const out = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let k = 0; k < n; k++) { const u = k / (n - 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      const q = (p0, p1, p2, p3) => .5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
      out.push({ x: q(a[0], b[0], c[0], d[0]), y: q(a[1], b[1], c[1], d[1]), s: k / (n - 1) }); }
    for (let k = 0; k < n; k++) { const a = out[Math.max(0, k - 1)], b = out[Math.min(n - 1, k + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; out[k].tx = (b.x - a.x) / l; out[k].ty = (b.y - a.y) / l; out[k].nx = -out[k].ty; out[k].ny = out[k].tx; }
    return out;
  }
  /* one sweep of a loaded brush: a wet edge that bleeds into the paper, the body of the stroke with a ragged rim, bare-paper hairlines where the brush ran dry,
     bristles that carry on past the end, and the splashes it threw off */
  function brush(g, pts, wide, seed, c, o){
    const r = rng(seed), S = path(pts, 170), n = S.length, tail = o.tail || .62, head = o.head == null ? 1 : o.head;
    const prof = s => (Math.min(1, s / .09) * (1 - head) + head) * Math.pow(Math.max(0, 1 - s), tail) * (.86 + .2 * Math.sin(s * 5.2 + seed));
    const hw = S.map(p => wide * prof(p.s) * (.8 + .42 * noise(p.s * 7 + seed, seed * .37)));
    const poly = (k, jit) => { g.beginPath();
      for (let i = 0; i < n; i++) { const p = S[i], w = hw[i] * k * (1 + jit * (noise(i * .83 + seed, 3.1) - .5)), x = p.x + p.nx * w, y = p.y + p.ny * w; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      for (let i = n - 1; i >= 0; i--) { const p = S[i], w = hw[i] * k * (1 + jit * (noise(i * .83 + seed, 9.7) - .5)); g.lineTo(p.x - p.nx * w, p.y - p.ny * w); }
      g.closePath(); };
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.filter = `blur(${Math.max(2, Math.round(wide * .55))}px)`; g.fillStyle = css(c, .14); poly(1.55, 0); g.fill();
    g.filter = `blur(${Math.max(1, Math.round(wide * .1))}px)`; g.fillStyle = css(c, .4); poly(1.1, .3); g.fill();
    g.filter = 'none'; g.fillStyle = css(c, .95); poly(1, .36); g.fill();
    g.globalCompositeOperation = 'destination-out';
    const hairs = Math.round(wide * (.45 + o.dry * .95));
    for (let j = 0; j < hairs; j++) { const u = r() * 2 - 1, s0 = .26 + Math.sqrt(r()) * .66, len = .05 + r() * .42 * (.5 + o.dry), i0 = Math.floor(s0 * (n - 1)), i1 = Math.min(n - 1, Math.floor((s0 + len) * (n - 1)));
      g.globalAlpha = .25 + r() * .6; g.lineWidth = .5 + r() * r() * wide * .085; g.beginPath();
      for (let i = i0; i <= i1; i++) { const p = S[i], w = hw[i] * u * .97, x = p.x + p.nx * w, y = p.y + p.ny * w; i === i0 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke(); }
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = css(c, 1);
    const end = S[n - 1], ang = Math.atan2(end.ty, end.tx), fly = o.fly == null ? 1 : o.fly;
    for (let j = 0; j < Math.round(8 + wide * .55); j++) { const i0 = Math.floor((.66 + r() * .33) * (n - 1)), p = S[i0], u = r() * 2 - 1, x = p.x + p.nx * hw[i0] * u, y = p.y + p.ny * hw[i0] * u, a = ang + (r() - .5) * .3 + u * .1, L = wide * (1 + r() * 3.6) * fly;
      g.globalAlpha = .22 + r() * .68; g.lineWidth = .5 + r() * 1.5; g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * L * .5 + (r() - .5) * 5, y + Math.sin(a) * L * .5 + (r() - .5) * 5, x + Math.cos(a + (r() - .5) * .22) * L, y + Math.sin(a + (r() - .5) * .22) * L); g.stroke(); }
    g.fillStyle = css(c, 1);
    for (let j = 0; j < Math.round((26 + wide * 1.1) * (o.splash == null ? 1 : o.splash)); j++) { const i = Math.floor(r() * (n - 1)), p = S[i], side = r() < .5 ? -1 : 1, fr = Math.pow(r(), 2.4), far = hw[i] + 3 + fr * wide * 3.1, x = p.x + p.nx * side * far + (r() - .5) * 10, y = p.y + p.ny * side * far + (r() - .5) * 10, rad = .5 + Math.pow(r(), 3.3) * wide * .24 * (1 - fr * .75);
      g.globalAlpha = .5 + r() * .5; g.beginPath(); if (r() < .3) g.ellipse(x, y, rad * (1.3 + r()), rad * .55, Math.atan2(p.ny * side, p.nx * side), 0, 6.2832); else g.arc(x, y, rad, 0, 6.2832); g.fill();
      if (rad > wide * .13 && r() < .7) for (let q = 0; q < 3; q++) { g.beginPath(); g.arc(x + (r() - .5) * rad * 7, y + (r() - .5) * rad * 7, .5 + r() * rad * .28, 0, 6.2832); g.fill(); } }
    g.restore();
    return { S, hw };
  }
  function build(W, H, st){
    const bg = hex(st.bgColor, 0xf3f2ef), dark = lum(bg) < .45, ink = hex(st.textColor, dark ? 0xf4f4f2 : 0x141416);
    const q = Math.max(1, Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(3.4e6 / Math.max(1, W * H))));
    base = can(W * q, H * q); const g = base.getContext('2d'); g.scale(q, q); g.fillStyle = css(bg); g.fillRect(0, 0, W, H);
    /* the paper: slow clouds of tone, then a fine grain */
    { const nw = Math.ceil(W / 14), nh = Math.ceil(H / 14), n = can(nw, nh), ng = n.getContext('2d'), im = ng.createImageData(nw, nh), d = im.data, tone = dark ? [255, 255, 255] : [64, 56, 44], ar = W / H;
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const v = fbm(x / nw * 3.1 * ar + 11.3, y / nh * 3.1 + 4.7, 4), i = (y * nw + x) * 4; d[i] = tone[0]; d[i + 1] = tone[1]; d[i + 2] = tone[2]; d[i + 3] = Math.max(0, v - .4) * (dark ? 44 : 40); }
      ng.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(n, 0, 0, W, H); }
    { const gr = can(220, 220), gg = gr.getContext('2d'), im = gg.createImageData(220, 220), d = im.data, r = rng(9133);
      for (let i = 0; i < d.length; i += 4) { const v = r(); d[i] = d[i + 1] = d[i + 2] = v < .5 ? 0 : 255; d[i + 3] = Math.pow(Math.abs(v - .5) * 2, 3) * (dark ? 24 : 30); }
      gg.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(gr, 'repeat'); g.fillRect(0, 0, base.width, base.height); g.restore(); }
    /* the brush, on its own sheet (so the dry hairlines show paper, not a hole): two sweeps in opposite corners, each with a thinner one beside it */
    const L = can(W * q, H * q), lg = L.getContext('2d'); lg.scale(q, q);
    const U = Math.min(W, H), wide = Math.max(11, Math.min(32, U * .034)), X = v => v * W, Y = v => v * H, P = a => a.map(p => [X(p[0]), Y(p[1])]);
    const tall = H > W * 1.15;   /* (a phone held upright: the sweeps keep to the corners, shorter) */
    const A = brush(lg, P(tall ? [[-.1, .2], [.03, .13], [.14, .055], [.34, .02], [.62, .005], [.86, -.02]] : [[-.06, .25], [.008, .16], [.036, .062], [.12, .012], [.27, -.006], [.45, -.045]]), wide, 4101, ink, { dry: .7, tail: .6, fly: 1.1 });
    brush(lg, P(tall ? [[-.06, .07], [.1, .035], [.3, .008], [.5, -.02]] : [[-.03, .07], [.04, .03], [.12, .002], [.24, -.035]]), wide * .42, 4102, ink, { dry: 1, tail: .5, head: .5, splash: .5 });
    const B = brush(lg, P(tall ? [[1.1, .8], [.97, .87], [.86, .945], [.66, .98], [.38, .995], [.14, 1.02]] : [[1.06, .67], [.988, .765], [.955, .865], [.885, .94], [.77, .982], [.63, 1.04]]), wide * .92, 4103, ink, { dry: .75, tail: .6, fly: 1.1 });
    brush(lg, P(tall ? [[1.06, .93], [.9, .965], [.7, .992], [.5, 1.02]] : [[1.03, .9], [.972, .945], [.9, .978], [.8, 1.03]]), wide * .4, 4104, ink, { dry: 1, tail: .5, head: .5, splash: .5 });
    g.drawImage(L, 0, 0, W, H);
    /* where a drip may run from: the underside of the top sweep, where it is still fat */
    const under = []; for (let i = 20; i < A.S.length * .62; i += 6) { const p = A.S[i], w = A.hw[i]; if (w > wide * .45) { const s = p.ny > 0 ? 1 : -1; under.push({ x: p.x + p.nx * w * s * .9, y: p.y + p.ny * w * s * .9 }); } }
    const along = []; for (const Q of [A, B]) for (let i = 6; i < Q.S.length * .8; i += 3) along.push({ x: Q.S[i].x, y: Q.S[i].y, nx: Q.S[i].nx, ny: Q.S[i].ny, w: Q.hw[i] });
    G = { dark, ink, bg, W, H, wide, U, under, along };
    const r = rng(771); motes = Array.from({ length: Math.round(Math.min(22, W * H / 60000)) }, () => ({ x: r() * W, y: r() * H, r: .5 + r() * 1.1, a: .1 + r() * .2, vx: (r() - .5) * 5, vy: -1 - r() * 4, ph: r() * 6.28 }));
    drops = []; drips = [];
  }
  function draw(ctx, W, H, dt, st, on){
    if (!on) return;
    const k = W + 'x' + H + '|' + st.bgColor + '|' + st.textColor;
    if (k !== key) { const now = performance.now(), size = W + 'x' + H; if (size !== wantKey) { wantKey = size; wantAt = now; }   /* (painting the sweeps takes a moment: while the window is being dragged to a new size the old picture is stretched, and the new one is painted once the size has settled) */
      if (!base || !G || now - wantAt > 240 || (G.W === W && G.H === H)) { key = k; build(W, H, st); } }
    const d = secs(dt, st); t += d;
    ctx.save(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(base, 0, 0, W, H);
    if (G.W !== W || G.H !== H) { ctx.restore(); return; }
    const c = G.ink;
    /* specks of ink that hang in the air */
    ctx.fillStyle = css(c, 1);
    for (const m of motes) { m.x += (m.vx + Math.sin(t * .4 + m.ph) * 3) * d; m.y += m.vy * d; if (m.y < -4) { m.y = H + 4; m.x = Math.random() * W; } if (m.x < -4) m.x = W + 4; if (m.x > W + 4) m.x = -4;
      ctx.globalAlpha = m.a * (.6 + .4 * Math.sin(t * .7 + m.ph)); ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.2832); ctx.fill(); }
    /* a drop lands near one of the sweeps, spreads, and soaks into the paper */
    nextDrop -= d;
    if (nextDrop <= 0 && drops.length < 6 && G.along.length) { nextDrop = 2.4 + Math.random() * 4.6; const p = G.along[Math.floor(Math.random() * G.along.length)], side = Math.random() < .5 ? -1 : 1, far = p.w + G.wide * (.3 + Math.random() * 1.9);   /* (they land beside a sweep, never out in the middle of the page) */
      const x = p.x + p.nx * side * far, y = p.y + p.ny * side * far, R = G.wide * (.24 + Math.random() * .5); const inside = x > 4 && y > 4 && x < W - 4 && y < H - 4; if (!inside) nextDrop = .2;   /* (that spot was off the edge: another one, straight away) */
      if (inside) drops.push({ x, y, R, age: 0, life: 7 + Math.random() * 6, lobes: Array.from({ length: 3 }, () => ({ a: Math.random() * 6.28, d: .18 + Math.random() * .3, k: .55 + Math.random() * .4 })), sat: Array.from({ length: 2 + Math.floor(Math.random() * 4) }, () => ({ a: Math.random() * 6.28, d: 1.5 + Math.random() * 2.6, r: .08 + Math.random() * .16 })) }); }
    for (let i = drops.length - 1; i >= 0; i--) { const o = drops[i]; o.age += d; if (o.age > o.life) { drops.splice(i, 1); continue; }
      const grow = 1 - Math.pow(1 - Math.min(1, o.age / 1.3), 3), fade = o.age < 1.6 ? 1 : Math.max(0, 1 - (o.age - 1.6) / (o.life - 1.6)), R = o.R * (.12 + .88 * grow) * (1 + .18 * (o.age / o.life)), a = .5 * fade;
      const blot = (x, y, rr) => { const gr = ctx.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, css(c, a * .62)); gr.addColorStop(.78, css(c, a * .8)); gr.addColorStop(.93, css(c, a)); gr.addColorStop(1, css(c, 0)); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.fill(); };
      ctx.globalAlpha = 1; blot(o.x, o.y, R); for (const l of o.lobes) blot(o.x + Math.cos(l.a) * R * l.d, o.y + Math.sin(l.a) * R * l.d, R * l.k);
      ctx.fillStyle = css(c, a * 1.3); for (const s of o.sat) { ctx.beginPath(); ctx.arc(o.x + Math.cos(s.a) * o.R * s.d * grow, o.y + Math.sin(s.a) * o.R * s.d * grow, Math.max(.5, o.R * s.r), 0, 6.2832); ctx.fill(); } }
    /* now and then the top sweep lets a drip run */
    nextDrip -= d;
    if (nextDrip <= 0 && drips.length < 2 && G.under.length) { nextDrip = 7 + Math.random() * 10; const p = G.under[Math.floor(Math.random() * G.under.length)]; drips.push({ x: p.x, y: p.y, len: G.wide * (1.2 + Math.random() * 2.6), w: 1.4 + Math.random() * 1.6, age: 0, run: 3 + Math.random() * 3, life: 10 + Math.random() * 5 }); }
    for (let i = drips.length - 1; i >= 0; i--) { const o = drips[i]; o.age += d; if (o.age > o.life) { drips.splice(i, 1); continue; }
      const k2 = Math.min(1, o.age / o.run), L = o.len * (1 - Math.pow(1 - k2, 2)), fade = o.age < o.run + 1 ? 1 : Math.max(0, 1 - (o.age - o.run - 1) / (o.life - o.run - 1));
      ctx.globalAlpha = .9 * fade; ctx.strokeStyle = css(c, 1); ctx.lineCap = 'round'; ctx.lineWidth = o.w; ctx.beginPath(); ctx.moveTo(o.x, o.y - 2); ctx.lineTo(o.x, o.y + L); ctx.stroke();
      ctx.fillStyle = css(c, 1); ctx.beginPath(); ctx.ellipse(o.x, o.y + L, o.w * .95, o.w * 1.35, 0, 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = 1;
    /* on a narrow screen the words sit right on the picture: the sweeps step back under a wash of paper */
    const v = TH58.veil(.66); if (v) { ctx.fillStyle = css(G.bg, v); ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  return { draw, reset(){ key = ''; base = null; }, wantNight, setHour(h){ forced = h == null ? null : +h; }, get scene(){ return G; }, get drops(){ return drops.length; }, get clock(){ return t; }, _drop(){ nextDrop = 0; }, _drip(){ nextDrip = 0; } };
})();
function isInk(){ return !!(typeof S !== 'undefined' && S.settings && S.settings.theme === 'ink' && !DEMO); }
/* a look with dark words on a pale background: Opal always; I.N.K while its paper is white */
function lightLook(st){
  st = st || (typeof S !== 'undefined' ? S.settings : null); if (!st || DEMO) return false; if (st.theme === 'opal') return true; if (st.theme !== 'ink') return false;
  const m = /^#?([0-9a-f]{6})$/i.exec(st.bgColor || ''), n = m ? parseInt(m[1], 16) : 0xf3f2ef; return (.2126 * (n >> 16) + .7152 * ((n >> 8) & 255) + .0722 * (n & 255)) / 255 >= .45;
}
function isLight(){ return lightLook(); }
/* I.N.K keeps two sets of colours — the white version's and the black version's — and the clock decides which one is out. Colours you change belong to the version that is showing.
   (Called at the top of applySettings, so everything is painted once, with the right set. Not while a theme you made is on, and not on the sign-in page.) */
function inkFlip(){
  const st = S.settings; if (DEMO || !S.user || st.theme !== 'ink' || st.myTheme) return false;
  const want = Ink.wantNight(); if (!!st.inkNight === want) return false;
  st.looks = { ...(st.looks || {}), [st.inkNight ? 'ink2' : 'ink']: lookOf(st) }; st.inkNight = want;
  const slot = want ? 'ink2' : 'ink'; Object.assign(st, THEME_LOOKS[slot], (st.looks || {})[slot] || {}); try { saveSettings(); } catch (e) {} return true;
}
function inkWatch(){ try { const st = S.settings; if (DEMO || !S.user || st.theme !== 'ink' || st.myTheme || !!st.inkNight === Ink.wantNight()) return false; themeSwap(() => { applySettings(); try { renderGHome(); Player.render(true); if ($('#page-settings.on')) rerenderKeepScroll(); } catch (e) {} }); return true; } catch (e) { return false; } }
setInterval(inkWatch, 20000); document.addEventListener('visibilitychange', () => { if (!document.hidden) inkWatch(); });
/* I.N.K's Home: your playlists across the top; under them Recently played down the left, and on the right the queue with Wave picks below it */
function inkRows(){
  const pls = sortedPls(), jb = jumpBack().slice(0, 5), picks = wavePicks();
  const pl = p => `<div class="ik-pl" data-gopen="${p.id}" role="button" tabindex="0">${plIcon(p, 'ik-img')}<b>${esc(p.name)}</b><small>${plural(TH58.count(p), 'track')}</small></div>`;
  const line = e => { const m = mediaById(e.id); return m ? `<div class="ik-line" data-sjump="${m.id}" role="button" tabindex="0">${songIcon(m, 't-cov')}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span></div>` : ''; };
  const card = id => { const m = mediaById(id); return m ? `<div class="ik-card" data-spick="${id}" role="button" tabindex="0">${songIcon(m, 't-cov')}<b>${esc(m.title)}</b></div>` : ''; };
  return `<div class="g-row ik-top"><div class="g-row-h"><h2>Your playlists</h2></div>
      ${pls.length ? `<div class="s-scroll ik-pls" data-drag>${pls.map(pl).join('')}</div>` : '<p class="s-empty">No playlists yet. Make one on the Playlists page and it shows up here.</p>'}</div>
    <div class="g-row ik-recent"><div class="g-row-h"><h2>Recently played</h2></div>${jb.length ? `<div class="ik-list">${jb.map(line).join('')}</div>` : '<p class="s-empty">Songs you play show up here.</p>'}</div>
    <div class="g-row ik-picks"><div class="g-row-h"><h2>Wave picks</h2></div>${picks.length ? `<div class="s-scroll ik-cards" data-drag>${picks.map(card).join('')}</div>` : '<p class="s-empty">Add a few songs and Wave picks 5 for you every day, from all your playlists.</p>'}</div>`;
}
/* ----- the little ink person. Lives on Home in I.N.K: walks along the tops of your playlists, your picks, the drop box and the player bar, hops from one to the next,
   sits down for a while with its legs over the edge. It is only a picture — a click goes straight through it — it never stands on a heading or a button,
   and it moves away when the mouse comes close. An original character: a drop of ink with a tuft, a scarf and two bright eyes. ----- */
const InkPal = (() => {
  const SIZE = 176, FX = 88, FY = 136;   /* its small canvas, and where the feet are on it */
  let cv = null, g = null, raf = 0, last = 0, dpr = 1, K = 1, segs = [], scanAt = 0, floorY = 0;
  let on = null, x = 0, y = 0, dir = 1, mode = 'off', tm = 0, goal = 0, speed = 0, ph = 0, sitK = 0, sq = 1, air = 0, lean = 0, tuft = 0, front = 0, look = 0, blink = 0, nextBlink = 2, think = 1, jump = null, spl = [], gone = 0, flee = 0, shown = false, hops = 0;
  const mouse = { x: -9999, y: -9999, at: 0 };
  const tall = () => 46 * K;
  const active = () => { try { return isInk() && !!S.user && !document.hidden && $('#app').classList.contains('on') && $('#page-home').classList.contains('on') && !document.documentElement.classList.contains('hud-off') && !document.documentElement.classList.contains('recap-on') && !document.body.classList.contains('resting') && !(window.WaveBoot && WaveBoot.playing); } catch (e) { return false; } };
  function make(){ if (cv && cv.isConnected) return; cv = document.createElement('canvas'); cv.id = 'inkPal'; cv.setAttribute('aria-hidden', 'true'); cv.style.display = 'none'; ($('#app') || document.body).appendChild(cv); g = cv.getContext('2d'); size(); }
  function size(){ dpr = Math.min(3, window.devicePixelRatio || 1); K = innerWidth < 900 ? 1.08 : 1.36; cv.width = cv.height = Math.round(SIZE * dpr); cv.style.width = cv.style.height = SIZE + 'px'; }
  /* the places to stand: the top edge of each picture and box on Home, minus wherever a heading or a button sits right above it */
  function scan(){
    const out = [], H = tall(), page = $('#page-home'), cont = $('#content').getBoundingClientRect(), pb = $('#pbar'), pbr = pb && !pb.hidden ? pb.getBoundingClientRect() : null;
    floorY = pbr && pbr.height ? pbr.top : innerHeight;
    const blocks = [...page.querySelectorAll('.g-row-h h2, #qPanel .q-head h2, #qPanel .q-head .sub, #qPanel .q-actions > :not([hidden]), .topbar .me > *, .topbar .brand, .s-empty')].map(e => e.getBoundingClientRect()).filter(b => b.width > 0 && b.height > 0);
    const add = (el, kind) => { const r = el.getBoundingClientRect(); if (r.width < 40 || r.height < 8) return;
      let L = Math.max(r.left, cont.left) + 9, R = Math.min(r.right, cont.right) - 9; const sc = el.closest('.s-scroll'); if (sc) { const s = sc.getBoundingClientRect(); L = Math.max(L, s.left + 6); R = Math.min(R, s.right - 6); }
      const top = r.top; if (top - H < 3) return; if (kind !== 'bar' && top > floorY - 10) return;
      let free = [[L, R]];
      for (const b of blocks) { if (b.bottom < top - H + 7 || b.top > top - 1) continue; const a0 = b.left - 16, a1 = b.right + 16, nx = []; for (const [p, q] of free) { if (a1 <= p || a0 >= q) { nx.push([p, q]); continue; } if (a0 > p) nx.push([p, a0]); if (a1 < q) nx.push([a1, q]); } free = nx; }
      for (const [p, q] of free) if (q - p >= 30) out.push({ el, kind, y: top, x0: p, x1: q, left: r.left }); };
    page.querySelectorAll('.ik-pl .ik-img, .ik-card .t-cov').forEach(e => add(e, 'tile')); const qd = $('#qDrop'); if (qd && qd.offsetWidth) add(qd, 'wide'); if (pbr && pbr.height) add(pb, 'bar');
    segs = out;
  }
  const spot = () => { const r = on.el.getBoundingClientRect(); x = r.left + on.off; y = r.top; };
  const mine = () => segs.filter(s => s.el === on.el);
  const here = () => mine().find(s => x >= s.x0 - 3 && x <= s.x1 + 3);
  const seen = () => y - tall() > 2 && (on.kind === 'bar' || y < floorY - 8);
  function splash(n){ for (let i = 0; i < n; i++) { const a = Math.PI * (1.08 + Math.random() * .84), v = 40 + Math.random() * 70; spl.push({ x: (Math.random() - .5) * 8, y: -1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: .7 + Math.random() * 1.5, life: .45 + Math.random() * .35 }); } }
  function rest(s){ mode = 'idle'; tm = 0; think = s == null ? .8 + Math.random() * 2.2 : s; }
  function walkTo(tx, run){ const r = on.el.getBoundingClientRect(); goal = tx - r.left; if (Math.abs(goal - on.off) < 4) return rest(); mode = run ? 'run' : 'walk'; speed = (run ? 92 : 34) * K; dir = goal > on.off ? 1 : -1; tm = 0; }
  function sit(s){ mode = 'sit'; tm = 0; think = s; }
  /* a hop: a short crouch, then an arc to the landing place (which is followed if the page moves under it) */
  function hop(s, from){
    const w = s.x1 - s.x0, lx = s.x0 > x ? s.x0 + 8 + Math.random() * Math.min(70, Math.max(0, w - 16)) : s.x1 < x ? s.x1 - 8 - Math.random() * Math.min(70, Math.max(0, w - 16)) : Math.max(s.x0 + 8, Math.min(s.x1 - 8, x + (Math.random() - .5) * 90));
    const x0 = from ? from.x : x, y0 = from ? from.y : y, dx = lx - x0, dy = s.y - y0, dist = Math.hypot(dx, dy);
    jump = { x0, y0, el: s.el, kind: s.kind, off: lx - s.left, T: Math.max(.42, Math.min(1, .38 + dist / 820)), h: from ? 0 : 24 * K + Math.abs(dx) * .2 + Math.max(0, -dy) * .16, t: 0, drop: !!from };
    dir = dx >= 0 ? 1 : -1; mode = from ? 'jump' : 'crouch'; tm = 0; hops++;
  }
  function reach(s){ const gap = s.x0 > x ? s.x0 - x : s.x1 < x ? x - s.x1 : 0, dy = s.y - y; return gap <= 430 && dy >= -250 && dy <= 600 ? 1 / (1 + gap / 150 + Math.abs(dy) / 190) : 0; }
  function pick(away){
    const cur = here(), list = segs.filter(s => s !== cur && !(cur && s.el === cur.el && Math.abs(s.x0 - cur.x1) < 2)).map(s => ({ s, w: reach(s) * (s.kind === 'tile' ? 1.3 : s.kind === 'bar' ? .45 : 1) * (away ? Math.min(3, .2 + Math.abs((s.x0 + s.x1) / 2 - mouse.x) / 160) : 1) })).filter(o => o.w > 0);
    if (!list.length) return null; let sum = list.reduce((a, o) => a + o.w, 0) * Math.random(); for (const o of list) { sum -= o.w; if (sum <= 0) return o.s; } return list[0].s;
  }
  /* coming onto the page: down from above the screen, onto a picture */
  function dropIn(){
    const ok = segs.filter(s => s.y - tall() > 6 && (s.kind === 'bar' || s.y < floorY - 10)); if (!ok.length) return false;
    const tiles = ok.filter(s => s.kind === 'tile'), s = (tiles.length ? tiles : ok)[Math.floor(Math.random() * (tiles.length ? tiles.length : ok.length))];
    x = (s.x0 + s.x1) / 2; y = -70; on = { el: s.el, off: 0, kind: s.kind };
    if (S.settings.reduceMotion) { on.off = x - s.left; spot(); sit(1e9); sitK = 1; front = 1; return true; }
    hop(s, { x: x + (Math.random() - .5) * 60, y: -70 }); return true;
  }
  function decide(){
    const cur = here();
    if (!cur) { const near = mine().sort((a, b) => Math.min(Math.abs(a.x0 - x), Math.abs(a.x1 - x)) - Math.min(Math.abs(b.x0 - x), Math.abs(b.x1 - x)))[0]; if (near && near.x1 - near.x0 > 40) return walkTo(Math.max(near.x0 + 10, Math.min(near.x1 - 10, x)), true); const s = pick(); return s ? hop(s) : rest(1); }
    const r = Math.random(), w = cur.x1 - cur.x0;
    if (r < .3 && w > 70) { let tx = cur.x0 + 8 + Math.random() * (w - 16); if (Math.abs(tx - x) < 26) tx = x < (cur.x0 + cur.x1) / 2 ? cur.x1 - 10 : cur.x0 + 10; walkTo(tx, Math.random() < .32); }
    else if (r < .66) { const s = pick(); s ? hop(s) : rest(); }
    else if (r < .84) sit(4 + Math.random() * 7);
    else rest();
  }
  function step(dt){
    tm += dt; nextBlink -= dt; if (nextBlink <= 0) { blink = 1; nextBlink = 1.6 + Math.random() * 4; } blink = Math.max(0, blink - dt * 7); flee = Math.max(0, flee - dt);
    for (let i = spl.length - 1; i >= 0; i--) { const d = spl[i]; d.life -= dt; if (d.life <= 0) { spl.splice(i, 1); continue; } d.vy += 420 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    const calm = !!S.settings.reduceMotion;
    if (mode === 'jump' || mode === 'crouch') {
      if (!jump.el.isConnected) { const s = segs.filter(q => reach(q) > 0)[0] || segs[0]; if (!s) { mode = 'off'; return; } jump.el = s.el; jump.kind = s.kind; jump.off = (s.x0 + s.x1) / 2 - s.left; }
      if (mode === 'crouch') { sq += (.72 - sq) * Math.min(1, dt * 22); if (tm > .13) { mode = 'jump'; tm = 0; } return; }
      jump.t += dt; const k = Math.min(1, jump.t / jump.T), r = jump.el.getBoundingClientRect(), x1 = r.left + jump.off, y1 = r.top;
      x = jump.x0 + (x1 - jump.x0) * k; y = jump.drop ? jump.y0 + (y1 - jump.y0) * k * k : jump.y0 + (y1 - jump.y0) * k - 4 * jump.h * k * (1 - k);
      air += (1 - air) * Math.min(1, dt * 14); sq += (1.14 - sq) * Math.min(1, dt * 12); tuft += (-.9 - tuft) * Math.min(1, dt * 8); sitK = Math.max(0, sitK - dt * 6); front = Math.max(0, front - dt * 6);
      if (k >= 1) { on = { el: jump.el, off: jump.off, kind: jump.kind }; jump = null; spot(); mode = 'land'; tm = 0; sq = .66; splash(5 + Math.floor(Math.random() * 4)); }
      return;
    }
    if (!on || !on.el.isConnected) {   /* Home was drawn again: the picture it stood on is a new one, in the same place */
      const s = segs.find(q => Math.abs(q.y - y) < 7 && x >= q.x0 - 14 && x <= q.x1 + 14); if (s) on = { el: s.el, off: x - s.left, kind: s.kind }; else { const n = segs.filter(q => reach(q) > 0).sort((a, b) => reach(b) - reach(a))[0]; if (n && !calm) { on = { el: n.el, off: 0, kind: n.kind }; return hop(n, { x, y }); } mode = 'off'; return; } }
    spot();
    air = Math.max(0, air - dt * 9); sq += (1 - sq) * Math.min(1, dt * 11); tuft += ((mode === 'run' ? -.75 : mode === 'walk' ? -.3 : 0) - tuft) * Math.min(1, dt * 6);
    if (!seen()) { gone += dt; if (gone > 1.1) { gone = 0; mode = 'off'; } return; } gone = 0;
    if (calm) { if (mode !== 'sit') { sit(1e9); } sitK += (1 - sitK) * Math.min(1, dt * 8); front += (1 - front) * Math.min(1, dt * 8); return; }
    /* the mouse is close: out of the way */
    if (flee <= 0 && performance.now() - mouse.at < 1500 && Math.hypot(mouse.x - x, mouse.y - (y - tall() * .5)) < 62 * K && mode !== 'land') { flee = 1.3; const s = pick(true); if (s) return hop(s); const c = here(); if (c) return walkTo(mouse.x > x ? c.x0 + 10 : c.x1 - 10, true); }
    if (mode === 'land') { if (tm > .17) rest(.35 + Math.random() * .9); return; }
    if (mode === 'walk' || mode === 'run') {
      const c = here(), stepX = speed * dt * dir; on.off += stepX; ph += dt * (mode === 'run' ? 17 : 9.5); lean += ((mode === 'run' ? .2 : .07) - lean) * Math.min(1, dt * 8);
      sitK = Math.max(0, sitK - dt * 6); front = Math.max(0, front - dt * 6);
      if ((dir > 0 && on.off >= goal) || (dir < 0 && on.off <= goal) || tm > 9) { on.off = goal; rest(); }
      else if (c && ((dir > 0 && x + stepX > c.x1 - 2) || (dir < 0 && x + stepX < c.x0 + 2))) rest(.4);
      return;
    }
    lean += (0 - lean) * Math.min(1, dt * 8);
    if (mode === 'sit') { sitK += (1 - sitK) * Math.min(1, dt * 7); front += (1 - front) * Math.min(1, dt * 5); look = Math.sin(tm * .6) * .6; if (tm > think) { mode = 'idle'; tm = 0; think = .5; } return; }
    sitK = Math.max(0, sitK - dt * 6); front += ((tm > .6 ? .55 : 0) - front) * Math.min(1, dt * 4); look = Math.sin(tm * 1.3) * .8;
    if (tm > think) decide();
  }
  function paint(){
    const st = S.settings, inkC = /^#[0-9a-f]{6}$/i.test(st.textColor || '') ? st.textColor : '#141416', paper = /^#[0-9a-f]{6}$/i.test(st.bgColor || '') ? st.bgColor : '#f3f2ef';
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, SIZE, SIZE);
    g.fillStyle = inkC; for (const d of spl) { g.globalAlpha = Math.max(0, Math.min(1, d.life * 3)); g.beginPath(); g.arc(FX + d.x * K, FY + d.y * K, d.r * K, 0, 6.2832); g.fill(); } g.globalAlpha = 1;
    const moving = mode === 'walk' || mode === 'run', run = mode === 'run', amp = run ? 6.2 : 4.2, lift = run ? 4 : 2.5, T = performance.now() / 1000;
    const hip = -9.5 + sitK * 6.6 + (moving ? -Math.abs(Math.sin(ph)) * 1.1 : Math.sin(T * 2.1) * .35 * (1 - sitK)), bob = moving ? 0 : Math.sin(T * 2.1 + .6) * .45;
    const hx = lean * 5 + front * -1.2, hy = hip - 18.2 + bob;
    const L = (a, b) => a + (b - a) * sitK, A = (a, b) => a + (b - a) * air;
    const legs = [0, Math.PI].map((o, i) => { const s = i ? 1 : -1, sx = s * 1.9;
      let fx = sx + (moving ? Math.sin(ph + o) * amp : 0), fy = moving ? -Math.max(0, Math.cos(ph + o)) * lift : 0;
      fx = A(fx, s * 3.6 - 1); fy = A(fy, -4.2 - i * 1.6);
      fx = L(fx, s * 2.9 + Math.sin(T * 2.4 + i * 1.7) * 1.3); fy = L(fy, 8.4 + Math.cos(T * 2.4 + i * 1.7) * .5);
      return { sx: L(sx, s * 2.7), sy: hip + L(0, 4.6), fx, fy, toe: L(2.7, 1.6) * (sitK > .5 ? s : 1) }; });
    const arms = [0, Math.PI].map((o, i) => { const s = i ? 1 : -1, sx = s * 3.7, sy = hip - 9.6;
      let ax = sx + (moving ? Math.sin(ph + o + Math.PI) * (run ? 5.6 : 3.6) : s * 1.5), ay = hip - (run ? 5.4 : 3.4) + (moving ? 0 : Math.sin(T * 2.1) * .3);
      ax = A(ax, s * 7.8); ay = A(ay, hip - 17 - i * 1);
      ax = L(ax, s * 6.8); ay = L(ay, -1.2);
      return { sx, sy, ax, ay }; });
    g.save(); g.translate(FX, FY); g.scale(K, K); g.scale(dir * (1 + (1 - sq) * .55), sq); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const pass of [0, 1]) {   /* first a rim in the paper's colour, so the ink shows on a dark picture too; then the ink itself */
      const ex = pass ? 0 : 3; g.strokeStyle = g.fillStyle = pass ? inkC : paper;
      { const n = 5, fl = run ? 1.7 : moving ? 1 : air > .3 ? 1.9 : .55; let px = hx - 2.6, py = hip - 11.2;   /* the scarf, streaming behind */
        for (let k2 = 1; k2 <= n; k2++) { const qx = hx - 2.6 - k2 * (2.6 + (run ? 1 : 0) + air * .8), qy = hip - 11.2 + Math.sin(T * (5 + fl * 2.4) + k2 * 1.15) * (.35 + k2 * .42) * fl - air * k2 * 1.5 + (1 - fl * .4) * k2 * .5;
          g.lineWidth = Math.max(.9, 3.1 - k2 * .45) + ex; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); px = qx; py = qy; } }
      g.lineWidth = 2.5 + ex; for (const l of legs) { g.beginPath(); g.moveTo(l.sx, l.sy); g.lineTo(l.fx, l.fy); g.lineTo(l.fx + l.toe, l.fy + (sitK > .5 ? .8 : 0)); g.stroke(); }
      g.beginPath(); g.ellipse(lean * 2, hip - 5.8, 4.9 + ex * .5, 6.7 + ex * .5, lean * .5, 0, 6.2832); g.fill();
      g.lineWidth = 2.3 + ex; for (const a of arms) { g.beginPath(); g.moveTo(a.sx + lean * 3, a.sy); g.lineTo(a.ax + lean * 2, a.ay); g.stroke(); }
      g.beginPath(); g.arc(hx, hy, 8.4 + ex * .5, 0, 6.2832); g.fill();
      g.beginPath(); g.moveTo(hx - 3.4, hy - 7.2); g.quadraticCurveTo(hx - 1 + tuft * 3, hy - 14.6, hx + 1.6 + tuft * 6.6, hy - 15.8); g.quadraticCurveTo(hx + 2.5 + tuft * 2, hy - 11, hx + 3.7, hy - 7); g.closePath(); g.fill(); if (!pass) { g.lineWidth = ex; g.stroke(); }
    }
    g.fillStyle = paper; const eh = 2.2 * (1 - blink) + .22, e1 = 1.2 + (-3.6) * front + look * 1.2 * (1 - front * .4), e2 = 4.9 + (-2.5) * front + look * 1.2 * (1 - front * .4);
    g.beginPath(); g.ellipse(hx + e1, hy - .2, 1.3, eh, 0, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(hx + e2, hy - .2, 1.25, eh, 0, 0, 6.2832); g.fill();
    g.restore();
  }
  function tick(now){
    raf = requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (!active()) { if (shown) { cv.style.display = 'none'; shown = false; } mode = 'off'; on = null; jump = null; return; }
    if (now - scanAt > 400) { scanAt = now; scan(); }
    if (mode === 'off') { spl = []; sitK = front = air = lean = 0; sq = 1; if (!segs.length || !dropIn()) { if (shown) { cv.style.display = 'none'; shown = false; } return; } }
    step(dt); if (mode === 'off') { if (shown) { cv.style.display = 'none'; shown = false; } return; }
    paint(); cv.style.transform = `translate3d(${(x - FX).toFixed(1)}px,${(y - FY).toFixed(1)}px,0)`; if (!shown) { cv.style.display = 'block'; shown = true; }
  }
  /* on while I.N.K is the theme; nothing runs, and nothing is on the page, in any other theme */
  function sync(){ try { if (isInk()) { make(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } } else { if (raf) { cancelAnimationFrame(raf); raf = 0; } if (cv) { cv.remove(); cv = null; g = null; } shown = false; mode = 'off'; on = null; jump = null; segs = []; } } catch (e) {} }
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = performance.now(); }, { passive: true });
  addEventListener('resize', () => { if (cv) { size(); scanAt = 0; } });
  document.addEventListener('scroll', () => { scanAt = Math.min(scanAt, performance.now() - 300); }, { capture: true, passive: true });
  return { sync, get state(){ return { on: !!raf, shown, mode, x: Math.round(x), y: Math.round(y), dir, kind: on ? on.kind : '', segs: segs.length, hops, sit: +sitK.toFixed(2), tall: tall() }; }, get places(){ return segs.map(s => ({ kind: s.kind, y: Math.round(s.y), x0: Math.round(s.x0), x1: Math.round(s.x1) })); },
    _do(what){ if (!on || mode === 'off' || jump) return false; if (what === 'hop') { const s = pick(); if (!s) return false; hop(s); return true; } if (what === 'sit') { sit(6); return true; } if (what === 'walk') { const c = here(); if (!c) return false; walkTo(x < (c.x0 + c.x1) / 2 ? c.x1 - 10 : c.x0 + 10, false); return true; } if (what === 'run') { const c = here(); if (!c) return false; walkTo(x < (c.x0 + c.x1) / 2 ? c.x1 - 10 : c.x0 + 10, true); return true; } return false; }, _scan(){ scan(); return segs.length; } };
})();
/*END-THEMES58-JS*/
