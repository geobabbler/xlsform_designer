import type { Field, FieldType, NonSelectFieldType, ProjectDoc } from "./types.js";
import { PROJECT_VERSION } from "./types.js";

const supportsDefaultValue = new Set<FieldType>([
  "text",
  "integer",
  "decimal",
  "date",
  "time",
  "select_one",
  "select_multiple"
]);

export function createId(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createField(type: FieldType): Field {
  const base = {
    id: createId("field"),
    type,
    name: "",
    label: "",
    hint: "",
    required: false,
    relevant: "",
    constraint: "",
    constraintMessage: "",
    defaultValue: supportsDefaultValue.has(type) ? "" : ""
  };

  if (type === "select_one" || type === "select_multiple") {
    return {
      ...base,
      listName: "",
      appearance: ""
    };
  }

  return { ...base, type: type as NonSelectFieldType };
}

export function createProject(): ProjectDoc {
  const now = new Date().toISOString();

  return {
    version: PROJECT_VERSION,
    form: {
      title: "New Form",
      idString: "new_form",
      versionTag: "1",
      defaultLanguage: "en"
    },
    fields: [],
    choiceLists: [],
    meta: {
      createdAt: now,
      updatedAt: now
    }
  };
}

export function updateTimestamp(project: ProjectDoc): ProjectDoc {
  return {
    ...project,
    meta: {
      ...project.meta,
      updatedAt: new Date().toISOString()
    }
  };
}
