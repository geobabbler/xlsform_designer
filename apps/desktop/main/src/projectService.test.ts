import { createField, createProject } from "@form-designer/core";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { exportProjectXlsx, openProjectFile, saveProjectFile } from "./projectService.js";

describe("desktop smoke flow", () => {
  it("supports new -> save -> open -> export xlsx", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "xfd-smoke-"));
    const projectPath = path.join(tmpDir, "sample.xfd.json");
    const xlsxPath = path.join(tmpDir, "sample.xlsx");

    const project = createProject();
    const name = createField("text");
    name.name = "respondent_name";
    name.label = "Respondent Name";
    project.fields.push(name);

    await saveProjectFile(projectPath, project);
    const opened = await openProjectFile(projectPath);
    expect(opened.fields[0]?.name).toBe("respondent_name");

    await exportProjectXlsx(xlsxPath, opened);
    const workbook = XLSX.readFile(xlsxPath);
    expect(workbook.SheetNames).toEqual(expect.arrayContaining(["survey", "choices", "settings"]));
  });
});
