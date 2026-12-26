/* ----- Wave Recap: your listening, told as a short story (for now only on the owner's account, to try it out) ----- */
const Recap = (() => {
  let at = 0, slides = [], timer = 0, prev = null, prevId = '', fadeT = 0, progT = 0, wasPlaying = false, D = null, hold = false, curPid = '';
  const can = () => !DEMO && !!S.user;   // (build 51: everyone has it)
  const nf = n => Math.round(n).toLocaleString();
  const mName = (y, m, long) => new Date(y, m, 1).toLocaleDateString(undefined, long === false ? { month: 'long' } : { month: 'long', year: 'numeric' });
  // What there is to see today: the month that just ended (a new one on the 1st of every month) and the year that just
  // ended (a new one on New Year's Day). The two "so far" ones are an early look at the ones still being written.
  function periods(now){
    now = now || new Date(); const y = now.getFullYear(), m = now.getMonth(), pm = new Date(y, m - 1, 1), nx = new Date(y, m + 1, 1);
    return [
      { id: 'month', kind: 'month', y: pm.getFullYear(), m: pm.getMonth(), label: mName(pm.getFullYear(), pm.getMonth()), title: 'Your month', next: `The next one arrives on ${nx.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}` },
      { id: 'year', kind: 'year', y: y - 1, label: String(y - 1), title: 'Your year', next: `Your ${y} Recap arrives on New Year’s Day` },
      // an early look opens only when the day is near: the last week of the month, and from the middle of December
      { id: 'month-now', kind: 'month', y, m, label: mName(y, m, false) + ' so far', title: 'Early look: this month', early: true, open: nx - now <= 7 * 864e5, opens: new Date(nx - 7 * 864e5) },
      { id: 'year-now', kind: 'year', y, label: y + ' so far', title: 'Early look: this year', early: true, open: m === 11 && now.getDate() >= 15, opens: new Date(y, 11, 15) }];
  }
  const period = (id, now) => periods(now).find(p => p.id === id) || periods(now)[3];
  function data(id, now){
    const P = typeof id === 'object' && id ? id : period(id || 'year-now', now), days = Stats.data?.days || {}, pre = P.kind === 'month' ? `${P.y}-${String(P.m + 1).padStart(2, '0')}-` : `${P.y}-`;
    const keys = Object.keys(days).filter(k => k.startsWith(pre)).sort();
    const t = { id: P.id, kind: P.kind, label: P.label, listen: 0, plays: 0, songs: {}, artists: {}, pls: {}, h: new Array(24).fill(0), wd: new Array(7).fill(0), active: 0, best: null, streak: 0, days: keys.length }; let run = 0, last = null;
    for (const k of keys) { const d = days[k]; t.listen += d.listen || 0; t.plays += d.plays || 0; const dt = new Date(k + 'T12:00:00'); if ((d.listen || 0) > 0) { t.active++; t.wd[dt.getDay()] += d.listen; run = last && Math.round((dt - last) / 864e5) === 1 ? run + 1 : 1; last = dt; if (run > t.streak) t.streak = run; if (!t.best || d.listen > t.best.s) t.best = { k, s: d.listen }; }
      if (d.h) d.h.forEach((v, i) => t.h[i] += v || 0);
      for (const [sid, s] of Object.entries(d.songs || {})) { const x = t.songs[sid] ||= { id: sid, s: 0, p: 0 }; x.s += s.s || 0; x.p += +s.p || 0; x.t = s.t || x.t; x.a = s.a || x.a; }
      for (const [a, s] of Object.entries(d.artists || {})) t.artists[a] = (t.artists[a] || 0) + s;
      for (const [pid, s] of Object.entries(d.pls || {})) { const x = t.pls[pid] ||= { s: 0 }; x.s += s.s || 0; x.n = s.n || x.n; } }
    const ranked = Object.values(t.songs).filter(x => x.p > 0 || x.s > 30).sort((a, b) => b.p - a.p || b.s - a.s).map(x => ({ ...x, m: mediaById(x.id) || null }));
    t.top = ranked.slice(0, 5); t.favs = ranked.filter(x => x.m && x.m.fav).slice(0, 5); t.nFav = S.media.filter(m => m.fav).length;
    t.topArtists = Object.entries(t.artists).filter(x => x[0] && !/^unknown/i.test(x[0])).sort((a, b) => b[1] - a[1]).slice(0, 5);
    t.topPl = Object.values(t.pls).filter(x => x.n).sort((a, b) => b.s - a.s)[0] || null; t.nSongs = Object.keys(t.songs).length; t.nArtists = Object.keys(t.artists).length;
    t.peak = t.h.some(v => v > 0) ? t.h.indexOf(Math.max(...t.h)) : null; t.topDay = t.wd.some(v => v > 0) ? t.wd.indexOf(Math.max(...t.wd)) : null; t.avg = t.active ? t.listen / t.active : 0;
    t.ok = t.listen >= 120 && t.top.length > 0; return t;
  }
  const hourName = h => h == null ? '' : h < 5 ? 'a night owl' : h < 12 ? 'a morning listener' : h < 17 ? 'an afternoon listener' : h < 22 ? 'an evening listener' : 'a night owl';
  const hh = h => { const d = new Date(); d.setHours(h, 0, 0, 0); return d.toLocaleTimeString(undefined, { hour: 'numeric', hour12: !S.settings.clock24 }); };
  const dayName = i => new Date(2024, 0, 7 + i).toLocaleDateString(undefined, { weekday: 'long' });
  const cover = (x, cls, extra) => x && x.m && x.m.icon ? `<span class="${cls}"><img src="${x.m.icon}" alt="">${extra || ''}</span>` : `<span class="${cls} plain">${esc(initial((x && (x.t || (x.m && x.m.title))) || '?'))}${extra || ''}</span>`;
  const name = x => esc((x.m && x.m.title) || x.t || 'A removed song'), by = x => esc((x.m && x.m.artist) || x.a || '');
  const GONE = 'No longer on Wave', sub = x => x.m ? `${by(x)} · ${plural(x.p, 'play')}` : `${GONE} · ${plural(x.p, 'play')}`;   // (a song whose file is not on this device any more)
  const playable = x => !!(x && x.m && x.m.blob instanceof Blob && x.m.kind !== 'video');
  const PL = `<span class="rc-pl" aria-hidden="true">${ic('play', 16)}</span>`;
  // a song you can tap: it plays a 30-second taste
  const row = (x, n, sub) => { const inner = `${n ? `<b>${n}</b>` : ''}${cover(x, 'rc-th')}<span><i>${name(x)}</i><em>${sub}</em></span>`; return playable(x) ? `<button type="button" class="rc-row" data-rc-song="${x.id}" aria-label="Play 30 seconds of ${name(x)}">${inner}${PL}</button>` : `<div class="rc-row">${inner}</div>`; };
  const BG = [['var(--accent)', 'var(--accent2)', '#05060c', 'rings'], ['#ff4d8d', '#ff9a3c', '#1a0612', 'bars'], ['#19d3c5', '#2a6bff', '#04121c', 'disc'], ['#a259ff', '#ff5ec4', '#10061f', 'grid'], ['#3ddc84', '#0fb5ba', '#03140f', 'rays'], ['#ff8a3c', '#ff3b5c', '#1a0a04', 'dots'], ['#ff5c7a', '#ffb86b', '#1c0610', 'waves'], ['#ffd166', '#7b5cff', '#0b0a1c', 'rings']];
  function build(pid){
    D = data(pid); const mins = D.listen / 60, s = [], acc = curAcc() || {}, who = acc.name || 'you', month = D.kind === 'month';
    if (!D.ok) return [{ bg: 0, html: `<div class="rc-c"><small>Wave Recap · ${esc(D.label)}</small><h1>Not much to tell yet</h1><p>Wave counts what you listen to on this device, and your Recap is built from that. There wasn’t enough listening in ${esc(D.label.replace(' so far', ''))} to make one.</p></div>` }];
    s.push({ bg: 0, html: `<div class="rc-c"><small>Wave Recap · ${esc(D.label)}</small><h1>Your ${month ? 'month' : 'year'} in music, <em>${esc(who)}</em>.</h1><p>Here’s what you’ve been listening to.</p></div>` });
    s.push({ bg: 1, html: `<div class="rc-c"><small>You listened for</small><h1 class="rc-big"><b data-count="${Math.round(mins)}">0</b> minutes</h1><p>That’s ${mins >= 120 ? nf(mins / 60) + ' hours' : nf(mins) + ' minutes'} of music over ${plural(D.active, 'day')} — ${nf(D.plays)} plays, ${plural(D.nSongs, 'different song')}${D.nArtists > 1 ? ', ' + plural(D.nArtists, 'artist') : ''}.</p></div>` });
    const top = D.top[0];
    s.push({ bg: 2, song: top, html: `<div class="rc-c rc-mid"><small>Your most played song</small>${playable(top) ? `<button type="button" class="rc-hero" data-rc-song="${top.id}" aria-label="Play 30 seconds of ${name(top)}">${cover(top, 'rc-cover', PL)}</button>` : cover(top, 'rc-cover')}<h2>${name(top)}</h2><p class="rc-by">${by(top)}</p><p>${plural(top.p, 'play')} · ${nf(top.s / 60)} minutes together</p>${top.m ? '' : `<p class="rc-gone">${GONE}</p>`}</div>` });
    if (D.top.length > 1) s.push({ bg: 3, html: `<div class="rc-c"><small>The runners-up</small><div class="rc-list">${D.top.slice(1).map((x, i) => row(x, i + 2, sub(x))).join('')}</div></div>` });
    if (D.topArtists.length) s.push({ bg: 4, song: D.top.find(x => (x.a || (x.m && x.m.artist)) === D.topArtists[0][0]) || null, html: `<div class="rc-c rc-mid"><small>Your top artist${D.topArtists.length > 1 ? 's' : ''}</small><h2>${esc(D.topArtists[0][0])}</h2><p class="rc-by">${nf(D.topArtists[0][1] / 60)} minutes</p>${D.topArtists.length > 1 ? `<div class="rc-list">${D.topArtists.slice(1).map((a, i) => `<div class="rc-row"><b>${i + 2}</b><span><i>${esc(a[0])}</i><em>${nf(a[1] / 60)} minutes</em></span></div>`).join('')}</div>` : ''}</div>` });
    const bits = []; if (D.peak != null) bits.push(`You’re <b>${hourName(D.peak)}</b> — most of your listening happens around ${hh(D.peak)}.`); if (D.streak > 1) bits.push(`Your longest run was <b>${D.streak} days in a row</b>.`); if (D.best) bits.push(`Your biggest day was <b>${new Date(D.best.k + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</b>: ${nf(D.best.s / 60)} minutes.`); if (D.topPl) bits.push(`The playlist you lived in: <b>${esc(D.topPl.n)}</b>.`); if (D.topDay != null && D.active > 3) bits.push(`<b>${dayName(D.topDay)}s</b> are your music days.`);
    if (bits.length) s.push({ bg: 5, html: `<div class="rc-c"><small>How you listen</small>${bits.slice(0, 4).map(b => `<p class="rc-fact">${b}</p>`).join('')}</div>` });
    if (D.favs.length) s.push({ bg: 6, html: `<div class="rc-c"><small>Songs you gave a heart</small><div class="rc-list">${D.favs.map((x, i) => row(x, i + 1, sub(x))).join('')}</div><p class="rc-tip">${plural(D.nFav, 'favorite')} in your library.</p></div>` });
    const mx = Math.max(1, ...D.h), av = acc.avatar ? `<img src="${esc(acc.avatar)}" alt="">` : esc(initial(who)), user = Online.acc && Online.acc.username ? '@' + Online.acc.username : '';
    const stat = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
    s.push({ bg: 7, last: true, html: `<div class="rc-c rc-final"><div class="rc-me"><span class="rc-av">${av}</span><span><b>${esc(who)}</b><span>${esc(user)}${user ? ' · ' : ''}Wave Recap · ${esc(D.label)}</span></span></div>
      <div class="rc-stats" id="rcCard">${stat(nf(mins), 'minutes listened')}${stat(nf(D.plays), 'plays')}${stat(nf(D.nSongs), 'different songs')}${stat(nf(D.nArtists), 'artists')}${stat(D.active, 'days with music')}${stat(D.streak, D.streak === 1 ? 'day in a row' : 'days in a row')}${stat(nf(D.avg / 60), 'minutes a day')}${stat(D.peak != null ? hh(D.peak) : '–', 'your hour')}${stat(D.nFav, 'favorites')}</div>
      <div class="rc-hours" aria-label="When you listen, hour by hour">${D.h.map((v, i) => `<i class="${i === D.peak ? 'pk' : ''}" style="height:${Math.max(4, v / mx * 100)}%"></i>`).join('')}</div><div class="rc-hl"><span>${hh(0)}</span><span>${hh(6)}</span><span>${hh(12)}</span><span>${hh(18)}</span><span>${hh(23)}</span></div>
      <div class="rc-cols"><div><h5>Top songs</h5><ol>${D.top.map(x => `<li>${name(x)}</li>`).join('')}</ol></div><div><h5>${D.topArtists.length ? 'Top artists' : 'Top playlist'}</h5><ol>${D.topArtists.length ? D.topArtists.map(a => `<li>${esc(a[0])}</li>`).join('') : `<li>${esc(D.topPl ? D.topPl.n : '–')}</li>`}</ol></div></div>
      ${D.favs.length ? `<div class="rc-cols" style="grid-template-columns:1fr"><div><h5>Your favorites this ${month ? 'month' : 'year'}</h5><ol>${D.favs.map(x => `<li>${name(x)} <span style="opacity:.65">· ${by(x)}</span></li>`).join('')}</ol></div></div>` : ''}
      ${D.best ? `<p class="rc-tip" style="margin:0 0 4px">Biggest day: ${new Date(D.best.k + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} (${nf(D.best.s / 60)} min)${D.topPl ? ` · Most played playlist: ${esc(D.topPl.n)}` : ''}</p>` : ''}
      <div class="rc-end">${window.WaveAndroid ? '' : `<button class="btn sm ghost" data-rc="save">${ic('download', 15)}Save as a picture</button>`}<button class="btn sm primary" data-rc="close">Done</button></div></div>` });
    return s;
  }
  function mark(){ const el = $('#recap'); if (!el) return; el.querySelectorAll('[data-rc-song]').forEach(b => { const on = !!prev && b.dataset.rcSong === prevId; b.classList.toggle('on', on); const p = b.querySelector('.rc-pl'); if (p) p.innerHTML = ic(on ? 'pause' : 'play', b.classList.contains('rc-hero') ? 20 : 16); if (!on && p) p.style.removeProperty('--pp'); }); }
  function stopPrev(){ clearInterval(fadeT); clearInterval(progT); const a = prev; prev = null; prevId = ''; mark(); if (!a) return; let v = a.volume; const t = setInterval(() => { v -= .08; if (v <= 0) { clearInterval(t); try { a.pause(); URL.revokeObjectURL(a.src); } catch (e) {} } else a.volume = v; }, 40); }
  // 30 seconds of a song, from a little way in (its own small player: your queue and your stats are left alone)
  function preview(x, byHand){
    stopPrev(); if (!playable(x)) return false;
    try { const a = new Audio(URL.createObjectURL(x.m.blob)); a.volume = 0; prev = a; prevId = x.id; const vol = Math.min(1, (S.settings.volume || 100) / 100) * .8, t0 = Date.now(), LEN = 30;
      a.addEventListener('loadedmetadata', () => { try { const d = a.duration || x.m.duration || 0; a.currentTime = d > 50 ? Math.min(d * .32, d - LEN - 2) : 0; } catch (e) {} });
      a.play().then(() => { let v = 0; fadeT = setInterval(() => { if (prev !== a) return clearInterval(fadeT); v = Math.min(vol, v + vol / 14); a.volume = v; if (v >= vol) clearInterval(fadeT); }, 50); }).catch(() => {});
      progT = setInterval(() => { if (prev !== a) return clearInterval(progT); const p = (Date.now() - t0) / 1000 / LEN; document.querySelectorAll('#recap [data-rc-song].on .rc-pl').forEach(e => e.style.setProperty('--pp', Math.min(100, p * 100).toFixed(1)));
        if (p >= 1 || a.ended) { stopPrev(); if (byHand) resume(); } }, 200);
      mark(); return true;
    } catch (e) { return false; }
  }
  function resume(){ hold = false; const el = $('#recap'); if (el) el.classList.remove('hold'); const s = slides[at]; clearTimeout(timer); if (s && !s.last && slides.length > 1) timer = setTimeout(() => { if (!hold) show(at + 1); }, 5000); }
  function tapSong(id){ const x = [...(D ? D.top : []), ...(D ? D.favs : [])].find(q => q.id === id); if (!x) return;
    if (prev && prevId === id) { stopPrev(); resume(); return; }
    if (preview(x, true)) { hold = true; clearTimeout(timer); const el = $('#recap'); if (el) el.classList.add('hold'); } }
  function paintBg(s){ const el = $('#recap'); if (!el) return; const b = BG[(s.bg || 0) % BG.length], old = el.querySelectorAll('.rc-bg'), n = document.createElement('div'); n.className = 'rc-bg out'; n.dataset.bg = String(s.bg || 0);
    n.style.cssText = `--b1:${b[0]};--b2:${b[1]};background:${b[2]};animation:none`; n.innerHTML = `<div class="rc-pat ${b[3]}"></div><div class="rc-shade"></div>`; el.insertBefore(n, el.firstChild ? el.querySelector('.rc-bars') : null); void n.offsetWidth; n.classList.remove('out');
    old.forEach(o => { o.classList.add('out'); setTimeout(() => o.remove(), 750); }); }
  function show(i){
    const el = $('#recap'); if (!el) return; at = Math.max(0, Math.min(slides.length - 1, i)); const s = slides[at]; hold = false; el.classList.remove('hold');
    el.querySelector('.rc-bars').innerHTML = slides.map((_, k) => `<i class="${k < at ? 'done' : k === at ? 'on' : ''}"><u></u></i>`).join('');
    paintBg(s); const stage = el.querySelector('.rc-stage'); stage.innerHTML = s.html; stage.classList.remove('in'); void stage.offsetWidth; stage.classList.add('in');
    const c = stage.querySelector('[data-count]'); if (c) { const to = +c.dataset.count, t0 = performance.now(); const step = now => { if (!c.isConnected) return; const p = Math.min(1, (now - t0) / 1400), e = 1 - Math.pow(1 - p, 3); c.textContent = nf(to * e); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    preview(s.song, false); clearTimeout(timer); if (!s.last && slides.length > 1) timer = setTimeout(() => { if (!hold) show(at + 1); }, 7500);
  }
  // which Recap? (the month, the year — and, for now, an early look at the ones still being written)
  function choose(){ open.force = false;
    if (!can() || !S.user) return false; const list = periods();
    openModal(`<h3>Wave Recap</h3><p class="m-note">Your listening as a story. A <b>monthly</b> Recap arrives on the 1st of every month, and the <b>yearly</b> one on New Year’s Day.</p>
      <div class="rc-pick">${list.map(p => { const soon = p.early && !p.open, ok = !soon && data(p).ok; return `<button type="button" class="rc-opt" data-rc-open="${p.id}" ${ok ? '' : 'disabled'}>${ic(p.kind === 'month' ? 'moon' : 'star', 22)}<span><b>${esc(p.early ? p.title : p.title + ' — ' + p.label)}</b><small>${soon ? 'Too early — opens ' + p.opens.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : ok ? (p.early ? esc(p.label) + ' · not finished yet' : 'Ready to watch') + (p.next && ok ? ' · ' + esc(p.next) : '') : p.early ? 'Not enough listening yet' : `Nothing to show for ${esc(p.label)} · ${esc(p.next)}`}</small></span></button>`; }).join('')}</div>
      <div class="m-row"><button class="btn ghost" data-m="close">Close</button></div>`);
    return true;
  }
  function open(pid){
    if (!can() || !S.user) return false; if (!pid) return choose(); if ($('#recap')) return true;
    { const P0 = period(pid); if (P0.early && !P0.open && !open.force) return choose(); }   // (too early for that one)
    curPid = period(pid).id; wasPlaying = Player.isPlaying(); if (wasPlaying) Player.pause(); try { closeModal(); Player.closeBig(); } catch (e) {}
    slides = build(curPid); const el = document.createElement('div'); el.id = 'recap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Wave Recap');
    el.innerHTML = `<div class="rc-bars"></div><button class="rc-x" data-rc="close" aria-label="Close">${ic('x', 18)}</button><button class="rc-nav l" data-rc="prev" aria-label="Back"></button><button class="rc-nav r" data-rc="next" aria-label="Next"></button><div class="rc-stage"></div>`;
    document.body.appendChild(el); document.documentElement.classList.add('recap-on'); requestAnimationFrame(() => el.classList.add('on')); show(0); return true;
  }
  function close(){ const el = $('#recap'); if (!el) return; clearTimeout(timer); stopPrev(); el.remove(); if (wasPlaying) { try { Player.play(); } catch (e) {} } wasPlaying = false; fresh(); }
  // back in the app: its background was resting under the Recap — it is painted again from nothing, so it can never come back blank or washed out
  function fresh(){ document.documentElement.classList.remove('recap-on'); try { Sak.reset(); Blood.reset(); Ocean.reset(); Opal.reset(); Phantom.reset(); Cosmic.reset(); Ink.reset(); } catch (e) {} try { BH.repaint(); } catch (e) {} try { applySettings(); } catch (e) {} }
  function savePicture(){
    if (!D) return; const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), cs = getComputedStyle(document.documentElement), acc = cs.getPropertyValue('--accent').trim() || '#5ee7ff', bg = S.settings.bgColor || '#05060c';
    let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, bg); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(W * .8, H * .12, 0, W * .8, H * .12, W); gr.addColorStop(0, acc); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = .45; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    const font = (px, w) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`, line = (txt, y, px, w, col, max = W - 160) => { g.font = font(px, w); g.fillStyle = col; let s = String(txt); while (g.measureText(s).width > max && s.length > 4) s = s.slice(0, -2); if (s !== String(txt)) s += '…'; g.fillText(s, 80, y); };
    line('WAVE RECAP · ' + String(D.label).toUpperCase(), 120, 34, 700, acc); line((curAcc() || {}).name || '', 176, 40, 700, 'rgba(255,255,255,.85)'); line(nf(D.listen / 60), 370, 190, 800, '#fff'); line('minutes listened', 438, 46, 500, 'rgba(255,255,255,.75)');
    let y = 570; const top = D.top[0]; line('TOP SONG', y, 30, 700, acc); line((top.m && top.m.title) || top.t || '', y + 66, 60, 800, '#fff'); line((top.m && top.m.artist) || top.a || '', y + 120, 38, 500, 'rgba(255,255,255,.7)'); y += 220;
    if (D.topArtists.length) { line('TOP ARTIST', y, 30, 700, acc); line(D.topArtists[0][0], y + 66, 60, 800, '#fff'); y += 170; }
    if (D.top.length > 1) { line('ALSO ON REPEAT', y, 30, 700, acc); D.top.slice(1, 4).forEach((x, i) => line(`${i + 2}.  ${(x.m && x.m.title) || x.t || ''}`, y + 60 + i * 56, 40, 600, 'rgba(255,255,255,.9)')); }
    line(`${nf(D.plays)} plays · ${D.active} days · ${D.streak} in a row · made with Wave`, H - 80, 32, 500, 'rgba(255,255,255,.6)');
    c.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'Wave Recap.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Saved “Wave Recap.png”'); }, 'image/png');
  }
  document.addEventListener('click', e => { const t = e.target.closest ? e.target : null; if (!t) return; const o = t.closest('[data-rc-open]'); if (o) { if (!o.disabled) open(o.dataset.rcOpen); return; }
    if (!$('#recap')) return; const sg = t.closest('[data-rc-song]'); if (sg) { e.preventDefault(); tapSong(sg.dataset.rcSong); return; }
    const b = t.closest('[data-rc]'); if (!b) return; const a = b.dataset.rc; if (a === 'close') close(); else if (a === 'next') { at >= slides.length - 1 ? close() : show(at + 1); } else if (a === 'prev') show(at - 1); else if (a === 'save') savePicture(); });
  addEventListener('keydown', e => { if (!$('#recap')) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); at >= slides.length - 1 ? close() : show(at + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); show(at - 1); } else e.stopPropagation(); }, true);
  return { can, open, close, choose, data, periods, tapSong, force(pid){ open.force = true; try { return open(pid); } finally { open.force = false; } }, get at(){ return at; }, get n(){ return slides.length; }, get previewing(){ return !!prev; }, get previewId(){ return prevId; }, get holding(){ return hold; }, get pid(){ return curPid; }, get bg(){ const b = [...document.querySelectorAll('#recap .rc-bg:not(.out)')].pop(); return b ? +b.dataset.bg : -1; },
    entryHTML: () => can() ? `<button class="rc-entry glass" data-act="recap">${ic('chart', 20)}<span><b>Wave Recap</b><small>Your month and your year in music</small></span>${ic('fwd', 18)}</button>` : '' };
})();

