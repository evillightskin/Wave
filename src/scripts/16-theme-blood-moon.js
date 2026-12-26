/* ----- Blood Moon: a still night painted by Wave itself — a red moon behind drifting cloud, far hills, and on a
   shoulder of rock to the right a sheathed sword at rest on its stand, a red cord streaming from it — with red
   leaves carried past on the wind and tall grass at your feet. Nothing is a picture file:
   the clouds and the face of the moon are grown from noise (so no two patches repeat), the sky follows your background
   colour and the moon and leaves your accent. The scene is painted once and stands still; each frame only moves the
   leaves and a few sparks. ----- */
const Blood = (() => {
  const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hx = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mx = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  let back = null, key = '', leaves = [], sparks = [], sources = [], t = 0, wind = .6, gust = 0, gustTo = 0, sprites = null, spriteKey = '', reds = null, softLeaf = null, M = null, cord = null;
  const puff = (g, x, y, rx, ry, c, a) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, css(c, a)); gr.addColorStop(.5, css(c, a * .45)); gr.addColorStop(1, css(c, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 6.2832); g.fill(); g.restore(); };
  // noise that never repeats where you can see it: smooth random values, layered at finer and finer scales
  function noise(seed){
    const R = rnd(seed), N = 256, tb = new Float32Array(N * N); for (let i = 0; i < N * N; i++) tb[i] = R();
    const at = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), r0 = (yi & 255) * N, r1 = ((yi + 1) & 255) * N, x0 = xi & 255, x1 = (xi + 1) & 255, a = tb[r0 + x0], b = tb[r0 + x1], c = tb[r1 + x0], d = tb[r1 + x1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    return (x, y, oct) => { let s = 0, amp = .5, n = 0; for (let o = 0; o < oct; o++) { s += at(x + o * 17.31, y + o * 9.17) * amp; n += amp; amp *= .5; const nx = (x * .8 - y * .6) * 2.03, ny = (x * .6 + y * .8) * 2.03; x = nx; y = ny; } return s / n; };
  }

  // the moon: copper where the light still reaches it, deep red towards the far limb, with seas and highlands
  function paintMoon(g, m, P, fbm){
    const D = Math.min(720, Math.ceil(m.r * 2.4)), c = mk(D, D), q = c.getContext('2d'), im = q.createImageData(D, D), d = im.data, r = D / 2;
    const hot = mx(P.acc, [255, 150, 92], .56), mid = mx(P.acc, [206, 44, 30], .5), dark = mx(mx(P.acc, [92, 8, 10], .66), P.bg, .08);
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      const dx = (x + .5 - r) / r, dy = (y + .5 - r) / r, rr = dx * dx + dy * dy; if (rr > 1.01) continue;
      const nz = Math.sqrt(Math.max(0, 1 - rr)), wob = fbm(dx * 1.3 + 9, dy * 1.3 + 4, 3) - .5;
      const n1 = fbm(dx * 2.5 + 5 + wob, dy * 2.5 + 3 - wob, 5), n2 = fbm(dx * 7.5 + 11, dy * 7.5 + 2, 4), n3 = fbm(dx * 26, dy * 26, 3);
      const sea = ss(.485, .575, n1 + (n2 - .5) * .14), tex = 1 - sea * .23 - (n2 - .5) * .2 - (n3 - .5) * .2;
      const lit = cl(.66 + .34 * (-dx * .5 - dy * .6) + (n2 - .5) * .08);
      const a = ss(.0, .6, lit), b = ss(.45, 1, lit) * .78 * (1 - sea * .45), sh = tex * (.5 + .5 * Math.pow(nz, .55)) * 1.06;
      const i = (y * D + x) * 4;
      for (let k = 0; k < 3; k++) { const v = dark[k] + (mid[k] - dark[k]) * a; d[i + k] = cl((v + (hot[k] - v) * b) * sh, 0, 255); }
      d[i + 3] = cl((1 - Math.sqrt(rr)) * r, 0, 1) * 255;
    }
    q.putImageData(im, 0, 0);
    // craters: small bowls, each with a lit far wall; and one young one with pale rays
    const R = rnd(88); q.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 70; i++) { const a = R() * 6.2832, dd = Math.sqrt(R()) * r * .93, cr = r * (.008 + R() * R() * .05), x = r + Math.cos(a) * dd, y = r + Math.sin(a) * dd, sq = Math.sqrt(Math.max(.05, 1 - dd * dd / (r * r)));
      q.save(); q.translate(x, y); q.rotate(a); q.scale(sq, 1);   // (bowls near the limb are seen edge-on)
      const gr = q.createRadialGradient(0, 0, 0, 0, 0, cr); gr.addColorStop(0, 'rgba(46,2,6,.3)'); gr.addColorStop(.75, 'rgba(46,2,6,.2)'); gr.addColorStop(1, 'rgba(46,2,6,0)'); q.fillStyle = gr; q.beginPath(); q.arc(0, 0, cr, 0, 6.2832); q.fill();
      q.rotate(-a); q.strokeStyle = css(hot, .2); q.lineWidth = Math.max(.7, cr * .16); q.beginPath(); q.arc(0, 0, cr * .86, .1, 1.9); q.stroke(); q.restore(); }
    { const x = r * 1.16, y = r * 1.58, cr = r * .028; for (let k = 0; k < 11; k++) { const a = k * .571 + R() * .3, L = r * (.16 + R() * .3); const gr = q.createLinearGradient(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L); gr.addColorStop(0, css(hot, .1)); gr.addColorStop(1, css(hot, 0)); q.strokeStyle = gr; q.lineWidth = r * .01; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); q.stroke(); }
      const gr = q.createRadialGradient(x, y, 0, x, y, cr * 2.2); gr.addColorStop(0, css(hot, .3)); gr.addColorStop(1, css(hot, 0)); q.fillStyle = gr; q.beginPath(); q.arc(x, y, cr * 2.2, 0, 6.2832); q.fill(); }
    g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(c, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2); g.restore();
  }

  // clouds, grown from noise: thick where the noise is high, lit along the side that faces the moon
  function paintClouds(g, W, H, m, P, fbm, hz){
    const U = Math.min(W, H), cw = Math.ceil(W / 2.5), ch = Math.ceil(hz / 2.5), c = mk(cw, ch), q = c.getContext('2d'), im = q.createImageData(cw, ch), d = im.data;
    const dk = mx(mx(P.bg, [16, 2, 4], .6), P.acc, .03), md = mx(mx(P.bg, P.acc, .22), [58, 8, 10], .4), lt = mx(P.acc, [244, 84, 50], .34), deepR = mx(P.acc, [120, 12, 12], .5), sx = 1 / (U * .62), sy = 1 / (U * .2);
    const dens = (X, Y) => {
      const wx = (fbm(X * sx * .7 + 31, Y * sy * .7 + 7, 3) - .5) * 1.1, n = fbm(X * sx + wx, Y * sy + wx * .6 + 2.4, 6);
      const dy = (Y - m.y) / m.r, dxm = (X - m.x) / m.r;
      // where the cloud lies: a bank under and across the lower moon, a band high up, thinning towards the hills — and a clearing around the moon's face
      let cover = .1 + .2 * Math.exp(-Math.pow((dy - .78) / .55, 2)) + .13 * Math.exp(-Math.pow((Y / hz - .1) / .13, 2)) + .1 * Math.exp(-Math.pow((dy + 1.5) / .5, 2)) * ss(-4, -1, dxm);
      cover -= .17 * Math.exp(-(dxm * dxm + Math.pow(dy + .22, 2)) / 1.05);
      cover *= 1 - .55 * ss(.74, 1, Y / hz);
      return ss(.54 - cover, .8 - cover, n);
    };
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const X = (x + .5) * W / cw, Y = (y + .5) * hz / ch, de = dens(X, Y); if (de < .004) continue;
      const vx = m.x - X, vy = m.y - Y, dm = Math.hypot(vx, vy) || 1, st = U * .03, d2 = dens(X + vx / dm * st, Y + vy / dm * st);
      const near = Math.exp(-Math.max(0, dm / m.r - .8) * .8), edge = cl((de - d2) * 3.4 + (1 - de) * .42), over = ss(1.12, .9, dm / m.r);
      const li = cl(near * (edge * .78 + .03) * (.55 + .9 * fbm(X * sx * 3.1 + 40, Y * sy * 2.2 + 13, 3)), 0, .7) * (1 - .45 * ss(.3, .05, Y / hz)), i = (y * cw + x) * 4;
      for (let k = 0; k < 3; k++) { let v = dk[k] + (md[k] - dk[k]) * cl(near * .85 + .06); v = v + (lt[k] - v) * li; d[i + k] = v + (deepR[k] - v) * over * (1 - de) * .8; }   // (in front of the moon the thin parts let its red through)
      d[i + 3] = Math.pow(de, .8) * 240;
    }
    q.putImageData(im, 0, 0);
    g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, hz); g.restore();
  }

  function ridge(g, W, H, base, amp, top, foot, fbm, off, freq, wood){
    const n = Math.ceil(W / 3); let minY = base;
    g.beginPath(); g.moveTo(0, H);
    for (let i = 0; i <= n; i++) { const u = i / n, y = base - amp * (fbm(u * freq + off, off * .37, 5) - .3) * 1.7 - (wood ? (fbm(u * 150 + off, 1.5, 2) - .5) * H * .012 + Math.abs(Math.sin(u * 900 + off)) * H * .003 : 0); if (y < minY) minY = y; g.lineTo(u * W, y); }
    g.lineTo(W, H); g.closePath();
    const gr = g.createLinearGradient(0, minY, 0, base + amp * .25); gr.addColorStop(0, top); gr.addColorStop(1, foot); g.fillStyle = gr; g.fill();
  }

  // a leaf on the wind, painted once and then only moved
  function leafSprite(col, kind){
    const N = 80, c = mk(N, N), q = c.getContext('2d'), deep = mx(col, [60, 3, 8], .6), hot = mx(col, [255, 138, 76], .45), s = N * .4;
    q.translate(N / 2, N / 2); q.lineCap = 'round'; q.lineJoin = 'round';
    const shape = kind ? () => { q.beginPath(); q.moveTo(0, s * 1.0); q.bezierCurveTo(-s * .62, s * .5, -s * .52, -s * .45, 0, -s * 1.02); q.bezierCurveTo(s * .52, -s * .45, s * .62, s * .5, 0, s * 1.0); q.closePath(); }   // a plain pointed leaf
      : () => { const L = [[0, 1.0], [.07, .5], [.44, .68], [.33, .34], [.86, .3], [.56, .02], [.74, -.3], [.36, -.24], [.36, -.62], [.13, -.46], [0, -1.04]];                                                                   // a maple leaf: five pointed lobes
        q.beginPath(); q.moveTo(0, s); for (let i = 1; i < L.length; i++) q.lineTo(L[i][0] * s * .92, L[i][1] * s); for (let i = L.length - 2; i >= 1; i--) q.lineTo(-L[i][0] * s * .92, L[i][1] * s); q.closePath(); };
    shape(); const gr = q.createLinearGradient(-s * .7, -s, s * .7, s); gr.addColorStop(0, css(hot)); gr.addColorStop(.42, css(col)); gr.addColorStop(1, css(deep)); q.fillStyle = gr; q.fill();
    q.strokeStyle = css(deep, .75); q.lineWidth = Math.max(.9, s * .05); q.beginPath(); q.moveTo(0, s * 1.36); q.quadraticCurveTo(s * .05, s * .3, 0, -s * .8); q.stroke();        // the stalk and the vein up the middle
    q.lineWidth = Math.max(.6, s * .028); q.strokeStyle = css(deep, .5);
    if (kind) for (const sg of [-1, 1]) for (const f of [.55, .15, -.25]) { q.beginPath(); q.moveTo(0, s * f); q.quadraticCurveTo(sg * s * .2, s * (f - .12), sg * s * .38, s * (f - .34)); q.stroke(); }
    else for (const sg of [-1, 1]) for (const [ex, ey] of [[.7, .26], [.62, -.24], [.3, -.52]]) { q.beginPath(); q.moveTo(0, s * .46); q.lineTo(sg * ex * s, ey * s); q.stroke(); }
    shape(); q.strokeStyle = css(hot, .3); q.lineWidth = Math.max(.6, s * .028); q.stroke();
    return c;
  }
  function spritesFor(colHex){
    const k = (colHex || '') + '|' + reds.map(c => c.join()).join('|'); if (k === spriteKey && sprites) return sprites;
    const cols = colHex ? [hx(colHex), mx(hx(colHex), [0, 0, 0], .25), mx(hx(colHex), [255, 190, 130], .3)] : reds;
    spriteKey = k; sprites = [cols.map(c => leafSprite(c, 0)), cols.map(c => leafSprite(c, 1))]; return sprites;
  }

  // the rock and the sword: a shoulder of rock coming in from the right, and on its flat top a sheathed sword at rest
  // on a wooden stand (edge up, the way a sword is kept), a red cord tied to the scabbard and streaming downwind
  function paintBlade(g, W, H, P, m, wide){
    const R = rnd(53), U = Math.min(W, H), fb = noise(311);
    const rock = mx(mx(P.bg, [0, 0, 0], .62), [26, 7, 9], .35), rockHi = mx(mx(P.bg, P.acc, .32), [70, 16, 16], .4), lit = mx(P.acc, [255, 150, 100], .4);
    const top = wide ? H * .455 : H * .385, x0 = wide ? W * .665 : W * .5, foot = wide ? W * .12 : W * .2;
    // the outline: flat on top, then a broken face stepping down into the grass
    const pts = []; for (let i = 0; i <= 26; i++) { const u = i / 26; pts.push([W + 12 - (W + 12 - x0) * u, top - U * .012 * (1 - u) + (fb(u * 7, 3, 3) - .5) * U * .012 * (u > .25 && u < .92 ? .5 : 1.6)]); }
    const N = 60; for (let i = 1; i <= N; i++) { const u = i / N, x = x0 + U * .02 * Math.sin(Math.min(1, u * 6) * Math.PI) - foot * Math.pow(u, 1.9) + (fb(u * 8, 8, 4) - .5) * U * .06 * Math.min(1, u * 6) + (fb(u * 40, 2, 2) - .5) * U * .012, y = top + (H * 1.02 - top) * u; pts.push([x, y]); }   // (it overhangs a little under the lip, then leans out as it goes down)
    const path = () => { g.beginPath(); g.moveTo(W + 12, H + 12); g.lineTo(pts[0][0], pts[0][1]); for (const q of pts) g.lineTo(q[0], q[1]); g.lineTo(x0 - foot, H + 12); g.closePath(); };
    path(); let gr = g.createLinearGradient(x0 - foot, top, W, top + U * .5); gr.addColorStop(0, css(mx(rock, rockHi, .5))); gr.addColorStop(.35, css(rock)); gr.addColorStop(1, css(mx(rock, [0, 0, 0], .5))); g.fillStyle = gr; g.fill();
    g.save(); path(); g.clip();
    // strata: long broken streaks running down the face, so it reads as weathered stone
    for (let i = 0; i < 230; i++) { let x = x0 - foot + R() * (W - x0 + foot + 20), y = top + R() * (H - top) * .95; const n = 2 + Math.floor(R() * 4), light = R() < .32;
      g.strokeStyle = light ? css(rockHi, .06 + R() * .12) : css([0, 0, 0], .1 + R() * .22); g.lineWidth = .8 + R() * R() * 5; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < n; k++) { x += (R() - .68) * U * .018; y += U * (.01 + R() * .035); g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 9; i++) { const y = top + U * (.03 + R() * .5), x = x0 - foot + R() * foot * .8; g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1 + R() * 1.5; g.beginPath(); g.moveTo(x, y); let xx = x, yy = y; for (let k = 0; k < 7; k++) { xx += U * (.012 + R() * .03); yy += (R() - .45) * U * .012; g.lineTo(xx, yy); } g.stroke(); }   // ledges
    // relief: the face is broken into planes — the ones turned towards the moon catch its red light, the others fall into shade
    // (grown from noise and lit from the upper left; strongest near the edge that faces the moon)
    { const fb2 = noise(977), bx = Math.floor(x0 - foot - 12), by = Math.floor(top - 8), bw2 = Math.ceil(W + 12 - bx), bh2 = Math.ceil(H + 12 - by), s = .5, cw = Math.max(2, Math.round(bw2 * s)), ch = Math.max(2, Math.round(bh2 * s)), c = mk(cw, ch), q = c.getContext('2d'), im = q.createImageData(cw, ch), d = im.data, f = 1 / s * (900 / Math.max(600, U));
      const ht = (x, y) => Math.abs(fb2(x * .0062, y * .0036, 5) * 2 - 1) * 1.2 + Math.abs(fb(x * .026 + 7, y * .015 + 3, 4) * 2 - 1) * .42 + fb2(x * .11, y * .11, 2) * .16;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = x * f, Y = y * f, h0 = ht(X, Y), l = cl(.5 - (ht(X + 1.6, Y) - h0) * 4.6 - (ht(X, Y + 1.6) - h0) * 2.4), i = (y * cw + x) * 4, near = 1 - .72 * cl(x / (cw * .75)), fade = 1 - .5 * cl(y / ch);
        if (l > .5) { const a = (l - .5) * 2; d[i] = lit[0]; d[i + 1] = lit[1] * .8; d[i + 2] = lit[2] * .8; d[i + 3] = Math.pow(a, 1.4) * 225 * near * fade; } else { d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = (.5 - l) * 2 * 120; } }
      q.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c, bx, by, bw2, bh2); }
    // the moon reaches the upper face
    gr = g.createRadialGradient(x0 - foot * .1, top + U * .04, 0, x0 - foot * .1, top + U * .04, U * .46); gr.addColorStop(0, css(lit, .26)); gr.addColorStop(.5, css(lit, .08)); gr.addColorStop(1, css(lit, 0)); g.fillStyle = gr; g.fillRect(x0 - foot - 10, top - 10, W, H);
    g.restore();
    // its lit edge: along the top and down the first of the face
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = css(lit, .55); g.lineWidth = 1.5; g.beginPath(); g.moveTo(pts[3][0], pts[3][1]); for (let i = 4; i <= 26 + 12; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    g.strokeStyle = css(lit, .22); g.lineWidth = 1; g.beginPath(); g.moveTo(pts[38][0], pts[38][1]); for (let i = 39; i <= 26 + 34; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    // earth on the flat top: a thin dark layer lying over the stone and slumping over the lip, with pebbles pressed into it
    { const soil = mx(mx(P.bg, [0, 0, 0], .5), [40, 16, 11], .5), topAt = x => { const u = cl((W + 12 - x) / (W + 12 - x0)); return pts[Math.round(u * 26)][1]; };
      g.save(); path(); g.clip();
      g.beginPath(); g.moveTo(W + 14, top - U * .03); for (let i = 0; i <= 28; i++) g.lineTo(pts[i][0] - (i > 26 ? 2 : 0), pts[i][1] - 3);
      for (let i = 28; i >= 0; i--) g.lineTo(pts[i][0] + (i > 26 ? U * .006 : 0), pts[Math.min(i, 26)][1] + U * (.006 + .016 * fb(i * .83, 5.5, 2)) + (i > 26 ? (i - 26) * U * .012 : 0)); g.lineTo(W + 14, top + U * .02); g.closePath();
      let sg = g.createLinearGradient(0, top - 3, 0, top + U * .024); sg.addColorStop(0, css(mx(soil, lit, .16))); sg.addColorStop(.3, css(soil)); sg.addColorStop(1, css(mx(soil, [0, 0, 0], .55), .0)); g.fillStyle = sg; g.fill();
      for (let i = 0; i < (wide ? 26 : 14); i++) { const x = x0 + U * .02 + R() * (W - x0), y = topAt(x) + U * (.0005 + R() * .004), r = U * (.0014 + R() * R() * .0032); g.fillStyle = css(mx(rockHi, [0, 0, 0], .45 + R() * .25)); g.beginPath(); g.ellipse(x, y, r * 1.3, r * .8, R() * .6 - .3, 0, 6.2832); g.fill(); g.strokeStyle = css(lit, .18 + R() * .3); g.lineWidth = .8; g.beginPath(); g.ellipse(x, y, r * 1.3, r * .8, 0, 3.4, 5.1); g.stroke(); }
      g.restore();
      // grass in clumps (bare earth between them), leaning with the wind; the blades nearest the moon catch its light
      const clumps = wide ? 30 : 16; for (let c = 0; c < clumps; c++) { const cxp = x0 + U * .01 + Math.pow(R(), .8) * (W - x0 + 6), n = 4 + Math.floor(R() * 9), big = .5 + R() * R() * 1.6;
        for (let b = 0; b < n; b++) { const x = cxp + (R() - .5) * U * .022 * big, y0 = topAt(x) + 1.5, hgt = U * (.007 + R() * R() * .034) * big, lean = -(.15 + R() * .6) * hgt, w = .9 + R() * 1.3, bend = .15 + R() * .25, col = mx(mx(soil, rock, .5), [0, 0, 0], R() * .35);
          g.fillStyle = css(col); g.beginPath(); g.moveTo(x - w, y0); g.quadraticCurveTo(x + lean * bend - w * .5, y0 - hgt * .6, x + lean, y0 - hgt); g.quadraticCurveTo(x + lean * bend + w * .5, y0 - hgt * .6, x + w, y0); g.closePath(); g.fill();
          if (R() < .3) { const near = Math.exp(-Math.abs(x - x0) / (U * .5)); g.strokeStyle = css(lit, .12 + .5 * near); g.lineWidth = .8; g.beginPath(); g.moveTo(x + lean * bend * .7 - w * .4, y0 - hgt * .45); g.quadraticCurveTo(x + lean * .55 - w * .3, y0 - hgt * .82, x + lean, y0 - hgt); g.stroke(); } } } }

    // ---- the stand ---- (it stands on the lowest bit of rock under it, so no part hangs in the air)
    const L = wide ? U * .43 : W * .46, cx = wide ? W * .815 : W * .75, sw = L * .5, groundAt = x => { const u = cl((W + 12 - x) / (W + 12 - x0)); return pts[Math.round(u * 26)][1]; }, by = Math.max(top, groundAt(cx - sw * .62), groundAt(cx - sw * .3), groundAt(cx), groundAt(cx + sw * .3), groundAt(cx + sw * .62)) + 1.5, hh = L * .2, wood = mx(mx(P.bg, [0, 0, 0], .4), [58, 22, 16], .5), woodHi = mx(wood, lit, .5);
    const tilt = -.05;                                                 // (the hilt a touch higher than the tip)
    g.save(); g.translate(cx, by);
    const sag = L * .036, yAt = t => -hh - sag * (1 - Math.pow(2 * t - 1, 2)) + (t - .5) * L * Math.sin(tilt), xAt = t => (t - .5) * L;
    // a low rack of dark wood: a bevelled base on two feet, two uprights that end in a horned cradle, and between them a
    // board with an arched underside and an opening cut through it. The moon is to the left: that side of every piece is lit.
    { const baseT = L * .03, px = sw * .43, woodD = mx(wood, [0, 0, 0], .5), GR = rnd(91), bx0 = -sw * .6, bx1 = sw * .6;
      const woodFill = (xa, xb) => { const w = g.createLinearGradient(xa, 0, xb, 0); w.addColorStop(0, css(mx(wood, lit, .34))); w.addColorStop(.3, css(wood)); w.addColorStop(1, css(woodD)); return w; };
      let sh = g.createRadialGradient(0, 0, 0, 0, 0, sw * .8); sh.addColorStop(0, 'rgba(0,0,0,.6)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(sw * .05, 1.5); g.scale(1, .075); g.fillStyle = sh; g.fillRect(-sw, -sw, sw * 2, sw * 2); g.restore();   // its shadow on the rock
      g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(sw * .03, 1.2, sw * .68, Math.max(2, baseT * .22), 0, 0, 6.2832); g.fill();   // where it touches the rock
      g.beginPath(); g.moveTo(bx0 - baseT * .4, 1.2); g.lineTo(bx0 + baseT * .35, -baseT * 1.2); g.lineTo(bx1 - baseT * .35, -baseT * 1.2); g.lineTo(bx1 + baseT * .4, 1.2); g.closePath(); g.fillStyle = woodFill(bx0, bx1); g.fill();           // the base, flat on the rock
      g.strokeStyle = css(woodHi, .75); g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx0 - baseT * .4, 1.2); g.lineTo(bx0 + baseT * .35, -baseT * 1.2); g.lineTo(bx1 - baseT * .35, -baseT * 1.2); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .8; for (let i = 0; i < 5; i++) { const y = -baseT * (.2 + i * .19); g.beginPath(); g.moveTo(bx0 + baseT * .2 + GR() * sw * .2, y); g.lineTo(bx1 - baseT * .2 - GR() * sw * .3, y + (GR() - .5) * 1.2); g.stroke(); }                 // grain
      // the board between the uprights
      const pY0 = -hh * .7, pY1 = -hh * .3, pxi = px - L * .008, mid = (pY0 + pY1) / 2 - hh * .035;
      g.beginPath(); g.moveTo(-pxi, pY0); g.lineTo(pxi, pY0); g.lineTo(pxi, pY1); g.quadraticCurveTo(0, pY1 - hh * .17, -pxi, pY1); g.closePath();
      g.moveTo(sw * .1, mid); g.ellipse(0, mid, sw * .1, hh * .065, 0, 0, 6.2832, true);
      g.fillStyle = woodFill(-pxi, pxi * 1.4); g.fill('evenodd');
      g.strokeStyle = css(woodHi, .6); g.lineWidth = 1.1; g.beginPath(); g.moveTo(-pxi, pY0); g.lineTo(pxi, pY0); g.stroke(); g.strokeStyle = css(woodHi, .3); g.lineWidth = 1; g.beginPath(); g.ellipse(0, mid, sw * .1, hh * .065, 0, .2, 2.6); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .8; for (let i = 0; i < 4; i++) { const y = pY0 + (pY1 - pY0) * (.14 + i * .17); g.beginPath(); g.moveTo(-pxi + GR() * sw * .1, y); g.lineTo(-sw * .14 - GR() * sw * .05, y + (GR() - .5)); g.moveTo(sw * .14 + GR() * sw * .05, y); g.lineTo(pxi - GR() * sw * .1, y + (GR() - .5)); g.stroke(); }
      g.fillStyle = woodFill(-pxi, pxi * 1.4); g.fillRect(-pxi, -hh * .17, pxi * 2, L * .011); g.fillStyle = css(woodHi, .45); g.fillRect(-pxi, -hh * .17, pxi * 2, 1);                                                              // the low rail
      // the uprights
      for (const sgn of [-1, 1]) { const t = .5 + sgn * px / L, x = xAt(t), yt = yAt(t) + L * .013, w0 = L * .036, w1 = L * .022, hornY = yt - L * .052, neckY = yt + L * .016, b = -baseT * 1.2;
        const shape = () => { g.beginPath(); g.moveTo(x - w0, b); g.quadraticCurveTo(x - w1 * .85, b - hh * .32, x - w1, neckY); g.quadraticCurveTo(x - w1 * 2.05, neckY - L * .012, x - w1 * 1.8, hornY); g.quadraticCurveTo(x - w1 * 1.05, hornY + L * .01, x - w1 * .58, yt - L * .014); g.quadraticCurveTo(x, yt + L * .014, x + w1 * .58, yt - L * .014); g.quadraticCurveTo(x + w1 * 1.05, hornY + L * .01, x + w1 * 1.8, hornY); g.quadraticCurveTo(x + w1 * 2.05, neckY - L * .012, x + w1, neckY); g.quadraticCurveTo(x + w1 * .85, b - hh * .32, x + w0, b); g.closePath(); };
        shape(); g.fillStyle = woodFill(x - w0, x + w0 * 1.2); g.fill();
        g.save(); shape(); g.clip(); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = .8; for (let i = 0; i < 6; i++) { const gx = x - w0 + (i + .5 + GR() * .5) * w0 * 2 / 6.5; g.beginPath(); g.moveTo(gx, b); g.quadraticCurveTo(gx + (GR() - .5) * w0 * .5, (b + hornY) / 2, gx + (GR() - .5) * w0 * .4, hornY); g.stroke(); } g.restore();
        g.strokeStyle = css(woodHi, .8); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - w0, b); g.quadraticCurveTo(x - w1 * .85, b - hh * .32, x - w1, neckY); g.quadraticCurveTo(x - w1 * 2.05, neckY - L * .012, x - w1 * 1.8, hornY); g.stroke();
        g.strokeStyle = css(woodHi, .4); g.lineWidth = 1; g.beginPath(); g.moveTo(x + w1 * .58, yt - L * .014); g.quadraticCurveTo(x + w1 * 1.05, hornY + L * .01, x + w1 * 1.8, hornY); g.stroke(); } }
    // ---- the sword: scabbard, guard, hilt ----
    const T = wide ? Math.max(5, L * .03) : Math.max(4, L * .032), seg = (t0, t1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 30; i++) { const t = t0 + (t1 - t0) * i / 30; i ? g.lineTo(xAt(t), yAt(t)) : g.moveTo(xAt(t), yAt(t)); } g.stroke(); };
    const lacquer = mx(mx(P.bg, [0, 0, 0], .7), [30, 4, 8], .4);
    g.lineCap = 'round'; seg(0, .715, T, css(lacquer));
    g.lineCap = 'butt'; seg(.03, .7, T * .2, css(lit, .0)); 
    // the moon along the top of the lacquer: one long, thin light, brightest towards the moon
    for (let i = 0; i < 40; i++) { const t0 = .02 + .68 * i / 40, t1 = t0 + .68 / 40 + .002, k = 1 - i / 40; g.strokeStyle = css(lit, .15 + .6 * k * k); g.lineWidth = Math.max(1, T * .16); g.beginPath(); g.moveTo(xAt(t0), yAt(t0) - T * .3); g.lineTo(xAt(t1), yAt(t1) - T * .3); g.stroke(); }
    seg(0, .012, T * 1.02, css(mx(lacquer, lit, .35)));                                                                // the cap at the tip of the scabbard
    seg(.7, .716, T * 1.12, css(mx(lacquer, lit, .3)));                                                                // the mouth of the scabbard
    { const t = .726, x = xAt(t), y = yAt(t); g.save(); g.translate(x, y); g.rotate(tilt + .03); g.fillStyle = css(mx([20, 14, 14], P.bg, .4)); g.beginPath(); g.ellipse(0, 0, T * .34, T * 1.5, 0, 0, 6.2832); g.fill(); g.strokeStyle = css(lit, .6); g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, T * .34, T * 1.5, 0, 1.9, 4.5); g.stroke(); g.restore(); }   // the guard
    g.lineCap = 'butt'; seg(.738, .985, T * .92, css(mx([26, 8, 10], P.bg, .35)));                                         // the hilt…
    for (let i = 0; i < 9; i++) { const t = .752 + i * .0252, x = xAt(t), y = yAt(t), d = T * .36; g.fillStyle = css(mx(P.acc, [120, 14, 18], .45), .85); g.beginPath(); g.moveTo(x - d * .9, y); g.lineTo(x, y - d); g.lineTo(x + d * .9, y); g.lineTo(x, y + d); g.closePath(); g.fill(); }   // …and the diamonds its wrapping leaves
    seg(.738, .985, 1, css(lit, 0));
    g.strokeStyle = css(lit, .35); g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 12; i++) { const t = .74 + .245 * i / 12; i ? g.lineTo(xAt(t), yAt(t) - T * .46) : g.moveTo(xAt(t), yAt(t) - T * .46); } g.stroke();
    g.lineCap = 'round'; seg(.985, .998, T * .98, css(mx([40, 26, 22], lit, .3)));                                         // the pommel cap
    // ---- the cord: wound round the scabbard and tied; its two ends hang down and lean a little with the wind ----
    { const t0 = .575, red = mx(mx(P.acc, [150, 16, 22], .55), P.bg, .1), redHi = mx(P.acc, [255, 150, 110], .5), cw = Math.max(1.2, T * .16);
      g.lineCap = 'round';
      for (let k = 0; k < 5; k++) { const t = t0 + k * .0085, x = xAt(t), y = yAt(t);   // five turns round the lacquer, each a short slanted band
        g.strokeStyle = css(red); g.lineWidth = cw; g.beginPath(); g.moveTo(x - T * .16, y - T * .5); g.lineTo(x + T * .16, y + T * .5); g.stroke();
        g.strokeStyle = css(redHi, .55); g.lineWidth = Math.max(.6, cw * .35); g.beginPath(); g.moveTo(x - T * .16, y - T * .5); g.lineTo(x - T * .05, y - T * .16); g.stroke(); }
      const kx = xAt(t0 + .017), ky = yAt(t0 + .017) + T * .62;                                 // the knot, under the scabbard
      g.fillStyle = css(red); g.beginPath(); g.ellipse(kx, ky, T * .3, T * .22, 0, 0, 6.2832); g.fill();
      g.strokeStyle = css(red); g.lineWidth = cw; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(kx, ky); g.quadraticCurveTo(kx + sg * T * .7, ky - T * .1, kx + sg * T * .55, ky + T * .5); g.quadraticCurveTo(kx + sg * T * .3, ky + T * .6, kx, ky); g.stroke(); }   // its two small loops
      cord = { x: cx + kx, y: by + ky, L, cw, red: css(red), hi: css(redHi, .5), ends: [[L * .165, 0, 1], [L * .125, 1.7, .86]] }; }   // (the two loose ends are drawn every frame: they stream in the wind)
    g.restore();
    sources = [];
  }

  // the ground and the grass. back = the part that lies behind the rock (drawn first); front = the part in front of it.
  // Blades are tapered shapes, not lines of one width, and nothing here ends in a straight edge: the ground is one long
  // fade and the mist dies away above and below (flat bands used to show across the bottom of the picture).
  function paintGrass(g, W, H, P, m, wide, front){
    const R = rnd(front ? 68 : 67), U = Math.min(W, H), far = mx(mx(P.bg, P.acc, .2), [40, 6, 8], .4), nearC = mx(P.bg, [0, 0, 0], .72), rim = mx(P.acc, [255, 150, 100], .45);
    if (!front) {   // the ground itself: hazy where it meets the hills, black at your feet
      const top = H * .835, gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, css(far, 0)); gr.addColorStop(.1, css(far, .9)); gr.addColorStop(.28, css(far, 1)); gr.addColorStop(.62, css(mx(far, nearC, .7))); gr.addColorStop(1, css(nearC));
      g.fillStyle = gr; g.fillRect(0, top, W, H - top);
      // earth, not a flat wash: darker hollows and paler rises (flattened, as ground seen from standing height), bare patches, stones
      const fg = noise(431), RG = rnd(432), earth = mx(far, [58, 22, 14], .35);
      for (let i = 0; i < 70; i++) { const v = Math.pow(RG(), 1.3), y = top + H * .03 + v * (H - top) * .9, x = RG() * W, w = U * (.04 + RG() * .16) * (.5 + v), hh2 = w * (.1 + RG() * .08), dark = RG() < .6;
        const pg = g.createRadialGradient(0, 0, 0, 0, 0, w); pg.addColorStop(0, dark ? `rgba(0,0,0,${.2 + RG() * .2})` : css(earth, .1 + RG() * .12)); pg.addColorStop(1, dark ? 'rgba(0,0,0,0)' : css(earth, 0)); g.save(); g.translate(x, y); g.scale(1, hh2 / w); g.fillStyle = pg; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); }
      for (let i = 0; i < (wide ? 34 : 18); i++) { const v = Math.pow(RG(), 1.1), y = top + H * .04 + v * (H - top) * .7, x = RG() * W, r = U * (.004 + RG() * RG() * .014) * (.6 + v), n = 7, a0 = RG() * 6.28, o = [];
        for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.2832, rr = r * (.7 + RG() * .5); o.push([x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr * .7]); }
        const sgd = g.createRadialGradient(x + r * .5, y + r * .5, 0, x + r * .5, y + r * .5, r * 2); sgd.addColorStop(0, 'rgba(0,0,0,.5)'); sgd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sgd; g.fillRect(x - r * 2, y - r, r * 5, r * 3);
        g.fillStyle = css(mx(far, nearC, .45 + RG() * .3)); g.beginPath(); o.forEach((q, k) => k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill();
        const near = Math.exp(-Math.abs(x - m.x) / (U * .7)); g.strokeStyle = css(rim, .1 + .4 * near); g.lineWidth = 1; g.beginPath(); for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.2832; if (Math.sin(a) < -.1) { const q = o[k], q2 = o[(k + 1) % n]; g.moveTo(q[0], q[1]); g.lineTo(q2[0], q2[1]); } } g.stroke(); }
    } else {       // mist lying low in front of the rock's foot
      const gr = g.createLinearGradient(0, H * .8, 0, H * .97); gr.addColorStop(0, css(mx(P.bg, P.acc, .3), 0)); gr.addColorStop(.5, css(mx(P.bg, P.acc, .3), .16)); gr.addColorStop(1, css(mx(P.bg, P.acc, .3), 0)); g.fillStyle = gr; g.fillRect(0, H * .8, W, H * .17);
    }
    const gn = paintGrass.n || (paintGrass.n = noise(433));
    const rows = front ? [[.905, .075, .3, 1.5, 2.6], [.94, .1, .55, 1.9, 3], [.975, .125, .8, 2.3, 3.4], [1.02, .16, 1, 2.8, 3.8]] : [[.862, .05, 0, 1.1, 2.2], [.882, .062, .14, 1.3, 2.4]];
    for (const [by, hh, dark, bw, gap] of rows) {
      const base = H * by, col = mx(far, nearC, dark), ph = by * 37;
      for (let x = -30; x < W + 50; x += gap * (.45 + R())) {
        const r1 = R(), r2 = R(), dens = gn(x * .0052 + by * 23, by * 5, 3);   // (clumps: thick tufts here, a gap of bare earth there)
        if (dens < .4 && r1 < .78) { R(); R(); R(); R(); R(); continue; }
        const hgt = H * hh * (.3 + r1 * r2 * 1.3) * (.6 + dens * .95), lean = -(.16 + R() * .52) * hgt + Math.sin(x * .011 + ph) * hgt * .1, y0 = base + Math.sin(x * .004 + ph) * H * .007 + 4, w = bw * (.5 + R() * .9), bend = .12 + R() * .2, c = mx(col, R() < .5 ? nearC : far, R() * .22);
        g.fillStyle = css(c); g.beginPath(); g.moveTo(x - w, y0); g.quadraticCurveTo(x + lean * bend - w * .6, y0 - hgt * .6, x + lean, y0 - hgt); g.quadraticCurveTo(x + lean * bend + w * .6, y0 - hgt * .6, x + w, y0); g.closePath(); g.fill();
        if (R() < .1 + dark * .06) { const near = Math.exp(-Math.abs(x + lean - m.x) / (U * .55)); g.strokeStyle = css(rim, .12 + .4 * near); g.lineWidth = .9; g.beginPath(); g.moveTo(x + lean * bend * .7 - w * .5, y0 - hgt * .45); g.quadraticCurveTo(x + lean * .5 - w * .4, y0 - hgt * .8, x + lean, y0 - hgt); g.stroke(); }   // a blade catching the moon
        if (front && dark > .5 && R() < .018) { const sx = x + lean, sy = y0 - hgt; g.strokeStyle = css(c); g.lineWidth = 1; for (let k = 0; k < 7; k++) { const a = -2.5 + R() * 1.2, l = hgt * (.05 + R() * .07); g.beginPath(); g.moveTo(sx + k * .4, sy + k * hgt * .022); g.lineTo(sx + k * .4 + Math.cos(a) * l, sy + k * hgt * .022 + Math.sin(a) * l); g.stroke(); } }   // (the odd seed head)
      }
    }
  }

  function paint(g, W, H, P, dpr){
    const { bg, acc } = P, U = Math.min(W, H), wide = W >= 900, R = rnd(5), fbm = noise(1907), hz = Math.round(H * .8);
    const m = wide ? { x: W * .585, y: H * .37, r: cl(U * .205, 90, 300) } : { x: W * .68, y: H * .155, r: U * .27 }; M = m;
    // the sky: black-red overhead, glowing towards the moon and the horizon
    let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, css(mx(bg, [0, 0, 0], .5))); gr.addColorStop(.45, css(mx(bg, acc, .05))); gr.addColorStop(.8, css(mx(bg, acc, .15))); gr.addColorStop(1, css(mx(bg, acc, .1)));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < Math.round(W * hz / 5200); i++) { const x = R() * W, y = Math.pow(R(), 1.3) * hz * .8, fade = 1 - y / hz; if (Math.hypot(x - m.x, y - m.y) < m.r * 2.2) continue; g.fillStyle = css(mx([255, 226, 214], acc, .3), (.12 + R() * .55) * fade); g.beginPath(); g.arc(x, y, R() < .08 ? 1.3 : .7, 0, 6.2832); g.fill(); }
    puff(g, m.x, m.y, m.r * 7, m.r * 7, mx(acc, [130, 8, 12], .45), .3); puff(g, m.x, m.y, m.r * 3.2, m.r * 3.2, mx(acc, [230, 60, 40], .3), .26); puff(g, m.x, m.y, m.r * 1.5, m.r * 1.5, mx(acc, [255, 120, 80], .4), .3);
    paintMoon(g, m, P, fbm);
    paintClouds(g, W, H, m, P, fbm, hz + H * .04);
    // far hills, each one a little clearer than the one behind it, with haze lying in the valleys
    ridge(g, W, H, hz - H * .03, H * .2, css(mx(mx(bg, acc, .3), [0, 0, 0], .1)), css(mx(bg, acc, .36)), fbm, 3.7, 2.3);
    ridge(g, W, H, hz + H * .005, H * .15, css(mx(mx(bg, acc, .17), [0, 0, 0], .2)), css(mx(bg, acc, .3)), fbm, 11.2, 2.6);
    ridge(g, W, H, hz + H * .045, H * .1, css(mx(mx(bg, acc, .07), [0, 0, 0], .4)), css(mx(bg, acc, .2)), fbm, 23.9, 4.2, true);
    gr = g.createLinearGradient(0, hz - H * .1, 0, hz + H * .1); gr.addColorStop(0, css(mx(bg, acc, .4), 0)); gr.addColorStop(.6, css(mx(bg, acc, .4), .16)); gr.addColorStop(1, css(mx(bg, acc, .3), 0)); g.fillStyle = gr; g.fillRect(0, hz - H * .1, W, H * .2);
    paintGrass(g, W, H, P, m, wide, false);
    paintBlade(g, W, H, P, m, wide);
    paintGrass(g, W, H, P, m, wide, true);
    // darker where the words are, and around the edges
    gr = g.createLinearGradient(0, 0, W * .5, 0); gr.addColorStop(0, css(mx(bg, [0, 0, 0], .5), .55)); gr.addColorStop(1, css(bg, 0)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (!wide) { gr = g.createLinearGradient(0, H * .14, 0, H * .46); gr.addColorStop(0, css(bg, 0)); gr.addColorStop(.4, css(mx(bg, [0, 0, 0], .5), .4)); gr.addColorStop(1, css(bg, 0)); g.fillStyle = gr; g.fillRect(0, H * .14, W, H * .32); }
    gr = g.createRadialGradient(m.x, m.y, wide ? U * .4 : H * .5, m.x, m.y, Math.max(W, H) * (wide ? .95 : 1.15)); gr.addColorStop(0, css(bg, 0)); gr.addColorStop(1, css(mx(bg, [0, 0, 0], .7), .8)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // grain, so nothing looks airbrushed
    const N = 256, n = mk(N, N), nq = n.getContext('2d'), im = nq.createImageData(N, N); for (let i = 0; i < N * N; i++) { const v = 128 + (R() - .5) * 150; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } nq.putImageData(im, 0, 0);
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .085; g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
  }

  function build(W, H, st){
    const P = { bg: hx(st.bgColor), acc: hx(st.accent) }, dpr = Math.max(.75, Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(4.4e6 / Math.max(1, W * H))))   /* (a 4K screen would otherwise need a picture so large the system may throw it away — which showed as a black background) */;
    back = mk(W * dpr, H * dpr); const g = back.getContext('2d'); g.scale(dpr, dpr); paint(g, W, H, P, dpr);
    reds = [mx(P.acc, [150, 12, 18], .35), mx(P.acc, [255, 96, 48], .3), mx(P.acc, [92, 6, 12], .5)];
    softLeaf = mk(64, 64); puff(softLeaf.getContext('2d'), 32, 32, 30, 16, mx(P.acc, [255, 110, 70], .3), .7);
    leaves = []; sparks = []; sprites = null; spriteKey = '';
  }
  function leaf(W, H, any){
    const b = sources.length && Math.random() < .7 ? sources[Math.floor(Math.random() * sources.length)] : null, d = Math.random();
    return { x: any ? Math.random() * W : b ? b.x + (Math.random() - .5) * b.r : W + 20 + Math.random() * W * .1, y: any ? Math.random() * H : b ? b.y : Math.random() * H * .7 - 20, d,
      s: 5 + d * d * 10, vy: .22 + d * .6, vx: .25 + Math.random() * .5, rot: Math.random() * 6.2832, vr: (Math.random() - .5) * .05, fl: Math.random() * 6.2832, vf: .02 + Math.random() * .04,
      sw: Math.random() * 6.2832, vs: .01 + Math.random() * .018, k: Math.floor(Math.random() * 3), kind: Math.random() < .45 ? 0 : 1, a: .62 + d * .38 };
  }
  let chk = 0;
  function draw(ctx, W, H, dt, st, scene){
    const k = [Math.round(W), Math.round(H), st.bgColor, st.accent].join('|');
    // every few seconds: is the painted picture still there? (after a long time, or when memory runs short, the system can empty it — then it is painted again)
    chk += dt; if (chk > 200 && back) { chk = 0; try { if (back.getContext('2d').getImageData(back.width >> 1, 2, 1, 1).data[3] === 0) key = ''; } catch (e) {} }
    if (k !== key || !back) { key = k; build(W, H, st); }
    const calm = st.reduceMotion ? .3 : 1; t += dt * calm;
    if (Math.random() < .002 * dt) gustTo = 1;                        // (a gust builds up and dies down — it never jumps)
    gustTo = Math.max(0, gustTo - .005 * dt); gust += (gustTo - gust) * Math.min(1, .03 * dt);
    wind = .5 + .28 * Math.sin(t * .0055) + .16 * Math.sin(t * .016 + 1.1) + gust * 1.2;
    if (scene) ctx.drawImage(back, 0, 0, W, H);
    if (scene && cord) { const c = cord, still = st.reduceMotion ? .35 : 1;
      // the cord is heavy silk: it follows the wind late and never snaps to it, and one slow ripple runs down it. (Its
      // phase is added up frame by frame — multiplying time by a speed that changes is what made it jump before.)
      c.w = c.w == null ? Math.min(2.2, wind) : c.w + (Math.min(2.2, wind) - c.w) * Math.min(1, .018 * dt); const w = c.w;
      c.p1 = (c.p1 || 0) + dt * .048 * (.7 + w * .3) * still; c.p2 = (c.p2 || 0) + dt * .017 * still;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [len, ph, kk] of c.ends) { const th = (.28 + .44 * w) * kk + Math.sin(c.p2 + ph) * .05, N = 26, pts = []; let x = c.x, y = c.y;
        for (let i = 0; i <= N; i++) { const u = i / N, a = th * (.3 + .7 * u) + Math.sin(u * 4.1 - c.p1 + ph) * (.06 + .085 * w) * u * u;
          if (i) { x -= Math.sin(a) * len / N; y += Math.cos(a) * len / N; } pts.push([x, y, a]); }
        const path = (ox, oy, upto) => { ctx.beginPath(); ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy); for (let i = 1; i < upto; i++) { const q = pts[i], n = pts[i + 1]; ctx.quadraticCurveTo(q[0] + ox, q[1] + oy, (q[0] + n[0]) / 2 + ox, (q[1] + n[1]) / 2 + oy); } ctx.lineTo(pts[upto][0] + ox, pts[upto][1] + oy); ctx.stroke(); };
        ctx.strokeStyle = c.red; ctx.lineWidth = c.cw; path(0, 0, N);
        ctx.strokeStyle = c.hi; ctx.lineWidth = Math.max(.6, c.cw * .32); path(-c.cw * .28, -c.cw * .1, N - 3);
        const e = pts[N], a = e[2]; ctx.fillStyle = c.red; ctx.beginPath(); ctx.arc(e[0], e[1], c.cw * .9, 0, 6.2832); ctx.fill();                       // a small binding, then the tassel
        ctx.strokeStyle = c.red; ctx.lineWidth = Math.max(.6, c.cw * .3); for (let f = 0; f < 7; f++) { const fa = a + (f - 3) * .1 + Math.sin(c.p1 * 1.2 + f * 1.1 + ph) * .045 * (.5 + w) * still, fl = c.L * (.026 + (f % 3) * .004); ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.quadraticCurveTo(e[0] - Math.sin(fa) * fl * .5 + Math.cos(fa) * (f - 3) * c.cw * .12, e[1] + Math.cos(fa) * fl * .5, e[0] - Math.sin(fa + .08 * w) * fl, e[1] + Math.cos(fa + .08 * w) * fl); ctx.stroke(); } } }
    if (!st.fallFx || st.fallFx === 'theme') {
      const amt = (st.fallAmount ?? 100) / 100, sp = (st.fallSpeed ?? 100) / 100 * calm, sz = (st.fallSize ?? 100) / 100;
      const want = Math.round(Math.min(90, W * H / 30000) * amt);
      while (leaves.length < want) leaves.push(leaf(W, H, true));
      if (leaves.length > want) leaves.length = want;
      const SP = spritesFor(st.fallColor);
      for (const p of leaves) {
        p.sw += p.vs * dt * sp; p.fl += p.vf * dt * sp * (1 + gust * .8);
        p.x -= (p.vx + wind * (1 + p.d) + Math.sin(p.sw) * .4) * dt * sp; p.y += (p.vy + Math.sin(p.fl) * .25 - gust * .14 * p.d) * dt * sp; p.rot -= (p.vr + Math.cos(p.sw) * .012) * dt * sp * (1 + gust);
        if (p.y > H + 26 || p.x < -36) Object.assign(p, leaf(W, H, false));
        const s = p.s * sz, f = Math.cos(p.fl), fx = Math.abs(f) < .16 ? (f < 0 ? -.16 : .16) : f;   // it turns over as it falls
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(fx, 1); ctx.globalAlpha = p.a * (fx < 0 ? .8 : 1);
        ctx.drawImage(SP[p.kind][p.k], -s * 1.25, -s * 1.25, s * 2.5, s * 2.5); ctx.restore();
      }
      // sparks: a few slow, warm points drifting up out of the grass
      const wantS = Math.round((W >= 900 ? 16 : 8) * amt); while (sparks.length < wantS) sparks.push({ x: Math.random() * W, y: H * (.55 + Math.random() * .45), vy: .1 + Math.random() * .22, ph: Math.random() * 6.28, s: .8 + Math.random() * 1.3 }); if (sparks.length > wantS) sparks.length = wantS;
      if (!st.fallColor) for (const p of sparks) { p.y -= p.vy * dt * sp; p.x -= (wind * .35 + Math.sin(t * .01 + p.ph) * .25) * dt * sp; if (p.y < H * .3 || p.x < -10) { p.x = Math.random() * W * 1.05; p.y = H * (.82 + Math.random() * .2); }
        const a = (.35 + .45 * Math.sin(t * .03 + p.ph)) * cl((p.y - H * .3) / (H * .2)); if (a > .03) { ctx.globalAlpha = a; ctx.drawImage(softLeaf, p.x - p.s * 5, p.y - p.s * 5, p.s * 10, p.s * 10); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = 'rgba(255,196,150,1)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * .7, 0, 6.2832); ctx.fill(); } }
      ctx.globalAlpha = 1;
    } else { leaves = []; sparks = []; }
  }
  return { draw, reset(){ key = ''; }, check(){ chk = 1e9; }, blade: true, get sources(){ return sources.length; }, get leaves(){ return leaves.length; } };
})();
