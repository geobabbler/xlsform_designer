import type { ProjectDoc, ValidatorResult } from "@form-designer/core";

export interface ProjectFileState {
  doc: ProjectDoc;
  filePath: string | null;
}

export interface SavePayload {
  doc: ProjectDoc;
  filePath: string | null;
}

export interface ExportPayload {
  doc: ProjectDoc;
}

export interface DesktopApi {
  projectNew: () => Promise<ProjectFileState>;
  projectOpen: () => Promise<ProjectFileState | null>;
  projectSave: (payload: SavePayload) => Promise<ProjectFileState | null>;
  projectSaveAs: (doc: ProjectDoc) => Promise<ProjectFileState | null>;
  projectValidate: (doc: ProjectDoc) => Promise<ValidatorResult>;
  projectExportXlsx: (payload: ExportPayload) => Promise<{ ok: boolean; message: string }>;
}