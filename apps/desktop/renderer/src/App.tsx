import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Field, FieldType, ValidationIssue } from "@form-designer/core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useEditorStore } from "./state/store";
import "./styles/app.css";

const WIDGETS: Array<{ type: FieldType; label: string }> = [
  { type: "text", label: "Text" },
  { type: "integer", label: "Integer" },
  { type: "decimal", label: "Decimal" },
  { type: "date", label: "Date" },
  { type: "time", label: "Time" },
  { type: "geopoint", label: "Geo Point" },
  { type: "geotrace", label: "Geo Trace" },
  { type: "geoshape", label: "Geo Shape" },
  { type: "select_one", label: "Single Select" },
  { type: "select_multiple", label: "Multi Select" },
  { type: "note", label: "Note" },
  { type: "image", label: "Image" },
  { type: "barcode", label: "Barcode" }
];

function PaletteItem({
  type,
  label,
  onInsert,
  disabled
}: {
  type: FieldType;
  label: string;
  onInsert: (type: FieldType) => void;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `palette:${type}`,
    disabled
  });

  return (
    <button
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={`palette-item ${isDragging ? "dragging" : ""} ${disabled ? "disabled" : ""}`}
      onClick={() => {
        if (!disabled) {
          onInsert(type);
        }
      }}
      {...(disabled ? {} : listeners)}
      {...(disabled ? {} : attributes)}
      disabled={disabled}
      type="button"
    >
      <span>{label}</span>
      <code>{type}</code>
    </button>
  );
}

