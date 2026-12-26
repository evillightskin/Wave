#!/usr/bin/env python3
# Tries three things out in an Android emulator (on GitHub's machines; not part of the app):
#   update.py old  <test app with an OLD Wave inside>
#        how it used to be: an old Wave's pages only show the newer Wave after the app is closed and opened again
#   update.py new  <test app with THIS Wave inside, marked as an older build>
#        how it is now: the newer Wave from the website is used by itself, with nothing touched and no song loaded
#   update.py late <test app with THIS Wave inside, marked as an older build>
#        opened with the internet off, which comes back a little later: the app looks again by itself
#   update.py play <test app>
#        the notification's Pause and Play reach Wave while it is in the background (as after another app took the sound),
#        and what a phone call does
import json, re, sys, time, urllib.request
from run import adb, Page, shot, PKG

BUILD = "(function(){ var m = document.documentElement.innerHTML.match(/const APP_VERSION = \\d+, BUILD = (\\d+);/); return m ? +m[1] : 0 })()"
fails = []
def ck(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else ' — ' + str(info)[:600]))
    if not ok: fails.append(name)

def why():
    """what Android itself logged about Wave lately (printed when something did not go as expected)"""
    try:
        print('   Wave running as:', adb('shell', 'pidof', PKG).strip() or 'not running', '| on screen:', ' ¦ '.join(l.strip()[:130] for l in adb('shell', 'dumpsys', 'activity', 'activities').splitlines() if re.search(r'topResumedActivity|mResumedActivity', l))[:300])
        print('   crash log:', ' ¦ '.join(l[-220:] for l in adb('logcat', '-d', '-b', 'crash', '-t', '40').splitlines())[-2600:] or 'empty')
        print('   Android said:', ' ¦ '.join(l[-200:] for l in adb('logcat', '-d', '-t', '4000').splitlines() if re.search(r'AndroidRuntime|FATAL|lightskinsuicide|has died|Killing|ANR in|Force stop|OutOfMemory|render process|RenderProcessGone|Scheduling restart|WaveUpdate', l, re.I))[-3800:])
    except Exception as e: print('   (could not read the log:', e, ')')

def live():
    try: return int(re.search(r'wave-mp4-v(\d+)', urllib.request.urlopen('https://evillightskin.github.io/Wave/sw.js?t=%d' % time.time(), timeout=20).read().decode()).group(1))
    except Exception as e: print('could not read the website:', e); return 0
def start(apk, wait=3):
    adb('uninstall', PKG, t=120); adb('logcat', '-c'); print('install:', adb('install', '-r', apk, t=240).strip()[-40:])
    adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(wait)
    return Page()
def files(): return [x for x in adb('shell', 'run-as', PKG, 'ls', 'files/wave-web').split() if x.startswith('web-')]
def build_of(page):
    try: return page.js(BUILD, again=False)
    except Exception:
        try: page.connect(); return page.js(BUILD, again=False)
        except Exception as e: return 'gone: ' + str(e)[:60]

def old(apk):
    now = live(); page = start(apk, 10); b0 = build_of(page); print('the website has build', now, '| the app opens as build', b0)
    ck('the test app opens with the old Wave that is inside it', isinstance(b0, int) and 0 < b0 < now, [b0, now])
    got = []
    for _ in range(40):
        got = files()
        if f'web-{now}' in got: break
        time.sleep(3)
    ck('the app downloads the newer Wave from the website by itself', f'web-{now}' in got, got)
    time.sleep(5); b1 = build_of(page)
    ck('an old Wave on the screen stays as it is until the app is opened again (how it has always been)', b1 == b0, [b0, b1])
    adb('shell', 'am', 'force-stop', PKG); time.sleep(2); adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(12)
    page = Page(); b2 = build_of(page)
    ck('closed and opened again: the newer Wave is the one on the screen', b2 == now, [b2, now])
    shot('update-old')

