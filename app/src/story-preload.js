// The story intro's bridge to the main process: whether to play sound, and "I'm done".
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('story', {
  config: () => ipcRenderer.invoke('story:config'),
  done: () => ipcRenderer.send('story:done'),
});
