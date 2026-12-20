const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('realEstateDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  notify: (title, body) => ipcRenderer.invoke('desktop:notify', { title, body }),
});