def new(apk):
    now = live(); page = start(apk, 2); seen = []; t0 = time.time(); first = None
    while time.time() - t0 < 120:
        b = build_of(page); t = round(time.time() - t0)
        if not seen or seen[-1][1] != b: seen.append([t, b])
        if first is None and isinstance(b, int) and b: first = b
        if b == now: break
        time.sleep(1.5)
    print('the website has build', now, '| builds on the screen, by the second:', seen)
    kind = page.js("(performance.getEntriesByType('navigation')[0] || {}).type || ''")
    ck('the test app opens with a Wave marked as older than the website\'s', isinstance(first, int) and 0 < first < now, [first, now])
    ck('with nothing touched and no song loaded, the newer Wave is on the screen by itself (no closing and opening)', bool(seen) and seen[-1][1] == now, seen)
    if not (seen and seen[-1][1] == now): print('   files kept by the app:', files(), '| the page says:', page.js("JSON.stringify({ touched: !WaveAPI.AndUp.untouched(), waiting: WaveAPI.AndUp.waiting, apply: typeof WaveAndroid.apply, song: !!WaveAPI.Player.cur() })")); why()
    ck('…because the page was loaded again by the app (not by starting it again)', kind == 'reload' or (first == now), kind)
    pid = adb('shell', 'pidof', PKG).strip(); print('   took about', seen[-1][0] if seen else '?', 'seconds; Wave still running as', pid)
    shot('update-new')

def late(apk):
    now = live()
    adb('uninstall', PKG, t=120); adb('logcat', '-c'); print('install:', adb('install', '-r', apk, t=240).strip()[-40:])
    adb('shell', 'svc', 'wifi', 'disable'); adb('shell', 'svc', 'data', 'disable'); time.sleep(5)
    print('   internet switched off; the phone can reach the website:', 'yes' if '1 received' in adb('shell', 'ping', '-c', '1', '-W', '3', 'github.com') else 'no')
    adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(10)
    page = Page(); b0 = build_of(page)
    ck('opened with no internet: the Wave that is inside the app is on the screen', isinstance(b0, int) and 0 < b0 < now, [b0, now])
    time.sleep(5); b1 = build_of(page); adb('shell', 'svc', 'wifi', 'enable'); adb('shell', 'svc', 'data', 'enable'); t0 = time.time(); seen = [[0, b1]]
    while time.time() - t0 < 170:
        b = build_of(page)
        if seen[-1][1] != b: seen.append([round(time.time() - t0), b])
        if b == now: break
        time.sleep(2)
    print('   builds on the screen, by the second after the internet came back:', seen)
    ck('the internet comes back a little later: the app looks again by itself and the newer Wave is on the screen (it used to give up until the next opening)', seen[-1][1] == now, seen)
    shot('update-late')

SETUP = r"""(async function(){
  var sleep = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }, $ = function(s){ return document.querySelector(s); };
  var until = async function(f, ms){ var t = Date.now(); while (Date.now() - t < (ms || 15000)) { try { if (f()) return true; } catch (e) {} await sleep(150); } return false; };
  var wav = function(name, secs, hz){ var sr = 8000, n = sr * secs, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = function(o, s){ for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin(i / sr * hz * 6.283) * 9000), true); return new File([b], name, { type: 'audio/wav' }); };
  if (!(await until(function(){ return window.WaveAPI && WaveAPI.S; }, 30000))) return 'Wave did not start';
  var A = WaveAPI; await until(function(){ var b = document.getElementById('boot'); return !b || b.hidden; }, 20000); await sleep(800);
  if (!A.S.user) { if ($('#guestBtn')) { $('#guestBtn').click(); await sleep(900); } if ($('#tos.on')) { $('#tosChk').click(); $('#tosAgree').click(); } await until(function(){ return $('#app.on') && A.S.user; }, 15000); await sleep(1500); }
  document.querySelectorAll('#modal.on [data-m=close]').forEach(function(b){ b.click(); }); await sleep(400);
  if (!$('#app.on') || !A.S.user) return 'not signed in';
  var gaps = function(name){ var sr = 8000, plan = [[3, 0], [6, 440], [6, 0], [6, 550], [5, 0]], secs = 26, n = sr * secs, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = function(o, s){ for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    var i = 0; plan.forEach(function(x){ for (var k = 0; k < sr * x[0]; k++, i++) v.setInt16(44 + i * 2, x[1] ? Math.round(Math.sin(i / sr * x[1] * 6.283) * 9000) : 0, true); }); return new File([b], name, { type: 'audio/wav' }); };
  var dt = new DataTransfer(); dt.items.add(wav('Try Out - One.wav', 240, 440)); dt.items.add(wav('Try Out - Two.wav', 240, 550)); dt.items.add(gaps('Try Out - Gaps.wav'));
  var inp = $('#fileIn'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  if (!(await until(function(){ return A.S.media.length >= 3; }, 40000))) return 'the songs did not come in'; await sleep(900);
  var ids = A.S.media.filter(function(m){ return !/Gaps/.test(m.title); }).map(function(m){ return m.id; }), now = Date.now(), p = { id: 'pl' + now, user: A.S.user, name: 'Alpha', icon: null, iconType: '', songs: ids, fx: { reverb: 0, room: 'hall' }, pinned: false, created: now, updated: now };
  A.S.playlists.push(p); await A.DB.put('playlists', p); A.Player.start(ids, { type: 'playlist', id: p.id }, ids[0]); await sleep(2500);
  return 'ok';
})()"""
STATE = "JSON.stringify({ playing: WaveAPI.Player.isPlaying(), t: Math.round(WaveAPI.Player.pos().t * 10) / 10, hidden: document.hidden, song: (WaveAPI.Player.cur() || {}).title })"
def state(page): return json.loads(page.js(STATE))
def moving(page, secs=4):
    a = state(page); time.sleep(secs); b = state(page); return b['playing'] and b['t'] > a['t'] + secs * 0.5, [a, b]

