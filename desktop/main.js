// Wave desktop app — the same Wave, in its own window, plus Discord status, widget mode, auto start, panic keys and file converting.
// Made by lightskinsuicide.
const { app, BrowserWindow, protocol, net, ipcMain, shell, Menu, screen, globalShortcut, powerMonitor, nativeImage } = require('electron');
const { execFile, spawn } = require('child_process');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');
const { DiscordPresence, activityFor } = require('./discord');
const { WebUpdater } = require('./updater');
const { InstallerUpdate } = require('./installer-update');
const { Voice } = require('./voice');
const { Speech } = require('./speech');
const { Converter } = require('./convert');
const { AppIcon } = require('./appicon');

const DISCORD_APP_ID = '1579341388506734722';
const CREDIT = 'made by lightskinsuicide';   // third line of the Discord status
const WEB = path.join(__dirname, 'web');   // the copy of Wave that came with the installer
// Where newer copies of Wave come from: the same website the phones use. Uploading new files to the repository updates every computer too.
const UPDATE_FROM = 'https://evillightskin.github.io/Wave/';
const WIDGET = { w: 360, h: 132, tall: 452, margin: 18 };

// Wave's files are served from wave://app/ so its saved songs, playlists and settings always live in the same place.
protocol.registerSchemesAsPrivileged([{ scheme: 'wave', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// Music must never be slowed down or paused because the window is minimised, covered, hidden or in the background.
for (const sw of ['disable-renderer-backgrounding', 'disable-background-timer-throttling', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(sw);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Linux AppImage: newer Ubuntu (and others) block the sandbox an AppImage would need, so it wouldn't open at all. The .deb
// installs the sandbox properly and keeps it.
if (process.platform === 'linux' && process.env.APPIMAGE) app.commandLine.appendSwitch('no-sandbox');

const AUTOSTART_ARG = '--autostart';   // every start-up entry Wave makes says this, so Wave knows it was opened by the computer
let startUnwanted = false;
try {
  if (process.argv.includes(AUTOSTART_ARG)) {
    const saved = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'autostart.json'), 'utf8'));
    startUnwanted = !(saved && saved.on);
  }
} catch (e) { startUnwanted = process.argv.includes(AUTOSTART_ARG); }   // (never saved = never turned on)
if (startUnwanted || !app.requestSingleInstanceLock()) app.quit();
else {
  // Windows: tie the open window to the "Wave" shortcut, so the taskbar shows that name (not an old, long description)
  if (process.platform === 'win32') app.setAppUserModelId('com.lightskinsuicide.wave');
  let win = null, widget = null, widgetMode = false, widgetTall = false, tallShift = 0, hiddenBy = null, discord = null, updater = null, installer = null, voice = null, speech = null, conv = null, appIcon = null, ROOT = WEB;
  const startAs = process.argv.includes('--widget') ? 'widget' : process.argv.includes('--minimized') ? 'min' : 'full';
  // Opened by Windows at start-up as a widget or minimized: the full window shows first so the start-up animation and sound play
  // like any other time, and it turns into the widget (or minimizes) when they finish.
  let pendingStart = startAs === 'full' ? null : startAs, bootPlaying = null;
  const dataFile = name => path.join(app.getPath('userData'), name);
  const readJSON = name => { try { return JSON.parse(fs.readFileSync(dataFile(name), 'utf8')); } catch (e) { return null; } };
  const writeJSON = (name, v) => { try { fs.writeFileSync(dataFile(name), JSON.stringify(v)); } catch (e) {} };
  const fromMain = e => !!win && e.sender === win.webContents;
  const fromWidget = e => !!widget && e.sender === widget.webContents;
  const toPage = (ch, v) => { try { if (win) win.webContents.send(ch, v); } catch (e) {} };

  // the icon on Wave's windows: the picture you chose in Settings → Computer app, or Wave's own
  const iconNow = () => { try { return (appIcon && appIcon.image()) || path.join(WEB, 'icon-512.png'); } catch (e) { return path.join(WEB, 'icon-512.png'); } };
  function createWindow() {
    win = new BrowserWindow({
      width: 1180, height: 780, minWidth: 380, minHeight: 560, show: false,
      backgroundColor: '#01020a', title: 'Wave', autoHideMenuBar: true,
      icon: iconNow(),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, additionalArguments: ['--wave-version=' + app.getVersion()] }
    });
    let shown = false;
    const first = () => {
      if (shown || !win) return; shown = true;
      if (!pendingStart) { win.show(); return; }
      if (bootPlaying === false) { applyStart(); return; }   // no start-up animation: go straight to the widget / minimized
      win.show(); setTimeout(() => { if (pendingStart) applyStart(); }, 25000);   // (in case the page never says it finished)
    };
    win.once('ready-to-show', first); setTimeout(first, 4000);   // never stay invisible, even if the page is slow
    win.loadURL('wave://app/index.html');
    // links like Donate open in the normal browser, never inside the app
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('wave://app/')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
    win.webContents.on('did-finish-load', () => { if (widgetMode) toPage('wave:widget-mode', true); });   // after an update reload the page must know the widget is still up
    win.on('closed', () => { win = null; if (widget) { try { widget.destroy(); } catch (e) {} } });
    // If the part of Wave that draws this window ever dies (out of memory, a graphics fault), the window would stay blank until Wave was closed. It is loaded again instead.
    let goneAt = 0;
    win.webContents.on('render-process-gone', (e, d) => { if (d && d.reason === 'clean-exit') return; const now = Date.now(); if (now - goneAt < 20000) return; goneAt = now;   // (once, not in a loop, if it keeps dying)
      setTimeout(() => { try { if (win && !(win.isDestroyed && win.isDestroyed())) win.webContents.reload(); } catch (er) {} }, 700); });
    // full screen (Settings → Appearance, or F11): the page is told when the window goes in or out of it, so its switch stays right
    win.on('enter-full-screen', () => toPage('wave:fullscreen', true));
    win.on('leave-full-screen', () => { try { if (!widgetMode && !hiddenBy && win && win.isVisible() && !win.isMinimized()) { fullWanted = false; toPage('wave:fullscreen', false); } } catch (e) {} });   // (only a real "leave": a window that is being minimized or hidden keeps its full-screen wish)
    // Full screen is put on again after the window comes back ONLY when it was asked for while the window could not do it (hidden, minimized, widget mode).
    // An ordinary minimize-and-restore is left completely alone, so coming back to Wave never toggles anything.
    const again = shown => { if (!fullPending && !shown) return; setTimeout(() => { try { if (win && fullWanted && canFull()) { fullPending = false; if (!win.isFullScreen()) win.setFullScreen(true); } } catch (e) {} }, 150); };
    win.on('show', () => again(true)); win.on('restore', () => again(false));   // (shown again after widget mode or the panic key: checked once; restored from the taskbar: only if it was still owed)
  }

  /* ---------- full screen: the window fills the whole screen and its own bar at the top is hidden ---------- */
  let fullWanted = false, fullPending = false;
  const canFull = () => !!win && !widgetMode && !hiddenBy && win.isVisible() && !win.isMinimized();
  function setFull(want) {
    fullWanted = !!want; fullPending = false; if (!win) return false;
    try { if (!fullWanted) { if (win.isFullScreen()) win.setFullScreen(false); } else if (canFull()) { if (!win.isFullScreen()) win.setFullScreen(true); } else fullPending = true; } catch (e) {}
    return fullWanted;
  }

  /* ---------- widget mode: a small player that floats on the desktop; the full window is hidden but keeps playing ---------- */
  function widgetBounds(h) {
    const saved = readJSON('widget.json') || {}, wa = (saved.x != null ? screen.getDisplayMatching({ x: saved.x, y: saved.y, width: WIDGET.w, height: h }) : screen.getPrimaryDisplay()).workArea;
    // "top middle" (Settings → Widget & PC → Where the widget sits): centred against the very top of the screen it was last on
    if ((readJSON('widget-opts.json') || {}).place === 'top') return { x: Math.round(wa.x + (wa.width - WIDGET.w) / 2), y: Math.round(wa.y), width: WIDGET.w, height: h };
    let x = saved.x != null ? saved.x : wa.x + wa.width - WIDGET.w - WIDGET.margin, y = saved.y != null ? saved.y : wa.y + wa.height - WIDGET.h - WIDGET.margin;
    x = Math.min(Math.max(x, wa.x), wa.x + wa.width - WIDGET.w); y = Math.min(Math.max(y, wa.y), wa.y + wa.height - h);
    return { x: Math.round(x), y: Math.round(y), width: WIDGET.w, height: h };
  }
  // the widget goes to where the setting says it sits (right after "Where the widget sits" was changed)
  let placing = false;
  function placeWidget() {
    if (!widget) return;
    placing = true; tallShift = 0;
    try { widget.setResizable(true); widget.setBounds(widgetBounds(widgetTall ? WIDGET.tall : WIDGET.h)); widget.setResizable(false); } catch (e) {}
    setTimeout(() => { placing = false; }, 400);
  }
  function openWidget() {
    widgetMode = true;
    if (!widget) {
      widgetTall = false; tallShift = 0;
      const opts = readJSON('widget-opts.json') || {};
      widget = new BrowserWindow({
        ...widgetBounds(WIDGET.h), frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false, show: false,
        alwaysOnTop: opts.top !== false, skipTaskbar: false, title: 'Wave', backgroundColor: '#00000000', hasShadow: false, icon: iconNow(),
        webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
      });
      if (opts.top !== false) widget.setAlwaysOnTop(true, 'floating');
      widget.loadURL('wave://app/widget.html');
      widget.once('ready-to-show', () => { if (widget && widgetMode && !hiddenBy) widget.show(); });
      widget.on('moved', () => { if (!widget || placing) return; const b = widget.getBounds(); if ((readJSON('widget-opts.json') || {}).place === 'top') return;   // ("top middle": the place you chose for "Where I put it" is kept for when you switch back)
        writeJSON('widget.json', { x: b.x, y: widgetTall ? b.y + tallShift : b.y }); });
      widget.on('closed', () => { widget = null; if (widgetMode) closeWidget(); });
      widget.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      widget.webContents.on('will-navigate', e => e.preventDefault());
    } else if (!hiddenBy) widget.show();
    if (win) win.hide();
    toPage('wave:widget-mode', true);
  }
  function applyStart() {
    const as = pendingStart; pendingStart = null; if (!as || !win) return;
    if (as === 'widget') openWidget(); else { if (!win.isVisible()) win.showInactive(); win.minimize(); }
  }
  function closeWidget() {
    widgetMode = false;
    if (widget) { const w = widget; widget = null; try { w.destroy(); } catch (e) {} }
    if (win && !hiddenBy) { win.show(); win.focus(); }
    toPage('wave:widget-mode', false);
  }
  function sizeWidget(tall) {
    if (!widget) return;
    if (!!tall === widgetTall) return;
    const b = widget.getBounds(), h = tall ? WIDGET.tall : WIDGET.h, wa = screen.getDisplayMatching(b).workArea;
    // the list opens downwards (or upwards when there is no room below); closing it puts the widget back where it was
    let y = tall ? b.y : b.y + tallShift;
    if (y + h > wa.y + wa.height) y = wa.y + wa.height - h; if (y < wa.y) y = wa.y;
    if (tall) tallShift = b.y - y; else tallShift = 0;
    widgetTall = !!tall;
    widget.setResizable(true); widget.setBounds({ x: b.x, y: Math.round(y), width: WIDGET.w, height: h }); widget.setResizable(false);
  }

  /* ---------- open when the computer starts ---------- */
  const loginArgs = as => [AUTOSTART_ARG, ...(as === 'widget' ? ['--widget'] : as === 'min' ? ['--minimized'] : [])];
  // Windows: the start-up list in the registry (HKCU\...\Run). Older Wave versions made entries under other names (and
  // with other arguments), which "off" never removed — so Wave kept opening at sign-in. This finds every entry that starts
  // this Wave.exe and removes all of them except the one that should be there.
  const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
  const reg = args => new Promise(res => { try { execFile('reg', args, { windowsHide: true, timeout: 8000 }, (err, out) => res(err ? '' : String(out || ''))); } catch (e) { res(''); } });
  async function winRunCleanup(keep) {
    if (process.platform !== 'win32') return;
    const exe = process.execPath.toLowerCase(), list = await reg(['query', RUN_KEY]);
    for (const line of list.split(/\r?\n/)) {
      const m = /^\s{2,}(.+?)\s{2,}REG_(?:EXPAND_)?SZ\s{2,}(.*)$/.exec(line); if (!m) continue;
      const name = m[1].trim(), data = m[2].toLowerCase();
      if (!(data.includes(exe) || /\\wave-desktop\\wave\.exe/.test(data))) continue;
      if (keep && name === 'Wave' && data.includes(AUTOSTART_ARG)) continue;
      await reg(['delete', RUN_KEY, '/v', name, '/f']);
    }
    try {   // (a shortcut in the Start-up folder would open Wave too)
      const dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
      for (const f of fs.readdirSync(dir)) if (/^wave.*\.lnk$/i.test(f)) { try { const t = shell.readShortcutLink(path.join(dir, f)).target || ''; if (t.toLowerCase() === exe) fs.unlinkSync(path.join(dir, f)); } catch (e) {} }
    } catch (e) {}
  }
  // Linux (and ChromeOS's Linux): desktops start the programs listed in ~/.config/autostart when you sign in
  const LINUX = process.platform === 'linux';
  const autoFile = () => path.join(process.env.XDG_CONFIG_HOME || path.join(app.getPath('home'), '.config'), 'autostart', 'wave.desktop');
  const linuxExe = () => process.env.APPIMAGE || process.execPath;   // (an AppImage runs from a temporary folder: start the AppImage file itself)
  function linuxAuto(on, as) {
    const f = autoFile();
    if (!on) { try { fs.unlinkSync(f); } catch (e) {} return; }
    const q = a => `"${String(a).replace(/(["\\$`])/g, '\\$1')}"`;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, ['[Desktop Entry]', 'Type=Application', 'Name=Wave', 'Comment=Wave music player', `Exec=${[q(linuxExe()), ...loginArgs(as)].join(' ')}`, 'Terminal=false', 'X-GNOME-Autostart-enabled=true', ''].join('\n'));
  }
  function autoStartGet() {
    const saved = readJSON('autostart.json') || { on: false, as: 'full' };
    let on = !!saved.on;
    if (LINUX) on = fs.existsSync(autoFile());
    else try { const s = app.getLoginItemSettings({ path: process.execPath, args: loginArgs(saved.as), name: 'Wave' }); on = !!s.openAtLogin; } catch (e) {}
    return { on, as: saved.as || 'full', supported: process.platform === 'win32' || process.platform === 'darwin' || LINUX };
  }
  function autoStartSet(on, as) {
    as = ['full', 'widget', 'min'].includes(as) ? as : 'full';
    if (LINUX) { try { linuxAuto(!!on, as); } catch (e) { return { ...autoStartGet(), error: e.message }; } writeJSON('autostart.json', { on: !!on, as }); return autoStartGet(); }
    writeJSON('autostart.json', { on: !!on, as });   // (saved first: a start-up Wave reads it to know whether it may stay open)
    try { app.setLoginItemSettings({ openAtLogin: !!on, path: process.execPath, args: loginArgs(as), name: 'Wave' }); } catch (e) { return { ...autoStartGet(), error: e.message }; }
    winRunCleanup(!!on);
    return autoStartGet();
  }

  /* ---------- panic: hide every Wave window at once; the same key brings them back ---------- */
  function panic(want) {
    const hide = want === undefined || want === null ? !hiddenBy : !!want;
    if (hide && !hiddenBy) {
      hiddenBy = { main: win && win.isVisible() ? (win.isMinimized() ? 'min' : 'shown') : 'hidden', widget: !!(widget && widget.isVisible()) };
      if (widget) widget.hide(); if (win) win.hide();
    } else if (!hide && hiddenBy) {
      const h = hiddenBy; hiddenBy = null;
      if (widget && (h.widget || widgetMode)) widget.showInactive();
      if (win && !widgetMode) { if (h.main === 'min') { win.showInactive(); win.minimize(); } else { win.show(); win.focus(); } }
    }
    return !!hiddenBy;
  }
  function untilSignedIn() {
    const locked = () => { try { return powerMonitor.getSystemIdleState(1) === 'locked'; } catch (e) { return false; } };
    if (!locked()) return Promise.resolve();
    return new Promise(res => {
      let done = false, t = null;
      const go = () => { if (done) return; done = true; clearInterval(t); try { powerMonitor.removeListener('unlock-screen', go); } catch (e) {} setTimeout(res, 1500); };
      try { powerMonitor.on('unlock-screen', go); } catch (e) {}
      t = setInterval(() => { if (!locked()) go(); }, 2000);   // (in case the unlock message never comes)
    });
  }
  function bringBack() {
    if (hiddenBy) { panic(false); toPage('wave:panic', false); return; }
    if (widgetMode && widget) { widget.show(); return; }
    if (win) { if (!win.isVisible()) win.show(); if (win.isMinimized()) win.restore(); win.focus(); }
  }
  app.on('second-instance', bringBack);

  app.whenReady().then(async () => {
    // Use the newest copy of Wave that has been downloaded, or the one from the installer if there is none (or it is broken).
    try { updater = new WebUpdater({ bundled: WEB, store: path.join(app.getPath('userData'), 'wave-updates'), base: UPDATE_FROM, fetchImpl: (u, o) => net.fetch(u, o) }); ROOT = updater.root(); } catch (e) { updater = null; ROOT = WEB; }
    try { conv = new Converter({ tempDir: path.join(app.getPath('temp'), 'wave-convert') }); } catch (e) { conv = null; }
    try { voice = new Voice({ dir: path.join(app.getPath('userData'), 'voice') }); } catch (e) { voice = null; }
    try { speech = new Speech({ dir: path.join(app.getPath('userData'), 'voices'), fetchImpl: (u, o) => net.fetch(u, o) }); } catch (e) { speech = null; }
    try { installer = new InstallerUpdate({ current: app.getVersion(), dir: path.join(app.getPath('userData'), 'app-updates'), platform: process.platform, arch: process.arch, appImage: process.env.APPIMAGE || '', fetchImpl: (u, o) => net.fetch(u, o) }); } catch (e) { installer = null; }
    try { const ad = app.getPath('appData'); appIcon = new AppIcon({ dir: app.getPath('userData'), nativeImage, shell, platform: process.platform, exe: process.execPath,
      links: process.platform === 'win32' ? [path.join(app.getPath('desktop'), 'Wave.lnk'), path.join(ad, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Wave.lnk'), path.join(ad, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar', 'Wave.lnk')] : [] }); } catch (e) { appIcon = null; }
    protocol.handle('wave', request => {
      let p = decodeURIComponent(new URL(request.url).pathname);
      if (p.startsWith('/__media/')) { const f = conv && conv.fileFor(p.slice(9)); return f ? net.fetch(pathToFileURL(f).toString()) : new Response('Not found', { status: 404 }); }   // a converted copy, on its way into Wave's storage
      if (p.startsWith('/__voices/')) {   // Wave Assistant's own voices and their speech engine, from Wave's data folder
        const f = speech && speech.file(p.slice(10)); if (!f) return new Response('Not found', { status: 404 });
        return net.fetch(pathToFileURL(f.file).toString()).then(r => new Response(r.body, { status: 200, headers: { 'content-type': f.type, 'cache-control': 'no-store' } }));
      }
      if (p === '/' || p === '') p = '/index.html';
      let file = path.normalize(path.join(ROOT, p));
      if (!file.startsWith(ROOT)) return new Response('Not allowed', { status: 403 });
      if (ROOT !== WEB && !fs.existsSync(file)) file = path.normalize(path.join(WEB, p));   // anything a downloaded copy lacks comes from the installer's copy
      return net.fetch(pathToFileURL(file).toString());
    });
    app.setAboutPanelOptions({ applicationName: 'Wave', applicationVersion: app.getVersion(), credits: 'Made by lightskinsuicide', copyright: 'Made by lightskinsuicide' });
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    { const a = readJSON('autostart.json'); if (process.platform === 'win32') { if (a && a.on) { try { app.setLoginItemSettings({ openAtLogin: true, path: process.execPath, args: loginArgs(a.as), name: 'Wave' }); } catch (e) {} } winRunCleanup(!!(a && a.on)); } }
    discord = new DiscordPresence(DISCORD_APP_ID);
    ipcMain.on('wave:presence', (event, info) => { try { discord.set(activityFor(info, CREDIT)); } catch (e) {} });
    ipcMain.on('wave:boot-state', (e, playing) => { if (fromMain(e)) bootPlaying = !!playing; });
    ipcMain.on('wave:boot-done', e => { if (fromMain(e) && pendingStart && win && win.isVisible()) applyStart(); });

    // widget
    ipcMain.handle('wave:widget', (e, on) => { if (!fromMain(e) && !fromWidget(e)) return widgetMode; if (on) openWidget(); else closeWidget(); return widgetMode; });
    ipcMain.handle('wave:widget-visible', (e, want) => {   // the "hide the widget" key
      if (!widget || !widgetMode) return null;
      const show = want === undefined || want === null ? !widget.isVisible() : !!want;
      if (show) { if (hiddenBy) panic(false); widget.showInactive(); } else widget.hide();
      return widget.isVisible();
    });
    ipcMain.on('wave:widget-state', (e, s) => { if (fromMain(e) && widget) { try { widget.webContents.send('wave:widget-state', s); } catch (er) {} } });
    ipcMain.on('wave:widget-cmd', (e, c) => {
      if (!fromWidget(e) || !c || typeof c !== 'object') return;
      if (c.c === 'full') closeWidget();
      else if (c.c === 'size') sizeWidget(!!c.v);
      else toPage('wave:widget-cmd', c);
    });
    ipcMain.handle('wave:widget-opts', (e, o) => {
      if (!fromMain(e) || !o) return;
      const was = readJSON('widget-opts.json') || {}, top = o.top !== false, place = o.place === 'top' ? 'top' : o.place === 'free' ? 'free' : (was.place === 'top' ? 'top' : 'free');   // (an older Wave page does not send "place": it stays as it was)
      writeJSON('widget-opts.json', { top, place });
      if (widget) { widget.setAlwaysOnTop(top, 'floating'); if (place !== (was.place === 'top' ? 'top' : 'free')) placeWidget(); }
    });
    // auto start, panic, keys that work everywhere
    // Settings → About → Check for updates: Wave's page (downloaded by itself; restart to use it) and the app itself
    // (a newer installer is downloaded by itself; "Install" runs it, which closes Wave and opens the new one)
    ipcMain.handle('wave:app-check', async e => {
      if (!fromMain(e)) return { build: 0 };
      const [web, inst] = await Promise.all([updater ? updater.check().catch(() => null) : null, installer ? installer.check() : null]);
      return { updated: !!(web && web.updated), build: updater ? updater.build() : 0, app: inst || { newer: false }, version: app.getVersion() };
    });
    // Wave Assistant: Windows' own speech recognizer listens (one short listen, or always for "Hey Wave")
    ipcMain.handle('wave:voice-listen', async (e, phrases, opts) => {
      if (!fromMain(e) || !voice) return { error: 'no-speech' };
      return voice.listen(phrases, { level: opts && opts.level, onReady: () => { try { win.webContents.send('wave:voice-ready'); } catch (er) {} } });
    });
    ipcMain.handle('wave:voice-wake', (e, on, phrases, opts) => {
      if (!fromMain(e) || !voice) return false;
      const tell = (ch, v) => { try { if (win) win.webContents.send(ch, v); } catch (er) {} };
      return voice.wake(!!on, phrases, { level: opts && opts.level, wait: opts && opts.wait, wakeWord: opts && opts.wakeWord, onHeard: text => tell('wave:voice-heard', text), onWake: () => tell('wave:voice-wake'), onMiss: () => tell('wave:voice-miss'),
        onGuess: text => tell('wave:voice-guess', text), onArmed: () => tell('wave:voice-armed'), onError: why => tell('wave:voice-error', why) });
    });
    // Wave Assistant's own voices: which are here, fetch one (with the speech engine the first time), stop, remove
    ipcMain.handle('wave:speech-status', e => (fromMain(e) && speech) ? speech.status() : { engine: false, voices: [], busy: null });
    ipcMain.handle('wave:speech-get', (e, id) => (fromMain(e) && speech) ? speech.get(String(id || ''), p => { try { if (win) win.webContents.send('wave:speech-progress', p); } catch (er) {} }) : { ok: false, why: 'failed' });
    ipcMain.handle('wave:speech-stop', e => (fromMain(e) && speech) ? speech.stop() : false);
    ipcMain.handle('wave:speech-remove', (e, id) => (fromMain(e) && speech) ? speech.remove(String(id || '')) : false);
    ipcMain.handle('wave:app-install', e => {
      if (!fromMain(e) || !installer) return false;
      let ok = false; try { ok = installer.install(spawn); } catch (er) { ok = false; }
      if (ok) setTimeout(() => app.quit(), 400);
      return ok;
    });
    ipcMain.handle('wave:app-restart', e => { if (fromMain(e)) { app.relaunch({ args: process.argv.slice(1).filter(a => a !== AUTOSTART_ARG) }); app.exit(0); } });
    // your own app icon (api 13): the picture goes on the windows at once, and on Wave's shortcuts (Windows)
    const iconApply = () => { const i = iconNow(); for (const w of [win, widget]) { try { if (w && !(w.isDestroyed && w.isDestroyed())) w.setIcon(i); } catch (er) {} } };
    ipcMain.handle('wave:icon-get', () => appIcon ? appIcon.info() : { can: false, custom: false, url: '', shortcuts: false });
    ipcMain.handle('wave:icon-set', (e, dataUrl) => { if (!fromMain(e) || !appIcon) return { ok: false, why: 'unavailable' }; const r = dataUrl ? appIcon.set(dataUrl) : appIcon.clear(); if (r.ok) iconApply(); return { ...r, ...appIcon.info() }; });
    ipcMain.handle('wave:autostart-get', () => autoStartGet());
    ipcMain.handle('wave:autostart-set', (e, on, as) => fromMain(e) ? autoStartSet(on, as) : autoStartGet());
    ipcMain.handle('wave:panic', (e, want) => fromMain(e) ? panic(want) : !!hiddenBy);
    ipcMain.handle('wave:fullscreen', (e, want) => fromMain(e) ? setFull(!!want) : false);
    ipcMain.handle('wave:keys-set', (e, list) => {
      if (!fromMain(e)) return {};
      globalShortcut.unregisterAll(); const res = {};
      for (const k of Array.isArray(list) ? list.slice(0, 12) : []) {
        const action = String(k && k.action || ''), accel = String(k && k.accel || '');
        if (!action || !/^(?=.*\b(Control|Alt|Super)\b)[\w+`\-=\[\];',./\\]+$/.test(accel)) { res[action] = false; continue; }   // needs Ctrl, Alt or Windows, or ordinary typing would break
        try { res[action] = globalShortcut.register(accel, () => toPage('wave:key', action)); } catch (er) { res[action] = false; }
      }
      return res;
    });
    // converting files Wave can't play as they are
    const okFile = f => { try { return typeof f === 'string' && path.isAbsolute(f) && fs.statSync(f).isFile(); } catch (e) { return false; } };
    ipcMain.handle('wave:media-available', () => !!(conv && conv.available));
    ipcMain.handle('wave:media-check', (e, f, kind, o) => !conv ? { available: false } : okFile(f) ? conv.check(f, kind === 'video' ? 'video' : 'audio', o || {}) : { available: conv.available, error: 'File not found' });
    ipcMain.handle('wave:media-convert', (e, f, kind, o, id) => {
      if (!conv || !fromMain(e)) return { ok: false, error: 'Not available' };
      if (!okFile(f)) return { ok: false, error: 'File not found' };
      return conv.convert(f, kind === 'video' ? 'video' : 'audio', o || {}, pct => { try { e.sender.send('wave:media-progress', { id, pct }); } catch (er) {} }, id);
    });
    ipcMain.handle('wave:media-temp', (e, bytes, name) => conv && fromMain(e) ? conv.saveTemp(bytes, name) : null);
    ipcMain.handle('wave:media-drop', (e, f) => { if (conv) conv.dropTemp(f); });
    ipcMain.handle('wave:media-done', (e, name) => { if (conv) conv.done(name); });
    ipcMain.handle('wave:media-stop', (e, id) => { if (conv) conv.stop(id); });

    // Look for a newer Wave before the window opens (2.5 seconds at most), so a new version starts straight away and the
    // start-up animation is never cut off by a reload. Anything found later is used the next time Wave opens.
    let early = null;
    if (updater) {
      early = updater.check().catch(() => null);
      const r = await Promise.race([early, new Promise(res => setTimeout(() => res('late'), 2500))]);
      if (r && r !== 'late' && r.updated) ROOT = updater.root();
      updater.inUse = ROOT;
    }
    // Started by Windows while you're not signed in yet (the lock screen is still up — Windows can start apps behind it,
    // for example after an update restart): wait until you're actually in, so the start-up animation and sound happen in front of you.
    await untilSignedIn();
    createWindow();
    setTimeout(() => { try { if (appIcon) appIcon.sync(); } catch (e) {} }, 4000);   // (after an update of the app its shortcuts are new: your picture goes back on them)
    app.on('activate', () => { if (!win) createWindow(); });
    const told = r => { if (r && r.updated && win && updater.root() !== ROOT) win.webContents.send('wave:update', r.build); };
    if (early) early.then(told);
    setInterval(async () => { if (updater) { try { told(await updater.check()); } catch (e) {} } }, 4 * 60 * 60 * 1000);
    // a newer version of the app itself: downloaded quietly a minute after start, then Settings → About offers "Install"
    const appTold = r => { if (r && r.ready && win) win.webContents.send('wave:app-update', r.version); };
    if (installer) { setTimeout(() => installer.check().then(appTold).catch(() => {}), 60 * 1000); setInterval(() => installer.check().then(appTold).catch(() => {}), 6 * 60 * 60 * 1000); }
  });

  app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) {} });
  app.on('before-quit', () => { if (discord) discord.destroy(); try { voice && voice.stop(); } catch (e) {} try { speech && speech.stop(); } catch (e) {} });
  app.on('window-all-closed', () => { if (discord) discord.set(null); app.quit(); });
}
