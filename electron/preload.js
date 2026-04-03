import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  saveCsv: (content) => ipcRenderer.invoke('save-csv', content),
});
