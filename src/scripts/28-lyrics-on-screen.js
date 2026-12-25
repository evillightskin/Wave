/* =====================================================================
   Lyrics on screen: a song's words, with the line — and, when the lyrics carry a time for every word, the word — being
   sung lit up. Where the words come from: the song file itself; words you paste or import (plain, or timed "LRC"
   text); or a look-up in LRCLIB, an open lyrics database (Settings → Lyrics; on unless you switch it off — it sends
   the song's name, artist and length, nothing else). Words without times are spread over the song as a guess until you
   time them by tapping along. They show in the big player (the Lyrics button) and on the cleared screen (H) — there
   only while a song is actually playing. Timing is read every frame from the player's own clock, less the time the
   sound takes to reach the speakers, so the light moves with what you hear. The lit colour is your theme's accent,
   or one of your own.
   ===================================================================== */
const Lyr = (() => {
  const cache = new Map(), tried = new Set(), asked = new Set(), again = new Map(), MISS_V = 2;   // (again: song → the moment a look-up may be made again)
  let lastI = -2, lastId = '', lastShow = null, userScroll = 0, tap = null, raf = 0, live = [];
  const st = () => S.settings, isOn = () => st().lyrOn !== false && !DEMO, tabOn = () => isOn() && !!st().bigLyr;
  const stamp = t => { const m = Math.floor(t / 60), s = t - m * 60; return '[' + String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0') + ']'; };
  const secs = x => +x[1] * 60 + +x[2] + (x[3] ? parseFloat('0.' + x[3]) : 0);
  // words without times: spread over the song by how long each line is — a guess, and Wave says so
  function estimate(lines, dur){
    const d = Math.max(20, dur || 180), a = Math.min(14, d * .07), b = d * .96, w = lines.map(l => l.text ? 14 + l.text.length : 10), tot = w.reduce((x, y) => x + y, 0) || 1; let acc = 0;
    return lines.map((l, i) => { const t = a + (b - a) * acc / tot; acc += w[i]; return { t, text: l.text }; });
  }
  // a time for every word ("enhanced" LRC:  [00:12.00] <00:12.00> You <00:12.41> make <00:12.80> it …): only then can a word light up exactly
  function wordTimes(text){
    const out = new Map(); if (!/<\d{1,3}:\d{1,2}/.test(text || '')) return out;
    for (const raw of String(text).split('\n')) {
      const lt = /^\s*\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/.exec(raw); if (!lt) continue;
      const rest = raw.replace(/^(\s*\[[^\]]*\])+/, ''), ws = [], re = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>([^<]*)/g; let x;
      const pre = rest.split('<')[0]; if (pre.trim()) ws.push({ t: secs(lt), w: pre.trim() });
      while ((x = re.exec(rest))) { if (x[4].trim()) ws.push({ t: secs(x), w: x[4].trim() }); else if (ws.length) ws[ws.length - 1].end = secs(x); }
      if (ws.length > 1 && ws.every((w, i) => !i || w.t >= ws[i - 1].t)) out.set(Math.round(secs(lt) * 100), ws);
    }
    return out;
  }
  function shape(p, m, file, raw){
    if (!p) return null; if (!p.synced) return { lines: estimate(p.lines, m.duration), synced: false, file };
    const wt = raw ? wordTimes(raw) : new Map(), lines = p.lines.map(l => { const ws = wt.get(Math.round(l.t * 100)); return ws && ws.map(w => w.w).join(' ').replace(/\s+/g, ' ') === String(l.text).replace(/\s+/g, ' ').trim() ? { t: l.t, text: l.text, words: ws } : { t: l.t, text: l.text }; });
    return { lines, synced: true, file, words: lines.some(l => l.words) };
  }
  function get(m){
    if (!m) return null;
    if (cache.has(m.id)) { const r = cache.get(m.id); if (!r && again.has(m.id) && Date.now() >= again.get(m.id)) { again.delete(m.id); wantOnline(m); } return r; }   // (a look-up that could not be made, or that found nothing two days ago, is made again)
    let r = null; if (m.lyr && m.lyr.text) { try { r = shape(Lyrics.parseText(m.lyr.text), m, false, m.lyr.text); } catch (e) {} }
    cache.set(m.id, r);
    if (!r && !(m.lyr && m.lyr.off) && !tried.has(m.id)) { tried.add(m.id); fromFile(m); }
    return r;
  }
  async function fromFile(m){   // (the words that came inside the song file)
    try { if (!(m.blob instanceof Blob) || m.kind === 'video') return wantOnline(m); const p = await Lyrics.fromBlob(m.blob); if (!p) return wantOnline(m); if (cache.get(m.id)) return; cache.set(m.id, shape(p, m, true)); changed(m); } catch (e) { wantOnline(m); }
  }
  // the words as text you can edit (with their times, when they have real ones)
  function text(m){ if (m.lyr && m.lyr.text) return m.lyr.text; const r = get(m); return r ? r.lines.map(l => (r.synced ? stamp(l.t) + ' ' : '') + l.text).join('\n') : ''; }
  async function save(m, txt, src, extra){
    txt = String(txt || '').replace(/\r\n?/g, '\n').trim().slice(0, 60000);
    m.lyr = txt ? { text: txt, src: src || 'paste', ...(extra || {}) } : { text: '', off: true };   // ("off": you removed them — don't bring the file's own words, or the look-up's, straight back)
    delete m.lyrMiss; cache.delete(m.id); tried.add(m.id); try { await DB.put('media', m); } catch (e) {} changed(m);
  }
  function changed(m){ lastI = -2; lastId = ''; lastShow = null; const c = Player.cur(); if (c && m && c.id === m.id) { if ($('#big.open') && tabOn()) Player.openBig(); wake(); try { tick(now(), true); } catch (e) {} } }

  // ---- looking online (LRCLIB) ----
  // a song's name the way a lyrics database knows it: no file ending, no "(Official Video)", no "feat. …", no track number
  const tidy = s => String(s || '').replace(/\.(mp3|m4a|flac|ogg|opus|wav|aac|wma|webm|mp4)$/i, '').replace(/[\(\[][^\)\]]*\b(official|video|audio|lyrics?|lyric video|visuali[sz]er|remaster(ed)?|hd|hq|4k|explicit|clean|version|feat\.?|ft\.?|prod\.?|with)\b[^\)\]]*[\)\]]/ig, ' ').replace(/\s+(feat\.?|ft\.?|featuring)\s.+$/i, '').replace(/^\s*\d{1,3}\s*[-.)]\s+/, '').replace(/_+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  const norm = s => tidy(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
  function ident(m){
    let title = tidy(m.title), a0 = String(m.artist || '').trim(), artist = /^(unknown( artist)?|various( artists)?|<unknown>)?$/i.test(a0) ? '' : tidy(a0.split(/\s*[;,/]\s*|\s+(?:feat\.?|ft\.?|featuring|x|&)\s+/i)[0]);
    if (!artist && / - /.test(title)) { const k = title.indexOf(' - '); artist = title.slice(0, k).trim(); title = title.slice(k + 3).trim(); }   // ("Artist - Title" in the name)
    return { title, artist, dur: realDur(m) ? Math.round(realDur(m)) : 0, durX: realDur(m) };
  }
  // how long the file really is (the player knows, even when the file's own details did not say)
  function realDur(m){ let d = +m.duration || 0; try { const c = Player.cur(); if (c && c.id === m.id) { const p = Player.pos().d; if (p && isFinite(p)) d = p; } } catch (e) {} return d || 0; }
  async function online(m, strict){
    const id0 = ident(m); if (!id0.title) return false;
    const base = 'https://lrclib.net/api/', head = { headers: { 'Lrclib-Client': 'Wave (https://evillightskin.github.io/Wave/)' } };
    const timed = (url, o) => { const ac = typeof AbortController === 'function' ? new AbortController() : null, t = ac ? setTimeout(() => ac.abort(), 12000) : 0; return fetch(url, ac ? { ...(o || {}), signal: ac.signal } : o).finally(() => clearTimeout(t)); };
    const ask = async url => { try { return await timed(url, head); } catch (e) { if (e && e.name === 'AbortError') throw e; return await timed(url); } };
    const good = x => x && !x.instrumental && (x.syncedLyrics || x.plainLyrics);
    const near = (a, b) => !!a && !!b && (a === b || a.includes(b) || b.includes(a));
    // the ways this song may be known: as named; with artist and title the other way round; with the artist left out
    const ids = [id0]; if (id0.artist) { ids.push({ title: id0.artist, artist: id0.title, dur: id0.dur, durX: id0.durX, alt: true }); if (id0.dur) ids.push({ title: id0.title, artist: '', dur: id0.dur, durX: id0.durX, alt: true }); }
    try {
      let best = null, bestScore = -1e9, loose = null, far = null, plain = false;
      for (const id of ids) {
        const score = x => { const dd = id.dur && x.duration ? Math.abs(x.duration - (id.durX || id.dur)) : null, nt = norm(x.trackName), na = norm(x.artistName), t = norm(id.title), a = norm(id.artist);   // (of several versions of a song, the one closest in length to this file wins: that is the one whose timing fits)
          return (x.syncedLyrics ? 3 : 0) + (dd == null ? 0 : (dd < 1 ? 7 : dd < 2.5 ? 5 : dd < 6 ? 2 : dd > 12 ? -6 : 0) - Math.min(dd, 6) * .5) + (nt === t ? 3 : near(nt, t) ? 1 : -3) + (!a ? 0 : na === a ? 2 : near(na, a) ? 1 : -2) - (id.alt ? 1 : 0); };
        const sure = x => { const dd = id.dur && x.duration ? Math.abs(x.duration - id.dur) : null, nt = norm(x.trackName), t = norm(id.title), same = nt === t;
          if (id.alt) return dd != null && dd <= 3 && same && (!id.artist || near(norm(x.artistName), norm(id.artist)));   // (a guess at the name needs the length to agree, too)
          return dd != null ? dd <= 4 && (same || near(nt, t)) : same && !!id.artist && norm(x.artistName) === norm(id.artist); };
        const found = [];
        if (id.artist && !id.alt) { const q = new URLSearchParams({ track_name: id.title, artist_name: id.artist }); if (id.dur) q.set('duration', String(id.dur)); const r = await ask(base + 'get?' + q); if (r.ok) { const j = await r.json(); if (good(j)) found.push(j); } else if (r.status === 429) return null; }
        const tight = x => !!(id.dur && x.duration) && Math.abs(x.duration - (id.durX || id.dur)) < 1.2;   // (the database's first answer is only taken as it is when it is this file's length to about a second: otherwise the other versions are looked at too)
        if (!found.some(x => x.syncedLyrics && sure(x) && tight(x))) {
          const q = new URLSearchParams({ track_name: id.title }); if (id.artist) q.set('artist_name', id.artist); const r = await ask(base + 'search?' + q); if (r.ok) { const l = await r.json(); if (Array.isArray(l)) found.push(...l.filter(good)); } else if (r.status === 429) return null;
          if (!id.alt && !found.some(sure)) { const r2 = await ask(base + 'search?' + new URLSearchParams({ q: (id.artist + ' ' + id.title).trim() })); if (r2.ok) { const l = await r2.json(); if (Array.isArray(l)) found.push(...l.filter(good)); } }
        }
        const pick = found.filter(x => (!strict && !id.alt) || sure(x)).sort((x, y) => score(y) - score(x))[0];
        if (pick && score(pick) > bestScore) { best = pick; bestScore = score(pick); }
        if (best && sure(best)) break;   // (found it for certain: no need to try the other ways)
        // the same song by the same artist, only not this file's length (a video rip with an intro, another master): the closest one, when it is within 20 seconds
        if (!best && strict && !id.alt && id.artist && id.dur) { const t = norm(id.title), a = norm(id.artist);
          const near2 = found.filter(x => x.duration && norm(x.trackName) === t && near(norm(x.artistName), a) && Math.abs(x.duration - (id.durX || id.dur)) <= 20).sort((x, y) => (y.syncedLyrics ? 1 : 0) - (x.syncedLyrics ? 1 : 0) || Math.abs(x.duration - (id.durX || id.dur)) - Math.abs(y.duration - (id.durX || id.dur)))[0];
          if (near2) { loose = near2; }
          /* a music video is often cut differently from the song (a scene before it, an ending after it): the same song by the same artist is still its words — kept WITHOUT times, because times made for another cut would light up the wrong line */
          else if (m.kind === 'video') { const d = x => Math.abs((+x.duration || 0) - (id.durX || id.dur)), far2 = found.filter(x => norm(x.trackName) === t && near(norm(x.artistName), a)).sort((x, y) => d(x) - d(y))[0]; if (far2) far = far2; } }
      }
      if (!best && loose) best = loose;
      if (!best && far) { best = far; plain = true; }
      if (best && plain) return { text: String(best.plainLyrics || String(best.syncedLyrics).replace(/\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]\s?/g, '')), synced: false, plain: true, title: best.trackName || '', artist: best.artistName || '', dur: +best.duration || 0 };
      return best ? { text: String(best.syncedLyrics || best.plainLyrics), synced: !!best.syncedLyrics, title: best.trackName || '', artist: best.artistName || '', dur: +best.duration || 0 } : false;
    } catch (e) { return null; }   // (null: couldn't reach it)
  }
  // ---- making found words fit THIS file ----
  // where the sound starts in the file (seconds). Only looked at when the file is a little longer than the song the words were timed for.
  async function leadIn(m){
    try { if (!(m.blob instanceof Blob) || m.blob.size > (m.kind === 'video' && !window.WaveAndroid ? 160e6 : 60e6)) return null;   /* (a music video is a bigger file than a song) */
      const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new AC(1, 2, 11025), ab = await m.blob.arrayBuffer();
      const buf = await new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
      const sr = buf.sampleRate, n = Math.min(buf.length, Math.round(sr * 20)), chs = []; for (let c = 0; c < buf.numberOfChannels; c++) chs.push(buf.getChannelData(c));
      for (let i = 0; i < n; i++) for (const ch of chs) { const v = ch[i]; if (v > .012 || v < -.012) return i / sr; }
      return n / sr;
    } catch (e) { return null; }
  }
  // every time in the words moved later by s seconds
  const shiftLrc = (txt, s) => String(txt).replace(/([\[<])(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?([\]>])/g, (all, a, mm, ss, fr, b) => { const t = Math.max(0, +mm * 60 + +ss + (fr ? parseFloat('0.' + fr) : 0) + s), m2 = Math.floor(t / 60); return a + String(m2).padStart(2, '0') + ':' + (t - m2 * 60).toFixed(2).padStart(5, '0') + b; });
  // A file ripped from a video often starts with a second or two of silence that the album track does not have: the file is that much longer and its sound starts that much later.
  // When both are true, every line is moved later by that much — only then (extra length at the END of a file changes nothing, so nothing is moved).
  async function fitted(m, r){
    let text = r.text, shift = 0;
    try { const fd = realDur(m), dd = r.dur && fd ? fd - r.dur : 0; if (r.synced && dd >= .6 && dd <= 20) { const lead = await leadIn(m); if (lead != null && lead >= .5 && lead >= dd - .45) { shift = +Math.min(dd, lead).toFixed(2); text = shiftLrc(text, shift); } else if (lead != null && lead >= 1.2 && dd >= 1.2) { shift = +Math.min(dd, lead - .3).toFixed(2); text = shiftLrc(text, shift); } } } catch (e) {}
    return { text, shift };
  }
  async function keep(m, r){ const f = await fitted(m, r); await save(m, f.text, 'online', { v: 2, dur: r.dur || 0, shift: f.shift }); }
  // words found online before this check existed: looked up once more, so the better match (and the fit to this file) replaces them. Words you typed or timed yourself are never touched.
  function recheck(m){
    if (!m || !m.lyr || m.lyr.src !== 'online' || m.lyr.v === 2 || !st().lyrOnline || !isOn() || asked.has(m.id) || DEMO || navigator.onLine === false) return;
    const c = Player.cur(); if (!c || c.id !== m.id) return; asked.add(m.id);
    online(m, true).then(async r => { if (!m.lyr || m.lyr.src !== 'online' || m.lyr.v === 2) return; if (r === null) return;   // (couldn't reach it: tried again another day)
      if (r === false) { m.lyr.v = 2; try { await DB.put('media', m); } catch (e) {} return; }   // (nothing surer was found: what you have stays)
      await keep(m, r); });
  }
  // a song with no words: look once, quietly, and only keep an answer that is surely this song (same name, same length); a miss is remembered for two days
  function wantOnline(m){
    if (!m || !st().lyrOnline || !isOn() || asked.has(m.id) || cache.get(m.id) || (m.lyr && (m.lyr.off || m.lyr.text))) return;   /* (a music video is a song too: its words are looked up the same way) */
    if (m.lyrMiss && m.lyrMissV === MISS_V && Date.now() - m.lyrMiss < 2 * 864e5) { again.set(m.id, m.lyrMiss + 2 * 864e5); return; }   // (a miss made by an older, stricter look-up does not count)
    const c = Player.cur(); if (!c || c.id !== m.id) { again.set(m.id, Date.now() + 1500); return; }
    if (DEMO) return;
    if (navigator.onLine === false) { again.set(m.id, Date.now() + 60000); return; }   // (offline: nothing is asked — it is tried again while the song plays, once there is a connection)
    asked.add(m.id);
    online(m, true).then(async r => {
      if (r === false) { m.lyrMiss = Date.now(); m.lyrMissV = MISS_V; asked.delete(m.id); again.set(m.id, m.lyrMiss + 2 * 864e5); try { await DB.put('media', m); } catch (e) {} }   // (nothing found: asked again in two days, also if Wave stays open that long)
      else if (r === null) { asked.delete(m.id); again.set(m.id, Date.now() + 60000); }   // (couldn't reach it: tried again in a minute, while the song is on)
      else if (r && !cache.get(m.id) && !(m.lyr && m.lyr.text)) await keep(m, r); });
  }
  function renamed(m){ if (!m) return; asked.delete(m.id); if (m.lyrMiss) { delete m.lyrMiss; delete m.lyrMissV; } if (!cache.get(m.id)) again.set(m.id, 0); }   // (a new name or artist: worth asking again)

  // ---- drawing the lines ----
  const wordsHTML = l => l.words.map(w => `<span class="w">${esc(w.w)}</span>`).join(' ');
  const DOTS = '<span class="ly-dots"><i></i><i></i><i></i></span>';
  function linesHTML(r){ const first = r.lines.find(l => l.text), lead = r.synced && first && first.t > 4 ? `<p class="ly gap" data-ly="-1" aria-hidden="true">${DOTS}</p>` : '';
    return lead + r.lines.map((l, i) => l.text ? `<p class="ly${l.words ? ' wd' : ''}" data-ly="${i}">${l.words ? wordsHTML(l) : esc(l.text)}</p>${r.synced && longGap(r, i) ? `<p class="ly gap" data-ly="${i}.5" aria-hidden="true">${DOTS}</p>` : ''}` : `<p class="ly gap"${r.synced ? ` data-ly="${i}"` : ''} aria-hidden="true">${r.synced ? DOTS : ''}</p>`).join(''); }
  // nobody is singing (the start of the song, a break, a long stretch between two lines): how far through the wait we are, 0 to 1 — or null when someone is
  function waitAt(r, i, t){ if (!r || !r.synced) return null;
    if (i >= 0 && r.lines[i] && r.lines[i].text) { const g = longGap(r, i); return g && t >= g[0] ? Math.max(0, Math.min(1, (t - g[0]) / (g[1] - g[0]))) : null; }
    const s = i < 0 ? 0 : r.lines[i].t; let e = nextText(r, i); if (e == null) e = Player.pos().d || s + 8; if (i < 0 && e <= 4) return null; return e > s ? Math.max(0, Math.min(1, (t - s) / (e - s))) : 1; }
  function card(m){
    const r = get(m);
    const body = r ? `<div class="lyr-box" id="lyrBox">${linesHTML(r)}</div>${r.synced ? '' : `<p class="lyr-note">The timing is a guess. <button class="linkbtn" data-lyr="tap">Time it to the song</button> to make it exact.</p>`}`
      : `<div class="lyr-empty">${ic('lyr', 30)}<b>${m.lyrMiss ? 'Couldn’t find lyrics for this one' : 'No lyrics for this song yet'}</b><p>${m.lyrMiss ? `Wave looked for “${esc(m.title)}”${m.artist && !/^unknown/i.test(m.artist) ? ' by ' + esc(m.artist) : ''}. Try changing the song or artist name so it matches the real one, or add the lyrics yourself.` : 'Paste the words, import a file, or look them up.'}</p><div class="lyr-empty-btns"><button class="btn sm primary" data-lyr="edit">Add lyrics</button>${m.lyrMiss ? `<button class="btn sm ghost" data-pl-act="edit">Change the name</button>` : ''}<button class="btn sm ghost" data-lyr="web">${m.lyrMiss ? 'Look again' : 'Find online'}</button></div></div>`;
    return `<div class="viz-card glass lyr-card" id="bigLyr"><div class="viz-top"><b>Lyrics</b>${r ? `<button class="linkbtn" data-lyr="edit">Edit</button>` : ''}</div>${body}</div>`;
  }
  const pillHTML = () => isOn() ? `<button class="pill${tabOn() ? ' on' : ''}" data-pl-act="lyrics" title="Lyrics (L)">${ic('lyr', 14)}<span>Lyrics</span></button>` : '';
  function setTab(v){ st().bigLyr = !!v; saveSettings(); lastI = -2; if ($('#big.open')) Player.openBig(); const m = Player.cur(); if (m && v) { wantOnline(m); wake(); try { tick(now(), true); } catch (e) {} } }
  function show(){ if (!isOn()) setSetting('lyrOn', true); if (!Player.cur()) return false; st().bigLyr = true; saveSettings(); lastI = -2; Player.openBig(); const m = Player.cur(); wantOnline(m); wake(); try { tick(now(), true); } catch (e) {} return true; }

  // ---- following the song ----
  // the moment you are hearing: the player's clock, less the time the sound takes to come out, plus a hair so a line is lit as its first sound arrives
  function now(){ let t = 0; try { t = Player.pos().t || 0; } catch (e) {} return Math.max(0, t - (Player.latency || 0) + .05); }
  // an empty timed line is a real break only when the next words are a while away (many files put one after every line)
  const nextText = (r, i) => { for (let k = i + 1; k < r.lines.length; k++) if (r.lines[k].text) return r.lines[k].t; return null; };
  const isBreak = (r, a) => { const e = nextText(r, a); return (e == null ? (Player.pos().d || 0) : e) - r.lines[a].t >= 3.5; };
  // about when a line has been sung: the end of its last word when the file says, else a guess from its length
  const sungBy = l => l.words && l.words.length ? (l.words[l.words.length - 1].end || l.words[l.words.length - 1].t + .9) : l.t + Math.max(3.5, Math.min(9, l.text.length * .24));
  const longGap = (r, i) => { const l = r.lines[i]; if (!l || !l.text) return null; const e = nextText(r, i); if (e == null || (r.lines[i + 1] && !r.lines[i + 1].text)) return null; const s = sungBy(l); return e - s >= 7 ? [s, e] : null; };   // (a long stretch with no words after a line, in a file that doesn't mark it)
  function indexAt(r, t){ let lo = 0, hi = r.lines.length - 1, a = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (r.lines[mid].t <= t) { a = mid; lo = mid + 1; } else hi = mid - 1; } if (a >= 0 && !r.lines[a].text && !(r.synced && isBreak(r, a))) while (a > 0 && !r.lines[a].text) a--; return a; }
  function paintWords(r, i, t){   // the sung part of each word fills in, left to right
    const l = r.lines[i]; if (!l || !l.words || !live.length) return; const nextT = (r.lines.slice(i + 1).find(x => x.t > l.t) || {}).t;
    for (const set of live) for (let k = 0; k < set.length && k < l.words.length; k++) { const w = l.words[k], end = w.end || (l.words[k + 1] ? l.words[k + 1].t : Math.min(w.t + 1.2, nextT || w.t + 1.2)), p = t <= w.t ? 0 : t >= end ? 100 : (t - w.t) / Math.max(.05, end - w.t) * 100, v = p.toFixed(1) + '%'; if (set[k].__p !== v) { set[k].__p = v; set[k].style.setProperty('--p', v); } }
  }
  function tick(t, jump){
    const m = Player.cur(), hud = $('#lyrHud'); if (tap) tapPaint();
    if (!m || !isOn()) { if (hud) hud.classList.remove('has'); lastShow = null; return; }
    const fresh = m.id !== lastId, r = get(m), box = $('#lyrBox'), i0 = r ? indexAt(r, t) : -1, w0 = r ? waitAt(r, i0, t) : null, i = w0 != null && i0 >= 0 && r.lines[i0].text ? i0 + .5 : i0, playing = Player.isPlaying();   // (i + .5: the line has been sung and nobody is singing yet)
    if (fresh) { lastId = m.id; if (!r) wantOnline(m); else recheck(m); }
    const show = !!r && !!hud && Hud.off && st().lyrHud !== false && playing;   // (the cleared screen shows words only while a song is really playing)
    if (hud && show !== lastShow) { hud.classList.toggle('has', show); lastShow = show; jump = true; }
    if (fresh || i !== lastI || jump) {
      lastI = i; live = [];
      if (box && r) {
        box.querySelectorAll('.ly.on, .ly.past').forEach(e => e.classList.remove('on', 'past'));
        box.querySelectorAll('.ly[data-ly]').forEach(e => { const k = +e.dataset.ly; if (k < i) e.classList.add('past'); else if (k === i) e.classList.add('on'); });
        const el = box.querySelector('.ly.on'); if (el && el.classList.contains('wd')) live.push([...el.querySelectorAll('.w')]);
        if (Date.now() - userScroll > 3500) box.scrollTo({ top: el ? el.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2 : 0, behavior: jump || fresh || st().reduceMotion ? 'auto' : 'smooth' });
      }
      if (show) { const L = r.lines.map((l, k) => [k, l]).filter(x => x[1].text), at = L.findIndex(x => x[0] === i), row = (o, c) => { const x = at + o >= 0 ? L[at + o] : null, ok = x && (at >= 0 || o > 0); return `<p class="${c}${ok && o === 0 && x[1].words ? ' wd' : ''}">${ok ? (o === 0 && x[1].words ? wordsHTML(x[1]) : esc(x[1].text)) : '&nbsp;'}</p>`; };
if (at >= 0) hud.innerHTML = '<div class="lh-in">' + row(-2, 'far') + row(-1, '') + row(0, 'cur') + row(1, '') + row(2, 'far') + row(3, 'far2') + '</div>';
        else { const nx = L.findIndex(x => x[0] > i), pv = nx < 0 ? L.length - 1 : nx - 1, tx = k => k >= 0 && L[k] ? esc(L[k][1].text) : '&nbsp;';   // (a wait: the dots sit where the line would be, between what was sung and what comes next)
          hud.innerHTML = `<div class="lh-in"><p class="far">${tx(pv - 1)}</p><p>${tx(pv)}</p><p class="cur wait">${w0 == null ? '&nbsp;' : DOTS}</p><p>${nx >= 0 ? tx(nx) : '&nbsp;'}</p><p class="far">${nx >= 0 ? tx(nx + 1) : '&nbsp;'}</p><p class="far2">&nbsp;</p></div>`; }
        const cw = hud.querySelector('p.cur.wd'); if (cw) live.push([...cw.querySelectorAll('.w')]); }
    }
    if (r && i >= 0 && live.length && i === i0) paintWords(r, i, t);
    const w = w0; if (w != null) document.querySelectorAll('#lyrBox .ly.gap.on .ly-dots i, #lyrHud .ly-dots i').forEach((d, k) => d.style.setProperty('--f', Math.max(0, Math.min(1, w * 3 - (k % 3))).toFixed(3)));
  }
  // every frame while the words are on screen (the player's own "time" message only comes four times a second — too coarse for this)
  function loop(){ raf = 0; if (!isOn() || !($('#lyrBox') || (Hud.off && st().lyrHud !== false) || tap)) return; tick(now()); raf = requestAnimationFrame(loop); }
  function wake(){ if (!raf) raf = requestAnimationFrame(loop); }
  function heard(t){ if (raf) return; const m = Player.cur(); if (m && m.id !== lastId) { lastId = m.id; lastI = -2; if (isOn()) { if (!get(m)) wantOnline(m); else recheck(m); } } else if (m && again.has(m.id) && Date.now() >= again.get(m.id) && isOn()) get(m); /* (time to look this song up again) */ if ($('#lyrBox') || Hud.off || tap) wake(); }   // (called by the player as the song moves on)

  // ---- the editor: paste, import, look up, time, remove ----
  function describe(txt){ let p = null; try { p = Lyrics.parseText(txt); } catch (e) {} const n = p ? p.lines.filter(l => l.text).length : 0, wt = p && p.synced ? wordTimes(txt).size : 0;
    return !String(txt).trim() ? 'No words yet.' : !p ? 'No words found in that.' : p.synced ? `${n} lines, timed — ${wt ? 'with a time for every word, so each word lights up as it is sung.' : 'the line being sung lights up exactly.'}` : `${n} lines without times. Wave will spread them over the song as a guess — “Time it to the song” makes it exact.`; }
  function edit(m){
    m = m || Player.cur(); if (!m) { toast('Play a song first'); return; }
    openModal(`<h3>Lyrics</h3><p class="lyr-for">${esc(m.title)}${m.artist ? ' · ' + esc(m.artist) : ''}</p>
      <textarea class="field lyr-ta" id="lyTa" spellcheck="false" aria-label="Lyrics" placeholder="Paste the words here — one line of the song on each line.&#10;&#10;Timed lyrics (LRC) work too:&#10;[00:12.50] first line&#10;[00:17.20] second line"></textarea>
      <p class="lyr-state" id="lyState"></p>
      <div class="lyr-tools"><button type="button" class="btn sm ghost" id="lyFile">${ic('upload', 15)}Import a file</button><button type="button" class="btn sm ghost" id="lyWeb">${ic('search', 15)}Find online</button><button type="button" class="btn sm ghost" id="lyTap">${ic('lyr', 15)}Time it to the song</button><button type="button" class="btn sm ghost" id="lyDel">${ic('trash', 15)}Remove</button></div>
      <p class="lyr-ask" id="lyAsk" hidden>Looking online sends this song’s name, artist and length to LRCLIB (lrclib.net), an open lyrics database — nothing else. <button type="button" class="btn sm primary" id="lyAllow">Allow and search</button></p>
      <div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="lySave">Save</button></div>`);
    const ta = $('#lyTa'), state = () => { $('#lyState').textContent = describe(ta.value); }; ta.value = text(m); state(); ta.addEventListener('input', state);
    $('#lySave').onclick = async () => { await save(m, ta.value, /\[\d+:\d/.test(ta.value) ? 'lrc' : 'paste'); closeModal(); toast(ta.value.trim() ? 'Lyrics saved' : 'Lyrics removed'); };
    $('#lyDel').onclick = async () => { await save(m, '', ''); closeModal(); toast('Lyrics removed'); };
    $('#lyFile').onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.lrc,.txt,text/plain'; f.onchange = async () => { const file = f.files && f.files[0]; if (!file) return; if (file.size > 400000) { toast('That file is too big to be lyrics'); return; } ta.value = (await file.text()).replace(/^\uFEFF/, ''); state(); }; f.click(); };
    const look = async () => { const b = $('#lyWeb'); if (!b) return; b.disabled = true; $('#lyState').textContent = 'Looking…'; const r = await online(m, false); if (!$('#lyTa')) return; b.disabled = false;
      if (r) { const f = await fitted(m, r); if (!$('#lyTa')) return; ta.value = f.text; state(); $('#lyState').textContent = (r.synced ? 'Found, with timing' : 'Found (no timing)') + (r.title ? ` — “${r.title}”${r.artist ? ' by ' + r.artist : ''}` : '') + (f.shift ? `. This file starts with ${f.shift.toFixed(1)} s of silence, so every line was moved that much later` : '') + '. Check it’s the right song, then Save.'; }
      else $('#lyState').textContent = r === null ? 'Couldn’t reach the lyrics database — check your internet.' : 'Nothing found for this name and artist. Check they’re spelled right (Edit song), or paste the words.'; };
    $('#lyWeb').onclick = () => { if (st().lyrOnline) look(); else $('#lyAsk').hidden = false; };
    $('#lyAllow').onclick = () => { setSetting('lyrOnline', true); $('#lyAsk').hidden = true; look(); };
    $('#lyTap').onclick = () => { const t = ta.value; if (!String(t).trim()) { $('#lyState').textContent = 'Paste the words first, then time them.'; return; } tapStart(m, t); };
  }

  // ---- timing by tapping: the song plays; press Space (or the button) the moment each line starts ----
  function tapStart(m, txt){
    const lines = String(txt).split('\n').map(l => l.replace(/^(\s*\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\])+/, '').replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').trim()).filter(l => l && !/^\[[a-z]+:.*\]$/i.test(l));
    if (!lines.length) return; const c = Player.cur(); if (!c || c.id !== m.id) Player.start([m.id], { type: 'all' });
    tap = { m, lines, times: [], i: 0 };
    openModal(`<h3>Time the lyrics</h3><p class="lyr-for">Press <b>Space</b> — or the big button — the moment each line starts. The song plays from the beginning.</p>
      <div class="tap-view" id="tapView"></div>
      <button type="button" class="btn primary tap-go" id="tapGo">This line starts now</button>
      <div class="lyr-tools"><button type="button" class="btn sm ghost" id="tapBack">Back one line</button><button type="button" class="btn sm ghost" id="tapAgain">Start over</button><span class="tap-count" id="tapCount"></span></div>
      <div class="m-row"><button class="btn ghost" id="tapCancel">Cancel</button><button class="btn primary" id="tapDone" disabled>Save timing</button></div>`);
    $('#tapGo').onclick = tapHit; $('#tapBack').onclick = () => { if (!tap || !tap.i) return; tap.i--; tap.times.length = tap.i; const t = Math.max(0, (tap.times[tap.i - 1] || 0) - 1.5); Player.seekTo(t); tapPaint(); };
    $('#tapAgain').onclick = () => { if (!tap) return; tap.i = 0; tap.times = []; Player.seekTo(0); Player.play(); tapPaint(); };
    $('#tapCancel').onclick = () => { const t = tap; tap = null; closeModal(); if (t) { edit(t.m); if ($('#lyTa')) { $('#lyTa').value = txt; $('#lyState').textContent = describe(txt); } } };
    $('#tapDone').onclick = async () => { const t = tap; if (!t || !t.times.length) return; tap = null; const out = t.lines.slice(0, t.times.length).map((l, i) => stamp(t.times[i]) + ' ' + l).join('\n'); await save(t.m, out, 'tap'); closeModal(); toast('Lyrics timed and saved'); };
    Player.seekTo(0); Player.play(); tapPaint();
  }
  function tapHit(){ if (!tap || tap.i >= tap.lines.length) return; let t = 0; try { t = Player.pos().t || 0; } catch (e) {} t -= (Player.latency || 0); const prev = tap.times[tap.i - 1]; tap.times[tap.i] = Math.max(prev != null ? prev + .05 : 0, Math.max(0, t - .12)); tap.i++; tapPaint(); }   // (a little earlier than the press: nobody presses exactly on time)
  function tapPaint(){ const v = $('#tapView'); if (!tap || !v) { if (tap && !v) tap = null; return; } const L = tap.lines, i = tap.i; if (v.__i === i) return; v.__i = i; const row = (k, c) => `<p class="${c}">${k >= 0 && k < L.length ? esc(L[k]) : '&nbsp;'}</p>`;
    v.innerHTML = row(i - 1, 'done') + (i < L.length ? row(i, 'next') : '<p class="next all">All lines timed — Save timing</p>') + row(i + 1, 'later') + row(i + 2, 'later far');
    $('#tapCount').textContent = `${Math.min(i, L.length)} of ${L.length}`; $('#tapDone').disabled = !i; $('#tapGo').disabled = i >= L.length; }
  addEventListener('keydown', e => { if (!tap || !$('#tapView')) return; if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) tapHit(); } }, true);

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lyr]'); if (b) { const m = Player.cur(), a = b.dataset.lyr; if (!m) return;
      if (a === 'edit') edit(m); else if (a === 'tap') tapStart(m, text(m)); else if (a === 'web') { edit(m); setTimeout(() => $('#lyWeb') && $('#lyWeb').click(), 30); } return; }
    const l = e.target.closest('#lyrBox .ly[data-ly]'); if (l) { const m = Player.cur(), r = m && get(m); if (r && r.synced) { Player.seekTo(r.lines[+l.dataset.ly].t); userScroll = 0; lastI = -2; } }
  });
  ['wheel', 'touchmove'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('#lyrBox')) userScroll = Date.now(); }, { passive: true }));
  return { get, card, pillHTML, tabOn, isOn, setTab, toggle(){ if (!Player.cur()) { toast('Play a song first'); return; } if ($('#big.open') && tabOn()) setTab(false); else show(); }, show, edit, tick: heard, wake, save, text, online, estimate, ident, wordTimes, renamed,
    paint(){ lastI = -2; lastShow = null; wake(); try { tick(now(), true); } catch (e) {} },
    apply(){ const r = document.documentElement.style, c = st().lyrColor; if (/^#[0-9a-f]{6}$/i.test(c || '')) r.setProperty('--lyr', c); else r.removeProperty('--lyr'); r.setProperty('--lyr-size', String(Math.max(.7, Math.min(1.8, (st().lyrSize || 100) / 100)))); lastI = -2; },
    get tapping(){ return !!tap; }, _tap: () => tap, tapHit, forget(id){ cache.delete(id); tried.delete(id); asked.delete(id); }, get running(){ return !!raf; } };
})();
(() => { const d = document.createElement('div'); d.id = 'lyrHud'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); })();

