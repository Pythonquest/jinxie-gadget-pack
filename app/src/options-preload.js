// The Options dialog's bridge to the main process: read the settings, change one, press a button.
// The main process sends the whole state back after every change (from here or from the tray menu).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('packOptions', {
  state: () => ipcRenderer.invoke('options:state'),
  set: (key, value) => ipcRenderer.send('options:set', { key, value }),
  action: (name) => ipcRenderer.send('options:action', name),
  window: (what) => ipcRenderer.send('options:window', what),
  onState: (fn) => ipcRenderer.on('options:state', (_e, s) => fn(s)),
  onTab: (fn) => ipcRenderer.on('options:tab', (_e, tab) => fn(tab)),
});
