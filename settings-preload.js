'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('settingsApi', {
  get: () => ipcRenderer.invoke('shortcuts:get'),
  set: (id, accelerator) => ipcRenderer.invoke('shortcuts:set', { id, accelerator }),
  reset: () => ipcRenderer.invoke('shortcuts:reset'),
  close: () => ipcRenderer.invoke('settings:close'),
  notify: (message) => ipcRenderer.send('settings:notify', message),
});
