/* ----- Your own themes: a layout, your colours and effects, saved under a name — and shared as a code ----- */
const MyThemes = (() => {
  const KEYS = ['theme', 'accent', 'accent2', 'btnColor', 'bgColor', 'autoText', 'textColor', 'textTransp', 'btnTransp', 'boxTransp', 'panelBlur', 'blur', 'oled', 'noGlow', 'fontScale', 'radius', 'greetCaps', 'bgOverNav', 'fallFx', 'fallAmount', 'fallSpeed', 'fallSize', 'fallColor', 'grayCovers', 'songDensity', 'lyrColor', 'bgImage', 'bgDim', 'bgBlur', 'bhOn', 'bhColor', 'bhSize', 'bhSpeed', 'bhBright', 'stars', 'starDensity', 'showDate', 'showTime'];
  const COL = new Set(['accent', 'accent2', 'btnColor', 'bgColor', 'textColor', 'fallColor', 'lyrColor', 'bhColor']), OPT = new Set(['btnColor', 'fallColor', 'lyrColor']);
  // a value is only ever taken if it is one this setting can really have (a code comes from somebody else)
  function clean(k, v){
    if (k === 'theme') return themesNow().some(t => t[0] === v) ? v : undefined;
    if (COL.has(k)) return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : (v === '' && OPT.has(k) ? '' : undefined);
    const c = allCtrls.find(x => x.k === k), d = DEFAULTS[k];
    if (typeof d === 'boolean') return typeof v === 'boolean' ? v : undefined;
    if (typeof d === 'number') return typeof v === 'number' && isFinite(v) && c && c.t === 'range' ? Math.max(c.min, Math.min(c.max, Math.round(v))) : undefined;
    if (typeof d === 'string') return typeof v === 'string' && c && Array.isArray(c.opts) && c.opts.some(o => (Array.isArray(o) ? o[0] : o) === v) ? v : undefined;
    return undefined;
  }
  const tidy = look => { const o = {}; if (look && typeof look === 'object') for (const k of KEYS) if (Object.prototype.hasOwnProperty.call(look, k)) { const v = clean(k, look[k]); if (v !== undefined) o[k] = v; } return o; };
  const list = () => (Array.isArray(S.settings.myThemes) ? S.settings.myThemes : []).filter(t => t && typeof t === 'object' && t.id && t.look).map(t => ({ id: String(t.id).replace(/[^a-z0-9]/gi, '').slice(0, 40), name: String(t.name == null ? '' : t.name).replace(/[<>]/g, '').slice(0, 30) || 'My theme', look: tidy(t.look), at: +t.at || 0, ...(t.pic ? { pic: true } : {}) })).filter(t => t.id && t.look.theme).slice(-24);
  const isOn = t => !!t && S.settings.myTheme === t.id;
  const grab = () => { const o = {}; for (const k of KEYS) { const v = clean(k, S.settings[k]); if (v !== undefined) o[k] = v; } return o; };
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const encode = t => 'WAVE-' + b64(JSON.stringify({ v: 1, n: t.name, s: t.look }));
  function decode(code){
    try { let c = String(code || '').trim().replace(/\s+/g, ''); if (!/^WAVE-[A-Za-z0-9_-]{16,8000}$/.test(c)) return null; c = c.slice(5).replace(/-/g, '+').replace(/_/g, '/'); while (c.length % 4) c += '=';
      const o = JSON.parse(decodeURIComponent(escape(atob(c)))); if (!o || o.v !== 1 || !o.s || typeof o.s !== 'object') return null;
      const look = {}; for (const k of KEYS) if (Object.prototype.hasOwnProperty.call(o.s, k)) { const v = clean(k, o.s[k]); if (v !== undefined) look[k] = v; }
      return look.theme ? { name: String(o.n == null ? '' : o.n).replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30) || 'Shared theme', look } : null;
    } catch (e) { return null; }
  }
  // leaving a theme you made: everything it changed goes back to how Wave looked before it
  function leave(){ const st = S.settings, pv = st.myPrev; st.myTheme = ''; delete st.myPrev; setTimeout(loadBg, 0);   // (its own picture goes with it)
    if (pv && typeof pv === 'object') for (const k of KEYS) if (Object.prototype.hasOwnProperty.call(pv, k)) { const v = clean(k, pv[k]); if (v !== undefined) st[k] = v; } }
  const paintAll = () => { saveSettings(); applySettings(); try { updateUndo(); } catch (e) {} try { renderGHome(); Player.render(true); } catch (e) {} };
  function use(id){ const t = list().find(x => x.id === id); if (!t) return false; const st = S.settings;
    if (st.myTheme) leave();
    st.myPrev = grab();
    for (const k of KEYS) if (k in t.look) { const v = clean(k, t.look[k]); if (v !== undefined) st[k] = v; }
    st.myTheme = t.id; if (t.pic) st.bgImage = true; paintAll(); loadBg(); return true; }
  function add(name, look, pic){ const t = { id: uid(), name: String(name || '').replace(/[<>]/g, '').trim().slice(0, 30) || 'My theme', look, at: Date.now(), ...(pic ? { pic: true } : {}) }; S.settings.myThemes = [...list(), t].slice(-24); saveSettings(); return t; }
  function remove(id){ const st = S.settings, was = st.myTheme === id; try { DB.del('kv', 'mtbg.' + id); } catch (e) {} st.myThemes = list().filter(t => t.id !== id); if (was) { leave(); paintAll(); } else saveSettings(); }   // (deleting the theme in use takes its look off, too)
  const baseName = id => (themesNow().find(t => t[0] === id) || ['', 'OG'])[1];
  function html(){
    const L = list();
    return `<div class="myth"><div class="myth-head"><span><b>Your themes</b><small>A layout, your colours and effects, saved under a name. Share one as a code.</small></span><span class="myth-btns"><button class="btn sm primary" data-act="mtMake">${ic('plus', 15)}Make a theme</button><button class="btn sm ghost" data-act="mtSave">Save this look</button><button class="btn sm ghost" data-act="mtCode">Use a code</button></span></div>
      ${L.length ? `<div class="myth-list">${L.map(t => `<div class="myth-card${isOn(t) ? ' on' : ''}" data-mt="${t.id}"><span class="meta"><b>${esc(t.name)}</b><small>${esc(baseName(t.look.theme))} layout${isOn(t) ? ' · in use' : ''}</small></span><span class="myth-acts"><button class="btn sm ghost" data-mt-use="${t.id}">Use</button><button class="btn sm ghost" data-mt-share="${t.id}">Share</button><button class="iconbtn" data-mt-del="${t.id}" title="Delete this theme" aria-label="Delete this theme">${ic('trash', 16)}</button></span></div>`).join('')}</div>` : `<p class="myth-empty">None yet. “Make a theme” lets you pick a layout, colours and effects and try them live; “Save this look” keeps what you have on screen right now.</p>`}</div>`;
  }
  const again = () => { try { rerenderKeepScroll(); } catch (e) {} };
  function askName(title, then, start){ openModal(`<h3>${title}</h3><input class="field" id="mtName" maxlength="30" placeholder="Name of your theme" value="${esc(start || '')}" autocomplete="off"><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="mtOk">Save</button></div>`); const i = $('#mtName'); i.focus(); i.select(); const go = () => { const n = i.value.trim(); if (!n) { i.focus(); return; } closeModal(); then(n); }; $('#mtOk').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); }; }
  function share(id){ const t = list().find(x => x.id === id); if (!t) return; const code = encode(t);
    openModal(`<h3>Share “${esc(t.name)}”</h3><p class="m-note">Send this code to a friend. In Wave they open Settings → Themes → “Use a code”.</p><textarea class="field mt-code" id="mtOut" readonly spellcheck="false">${esc(code)}</textarea><p class="lyr-state">The code holds the layout, colours and effects — not your background picture, your music or anything about you.</p><div class="m-row"><button class="btn ghost" data-m="close">Close</button><button class="btn primary" id="mtCopy">${ic('share', 16)}Copy the code</button></div>`);
    $('#mtCopy').onclick = async () => { const ta = $('#mtOut'); try { await navigator.clipboard.writeText(code); } catch (e) { ta.focus(); ta.select(); try { document.execCommand('copy'); } catch (er) {} } toast('Code copied'); }; }
  function useCode(){ openModal(`<h3>Use a theme code</h3><p class="m-note">Paste a code somebody shared with you (it starts with WAVE-).</p><textarea class="field mt-code" id="mtIn" spellcheck="false" placeholder="WAVE-…"></textarea><p class="lyr-state" id="mtInState"></p><div class="m-row"><button class="btn ghost" data-m="close">Cancel</button><button class="btn primary" id="mtAdd" disabled>Add and use</button></div>`);
    const ta = $('#mtIn'); let got = null; ta.oninput = () => { got = decode(ta.value); $('#mtAdd').disabled = !got; $('#mtInState').textContent = !ta.value.trim() ? '' : got ? `“${got.name}” — ${baseName(got.look.theme)} layout. Only looks are in a code; it can’t change anything else.` : 'That isn’t a Wave theme code.'; };
    $('#mtAdd').onclick = () => { if (!got) return; const t = add(got.name, got.look); closeModal(); use(t.id); again(); toast(`“${t.name}” added`); }; ta.focus(); }
  // the maker: everything changes live behind the box; Cancel puts back what you had
  // the maker: everything changes live behind the box; Cancel puts back what you had
  function maker(){
    const st = S.settings, snap = JSON.parse(JSON.stringify(Object.fromEntries(KEYS.concat(['looks', 'myTheme', 'myPrev']).map(k => [k, st[k] === undefined ? null : st[k]])))), rng = k => allCtrls.find(c => c.k === k) || { min: 0, max: 100 }, fx = (allCtrls.find(c => c.k === 'fallFx') || {}).opts || [];
    st.myTheme = '';   // (while the box is open the look on screen is "being made" — not any saved theme)
    let pic = null, picGone = false;   // a picture chosen here (kept with the theme when you save)
    const col = (k, l) => `<label class="mk-col"><input type="color" data-mk="${k}" value="${esc(/^#[0-9a-f]{6}$/i.test(st[k] || '') ? st[k] : st.accent)}"><span>${l}</span></label>`;
    const pc = i => i.style.setProperty('--p', ((+i.value - +i.min) / Math.max(1, +i.max - +i.min) * 100) + '%');
    const sl = (k, l) => { const c = rng(k); return `<label class="mk-sl"><span>${l}</span><input type="range" data-mk="${k}" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${+st[k] || 0}" aria-label="${l}"></label>`; };
    const tg = (k, l) => `<label class="mk-tg"><input type="checkbox" data-mk="${k}"${st[k] ? ' checked' : ''}><span class="sw"></span><span>${l}</span></label>`;
    const sec = (t, body, open) => `<details class="mk-sec"${open ? ' open' : ''}><summary>${t}</summary>${body}</details>`;
    openModal(`<h3>Make a theme</h3><p class="m-note">Pick a layout, then make it yours. Wave changes behind this box as you go.</p>
      <label class="mk-l">Name<input class="field" id="mkName" maxlength="30" value="My theme" autocomplete="off"></label>
      <div class="mk-l">Layout<div class="mk-bases">${themesNow().map(([id, n]) => `<button type="button" class="mk-base${st.theme === id ? ' on' : ''}" data-mk-base="${id}"><span class="th-prev ${id}"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><i class="e"></i><i class="f"></i><i class="g"></i></span>${n}</button>`).join('')}</div></div>
      ${sec('Colours', `<div class="mk-cols">${col('accent', 'Accent')}${col('accent2', 'Second')}${col('btnColor', 'Buttons')}${col('bgColor', 'Background')}${col('textColor', 'Text')}${col('bhColor', 'Black hole')}${col('fallColor', 'What falls')}${col('lyrColor', 'Lyrics')}</div>`, true)}
      ${sec('Background picture', `<div class="mk-pic"><span class="mk-thumb" id="mkThumb"></span><span class="mk-picb"><button type="button" class="btn sm primary" id="mkPic">${ic('upload', 15)}Upload a picture</button><button type="button" class="btn sm ghost" id="mkPicNo">Remove</button></span></div><p class="mk-note" id="mkPicNote"></p>${sl('bgDim', 'Darken the picture')}${sl('bgBlur', 'Blur the picture')}`, true)}
      ${sec('Shape and glass', `${sl('radius', 'Round corners')}${sl('boxTransp', 'See-through boxes')}${sl('btnTransp', 'See-through buttons')}${sl('textTransp', 'See-through text')}${sl('panelBlur', 'Blur behind boxes')}${sl('fontScale', 'Text size')}<div class="mk-tgs">${tg('blur', 'Blur behind boxes')}${tg('oled', 'OLED black')}${tg('noGlow', 'No space glow')}${tg('grayCovers', 'Black-and-white pictures')}${tg('greetCaps', 'Greeting in capitals')}${tg('bgOverNav', 'Background behind the side panel')}${tg('showDate', 'Show the date')}${tg('showTime', 'Show the time')}</div>`)}
      ${sec('Black hole and stars', `<div class="mk-tgs">${tg('bhOn', 'Show the black hole')}${tg('stars', 'Stars')}</div>${sl('bhSize', 'Black hole size')}${sl('bhSpeed', 'Spin speed')}${sl('bhBright', 'Brightness')}${sl('starDensity', 'How many stars')}`)}
      ${sec('What falls', `<label class="mk-l" style="margin-top:4px"><select class="field" data-mk="fallFx" aria-label="What falls">${fx.map(o => `<option value="${esc(o[0])}" ${st.fallFx === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>${sl('fallAmount', 'How much')}${sl('fallSpeed', 'How fast')}${sl('fallSize', 'How big')}`)}
      ${sec('Song lists', `<div class="seg mk-seg">${[['comfortable', 'Comfortable'], ['compact', 'Compact']].map(([v, l]) => `<button type="button" data-mk-den="${v}" class="${st.songDensity === v ? 'on' : ''}">${l}</button>`).join('')}</div>`)}
      <div class="m-row"><button class="btn ghost" id="mkCancel">Cancel</button><button class="btn primary" id="mkSave">Save theme</button></div>`);
    let raf = 0, later = 0;   // (drawn at most once a frame; the heavier redraws wait until the hand rests — dragging a colour stays smooth)
    const M = $('#modal');
    const settle = () => { clearTimeout(later); later = setTimeout(() => { try { renderGHome(); Player.render(true); } catch (e) {} }, 240); };
    const live = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; applySettings(); settle(); }); };
    const back = keep => { cancelAnimationFrame(raf); raf = 0; clearTimeout(later); st.looks = snap.looks || undefined; if (!keep) { for (const k of KEYS) if (snap[k] != null) st[k] = snap[k]; st.myTheme = snap.myTheme || ''; if (snap.myPrev) st.myPrev = snap.myPrev; else delete st.myPrev; } };
    const picPaint = () => { const on = !!(st.bgImage && bgURL), th = $('#mkThumb'); if (!th) return; th.style.backgroundImage = on ? `url("${bgURL}")` : 'none'; th.classList.toggle('none', !on); $('#mkPicNo').disabled = !on; $('#mkPicNote').textContent = pic ? 'This picture is kept with the theme. It stays on this device (a shared code does not carry it).' : on ? 'Using the background you already have in Settings → Background.' : 'No picture: the layout’s own background shows.'; };
    const sync = () => M.querySelectorAll('[data-mk]').forEach(i => { const k = i.dataset.mk; if (i.type === 'checkbox') i.checked = !!st[k]; else if (i.type === 'color') { const v = st[k]; i.value = /^#[0-9a-f]{6}$/i.test(v || '') ? v : st.accent; } else if (i.type === 'range') { i.value = +st[k] || 0; pc(i); } else i.value = st[k]; });
    const holeParts = () => { const on = ['og', 'glass'].includes(st.theme); M.querySelectorAll('.mk-sec').forEach(d => { const t = d.querySelector('summary'); if (t && t.textContent === 'Black hole and stars') d.hidden = !on; }); const c = M.querySelector('input[data-mk="bhColor"]'); if (c && c.closest('.mk-col')) c.closest('.mk-col').hidden = !on; };
    M.querySelectorAll('input[type=range][data-mk]').forEach(pc); picPaint(); holeParts();
    M.querySelectorAll('[data-mk]').forEach(i => { const on = () => { if (i.type === 'range') pc(i); const k = i.dataset.mk, v = clean(k, i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value); if (v === undefined) return; st[k] = v; if (k === 'textColor') st.autoText = false; live(); }; i.addEventListener('input', on); if (i.type === 'checkbox' || i.tagName === 'SELECT') i.addEventListener('change', on); });
    M.querySelectorAll('[data-mk-den]').forEach(b => b.onclick = () => { st.songDensity = b.dataset.mkDen; M.querySelectorAll('[data-mk-den]').forEach(x => x.classList.toggle('on', x === b)); live(); });
    M.querySelectorAll('[data-mk-base]').forEach(b => b.onclick = () => { const id = b.dataset.mkBase; if (!THEME_LOOKS[id]) return; st.theme = id; if (id === 'ink') st.inkNight = false; Object.assign(st, THEME_LOOKS[id]); live(); M.querySelectorAll('[data-mk-base]').forEach(x => x.classList.toggle('on', x === b)); sync(); holeParts(); });
    $('#mkPic').onclick = () => { const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' }); inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; if (!(f.type || '').startsWith('image/')) return toast("That file isn't a picture");
        const u = URL.createObjectURL(f), img = await loadImg(u); if (!img || !img.naturalWidth) { URL.revokeObjectURL(u); return toast("That picture can't be used"); }
        const k = Math.min(1, 2400 / Math.max(innerWidth, innerHeight)), W = Math.round(innerWidth * Math.max(1, devicePixelRatio || 1) * k) || 1920, H = Math.round(innerHeight * Math.max(1, devicePixelRatio || 1) * k) || 1080;
        let c = null; try { c = await cropImage(img, { W, H, title: 'Theme background' }); } catch (e) {} URL.revokeObjectURL(u); if (!$('#mkName') || !c) return;   // (the crop box opens on top; the maker waits underneath and comes back as it was)
        let blob = null; try { blob = dataToBlob(c.toDataURL('image/jpeg', .9)); } catch (er) {} if (!blob) return toast("That picture can't be used");
        pic = blob; picGone = false; st.bgImage = true; showBg(blob); picPaint(); }; inp.click(); };
    $('#mkPicNo').onclick = () => { pic = null; picGone = true; st.bgImage = false; applySettings(); picPaint(); };
    $('#mkCancel').onclick = () => { back(false); paintAll(); closeModal(); again(); loadBg(); };
    $('#mkSave').onclick = async () => { const look = grab(); back(true); st.myPrev = snap.myTheme && snap.myPrev ? snap.myPrev : Object.fromEntries(KEYS.filter(k => snap[k] != null).map(k => [k, snap[k]])); const t = add($('#mkName').value, look, !!pic);
      if (pic) { try { await DB.put('kv', pic, 'mtbg.' + t.id); } catch (e) {} }
      st.myTheme = t.id; paintAll(); closeModal(); again(); loadBg(); toast(`“${t.name}” saved — it’s the theme in use now`); };
  }
  document.addEventListener('click', async e => { const t = e.target.closest ? e.target : null; if (!t) return; let b;
    if ((b = t.closest('[data-mt-use]'))) { if (use(b.dataset.mtUse)) { again(); toast('Theme on'); } }
    else if ((b = t.closest('[data-mt-share]'))) share(b.dataset.mtShare);
    else if ((b = t.closest('[data-mt-del]'))) { const x = list().find(q => q.id === b.dataset.mtDel); if (x && await confirmBox('Delete this theme?', `“${x.name}” is removed from Your themes.${S.settings.myTheme === x.id ? ' It is the theme in use, so Wave goes back to the look you had before it.' : ''} A code you already shared keeps working for whoever has it.`, 'Delete', true)) { remove(x.id); again(); } } });
  return { KEYS, clean, list, isOn, grab, encode, decode, use, leave, add, remove, html, maker, share, useCode, save(){ askName('Save this look as a theme', n => { const st = S.settings; if (!st.myTheme) st.myPrev = grab(); const t = add(n, grab()); st.myTheme = t.id; saveSettings(); again(); toast(`“${t.name}” saved — it’s the theme in use now`); }, 'My theme'); } };
})();