function FieldCard({
  field,
  selected,
  onSelect,
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  hasError
}: {
  field: Field;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  hasError: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });

  return (
    <article
      ref={setNodeRef}
      className={`field-card ${selected ? "selected" : ""} ${hasError ? "error" : ""} ${isDragging ? "dragging" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter") onSelect();
      }}
    >
      <div className="field-card-title">
        <div>
          <strong>{field.label || "Untitled"}</strong>
          <small>{field.type}</small>
        </div>
        {hasError ? <span className="error-badge">!</span> : null}
      </div>
      <div className="field-card-name">{field.name || "unnamed_field"}</div>
      <div className="field-card-actions">
        <button type="button" onClick={(e) => { e.stopPropagation(); onMoveUp(); }}>Up</button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onMoveDown(); }}>Down</button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onDuplicate(); }}>Duplicate</button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(); }}>Delete</button>
        <button type="button" className="drag-handle" {...attributes} {...listeners} onClick={(e) => e.stopPropagation()}>
          Drag
        </button>
      </div>
    </article>
  );
}

function CanvasDropZone({ children }: { children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: "canvas-dropzone" });

  return (
    <div ref={setNodeRef} className={`canvas-phone ${isOver ? "over" : ""}`}>
      {children}
    </div>
  );
}

export default function App() {
  const { state, selectedField, validation, issues, actions, canRedo, canUndo } = useEditorStore();
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("Ready");
  const [pendingFocusKey, setPendingFocusKey] = useState<string | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const errorIds = useMemo(() => new Set(validation.errors.map((issue) => issue.fieldId).filter(Boolean)), [validation.errors]);

  const fieldIndexMap = useMemo(
    () => new Map(state.doc.fields.map((field, index) => [field.id, index])),
    [state.doc.fields]
  );
  const geometryTypes = useMemo(() => new Set<FieldType>(["geopoint", "geotrace", "geoshape"]), []);
  const hasGeometryField = useMemo(
    () => state.doc.fields.some((field) => geometryTypes.has(field.type)),
    [geometryTypes, state.doc.fields]
  );
  const registerRef = (key: string) => (node: HTMLInputElement | HTMLSelectElement | null) => {
    inputRefs.current[key] = node;
  };

  const fieldError = (property: string): string | null =>
    validation.errors.find((issue) => issue.fieldId === selectedField?.id && issue.path.endsWith(`.${property}`))?.message ?? null;

  const formError = (property: string): string | null =>
    validation.errors.find((issue) => issue.path === `form.${property}`)?.message ?? null;

  const choiceListError = (listIndex: number, property: "name"): string | null =>
    validation.errors.find((issue) => issue.path === `choiceLists.${listIndex}.${property}`)?.message ?? null;

  const choiceItemError = (
    listIndex: number,
    itemIndex: number,
    property: "name" | "label"
  ): string | null =>
    validation.errors.find((issue) => issue.path === `choiceLists.${listIndex}.items.${itemIndex}.${property}`)?.message ?? null;

  const issueFocusKey = (issue: ValidationIssue): string | null => {
    if (issue.path.startsWith("form.")) {
      return issue.path;
    }
    if (issue.path.startsWith("choiceLists.")) {
      return issue.path;
    }
    if (issue.fieldId) {
      const prop = issue.path.split(".").at(-1);
      return prop ? `field.${prop}` : null;
    }
    return null;
  };

  useEffect(() => {
    if (!pendingFocusKey) {
      return;
    }
    const timer = setTimeout(() => {
      inputRefs.current[pendingFocusKey]?.focus();
      setPendingFocusKey(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [pendingFocusKey, selectedField?.id]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    setActiveDragId(null);

    if (!overId) {
      return;
    }

    if (activeId.startsWith("palette:")) {
      const type = activeId.replace("palette:", "") as FieldType;
      const overIndex = overId === "canvas-dropzone" ? state.doc.fields.length : fieldIndexMap.get(overId) ?? state.doc.fields.length;
      actions.addField(type, overIndex);
      return;
    }

    if (activeId === overId || overId === "canvas-dropzone") {
      if (overId === "canvas-dropzone") {
        actions.moveField(activeId, state.doc.fields.length - 1);
      }
      return;
    }

    const oldIndex = fieldIndexMap.get(activeId);
    const newIndex = fieldIndexMap.get(overId);
    if (oldIndex === undefined || newIndex === undefined) {
      return;
    }

    const reordered = arrayMove(state.doc.fields, oldIndex, newIndex);
    actions.reorderFields(reordered.map((field) => field.id));
  };

  const save = async () => {
    if (!state.filePath) {
      const savedAs = await window.desktopApi.projectSaveAs(state.doc);
      if (savedAs) {
        actions.setFilePath(savedAs.filePath);
        setStatus(`Saved ${savedAs.filePath}`);
      }
      return;
    }

    const saved = await window.desktopApi.projectSave({ doc: state.doc, filePath: state.filePath });
    if (saved) {
      setStatus(`Saved ${saved.filePath}`);
    }
  };

  const saveAs = async () => {
    const saved = await window.desktopApi.projectSaveAs(state.doc);
    if (saved) {
      actions.setFilePath(saved.filePath);
      setStatus(`Saved ${saved.filePath}`);
    }
  };

  const open = async () => {
    const loaded = await window.desktopApi.projectOpen();
    if (loaded) {
      actions.openProject(loaded.doc, loaded.filePath);
      setStatus(`Opened ${loaded.filePath}`);
    }
  };

  const createNew = async () => {
    const project = await window.desktopApi.projectNew();
    actions.openProject(project.doc, null);
    setStatus("Created new project");
  };

  const exportXlsx = async () => {
    if (validation.errors.length > 0) {
      const first = validation.errors[0];
      if (first.fieldId) {
        actions.selectField(first.fieldId);
      }
      setPendingFocusKey(issueFocusKey(first));
      setStatus(`Fix validation errors before export: ${first.message}`);
      return;
    }
    const result = await window.desktopApi.projectExportXlsx({ doc: state.doc });
    setStatus(result.message);
  };

  return (
    <div className="app-shell">
      <header className="toolbar">
        <h1>XLSForm Designer</h1>
        <div className="toolbar-actions">
          <button type="button" onClick={createNew}>New</button>
          <button type="button" onClick={open}>Open</button>
          <button type="button" onClick={save}>Save</button>
          <button type="button" onClick={saveAs}>Save As</button>
          <button type="button" onClick={exportXlsx}>Export XLSX</button>
          <button type="button" onClick={actions.undo} disabled={!canUndo}>Undo</button>
          <button type="button" onClick={actions.redo} disabled={!canRedo}>Redo</button>
        </div>
      </header>

      <main className="layout-grid">
        <section className="panel panel-left">
          <h2>Widgets</h2>
          <div className="palette-list">
            {WIDGETS.map((widget) => (
              <PaletteItem
                key={widget.type}
                type={widget.type}
                label={widget.label}
                disabled={hasGeometryField && geometryTypes.has(widget.type)}
                onInsert={(type) => {
                  const selectedIndex = state.selectedFieldId ? (fieldIndexMap.get(state.selectedFieldId) ?? -1) : -1;
                  actions.addField(type, selectedIndex + 1);
                }}
              />
            ))}
          </div>
          <h2>Form Settings</h2>
          <label>
            Title
            <input
              ref={registerRef("form.title")}
              value={state.doc.form.title}
              onChange={(e) => actions.updateForm({ title: e.target.value })}
            />
            {formError("title") ? <span className="inline-error">{formError("title")}</span> : null}
          </label>
          <label>
            Form ID
            <input
              ref={registerRef("form.idString")}
              value={state.doc.form.idString}
              onChange={(e) => actions.updateForm({ idString: e.target.value })}
            />
            {formError("idString") ? <span className="inline-error">{formError("idString")}</span> : null}
          </label>
          <label>
            Version
            <input
              value={state.doc.form.versionTag}
              onChange={(e) => actions.updateForm({ versionTag: e.target.value })}
            />
          </label>
          <label>
            Default Language
            <input
              value={state.doc.form.defaultLanguage}
              onChange={(e) => actions.updateForm({ defaultLanguage: e.target.value })}
            />
          </label>
        </section>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <section className="panel panel-center">
            <h2>Mobile Canvas</h2>
            <CanvasDropZone>
              <SortableContext items={state.doc.fields.map((field) => field.id)} strategy={verticalListSortingStrategy}>
                {state.doc.fields.length === 0 ? <p className="placeholder">Drag a widget here.</p> : null}
                {state.doc.fields.map((field, index) => (
                  <FieldCard
                    key={field.id}
                    field={field}
                    selected={field.id === state.selectedFieldId}
                    hasError={errorIds.has(field.id)}
                    onSelect={() => actions.selectField(field.id)}
                    onDelete={() => actions.deleteField(field.id)}
                    onDuplicate={() => actions.duplicateField(field.id)}
                    onMoveUp={() => actions.moveField(field.id, Math.max(0, index - 1))}
                    onMoveDown={() => actions.moveField(field.id, Math.min(state.doc.fields.length - 1, index + 1))}
                  />
                ))}
              </SortableContext>
            </CanvasDropZone>
          </section>

          <DragOverlay>
            {activeDragId?.startsWith("palette:") ? (
              <div className="drag-overlay">{activeDragId.replace("palette:", "")}</div>
            ) : null}
          </DragOverlay>
        </DndContext>

        <section className="panel panel-right">
          <h2>Properties</h2>
          {!selectedField ? <p>Select a field card.</p> : (
            <div className="prop-grid">
              <label>
                Type
                <input value={selectedField.type} disabled />
                {fieldError("type") ? <span className="inline-error">{fieldError("type")}</span> : null}
              </label>
              <label>
                Name
                <input
                  ref={registerRef("field.name")}
                  value={selectedField.name}
                  onChange={(e) => actions.updateField(selectedField.id, { name: e.target.value })}
                />
                {fieldError("name") ? <span className="inline-error">{fieldError("name")}</span> : null}
              </label>
              <label>
                Label
                <input
                  ref={registerRef("field.label")}
                  value={selectedField.label}
                  onChange={(e) => actions.updateField(selectedField.id, { label: e.target.value })}
                />
                {fieldError("label") ? <span className="inline-error">{fieldError("label")}</span> : null}
              </label>
              <label>
                Hint
                <input
                  ref={registerRef("field.hint")}
                  value={selectedField.hint}
                  onChange={(e) => actions.updateField(selectedField.id, { hint: e.target.value })}
                />
              </label>
              <label>
                Relevant
                <input
                  ref={registerRef("field.relevant")}
                  value={selectedField.relevant}
                  onChange={(e) => actions.updateField(selectedField.id, { relevant: e.target.value })}
                />
                {fieldError("relevant") ? <span className="inline-error">{fieldError("relevant")}</span> : null}
              </label>
              <label>
                Constraint
                <input
                  ref={registerRef("field.constraint")}
                  value={selectedField.constraint}
                  onChange={(e) => actions.updateField(selectedField.id, { constraint: e.target.value })}
                />
                {fieldError("constraint") ? <span className="inline-error">{fieldError("constraint")}</span> : null}
              </label>
              <label>
                Constraint Message
                <input
                  ref={registerRef("field.constraintMessage")}
                  value={selectedField.constraintMessage}
                  onChange={(e) => actions.updateField(selectedField.id, { constraintMessage: e.target.value })}
                />
                {fieldError("constraintMessage") ? <span className="inline-error">{fieldError("constraintMessage")}</span> : null}
              </label>
              <label>
                Default Value
                <input
                  value={selectedField.defaultValue}
                  onChange={(e) => actions.updateField(selectedField.id, { defaultValue: e.target.value })}
                />
              </label>
              {(selectedField.type === "select_one" || selectedField.type === "select_multiple") ? (
                <>
                  <label>
                    Choice List
                    <select
                      ref={registerRef("field.listName")}
                      value={selectedField.listName}
                      onChange={(e) => actions.updateField(selectedField.id, { listName: e.target.value })}
                    >
                      <option value="">Select list</option>
                      {state.doc.choiceLists.map((list) => (
                        <option key={list.id} value={list.name}>{list.name}</option>
                      ))}
                    </select>
                    {fieldError("listName") ? <span className="inline-error">{fieldError("listName")}</span> : null}
                  </label>
                  <label>
                    Appearance
                    <input
                      value={selectedField.appearance ?? ""}
                      onChange={(e) => actions.updateField(selectedField.id, { appearance: e.target.value })}
                    />
                  </label>
                </>
              ) : null}
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={selectedField.required}
                  onChange={(e) => actions.updateField(selectedField.id, { required: e.target.checked })}
                />
                Required
              </label>
            </div>
          )}

          <h2>Choice Lists</h2>
          <button type="button" onClick={() => actions.createChoiceList()}>Add Choice List</button>
          <div className="choice-list-group">
            {state.doc.choiceLists.map((list, listIndex) => (
              <article key={list.id} className="choice-list-card">
                <label>
                  List Name
                  <input
                    ref={registerRef(`choiceLists.${listIndex}.name`)}
                    value={list.name}
                    onChange={(e) => actions.updateChoiceListName(list.id, e.target.value)}
                  />
                  {choiceListError(listIndex, "name") ? <span className="inline-error">{choiceListError(listIndex, "name")}</span> : null}
                </label>
                {list.items.map((item, itemIndex) => (
                  <div key={item.id} className="choice-item-row">
                    <input
                      ref={registerRef(`choiceLists.${listIndex}.items.${itemIndex}.name`)}
                      value={item.name}
                      onChange={(e) => actions.updateChoice(list.id, item.id, { name: e.target.value })}
                      placeholder="value"
                    />
                    <input
                      ref={registerRef(`choiceLists.${listIndex}.items.${itemIndex}.label`)}
                      value={item.label}
                      onChange={(e) => actions.updateChoice(list.id, item.id, { label: e.target.value })}
                      placeholder="label"
                    />
                    {choiceItemError(listIndex, itemIndex, "name") ? <span className="inline-error">{choiceItemError(listIndex, itemIndex, "name")}</span> : null}
                    {choiceItemError(listIndex, itemIndex, "label") ? <span className="inline-error warning">{choiceItemError(listIndex, itemIndex, "label")}</span> : null}
                  </div>
                ))}
                <button type="button" onClick={() => actions.addChoice(list.id)}>Add Choice</button>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="issues-panel">
        <div>
          <strong>Errors: {validation.errors.length}</strong>
          <strong>Warnings: {validation.warnings.length}</strong>
          <span>{status}</span>
        </div>
        <ul>
          {issues.map((issue, index) => (
            <li key={`${issue.path}_${index}`}>
              <button
                type="button"
                className={issue.severity}
                onClick={() => {
                  if (issue.fieldId) {
                    actions.selectField(issue.fieldId);
                  }
                  setPendingFocusKey(issueFocusKey(issue));
                }}
              >
                [{issue.severity}] {issue.message}
              </button>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
