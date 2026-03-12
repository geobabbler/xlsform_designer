import type { ProjectDoc, XlsformWorkbook } from "@form-designer/core";
import { toXlsformWorkbook, validateProject } from "@form-designer/core";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

export interface ExportResult {
  ok: boolean;
  errors: string[];
  workbook?: XlsformWorkbook;
  buffer?: Buffer;
}

export function buildXlsxBuffer(doc: ProjectDoc): ExportResult {
  const validation = validateProject(doc);
  if (validation.errors.length) {
    return {
      ok: false,
      errors: validation.errors.map((e) => e.message)
    };
  }

  const workbookModel = toXlsformWorkbook(doc);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(workbookModel.survey), "survey");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(workbookModel.choices), "choices");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(workbookModel.settings), "settings");
  const data = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return {
    ok: true,
    errors: [],
    workbook: workbookModel,
    buffer: data
  };
}
