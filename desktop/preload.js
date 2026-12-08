// The only bridge between the Wave page and the desktop app: the page tells us what is playing.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('waveDesktop', {
  isDesktop: true,
  presence: info => ipcRenderer.send('wave:presence', info),
  onUpdate: fn => ipcRenderer.on('wave:update', (event, build) => { try { fn(build); } catch (e) {} })   // "a newer Wave was downloaded"
});
