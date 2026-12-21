// The only bridge between the Wave pages and the desktop app.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const on = (ch, fn) => ipcRenderer.on(ch, (event, v) => { try { fn(v); } catch (e) {} });
contextBridge.exposeInMainWorld('waveDesktop', {
  isDesktop: true,
  api: 13,   // 13 = your own app icon; 2 = widget mode, auto start, panic keys and file converting; 3 = start-up animation also when Windows opens Wave; 4 = Discord buttons + song cover; 5 = Discord RPC settings, version, check for updates; 6 = the app updates itself (new installer); 7 = Wave Assistant voice (Windows); 8 = careful listening (ignores ordinary talk), wake/miss signals; 12 = widget place (top middle)
  version: (() => { try { const a = process.argv.find(x => x.startsWith('--wave-version=')); return a ? a.slice(15) : ''; } catch (e) { return ''; } })(),
  app: { checkUpdate: () => ipcRenderer.invoke('wave:app-check'), restart: () => ipcRenderer.invoke('wave:app-restart'), install: () => ipcRenderer.invoke('wave:app-install'), onReady: fn => on('wave:app-update', fn) },
  presence: info => ipcRenderer.send('wave:presence', info),   // what is playing, for Discord
  // Wave Assistant: Windows' own speech recognizer (only on Windows)
  voice: process.platform === 'win32' ? { listen: (phrases, opts) => ipcRenderer.invoke('wave:voice-listen', phrases, opts), wake: (onOff, phrases, opts) => ipcRenderer.invoke('wave:voice-wake', !!onOff, phrases, opts), onHeard: fn => on('wave:voice-heard', fn), onReady: fn => on('wave:voice-ready', fn), onWake: fn => on('wave:voice-wake', fn), onMiss: fn => on('wave:voice-miss', fn), onGuess: fn => on('wave:voice-guess', fn), onArmed: fn => on('wave:voice-armed', fn), onError: fn => on('wave:voice-error', fn) } : null,
  // Wave Assistant's own voices (api 9): kept in Wave's data folder, served to the page at wave://app/__voices/
  speech: { status: () => ipcRenderer.invoke('wave:speech-status'), get: id => ipcRenderer.invoke('wave:speech-get', id), stop: () => ipcRenderer.invoke('wave:speech-stop'), remove: id => ipcRenderer.invoke('wave:speech-remove', id), onProgress: fn => on('wave:speech-progress', fn) },
  onUpdate: fn => on('wave:update', fn),   // "a newer Wave was downloaded"
  bootState: playing => ipcRenderer.send('wave:boot-state', !!playing),   // the start-up animation began (or there is none)
  bootDone: () => ipcRenderer.send('wave:boot-done'),   // …and has finished
  pathOf: file => { try { return (webUtils && webUtils.getPathForFile(file)) || ''; } catch (e) { return ''; } },
  widget: {
    open: () => ipcRenderer.invoke('wave:widget', true),
    close: () => ipcRenderer.invoke('wave:widget', false),
    visible: want => ipcRenderer.invoke('wave:widget-visible', want),
    options: o => ipcRenderer.invoke('wave:widget-opts', o),
    state: s => ipcRenderer.send('wave:widget-state', s),   // full window → widget
    onState: fn => on('wave:widget-state', fn),
    cmd: c => ipcRenderer.send('wave:widget-cmd', c),   // widget → full window
    onCmd: fn => on('wave:widget-cmd', fn),
    onMode: fn => on('wave:widget-mode', fn)
  },
  // api 13 — your own app icon: a picture (a data address) for the window, the taskbar and Wave's shortcuts; nothing = Wave's own icon again
  icon: { get: () => ipcRenderer.invoke('wave:icon-get'), set: dataUrl => ipcRenderer.invoke('wave:icon-set', dataUrl || null) },
  autoStart: { get: () => ipcRenderer.invoke('wave:autostart-get'), set: (onOff, as) => ipcRenderer.invoke('wave:autostart-set', onOff, as) },
  keys: { set: list => ipcRenderer.invoke('wave:keys-set', list), onKey: fn => on('wave:key', fn) },
  panic: want => ipcRenderer.invoke('wave:panic', want),
  // api 11 — full screen: the window fills the screen and its title bar is hidden
  fullScreen: want => ipcRenderer.invoke('wave:fullscreen', !!want),
  onFullScreen: fn => on('wave:fullscreen', fn),
  onPanic: fn => on('wave:panic', fn),
  media: {
    available: () => ipcRenderer.invoke('wave:media-available'),
    check: (file, kind, o) => ipcRenderer.invoke('wave:media-check', file, kind, o),
    convert: (file, kind, o, id) => ipcRenderer.invoke('wave:media-convert', file, kind, o, id),
    temp: (bytes, name) => ipcRenderer.invoke('wave:media-temp', bytes, name),
    dropTemp: file => ipcRenderer.invoke('wave:media-drop', file),
    done: name => ipcRenderer.invoke('wave:media-done', name),
    stop: id => ipcRenderer.invoke('wave:media-stop', id),
    onProgress: fn => on('wave:media-progress', fn)
  }
});
