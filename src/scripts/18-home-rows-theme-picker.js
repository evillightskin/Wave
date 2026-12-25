/* ----- Jump back in: every song you've played, the most recent first ----- */
function jumpBack(){
  const st = (Stats.data && S.user ? Stats.data : store.get('stats.' + S.user)) || {}, days = st.days || {}, seen = new Map();   // (the counts as they are now, not the last save)
  Object.keys(days).sort().forEach(k => { const so = days[k].songs || {}; for (const id in so) { const p = +so[id].p || 0; if (!p) continue; const e = seen.get(id) || { id, plays: 0, last: '' }; e.plays += p; e.last = k; seen.set(id, e); } });
  return [...seen.values()].filter(e => mediaById(e.id)).sort((a, b) => b.last.localeCompare(a.last) || b.plays - a.plays).slice(0, 40);
}
/* ----- Wave picks: 5 songs, new every day, taken in turn from each of your playlists (so it's a mix of all of them).
   No playlists yet: from all your songs. ----- */
function wavePicks(){
  const ok = id => { const m = mediaById(id); return m && m.kind !== 'video'; }, all = S.media.filter(m => m.kind !== 'video').map(m => m.id);
  if (!all.length) return [];
  const day = dayKey(new Date()), R = (() => { let s = hash(day + '|picks|' + S.user) || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
  const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lists = mix(S.playlists.map(p => mix([...new Set(p.songs.filter(ok))])).filter(l => l.length)), out = [];
  const N = 5;
  for (let round = 0; out.length < N && lists.some(l => l.length > round); round++) for (const l of lists) { const id = l[round]; if (id && !out.includes(id)) out.push(id); if (out.length >= N) break; }
  if (out.length < N) for (const id of mix(all)) { if (!out.includes(id)) out.push(id); if (out.length >= N) break; }
  return out;
}
function rowsHTML(){
  const pls = sortedPls(), jb = jumpBack(), picks = wavePicks();
  const plCard = p => { const n = p.songs.filter(mediaById).length; return `<div class="s-pl" data-gopen="${p.id}" role="button" tabindex="0">${plIcon(p, 's-img')}<div class="s-cap"><b>${esc(p.name)}</b><small>${plural(n, 'song')}</small></div></div>`; };
  const songCard = (id, attr) => { const m = mediaById(id); return m ? `<div class="s-song" ${attr}="${id}" role="button" tabindex="0">${songIcon(m, 's-cov')}<b>${esc(m.title)}</b><small>${esc(m.artist)}</small></div>` : ''; };
  return `<div class="g-row s-row"><div class="g-row-h"><h2>Your playlists</h2></div><div class="s-scroll pls" data-drag>
      ${pls.map(plCard).join('')}<div class="s-pl s-new" data-gnew role="button" tabindex="0"><div class="s-img">${ic('plus', 34)}</div><div class="s-cap"><b>New playlist</b><small>Make one</small></div></div></div></div>
    <div class="g-row s-row"><div class="g-row-h"><h2>Jump back in</h2></div>${jb.length ? `<div class="s-scroll songs" data-drag>${jb.map(e => songCard(e.id, 'data-sjump')).join('')}</div>` : '<p class="s-empty">Songs you play show up here.</p>'}</div>
    <div class="g-row s-row"><div class="g-row-h"><h2>Wave picks</h2></div>${picks.length ? `<div class="s-scroll songs" data-drag>${picks.map(id => songCard(id, 'data-spick')).join('')}</div>` : '<p class="s-empty">Add a few songs and Wave picks 5 for you every day, from all your playlists.</p>'}</div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sjump],[data-spick]'); if (!t || !hasRows()) return;
  if (t.dataset.sjump) Player.start(jumpBack().map(x => x.id), { type: 'mix', id: 'jump', name: 'Jump back in' }, t.dataset.sjump);
  else Player.start(wavePicks(), { type: 'mix', id: 'picks', name: 'Wave picks' }, t.dataset.spick);
  setTimeout(renderGHero, 60);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-sjump],[data-spick],[data-smart-song],.oc-rowi')) e.target.click(); });
/* ----- the rows scroll sideways: drag them with the mouse (or swipe, or use a trackpad). A soft edge shows there's more. ----- */
{ let d = null;
  const edges = el => { const m = el.scrollWidth - el.clientWidth; el.classList.toggle('fl', el.scrollLeft > 4); el.classList.toggle('fr', m > 4 && el.scrollLeft < m - 4); };
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const el = e.target.closest('[data-drag]'); if (!el || el.scrollWidth <= el.clientWidth + 2) return;
    d = { el, x: e.clientX, left: el.scrollLeft, moved: false, id: e.pointerId };
  });
  document.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) { d.moved = true; d.el.classList.add('dragging'); try { d.el.setPointerCapture(d.id); } catch (er) {} }
    if (d.moved) { d.el.scrollLeft = d.left - dx; e.preventDefault(); }
  });
  const end = e => { if (!d || (e && e.pointerId !== d.id)) return; const was = d; d = null; was.el.classList.remove('dragging'); if (was.moved) { const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', stop, true), 0); } };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  document.addEventListener('scroll', e => { if (e.target.matches?.('[data-drag]')) edges(e.target); }, true);
  document.addEventListener('dragstart', e => { if (e.target.closest?.('[data-drag]')) e.preventDefault(); });
  window.paintEdges = () => $$('[data-drag]').forEach(edges);
  addEventListener('resize', () => window.paintEdges());
}
/* ---------- Themes: OG (the original look), Glass, and Obsidian (Glass's layout in black and white) ---------- */
const THEMES_ALL = [['og', 'OG'], ['glass', 'Glass'], ['obsidian', 'Obsidian'], ['sakura', 'Sakura'], ['blood', 'Blood Moon'], ['ocean', 'Ocean'], ['opal', 'Opal'], ['phantom', 'Phantom'], ['cosmic', 'Cosmic'], ['ink', 'I.N.K']];
const themesNow = () => THEMES_ALL.filter(t => t[0] !== 'cosmic' || canCosmic());   // (the themes this account can pick)
// Picking a theme sets these colours (Settings → Appearance), and you can change any of them afterwards.
// Your changes are kept for that theme: switch away and back, and they're still there.
const LOOK_KEYS = ['accent', 'accent2', 'btnColor', 'bgColor', 'autoText', 'textColor', 'grayCovers'];
const OG_LOOK = { accent: '#5ee7ff', accent2: '#7b5cff', btnColor: '', bgColor: '#01020a', autoText: true, textColor: '#eef2ff', grayCovers: false };
const THEME_LOOKS = { og: OG_LOOK, glass: OG_LOOK,
  obsidian: { accent: '#ececec', accent2: '#9a9a9a', btnColor: '#e6e6e6', bgColor: '#000000', autoText: false, textColor: '#f4f4f4', grayCovers: false },
  sakura: { accent: '#f4a9c4', accent2: '#b65a85', btnColor: '#f2a6c1', bgColor: '#0c0609', autoText: false, textColor: '#fbeff4', grayCovers: false },
  blood: { accent: '#d8333b', accent2: '#7a1218', btnColor: '#c4262e', bgColor: '#090304', autoText: false, textColor: '#f7ebe8', grayCovers: false },
  ocean: { accent: '#35c8ff', accent2: '#1e6fff', btnColor: '#22b6f0', bgColor: '#03101f', autoText: false, textColor: '#eef7ff', grayCovers: false },
  opal: { accent: '#7a5fd6', accent2: '#e58fb5', btnColor: '#3c3a86', bgColor: '#f1ecf7', autoText: false, textColor: '#1f2142', grayCovers: false },
  phantom: { accent: '#ffffff', accent2: '#8c8c8c', btnColor: '#f3f3f3', bgColor: '#070708', autoText: false, textColor: '#f6f6f6', grayCovers: false },
  cosmic: { accent: '#ffd64a', accent2: '#ff5fa8', btnColor: '#ffe9bd', bgColor: '#12051f', autoText: false, textColor: '#fff5ea', grayCovers: false },
  /* I.N.K has two versions: "ink" is the white one (day), "ink2" the black one (night). "ink2" is only a second set of colours, never a theme to pick. */
  ink: { accent: '#141416', accent2: '#6f6f6f', btnColor: '#161616', bgColor: '#f3f2ef', autoText: false, textColor: '#141416', grayCovers: false },
  ink2: { accent: '#f4f4f2', accent2: '#9a9a9a', btnColor: '#f1f1ef', bgColor: '#0c0c0c', autoText: false, textColor: '#f4f4f2', grayCovers: false } };
const lookSlot = st => st.theme === 'ink' && st.inkNight ? 'ink2' : (st.theme || 'og');   /* (where the colours you changed in this theme are kept) */
function enterTheme(st, t){ if (t === 'ink') st.inkNight = Ink.wantNight(); const slot = t === 'ink' && st.inkNight ? 'ink2' : t; Object.assign(st, THEME_LOOKS[slot], (st.looks || {})[slot] || {}); st.theme = t; }
const lookOf = st => Object.fromEntries(LOOK_KEYS.map(k => [k, st[k]]));
// one theme melts into the next (a short dip, instead of the whole screen jumping)
function themeSwap(run){   // (the look changes inside one cross-fade; where the browser can't do that, or motion is reduced, it simply changes)
  if (S.settings.reduceMotion || DEMO || document.hidden || typeof document.startViewTransition !== 'function') { run(); return; }
  let ran = false; const once = () => { if (ran) return; ran = true; run(); }, de = document.documentElement, done = () => de.classList.remove('th-vt');
  try { de.classList.add('th-vt'); const vt = document.startViewTransition(once); vt.finished.then(done, done); if (vt.ready && vt.ready.catch) vt.ready.catch(() => {}); } catch (e) { done(); once(); }
}
/* The launch page was drawn for a dark screen. After Opal (the light theme) it came up white, so Opal is put away while nobody is signed in — and is back the moment you are in. */
function launchLook(){ const st = S.settings; if (S.user || DEMO || st.myTheme || !lightLook(st)) return false; const was = st.theme; st.looks = { ...(st.looks || {}), [lookSlot(st)]: lookOf(st) }; Object.assign(st, THEME_LOOKS.og, (st.looks || {}).og || {}); st.theme = 'og'; st.themeBack = was; saveSettings(); applySettings(); return true; }   /* (Opal, and I.N.K's white version) */
function launchBack(){ const st = S.settings, t = st.themeBack; if (!t) return false; delete st.themeBack; if (st.theme === 'og' && THEME_LOOKS[t] && t !== 'ink2' && !st.myTheme) { st.looks = { ...(st.looks || {}), og: lookOf(st) }; enterTheme(st, t); } saveSettings(); return true; }
function guardTheme(){ const st = S.settings; if (!S.user || st.theme !== 'cosmic' || canCosmic()) return false; if (st.myTheme) { try { MyThemes.leave(); } catch (e) {} } st.looks = st.looks || {}; Object.assign(st, THEME_LOOKS.og, st.looks.og || {}); st.theme = 'og'; saveSettings(); return true; }
/* Opal over your own picture: a wash in Opal's background colour (its own pale one if you made that colour dark), from 58% at “0” to 92% at the top of the slider */
function opalWash(st){ const m = /^#?([0-9a-f]{6})$/i.exec(st.bgColor || ''); let n = m ? parseInt(m[1], 16) : 0xf1ecf7; if ((.3 * (n >> 16) + .59 * ((n >> 8) & 255) + .11 * (n & 255)) < 150) n = 0xf1ecf7; return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${(.58 + .34 * Math.min(90, Math.max(0, +st.bgDim || 0)) / 90).toFixed(3)})`; }
function pickTheme(t){
  const st = S.settings; if (!THEME_LOOKS[t] || t === 'ink2' || (t === 'cosmic' && !canCosmic())) return;
  if (st.myTheme) { MyThemes.leave(); if (st.theme === t) { saveSettings(); applySettings(); updateUndo(); renderGHome(); Player.render(true); return; } }   // (leaving a theme you made: everything it changed goes back first)
  if (st.theme === t) return;
  st.looks = { ...(st.looks || {}), [lookSlot(st)]: lookOf(st) };
  enterTheme(st, t);
  saveSettings(); applySettings(); updateUndo(); renderGHome(); Player.render(true);
}
function resetThemeLook(){ const st = S.settings, t = st.theme || 'og'; Object.assign(st, THEME_LOOKS[lookSlot(st)] || OG_LOOK); if (st.looks) { delete st.looks[t]; if (t === 'ink') delete st.looks.ink2; } saveSettings(); applySettings(); updateUndo(); renderGHome(); Player.render(true); }
const isGlass = () => ['glass', 'obsidian', 'sakura', 'blood', 'ocean', 'opal', 'phantom', 'cosmic', 'ink'].includes(S.settings.theme) && !DEMO;
const setPanes = () => (isGlass() || (S.settings.theme === 'og' && !window.__waveFlatSettings)) && !DEMO;   // (settings in categories; the flag is only for Wave's own older checks, which were written for OG's one long page)
function applyTheme(){
  try { guardTheme(); } catch (e) {}
  document.documentElement.classList.toggle('th-glass', isGlass());
  document.documentElement.classList.toggle('set-og', S.settings.theme === 'og' && !DEMO && !window.__waveFlatSettings);
  document.documentElement.classList.toggle('th-obs', isObs());
  document.documentElement.classList.toggle('th-sak', isSak());
  document.documentElement.classList.toggle('th-blood', isBlood());
  document.documentElement.classList.toggle('th-ocean', isOcean());
  document.documentElement.classList.toggle('th-opal', isOpal()); document.documentElement.classList.toggle('th-phantom', isPhantom()); document.documentElement.classList.toggle('th-cosmic', isCosmic()); document.documentElement.classList.toggle('th-ink', isInk());
  document.documentElement.classList.toggle('th-light', isLight());   // (a light look: dark words on a pale background — Opal, and I.N.K's white version)
  try { InkPal.sync(); } catch (e) {}
  document.documentElement.classList.toggle('th-rows', hasRows());
  document.documentElement.classList.toggle('gray-covers', !!S.settings.grayCovers);
  $$('.nav button[data-page]').forEach(b => { b.dataset.tip = b.querySelector('.tl')?.textContent || ''; });
  const w = $('.nav .navw'); if (w) w.dataset.tip = 'Widget mode';
}
function themesHTML(){
  const cur = DEMO ? 'og' : S.settings.myTheme && MyThemes.list().some(t => t.id === S.settings.myTheme) ? '' : themesNow().some(t => t[0] === S.settings.theme) ? S.settings.theme : 'og';   // (a theme you made is in use: none of these is)
  return `<div class="th-cards">${themesNow().map(([id, name]) => `<button class="th-card${cur === id ? ' on' : ''}" data-theme-pick="${id}" aria-pressed="${cur === id}"><span class="th-prev ${id}"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><i class="e"></i><i class="f"></i><i class="g"></i></span><b>${name}${cur === id ? '<em>In use</em>' : ''}</b></button>`).join('')}</div>`;
}
// Glass Settings: categories grouped on the left (with a search), one category on the right
const SET_SECTIONS = [['Account', ['account', 'lock', 'admin']], ['Usage', ['usage']], ['Player', ['playback', 'library', 'pbar', 'notes', 'rest', 'keys']], ['Interface', ['themes', 'appearance', 'fall', 'background', 'blackhole', 'startup', 'notify']], ['Integrations', ['assistant', 'discord', 'desktop']], ['Application', ['about', 'performance', 'backup', 'reset']]];
const DISCORD_URL = 'https://discord.gg/nFFr3zE9Dg', SITE_URL = 'https://evillightskin.github.io/Wave/', GITHUB_URL = 'https://github.com/evillightskin/Wave';
const supportLink = cls => `<a class="${cls}" href="${DISCORD_URL}" target="_blank" rel="noopener noreferrer">${ic('help', cls === 'gs-item' ? 18 : 16)}<span>Support</span></a>`;
function setGroups(){ return visibleUI().map(x => ({ id: x.id, name: x.g, icon: x.icon })); }
function glassSetNav(){
  const gs = setGroups(), placed = new Set(SET_SECTIONS.flatMap(x => x[1]));
  const secs = SET_SECTIONS.map(([t, ids]) => [t, ids.map(id => gs.find(g => g.id === id)).filter(Boolean)]);
  const rest = gs.filter(g => !placed.has(g.id)); if (rest.length) secs[4][1].push(...rest);   // (a category added later lands under Application)
  return `<div class="gs-title">Settings</div><label class="gs-search">${ic('search', 16)}<input id="gsSearch" type="search" placeholder="Search settings" autocomplete="off" spellcheck="false" aria-label="Search settings"><button type="button" class="gs-clear" id="gsClear" aria-label="Clear the search" hidden>${ic('x', 14)}</button></label>
    ${secs.filter(s => s[1].length).map(([t, gs2]) => `<div class="gs-sec"><small>${t}</small>${gs2.map(g => `<button class="gs-item" data-jump="${g.id}">${ic(g.icon, 18)}<span>${esc(g.name)}</span></button>`).join('')}</div>`).join('')}
    <div class="gs-sec gs-support">${supportLink('gs-item')}</div><div class="gs-hits" id="gsHits" hidden></div><div class="gs-none" id="gsNone" hidden>Nothing found</div>`;
}
function showSetGroup(id, quiet){
  const ok = id && document.getElementById('set-' + id) ? id : 'account';
  S.setCur = ok;
  $$('#setList > .group').forEach(g => g.classList.toggle('cur', g.id === 'set-' + ok));
  $$('#setNav .gs-item').forEach(b => b.classList.toggle('on', b.dataset.jump === ok));
  if (!quiet) $('#setList').scrollTop = 0;
}
/* Settings search: every option that matches is listed with the tab it lives in. Picking one — or, on a wide screen, just typing — opens that tab
   right at the option and marks it, so there is nothing to scroll through. */
const SetFind = (() => {
  let hits = [], cur = null, curKey = '', q = '', typeT = 0;
  const wide = () => innerWidth >= 900;   // (side by side: the tab can open next to the search while you type; on a phone it opens when you tap a result)
  const labelOf = row => { const el = row.matches('.subhead') ? row : row.querySelector('.lbl, .top span, summary, h5, b'); if (!el) return ''; let t = ''; for (const n of el.childNodes) if (n.nodeType === 3) t += n.textContent; return (t.trim() || el.textContent.trim()).replace(/\s+/g, ' ').slice(0, 64); };
  function find(){
    const out = [];
    for (const g of $$('#setList > .group')) { const id = g.id.slice(4), name = ((g.querySelector('h4') || {}).textContent || '').trim();
      for (const row of g.children) { if (row.tagName === 'H4' || row.hidden) continue; if (!row.textContent.toLowerCase().includes(q)) continue; const label = labelOf(row); if (!label) continue; const l = label.toLowerCase();
        out.push({ id, name, label, row, head: row.matches('.subhead'), rank: (l.startsWith(q) ? 0 : l.includes(q) ? 1 : 2) + (row.matches('.subhead') ? .5 : 0) }); } }   // (an option itself comes before the heading over it)
    for (let i = out.length - 1; i >= 0; i--) if (out[i].head && out.some(h => !h.head && h.id === out[i].id && h.rank < 2)) out.splice(i, 1);   // (a heading is left out when an option under that tab already matches by name)
    const tabs = $$('#setNav .gs-item[data-jump]').filter(b => b.textContent.toLowerCase().includes(q) && !out.some(h => h.id === b.dataset.jump && h.rank < 2)).map(b => ({ id: b.dataset.jump, name: 'Settings', label: b.textContent.trim(), row: null, rank: 1 }));   // (the name of a tab itself)
    return out.concat(tabs).sort((x, y) => x.rank - y.rank).slice(0, 12);
  }
  function mark(row, h, still){ if (cur) cur.classList.remove('gs-found'); cur = row && row.isConnected ? row : null; curKey = cur && h ? h.id + '|' + h.label : ''; if (cur) { cur.style.animation = still ? 'none' : ''; void cur.offsetWidth; cur.classList.add('gs-found'); } }   // (still: the page was only drawn again, so no second flash)
  function go(i, tap){
    const h = hits[i]; if (!h) return;
    if (!tap && h.row && h.row === cur && h.row.isConnected && S.setCur === h.id) { $$('#gsHits .gs-hit').forEach((b, n) => b.classList.toggle('on', n === i)); return; }   // (still the same option: no second jump, no second flash)
    showSetGroup(h.id, true); if (tap) { S.setOpen = true; $('#page-settings').classList.add('sec-open'); }
    $$('#gsHits .gs-hit').forEach((b, n) => b.classList.toggle('on', n === i));
    mark(h.row, h); const list = $('#setList'); if (!h.row) { if (list) list.scrollTop = 0; return; }
    requestAnimationFrame(() => { try { h.row.scrollIntoView({ block: 'center' }); } catch (e) {} });
  }
  function paint(open){
    const box = $('#gsHits'), none = $('#gsNone'); if (!box) return; const on = !!q;
    $$('#setNav .gs-sec').forEach(x => { x.hidden = on; }); hits = on ? find() : [];
    box.hidden = !on; box.innerHTML = hits.map((h, i) => `<button type="button" class="gs-hit" data-hit="${i}"><b>${esc(h.label)}</b></button>`).join('');
    if (none) none.hidden = !on || !!hits.length;
    if (!on || !hits.length) { mark(null); return; }   // (nothing found: nothing stays marked)
    if (open && wide()) go(0);
  }
  document.addEventListener('input', e => { if (e.target.id !== 'gsSearch') return; q = e.target.value.trim().toLowerCase(); const cl = $('#gsClear'); if (cl) cl.hidden = !e.target.value; clearTimeout(typeT); paint(false); if (q && wide()) typeT = setTimeout(() => { if (q && hits.length && wide()) go(0); }, 240); });   // (the list updates as you type; the tab opens once you pause, not on every letter)
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#gsHits [data-hit]'); if (b) go(+b.dataset.hit, true); });
  document.addEventListener('keydown', e => { if (e.target.id === 'gsSearch' && e.key === 'Enter' && hits.length) { e.preventDefault(); go(0, true); } });
  // Settings was drawn again (a switch was flipped, a theme picked…): the search you typed stays, with its results
  function after(){ const i = $('#gsSearch'); if (!i) { q = ''; return; } if (!q) return; i.value = q; const cl = $('#gsClear'); if (cl) cl.hidden = false; const was = curKey; paint(false); const i2 = was ? hits.findIndex(h => h.row && h.id + '|' + h.label === was) : -1; if (i2 >= 0) { mark(hits[i2].row, hits[i2], true); $$('#gsHits .gs-hit').forEach((b, n) => b.classList.toggle('on', n === i2)); } }   // (and the option you were shown stays marked)
  return { after, get q(){ return q; }, get hits(){ return hits.map(h => ({ id: h.id, name: h.name, label: h.label })); }, clear(){ q = ''; const i = $('#gsSearch'); if (i) i.value = ''; paint(false); } };
})();
document.addEventListener('click', e => { if (!e.target.closest('#gsClear')) return; e.preventDefault(); const i = $('#gsSearch'); if (!i) return; i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); });

// a light check a few times a second: keeps the Glass home picture up to date (also when a song's picture is changed)
setInterval(() => { if (S.user && isGlass()) { try { renderGHero(); } catch (e) {} } }, 400);

/* ---------- Glass Home: the hero and the playlist row ---------- */
let gHeroKey = '';
document.addEventListener('click', e => {
  if (e.target.closest('#qDrop')) { $('#fileIn').click(); return; }
  if (e.target.closest('#qMore')) { const p = $('#qPanel'), open = !p.classList.contains('q-open'); p.classList.toggle('q-open', open); $('#qMore').setAttribute('aria-expanded', open); $('#qMore').setAttribute('aria-label', open ? 'Hide the queue' : 'Show the queue'); store.set('qOpen', open); }
});
{ const pb = $('#pbar'), setH = () => document.documentElement.style.setProperty('--pbh', pb && !pb.hidden && pb.offsetHeight ? pb.offsetHeight + 10 + 'px' : '0px');
  if (pb && 'ResizeObserver' in window) new ResizeObserver(setH).observe(pb); }   // (the select bar sits just above the player bar)
