import {
  createField,
  createId,
  createProject,
  type ChoiceList,
  type Field,
  type FieldType,
  type ProjectDoc,
  type ValidationIssue,
  validateProject
} from "@form-designer/core";
import { useMemo, useState } from "react";

export interface EditorState {
  doc: ProjectDoc;
  selectedFieldId: string | null;
  filePath: string | null;
}

interface HistoryState {
  past: EditorState[];
  present: EditorState;
  future: EditorState[];
}

function cloneState(state: EditorState): EditorState {
  return JSON.parse(JSON.stringify(state)) as EditorState;
}

function initialState(): EditorState {
  return {
    doc: createProject(),
    selectedFieldId: null,
    filePath: null
  };
}

export function useEditorStore() {
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: initialState(),
    future: []
  });

  const setPresent = (updater: (state: EditorState) => EditorState): void => {
    setHistory((prev) => {
      const next = updater(cloneState(prev.present));
      return {
        past: [...prev.past, cloneState(prev.present)],
        present: next,
        future: []
      };
    });
  };

  const setWithoutHistory = (updater: (state: EditorState) => EditorState): void => {
    setHistory((prev) => ({
      ...prev,
      present: updater(cloneState(prev.present))
    }));
  };

  const actions = {
    selectField(fieldId: string | null) {
      setWithoutHistory((state) => ({ ...state, selectedFieldId: fieldId }));
    },
    newProject() {
      setPresent(() => initialState());
    },
    openProject(doc: ProjectDoc, filePath: string | null) {
      setPresent(() => ({
        doc,
        filePath,
        selectedFieldId: doc.fields[0]?.id ?? null
      }));
    },
    setFilePath(filePath: string | null) {
      setWithoutHistory((state) => ({ ...state, filePath }));
    },
    updateForm(partial: Partial<ProjectDoc["form"]>) {
      setPresent((state) => ({
        ...state,
        doc: {
          ...state.doc,
          form: { ...state.doc.form, ...partial }
        }
      }));
    },
    addField(type: FieldType, index?: number) {
      setPresent((state) => {
        const field = createField(type);
        const fields = [...state.doc.fields];
        const insertAt = index === undefined ? fields.length : index;
        fields.splice(insertAt, 0, field);

        return {
          ...state,
          selectedFieldId: field.id,
          doc: { ...state.doc, fields }
        };
      });
    },
    duplicateField(fieldId: string) {
      setPresent((state) => {
        const idx = state.doc.fields.findIndex((f) => f.id === fieldId);
        if (idx < 0) return state;
        const source = state.doc.fields[idx];
        const copy = { ...source, id: createId("field"), name: `${source.name}_copy` } as Field;
        const fields = [...state.doc.fields];
        fields.splice(idx + 1, 0, copy);
        return { ...state, selectedFieldId: copy.id, doc: { ...state.doc, fields } };
      });
    },
    deleteField(fieldId: string) {
      setPresent((state) => {
        const fields = state.doc.fields.filter((f) => f.id !== fieldId);
        const selected = state.selectedFieldId === fieldId ? fields[0]?.id ?? null : state.selectedFieldId;
        return { ...state, selectedFieldId: selected, doc: { ...state.doc, fields } };
      });
    },
    moveField(fieldId: string, toIndex: number) {
      setPresent((state) => {
        const fields = [...state.doc.fields];
        const from = fields.findIndex((f) => f.id === fieldId);
        if (from < 0) return state;
        const [item] = fields.splice(from, 1);
        const bounded = Math.max(0, Math.min(toIndex, fields.length));
        fields.splice(bounded, 0, item);
        return { ...state, doc: { ...state.doc, fields } };
      });
    },
    reorderFields(fieldIds: string[]) {
      setPresent((state) => {
        const byId = new Map(state.doc.fields.map((field) => [field.id, field]));
        const fields = fieldIds.map((id) => byId.get(id)).filter(Boolean) as Field[];
        if (fields.length !== state.doc.fields.length) {
          return state;
        }
        return { ...state, doc: { ...state.doc, fields } };
      });
    },
    updateField(fieldId: string, partial: Partial<Field>) {
      setPresent((state) => ({
        ...state,
        doc: {
          ...state.doc,
          fields: state.doc.fields.map((field) =>
            field.id === fieldId
              ? ({ ...field, ...partial } as Field)
              : field
          )
        }
      }));
    },
    createChoiceList(name = "choices") {
      setPresent((state) => {
        const uniqueName = (() => {
          let candidate = name;
          let index = 1;
          const names = new Set(state.doc.choiceLists.map((c) => c.name));
          while (names.has(candidate)) {
            candidate = `${name}_${index}`;
            index += 1;
          }
          return candidate;
        })();

        const list: ChoiceList = {
          id: createId("list"),
          name: uniqueName,
          items: [{ id: createId("choice"), name: "option_1", label: "Option 1" }]
        };

        return {
          ...state,
          doc: {
            ...state.doc,
            choiceLists: [...state.doc.choiceLists, list]
          }
        };
      });
    },
    updateChoiceListName(listId: string, nextName: string) {
      setPresent((state) => {
        const target = state.doc.choiceLists.find((list) => list.id === listId);
        if (!target) {
          return state;
        }

        return {
          ...state,
          doc: {
            ...state.doc,
            choiceLists: state.doc.choiceLists.map((list) =>
              list.id === listId ? { ...list, name: nextName } : list
            ),
            fields: state.doc.fields.map((field) => {
              if ((field.type === "select_one" || field.type === "select_multiple") && field.listName === target.name) {
                return { ...field, listName: nextName };
              }
              return field;
            })
          }
        };
      });
    },
    addChoice(listId: string) {
      setPresent((state) => ({
        ...state,
        doc: {
          ...state.doc,
          choiceLists: state.doc.choiceLists.map((list) =>
            list.id === listId
              ? {
                  ...list,
                  items: [
                    ...list.items,
                    {
                      id: createId("choice"),
                      name: `option_${list.items.length + 1}`,
                      label: `Option ${list.items.length + 1}`
                    }
                  ]
                }
              : list
          )
        }
      }));
    },
    updateChoice(listId: string, itemId: string, partial: { name?: string; label?: string }) {
      setPresent((state) => ({
        ...state,
        doc: {
          ...state.doc,
          choiceLists: state.doc.choiceLists.map((list) =>
            list.id === listId
              ? {
                  ...list,
                  items: list.items.map((item) => (item.id === itemId ? { ...item, ...partial } : item))
                }
              : list
          )
        }
      }));
    },
    undo() {
      setHistory((prev) => {
        if (!prev.past.length) return prev;
        const previous = prev.past[prev.past.length - 1];
        return {
          past: prev.past.slice(0, -1),
          present: previous,
          future: [cloneState(prev.present), ...prev.future]
        };
      });
    },
    redo() {
      setHistory((prev) => {
        if (!prev.future.length) return prev;
        const next = prev.future[0];
        return {
          past: [...prev.past, cloneState(prev.present)],
          present: next,
          future: prev.future.slice(1)
        };
      });
    }
  };

  const selectedField = useMemo(
    () => history.present.doc.fields.find((field) => field.id === history.present.selectedFieldId) ?? null,
    [history.present.doc.fields, history.present.selectedFieldId]
  );

  const validation = useMemo(() => validateProject(history.present.doc), [history.present.doc]);
  const issues: ValidationIssue[] = useMemo(
    () => [...validation.errors, ...validation.warnings],
    [validation.errors, validation.warnings]
  );

  return {
    state: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    selectedField,
    validation,
    issues,
    actions
  };
}
