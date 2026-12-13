// The start-up splash's bridge to the main process: whether to play sound, and "I'm done".
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('splash', {
  config: () => ipcRenderer.invoke('splash:config'),
  done: () => ipcRenderer.send('splash:done'),
});
