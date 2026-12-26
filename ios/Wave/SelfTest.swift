// Only used by GitHub's automatic check of the app (started with -WaveSelfTest YES): the page tries itself out —
// guest sign-in, two songs made on the spot, a playlist, play, next, every tab — and hands back what happened.
enum SelfTest {
    static let script = #"""
(function(){ if (window.__waveSelfTest) return; window.__waveSelfTest = true;
  var R = { errs: [], steps: {}, t0: Date.now(), url: location.href, ua: navigator.userAgent };
  addEventListener('error', function(e){ R.errs.push(String(e.message).slice(0, 200) + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno); });
  addEventListener('unhandledrejection', function(e){ R.errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason).slice(0, 200)); });
  var send = function(){ try { R.ms = Date.now() - R.t0; window.webkit.messageHandlers.wave.postMessage({ selftest: JSON.stringify(R) }); } catch (e) {} };
  var sleep = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  var until = async function(f, ms){ var t = Date.now(); while (Date.now() - t < (ms || 20000)) { try { if (f()) return true; } catch (e) {} await sleep(250); } return false; };
  var wav = function(name, secs, hz){ var sr = 22050, n = sr * secs, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), W = function(o, t){ for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    W(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); W(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); W(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * hz * i / sr) * 9000, true);
    return new File([b], name, { type: 'audio/wav' }); };
  (async function(){
    try {
      R.steps.api = await until(function(){ return window.WaveAPI && WaveAPI.S; }, 30000);
      R.flag = !!window.WaveIOSApp; R.standalone = navigator.standalone === true; R.build = window.WaveAPI ? WaveAPI.build : null;
      await until(function(){ var b = document.getElementById('boot'); return !b || b.hidden; }, 20000);
      await sleep(1200);
      R.screen = [].map.call(document.querySelectorAll('.screen.on'), function(e){ return e.id; });
      R.vw = innerWidth; R.vh = innerHeight;
      R.before = { user: !!(R.steps.api && WaveAPI.S.user), songs: R.steps.api && WaveAPI.S.media ? WaveAPI.S.media.length : 0 };   // (a second start: still signed in, the songs still there?)
      if (R.steps.api && !WaveAPI.S.user) {
        var g = document.querySelector('#guestBtn');
        if (g && g.offsetWidth) { g.click(); await sleep(900); if (document.querySelector('#tos.on')) { document.querySelector('#tosChk').click(); document.querySelector('#tosAgree').click(); } }
      }
      R.steps.inApp = await until(function(){ return document.querySelector('#app.on') && WaveAPI.S.user; }, 15000);
      if (R.steps.inApp) {
        await sleep(1200);
        [].forEach.call(document.querySelectorAll('[data-m=close]'), function(b){ b.click(); });
        var n0 = WaveAPI.S.media.length, dt = new DataTransfer(); dt.items.add(wav('Self Test - Tone A.wav', 8, 440)); dt.items.add(wav('Self Test - Tone B.wav', 8, 660));
        var inp = document.querySelector('#fileIn'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
        R.steps.songs = await until(function(){ return WaveAPI.S.media.length >= n0 + 2; }, 30000);
        var ids = WaveAPI.S.media.map(function(m){ return m.id; }), now = Date.now();
        var p = { id: 'pl' + now, user: WaveAPI.S.user, name: 'Self test', icon: null, iconType: '', songs: ids, fx: { reverb: 0, room: 'hall' }, pinned: false, created: now, updated: now };
        await WaveAPI.DB.put('playlists', p); WaveAPI.S.playlists.push(p);
        WaveAPI.Player.start(ids, { type: 'playlist', id: p.id }, ids[0]); await sleep(4500);
        var P = WaveAPI.Player;
        R.play = { playing: P.isPlaying(), t: +P.pos().t.toFixed(2), d: P.pos().d, title: (P.cur() || {}).title };
        P.next(); await sleep(2500);
        R.next = { playing: P.isPlaying(), t: +P.pos().t.toFixed(2), title: (P.cur() || {}).title };
        R.pages = {};
        var names = ['playlists', 'cinema', 'community', 'settings', 'home'];
        for (var i = 0; i < names.length; i++) { var b = document.querySelector('.nav button[data-page=' + names[i] + ']'); if (b) { b.click(); await sleep(700); R.pages[names[i]] = !!document.querySelector('#page-' + names[i]); } }
        R.volMax = P.volMax(); R.fx = WaveAPI.S.settings.fxEngine;
        R.mediaSession = !!(navigator.mediaSession && navigator.mediaSession.metadata);
      }
      R.sw = { has: 'serviceWorker' in navigator, ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller) };
      try { R.sw.regs = (await navigator.serviceWorker.getRegistrations()).length; } catch (e) { R.sw.err = String(e).slice(0, 120); }
      R.idb = !!window.indexedDB; R.share = typeof navigator.share; R.audioSession = navigator.audioSession ? String(navigator.audioSession.type) + '/' + String(navigator.audioSession.state) : 'none';
      R.sat = getComputedStyle(document.documentElement).getPropertyValue('--sat');
      if (window.__waveFitThemes && R.steps.inApp) {   // does every screen fit this phone? (tools/phone-fit.js)
        try { var src = await (await fetch(new URL('tools/phone-fit.js', location.href))).text(); (0, eval)(src); R.fit = await window.__waveFitRun({ themes: window.__waveFitThemes }); }
        catch (e) { R.fitError = String(e && e.message || e).slice(0, 200); }
      }
      R.done = true;
    } catch (e) { R.crash = String(e && e.stack || e).slice(0, 500); }
    send();
  })();
  setTimeout(function(){ if (!R.done) { R.timeout = true; send(); } }, window.__waveFitThemes ? 1500000 : 110000);
})();
"""#
}
