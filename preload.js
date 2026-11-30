'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  minimize: () => ipcRenderer.send('win:minimize'),
  hide: () => ipcRenderer.send('win:hide'),
  quit: () => ipcRenderer.send('app:quit'),
  toggleSize: () => ipcRenderer.send('win:toggle-size'),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),

  dragStart: (screenX, screenY) => ipcRenderer.send('win:drag-start', { screenX, screenY }),
  dragMove: (screenX, screenY) => ipcRenderer.send('win:drag-move', { screenX, screenY }),
  dragEnd: () => ipcRenderer.send('win:drag-end'),

  resizeBegin: (edge, screenX, screenY) =>
    ipcRenderer.send('win:resize-begin', { edge, screenX, screenY }),
  resizeMove: (screenX, screenY) => ipcRenderer.send('win:resize-move', { screenX, screenY }),
  resizeEnd: () => ipcRenderer.send('win:resize-end'),

  reportState: (state) => ipcRenderer.send('state:report', state),

  /** 上次选择的伪装皮 */
  initialSkin: ipcRenderer.sendSync('settings:get-skin'),
  saveSkin: (id) => ipcRenderer.send('settings:set-skin', id),

  onCommand: (handler) => {
    const listener = (_event, cmd) => handler(cmd);
    ipcRenderer.on('app:command', listener);
    return () => ipcRenderer.removeListener('app:command', listener);
  },
});
