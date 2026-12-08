import { contextBridge, ipcRenderer, webUtils } from 'electron';

// The only door between the windows and the rest of the app.
contextBridge.exposeInMainWorld('glast', {
  call: (method: string, ...args: unknown[]) => ipcRenderer.invoke('glast', method, ...args),
  on: (channel: string, fn: (...args: unknown[]) => void) => {
    const allowed = ['state', 'route', 'island:state', 'recording:stop'];
    if (!allowed.includes(channel)) return () => {};
    const wrapped = (_e: unknown, ...args: unknown[]) => fn(...args);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
  pathOf: (file: File) => webUtils.getPathForFile(file),
});
