import { type ProjectDoc } from "@form-designer/core";
import { buildXlsxBuffer } from "@form-designer/io";
import * as fs from "node:fs/promises";
import { randomUUID } from "node:crypto";

function fallbackId(prefix: string): string {
  return `${prefix}_${randomUUID().slice(0, 8)}`;
}

function normalizeProjectDoc(doc: ProjectDoc): ProjectDoc {
  return {
    ...doc,
    choiceLists: (doc.choiceLists ?? []).map((list) => ({
      ...list,
      id: list.id && String(list.id).trim() ? String(list.id) : fallbackId("list"),
      items: (list.items ?? []).map((item) => ({
        ...item,
        id: item.id && String(item.id).trim() ? String(item.id) : fallbackId("choice")
      }))
    }))
  };
}

export async function saveProjectFile(filePath: string, doc: ProjectDoc): Promise<void> {
  const withMeta = {
    ...doc,
    meta: {
      ...doc.meta,
      updatedAt: new Date().toISOString()
    }
  };
  await fs.writeFile(filePath, JSON.stringify(withMeta, null, 2), "utf-8");
}

export async function openProjectFile(filePath: string): Promise<ProjectDoc> {
  const text = await fs.readFile(filePath, "utf-8");
  return normalizeProjectDoc(JSON.parse(text) as ProjectDoc);
}

export async function exportProjectXlsx(filePath: string, doc: ProjectDoc): Promise<void> {
  const workbook = buildXlsxBuffer(doc);
  if (!workbook.ok || !workbook.buffer) {
    throw new Error(workbook.errors.join("\n") || "Failed to build workbook.");
  }
  await fs.writeFile(filePath, workbook.buffer);
}
