// The game window's bridge to the main process: settings and progress, window buttons,
// and how many notifications are being held while you play.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('packGames', {
  state: () => ipcRenderer.invoke('game:state'),
  save: (patch) => ipcRenderer.send('game:save', patch),
  window: (what) => ipcRenderer.send('game:window', what),
  onHeld: (fn) => ipcRenderer.on('game:held', (_e, n) => fn(n)),
  onGoto: (fn) => ipcRenderer.on('game:goto', (_e, which) => fn(which)),
});
