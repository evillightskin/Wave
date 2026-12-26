#!/usr/bin/env python3
# Tries the Android app out in an emulator (on GitHub's machines; not part of the app).
#   run.py <Wave-debug.apk> [themes,comma,separated] [older Wave.apk to compare with]
# It installs the test build, opens Wave and, through the WebView's inspection door (open in test builds only), runs
# tools/phone-fit.js inside the page: does every screen fit, is anything under the status bar or the buttons at the bottom,
# does the page itself stay put. It also takes pictures of the real screen: upright, on its side, with the keyboard up.
import json, os, re, subprocess, sys, time, urllib.request

PKG = 'com.lightskinsuicide.wave'
OUT = os.environ.get('OUT', 'selftest'); os.makedirs(OUT, exist_ok=True)
R = {'steps': {}, 'notes': []}

def adb(*a, t=90):
    try: return subprocess.run(['adb', *a], capture_output=True, text=True, timeout=t).stdout
    except Exception as e: return 'ADB FAILED: ' + str(e)[:100]
def shot(name):
    try:
        png = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout
        open(f'{OUT}/{name}.png', 'wb').write(png)
    except Exception as e: R['notes'].append(f'no picture {name}: {e}')
def bars():
    """where the status bar, the bottom buttons and the keyboard are (screen pixels), as Android itself reports them"""
    d = adb('shell', 'dumpsys', 'window'); out = {}
    for kind in ('statusBars', 'navigationBars', 'ime'):
        m = re.findall(r'type=' + kind + r'\s+frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]\s+visible=(\w+)', d)
        if m: out[kind] = [list(map(int, x[:4])) + [x[4]] for x in m][-1]
    m = re.search(r'cur=(\d+)x(\d+)', adb('shell', 'dumpsys', 'display')) or re.search(r'cur=(\d+)x(\d+)', d); out['screen'] = [int(m.group(1)), int(m.group(2))] if m else None
    return out
def webview_box():
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); x = adb('shell', 'cat', '/sdcard/ui.xml')
    m = re.search(r'class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x) or re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"[^>]*class="android\.webkit\.WebView"', x)
    return list(map(int, m.groups())) if m else None
def socket_name():
    for _ in range(60):
        m = re.findall(r'@(webview_devtools_remote_\d+)', adb('shell', 'cat', '/proc/net/unix'))
        pid = adb('shell', 'pidof', PKG).strip().split(' ')[0]
        mine = [x for x in m if pid and x.endswith('_' + pid)]      # (Wave's own, not one left behind by an app that was just removed)
        if mine: return mine[-1]
        time.sleep(1)

class Page:
    def __init__(s, port=9222):
        s.port = port; s.connect()
    def connect(s):
        import websocket
        port = s.port; pg = None
        name = socket_name()
        if not name: raise RuntimeError('no inspection door')
        adb('forward', '--remove', f'tcp:{port}'); adb('forward', f'tcp:{port}', 'localabstract:' + name)
        for _ in range(60):
            try:
                pages = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json', timeout=5))
                pg = [p for p in pages if p.get('type') == 'page' and p.get('webSocketDebuggerUrl')]
                if pg: break
            except Exception: pass
            time.sleep(1)
        if not pg:
            try: print('   the door says:', urllib.request.urlopen(f'http://127.0.0.1:{port}/json', timeout=5).read()[:600])
            except Exception as e: print('   the door does not answer:', e)
            print('   on screen:', ' ¦ '.join(l.strip()[:150] for l in adb('shell', 'dumpsys', 'activity', 'activities').splitlines() if re.search(r'ResumedActivity|topResumedActivity', l))[:500])
            raise RuntimeError('no page to look at')
        s.url = pg[0].get('url'); s.ws = websocket.create_connection(pg[0]['webSocketDebuggerUrl'], timeout=2400, suppress_origin=True); s.i = 0
    def js(s, expr, wait=True, again=True):
        try:
            s.i += 1; s.ws.send(json.dumps({'id': s.i, 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'awaitPromise': wait, 'returnByValue': True}}))
            while True:
                m = json.loads(s.ws.recv())
                if m.get('id') == s.i: break
        except Exception as e:
            # the page went away under us (Android restarted the app's window, or the page was reloaded): say what Android logged, look at the page again, once
            R['notes'].append('lost the page: ' + str(e)[:80]); print('LOST THE PAGE:', e)
            print('   Android said:', ' ¦ '.join(l[-190:] for l in adb('logcat', '-d', '-t', '1500').splitlines() if re.search(r'AndroidRuntime|FATAL|chromium|cr_|WebView|lightskinsuicide|lmkd|lowmemory|has died|Killing|ANR in|Force stop|OutOfMemory|Low on memory', l, re.I))[-3500:])
            shot('lost-' + str(len(R['notes'])))
            if not again: raise
            time.sleep(4); adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(8); s.connect(); time.sleep(2)
            return s.js(expr, wait, again=False)
        res = m.get('result', {})
        if 'exceptionDetails' in res: return {'__error': json.dumps(res['exceptionDetails'])[:500]}
        return res.get('result', {}).get('value')

