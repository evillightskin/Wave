// Wave's own check that every screen fits the phone it runs on. It is not part of the app: the automatic try-outs
// (GitHub's iPhone simulator, the Android emulator, and the test browsers) load this file into Wave's page and call
//   await __waveFitRun({ themes: ['og', …] })
// It signs in as a guest if nobody is signed in, makes two short songs and a playlist if there are none, then goes through
// Wave's places in each theme. In each place it looks for: a page wider than the screen, lists that slide sideways,
// buttons off the screen / under the status bar or home bar / covered / cut off / on top of each other, words that do not fit.
(function(){
  var fitAudit = (function (o) {
  o = o || {};
  var vw = window.innerWidth, vh = window.innerHeight, P = [], seenSig = {};
  var probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.documentElement.appendChild(probe);
  var pc = getComputedStyle(probe), num = function (v) { return parseFloat(v) || 0; };
  var sat = o.sat != null ? o.sat : num(pc.paddingTop), sar = o.sar != null ? o.sar : num(pc.paddingRight), sab = o.sab != null ? o.sab : num(pc.paddingBottom), sal = o.sal != null ? o.sal : num(pc.paddingLeft);
  probe.remove();
  var T = 1.5;   // (pixels of tolerance)
  var name = function (e) {
    if (!e || e.nodeType !== 1) return String(e);
    var s = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '');
    if (typeof e.className === 'string' && e.className.trim()) s += '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.');
    var d = ['data-act', 'data-pl-act', 'data-s', 'data-page', 'data-jump', 'data-tog', 'data-seg', 'data-m', 'data-q', 'data-hb'];
    for (var i = 0; i < d.length; i++) if (e.hasAttribute(d[i])) { s += '[' + d[i].slice(5) + '=' + e.getAttribute(d[i]) + ']'; break; }
    return s;
  };
  var path = function (e) { var a = [], n = e; for (var i = 0; i < 3 && n && n.nodeType === 1 && n !== document.body; i++) { a.unshift(name(n)); n = n.parentElement; } return a.join(' > '); };
  var label = function (e) { return ((e.getAttribute && (e.getAttribute('aria-label') || e.getAttribute('data-tip'))) || e.textContent || e.value || e.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 44); };
  var add = function (kind, e, more) {
    var k = kind + '|' + path(e).replace(/\d+/g, '#'); seenSig[k] = (seenSig[k] || 0) + 1; if (seenSig[k] > 2) return;
    var r = e.getBoundingClientRect(); P.push(Object.assign({ kind: kind, where: path(e), text: label(e), box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }, more || {}));
  };
  var css = function (e) { return getComputedStyle(e); };
  var shown = function (e) {
    if (!e.isConnected) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    var dt = e.closest('details:not([open])'); if (dt && !e.closest('summary')) return false;
    if (e.checkVisibility) { try { if (!e.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true, contentVisibilityAuto: true })) return false; } catch (er0) {} }
    var n = e, op = 1; while (n && n.nodeType === 1) { var c = css(n); if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse') return false; op *= +c.opacity; if (n.hidden || n.inert) return false; n = n.parentElement; }
    return op > 0.08;
  };
  var reveal = function (e, at) {
    at = at == null ? 0.5 : at; var n = e.parentElement;
    while (n && n !== document.documentElement) {
      var c = css(n), sy = (c.overflowY === 'auto' || c.overflowY === 'scroll') && n.scrollHeight - n.clientHeight > 1, sx = (c.overflowX === 'auto' || c.overflowX === 'scroll') && n.scrollWidth - n.clientWidth > 1;
      if (sy || sx) {
        var r = e.getBoundingClientRect(), nr = n.getBoundingClientRect();
        if (sy) { var top = Math.max(nr.top, sat), bot = Math.min(nr.bottom, vh - sab); n.scrollTop += (r.top + r.height / 2) - (top + (bot - top) * at); }
        if (sx) n.scrollLeft += (r.left + r.width / 2) - (nr.left + nr.width / 2);
      }
      n = n.parentElement;
    }
  };
  var roomFor = function (e) { var n = e.parentElement; while (n && n !== document.documentElement) { var c = css(n); if ((c.overflowY === 'auto' || c.overflowY === 'scroll') && n.scrollHeight - n.clientHeight > 1) { var nr = n.getBoundingClientRect(); return Math.min(nr.bottom, vh - sab) - Math.max(nr.top, sat); } n = n.parentElement; } return vh - sat - sab; };
  var scrollsX = function (c) { return c.overflowX === 'auto' || c.overflowX === 'scroll'; };
  var scrollsY = function (c) { return c.overflowY === 'auto' || c.overflowY === 'scroll'; };
  var clipsX = function (c) { return c.overflowX !== 'visible'; };
  // the part of the screen in use: an open window on top of everything, or the app itself
  var scope = o.scope ? document.querySelector(o.scope) : null;
  if (!scope) {
    var tops = ['#loudWarn.on', '.confirm.on', '#confirm.on', '#modal.on', '#profPop.on', '#recap', '#car', '#rest.on', '#big.open', '#tos.on', '#lock.on', '#boot:not([hidden])'];
    for (var ti = 0; ti < tops.length && !scope; ti++) { var c0 = document.querySelector(tops[ti]); if (c0 && shown(c0)) scope = c0; }
  }
  if (!scope) scope = document.querySelector('.screen.on') || document.querySelector('#app.on') || document.body;
  var info = { vw: vw, vh: vh, insets: [sat, sar, sab, sal], scope: name(scope), checked: 0, scrollers: [], small: 0, shortened: 0 };

  // 1. nothing may make the page itself wider than the screen
  var de = document.documentElement;
  if (de.scrollWidth > vw + T) P.push({ kind: 'page wider than the screen', where: 'html', by: de.scrollWidth - vw });
  if (document.body.scrollWidth > vw + T && css(document.body).overflowX !== 'hidden') P.push({ kind: 'page wider than the screen', where: 'body', by: document.body.scrollWidth - vw });
  if (window.scrollX > 0 || de.scrollLeft > 0 || document.body.scrollLeft > 0) P.push({ kind: 'page has slid sideways', where: 'window', by: window.scrollX || de.scrollLeft || document.body.scrollLeft });

  // 2. a list that scrolls up and down must not also slide sideways
  var all = [scope].concat([].slice.call(scope.querySelectorAll('*')));
  var hsc = new Set();
  for (var i = 0; i < all.length; i++) {
    var e = all[i]; if (e.clientWidth < 20 || e.clientHeight < 8) continue; var c = css(e);
    if (!(scrollsX(c) || scrollsY(c))) continue; if (!shown(e)) continue;
    var dx = e.scrollWidth - e.clientWidth, dy = e.scrollHeight - e.clientHeight;
    if (dx > T) {
      var meant = e.matches('.s-scroll, .g-scroll, .st2-bar, .n-cmd code') || (scrollsX(c) && (dy <= T || c.overflowY === 'hidden') && e.clientHeight < vh * 0.5 && !e.matches('.m-card, .set-list, .content, .page'));   // a row of cards / chips made to slide sideways
      if (meant) { hsc.add(e); info.scrollers.push(name(e) + ' slides sideways (+' + dx + 'px)'); }
      else add('slides sideways', e, { by: dx });
    }
  }
  var inH = function (e) { var n = e.parentElement; while (n && n !== document.body) { if (hsc.has(n)) return n; n = n.parentElement; } return null; };

  // the things a person reads or presses
  var PRESS = 'button, a[href], input:not([type=hidden]), select, textarea, summary, label, [role=button], [role=tab], [role=switch], [role=slider], [tabindex]:not([tabindex="-1"]), [data-act], [data-pl-act], [data-s], [data-tog], [data-jump], [data-m], .song, .pl-card, .gs-item, .th-card, .seg > *, .chip';
  var press = [].slice.call(scope.querySelectorAll(PRESS)).filter(function (e) {
    if (e.closest('[hidden], [inert], #bh, #inkPal')) return false; if (e.disabled) return false; if (e.matches('.m-bg, .pp-bg, .tos-bg')) return false;
    var r0 = e.getBoundingClientRect(); if (r0.width >= vw * 0.98 && r0.height >= vh * 0.8) return false; if (css(e).pointerEvents === 'none') return false; return shown(e);
  });
  var isLeaf = function (e) { for (var i = 0; i < press.length; i++) if (press[i] !== e && e.contains(press[i])) return false; return true; };
  var hit = function (e, x, y) {
    x = Math.min(vw - 1, Math.max(0, x)); y = Math.min(vh - 1, Math.max(0, y)); var t = document.elementFromPoint(x, y); if (!t) return null;
    if (t === e || e.contains(t) || t.contains(e)) return true;
    if (t.tagName === 'LABEL' && (t.control === e || t.contains(e))) return true;
    var l = e.closest('label'); if (l && l.contains(t)) return true;
    if (e.tagName === 'INPUT' && e.parentElement && e.parentElement.contains(t) && /file|checkbox|radio|range|color/.test(e.type)) return true;
    return t;
  };
  var clipper = function (e) { var n = e.parentElement; while (n && n !== document.documentElement) { var c = css(n); if (clipsX(c) || c.overflowY !== 'visible') return n; n = n.parentElement; } return null; };
  for (var j = 0; j < press.length; j++) {
    var b = press[j]; info.checked++;
    reveal(b);
    var r = b.getBoundingClientRect(), leaf = isLeaf(b), fixedTall = r.height > roomFor(b) - 2;   // (taller than the list it scrolls in: it can never be on screen whole, e.g. a big picture on a phone turned on its side)
    // sideways: inside the screen and clear of the notch side
    if (r.left < sal - T || r.right > vw - sar + T) add(r.right <= 0 || r.left >= vw ? 'off the screen' : 'sticks out sideways', b, { by: Math.round(Math.max(sal - r.left, r.right - (vw - sar))) });
    // up and down: can it be brought fully on screen, clear of the status bar and the home bar?
    else if (!fixedTall && leaf && (r.top < sat - T || r.bottom > vh - sab + T)) add(r.top < sat - T ? 'under the status bar / notch' : 'under the home bar / off the bottom', b, { by: Math.round(Math.max(sat - r.top, r.bottom - (vh - sab))) });
    // covered by something else?
    if (leaf && !fixedTall && r.width > 3 && r.height > 3 && r.right > 0 && r.left < vw && r.bottom > 0 && r.top < vh) {
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, h1 = hit(b, cx, cy);
      if (h1 !== true) { var tries = [0.2, 0.8, 0.08, 0.92, 0.35, 0.65]; for (var tq = 0; tq < tries.length && h1 !== true; tq++) { reveal(b, tries[tq]); var r9 = b.getBoundingClientRect(); if (r9.top < sat - T || r9.bottom > vh - sab + T) continue; var h9 = hit(b, r9.left + r9.width / 2, r9.top + r9.height / 2); if (h9 === true) { h1 = true; r = r9; cx = r.left + r.width / 2; cy = r.top + r.height / 2; } } }
      if (h1 !== true) {
        var q = [[r.left + Math.min(8, r.width / 4), cy], [r.right - Math.min(8, r.width / 4), cy]], ok = false;
        for (var qi = 0; qi < q.length; qi++) if (hit(b, q[qi][0], q[qi][1]) === true) ok = true;
        if (!(h1 && h1.closest && h1.closest('.n-menu, .fd-list, .menu.on, .pop.on'))) add(ok ? 'partly covered' : 'covered', b, { by: h1 ? path(h1) : 'nothing there' });   // (an open drop-down list lying over what is under it is how a list works)
      }
    }
    // cut off by the box it sits in
    var cl = clipper(b);
    if (cl && leaf) {
      var cr = cl.getBoundingClientRect(), over = Math.max(cr.left - r.left, r.right - cr.right);
      if (over > T + 0.5 && !hsc.has(cl) && !inH(b)) add('cut off at the side', b, { by: Math.round(over), box2: name(cl) });
    }
    // its own words do not fit inside it
    if (leaf && /^(BUTTON|A|LABEL|SUMMARY)$/.test(b.tagName) || (leaf && b.matches('[role=button], [role=tab], .chip, .gs-item'))) {
      var cb = css(b), wide = b.scrollWidth - b.clientWidth, tall = b.scrollHeight - b.clientHeight;
      if (wide > T) { if (cb.textOverflow === 'ellipsis' && clipsX(cb)) { info.shortened++; if (!b.closest('.song, .pl-card, .pb-meta, .pb-who, .big-info, .nc-meta, .g-card, .cm-row')) add('label shortened with …', b, { by: wide }); } else add(clipsX(cb) ? 'words cut off' : 'words spill out', b, { by: wide }); }
      else if (tall > 3 && cb.overflowY !== 'visible' && b.clientHeight > 0) add('words cut off (too tall)', b, { by: tall });
      else {   // a child with "…" inside a button: the label was shortened
        var kids = b.querySelectorAll('*'); for (var ki = 0; ki < kids.length; ki++) { var kc = css(kids[ki]); if (kc.textOverflow === 'ellipsis' && kids[ki].scrollWidth - kids[ki].clientWidth > T) { info.shortened++; if (b.tagName === 'BUTTON' && !b.closest('.song, .pl-card, .pb-meta, .big-info, .nc-meta')) add('label shortened with …', b, { by: kids[ki].scrollWidth - kids[ki].clientWidth }); break; } }
      }
    }
    if (leaf && Math.min(r.width, r.height) < 24 && !/^(LABEL|A)$/.test(b.tagName) && !(b.tagName === 'INPUT' && /checkbox|radio/.test(b.type))) info.small++;
  }

  // 3. words anywhere that stick out of the screen or are cut by their box
  var tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, null), tn, texts = [];
  while ((tn = tw.nextNode())) { if (tn.textContent.trim().length < 2) continue; var pe = tn.parentElement; if (!pe || pe.closest('script, style, [hidden], #bh, #inkPal, svg')) continue; texts.push(tn); }
  for (var ti2 = 0; ti2 < texts.length; ti2++) {
    var te = texts[ti2].parentElement; if (!shown(te)) continue;
    var cst = css(te);
    if (cst.textOverflow === 'ellipsis') {   // shortened with "…" on purpose (a long song name): fine, unless almost nothing of it is left
      if (te.clientWidth > 0 && te.clientWidth < 64 && te.scrollWidth - te.clientWidth > 8) add('name squeezed to almost nothing', te, { by: te.clientWidth });
      continue;
    } var anc = te.closest('.song, .pl-card');
    reveal(te);
    var rg = document.createRange(); rg.selectNodeContents(texts[ti2]); var rr = rg.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue;
    if (inH(te)) continue;
    var ell = false, n2 = te; for (var up = 0; up < 3 && n2; up++) { var c2 = css(n2); if (c2.textOverflow === 'ellipsis' || c2.webkitLineClamp !== 'none' && c2.webkitLineClamp) { ell = true; break; } n2 = n2.parentElement; }
    if (ell) continue;
    if (rr.left < -T || rr.right > vw + T) { add('words run off the screen', te, { by: Math.round(Math.max(-rr.left, rr.right - vw)) }); continue; }
    var cl2 = clipper(te); if (cl2 && clipsX(css(cl2)) && !hsc.has(cl2)) { var c2r = cl2.getBoundingClientRect(), ov = Math.max(c2r.left - rr.left, rr.right - c2r.right); if (ov > 2.5) add('words cut by their box', te, { by: Math.round(ov), box2: name(cl2) }); }
    if (te.scrollWidth - te.clientWidth > 2 && clipsX(cst) && cst.display !== 'inline') add('words cut off', te, { by: te.scrollWidth - te.clientWidth });
  }

  // 4. buttons on top of one another (looked at as the screen stands, top to bottom of each list)
  var scr = [].slice.call(scope.querySelectorAll('*')).filter(function (e) { var c = css(e); return scrollsY(c) && e.scrollHeight - e.clientHeight > 4 && shown(e); });
  if (scrollsY(css(scope)) && scope.scrollHeight - scope.clientHeight > 4) scr.unshift(scope);
  var leafs = press.filter(isLeaf);
  var listOf = function (e) { var n = e.parentElement; while (n && n !== scope && n !== document.body) { var c = css(n); if (scrollsY(c) && n.scrollHeight - n.clientHeight > 4) return n; n = n.parentElement; } return scope; };
  var lists = new Map(); 
  var overlapPass = function () {
    var vis = []; for (var i = 0; i < leafs.length; i++) { var r = leafs[i].getBoundingClientRect(); if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw || r.width < 3) continue; if (hit(leafs[i], r.left + r.width / 2, r.top + r.height / 2) !== true) continue; vis.push([leafs[i], r]); }
    for (var a = 0; a < vis.length; a++) for (var b2 = a + 1; b2 < vis.length; b2++) {
      var A = vis[a], B = vis[b2]; if (A[0].contains(B[0]) || B[0].contains(A[0])) continue;
      if (A[0].closest('.n-menu, .fd-list, .menu.on, .pop.on') || B[0].closest('.n-menu, .fd-list, .menu.on, .pop.on')) continue;   // (an open drop-down list lies over other things: that is how it works)
      if (!lists.has(A[0])) lists.set(A[0], listOf(A[0])); if (!lists.has(B[0])) lists.set(B[0], listOf(B[0])); if (lists.get(A[0]) !== lists.get(B[0])) continue;
      var ox = Math.min(A[1].right, B[1].right) - Math.max(A[1].left, B[1].left), oy = Math.min(A[1].bottom, B[1].bottom) - Math.max(A[1].top, B[1].top);
      if (ox > 4 && oy > 4) add('on top of each other', A[0], { by: Math.round(Math.min(ox, oy)), other: path(B[0]) });
    }
  };
  for (var si = 0; si < scr.length; si++) scr[si].scrollTop = 0;
  overlapPass();
  var main = scr[0];
  if (main) { var steps = 0; while (main.scrollTop + main.clientHeight < main.scrollHeight - 2 && steps < 14) { main.scrollTop += Math.round(main.clientHeight * 0.8); steps++; overlapPass(); } main.scrollTop = 0; }

  // 5. the fixed parts (top bar, player bar, bottom bar, a window's card) keep clear of the status bar and the home bar
  var fixed = [].slice.call(scope.querySelectorAll('.nav, .pbar, .topbar, .m-card, .pp-box, .selbar, .tos-card, #toast.on')).filter(shown);
  for (var fi = 0; fi < fixed.length; fi++) {
    var f = fixed[fi], fr = f.getBoundingClientRect(), fc = css(f);
    if (fr.left < -T || fr.right > vw + T) add('wider than the screen', f, { by: Math.round(Math.max(-fr.left, fr.right - vw)) });
    if (f.matches('.m-card, .pp-box, .tos-card')) { if (fr.top < sat - T) add('window starts under the status bar', f, { by: Math.round(sat - fr.top) }); if (fr.bottom > vh + T) add('window runs off the bottom', f, { by: Math.round(fr.bottom - vh) }); }
  }
  info.hidden = [];
  var hs = [document.documentElement, document.body].concat([].slice.call(document.querySelectorAll('#app, .screen.on, .main-col, #modal, #big, .m-card, .content')));
  for (var hi = 0; hi < hs.length; hi++) { var he = hs[hi]; if (!he) continue; var hc = css(he); if (he.scrollTop > 0 && !(hc.overflowY === 'auto' || hc.overflowY === 'scroll')) add('pushed out of place (scrolled though it should not scroll)', he, { by: he.scrollTop });
    if ((hc.overflowY === 'hidden' || hc.overflowY === 'clip') && he.scrollHeight - he.clientHeight > 2) info.hidden.push(name(he) + ' +' + (he.scrollHeight - he.clientHeight)); }
  if (window.scrollY > 0) P.push({ kind: 'page has slid up', where: 'window', by: window.scrollY });
  info.problems = P.length;
  return { problems: P, info: info };
});
  var sleep = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  var until = async function(f, ms){ var t = Date.now(); while (Date.now() - t < (ms || 15000)) { try { if (f()) return true; } catch (e) {} await sleep(150); } return false; };
  var $ = function(s){ return document.querySelector(s); }, $$ = function(s){ return [].slice.call(document.querySelectorAll(s)); };
  var seen = function(e){ return !!e && e.offsetWidth > 0; };
  var wav = function(name, secs, hz){ var sr = 22050, n = sr * secs, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), W = function(o, t){ for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    W(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); W(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); W(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * hz * i / sr) * 9000, true);
    return new File([b], name, { type: 'audio/wav' }); };
  // nothing still sliding or fading, no message in the way
  var settle = async function(){
    await sleep(160);
    await until(function(){ try { var run = document.getAnimations().filter(function(a){ if (a.playState !== 'running' || !a.effect) return false; var t = a.effect.getComputedTiming(); return isFinite(t.iterations) && isFinite(t.endTime) && t.endTime < 9000; }); if (run.length) return false; } catch (e) {} return true; }, 5000);
    var t = $('#toast'); if (t) t.classList.remove('on'); var ap = $('#asPill.on'); if (ap) ap.classList.remove('on');
    await sleep(120);
  };
  var calm = async function(){
    for (var i = 0; i < 4; i++) {
      try { WaveAPI.closeModal && WaveAPI.closeModal(); } catch (e) {}
      $$('#loudWarn.on [data-loud=back], .confirm.on [data-no], #confirm.on [data-c=no], #modal.on [data-m=close]').forEach(function(b){ b.click(); });
      try { if ($('#big.open') && WaveAPI.Player.closeBig) WaveAPI.Player.closeBig(); } catch (e) {}
      ['car', 'recap'].forEach(function(id){ var e = document.getElementById(id); if (e) { var x = e.querySelector('[data-car=close], .rc-x, [data-rc=close]'); if (x) x.click(); } });
      $$('#rest.on, #profPop.on, #assist.on').forEach(function(e){ var x = e.querySelector('[data-pp=close], .pp-x, [data-as=close], [data-rest=out]'); if (x) x.click(); });
      var d = $$('.selbar [data-sel=done]').filter(seen)[0]; if (d) d.click();
      if (!($('#modal.on') || $('#car') || $('#big.open') || $('#recap') || $('#rest.on, #profPop.on, #assist.on'))) break;
      try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch (e) {}
      await sleep(220);
    }
    await sleep(100);
  };
  var go = async function(page){ await calm(); var b = $('.nav button[data-page=' + page + ']'); if (b) b.click(); await sleep(420); };
  var click = function(sel, nth){ var e = $$(sel).filter(seen)[nth || 0]; if (!e) return false; try { e.scrollIntoView({ block: 'center' }); } catch (er) {} e.click(); return true; };
  var byText = function(root, rx){ var r = new RegExp(rx, 'i'); var e = $$(root + ' button, ' + root + ' [role=button], ' + root + ' a').filter(seen).filter(function(x){ return r.test((x.textContent || '').trim()) || r.test(x.getAttribute('aria-label') || ''); })[0]; if (!e) return false; try { e.scrollIntoView({ block: 'center' }); } catch (er) {} e.click(); return true; };

  window.__waveFitRun = async function(o){
    o = o || {}; var A = window.WaveAPI, R = { vw: innerWidth, vh: innerHeight, ua: navigator.userAgent.slice(0, 120), themes: {}, notes: [], t0: Date.now() };
    var slim = function(r){ return { n: r.info.checked, in: r.info.scope, p: r.problems.slice(0, 8).map(function(q){ return [q.kind, q.where, (q.text || '').slice(0, 30), q.by, q.box, q.box2 || q.other || '']; }), more: Math.max(0, r.problems.length - 8) }; };
    var places, look = async function(name){
      window.__fitAt = name + ' @' + Math.round((Date.now() - R.t0) / 1000) + 's';   // (how far the check has come, for whoever is watching from outside)
      await settle(); var r;
      for (var i = 0; i < 4; i++) { try { r = fitAudit({}); } catch (e) { r = { problems: [{ kind: 'AUDIT FAILED', where: String(e).slice(0, 160) }], info: { checked: 0, scope: '?' } }; } if (r.info.checked > 0 || i === 3) break; await sleep(800); }
      if (!R.insets) R.insets = r.info.insets;
      places[name] = slim(r);
    };
    try {
      if (!(await until(function(){ return window.WaveAPI && WaveAPI.S; }, 30000))) { R.notes.push('Wave did not start'); return R; }
      A = window.WaveAPI;
      await until(function(){ var b = document.getElementById('boot'); return !b || b.hidden; }, 20000); await sleep(800);
      if (!A.S.user) {
        places = R.start = {};
        if (seen($('#guestBtn'))) { await look('sign-in'); $('#guestBtn').click(); await sleep(900); }
        if ($('#tos.on')) { await look('terms'); $('#tosChk').click(); $('#tosAgree').click(); }
        await until(function(){ return $('#app.on') && A.S.user; }, 15000); await sleep(1500);
        if ($('#modal.on')) { await look('welcome'); $$('#modal.on [data-m=close]').forEach(function(b){ b.click(); }); await sleep(400); }
        if (await until(function(){ var h = $('#modal.on h3'); return h && /iPhone/.test(h.textContent); }, 4500)) { await look('iphone-note'); $$('#modal.on [data-m=close]').forEach(function(b){ b.click(); }); await sleep(400); }
      }
      if (!$('#app.on') || !A.S.user) { R.notes.push('not signed in'); return R; }
      await calm();
      if (A.S.media.length < 2) {
        var n0 = A.S.media.length, dt = new DataTransfer();
        dt.items.add(wav('An Extraordinarily Long Band Name That Keeps On Going - The Longest Song Title You Have Ever Seen In A Music Player (Extended Remix).wav', 8, 440)); dt.items.add(wav('Fit Check - Tone B.wav', 8, 660)); dt.items.add(wav('Fit Check - Tone C.wav', 8, 550));
        var inp = $('#fileIn'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
        await until(function(){ return A.S.media.length >= n0 + 3; }, 30000); await sleep(900);
      }
      var ids = A.S.media.map(function(m){ return m.id; }), pl = (A.S.playlists.filter(function(p){ return p.user === A.S.user && p.songs && p.songs.length; })[0] || {}).id;
      if (!pl) { var now = Date.now(), mk = function(name, songs, k){ var p = { id: 'pl' + (now + k), user: A.S.user, name: name, icon: null, iconType: '', songs: songs, fx: { reverb: 0, room: 'hall' }, pinned: false, created: now, updated: now }; A.S.playlists.push(p); return A.DB.put('playlists', p).then(function(){ return p.id; }); };
        pl = await mk('Alpha', ids, 0); await mk('A Playlist With A Really Very Long Name For Late Night Drives Home', ids.slice(0, 2), 1); }
      A.Player.start(ids, { type: 'playlist', id: pl }, ids[0]); await sleep(1200); try { if (A.Player.isPlaying()) A.Player.toggle(); } catch (e) {}
      var openPl = function(){ A.S.openPl = pl; A.renderPlaylistsPage(); };
      var big = async function(){ A.Player.openBig(); await until(function(){ var b = $('#big.open'); return b && Math.abs(b.getBoundingClientRect().top) < 2; }, 8000); await sleep(250); };
      var themes = o.themes || [A.S.settings.theme || 'og'], first = A.S.settings.theme;
      for (var ti = 0; ti < themes.length; ti++) {
        var th = themes[ti]; places = R.themes[th] = {};
        try { if (th === 'white' || th === 'black') { A.Ink.setHour(th === 'white' ? 12 : 22); A.pickTheme('ink'); } else A.pickTheme(th); } catch (e) { R.notes.push('theme ' + th + ': ' + String(e).slice(0, 80)); continue; }
        await sleep(1300);
        await go('home'); await look('home');
        if (click('#qTools')) { await sleep(450); await look('home:tools'); }
        await go('home'); if (click('.song[data-ctx=queue] [data-s=edit]')) { await sleep(450); await look('home:edit-song'); }
        await go('home'); if (click('#selBtn')) { await sleep(450); await look('home:select'); }
        await go('playlists'); A.S.openPl = null; A.renderPlaylistsPage(); await sleep(350); await look('playlists');
        if (byText('#page-playlists', 'new playlist')) { await sleep(500); await look('playlists:new'); }
        await go('playlists'); openPl(); await sleep(450); await look('playlist');
        if (byText('#page-playlists', '^more$')) { await sleep(450); await look('playlist:more'); }
        await go('playlists'); openPl(); await sleep(350); if (byText('#page-playlists', '^select$')) { await sleep(400); await look('playlist:select'); }
        await calm(); await big(); await look('big');
        if (click('#big [data-pl-act=lyrics]')) { await sleep(500); await look('big:lyrics'); }
        await calm(); await big(); if (click('#big [data-pl-act=sleep]')) { await sleep(500); await look('big:sleep'); }
        await go('cinema'); await look('cinema');
        await go('community'); await look('community');
        await go('settings'); await sleep(250); await look('settings');
        var groups = $$('.gs-item[data-jump]').map(function(e){ return e.dataset.jump; }), want = o.groups || (ti === 0 ? groups : ['account', 'playback', 'themes', 'appearance', 'about', 'backup']);
        for (var gi = 0; gi < groups.length; gi++) { if (want.indexOf(groups[gi]) < 0) continue; await go('settings'); A.openSetAt(groups[gi]); await sleep(450); await look('settings:' + groups[gi]); }
        await go('home');
      }
      try { A.pickTheme(first || 'og'); await sleep(600); await go('home'); } catch (e) {}
      // the page itself must have nothing to scroll, and no list may show a scrollbar
      var de = document.documentElement, b = document.body; window.scrollTo(0, 240); b.scrollTop = 240; de.scrollTop = 240;
      var atOnce = [window.scrollY, b.scrollTop, de.scrollTop], appAt = Math.round(($('#app') || b).getBoundingClientRect().top); await sleep(600);
      // "moved" = where the page is a moment after being pushed (it must be back at 0); "atOnce" = straight after the push
      R.root = { moved: [window.scrollY, b.scrollTop, de.scrollTop], atOnce: atOnce, appTopAtOnce: appAt, appTop: Math.round(($('#app') || b).getBoundingClientRect().top), doc: [de.scrollHeight, de.clientHeight, innerHeight], overflow: [getComputedStyle(de).overflowY, getComputedStyle(b).overflowY] };
      window.scrollTo(0, 0); b.scrollTop = 0; de.scrollTop = 0;
      R.layout = { phone: matchMedia('(max-width:899px),(max-height:500px) and (orientation:landscape) and (hover:none)').matches, hoverNone: matchMedia('(hover:none)').matches, navAlongBottom: (function(){ var n = $('.nav'); if (!n) return null; var r = n.getBoundingClientRect(); return r.width > r.height; })() };
      var c = $('#content'); R.bars = c ? { scrollbarWidth: getComputedStyle(c).scrollbarWidth, webkit: (function(){ try { return getComputedStyle(c, '::-webkit-scrollbar').display; } catch (e) { return 'n/a'; } })(), taken: c.offsetWidth - c.clientWidth } : null;
      R.done = true;
    } catch (e) { R.crash = String(e && e.stack || e).slice(0, 400); }
    R.ms = Date.now() - R.t0; var tot = 0; Object.keys(R.themes).forEach(function(t){ Object.keys(R.themes[t]).forEach(function(p){ tot += R.themes[t][p].p.length + R.themes[t][p].more; }); }); R.total = tot;
    return R;
  };
})();
