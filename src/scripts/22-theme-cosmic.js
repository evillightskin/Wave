/* ----- Cosmic: breakfast in space, drawn by Wave. A grainy violet night with rose clouds at its edges, a river of milk
   that pours in from the top and runs off to the right, a cereal loop for a planet with a sugar ring, and a few small
   loops drifting about. Everything moves a little: the milk flows and drips, the loops bob and turn, the stars blink.
   Build 63: nothing that moves can leave through the top of the screen (it bounces back off the edge); the milk drips;
   and the stars, the drops and the drips are spread out and keep clear of the cereal loops, the planet and each other. ----- */
const Cosmic = (() => {
  const { hex, mix, css, can, rng, fbm, secs } = TH58;
  const INK = [38, 9, 46], CREAM = [255, 243, 230], BLUSH = [248, 190, 214];
  let key = '', bg = null, sp = null, G = null, t = 0;
  const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  // the top of the screen is a wall: whatever would rise past it (m: how far its middle has to stay from the edge) comes back down by as much
  const bounce = (y, m) => y < m ? 2 * m - y : y;
  // a cereal loop seen a little from above: toasted, pitted, lit from the top left. frost: a colour for icing on top (with sprinkles), or null
  function loopSprite(R, body, frost, seed){
    const S = Math.ceil(R * 2.5), c = can(S, S), g = c.getContext('2d'), r = rng(seed), m = S / 2, ol = Math.max(2, R * .055);
    const ry = R * .93, hx = -R * .02, hy = -R * .05, hrx = R * .37, hry = R * .31;
    const ringPath = () => { g.beginPath(); g.ellipse(m, m, R, ry, 0, 0, 6.2832); g.moveTo(m + hx + hrx, m + hy); g.ellipse(m + hx, m + hy, hrx, hry, 0, 0, 6.2832, true); };
    ringPath(); let gr = g.createRadialGradient(m - R * .45, m - R * .5, R * .1, m, m, R * 1.15); gr.addColorStop(0, css(mix(body, [255, 255, 255], .34))); gr.addColorStop(.5, css(body)); gr.addColorStop(1, css(mix(body, INK, .42))); g.fillStyle = gr; g.fill('evenodd');
    g.save(); ringPath(); g.clip('evenodd');
    for (let i = 0; i < Math.round(22 + R * .14); i++) {   // toasted pits and crumbs
      const a = r() * 6.2832, d = (.48 + r() * .46) * R, x = m + Math.cos(a) * d, y = m + Math.sin(a) * d * .93, pr = R * (.025 + r() * .06);
      g.fillStyle = css(mix(body, INK, .38 + r() * .2), .55); g.beginPath(); g.ellipse(x, y, pr, pr * (.6 + r() * .4), r() * 3, 0, 6.2832); g.fill();
      g.fillStyle = css(mix(body, [255, 255, 255], .55), .5); g.beginPath(); g.ellipse(x - pr * .5, y - pr * .6, pr * .45, pr * .28, 0, 0, 6.2832); g.fill(); }
    // the far wall of the hole (it has depth), and a soft shadow on the lower right
    g.strokeStyle = css(mix(body, INK, .55), .9); g.lineWidth = R * .11; g.beginPath(); g.ellipse(m + hx, m + hy + R * .035, hrx, hry, 0, 3.4, 6.1); g.stroke();
    gr = g.createLinearGradient(m - R, m - R, m + R, m + R); gr.addColorStop(.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, css(INK, .36)); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    if (frost) {   // icing over the top half, dripping, with sprinkles
      g.fillStyle = css(frost); g.beginPath(); g.ellipse(m, m - R * .06, R * .93, ry * .86, 0, 3.3, 6.12);
      for (let i = 0; i <= 8; i++) { const x = m + R * .92 - i * (R * 1.84 / 8), y = m - R * .06 + (i % 2 ? R * .3 : R * .1) * (.7 + r() * .5); g.quadraticCurveTo(x + R * .11, y + R * .12, x, y); } g.closePath(); g.fill();
      g.fillStyle = css(mix(frost, [255, 255, 255], .6), .8); g.beginPath(); g.ellipse(m - R * .34, m - R * .56, R * .3, R * .08, -.5, 0, 6.2832); g.fill();
      const cols = [[255, 214, 74], [120, 220, 255], [255, 255, 255], [160, 120, 255]];
      for (let i = 0; i < 16; i++) { const a = 3.4 + r() * 2.6, d = (.55 + r() * .32) * R, x = m + Math.cos(a) * d, y = m - R * .06 + Math.sin(a) * d * .86; g.save(); g.translate(x, y); g.rotate(r() * 3); g.fillStyle = css(cols[i % 4]); g.fillRect(-R * .045, -R * .014, R * .09, R * .028); g.restore(); } }
    g.restore();
    g.strokeStyle = css(INK); g.lineWidth = ol; g.lineJoin = 'round'; ringPath(); g.stroke();
    return { c, half: S / 2 };
  }
  // a four-point twinkle
  function twinkle(g, x, y, r, col, a){ g.fillStyle = css(col, a); g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x + r * .16, y - r * .16, x + r, y); g.quadraticCurveTo(x + r * .16, y + r * .16, x, y + r); g.quadraticCurveTo(x - r * .16, y + r * .16, x - r, y); g.quadraticCurveTo(x - r * .16, y - r * .16, x, y - r); g.fill(); }
  function build(W, H, st){
    const wide = W >= H * 1.1, U = Math.min(W, H * 1.75) / 1000, base = hex(st.bgColor, 0x12051f), pink = hex(st.accent2, 0xff5fa8), gold = hex(st.accent, 0xffd64a), r = rng(2026);
    // ---- the sky, painted once: violet dark, rose clouds towards the edges, print grain, far stars ----
    const bw = Math.ceil(W / 2), bh = Math.ceil(H / 2); bg = can(bw, bh); const g = bg.getContext('2d');
    const nw = Math.ceil(bw / 5), nh = Math.ceil(bh / 5), n = can(nw, nh), ng = n.getContext('2d'), im = ng.createImageData(nw, nh), d = im.data, ar = nw / nh, violet = mix(base, [112, 44, 186], .55), rose = mix(pink, [196, 30, 112], .45);
    for (let y = 0, p = 0; y < nh; y++) for (let x = 0; x < nw; x++, p += 4) { const nx = x / nw, ny = y / nh, far = Math.hypot((nx - .46) * 1.1, (ny - .56) * 1.35) * 2, m = ss(.42, 1.08, far);
      const c1 = fbm(nx * 3.1 * ar + 4, ny * 3.1 + 2, 4), c2 = fbm(nx * 7 * ar + 9, ny * 7 + 3, 3), cloud = ss(.4, .74, c1) * m, hot = ss(.5, .86, c2) * cloud;
      let col = mix(base, violet, .16 + .5 * c1 * (.4 + .6 * m)); col = mix(col, rose, cloud * .8); col = mix(col, [255, 140, 196], hot * .34);
      d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = 255; }
    ng.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(n, 0, 0, bw, bh);
    for (let i = 0; i < bw * bh / 46; i++) { const k = r(); g.fillStyle = k < .6 ? `rgba(8,2,14,${.1 + r() * .16})` : `rgba(255,190,235,${.05 + r() * .09})`; const s = r() < .85 ? 1 : 2; g.fillRect(r() * bw, r() * bh, s, s); }   // grain
    for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,${220 + Math.round(r() * 35)},${230 + Math.round(r() * 25)},${.25 + r() * .6})`; const s = r() < .8 ? 1 : 1.6; g.fillRect(r() * bw, r() * bh, s, s); }
    // ---- where things are ----
    const P = wide ? { x: W * .852, y: H * .205, R: U * 104 } : { x: W * .8, y: H * .3, R: U * 180 };
    const pts = wide ? [[.4, -.07], [.455, .07], [.555, .03], [.64, .12], [.705, .255], [.82, .348], [.95, .325], [1.07, .22]] : [[-.12, .6], [.1, .665], [.3, .625], [.5, .7], [.7, .66], [.88, .74], [1.12, .71]];
    const wid = wide ? [17, 26, 30, 33, 37, 35, 31, 28] : [34, 44, 50, 54, 58, 58, 52];
    const smalls = (wide ? [[.535, .115, 27, 1], [.615, .285, 24, 1], [.968, .2, 18, 2], [.742, .04, 13, 0], [.5, .235, 11, 0]] : [[.16, .5, 46, 1], [.88, .55, 38, 2]]).map(([x, y, s, k], i) => ({ x: W * x, y: H * y, k, s: U * s, ph: r() * 6.28, sp: .25 + r() * .3, rot: (r() - .5) * .5 }));
    G = { W, H, U, wide, P, pts: pts.map(([x, y]) => [W * x, H * y]), wid: wid.map(v => v * U), smalls, pink, gold, base };
    // ---- what is scattered about keeps its distance: from the cereal loops (with the room they move in), the planet and its ring, the milk, and from each other ----
    const mid = []; for (let i = 0; i <= 90; i++) mid.push(river(i / 90));
    const nearMilk = (x, y, pad) => mid.some(m => Math.hypot(x - m[0], y - m[1]) < m[2] + pad);
    const nearLoop = (x, y, pad) => smalls.some(q => Math.hypot(x - q.x, y - q.y) < q.s + U * 12 + pad);
    const ct = Math.cos(.33), sn = Math.sin(.33);
    const nearPlanet = (x, y, pad) => { const dx = x - P.x, dy = y - P.y, xr = dx * ct - dy * sn, yr = dx * sn + dy * ct; return (xr / (P.R * 1.95 + pad)) ** 2 + (yr / (P.R * 1.15 + U * 6 + pad)) ** 2 < 1; };
    const edgeAt = u => { const [x, y, w] = river(u), [x2, y2] = river(Math.min(1, u + .01)); let nx = -(y2 - y), ny = x2 - x; const l = Math.hypot(nx, ny) || 1; return [x, y, w, nx / l, ny / l]; };
    const FALL = U * 118;   // how far a drop of milk falls before it has faded
    // the milk drips: tongues that hang from its under side (only where that really faces down), swell, let a drop go and start again
    const drips = []; for (let tries = 0; drips.length < (wide ? 7 : 5) && tries < 700; tries++) {
      const u = .1 + r() * .82, [x, y, w, nx, ny] = edgeAt(u); if (Math.abs(ny) < .78) continue;
      const sg = ny > 0 ? 1 : -1, ex = x + nx * w * sg, ey = y + ny * w * sg, dw = U * (5 + r() * 4.5), len = U * (20 + r() * 28);
      if (ex < dw * 3 || ex > W - dw * 3 || ey < U * 4 || ey + len + dw * 2 > H) continue;
      if (drips.some(o => Math.abs(o.ex - ex) < (o.w + dw) * 2.4 + U * 30)) continue;
      if (smalls.some(q => Math.abs(q.x - ex) < q.s + dw * 2.4 + U * 12 && q.y > ey - q.s - U * 12 && q.y < ey + len + FALL + q.s)) continue;   // (never onto a cereal loop)
      if ([0, .5, 1].some(k => nearPlanet(ex, ey + len + FALL * k, dw * 2.4))) continue;
      drips.push({ u, sg, ex, ey, w: dw, len, per: 5.5 + r() * 5, ph: r() });
    }
    const inDrip = (x, y, pad) => drips.some(o => Math.abs(o.ex - x) < o.w * 2.4 + pad && y > o.ey - pad && y < o.ey + o.len + FALL + pad);
    // drops that hop beside the milk
    const drops = []; for (let tries = 0; drops.length < (wide ? 13 : 8) && tries < 1200; tries++) {
      const d = { s: .06 + r() * .9, side: r() < .5 ? -1 : 1, off: 1.3 + r() * 1.2, size: U * (6 + r() * 6), ph: r() * 6.28, sp: .5 + r() * .7 };
      const [x, y, w, nx, ny] = edgeAt(d.s), pad = d.size * 1.3 + U * 5;
      const at = k => [x + nx * w * (d.off + k * .55) * d.side, y + ny * w * (d.off + k * .55) * d.side], a = at(0), b = at(1);
      const bad = p => p[0] < pad || p[0] > W - pad || p[1] < pad || p[1] > H - pad || nearLoop(p[0], p[1], pad) || nearPlanet(p[0], p[1], pad) || inDrip(p[0], p[1], pad);
      if (bad(a) || bad(b)) continue;
      if (drops.some(o => [o.a, o.b].some(p => [a, b].some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < (o.size + d.size) * 1.3 + U * 9)))) continue;
      d.a = a; d.b = b; drops.push(d);
    }
    // the stars: bright ones in the open sky up top, a few dim ones lower down. No two close together, none cut off by the edge of the screen
    const tw = [], scatter = (n, x0, x1, y0, y1, s0, s1, gap, more) => { for (let tries = 0, got = 0; got < n && tries < 3200; tries++) {
      const z = U * (s0 + r() * (s1 - s0)), x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), pad = z + U * 7;
      if (x < pad || x > W - pad || y < pad || y > H - pad) continue;
      if (nearMilk(x, y, pad + U * 5) || nearLoop(x, y, pad) || nearPlanet(x, y, pad) || inDrip(x, y, pad)) continue;
      if (drops.some(d => [d.a, d.b].some(p => Math.hypot(x - p[0], y - p[1]) < d.size * 1.3 + pad))) continue;
      if (tw.some(o => Math.hypot(x - o.x, y - o.y) < gap * U + z + o.s)) continue;
      tw.push({ x, y, s: z, ph: r() * 6.28, sp: .7 + r() * 1.6, ...more(tw.length) }); got++; } };
    scatter(wide ? 22 : 13, wide ? W * .3 : 0, W, 0, H * (wide ? .46 : .34), 4, 13, 44, i => ({ c: i % 3 === 0 ? gold : i % 3 === 1 ? [255, 255, 255] : mix(pink, [255, 255, 255], .5) }));
    scatter(11, 0, W, H * .46, H, 3, 8, 72, () => ({ c: [255, 255, 255], dim: .5 }));
    Object.assign(G, { tw, drops, drips, FALL });
    const tan = [236, 160, 62];
    sp = { planet: loopSprite(P.R, tan, null, 11), s0: loopSprite(U * 34, [226, 170, 96], null, 21), s1: loopSprite(U * 34, [214, 150, 80], pink, 31), s2: loopSprite(U * 34, [150, 86, 60], mix(pink, [255, 255, 255], .25), 41) };
  }
  // the river's middle line and half-width at u (0…1 along it), with a slow sway
  function river(u){
    const p = G.pts, n = p.length - 1, f = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(f), k = f - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
    const cr = (j) => .5 * ((2 * b[j]) + (-a[j] + c[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * k * k * k);
    const w0 = G.wid[i], w1 = G.wid[i + 1], sway = Math.sin(u * 9 - t * .7) * G.U * 5 * Math.sin(u * 3.1416);
    return [cr(0), cr(1) + sway, (w0 + (w1 - w0) * k) * (1 + .06 * Math.sin(u * 14 - t * 1.3))];
  }
  function draw(ctx, W, H, dt, st, on){
    if (!on) return;
    const k = W + 'x' + H + '|' + st.bgColor + '|' + st.accent + '|' + st.accent2; if (k !== key) { key = k; build(W, H, st); }
    t += secs(dt, st);
    const U = G.U, g = ctx; g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = 1; g.drawImage(bg, 0, 0, W, H);
    for (const s of G.tw) { const a = (.35 + .65 * Math.abs(Math.sin(t * s.sp + s.ph))) * (s.dim || 1); twinkle(g, s.x, s.y, s.s * (.7 + .3 * a), s.c, a); }
    // ---- the milk ----
    const N = 56, L = [], Rr = []; let px = 0, py = 0;
    for (let i = 0; i <= N; i++) { const u = i / N, [x, y, w] = river(u), [x2, y2] = river(Math.min(1, u + .004)), [x1, y1] = river(Math.max(0, u - .004)); let nx = -(y2 - y1), ny = x2 - x1; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; L.push([x + nx * w, y + ny * w, x, y, nx, ny, w]); Rr.push([x - nx * w, y - ny * w]); }
    const body = () => { g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (let i = 1; i <= N; i++) g.lineTo(L[i][0], L[i][1]); for (let i = N; i >= 0; i--) g.lineTo(Rr[i][0], Rr[i][1]); g.closePath(); };
    g.lineJoin = 'round'; g.lineCap = 'round';
    // the drips: where each one hangs right now (the milk sways a little), how long it is, and the drop it has let go
    const DR = G.drips.map(d => { const i = Math.round(d.u * N), e = d.sg > 0 ? L[i] : Rr[i], j0 = Math.max(0, i - 2), j1 = Math.min(N, i + 2), e0 = d.sg > 0 ? L[j0] : Rr[j0], e1 = d.sg > 0 ? L[j1] : Rr[j1];
      const slope = Math.abs((e1[1] - e0[1]) / ((e1[0] - e0[0]) || 1)), p = ((t / d.per + d.ph) % 1 + 1) % 1, grow = p < .72 ? ss(0, 1, p / .72) : 0;
      const len = d.len * (p < .72 ? .22 + .78 * grow : p < .8 ? 1 - .78 * ss(0, 1, (p - .72) / .08) : .22), rb = d.w * (.9 + .38 * (p < .72 ? grow : p < .8 ? 1 - ss(0, 1, (p - .72) / .08) : 0));
      return { x: e[0], y: e[1], base: e[1] - Math.min(L[i][6] * 1.2, slope * d.w * 2 + U * 5), w: d.w, len, rb, fall: p >= .72 ? (p - .72) / .28 : -1, tip: e[1] + d.len }; });
    const drip = o => { const yt = o.y + o.len, x0 = o.x - o.w * 1.9, x1 = o.x + o.w * 1.9, dy = yt - o.base; g.beginPath(); g.moveTo(x0, o.base);
      g.bezierCurveTo(x0 + o.w * 1.15, o.base + dy * .3, o.x - o.rb * .7, yt - dy * .5, o.x - o.rb, yt); g.arc(o.x, yt, o.rb, Math.PI, 0, true);
      g.bezierCurveTo(o.x + o.rb * .7, yt - dy * .5, x1 - o.w * 1.15, o.base + dy * .3, x1, o.base); g.closePath(); };
    for (const o of DR) if (o.fall >= 0 && o.fall < 1) { const k = o.fall, fy = o.tip + G.FALL * k * k, rr = o.w * (.8 - .2 * k), al = Math.pow(1 - k, 1.3);   // the drop a drip let go: it falls faster and faster and has faded before it reaches anything. (Drawn first: it comes out from behind the tongue as that pulls back)
      g.globalAlpha = al; g.fillStyle = css(CREAM); g.strokeStyle = css(INK); g.lineWidth = U * 3.2; g.beginPath(); g.ellipse(o.x, fy, rr * (1 - .18 * k), rr * (1.15 + .5 * k), 0, 0, 6.2832); g.fill(); g.stroke();
      g.fillStyle = css(BLUSH, .9); g.beginPath(); g.arc(o.x + rr * .22, fy + rr * .3, rr * .32, 0, 6.2832); g.fill(); g.globalAlpha = 1; }
    g.strokeStyle = css(INK); g.lineWidth = U * 6; body(); g.stroke(); for (const o of DR) { drip(o); g.stroke(); }
    g.fillStyle = css(CREAM); body(); g.fill(); for (const o of DR) { drip(o); g.fill(); }   // (outlines first, then the milk: a drip and the river are one piece)
    for (const o of DR) { const yt = o.y + o.len; g.fillStyle = css(BLUSH, .9); g.beginPath(); g.arc(o.x + o.rb * .26, yt + o.rb * .22, o.rb * .42, 0, 6.2832); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(o.x - o.rb * .34, yt - o.rb * .3, o.rb * .2, 0, 6.2832); g.fill(); }
    g.save(); body(); g.clip();
    // shade along the under side, a soft light along the top
    g.strokeStyle = css(BLUSH, .9); g.lineWidth = U * 11; g.beginPath(); for (let i = 0; i <= N; i++) { const p = L[i], x = p[2] + p[4] * p[6] * .78, y = p[3] + p[5] * p[6] * .78; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = U * 5; g.beginPath(); for (let i = 0; i <= N; i++) { const p = L[i], x = p[2] - p[4] * p[6] * .62, y = p[3] - p[5] * p[6] * .62; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    // the flow: broken streaks that slide downstream
    for (const [o, wdt, al, spd, dash] of [[.22, 3.6, .75, 46, [34, 58]], [-.2, 2.8, .6, 62, [24, 76]]]) {
      g.strokeStyle = css(mix(BLUSH, G.pink, .28), al); g.lineWidth = U * wdt; g.setLineDash(dash.map(v => v * U)); g.lineDashOffset = -t * spd * U;
      g.beginPath(); for (let i = 0; i <= N; i++) { const p = L[i], x = p[2] + p[4] * p[6] * o, y = p[3] + p[5] * p[6] * o; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.setLineDash([]); g.restore();
    // drops that jump off the river and fall back
    for (const d of G.drops) { const [x, y, w] = river(d.s), [x2, y2] = river(Math.min(1, d.s + .01)); let nx = -(y2 - y), ny = x2 - x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const hop = Math.max(0, Math.sin(t * d.sp + d.ph)), out = w * (d.off + hop * .55) * d.side, cx = x + nx * out, rr = d.size * (.75 + .25 * hop), cy = bounce(y + ny * out, rr * 1.18 + U * 3);
      g.fillStyle = css(CREAM); g.strokeStyle = css(INK); g.lineWidth = Math.min(U * 3.2, rr * .42); g.beginPath(); g.ellipse(cx, cy, rr, rr * 1.18, Math.atan2(ny * d.side, nx * d.side) + 1.57, 0, 6.2832); g.fill(); g.stroke();
      g.fillStyle = css(BLUSH, .9); g.beginPath(); g.arc(cx + rr * .25, cy + rr * .3, rr * .34, 0, 6.2832); g.fill(); }
    // ---- the planet: a ring behind, the loop, the ring in front ----
    const P = G.P, bob = Math.sin(t * .55) * U * 6, tilt = -.33 + Math.sin(t * .23) * .03, ringRx = P.R * 1.72, ringRy = P.R * .44;
    const ringHalf = front => { g.save(); g.translate(P.x, P.y + bob); g.rotate(tilt); const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : 2 * Math.PI;
      g.strokeStyle = css(INK); g.lineWidth = P.R * .3; g.beginPath(); g.ellipse(0, 0, ringRx, ringRy, 0, a0, a1); g.stroke();
      g.strokeStyle = css(G.pink); g.lineWidth = P.R * .22; g.beginPath(); g.ellipse(0, 0, ringRx, ringRy, 0, a0, a1); g.stroke();
      g.strokeStyle = css(mix(G.pink, [255, 255, 255], .5), .95); g.lineWidth = P.R * .055; g.beginPath(); g.ellipse(0, 0, ringRx * .985, ringRy * .93, 0, a0, a1); g.stroke();
      g.strokeStyle = css(mix(G.pink, INK, .34), .9); g.lineWidth = P.R * .04; g.setLineDash([P.R * .16, P.R * .3]); g.lineDashOffset = -t * P.R * .12; g.beginPath(); g.ellipse(0, 0, ringRx * 1.03, ringRy * 1.12, 0, a0, a1); g.stroke(); g.setLineDash([]);   // sugar going round
      g.restore(); };
    ringHalf(false);
    g.save(); g.translate(P.x, P.y + bob); g.rotate(Math.sin(t * .19) * .05); g.drawImage(sp.planet.c, -sp.planet.half, -sp.planet.half); g.restore();
    ringHalf(true);
    // ---- small loops, drifting and turning ----
    for (const s of G.smalls) { const q = s.k === 1 ? sp.s1 : s.k === 2 ? sp.s2 : sp.s0, sc = s.s / (U * 34), y = bounce(s.y + Math.sin(t * s.sp + s.ph) * U * 7, s.s + U * 4);
      g.save(); g.translate(s.x + Math.cos(t * s.sp * .6 + s.ph) * U * 4, y); g.rotate(s.rot + t * .12 * (s.k === 1 ? 1 : -1)); g.scale(sc, sc); g.drawImage(q.c, -q.half, -q.half); g.restore(); }
    flyer(g, U, W, H, st);
    const v = TH58.veil(.5); if (v) { g.globalAlpha = 1; g.fillStyle = css(G.base, v); g.fillRect(0, 0, W, H); }
    g.restore();
  }
  // ---- now and then a stick figure flies across the sky (not with Reduce motion on). Just the figure: nothing trails behind it.
  //      If its way takes it up to the top of the screen it bounces off the edge and carries on downwards — it never leaves through the top ----
  const fly = { on: false, next: 16 + Math.random() * 14, up: false, top: 1e9 };
  function flyer(g, U, W, H, st){
    if (!fly.on) {
      if (t < fly.next || (st && st.reduceMotion)) return;
      const dir = Math.random() < .5 ? 1 : -1, m = U * 90;
      Object.assign(fly, { on: true, t0: t, dur: 7.5 + Math.random() * 3, x0: dir > 0 ? -m : W + m, x1: dir > 0 ? W + m : -m, y0: H * (.16 + Math.random() * .5), y1: H * (.14 + Math.random() * .5), arc: H * (.07 + Math.random() * .12) * (Math.random() < .5 ? -1 : 1), top: 1e9 });
      if (fly.up) { fly.up = false; fly.y0 = H * .12; fly.y1 = H * .1; fly.arc = -H * .3; }   // (asked for by a test: a way that would lead far above the screen)
    }
    const k = (t - fly.t0) / fly.dur; if (k >= 1 || k < 0) { fly.on = false; fly.next = t + 40 + Math.random() * 50; return; }
    const s = U * 1.55, reach = a => s * (29 * Math.abs(Math.sin(a)) + 13 * Math.abs(Math.cos(a)) + 3);   // how far the figure reaches above its middle, turned by a
    const raw = q => [fly.x0 + (fly.x1 - fly.x0) * q, fly.y0 + (fly.y1 - fly.y0) * q + Math.sin(q * Math.PI) * fly.arc + Math.sin(q * 24) * U * 4];
    const at = q => { const [x0, y0] = raw(q), [x1, y1] = raw(q - .012); return [x0, bounce(y0, reach(Math.atan2(y0 - y1, x0 - x1)) + U * 2)]; };   // (the wall: no part of it crosses the top edge, whichever way it is turned)
    const [x, y] = at(k), [xb, yb] = at(k - .012), ang = Math.atan2(y - yb, x - xb), kick = Math.sin(t * 9) * 3.2;
    if (x > 0 && x < W) fly.top = Math.min(fly.top, y - reach(ang));
    g.save(); g.translate(x, y); g.rotate(ang); g.lineCap = 'round'; g.lineJoin = 'round';
    const limbs = () => { g.beginPath();
      g.moveTo(11 * s, 0); g.lineTo(-11 * s, 0);                                   // body
      g.moveTo(8 * s, 0); g.lineTo(29 * s, -9 * s);                                // one arm stretched out ahead
      g.moveTo(8 * s, 0); g.lineTo(2 * s, 8 * s); g.lineTo(-3 * s, 5 * s);         // the other tucked back
      g.moveTo(-11 * s, 0); g.lineTo(-27 * s, (-4 + kick) * s);                    // legs trailing, kicking a little
      g.moveTo(-11 * s, 0); g.lineTo(-27 * s, (4 - kick) * s); g.stroke(); };
    g.strokeStyle = css(INK); g.lineWidth = 7.4 * s; limbs(); g.beginPath(); g.arc(18 * s, -1.5 * s, 8.2 * s, 0, 6.2832); g.fillStyle = css(INK); g.fill();
    g.strokeStyle = css(CREAM); g.lineWidth = 3.4 * s; limbs(); g.beginPath(); g.arc(18 * s, -1.5 * s, 5.6 * s, 0, 6.2832); g.fillStyle = css(CREAM); g.fill();
    g.restore();
  }
  return { draw, reset(){ key = ''; }, flyNow(up){ fly.on = false; fly.next = 0; fly.up = !!up; }, get flying(){ return fly.on; }, get flyTop(){ return fly.top; }, get scene(){ return G; }, get clock(){ return t; }, river, bounce };
})();
/* Cosmic's Home: the greeting in marker capitals under the picture, the queue as one long pill, your playlists, then Jump back in and Wave picks side by side */
function cosmicRows(){
  const pls = sortedPls(), jb = jumpBack().slice(0, 12), picks = wavePicks();
  const pl = p => `<div class="cz-pl" data-gopen="${p.id}" role="button" tabindex="0">${plIcon(p, 'cz-img')}<b>${esc(p.name)}</b><small>${plural(TH58.count(p), 'song')}</small></div>`;
  return `<div class="g-row cz-row"><div class="g-row-h"><h2>Your playlists</h2></div>
      ${pls.length ? `<div class="s-scroll cz-pls" data-drag>${pls.map(pl).join('')}</div>` : '<p class="s-empty">No playlists yet. Make one on the Playlists page and it shows up here.</p>'}</div>
    <div class="cz-two"><div class="g-row"><div class="g-row-h"><h2>Jump back in</h2></div>${jb.length ? `<div class="s-scroll cz-songs" data-drag>${jb.map(e => TH58.songTile(e.id, 'data-sjump', 'cz-song')).join('')}</div>` : '<p class="s-empty">Songs you play show up here.</p>'}</div>
      <div class="g-row"><div class="g-row-h"><h2>Wave picks</h2></div>${picks.length ? `<div class="s-scroll cz-songs" data-drag>${picks.map(id => TH58.songTile(id, 'data-spick', 'cz-song')).join('')}</div>` : '<p class="s-empty">Add a few songs and Wave picks 5 for you every day, from all your playlists.</p>'}</div></div>`;
}
