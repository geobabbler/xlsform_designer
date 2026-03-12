import { createId } from "./factory.js";
import type { ChoiceItem, ChoiceList, ProjectDoc } from "./types.js";

function normalizeChoiceItems(items: unknown): ChoiceItem[] {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.map((item) => {
    const raw = (item ?? {}) as Partial<ChoiceItem>;
    return {
      id: raw.id && String(raw.id).trim() ? String(raw.id) : createId("choice"),
      name: raw.name ? String(raw.name) : "",
      label: raw.label ? String(raw.label) : ""
    };
  });
}

function normalizeChoiceLists(choiceLists: unknown): ChoiceList[] {
  if (!Array.isArray(choiceLists)) {
    return [];
  }

  return choiceLists.map((list) => {
    const raw = (list ?? {}) as Partial<ChoiceList>;
    return {
      id: raw.id && String(raw.id).trim() ? String(raw.id) : createId("list"),
      name: raw.name ? String(raw.name) : "",
      items: normalizeChoiceItems(raw.items)
    };
  });
}

export function normalizeProjectDoc(doc: ProjectDoc): ProjectDoc {
  return {
    ...doc,
    choiceLists: normalizeChoiceLists(doc.choiceLists)
  };
}
