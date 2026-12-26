/* =====================================================================
   Black hole (background on every page)
   ===================================================================== */
const BH = (() => {
  let cv = $('#bh'), ctx = cv.getContext('2d');
  const QUALITY = { low: { disk: 450, star: .4, dpr: 1 }, medium: { disk: 1000, star: .7, dpr: 1.5 }, high: { disk: 1800, star: 1, dpr: 3 }, ultra: { disk: 3200, star: 1.4, dpr: 3 } };
  let W = 0, H = 0, stars = [], near = [], disk = [], last = 0, due = 0, frames = 0, drawn = 0, fpsT = 0, idleAt = performance.now(), built = '', clock = 0;
  const ptr = { x: .5, y: .5, tx: .5, ty: .5, moved: -1e9 }, pos = { cx: 0, cy: 0, R: 0, ready: false };
  const newP = () => ({ r: 1.6 + Math.pow(Math.random(), 1.6) * 3.6, a: Math.random() * 6.2832, s: .6 + Math.random() * .8, j: Math.random() });
  const fitTo = (arr, n, make) => { if (arr.length > n) arr.length = n; else while (arr.length < n) arr.push(make()); return arr; };
  function build(){
    const st = S.settings, q0 = QUALITY[st.quality] || QUALITY.high, q = /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? { disk: Math.min(q0.disk, 900), star: Math.min(q0.star, .7), dpr: 2 } : q0, dpr = Math.min(devicePixelRatio || 1, q.dpr);   // (a phone: a lighter one, so it never stutters)
    const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight, cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }   // (only when it really changed: setting the size again would wipe the picture for nothing)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); siteStill = '';
    const none = hasRows() ? 0 : 1;   // (Obsidian, Sakura, Blood Moon and Ocean have their own background: no black hole, nothing worked out for it)
    if (W && H && (w !== W || h !== H)) { const sx = w / W, sy = h / H; for (const p of stars) { p.x *= sx; p.y *= sy; } }
    W = w; H = h;
    fitTo(stars, none * Math.round(Math.min(600, W * H / 4000) * q.star * st.starDensity / 100), () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * .8 + .2, tw: Math.random() * 6.28, vy: (Math.random() - .5) * .06 }));
    fitTo(disk, none * Math.round(q.disk * (W < 600 ? .6 : 1)), newP);
    fitTo(near, none * Math.round(90 * q.star * st.starDensity / 100), () => ({ x: (Math.random() * 2 - 1) * 3.2, y: (Math.random() * 2 - 1) * 3.2, z: Math.random() * .8 + .2, tw: Math.random() * 6.28 }));
    built = st.quality + '|' + st.starDensity + '|' + none + '|' + W + 'x' + H;
  }
  function refresh(){ const st = S.settings; if (built !== st.quality + '|' + st.starDensity + '|' + (hasRows() ? 0 : 1) + '|' + (cv.clientWidth || innerWidth) + 'x' + (cv.clientHeight || innerHeight)) build(); }
  let dirty = true;   // (something emptied the picture — a resize, the window coming back — so draw once even while paused for idling)
  addEventListener('resize', () => { build(); dirty = true; });
  const again = () => { dirty = true; try { Sak.check(); Blood.check(); Ocean.check(); } catch (e) {} try { heal(); } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); }); addEventListener('focus', again); addEventListener('pageshow', again);
  /* The memory behind this picture can be taken away while Wave just sits there (the graphics part of the device restarts, the screen sleeps, a phone tidies up). The browser hands a new one back by itself — unless that event is cancelled. It WAS cancelled here, so the background stayed empty (white in Opal, black everywhere else) until Wave was restarted. Now it is left alone; everything that is painted once is painted again when the picture is back; and if it is not back after a few seconds, a brand-new canvas takes its place. */
  let lostAt = 0, heals = 0;
  const fresh = () => { try { build(); } catch (e) {} for (const f of [() => Obs.reset(), () => Sak.reset(), () => Blood.reset(), () => Ocean.reset(), () => Opal.reset(), () => Phantom.reset(), () => Cosmic.reset(), () => Ink.reset(), () => Fall.reset()]) { try { f(); } catch (e) {} } dirty = true; };
  const hook = c => { c.addEventListener('contextlost', () => { if (!lostAt) lostAt = performance.now(); }); c.addEventListener('contextrestored', () => { lostAt = 0; heals++; fresh(); setTimeout(fresh, 1500); }); };
  hook(cv);
  function heal(){ try { if (document.hidden) return; if (!ctx.isContextLost || !ctx.isContextLost()) { lostAt = 0; return; } const now = performance.now(); if (!lostAt) lostAt = now; if (now - lostAt < 4000) return;
    const nu = cv.cloneNode(false); cv.replaceWith(nu); cv = nu; ctx = cv.getContext('2d'); hook(cv); lostAt = 0; heals++; fresh(); setTimeout(fresh, 1500); } catch (e) {} }
  setInterval(heal, 2000);
  const wake = () => { idleAt = performance.now(); };
  addEventListener('pointermove', e => { ptr.tx = e.clientX / W; ptr.ty = e.clientY / H; ptr.moved = clock; wake(); }, { passive: true });
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  function target(){
    if (document.documentElement.classList.contains('hud-off') && !S.settings.reduceMotion) {   // everything hidden: the black hole drifts around and slowly breathes
      const t = performance.now() / 1000;
      return { cx: W * (.5 + .27 * Math.sin(t * .23) + .06 * Math.sin(t * .61)), cy: H * (.5 + .2 * Math.sin(t * .31 + 1.3) + .05 * Math.cos(t * .53)), R: Math.min(W, H) * (.1 + .02 * Math.sin(t * .17)) };
    }
    for (const [scr, spot] of [['#install', '#holeSpotI'], ['#auth', '#holeSpot']]) if ($(scr).classList.contains('on')) { let b = $(spot).getBoundingClientRect(); if (!b.width && scr === '#install') { const o = [...document.querySelectorAll('#install .hole')].find(h => h.getBoundingClientRect().width); if (o) b = o.getBoundingClientRect(); } if (!b.width) return { cx: W / 2, cy: -H * .35, R: pos.R || 40 }; return { cx: b.left + b.width / 2, cy: b.top + b.height / 2, R: b.width * .15, page: scr === '#install' }; }
    if ($('#tos').classList.contains('on')) return { cx: W / 2, cy: -H * .35, R: pos.R || 40 };   // the Terms card fills the screen: the hole slides away instead of sitting behind the glass as a smudge
    if ($('#app').classList.contains('on') && $('#page-cinema').classList.contains('on') && document.getElementById('cineVid')) return { cx: W / 2, cy: -H * .35, R: pos.R || 40 };   // watching a video: the hole stays out of the way
    if ($('#app').classList.contains('on')) { const m = $('#content').getBoundingClientRect(); return { cx: m.left + m.width * .5, cy: m.top + m.height * .5, R: Math.min(m.width, m.height) * .085 }; }
    return null;
  }
  // free-floating particles (shown with a custom background or when the black hole is off)
  function particles(SP){
    for (const s of stars) {
      s.x -= s.z * .25 * SP; s.y += s.vy * SP; if (s.x < 0) s.x += W; if (s.y < 0) s.y += H; if (s.y > H) s.y -= H;
      ctx.globalAlpha = (.35 + .65 * Math.abs(Math.sin(clock * .02 + s.tw))) * s.z;
      ctx.fillStyle = '#e4ecff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.z * 1.3, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawDisk(cx, cy, R, tilt, rot, front, spd, bright, cols){
    const cr = Math.cos(rot), sr = Math.sin(rot), unit = Math.max(.8, R / 34);
    for (const p of disk) {
      if (!front) p.a += .04 * spd * p.s / Math.pow(p.r, 1.5);
      const sn = Math.sin(p.a); if ((sn > 0) !== front) continue;
      const ex = Math.cos(p.a) * p.r * R, ey = sn * p.r * R * tilt;
      const heat = 1 - (p.r - 1.6) / 3.6, dop = .45 + .55 * Math.pow((1 - Math.cos(p.a)) / 2, 1.3);   // stronger Doppler beaming
      ctx.globalAlpha = Math.min(1, (.18 + .7 * heat) * dop * bright);
      ctx.fillStyle = cols[clamp(Math.round(heat * 15), 0, 15)];
      const sz = (.6 + 1.5 * heat) * unit;
      ctx.fillRect(cx + ex * cr - ey * sr - sz / 2, cy + ex * sr + ey * cr - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
  }
  // one image of a bent star: a dot, or an arc along the circle around the hole when it is stretched
  function lensImg(cx, cy, r, ux, uy, mu, tan, a, sz){
    if (mu <= .02) return;
    const al = Math.min(1, a * Math.min(2.4, .55 + .45 * Math.sqrt(mu))); if (al < .02) return;
    ctx.globalAlpha = al;
    const len = sz * (1 + Math.min(80, tan - 1) * 4);   // stretched along the circle around the hole (a little more than real life, so you can see it)
    if (len < sz * 1.6) { ctx.fillRect(cx + ux * r - sz / 2, cy + uy * r - sz / 2, sz, sz); return; }
    const ang = Math.atan2(uy, ux), h = Math.min(Math.PI * .92, len / r / 2);
    ctx.lineWidth = sz * .8; ctx.beginPath(); ctx.arc(cx, cy, r, ang - h, ang + h); ctx.stroke();
  }
  // gravitational lensing: the far side of the disk bends up over the top of the hole (and faintly under it)
  function lensed(cx, cy, R, rot, bright, cols, top){
    const cr = Math.cos(rot), sr = Math.sin(rot), unit = Math.max(.7, R / 40);
    for (const p of disk) {
      if (p.r > 3.6) continue;
      const sn = Math.sin(p.a), cs = Math.cos(p.a);
      if (top ? sn > 0 : sn < 0) continue;
      const L = R * (top ? 1.24 + (p.r - 1.6) * .28 : 1.1 + (p.r - 1.6) * .1);
      const ex = cs * L, ey = (top ? -1 : 1) * Math.abs(sn) * L * (top ? .98 : .9);
      const heat = 1 - (p.r - 1.6) / 2, dop = .45 + .55 * Math.pow((1 - cs) / 2, 1.3);
      ctx.globalAlpha = Math.min(1, (top ? .5 : .22) * heat * dop * bright * (1 - Math.pow(Math.abs(cs), 6)));
      ctx.fillStyle = cols[clamp(Math.round(heat * 15), 0, 15)];
      const sz = (.5 + 1.1 * heat) * unit;
      ctx.fillRect(cx + ex * cr - ey * sr - sz / 2, cy + ex * sr + ey * cr - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
  }
  let siteStill = '';
  function frame(now){
    requestAnimationFrame(frame);
    if (demoHidden) return;
    if (document.documentElement.classList.contains('recap-on')) return;   // (the Recap covers everything: the background rests under it)
    if (document.body.classList.contains('resting')) return;
    if (drawn > 2 && window.WaveBoot && WaveBoot.playing) return;   // (build 66: the start-up animation covers everything — the background rests under it instead of being drawn unseen)
    const st = S.settings;
    if (st.fps > 0) { const gap = 1000 / st.fps; if (now < due - 2) return; due = Math.max(due + gap, now - gap); } else due = now;   // (paced by a schedule, so 60 on a 144 screen is 60 and not 48)
    const dt = Math.min(3, (now - last) / 16.67 || 1); last = now;
    frames++; if (now - fpsT > 500) { if (st.showFps) $('#fps').textContent = Math.round(frames * 1000 / (now - fpsT)) + ' FPS'; frames = 0; fpsT = now; }
    if (st.pauseIdle && now - idleAt > 120000 && !document.documentElement.classList.contains('hud-off') && !dirty) return;
    dirty = false; drawn++;
    const tg = target();
    if (tg) { tg.R *= st.bhSize / 100;
      if (!pos.ready) { Object.assign(pos, tg); pos.ready = true; }
      const scrolled = tg.page && Math.abs(tg.cx - pos.cx) < 2 && Math.abs(tg.R - pos.R) < 2 && Math.abs(tg.cy - pos.cy) < H * .6;   // the website moved under it: stay glued to the page instead of trailing behind
      const k = st.reduceMotion || scrolled ? 1 : .12; pos.cx += (tg.cx - pos.cx) * k; pos.cy += (tg.cy - pos.cy) * k; pos.R += (tg.R - pos.R) * k; }
    // the website, with the black hole scrolled out of view: the stars are painted once and left alone, so nothing is redrawn while the page scrolls
    if (pos.ready && document.documentElement.classList.contains('siteon') && (pos.cy < -pos.R * 8 || pos.cy > H + pos.R * 8)) {
      const key = W + 'x' + H; if (siteStill === key) return; siteStill = key;
      ctx.clearRect(0, 0, W, H);
      if (st.stars) { ctx.fillStyle = '#cddcff'; for (const s of stars) { ctx.globalAlpha = .62 * s.z; ctx.fillRect(s.x, s.y, s.z * 1.7, s.z * 1.7); } ctx.globalAlpha = 1; }
      return;
    }
    siteStill = '';
    ctx.clearRect(0, 0, W, H);
    const SP = st.bhSpeed / 100 * (st.reduceMotion ? .3 : 1) * dt, bright = st.bhBright / 100;
    clock += dt;
    const bgOn = !!(PlBg.url || (st.bgImage && bgURL));
    if (bgOn) { ctx.fillStyle = isLight() ? opalWash(st) : `rgba(0,0,0,${st.bgDim / 100})`; ctx.fillRect(0, 0, W, H); }   /* (Opal is a light theme: its dark lettering needs the picture washed light, not darkened) */
    const site = document.documentElement.classList.contains('siteon');
    if (PlBg.url && !site) return;   // (a playlist's own picture: just the picture — nothing falling, no painted scene, no stars)
    if (isObs() && !site) { Obs.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }   // (Obsidian: your background colour, with soft snow — or your own falling effect)
    if (isSak() && !site) { Sak.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }   // (Sakura: the night garden — or your own picture — with blossom on the wind)
    if (isBlood() && !site) { Blood.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }
    if (isOcean() && !site) { Ocean.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }
    if (isOpal() && !site) { Opal.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }
    if (isPhantom() && !site) { Phantom.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }
    if (isCosmic() && !site) { Cosmic.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }
    if (isInk() && !site) { Ink.draw(ctx, W, H, dt, calmLook(st), !bgOn); Fall.draw(ctx, W, H, dt, st); return; }
    if (bgOn || !st.bhOn || !pos.ready) { if (st.particles) particles(SP); if (!site) Fall.draw(ctx, W, H, dt, st); return; }

    if (!st.bhInteractive || clock - ptr.moved > 180) { ptr.tx = .5 + .18 * Math.sin(clock * .004); ptr.ty = .5 + .14 * Math.cos(clock * .003); }
    ptr.x += (ptr.tx - ptr.x) * .04; ptr.y += (ptr.ty - ptr.y) * .04;
    const { cx, cy, R } = pos, tilt = .2 + (ptr.y - .5) * .26, rot = (ptr.x - .5) * .4 - .12;
    const c = hexRgb(st.bhColor), bl = st.oled ? 0 : lum(hexRgb(st.bgColor));
    const light = bl > .4, glowOp = light ? 'source-over' : 'lighter';
    const cols = light
      ? Array.from({ length: 16 }, (_, i) => { const h = i / 15, m = mix(mix(c, BLACK, .45), c, h); return `rgb(${m.r},${m.g},${m.b})`; })
      : Array.from({ length: 16 }, (_, i) => { const h = i / 15, m = mix(mix(BLACK, c, .5 + .5 * h), WHITE, h * h * .85); return `rgb(${m.r},${m.g},${m.b})`; });
    if (!st.noGlow) {
      const neb = ctx.createRadialGradient(cx, cy, R, cx, cy, light ? R * 6 : Math.max(W, H) * .75);
      neb.addColorStop(0, rgba(c, Math.min(1, (light ? .18 : st.oled ? .16 : .24) * bright))); neb.addColorStop(.3, rgba(light ? c : mix(c, BLACK, .4), (light ? .06 : .08) * bright)); neb.addColorStop(1, rgba(c, 0));
      ctx.globalCompositeOperation = glowOp; ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (st.stars && !light) {
      const E = R * 2.5, E2 = E * E, dim = clamp(1 - bl * 2, .25, 1);   // light bending: E is the "Einstein ring", where starlight from right behind the hole ends up
      ctx.fillStyle = ctx.strokeStyle = '#cddcff';
      // each star is seen twice: pushed out and stretched into an arc around the hole, and faintly on the other side.
      // Stars passing right behind the hole smear into rings around it.
      const one = (dx, dy, a, sz) => {
        if (!st.lensing) { ctx.globalAlpha = a; ctx.fillRect(cx + dx, cy + dy, sz, sz); return; }
        const b = Math.hypot(dx, dy) || .01, ux = dx / b, uy = dy / b, root = Math.sqrt(b * b + 4 * E2), u = b / E, mu = (u * u + 2) / (2 * u * Math.sqrt(u * u + 4));
        const r1 = (b + root) / 2, r2 = (root - b) / 2;
        lensImg(cx, cy, r1, ux, uy, mu + .5, r1 / b, a, sz);
        if (r2 > R * 1.1) lensImg(cx, cy, r2, -ux, -uy, mu - .5, r2 / b, a, sz);
      };
      for (const s of stars) {
        s.x -= s.z * .1 * SP; if (s.x < 0) s.x += W;
        let dx = s.x - cx, dy = s.y - cy;
        if (st.bhInteractive) { dx -= (ptr.x - .5) * 40 * s.z; dy -= (ptr.y - .5) * 40 * s.z; }
        one(dx, dy, (.3 + .7 * Math.abs(Math.sin(clock * .02 + s.tw))) * s.z * dim, s.z * 1.7);
      }
      if (st.lensing) for (const s of near) {   // a few more stars right behind the hole, so there is always something bending around it
        s.x -= s.z * .1 * SP / E; if (s.x < -3.2) s.x += 6.4;
        let dx = s.x * E, dy = s.y * E;
        if (st.bhInteractive) { dx -= (ptr.x - .5) * 40 * s.z; dy -= (ptr.y - .5) * 40 * s.z; }
        one(dx, dy, (.25 + .6 * Math.abs(Math.sin(clock * .02 + s.tw))) * s.z * dim, s.z * 1.6);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = glowOp;
    // soft continuous glow band under the particles
    if (!st.noGlow) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(1, tilt); const g = ctx.createRadialGradient(0, 0, R * 1.5, 0, 0, R * 5.2); g.addColorStop(0, rgba(mix(c, WHITE, .4), .22 * bright)); g.addColorStop(.35, rgba(c, .1 * bright)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 5.2, 0, 6.2832); ctx.fill(); ctx.restore(); }
    drawDisk(cx, cy, R, tilt, rot, false, SP, bright, cols);
    ctx.globalCompositeOperation = 'source-over';
    const eh = ctx.createRadialGradient(cx, cy, R * .6, cx, cy, R * 1.2);
    eh.addColorStop(0, '#000'); eh.addColorStop(.82, '#000'); eh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eh; ctx.beginPath(); ctx.arc(cx, cy, R * 1.2, 0, 6.2832); ctx.fill();
    ctx.globalCompositeOperation = glowOp;
    lensed(cx, cy, R, rot, bright, cols, true);
    lensed(cx, cy, R, rot, bright, cols, false);
    // photon ring: a thin bright circle and a softer one around it
    ctx.strokeStyle = rgba(light ? c : mix(c, WHITE, .6), Math.min(1, (light ? .9 : .75) * bright)); ctx.lineWidth = Math.max(1, R * .028);
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = rgba(c, Math.min(1, .18 * bright)); ctx.lineWidth = Math.max(2, R * .16);
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.1, 0, 6.2832); ctx.stroke();
    drawDisk(cx, cy, R, tilt, rot, true, 0, bright, cols);
    ctx.globalCompositeOperation = 'source-over';
    if (!document.documentElement.classList.contains('siteon')) Fall.draw(ctx, W, H, dt, st);
  }
  build(); requestAnimationFrame(frame);
  return { refresh, repaint(){ build(); dirty = true; idleAt = performance.now(); }, get sky(){ return { heals, lost: !!(ctx.isContextLost && ctx.isContextLost()), stars: stars.length, x: stars[0] ? stars[0].x : null, z: stars[0] ? stars[0].z : null, disk: disk.length, j: disk[0] ? disk[0].j : null, a: disk[0] ? disk[0].a : null, w: W, h: H, cx: pos.cx, cy: pos.cy, R: pos.R, frames, drawn, tx: ptr.tx }; } };   // (sky: for Wave's own checks)
})();

/* =====================================================================
   Usage numbers (time in the app, listening, per day)
   ===================================================================== */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const Stats = {
  data: null, dirty: false,
  load(){
    this.data = store.get('stats.' + S.user) || { days: {} };
    const cut = dayKey(new Date(Date.now() - 400 * 864e5));
    for (const k of Object.keys(this.data.days)) if (k < cut) delete this.data.days[k];
  },
  day(){ return this.data.days[dayKey()] ||= { app: 0, listen: 0, plays: 0, songs: {}, pls: {}, artists: {} }; },
  listen(m, src, secs){
    if (!this.data || !m) return; const d = this.day(); d.listen += secs; d.songs ||= {}; d.pls ||= {}; d.artists ||= {};
    const s = d.songs[m.id] ||= { s: 0, p: 0 }; s.s += secs; s.t = m.title; s.a = m.artist;
    if (src?.type === 'playlist') { const x = d.pls[src.id] ||= { s: 0 }; x.s += secs; const p = plById(src.id); if (p) x.n = p.name; }
    d.artists[m.artist] = (d.artists[m.artist] || 0) + secs; this.dirty = true;
  },
  play(m){ if (!this.data || !m) return; const d = this.day(); d.plays++; const s = d.songs[m.id] ||= { s: 0, p: 0 }; s.p++; s.t = m.title; s.a = m.artist; this.dirty = true; setTimeout(() => { try { renderMilestones(); } catch (e) {} }, 0); },
  app(secs){ if (!this.data) return; const d = this.day(); d.app += secs; (d.h ||= new Array(24).fill(0))[new Date().getHours()] += secs; this.dirty = true; },
  open(){ if (!this.data) return; const d = this.day(); d.opens = (d.opens || 0) + 1; this.dirty = true; },
  save(){ if (this.dirty && S.user && this.data) { store.set('stats.' + S.user, this.data); this.dirty = false; } }
};
setInterval(() => { if (S.user && document.visibilityState === 'visible') Stats.app(10); Stats.save(); }, 10000);
addEventListener('pagehide', () => Stats.save());
{ let hidT = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) hidT = Date.now(); else if (S.user && hidT && Date.now() - hidT > 60000) Stats.open(); }); }

/* The silent "keep awake" clip that earlier versions looped on iPhone is gone: the phone could show IT on the lock screen instead of the song
   (a one-second loop that said "playing"), and restarting it took the sound away from other apps. These are left as do-nothing stand-ins. */
const Keep = { start(){}, hold(){}, stop(){}, onBeat: null };

