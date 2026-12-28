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
  answerAsk: (key, allow) => ipcRenderer.send('jinxie:ask-answer', { key, allow }),
  clearLinks: (who) => ipcRenderer.send('jinxie:feed-clear', who || null),
  onConfig: (fn) => ipcRenderer.on('pack:config', (_e, c) => fn(c)),
  // quick-start gadget ring
  ringAction: (action, id) => ipcRenderer.send('ring:action', { action, id }),
  ringPin: (on) => ipcRenderer.send('ring:pin', !!on),
  onRingOpen: (fn) => ipcRenderer.on('ring:open', () => fn()),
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
