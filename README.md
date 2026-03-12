# Cercana Form Designer (Iteration 1)

Electron desktop app for no-code XLSForm authoring.

## Implemented v1 scope
- Electron desktop shell with isolated preload bridge
- React + TypeScript renderer
- Single mobile-width stacked canvas with drag-and-drop reorder
- Widget palette (text, integer, decimal, date, time, select_one, select_multiple, note, image, barcode)
- Field properties editor and form settings editor
- Choice list editor for select questions
- Strict validation (blocking XLSX export on errors)
- Project file operations (`.xfd.json`): new/open/save/save-as
- XLSX export with `survey`, `choices`, `settings`
- Undo/redo history for add/move/edit/delete operations

## Workspace layout
- `apps/desktop/main`: Electron main + preload + IPC handlers
- `apps/desktop/renderer`: React app UI and editor store
- `packages/core`: shared schema/types, factories, validators, XLSForm mapping
- `packages/io`: XLSX generation

## Run
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run package:win
```

## Quality checks
```bash
npm run typecheck
npm test
```

## Notes
- Iteration 1 is intentionally one-way authoring (no XLSX import).
- Export is blocked when validation errors exist.
- Environment currently uses Node `v21.1.0`; some dependencies warn they prefer Node 20 or >=22.