def play(apk):
    page = start(apk, 12); r = page.js(SETUP); print('set up:', r)
    ok, s = moving(page); ck('a song plays in the app', r == 'ok' and ok, s)
    note = lambda: ' '.join(re.findall(r'(?:state=PlaybackState \{state=\w+\(\d+\)|active=\w+)', adb('shell', 'dumpsys', 'media_session'))[:4])
    adb('shell', 'input', 'keyevent', '3'); time.sleep(4)      # Home: Wave goes to the background
    ok, s = moving(page); ck('Wave in the background (Home pressed): the song keeps playing', ok and s[1]['hidden'], s); print('   Android:', note())
    adb('shell', 'cmd', 'media_session', 'dispatch', 'pause'); time.sleep(3); s1 = state(page)
    ck('Pause from the notification player reaches Wave in the background', not s1['playing'], s1)
    time.sleep(20)                                            # left paused for a while, as when another app has the sound
    adb('shell', 'cmd', 'media_session', 'dispatch', 'play'); time.sleep(3)
    ok, s = moving(page); ck('Play from the notification player, 20 seconds later and still in the background: the song carries on', ok and s[1]['hidden'], s); print('   Android:', note())
    adb('shell', 'cmd', 'media_session', 'dispatch', 'next'); time.sleep(3); s2 = state(page)
    ck('Next from the notification player works in the background too', s2['song'] != s[1]['song'] and s2['playing'], [s[1], s2])
    # a phone call: what Android does with Wave's sound while it rings, and after (told as it is; the emulator may not ring)
    print('   phone call rings:', adb('emu', 'gsm', 'call', '5551234').strip()[:60]); time.sleep(8); c1 = state(page)
    print('   while it rings:', c1); adb('emu', 'gsm', 'cancel', '5551234'); time.sleep(8); ok, c2 = moving(page)
    print('   after the call is gone:', c2, '| playing again by itself:', ok)
    shot('play-background')
    # the sound sheet's two switches in the Android app: Mono audio engages, Skip silent parts jumps the quiet parts
    adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(4)
    m = json.loads(page.js("(function(){ WaveAPI.setSetting('mono', true); var on = WaveAPI.Player.monoOn; WaveAPI.setSetting('mono', false); return JSON.stringify({ off: WaveAPI.Player.fxOff, on: on, back: WaveAPI.Player.monoOn }) })()"))
    ck('Mono audio switches the sound to mono in the Android app (and back)', m == {'off': False, 'on': True, 'back': False}, m)
    page.js("(function(){ var A = WaveAPI, g = A.S.media.filter(function(m){ return /Gaps/.test(m.title); })[0]; A.setSetting('skipSilence', true); A.Player.start([g.id], { type: 'all' }, g.id); return 1 })()")
    tr = []
    for _ in range(30): time.sleep(.5); tr.append(state(page)['t'])
    page.js("WaveAPI.setSetting('skipSilence', false)")
    print('   the song with silent parts (0–3, 9–15, 21–26), every half second:', tr)
    ck('Skip silent parts in the Android app: the silent start and the silent middle are jumped over', any(2.6 <= t <= 4.4 for t in tr[:6]) and not any(10.3 < t < 14.2 for t in tr) and any(t > 15 for t in tr), tr)

if __name__ == '__main__':
    mode, apk = sys.argv[1], sys.argv[2]
    print(f'===== {mode} =====')
    try: {'old': old, 'new': new, 'late': late, 'play': play}[mode](apk)
    except Exception as e:
        import traceback; traceback.print_exc(); fails.append('the try-out stopped: ' + str(e)[:100]); why()
    print(f'VERDICT {mode}:', 'all good' if not fails else '; '.join(fails))
    sys.exit(1 if fails else 0)
