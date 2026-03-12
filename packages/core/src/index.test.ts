import { describe, expect, it } from "vitest";
import {
  createField,
  createProject,
  normalizeProjectDoc,
  toXlsformWorkbook,
  validateExpression,
  validateProject,
  type SelectField
} from "../src/index.js";

describe("core validation", () => {
  it("flags missing field names", () => {
    const doc = createProject();
    const field = createField("text");
    field.label = "A";
    doc.fields.push(field);

    const result = validateProject(doc);
    expect(result.errors.some((e) => e.path.endsWith(".name"))).toBe(true);
  });

  it("allows a minimal valid select form", () => {
    const doc = createProject();
    const field = createField("select_one") as SelectField;
    field.name = "fruit";
    field.label = "Fruit";
    field.listName = "fruits";
    doc.fields.push(field);
    doc.choiceLists.push({
      id: "list_1",
      name: "fruits",
      items: [{ id: "1", name: "apple", label: "Apple" }]
    });

    const result = validateProject(doc);
    expect(result.errors.length).toBe(0);
  });

  it("normalizes legacy choice lists without ids", () => {
    const doc = createProject() as any;
    doc.choiceLists = [{ name: "legacy", items: [{ name: "a", label: "A" }] }];
    const normalized = normalizeProjectDoc(doc);
    expect(normalized.choiceLists[0]?.id).toBeTruthy();
    expect(normalized.choiceLists[0]?.items[0]?.id).toBeTruthy();
  });

  it("allows only one geometry field per form", () => {
    const doc = createProject();
    const point = createField("geopoint");
    point.name = "location_1";
    point.label = "Location 1";
    doc.fields.push(point);

    const trace = createField("geotrace");
    trace.name = "location_2";
    trace.label = "Location 2";
    doc.fields.push(trace);

    const result = validateProject(doc);
    expect(
      result.errors.some((e) => e.message.includes("Only one geometry field is allowed per form"))
    ).toBe(true);
  });
});

describe("xlsform mapping", () => {
  it("maps form to survey/choices/settings", () => {
    const doc = createProject();
    const field = createField("text");
    field.name = "name";
    field.label = "Name";
    doc.fields.push(field);

    const wb = toXlsformWorkbook(doc);
    expect(wb.survey.length).toBe(1);
    expect(wb.settings[0].form_id).toBe(doc.form.idString);
  });
});

describe("expression parser", () => {
  it("accepts common XLSForm-like expressions", () => {
    expect(validateExpression("${age} >= 18 and selected(${fruit}, 'apple')")).toBe(true);
    expect(validateExpression("not(${consent} = 'yes')")).toBe(true);
  });

  it("rejects malformed expressions", () => {
    expect(validateExpression("${age} >")).toBe(false);
    expect(validateExpression("selected(${fruit}, 'apple'")).toBe(false);
    expect(validateExpression("${bad-name} = 1")).toBe(false);
  });
});