def fit(page, themes, groups=None):
    page.js(open('tools/phone-fit.js', encoding='utf8').read(), wait=False)
    page.js('window.__fitDone = null; window.__fitAt = "start"; __waveFitRun(%s).then(function(r){ window.__fitDone = JSON.stringify(r) }, function(e){ window.__fitDone = JSON.stringify({ crash: String(e) }) }); 1' % json.dumps({'themes': themes, **({'groups': groups} if groups else {})}), wait=False)
    at = 'start'; t0 = time.time()
    while time.time() - t0 < 1500:
        time.sleep(4)
        try: v = json.loads(page.js('JSON.stringify([window.__fitAt || "", window.__fitDone])', again=False))
        except Exception as e:
            alive = adb('shell', 'pidof', PKG).strip(); up = adb('shell', 'getprop', 'sys.boot_completed').strip(); dev = adb('devices').strip().replace('\n', ' ')
            print(f'LOST THE PAGE during the fit check, last seen at: {at} | Wave still running: {alive or "no"} | Android up: {up} | {dev} | {str(e)[:80]}')
            print('   crash log:', ' ¦ '.join(l[-200:] for l in adb('logcat', '-d', '-b', 'crash', '-t', '60').splitlines())[-2500:])
            print('   Android said:', ' ¦ '.join(l[-190:] for l in adb('logcat', '-d', '-t', '2500').splitlines() if re.search(r'FATAL|chromium|cr_|lightskinsuicide|lmkd|lowmemory|has died|Killing|ANR in|OutOfMemory|Low on memory|renderer|Scheduling restart', l, re.I))[-3500:])
            shot('lost-fit'); R['notes'].append('fit lost at ' + at)
            return {'crash': 'the page went away at ' + at, 'themes': {}}
        at = v[0] or at
        if v[1]:
            try: return json.loads(v[1])
            except Exception: return {'crash': str(v[1])[:500]}
    return {'crash': 'the fit check did not finish in 25 minutes; last at ' + at}
def tell(name, r):
    print(f'== fit {name}: {r.get("vw")}x{r.get("vh")} insets {r.get("insets")} | problems {r.get("total")} | page can move: {r.get("root", {}).get("moved")} | layout: {r.get("layout")} | scroll bars: {r.get("bars")} | done {r.get("done")} {r.get("crash") or ""} {r.get("notes") or ""}')
    for sec in ['start'] + list(r.get('themes', {})):
        d = r.get('start') if sec == 'start' else r['themes'][sec]
        if not d: continue
        print('  ', sec + ':', ' '.join(f"{k}({v['n']})" for k, v in d.items()))
        for k, v in d.items():
            for q in v['p']: print('      PROBLEM', sec, k, '|', q)

