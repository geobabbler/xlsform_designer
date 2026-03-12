import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { createProject, validateProject, type ProjectDoc } from "@form-designer/core";
import * as path from "node:path";
import { exportProjectXlsx, openProjectFile, saveProjectFile } from "./projectService.js";

const isDev = !app.isPackaged;
const useDistRenderer = process.env.FD_E2E_USE_DIST === "1";
const e2eDir = process.env.FD_E2E_DIR;

function getRendererHtmlPath(): string {
  if (isDev || useDistRenderer) {
    return path.resolve(process.cwd(), "apps", "desktop", "renderer", "dist", "index.html");
  }
  return path.join(app.getAppPath(), "apps", "desktop", "renderer", "dist", "index.html");
}

function getE2ePath(fileName: string): string | null {
  if (!e2eDir) {
    return null;
  }
  return path.join(e2eDir, fileName);
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1500,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (isDev && !useDistRenderer) {
    void mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    void mainWindow.loadFile(getRendererHtmlPath());
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("project:new", async () => ({
  doc: createProject(),
  filePath: null
}));

ipcMain.handle("project:open", async () => {
  const testPath = getE2ePath("project.xfd.json");
  if (testPath) {
    try {
      const doc = await openProjectFile(testPath);
      return { doc, filePath: testPath };
    } catch {
      return null;
    }
  }

  const result = await dialog.showOpenDialog({
    filters: [{ name: "Form Designer Project", extensions: ["xfd.json"] }],
    properties: ["openFile"]
  });

  if (result.canceled || !result.filePaths[0]) {
    return null;
  }

  const filePath = result.filePaths[0];
  const doc = await openProjectFile(filePath);
  return { doc, filePath };
});

ipcMain.handle("project:save", async (_, payload: { doc: ProjectDoc; filePath: string | null }) => {
  if (!payload.filePath) {
    return null;
  }

  await saveProjectFile(payload.filePath, payload.doc);
  return { doc: payload.doc, filePath: payload.filePath };
});

ipcMain.handle("project:saveAs", async (_, doc: ProjectDoc) => {
  const testPath = getE2ePath("project.xfd.json");
  if (testPath) {
    await saveProjectFile(testPath, doc);
    return { doc, filePath: testPath };
  }

  const result = await dialog.showSaveDialog({
    filters: [{ name: "Form Designer Project", extensions: ["xfd.json"] }],
    defaultPath: `${doc.form.idString || "form"}.xfd.json`
  });

  if (result.canceled || !result.filePath) {
    return null;
  }

  await saveProjectFile(result.filePath, doc);
  return { doc, filePath: result.filePath };
});

ipcMain.handle("project:validate", async (_, doc: ProjectDoc) => validateProject(doc));

ipcMain.handle("project:exportXlsx", async (_, payload: { doc: ProjectDoc }) => {
  const validation = validateProject(payload.doc);
  if (validation.errors.length) {
    return { ok: false, message: "Fix validation errors before export." };
  }

  const testPath = getE2ePath("project.xlsx");
  if (testPath) {
    await exportProjectXlsx(testPath, payload.doc);
    return { ok: true, message: `Exported ${path.basename(testPath)}.` };
  }

  const result = await dialog.showSaveDialog({
    filters: [{ name: "Excel Workbook", extensions: ["xlsx"] }],
    defaultPath: `${payload.doc.form.idString || "form"}.xlsx`
  });

  if (result.canceled || !result.filePath) {
    return { ok: false, message: "Export cancelled." };
  }

  await exportProjectXlsx(result.filePath, payload.doc);
  return { ok: true, message: `Exported ${path.basename(result.filePath)}.` };
});
