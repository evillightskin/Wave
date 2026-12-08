// Wave desktop app — the same Wave, in its own window, plus Discord status.
// Made by lightskinsuicide.
const { app, BrowserWindow, protocol, net, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');
const { DiscordPresence, activityFor } = require('./discord');
const { WebUpdater } = require('./updater');

const DISCORD_APP_ID = '1579341388506734722';
const CREDIT = 'made by lightskinsuicide';   // third line of the Discord status
const WEB = path.join(__dirname, 'web');   // the copy of Wave that came with the installer
// Where newer copies of Wave come from: the same website the phones use. Uploading new files to the repository updates every computer too.
const UPDATE_FROM = 'https://evillightskin.github.io/Wave/';

// Wave's files are served from wave://app/ so its saved songs, playlists and settings always live in the same place.
protocol.registerSchemesAsPrivileged([{ scheme: 'wave', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// Music must never be slowed down or paused because the window is minimised, covered or in the background.
for (const sw of ['disable-renderer-backgrounding', 'disable-background-timer-throttling', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(sw);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win = null, discord = null, updater = null, ROOT = WEB, startedAt = Date.now();

  function createWindow() {
    win = new BrowserWindow({
      width: 1180, height: 780, minWidth: 380, minHeight: 560,
      backgroundColor: '#01020a', title: 'Wave', autoHideMenuBar: true,
      icon: path.join(WEB, 'icon-512.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
    });
    win.loadURL('wave://app/index.html');
    // links like Donate open in the normal browser, never inside the app
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('wave://app/')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
    win.on('closed', () => { win = null; });
  }

  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

  app.whenReady().then(() => {
    // Use the newest copy of Wave that has been downloaded, or the one from the installer if there is none (or it is broken).
    try { updater = new WebUpdater({ bundled: WEB, store: path.join(app.getPath('userData'), 'wave-updates'), base: UPDATE_FROM, fetchImpl: (u, o) => net.fetch(u, o) }); ROOT = updater.root(); } catch (e) { updater = null; ROOT = WEB; }
    protocol.handle('wave', request => {
      let p = decodeURIComponent(new URL(request.url).pathname);
      if (p === '/' || p === '') p = '/index.html';
      let file = path.normalize(path.join(ROOT, p));
      if (!file.startsWith(ROOT)) return new Response('Not allowed', { status: 403 });
      if (ROOT !== WEB && !fs.existsSync(file)) file = path.normalize(path.join(WEB, p));   // anything a downloaded copy lacks comes from the installer's copy
      return net.fetch(pathToFileURL(file).toString());
    });
    app.setAboutPanelOptions({ applicationName: 'Wave', applicationVersion: app.getVersion(), credits: 'Made by lightskinsuicide', copyright: 'Made by lightskinsuicide' });
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    discord = new DiscordPresence(DISCORD_APP_ID);
    ipcMain.on('wave:presence', (event, info) => { try { discord.set(activityFor(info, CREDIT)); } catch (e) {} });
    createWindow();
    app.on('activate', () => { if (!win) createWindow(); });
    // Look for a newer Wave shortly after starting, then every few hours. Right after start-up it is switched to at once;
    // later on the page is only told, and the new copy is used the next time Wave is opened (so music is never interrupted).
    const look = async () => {
      if (!updater) return;
      try {
        const r = await updater.check(); if (!r || !r.updated) return;
        if (Date.now() - startedAt < 15000 && win) { ROOT = updater.root(); win.webContents.reloadIgnoringCache(); }
        else if (win) win.webContents.send('wave:update', r.build);
      } catch (e) {}
    };
    setTimeout(look, 1500); setInterval(look, 4 * 60 * 60 * 1000);
  });

  app.on('before-quit', () => { if (discord) discord.destroy(); });
  app.on('window-all-closed', () => { if (discord) discord.set(null); app.quit(); });
}
