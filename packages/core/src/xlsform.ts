import type { ProjectDoc, XlsformWorkbook } from "./types.js";
import { toXlsType } from "./utils.js";

export function toXlsformWorkbook(project: ProjectDoc): XlsformWorkbook {
  const survey = project.fields.map((field) => {
    const type =
      field.type === "select_one" || field.type === "select_multiple"
        ? toXlsType(field.type, field.listName)
        : toXlsType(field.type);

    return {
      type,
      name: field.name,
      label: field.label,
      hint: field.hint,
      required: field.required ? "yes" : "",
      relevant: field.relevant,
      constraint: field.constraint,
      constraint_message: field.constraintMessage,
      default: field.defaultValue,
      appearance:
        field.type === "select_one" || field.type === "select_multiple"
          ? field.appearance ?? ""
          : ""
    };
  });

  const choices = project.choiceLists.flatMap((list) =>
    list.items.map((item) => ({
      list_name: list.name,
      name: item.name,
      label: item.label
    }))
  );

  const settings = [
    {
      form_title: project.form.title,
      form_id: project.form.idString,
      version: project.form.versionTag,
      default_language: project.form.defaultLanguage
    }
  ];

  return { survey, choices, settings };
}