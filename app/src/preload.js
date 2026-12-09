const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jinxie', {
  onReact: (fn) => ipcRenderer.on('jinxie:react', (_e, r) => fn(r)),
  hover: (over) => ipcRenderer.send('jinxie:hover', !!over),
  drag: (dx, dy) => ipcRenderer.send('jinxie:drag', { dx, dy }),
  dragEnd: () => ipcRenderer.send('jinxie:drag-end'),
  contextMenu: () => ipcRenderer.send('jinxie:context-menu'),
  onFeed: (fn) => { ipcRenderer.on('jinxie:feed', (_e, list) => fn(list)); ipcRenderer.send('jinxie:feed-ready'); },
  openLink: (id) => ipcRenderer.send('jinxie:feed-open', id),
  dismissLink: (id) => ipcRenderer.send('jinxie:feed-dismiss', id),
  clearLinks: (who) => ipcRenderer.send('jinxie:feed-clear', who || null),
  onConfig: (fn) => ipcRenderer.on('pack:config', (_e, c) => fn(c)),
});

// Battery level for low-battery warnings (the main process can't read it on its own).
if (navigator.getBattery) {
  navigator.getBattery().then((b) => {
    const send = () => ipcRenderer.send('jinxie:battery', { level: b.level, charging: b.charging });
    b.addEventListener('levelchange', send);
    b.addEventListener('chargingchange', send);
    send();
  }).catch(() => {});
}
