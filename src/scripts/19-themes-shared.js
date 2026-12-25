/*THEMES58-JS*/
/* ===== Opal, Phantom and Cosmic (build 58): three themes with their own Home, lettering and painted, moving backgrounds.
   Nothing is downloaded and nothing is copied from a picture: every background is drawn here by Wave. ===== */
const TH58 = (() => {
  const hex = (h, d) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); const n = m ? parseInt(m[1], 16) : d; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, k) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const can = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return c; };
  const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // smooth value noise on a 256 lattice (the same clouds every time)
  const P = new Uint8Array(512), V = new Float32Array(256); { const r = rng(7781); for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r(); } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; } for (let i = 0; i < 256; i++) P[256 + i] = P[i]; }
  const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), X = xi & 255, Y = yi & 255;
    const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]], c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y, o) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= .5; } return s / (1 - Math.pow(.5, o)); };
  // seconds that pass in one frame step (dt is in 60ths of a second); slower with Reduce motion
  const secs = (dt, st) => Math.min(.1, dt / 60) * (st && st.reduceMotion ? .25 : 1);
  // the Home rows these themes share the pieces of
  const count = p => p.songs.filter(mediaById).length;
  const songTile = (id, attr, cls) => { const m = mediaById(id); return m ? `<div class="${cls}" ${attr}="${id}" role="button" tabindex="0">${songIcon(m, 't-cov')}<b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>` : ''; };
  // how much a painted scene steps back (0…1) on a narrow screen, where words sit right on it. It is the same on every page and however far the page is scrolled:
  // the background never changes brightness as you move about (until build 60 it went darker when Home was scrolled and on the other pages). Not at all on the cleared screen.
  let veilNow = 0;
  const veil = narrow => { let want = 0; try { if (!document.documentElement.classList.contains('hud-off') && innerWidth < 900) want = narrow; } catch (e) {} veilNow += (want - veilNow) * .14; return veilNow < .004 ? 0 : veilNow; };
  return { hex, mix, css, can, rng, noise, fbm, secs, count, songTile, veil };
})();
