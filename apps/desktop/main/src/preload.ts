import { contextBridge, ipcRenderer } from "electron";
import type { DesktopApi } from "./ipc.js";

const api: DesktopApi = {
  projectNew: () => ipcRenderer.invoke("project:new"),
  projectOpen: () => ipcRenderer.invoke("project:open"),
  projectSave: (payload) => ipcRenderer.invoke("project:save", payload),
  projectSaveAs: (doc) => ipcRenderer.invoke("project:saveAs", doc),
  projectValidate: (doc) => ipcRenderer.invoke("project:validate", doc),
  projectExportXlsx: (payload) => ipcRenderer.invoke("project:exportXlsx", payload)
};

contextBridge.exposeInMainWorld("desktopApi", api);
