const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('adim', {
  load: () => ipcRenderer.invoke('load'),
  save: (json, md, lib) => ipcRenderer.invoke('save', json, md, lib),
  saveSync: (json, md, lib) => ipcRenderer.sendSync('saveSync', json, md, lib),
  exportFile: (json) => ipcRenderer.invoke('export', json),
  importFile: () => ipcRenderer.invoke('import'),
  openFolder: () => ipcRenderer.invoke('openFolder'),
  info: () => ipcRenderer.invoke('info'),
  saveImage: (bytes, ext) => ipcRenderer.invoke('saveImage', bytes, ext),
  deleteImages: (names) => ipcRenderer.invoke('deleteImages', names),
  pathFor: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch (e) { return ''; } },
  saveVideoPath: (p) => ipcRenderer.invoke('saveVideoPath', p),
  saveVideoBytes: (bytes, ext) => ipcRenderer.invoke('saveVideoBytes', bytes, ext),
  setTheme: (t) => ipcRenderer.send('theme', t)
});
