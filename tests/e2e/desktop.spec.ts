import { test, expect } from "@playwright/test";
import { _electron as electron } from "playwright";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as XLSX from "xlsx";

test("desktop e2e: create/save/open/export", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "xfd-e2e-"));
  const projectPath = path.join(tempDir, "project.xfd.json");
  const xlsxPath = path.join(tempDir, "project.xlsx");
  const env = { ...process.env } as Record<string, string>;
  delete env.ELECTRON_RUN_AS_NODE;

  const app = await electron.launch({
    args: ["apps/desktop/main/dist/main.js"],
    env: {
      ...env,
      FD_E2E_USE_DIST: "1",
      FD_E2E_DIR: tempDir
    }
  });

  try {
    const page = await app.firstWindow();

    await page.getByRole("button", { name: "Text" }).click();
    await page.getByText("Untitled").first().click();

    const rightPanel = page.locator(".panel-right");
    await rightPanel.getByLabel("Name").fill("respondent_name");
    await rightPanel.getByLabel("Label").fill("Respondent Name");

    await page.getByRole("button", { name: "Save As" }).click();
    await expect
      .poll(async () => {
        try {
          await fs.access(projectPath);
          return true;
        } catch {
          return false;
        }
      })
      .toBe(true);

    await page.getByRole("button", { name: "New" }).click();
    await page.getByRole("button", { name: "Open" }).click();
    await expect(page.getByText("respondent_name")).toBeVisible();

    await page.getByRole("button", { name: "Export XLSX" }).click();
    await expect
      .poll(async () => {
        try {
          await fs.access(xlsxPath);
          return true;
        } catch {
          return false;
        }
      })
      .toBe(true);

    const workbook = XLSX.readFile(xlsxPath);
    expect(workbook.SheetNames).toEqual(expect.arrayContaining(["survey", "choices", "settings"]));
  } finally {
    await app.close();
  }
});
