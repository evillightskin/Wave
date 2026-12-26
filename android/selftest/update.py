#!/usr/bin/env python3
# Tries three things out in an Android emulator (on GitHub's machines; not part of the app):
#   update.py old  <test app with an OLD Wave inside>
#        how it used to be: an old Wave's pages only show the newer Wave after the app is closed and opened again
#   update.py new  <test app with THIS Wave inside, marked as an older build>
#        how it is now: the newer Wave from the website is used by itself, with nothing touched and no song loaded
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

def live():
    try: return int(re.search(r'wave-mp4-v(\d+)', urllib.request.urlopen('https://evillightskin.github.io/Wave/sw.js?t=%d' % time.time(), timeout=20).read().decode()).group(1))
    except Exception as e: print('could not read the website:', e); return 0
def start(apk, wait=3):
    adb('uninstall', PKG, t=120); print('install:', adb('install', '-r', apk, t=240).strip()[-40:])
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
    ck('…because the page was loaded again by the app (not by starting it again)', kind == 'reload' or (first == now), kind)
    pid = adb('shell', 'pidof', PKG).strip(); print('   took about', seen[-1][0] if seen else '?', 'seconds; Wave still running as', pid)
    shot('update-new')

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
  var dt = new DataTransfer(); dt.items.add(wav('Try Out - One.wav', 240, 440)); dt.items.add(wav('Try Out - Two.wav', 240, 550));
  var inp = $('#fileIn'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  if (!(await until(function(){ return A.S.media.length >= 2; }, 40000))) return 'the songs did not come in'; await sleep(900);
  var ids = A.S.media.map(function(m){ return m.id; }), now = Date.now(), p = { id: 'pl' + now, user: A.S.user, name: 'Alpha', icon: null, iconType: '', songs: ids, fx: { reverb: 0, room: 'hall' }, pinned: false, created: now, updated: now };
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

if __name__ == '__main__':
    mode, apk = sys.argv[1], sys.argv[2]
    print(f'===== {mode} =====')
    try: {'old': old, 'new': new, 'play': play}[mode](apk)
    except Exception as e:
        import traceback; traceback.print_exc(); fails.append('the try-out stopped: ' + str(e)[:100])
    print(f'VERDICT {mode}:', 'all good' if not fails else '; '.join(fails))
    sys.exit(1 if fails else 0)
