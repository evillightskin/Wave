/* ----- Ocean: a rocky coast painted by Wave itself. The sun rises on the left, climbs and sets with your clock; when it
   has gone the moon comes up, the stars come out and the surf along the rocks lights up a luminous blue. Swells roll in
   and break on the rocks in a burst of spray. Nothing is a picture file: the clouds, the rock faces and the moon are grown
   from noise. The scene is painted once (and again every few minutes as the light changes); each frame only moves the
   water. The night sky follows your background colour and the glow in the water your accent. ----- */
const Ocean = (() => {
  const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hx = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mx = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  let back = null, key = '', A = null, akey = '', G = null, t = 0, chk = 0, forced = null, drops = [], glints = [], blooms = [], hitCool = 0, wasUp = false, glow = null, glowKey = '', wn = null, fsp = null, fspKey = '';
  function noise(seed){
    const R = rnd(seed), N = 256, tb = new Float32Array(N * N); for (let i = 0; i < N * N; i++) tb[i] = R();
    const at = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), r0 = (yi & 255) * N, r1 = ((yi + 1) & 255) * N, x0 = xi & 255, x1 = (xi + 1) & 255, a = tb[r0 + x0], b = tb[r0 + x1], c = tb[r1 + x0], d = tb[r1 + x1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    return (x, y, oct) => { let s = 0, amp = .5, n = 0; for (let o = 0; o < oct; o++) { s += at(x + o * 17.31, y + o * 9.17) * amp; n += amp; amp *= .5; const nx = (x * .8 - y * .6) * 2.03, ny = (x * .6 + y * .8) * 2.03; x = nx; y = ny; } return s / n; };
  }
  const hourNow = () => { if (forced != null) return forced; const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const altOf = h => -Math.cos(h / 24 * Math.PI * 2);   // the sun: 1 at noon, 0 at six in the morning and evening, -1 at midnight
  const phaseOf = h => { const a = altOf(h); return a > .3 ? 'day' : a < -.2 ? 'night' : h < 12 ? 'dawn' : 'dusk'; };

  // a craggy line between two points: split again and again, each middle pushed sideways a little
  function crag(pts, R, rough){
    let out = pts.map(p => p.slice());
    for (let pass = 0; pass < 4; pass++) { const nx = [out[0]]; for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), k = (R() - .5) * rough * len; nx.push([(a[0] + b[0]) / 2 - dy / len * k, (a[1] + b[1]) / 2 + dx / len * k], b); } out = nx; rough *= .62; }
    return out;
  }
  // where everything is, for this size of screen
  function geo(W, H){
    const tall = H > W * 1.15, hy = H * (tall ? .5 : .56), R = rnd(4107), n = (l, sx = 1) => l.map(([x, y]) => [x * W * sx, y * H]);
    const edge = crag(n(tall ? [[1.06, .33], [.93, .37], [.87, .44], [.80, .47], [.76, .535], [.66, .60], [.60, .68], [.48, .73], [.42, .82], [.28, .87], [.20, .96], [.06, 1.04]]
      : [[1.05, .30], [.975, .345], [.955, .42], [.925, .455], [.905, .53], [.875, .585], [.84, .635], [.80, .705], [.755, .75], [.725, .82], [.665, .855], [.63, .93], [.56, .97], [.52, 1.04]]), R, .5);
    const near = crag(n(tall ? [[1.06, .66], [.92, .70], [.84, .78], [.72, .82], [.66, .90], [.52, .94], [.46, 1.04]] : [[1.05, .64], [.975, .665], [.94, .745], [.89, .78], [.865, .86], [.81, .895], [.78, .975], [.73, 1.04]]), R, .44);
    const shore = edge.filter(p => p[1] > hy + H * .012), U = Math.max(W, H * .8);
    const rock = (cx, cy, r, n = 13) => { const o = [], a0 = R() * 6.283; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, k = .7 + R() * .42; o.push([cx + Math.cos(a) * r * k * 1.12, cy + Math.sin(a) * r * k * .86]); } o.push(o[0].slice()); return { cx, cy, r, o: crag(o, R, .16) }; };
    const along = (line, n, r0, r1, inset) => { const out = []; for (let i = 0; i < n; i++) { const p = line[Math.min(line.length - 1, Math.floor((i + .2 + R() * .6) / n * line.length))], r = (r0 + R() * R() * (r1 - r0)) * U; out.push(rock(p[0] + r * inset * (.6 + R() * .8), p[1] + r * inset * (.3 + R() * .7), r)); } return out.sort((a, b) => a.cy - b.cy); };
    const bould = along(edge, tall ? 16 : 24, .014, .046, .5), bouldNear = along(near, tall ? 7 : 10, .02, .058, .55);
    const stacks = (tall ? [[.50, .66, .04], [.30, .78, .045], [.12, .90, .04]] : [[.80, .672, .016], [.70, .78, .021], [.607, .884, .018], [.50, .972, .015]]).map(([x, y, r]) => { const s = rock(x * W, y * H, r * U, 12); s.wl = s.cy + s.r * .3; return s; });
    const shoreX = y => { const s = shore; if (!s.length || y <= s[0][1]) return s.length ? s[0][0] : W; for (let i = 1; i < s.length; i++) if (s[i][1] >= y) { const a = s[i - 1], b = s[i], k = (y - a[1]) / Math.max(.001, b[1] - a[1]); return a[0] + (b[0] - a[0]) * k; } return s[s.length - 1][0]; };
    return { W, H, tall, hy, edge, near, shore, stacks, bould, bouldNear, shoreX };
  }
  const poly = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) for (const c of close) g.lineTo(c[0], c[1]); g.closePath(); };
  function rockPath(g, o, which){ const { W, H } = o; if (which !== 1) poly(g, o.edge, [[W * 1.08, H * 1.08], [W * 1.08, o.edge[0][1]]]); if (which === 1) poly(g, o.near, [[W * 1.08, H * 1.08], [W * 1.08, o.near[0][1]]]); }

  // the parts that don't depend on the time of day: made once for a size of screen
  function assets(W, H, sc){
    const o = geo(W, H), bw = Math.round(W * sc), bh = Math.round(H * sc), fb = noise(907), fb2 = noise(3301), R = rnd(61);
    // clouds: how thick the cloud is at each point of the sky (a third of the size is plenty for something this soft)
    const cs = .34, cw = Math.max(2, Math.round(bw * cs)), ch = Math.max(2, Math.round(o.hy * sc * cs) + 2), cc = mk(cw, ch), cq = cc.getContext('2d'), ci = cq.createImageData(cw, ch), cd = ci.data;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const u = x / cw, v = y / ch, wob = fb(u * 2.2 + 3, v * 2.2 + 8, 3) - .5;
      const n1 = fb(u * 3.1 + wob * .7, v * 6.2 + 1.7 + wob * .4, 5), n2 = fb(u * 9 + 4, v * 15 + 2, 4);
      let dns = ss(.50, .74, n1 + (n2 - .5) * .22) * (.35 + .65 * ss(.02, .5, v)) * (1 - .55 * ss(.86, 1, v));
      const i = (y * cw + x) * 4; cd[i] = cd[i + 1] = cd[i + 2] = 255; cd[i + 3] = cl(dns) * 255;
    }
    cq.putImageData(ci, 0, 0);
    // rock: every face lit from the upper left, so it reads as stone and not as a flat shape
    const x0 = Math.floor(Math.max(0, Math.min(...o.edge.map(p => p[0]), ...o.bould.map(s => s.cx - s.r * 1.4), ...o.stacks.map(s => s.cx - s.r * 1.4)) - 8) * sc), y0 = Math.floor(Math.max(0, Math.min(...o.edge.map(p => p[1]), ...o.bould.map(s => s.cy - s.r * 1.4)) - 8) * sc), rs = .62;
    const rw = Math.max(2, Math.ceil((bw - x0) * rs)), rh = Math.max(2, Math.ceil((bh - y0) * rs)), rc = mk(rw, rh), rq = rc.getContext('2d'), ri = rq.createImageData(rw, rh), rd = ri.data, f = 1 / (rs * sc) / Math.max(1, Math.min(W, H) / 900);
    const ht = (x, y) => { const a = fb2(x * .0052, y * .0086, 5), b = fb(x * .021 + 7, y * .03 + 3, 4), c = fb2(x * .09, y * .11, 3); return Math.abs(a * 2 - 1) * 1.15 + Math.abs(b * 2 - 1) * .42 + c * .2; };
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
      const X = x * f, Y = y * f, h0 = ht(X, Y), hxx = ht(X + 1.6, Y) - h0, hyy = ht(X, Y + 1.6) - h0;
      const lit = cl(.5 - hxx * 3.4 - hyy * 4.2), crack = ss(.0, .075, Math.abs(fb(X * .012 + 30, Y * .05 + 9, 4) * 2 - 1)), grain = fb(X * .22, Y * .22, 2);
      const v = cl((.16 + lit * .78) * (.55 + .45 * crack) * (.9 + grain * .2)), i = (y * rw + x) * 4;
      rd[i] = v * 232; rd[i + 1] = v * 226; rd[i + 2] = v * 222; rd[i + 3] = 255;
    }
    rq.putImageData(ri, 0, 0);
    // the shapes: far headland + sea stacks, and the nearer shoulder of rock in front of it
    const mask = which => { const c = mk(bw, bh), q = c.getContext('2d'); q.setTransform(sc, 0, 0, sc, 0, 0); q.fillStyle = '#fff'; rockPath(q, o, which); q.fill(); for (const b of which ? o.bouldNear : o.bould) { poly(q, b.o); q.fill(); }
      if (which === 0) for (const s of o.stacks) { q.save(); q.beginPath(); q.rect(s.cx - s.r * 2, s.cy - s.r * 2, s.r * 4, s.wl - (s.cy - s.r * 2)); q.clip(); poly(q, s.o); q.fill(); q.restore(); } return c; };
    const stars = []; for (let i = 0; i < Math.round(W * o.hy / 5200); i++) stars.push([R() * W, Math.pow(R(), 1.5) * o.hy * .96, .35 + R() * R() * 1.25, .25 + R() * .75]);
    const dashes = []; for (let i = 0; i < 520; i++) dashes.push([R(), Math.pow(R(), 1.7), R(), R()]);
    // the moon's face
    const D = 200, mc = mk(D, D), mq = mc.getContext('2d'), mi = mq.createImageData(D, D), md = mi.data;
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { const dx = (x + .5 - D / 2) / (D / 2), dy = (y + .5 - D / 2) / (D / 2), rr = dx * dx + dy * dy; if (rr > 1.02) continue; const n1 = fb(dx * 2.3 + 5, dy * 2.3 + 3, 5), n2 = fb(dx * 8 + 11, dy * 8 + 2, 4), sea = ss(.48, .6, n1 + (n2 - .5) * .16), nz = Math.sqrt(Math.max(0, 1 - rr)), v = (1 - sea * .3 - (n2 - .5) * .16) * (.72 + .28 * Math.pow(nz, .5)), i = (y * D + x) * 4; md[i] = cl(v * 236, 0, 255); md[i + 1] = cl(v * 240, 0, 255); md[i + 2] = cl(v * 246, 0, 255); md[i + 3] = cl((1 - Math.sqrt(rr)) * D / 2, 0, 1) * 255; }
    mq.putImageData(mi, 0, 0);
    return { o, sc, bw, bh, cloud: cc, rock: rc, rx: x0, ry: y0, rs, far: mask(0), near: mask(1), stars, dashes, moon: mc };
  }

  // one moment of the day, painted
  function build(W, H, st, hr){
    const sc = Math.min(Math.max(1, Math.min(2, window.devicePixelRatio || 1)), Math.sqrt(4.4e6 / Math.max(1, W * H)));   // (never an oversized picture, even on a 4K screen)
    const ak = [Math.round(W), Math.round(H), sc.toFixed(3)].join('|'); if (ak !== akey || !A) { akey = ak; A = assets(W, H, sc); }
    const o = A.o, { bw, bh } = A, hy = o.hy, bg = hx(st.bgColor || '#03101f'), acc = hx(st.accent || '#35c8ff');
    const alt = altOf(hr), dayK = ss(-.04, .38, alt), nightK = ss(.06, -.24, alt), tw = cl(1 - Math.abs(alt) / .34), warm = tw * tw * (3 - 2 * tw);
    back = mk(bw, bh); const g = back.getContext('2d'); g.setTransform(sc, 0, 0, sc, 0, 0);
    // sky
    const nTop = mx(bg, [1, 4, 12], .45), nHor = mx(mx(bg, [10, 30, 62], .72), acc, .06);
    const top = mx(mx(nTop, [20, 68, 130], dayK), [44, 36, 86], warm * .62), mid = mx(mx(mx(nTop, nHor, .5), [70, 134, 190], dayK), [150, 84, 104], warm * .7), hor = mx(mx(nHor, [160, 202, 226], dayK), [240, 142, 88], warm * .9);
    let gr = g.createLinearGradient(0, 0, 0, hy); gr.addColorStop(0, css(top)); gr.addColorStop(.58, css(mid)); gr.addColorStop(1, css(hor)); g.fillStyle = gr; g.fillRect(0, 0, W, hy + 2);
    // stars
    if (nightK > .02) { for (const s of A.stars) { g.globalAlpha = s[3] * nightK * (.4 + .6 * (1 - s[1] / hy)); g.fillStyle = '#fff'; g.beginPath(); g.arc(s[0], s[1], s[2], 0, 6.283); g.fill(); } g.globalAlpha = 1; }
    // the sun and the moon each cross the sky from the left to the right
    const span = [W * (o.tall ? .16 : .40), W * (o.tall ? .80 : .84)], place = a => { const hh = ((a % 24) + 24) % 24, k = cl((hh - 6) / 12), up = Math.sin(k * Math.PI); return { x: span[0] + (span[1] - span[0]) * k, y: hy - Math.pow(Math.max(0, up), .82) * (hy - H * (o.tall ? .12 : .13)) + (up <= 0 ? 60 : 0), up }; };
    const sun = place(hr), moon = place(hr + 12), sunR = Math.min(W, H) * .034, moonR = Math.min(W, H) * (o.tall ? .05 : .036);
    const sunOn = alt > -.12, moonOn = alt < .1, sunCol = mx([255, 244, 214], [255, 150, 84], warm), body = sunOn && alt > -.02 ? sun : moon, lightCol = sunOn && alt > -.02 ? sunCol : [196, 220, 255];
    if (sunOn) { const fade = ss(-.12, .0, alt);
      gr = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sunR * (9 + warm * 9)); gr.addColorStop(0, css(sunCol, .75 * fade)); gr.addColorStop(.12, css(sunCol, .34 * fade)); gr.addColorStop(.42, css(mx(sunCol, hor, .5), .12 * fade)); gr.addColorStop(1, css(sunCol, 0)); g.fillStyle = gr; g.fillRect(0, 0, W, hy + 2);
      g.fillStyle = css(mx(sunCol, [255, 255, 255], .55 * (1 - warm)), fade); g.beginPath(); g.arc(sun.x, sun.y, sunR * (1 + warm * .25), 0, 6.283); g.fill(); }
    if (moonOn) { const fade = ss(.1, -.06, alt);
      gr = g.createRadialGradient(moon.x, moon.y, moonR * .6, moon.x, moon.y, moonR * 7.5); gr.addColorStop(0, css([170, 205, 255], .30 * fade)); gr.addColorStop(.3, css([120, 170, 240], .10 * fade)); gr.addColorStop(1, 'rgba(120,170,240,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, hy + 2);
      g.globalAlpha = fade; g.drawImage(A.moon, moon.x - moonR, moon.y - moonR, moonR * 2, moonR * 2); g.globalAlpha = 1; }
    // clouds: lit from below at dawn and dusk, pale by day, dark with a moonlit edge at night
    { const c = mk(A.cloud.width, A.cloud.height), q = c.getContext('2d'), cT = mx(mx([26, 34, 56], [236, 242, 250], dayK), [96, 70, 110], warm * .8), cB = mx(mx([40, 56, 90], [198, 214, 232], dayK), [255, 150, 96], warm);
      const cg = q.createLinearGradient(0, 0, 0, c.height); cg.addColorStop(0, css(cT)); cg.addColorStop(1, css(cB)); q.fillStyle = cg; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(A.cloud, 0, 0);
      g.globalAlpha = .5 + .28 * dayK + .12 * warm; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, hy + 2); g.globalAlpha = 1; }
    // haze where the sky meets the sea
    gr = g.createLinearGradient(0, hy - H * .09, 0, hy); gr.addColorStop(0, css(hor, 0)); gr.addColorStop(1, css(mx(hor, [255, 255, 255], .12 * dayK), .55)); g.fillStyle = gr; g.fillRect(0, hy - H * .09, W, H * .09 + 1);
    // the sea
    const sFar = mx(mx(hor, mx(bg, [6, 30, 62], .7), .42 + .3 * nightK - .14 * warm), [10, 64, 104], dayK * .3), sMid = mx(mx(mx(bg, [3, 16, 36], .7), [8, 62, 96], dayK), [118, 66, 78], warm * .46), sNear = mx(mx(mx(bg, [1, 7, 18], .7), [4, 38, 64], dayK), [26, 20, 38], warm * .35);
    gr = g.createLinearGradient(0, hy, 0, H); gr.addColorStop(0, css(sFar)); gr.addColorStop(.1, css(mx(sFar, sMid, .45))); gr.addColorStop(.42, css(sMid)); gr.addColorStop(1, css(sNear)); g.fillStyle = gr; g.fillRect(0, hy, W, H - hy);
    // the far water fades into the haze, and the horizon itself is a thin darker line
    gr = g.createLinearGradient(0, hy, 0, hy + (H - hy) * .16); gr.addColorStop(0, css(mx(hor, [255, 255, 255], .1 * dayK), .34 + .1 * warm)); gr.addColorStop(1, css(hor, 0)); g.fillStyle = gr; g.fillRect(0, hy, W, (H - hy) * .16);
    g.fillStyle = `rgba(0,10,24,${.2 + .1 * dayK})`; g.fillRect(0, hy, W, 1.4);
    // the skin of the sea: thousands of small wavelets — tiny and packed together at the horizon, long and far apart up
    // close. Each is a sliver of sky (light) or of deep water (dark); the noise leaves smooth patches between ruffled ones.
    { if (!wn) wn = noise(555); const R3 = rnd(1213), rows = o.tall ? 150 : 132, skyC = mx(hor, [255, 255, 255], .22 + .2 * dayK), la = .03 + .075 * dayK + .07 * warm + .035 * nightK, da = .1 + .09 * dayK + .03 * warm;
      for (let r = 0; r < rows; r++) { const v = Math.pow((r + R3() * .8) / rows, 1.85), y = hy + 1.5 + v * (H - hy), len = 4 + v * W * .08, th = .45 + v * 3.2, n = Math.round(W / (len * (1.15 + v)) * (.9 + .5 * (1 - v)));
        for (let i = 0; i < n; i++) { const x = R3() * (W + len) - len / 2, a1 = R3(), a2 = R3(), a3 = R3(), ruf = wn(x / W * 6 + 2, v * 11 + 1, 3); if (ruf < .37) continue;
          const light = a1 < .46, a = (light ? la : da) * (.45 + ruf) * (1 - v * .3) * (.45 + a2 * .8);
          g.fillStyle = light ? css(skyC, a) : `rgba(0,5,14,${a.toFixed(3)})`; g.beginPath(); g.ellipse(x, y + (light ? 0 : th * .9), len * (.3 + a3 * .7), th * (.45 + a2 * .5), 0, 0, 6.283); g.fill(); } } }
    // wind streaks: long, barely-there bands of smoother, paler water far out
    { const R5 = rnd(88); for (let i = 0; i < 9; i++) { const v = .02 + Math.pow(R5(), 1.6) * .42, y = hy + v * (H - hy), w = W * (.3 + R5() * .6), x = R5() * W; gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, css(hor, 0)); gr.addColorStop(.5, css(mx(hor, [255, 255, 255], .2), .05 + .05 * dayK)); gr.addColorStop(1, css(hor, 0)); g.fillStyle = gr; g.fillRect(x - w / 2, y, w, 1.5 + v * 7); } }
    // shallow water along the rocks: paler and greener where the bottom shows through
    { const sh = mx(mx([40, 132, 150], hor, .25), acc, .08), k = .13 * dayK + .06 * warm + .012; for (let i = 0; i < o.shore.length; i += 2) { const p = o.shore[i], r = 44 + (i % 6) * 11 + (p[1] - hy) * .26, cx = p[0] - r * .3, cy = p[1] + 4; gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, css(sh, k)); gr.addColorStop(1, css(sh, 0)); g.fillStyle = gr; g.save(); g.translate(cx, cy); g.scale(1, .55); g.translate(-cx, -cy); g.fillRect(cx - r, cy - r, r * 2, r * 2); g.restore(); } }
    // broad, slow swells: long soft bands a little lighter or darker than the water around them
    { const R2 = rnd(77); for (let i = 0; i < 26; i++) { const v = Math.pow(R2(), 1.4), y = hy + 4 + v * (H - hy), w = W * (.25 + R2() * .5) * (.5 + v), x = R2() * W, hh = 2 + v * 16, lightBand = R2() < .5; g.save(); g.translate(x, y); g.scale(1, hh / w); gr = g.createRadialGradient(0, 0, 0, 0, 0, w); gr.addColorStop(0, lightBand ? css(mx(hor, [255, 255, 255], .2), .06 + .05 * dayK) : 'rgba(0,4,12,.16)'); gr.addColorStop(1, lightBand ? css(hor, 0) : 'rgba(0,4,12,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, w, 0, 6.283); g.fill(); g.restore(); } }
    // the path of light on the water under the sun or the moon (soft at the sides — never a hard-edged shape), and the small bright edges of far waves
    { const up = Math.max(0, body.up), str = (sunOn && alt > -.02 ? .5 + warm * .4 : .42 * nightK) * ss(-.02, .12, up + .02), bx = body.x;
      for (let i = 0; i < 3; i++) { const rr = (H - hy) * (.5 + i * .28), wx = (sunR * 2.2 + W * .05 * (i + 1)) / rr; g.save(); g.translate(bx, hy); g.scale(wx, 1); gr = g.createRadialGradient(0, 0, 0, 0, 0, rr); gr.addColorStop(0, css(lightCol, .13 * str)); gr.addColorStop(.5, css(lightCol, .045 * str)); gr.addColorStop(1, css(lightCol, 0)); g.fillStyle = gr; g.fillRect(-rr, 0, rr * 2, rr); g.restore(); }
      for (const d of A.dashes) { const v = d[1], y = hy + 1 + v * (H - hy) * .98, inPath = d[3] < .55, half = sunR * 1.1 + v * W * .13, x = inPath ? bx + (d[0] - .5) * 2 * half : d[0] * W, w = (3 + v * 46) * (.4 + d[2]), a = inPath ? (.5 - v * .34) * str * Math.pow(Math.max(0, 1 - Math.abs(x - bx) / (half * 1.05)), 1.6) : (.04 + .06 * dayK + .03 * warm) * (1 - v * .5);
        if (a <= .004) continue; g.fillStyle = css(inPath ? lightCol : mx(hor, [255, 255, 255], .3), a); g.fillRect(x - w / 2, y, w, .8 + v * 1.9); }
      // the glitter itself: hundreds of short bright dashes, thickest right under the light and thinning out to the sides
      const R4 = rnd(4242), hot = mx(lightCol, [255, 255, 255], .4); for (let i = 0; i < (o.tall ? 280 : 460); i++) { const v = Math.pow(R4(), 2.0), y = hy + 1 + v * (H - hy) * .92, half = sunR * .75 + v * W * .095, x = bx + (R4() + R4() - 1) * half, w = (2 + v * 42) * (.35 + R4()), a = (.8 - v * .5) * str * (.3 + R4() * .7); if (a < .012) continue; g.fillStyle = css(hot, a); g.fillRect(x - w / 2, y, w, .7 + v * 2.3); }
      if (str > .02) { const rr = sunR * 3.2; gr = g.createRadialGradient(bx, hy + 1, 0, bx, hy + 1, rr); gr.addColorStop(0, css(hot, .5 * str)); gr.addColorStop(1, css(hot, 0)); g.save(); g.translate(bx, hy + 1); g.scale(1, .22); g.translate(-bx, -(hy + 1)); g.fillStyle = gr; g.fillRect(bx - rr, hy + 1, rr * 2, rr); g.restore(); } }
    // rock
    const amb = mx(mx([7, 11, 20], [40, 42, 48], dayK), [34, 22, 28], warm * .7), tint = mx(mx([120, 150, 205], [255, 250, 240], dayK), [255, 176, 120], warm * .85), litK = .24 + .62 * dayK + .2 * warm + .16 * nightK;
    const layer = (m, k, dark, list) => { const c = mk(bw, bh), q = c.getContext('2d'); q.fillStyle = css(mx(amb, [0, 0, 0], dark)); q.fillRect(0, 0, bw, bh);
      q.globalAlpha = cl(litK * k); q.imageSmoothingQuality = 'high'; q.drawImage(A.rock, A.rx, A.ry, A.rock.width / A.rs, A.rock.height / A.rs); q.globalAlpha = 1;
      q.globalCompositeOperation = 'multiply'; q.fillStyle = css(mx([255, 255, 255], tint, .8)); q.fillRect(0, 0, bw, bh);
      // each boulder: light on its upper left, shade underneath and on its lower right, and a shadow on the rock behind it
      q.globalCompositeOperation = 'source-over'; q.save(); q.setTransform(sc, 0, 0, sc, 0, 0);
      for (const b of list) { const r = b.r; let bg2 = q.createRadialGradient(b.cx + r * .25, b.cy + r * .75, 0, b.cx + r * .25, b.cy + r * .75, r * 1.25); bg2.addColorStop(0, `rgba(0,0,0,${.42 + dark * .2})`); bg2.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = bg2; q.fillRect(b.cx - r * 1.6, b.cy - r * .6, r * 3.4, r * 2.8);
        q.save(); poly(q, b.o); q.clip(); bg2 = q.createLinearGradient(b.cx - r * .7, b.cy - r * .8, b.cx + r * .75, b.cy + r * .85); bg2.addColorStop(0, css(tint, .05 + .2 * cl(litK * k))); bg2.addColorStop(.45, 'rgba(0,0,0,0)'); bg2.addColorStop(1, `rgba(0,0,0,${.4 + dark * .2})`); q.fillStyle = bg2; q.fillRect(b.cx - r * 1.5, b.cy - r * 1.5, r * 3, r * 3); q.restore(); }
      q.restore();
      // wet and dark towards the water, and the light catching the upper edges
      const wg = q.createLinearGradient(0, hy * sc, 0, bh); wg.addColorStop(0, 'rgba(0,0,0,0)'); wg.addColorStop(1, `rgba(0,0,0,${.34 + dark * .3})`); q.fillStyle = wg; q.fillRect(0, 0, bw, bh);
      q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 0, 0);
      const rim = mk(bw, bh), rq = rim.getContext('2d'); rq.drawImage(m, 0, 0); rq.globalCompositeOperation = 'destination-out'; rq.drawImage(m, 1.5 * sc, 2 * sc); rq.globalCompositeOperation = 'source-in'; rq.fillStyle = css(tint); rq.fillRect(0, 0, bw, bh);
      q.globalCompositeOperation = 'source-over'; q.globalAlpha = dark ? 0 : .05 + .14 * dayK + .12 * warm + .05 * nightK; q.drawImage(rim, 0, 0); q.globalAlpha = 1;
      if (nightK > .03) { q.globalCompositeOperation = 'source-atop'; q.setTransform(sc, 0, 0, sc, 0, 0); for (let i = 0; i < o.shore.length; i += 3) { const p = o.shore[i], r = 70 + (i % 5) * 16, sg = q.createRadialGradient(p[0] + 6, p[1] + 2, 0, p[0] + 6, p[1] + 2, r); sg.addColorStop(0, css(acc, .13 * nightK)); sg.addColorStop(1, css(acc, 0)); q.fillStyle = sg; q.fillRect(p[0] + 6 - r, p[1] + 2 - r, r * 2, r * 2); } q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; }
      return c; };
    g.setTransform(1, 0, 0, 1, 0, 0);
    // (a dark, soft reflection under the rocks so they sit in the water)
    g.save(); g.globalAlpha = .32; g.filter = 'blur(' + Math.round(10 * sc) + 'px)'; g.drawImage(A.far, -6 * sc, 9 * sc); g.restore(); g.filter = 'none';
    g.drawImage(layer(A.far, 1, 0, o.bould.concat(o.stacks)), 0, 0);
    // night: the water along the rocks is already faintly alight before a wave touches it
    g.setTransform(sc, 0, 0, sc, 0, 0);
    if (nightK > .03) { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < o.shore.length; i += 2) { const p = o.shore[i], r = 26 + (i % 7) * 7 + (p[1] - hy) * .1; gr = g.createRadialGradient(p[0] - 8, p[1] + 2, 0, p[0] - 8, p[1] + 2, r); gr.addColorStop(0, css(acc, .085 * nightK * (o.tall ? .5 : 1))); gr.addColorStop(1, css(acc, 0)); g.fillStyle = gr; g.fillRect(p[0] - 8 - r, p[1] + 2 - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over'; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer(A.near, .85, .3, o.bouldNear), 0, 0); g.setTransform(sc, 0, 0, sc, 0, 0);
    // a soft shade behind the words on the left and along the top, stronger when the sky is bright
    gr = g.createLinearGradient(0, 0, W * .62, 0); gr.addColorStop(0, `rgba(2,8,18,${o.tall ? .1 + .16 * dayK : .16 + .34 * dayK + .2 * warm})`); gr.addColorStop(1, 'rgba(2,8,18,0)'); g.fillStyle = gr; g.fillRect(0, 0, W * .62, H);
    gr = g.createLinearGradient(0, 0, 0, H * .2); gr.addColorStop(0, `rgba(2,8,18,${.12 + .2 * dayK + .1 * warm})`); gr.addColorStop(1, 'rgba(2,8,18,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H * .2);
    G = { o, acc, nightK, dayK, warm, body, lightCol, str: sunOn && alt > -.02 ? .5 + warm * .4 : .42 * nightK, foam: mx(mx([188, 226, 255], [255, 255, 255], dayK), [255, 214, 190], warm * .6), half: sunR * 1.1, phase: phaseOf(hr) };
    const fk = G.foam.join(); if (fk !== fspKey || !fsp) { fspKey = fk; fsp = mk(48, 48); const fq = fsp.getContext('2d'), fg = fq.createRadialGradient(24, 24, 0, 24, 24, 24); fg.addColorStop(0, css(G.foam, .95)); fg.addColorStop(.35, css(G.foam, .55)); fg.addColorStop(1, css(G.foam, 0)); fq.fillStyle = fg; fq.fillRect(0, 0, 48, 48); }
    { const RF = rnd(733); G.bits = o.shore.map(() => Array.from({ length: 5 }, () => [RF(), .55 + RF() * .9, RF() * 6.283, .6 + RF() * .8])); G.ring = o.stacks.map(() => Array.from({ length: 12 }, () => [RF(), .6 + RF() * .8, RF() * 6.283])); }
    drops = []; blooms = []; glints = [];
  }
  function sprite(acc){ const k = acc.join(); if (glow && glowKey === k) return glow; glowKey = k; const c = mk(64, 64), q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, css(mx(acc, [255, 255, 255], .55), 1)); gr.addColorStop(.25, css(acc, .55)); gr.addColorStop(1, css(acc, 0)); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); return (glow = c); }

  function draw(ctx, W, H, dt, st, scene){
    if (!scene) return;
    const hr = hourNow(), bucket = forced != null ? 'f' + forced.toFixed(3) : Math.floor(hr * 15);   // (repainted every four minutes as the light moves on)
    const k = [Math.round(W), Math.round(H), st.bgColor, st.accent, bucket].join('|');
    chk += dt; if (chk > 200 && back) { chk = 0; try { if (back.getContext('2d').getImageData(back.width >> 1, 2, 1, 1).data[3] === 0) key = ''; } catch (e) {} }
    if (k !== key || !back) { key = k; build(W, H, st, hr); }
    ctx.drawImage(back, 0, 0, W, H);
    const calm = st.reduceMotion ? .25 : 1; t += dt * calm;
    const { o, acc, dayK, warm, foam } = G, nightK = G.nightK * (o.tall ? .42 : 1), hy = o.hy, sp = sprite(acc), d = H - hy;
    // swells rolling in towards the rocks
    const N = o.tall ? 7 : 9; ctx.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const u = ((i / N) + t * .00115) % 1, y = hy + d * Math.pow(u, 1.85), amp = 1.2 + 8.5 * u, ex = Math.min(W + 20, o.shoreX(y) + 6), a = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.06)), .8) * (.07 + .09 * dayK + .05 * warm), k1 = 6.283 / (W * (.2 + .46 * u));
      if (a < .01 || ex < 30) continue;
      const gr = ctx.createLinearGradient(0, 0, ex, 0); gr.addColorStop(0, css(foam, a * .35)); gr.addColorStop(.7, css(mx(foam, acc, nightK * .7), a * (1 + nightK * .8))); gr.addColorStop(1, css(mx(foam, acc, nightK * .85), a * (1.5 + nightK * 2.2)));
      const line = off => { ctx.beginPath(); for (let x = -10; x <= ex; x += 18) { const yy = y + off + Math.sin(x * k1 + i * 1.7 + t * .011) * amp + Math.sin(x * k1 * 2.3 + i * .9 - t * .006) * amp * .38 + Math.sin(x * k1 * 5.1 + i * 2.3 + t * .017) * amp * .12; x === -10 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); };
      ctx.strokeStyle = `rgba(0,6,16,${(a * 1.5).toFixed(3)})`; ctx.lineWidth = 2 + 10 * u; line(2 + 7 * u);          // the shaded back of the swell
      ctx.strokeStyle = css(foam, a * .3); ctx.lineWidth = 3 + 9 * u; line(-(1 + 4 * u));                               // the lit face
      ctx.strokeStyle = gr; ctx.lineWidth = .8 + 2.2 * u; line(0);                                                      // the bright crest
    }
    // the swell reaching the rocks: foam that climbs and falls back; at night it is the foam that glows
    const sw = .5 + .5 * Math.sin(t * .0125), sw2 = .5 + .5 * Math.sin(t * .031 + 1.3), S = o.shore, reach = j => (5 + 17 * sw + 6 * sw2) * Math.max(0, .55 + .45 * Math.sin(j * .83 + t * .041) * Math.sin(j * .31 - t * .017) - .5 * Math.max(0, Math.sin(j * .137 + 2.1 + t * .0031))) * (o.tall ? 1 : Math.max(.7, Math.min(1.5, W / 1500)));
    if (S.length > 2) {
      const fa = .3 + .3 * dayK + .14 * warm + .1 * sw - .08 * nightK, bits = G.bits || [], zs = Math.max(.75, Math.min(1.6, Math.min(W, H) / 820));
      for (let j = 0; j < S.length; j++) { const p = S[j], q = S[Math.min(S.length - 1, j + 1)], r0 = S[Math.max(0, j - 1)], dx = q[0] - r0[0], dy = q[1] - r0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l * .55, r = reach(j), bl = bits[j]; if (!bl) continue;
        for (const b of bl) { const f = b[0], dist = r * (.05 + f * 1.3), sz = (4 + r * .4) * b[1] * zs, al = fa * b[3] * (1 - f * .7) * (.6 + .4 * Math.sin(t * .021 + b[2])); if (al < .02) continue; ctx.globalAlpha = cl(al); ctx.drawImage(fsp, p[0] + nx * dist - sz, p[1] + ny * dist - sz * .6, sz * 2, sz * 1.2); } }
      // the bright line of foam right where the water meets the rock, and the thin lines it leaves as it slides back
      ctx.lineJoin = 'round'; for (const [k, lw, al] of [[.06, 1.7, .75], [.62, 1, .3], [1.05, .8, .16]]) { ctx.beginPath(); for (let j = 0; j < S.length; j++) { const p = S[j], q = S[Math.min(S.length - 1, j + 1)], r0 = S[Math.max(0, j - 1)], dx = q[0] - r0[0], dy = q[1] - r0[1], l = Math.hypot(dx, dy) || 1, r = reach(j) * k + 1.5, w2 = k > .1 ? Math.sin(j * 1.9 + k * 7) * 1.5 : 0, x = p[0] - dy / l * (r + w2), y = p[1] + dx / l * (r + w2) * .55; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.globalAlpha = cl(fa * al * (k > .1 ? .6 + .4 * (1 - sw) : 1)); ctx.strokeStyle = css(foam); ctx.lineWidth = lw * zs; ctx.stroke(); }
      ctx.globalAlpha = 1;
      if (nightK > .03) { ctx.globalCompositeOperation = 'lighter'; for (let j = 0; j < S.length; j += 2) { const p = S[j], patch = .5 + .5 * Math.sin(j * .21 + 1.7) * Math.sin(j * .057 + t * .004 + .6), live = Math.max(0, patch * 1.25 - .2), rh = (34 + reach(j) * 2.6) * (1 + (j % 5) * .1);
          ctx.globalAlpha = cl((.035 + .09 * sw) * nightK * (.4 + live)); ctx.drawImage(sp, p[0] - 10 - rh, p[1] + 2 - rh * .6, rh * 2, rh * 1.2);   // (the wide, faint light in the water)
          if (live > .25) { const r = (7 + reach(j) * .95) * (.7 + (j % 3) * .25), a = (.12 + .46 * sw + .14 * sw2) * nightK * (live - .25) * (.55 + .45 * Math.sin(j * 1.3 + t * .05)); ctx.globalAlpha = cl(a); ctx.drawImage(sp, p[0] - 5 - r, p[1] + 1 - r * .6, r * 2, r * 1.2); } } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    }
    for (let si = 0; si < o.stacks.length; si++) { const s = o.stacks[si], r = s.r * (1.0 + .12 * sw), y = s.wl, ring = (G.ring || [])[si] || [];
      for (const b of ring) { const x = s.cx - 1 + (b[0] * 2 - 1) * r * 1.05, sz = (2.5 + r * .13) * b[1], al = (.22 + .26 * dayK + .14 * sw) * (.55 + .45 * Math.sin(t * .024 + b[2])); ctx.globalAlpha = cl(al); ctx.drawImage(fsp, x - sz * 1.3, y - sz * .5 + Math.sin(b[2]) * 1.2, sz * 2.6, sz); } ctx.globalAlpha = 1;
      if (nightK > .03) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = cl((.07 + .2 * sw) * nightK); ctx.drawImage(sp, s.cx - r * 1.9, y - r * .32, r * 3.8, r * .64); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } }
    // a wave breaks on the rocks: spray
    hitCool -= dt * calm; const up = sw > .93;
    if (up && !wasUp && hitCool <= 0 && S.length > 8 && !st.reduceMotion) { hitCool = 240; const n = o.tall ? 2 : 2 + (Math.random() < .5 ? 1 : 0);
      for (let h = 0; h < n; h++) { const j = Math.floor(S.length * (.06 + Math.random() * .7)), p = S[j], big = .7 + Math.random() * .7; blooms.push({ x: p[0] - 6, y: p[1], life: 1, s: big });
        for (let i = 0; i < 30 * big && drops.length < 170; i++) { const a = -Math.PI * (.46 + Math.random() * .34), v = (1.3 + Math.random() * 3.3) * big; drops.push({ x: p[0] - 4 + (Math.random() - .5) * 16, y: p[1] - 2, vx: Math.cos(a) * v * .8, vy: Math.sin(a) * v, life: 40 + Math.random() * 40, s: .6 + Math.random() * 1.5 }); } } }
    wasUp = up;
    if (blooms.length) { ctx.globalCompositeOperation = nightK > .3 ? 'lighter' : 'source-over'; for (const b of blooms) { b.life -= .022 * dt * calm; if (b.life <= 0) continue; const r = (20 + (1 - b.life) * 60) * b.s; if (nightK > .3) { ctx.globalAlpha = cl(b.life * .8 * nightK); ctx.drawImage(sp, b.x - r, b.y - r * .8, r * 2, r * 1.5); } else { ctx.globalAlpha = b.life * .3; ctx.fillStyle = css(foam); ctx.beginPath(); ctx.ellipse(b.x, b.y - r * .15, r * .9, r * .45, 0, 0, 6.283); ctx.fill(); } } blooms = blooms.filter(b => b.life > 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (drops.length) { const lit = nightK > .3; if (lit) ctx.globalCompositeOperation = 'lighter';
      for (const p of drops) { p.vy += .09 * dt * calm; p.x += p.vx * dt * calm; p.y += p.vy * dt * calm; p.life -= dt * calm; if (p.life <= 0) continue; const a = Math.min(1, p.life / 26);
        if (lit) { ctx.globalAlpha = a * .85 * nightK; ctx.drawImage(sp, p.x - p.s * 4, p.y - p.s * 4, p.s * 8, p.s * 8); } else { ctx.globalAlpha = a * (.5 + .4 * dayK); ctx.fillStyle = css(foam); ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.283); ctx.fill(); } }
      drops = drops.filter(p => p.life > 0 && p.y < H + 10); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    // small lights: at night, plankton sparking in the water by the rocks; otherwise the sun (or moon) glittering on its path
    const want = o.tall ? 40 : 84; while (glints.length < want) glints.push({ k: Math.random(), v: Math.random(), ph: Math.random() * 6.283, sp: .02 + Math.random() * .05, near: Math.random() < (nightK > .4 ? .7 : 0) });
    ctx.globalCompositeOperation = 'lighter';
    for (const q of glints) { const tw2 = Math.pow(Math.max(0, Math.sin(t * q.sp + q.ph)), 3); if (tw2 < .03) continue;
      if (q.near) { const y = hy + 14 + q.v * (d - 14), x = o.shoreX(y) - 10 - q.k * q.k * (60 + W * .1), s = 4 + q.k * 7; ctx.globalAlpha = tw2 * .8 * nightK; ctx.drawImage(sp, x - s, y - s, s * 2, s * 2); }
      else { const v = q.v * q.v, y = hy + 3 + v * d * .8, half = G.half + v * W * .12, x = G.body.x + (q.k - .5) * 2 * half * .9, w = 5 + v * 30; if (x + w / 2 > o.shoreX(y) - 6) continue;   // (never on the rock)
        ctx.globalAlpha = tw2 * cl(G.str * 1.1) * (1 - v * .5); ctx.fillStyle = css(G.lightCol); ctx.fillRect(x - w / 2, y, w, 1 + v * 2); } }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  return { draw, reset(){ key = ''; }, check(){ chk = 1e9; }, setHour(h){ forced = h == null ? null : +h; key = ''; }, altOf, phaseOf, get phase(){ return G ? G.phase : phaseOf(hourNow()); }, get drops(){ return drops.length; }, get night(){ return G ? G.nightK : 0; }, _hit(){ wasUp = false; hitCool = 0; t = (Math.PI / 2 - .0001) / .0125 - 6; } };
})();
const Fall = (() => {
  let parts = [], kind = '', want = 0, t = 0, pic = null, seen = { sp: 0, sz: 0 };
  const COLORS = { snow: '#ffffff', rain: '#b4c8e4', stars: '#ffffff', hearts: '#ff6b98' };
  let splash = [];
  const sprites = new Map();   // soft round flakes, drawn once per colour
  function soft(col){
    if (sprites.has(col)) return sprites.get(col);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col); gr.addColorStop(.35, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const g2 = document.createElement('canvas'); g2.width = g2.height = 64; const x = g2.getContext('2d'); x.globalAlpha = 1; x.drawImage(c, 0, 0);
    sprites.set(col, g2); return g2;
  }
  const which = st => { const k = st.fallFx || 'theme'; return k === 'theme' ? (isObs() ? 'snow' : isSak() || isBlood() ? 'blossom' : 'none') : k === 'petals' ? 'none' : k; };   // (Sakura draws its own blossom, Blood Moon its own leaves)
  function spawn(W, H, k, anywhere){
    const d = Math.random(), near = d * d;   // most far away and small, a few close and big
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : -30 - Math.random() * H * .3, d,
      r: k === 'rain' ? 10 + near * 26 : k === 'stars' ? .7 + near * 2.2 : k === 'snow' ? 1 + near * (isObs() ? 7 : 4.5) : 7 + near * 10,
      vy: k === 'rain' ? 7 + d * 13 : k === 'stars' ? .15 + d * .35 : .35 + d * 1.05, sw: .3 + Math.random() * .9, ph: Math.random() * 6.2832,
      rot: Math.random() * 6.2832, vr: (Math.random() - .5) * .03, a: k === 'rain' ? .1 + d * .42 : k === 'snow' ? .25 + (1 - near) * .45 : .45 + d * .5, tw: Math.random() * 6.2832 };
  }
  function heart(g, s){ g.beginPath(); g.moveTo(0, s * .35); g.bezierCurveTo(-s * .9, -s * .25, -s * .45, -s * .95, 0, -s * .42); g.bezierCurveTo(s * .45, -s * .95, s * .9, -s * .25, 0, s * .35); g.fill(); }
  function draw(ctx, W, H, dt, st){
    const k = which(st); if (k === 'none' || k === 'blossom' || (k === 'mine' && !pic)) { parts = []; kind = ''; splash = []; return; }
    const amt = (st.fallAmount ?? 100) / 100, sp = (st.fallSpeed ?? 100) / 100 * (st.reduceMotion ? .35 : 1), sz = (st.fallSize ?? 100) / 100;
    seen.sp = sp; seen.sz = sz;
    const base = W * H / (k === 'rain' ? 6500 : k === 'snow' ? 9000 : k === 'stars' ? 7000 : 30000);
    const n = Math.max(6, Math.min(700, Math.round(base * amt)));
    if (k !== kind || Math.abs(n - want) > 6 || !parts.length) { parts = Array.from({ length: n }, () => spawn(W, H, k, true)); want = n; kind = k; }
    t += dt;
    const col = st.fallColor || COLORS[k] || '#ffffff';
    ctx.save();
    for (const p of parts) {
      p.y += p.vy * dt * sp; p.x += (k === 'rain' ? .2 * p.vy : Math.sin(p.ph + t * .012 * p.sw) * .35 + .06) * dt * sp; p.rot += p.vr * dt * sp;
      if (k === 'rain' && p.d > .55 && p.y > p.floor) { if (splash.length < 90) splash.push({ x: p.x, y: p.y, r: 0, a: p.a, s: .6 + p.d }); Object.assign(p, spawn(W, H, k, false)); p.floor = H * (.86 + Math.random() * .14); continue; }
      if (p.y > H + 40 || p.x > W + 40) { Object.assign(p, spawn(W, H, k, false)); p.floor = H * (.86 + Math.random() * .14); }
      const r = p.r * sz;
      if (k === 'snow') { ctx.globalAlpha = p.a; const s = r * (p.d > .6 ? 3.4 : 2.4); ctx.drawImage(soft(col), p.x - s / 2, p.y - s / 2, s, s); }
      else if (k === 'rain') {   // a faint streak with a brighter tip, slanted by the wind; near drops are longer and brighter
        const dx = -r * .2, dy = -r; ctx.strokeStyle = col; ctx.lineCap = 'round';
        ctx.globalAlpha = p.a * .45; ctx.lineWidth = .6 + p.d * .9; ctx.beginPath(); ctx.moveTo(p.x + dx * .35, p.y + dy * .35); ctx.lineTo(p.x + dx, p.y + dy); ctx.stroke();
        ctx.globalAlpha = p.a; ctx.lineWidth = .8 + p.d * 1.2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + dx * .35, p.y + dy * .35); ctx.stroke(); }
      else if (k === 'stars') { ctx.globalAlpha = p.a * (.45 + .55 * Math.abs(Math.sin(t * .03 + p.tw))); ctx.fillStyle = col; if (p.d > .85) { const s = r * 2.6; ctx.fillRect(p.x - s, p.y - .5, s * 2, 1); ctx.fillRect(p.x - .5, p.y - s, 1, s * 2); } ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill(); }
      else {
        ctx.globalAlpha = Math.min(1, p.a + .2); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.rot) * (k === 'mine' ? .6 : 1.2));
        if (k === 'hearts') { ctx.fillStyle = col; heart(ctx, r * .7); }
        else if (pic) { const s = r * 2.4, w = pic.width >= pic.height ? s : s * pic.width / pic.height, h = pic.width >= pic.height ? s * pic.height / pic.width : s; ctx.drawImage(pic, -w / 2, -h / 2, w, h); }
        ctx.restore();
      }
    }
    if (k === 'rain' && splash.length) {   // little splashes where the near drops land
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      splash = splash.filter(q => { q.r += .55 * dt * sp; const life = 1 - q.r / (7 * q.s); if (life <= 0) return false;
        ctx.globalAlpha = q.a * life * .8; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r * 1.6, q.r * .45, 0, Math.PI, 6.2832); ctx.stroke();
        ctx.fillStyle = col; ctx.fillRect(q.x - q.r * 1.1, q.y - q.r * 1.3 - 1, 1.2, 1.2); ctx.fillRect(q.x + q.r * 1.1, q.y - q.r * 1.1 - 1, 1.2, 1.2); return true; });
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  return { draw, reset(){ sprites.clear(); }, setPic(img){ pic = img || null; kind = ''; }, which, get info(){ return { n: parts.length, kind, sp: seen.sp, sz: seen.sz }; } };   // (info: for Wave's own checks)
})();
let fallURL = null;
async function loadFallPic(){ const b = S.settings.fallPic ? await DB.get('kv', 'fallpic').catch(() => null) : null; fallURL = b instanceof Blob ? await blobToDataURL(b) : null; Fall.setPic(fallURL ? await loadImg(fallURL) : null); }

