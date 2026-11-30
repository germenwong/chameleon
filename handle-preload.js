'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('handleApi', {
  restore: () => ipcRenderer.send('handle:restore'),
  onSide: (handler) => ipcRenderer.on('handle:side', (_event, side) => handler(side)),
});