def main():
    apk = sys.argv[1]; themes = (sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else 'og').split(','); old = sys.argv[3] if len(sys.argv) > 3 else ''
    R['android'] = adb('shell', 'getprop', 'ro.build.version.release').strip(); R['api'] = adb('shell', 'getprop', 'ro.build.version.sdk').strip()
    R['webview'] = (re.search(r'versionName=(\S+)', adb('shell', 'dumpsys', 'package', 'com.google.android.webview')) or re.search(r'versionName=(\S+)', adb('shell', 'dumpsys', 'package', 'com.android.webview')) or [None, '?'])[1]
    R['nav'] = adb('shell', 'settings', 'get', 'secure', 'navigation_mode').strip()   # 0 = three buttons, 2 = gestures
    adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'); adb('shell', 'settings', 'put', 'system', 'user_rotation', '0')
    if os.environ.get('SMALL'):   # a small phone's screen (320 wide for the page) on this emulator
        adb('shell', 'wm', 'size', '720x1280'); adb('shell', 'wm', 'density', '360'); time.sleep(4)
    print('phone:', {k: R[k] for k in ('android', 'api', 'webview', 'nav')}, adb('shell', 'wm', 'size').strip().replace('\n', ' '), adb('shell', 'wm', 'density').strip().replace('\n', ' '))
    # the Wave people have now (if given): one picture of how it sits on this Android version
    if old and os.path.exists(old):
        print('older app:', adb('install', '-r', old, t=240).strip()[-60:]); adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(18)
        shot('older-start'); b = bars(); wb = webview_box(); print('older app: bars', b, '| page box', wb)
        R['older'] = {'bars': b, 'page': wb}
        adb('uninstall', PKG, t=120)
    print('install:', adb('install', '-r', apk, t=240).strip()[-60:])
    adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(14)
    name = socket_name(); R['steps']['door'] = bool(name)
    if not name: print('The page could not be looked at (no inspection door).'); shot('start'); return
    try: page = Page()
    except Exception as e:      # (once more, with Wave brought to the front again)
        print('first look failed:', e); shot('no-page'); adb('shell', 'input', 'keyevent', '3'); time.sleep(2); adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(12); page = Page()
    R['url'] = page.url
    R['page'] = json.loads(page.js("JSON.stringify({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,sw:screen.width,sh:screen.height,app:!!window.WaveAndroid,build:(window.WaveAPI||{}).build,ua:navigator.userAgent.slice(0,150)})") or '{}')
    shot('start'); b = bars(); wb = webview_box(); R['upright'] = {'bars': b, 'page': wb}
    print('page:', R['page']); print('upright: bars', b, '| page box', wb)
    r = fit(page, themes); R['fit'] = r; tell('upright', r); shot('home')
    # under a bar? (the page's box must start below the status bar and end above the bottom buttons)
    def clear(b, wb):
        if not b or not wb: return None
        st = b.get('statusBars'); nv = b.get('navigationBars'); ok = True
        if st and st[4] == 'true' and st[3] - st[1] < 400 and st[1] == 0: ok = ok and wb[1] >= st[3] - 1
        if nv and nv[4] == 'true':
            if nv[2] - nv[0] > nv[3] - nv[1]: ok = ok and (wb[3] <= nv[1] + 1 if nv[1] > 0 else wb[1] >= nv[3] - 1)   # a bar along the bottom (or top)
            else: ok = ok and (wb[2] <= nv[0] + 1 if nv[0] > 0 else wb[0] >= nv[2] - 1)                                # a bar down one side (phone on its side)
        return ok
    R['steps']['clearUpright'] = clear(b, wb)
    # the keyboard: tap the search box in Settings, the box you type in must stay in view
    try:
        page.js("(function(){ var b=document.querySelector('.nav button[data-page=settings]'); b&&b.click() })()"); time.sleep(1.2)
        box = json.loads(page.js("(function(){ var e=document.querySelector('#gsSearch'); if(!e) return 'null'; e.scrollIntoView({block:'center'}); var r=e.getBoundingClientRect(); return JSON.stringify([r.left+r.width/2, r.top+r.height/2]) })()") or 'null')
        if box and wb:
            dpr = R['page'].get('dpr') or 1; x = int(wb[0] + box[0] * dpr); y = int(wb[1] + box[1] * dpr)
            adb('shell', 'input', 'tap', str(x), str(y)); time.sleep(3.5); shot('keyboard')
            k = json.loads(page.js("(function(){ var a=document.activeElement, r=a&&a.getBoundingClientRect(); return JSON.stringify({typing:!!a&&a.tagName==='INPUT', inner:innerHeight, vv:window.visualViewport?Math.round(visualViewport.height):null, box:r?[Math.round(r.top),Math.round(r.bottom)]:null, scrollY:scrollY, bodyTop:document.body.scrollTop}) })()") or '{}')
            k['bars'] = bars(); k['page'] = webview_box(); R['keyboard'] = k; print('keyboard:', k)
            R['steps']['typingBoxInView'] = bool(k.get('box')) and k['box'][0] >= 0 and k['box'][1] <= (k.get('vv') or k.get('inner') or 0) + 1
            adb('shell', 'input', 'keyevent', '4'); time.sleep(1.5)
            page.js("(function(){ var a=document.activeElement; a&&a.blur&&a.blur(); var b=document.querySelector('.nav button[data-page=home]'); b&&b.click() })()"); time.sleep(1)
    except Exception as e: R['notes'].append('keyboard: ' + str(e)[:160])
    # the other way of getting around (three buttons <-> gestures)
    try:
        other = 'com.android.internal.systemui.navbar.threebutton' if R['nav'] == '2' else 'com.android.internal.systemui.navbar.gestural'
        adb('shell', 'cmd', 'overlay', 'enable-exclusive', '--category', other); time.sleep(6)
        adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(6)
        try: page.connect(); time.sleep(1)     # (Android rebuilds the app's window for this, so look at the page afresh)
        except Exception as e: R['notes'].append('nav reconnect: ' + str(e)[:80])
        b2 = bars(); wb2 = webview_box(); shot('other-nav'); R['otherNav'] = {'bars': b2, 'page': wb2, 'mode': adb('shell', 'settings', 'get', 'secure', 'navigation_mode').strip()}
        R['steps']['clearOtherNav'] = clear(b2, wb2); print('other way of getting around:', R['otherNav'])
        r2 = fit(page, ['og'], ['account']); R['fitOtherNav'] = {k: r2.get(k) for k in ('vw', 'vh', 'insets', 'total', 'root', 'done')}; tell('other nav', r2)
    except Exception as e: R['notes'].append('nav: ' + str(e)[:160])
    # on its side
    try:
        adb('shell', 'settings', 'put', 'system', 'user_rotation', '1'); adb('shell', 'wm', 'user-rotation', 'lock', '1'); time.sleep(6)
        try: page.js('1')
        except Exception: pass
        b3 = bars(); wb3 = webview_box(); shot('side'); R['side'] = {'bars': b3, 'page': wb3}; R['steps']['clearSide'] = clear(b3, wb3); print('on its side: bars', b3, '| page box', wb3)
        r3 = fit(page, ['og'], ['account', 'appearance']); R['fitSide'] = r3; tell('on its side', r3); shot('side-home')
        adb('shell', 'settings', 'put', 'system', 'user_rotation', '0'); adb('shell', 'wm', 'user-rotation', 'lock', '0'); time.sleep(3)
    except Exception as e: R['notes'].append('side: ' + str(e)[:160])
    errs = page.js("JSON.stringify((window.__errs||[]).slice(0,8))")
    R['steps']['done'] = True

if __name__ == '__main__':
    try: main()
    except Exception as e: R['crash'] = str(e)[:400]; print('CRASH', e)
    json.dump(R, open(f'{OUT}/result.json', 'w'), indent=1)
    print('RESULT steps:', R['steps'], '| notes:', R['notes'], '|', R.get('crash') or '')
    bad = []
    for k in ('clearUpright', 'clearOtherNav', 'clearSide', 'typingBoxInView'):
        if R['steps'].get(k) is False: bad.append(k)
    for k in ('fit', 'fitSide'):
        f = R.get(k) or {}
        if f.get('total'): bad.append(f'{k}: {f["total"]} things do not fit')
        if f and (f.get('root') or {}).get('moved') not in (None, [0, 0, 0]): bad.append(f'{k}: the page itself can move')
        if f and not f.get('done'): bad.append(f'{k}: did not finish')
    if not R['steps'].get('done'): bad.append('the try-out did not finish')
    print('VERDICT:', 'all good' if not bad else '; '.join(bad))
    sys.exit(1 if bad else 0)
