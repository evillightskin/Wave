// Wave desktop app — the same Wave, in its own window, plus Discord status.
// Made by lightskinsuicide.
const { app, BrowserWindow, protocol, net, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const { DiscordPresence, activityFor } = require('./discord');

const DISCORD_APP_ID = '1579341388506734722';
const CREDIT = 'made by lightskinsuicide';   // third line of the Discord status
const WEB = path.join(__dirname, 'web');

// Wave's files are served from wave://app/ so its saved songs, playlists and settings always live in the same place.
protocol.registerSchemesAsPrivileged([{ scheme: 'wave', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// Music must never be slowed down or paused because the window is minimised, covered or in the background.
for (const sw of ['disable-renderer-backgrounding', 'disable-background-timer-throttling', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(sw);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win = null, discord = null;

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
    protocol.handle('wave', request => {
      let p = decodeURIComponent(new URL(request.url).pathname);
      if (p === '/' || p === '') p = '/index.html';
      const file = path.normalize(path.join(WEB, p));
      if (!file.startsWith(WEB)) return new Response('Not allowed', { status: 403 });
      return net.fetch(pathToFileURL(file).toString());
    });
    app.setAboutPanelOptions({ applicationName: 'Wave', applicationVersion: app.getVersion(), credits: 'Made by lightskinsuicide', copyright: 'Made by lightskinsuicide' });
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    discord = new DiscordPresence(DISCORD_APP_ID);
    ipcMain.on('wave:presence', (event, info) => { try { discord.set(activityFor(info, CREDIT)); } catch (e) {} });
    createWindow();
    app.on('activate', () => { if (!win) createWindow(); });
  });

  app.on('before-quit', () => { if (discord) discord.destroy(); });
  app.on('window-all-closed', () => { if (discord) discord.set(null); app.quit(); });
}
