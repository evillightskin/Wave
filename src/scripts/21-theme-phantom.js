/* ----- Phantom: black and white. Smoke that turns slowly in the dark, thicker towards the edges so the middle stays calm.
   Worked out small and stretched (smoke is soft anyway), a few times a second: it costs next to nothing. ----- */
const Phantom = (() => {
  const { hex, mix, can, fbm, secs } = TH58;
  let key = '', low = null, lg = null, img = null, mask = null, t = 0, acc = 99, GW = 0, GH = 0, base = [7, 7, 8], ink = [255, 255, 255];
  const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  function build(W, H, st){
    GW = W >= H ? 240 : 132; GH = Math.max(60, Math.round(GW * H / W)); low = can(GW, GH); lg = low.getContext('2d'); img = lg.createImageData(GW, GH);
    base = hex(st.bgColor, 0x070708); ink = mix(hex(st.accent, 0xffffff), [255, 255, 255], .3);
    mask = new Float32Array(GW * GH); const wide = W >= H;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const nx = x / GW, ny = y / GH;
      const d = Math.hypot((nx - (wide ? .4 : .5)) * (wide ? 1.3 : 1.1), (ny - .52) * (wide ? 1.55 : 1.05));   // far from the calm middle
      mask[y * GW + x] = .1 + .9 * ss(.2, .72, d) + (wide ? .35 * ss(.55, 1, nx) * ss(.5, 0, ny) : 0); }
    acc = 99;
  }
  function paint(){
    const d = img.data, s = 2.7, ar = GW / GH, b0 = base[0], b1 = base[1], b2 = base[2], k0 = ink[0] - b0, k1 = ink[1] - b1, k2 = ink[2] - b2;
    for (let y = 0, i = 0, p = 0; y < GH; y++) { const v = y / GH * s;
      for (let x = 0; x < GW; x++, i++, p += 4) { const u = x / GW * s * ar;
        const qx = fbm(u + t * .028, v + t * .011, 2), qy = fbm(u + 5.2 - t * .019, v + 1.3 + t * .024, 2);
        let n = fbm(u + 2.4 * qx + t * .018, v + 2.4 * qy - t * .014, 4);
        n = (n - .33) / .46; n = n <= 0 ? 0 : Math.pow(n, 1.6);
        const r = 1 - Math.abs(2 * fbm(u * 1.9 + 3.1 * qy, v * 1.9 + 3.1 * qx, 2) - 1);   // thin bright threads inside the cloud
        let a = n * (.5 + .75 * r * r) * mask[i]; if (a > 1) a = 1; a *= .74;
        d[p] = b0 + k0 * a; d[p + 1] = b1 + k1 * a; d[p + 2] = b2 + k2 * a; d[p + 3] = 255; } }
    lg.putImageData(img, 0, 0);
  }
  function draw(ctx, W, H, dt, st, on){
    if (!on) return;
    const k = W + 'x' + H + '|' + st.bgColor + '|' + st.accent; if (k !== key) { key = k; build(W, H, st); }
    t += secs(dt, st); acc += dt;
    if (acc >= 4) { acc = 0; paint(); }   // (about 15 times a second)
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(low, 0, 0, W, H);
    const v = TH58.veil(.3); if (v) { ctx.fillStyle = `rgba(${base[0]},${base[1]},${base[2]},${v})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  return { draw, reset(){ key = ''; } };
})();
/* Phantom's Home: the greeting with the queue as a small card beside it; your playlists as a two-column list next to Jump back in's big covers; Wave picks as a row of wide pictures */
function phantomRows(){
  const pls = sortedPls(), jb = jumpBack().slice(0, 12), picks = wavePicks();
  const pl = p => `<div class="ph-pl" data-gopen="${p.id}" role="button" tabindex="0">${plIcon(p, 'ph-img')}<span class="meta"><b>${esc(p.name)}</b><small>${plural(TH58.count(p), 'song')}</small></span></div>`;
  return `<div class="ph-top"><div class="g-row ph-pls"><div class="g-row-h"><h2>Your playlists</h2></div><div class="ph-grid">${pls.slice(0, 5).map(pl).join('')}<div class="ph-pl ph-new" data-gnew role="button" tabindex="0"><div class="ph-img">${ic('plus', 30)}</div><span class="meta"><b>New playlist</b><small>${pls.length > 5 ? `${pls.length - 5} more in Playlists` : 'Make one'}</small></span></div></div></div>
      <div class="g-row ph-jb"><div class="g-row-h"><h2>Jump back in</h2></div>${jb.length ? `<div class="s-scroll ph-covers" data-drag>${jb.map(e => TH58.songTile(e.id, 'data-sjump', 'ph-song')).join('')}</div>` : '<p class="s-empty">Songs you play show up here.</p>'}</div></div>
    <div class="g-row ph-pk"><div class="g-row-h"><h2>Wave picks</h2></div>${picks.length ? `<div class="s-scroll ph-wide" data-drag>${picks.map(id => TH58.songTile(id, 'data-spick', 'ph-card')).join('')}</div>` : '<p class="s-empty">Add a few songs and Wave picks 5 for you every day, from all your playlists.</p>'}</div>`;
}
