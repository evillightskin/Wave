/* ----- Opal: mother-of-pearl. Soft bands of lilac, rose and sky that slide slowly over each other like light on silk.
   A light theme: dark lettering on a pale background. Your background colour and accents tint it. ----- */
const Opal = (() => {
  const { hex, mix, css, can, secs } = TH58;
  let key = '', low = null, lg = null, t = 0, blobs = [], bands = [];
  function build(W, H, st){
    const bg = hex(st.bgColor, 0xf1ecf7), a1 = hex(st.accent, 0x7a5fd6), a2 = hex(st.accent2, 0xe58fb5), sky = [150, 196, 246], white = [255, 255, 255];
    low = can(Math.ceil(W / 10), Math.ceil(H / 10)); lg = low.getContext('2d');
    const r = TH58.rng(4117);
    const cols = [mix(bg, a1, .42), mix(bg, a2, .46), mix(white, sky, .7), white, mix(bg, a1, .3), mix(white, a2, .42), mix(white, sky, .55), white, mix(bg, [255, 206, 178], .6), mix(bg, a1, .36)];
    blobs = cols.map((c, i) => ({ c, x: r(), y: r(), rx: .34 + r() * .3, ph: r() * 6.28, sp: .05 + r() * .06, ax: .12 + r() * .14, ay: .1 + r() * .12, a: i % 4 === 3 ? .8 : .62 }));
    bands = Array.from({ length: 13 }, (_, i) => ({ p: i / 13 + r() * .05, w: .03 + r() * .075, a: .16 + r() * .22, sp: .005 + r() * .009, c: i % 4 === 0 ? mix(white, a1, .3) : i % 4 === 1 ? white : i % 4 === 2 ? mix(white, sky, .45) : mix(white, a2, .3) }));
    Opal.base = bg;
  }
  function draw(ctx, W, H, dt, st, on){
    if (!on) return;
    const k = W + 'x' + H + '|' + st.bgColor + '|' + st.accent + '|' + st.accent2; if (k !== key) { key = k; build(W, H, st); }
    t += secs(dt, st);
    const w = low.width, h = low.height, bg = Opal.base;
    lg.globalCompositeOperation = 'source-over'; lg.fillStyle = css(bg); lg.fillRect(0, 0, w, h);
    for (const b of blobs) {   // soft pools of colour that wander
      const x = (b.x + Math.sin(t * b.sp + b.ph) * b.ax) * w, y = (b.y + Math.cos(t * b.sp * .8 + b.ph * 1.7) * b.ay) * h, R = b.rx * Math.max(w, h);
      const g = lg.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, css(b.c, b.a)); g.addColorStop(.55, css(b.c, b.a * .45)); g.addColorStop(1, css(b.c, 0)); lg.fillStyle = g; lg.fillRect(0, 0, w, h);
    }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = 1; ctx.drawImage(low, 0, 0, W, H);
    // the silk: long slanted bands of light, each sliding at its own pace
    const D = Math.hypot(W, H); ctx.translate(W / 2, H / 2); ctx.rotate(-.62);
    for (const b of bands) { const p = ((b.p + t * b.sp) % 1 + 1) % 1, y = (p - .5) * D * 1.25, hw = b.w * D;
      const g = ctx.createLinearGradient(0, y - hw, 0, y + hw); g.addColorStop(0, css(b.c, 0)); g.addColorStop(.42, css(b.c, b.a * .55)); g.addColorStop(.5, css(b.c, b.a)); g.addColorStop(.6, css(b.c, b.a * .35)); g.addColorStop(1, css(b.c, 0));
      ctx.fillStyle = g; ctx.fillRect(-D, y - hw, D * 2, hw * 2); }
    ctx.restore();
  }
  return { draw, reset(){ key = ''; } };
})();
/* Opal's Home: the greeting on the bare background, the queue strip, your playlists, then Jump back in as a list next to Wave picks as wide cards */
function opalRows(){
  const pls = sortedPls(), jb = jumpBack().slice(0, 4), picks = wavePicks();
  const pl = p => `<div class="op-pl" data-gopen="${p.id}" role="button" tabindex="0">${plIcon(p, 'op-img')}<b>${esc(p.name)}</b><small>${plural(TH58.count(p), 'song')}</small></div>`;
  const line = e => { const m = mediaById(e.id); return m ? `<div class="op-line" data-sjump="${m.id}" role="button" tabindex="0">${songIcon(m, 't-cov')}<span class="meta"><b>${esc(m.title)}</b><small>${esc(m.artist)}</small></span><time>${m.duration ? fmtTime(m.duration) : ''}</time></div>` : ''; };
  const card = id => { const m = mediaById(id); return m ? `<div class="op-card" data-spick="${id}" role="button" tabindex="0">${songIcon(m, 't-cov')}<b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>` : ''; };
  return `<div class="g-row op-row"><div class="g-row-h"><h2>Your playlists</h2></div>
      ${pls.length ? `<div class="s-scroll op-pls" data-drag>${pls.map(pl).join('')}</div>` : '<p class="s-empty">No playlists yet. Make one on the Playlists page and it shows up here.</p>'}</div>
    <div class="op-two"><div class="g-row op-jb"><div class="g-row-h"><h2>Jump back in</h2></div>${jb.length ? `<div class="op-list">${jb.map(line).join('')}</div>` : '<p class="s-empty">Songs you play show up here.</p>'}</div>
      <div class="g-row op-pk"><div class="g-row-h"><h2>Wave picks</h2></div>${picks.length ? `<div class="s-scroll op-cards" data-drag>${picks.map(card).join('')}</div>` : '<p class="s-empty">Add a few songs and Wave picks 5 for you every day, from all your playlists.</p>'}</div></div>`;
}
