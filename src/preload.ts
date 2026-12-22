import { ipcRenderer, contextBridge } from "electron";
const api = {
  call: (op: string, data?: unknown) => ipcRenderer.invoke("desk", op, data),
  on: (callback: (name: string, data: any) => void) => {
    const listener = (_: unknown, name: string, data: any) =>
      callback(name, data);
    ipcRenderer.on("notice", listener);
    return () => {
      ipcRenderer.removeListener("notice", listener);
    };
  },
};
contextBridge.exposeInMainWorld("pip", api);
declare global {
  interface Window {
    pip: typeof api;
  }
}
