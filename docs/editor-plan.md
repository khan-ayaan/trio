# Trio Slides — Phase 1 Architecture & Build Plan

This document maps out the Phase 1 (core editor) modules, public APIs, event flows, extension points for Phase 2, and bottom-up build sequence for **Trio Slides** (`demo/`).

## 1. File & Module Layout

All files use plain HTML/CSS and native ES modules (`<script type="module">`) with zero external dependencies, zero network calls, and zero `innerHTML` usage with user content.

### HTML & Styles
- `demo/index.html`: Single-page entry point with Content-Security-Policy header (`default-src 'self'; img-src 'self' blob: data:;`), `#app-root`, `#overlay-root`, `#status-toast`, `#global-image-input`, and `<script type="module" src="./js/main.js">`.
- `demo/css/slide.css`: Shared 1600×900 coordinate-space slide styles (`--slide-scale` scaling, `.slide-frame`, `.slide-canvas`, `.slide-el`, `.el-text`, `.el-shape`, `.el-image`, `.el-image-placeholder`). Identical rendering across Editor canvas, slide-list thumbnails, Home deck cards, and Present mode.
- `demo/css/app.css`: Design tokens from `mockups/c-simple.html` (light theme + dark theme `[data-color-mode="dark"]` with `#60A5FA` accent), accessible `:focus-visible` rings, 44px minimum touch targets, Home view, Editor shell (top bar, left Add rail, slide list with drag indicators, center stage + floating toolbar + notes bar, collapsible right Design panel), popovers, dialogs, and Present view.

### Core Modules (`demo/js/`)
- `js/themes.js`
  - `THEMES`, `THEME_LIST`, `DEFAULT_THEME_ID`, `FONT_STACKS`, `PALETTE_SWATCHES`, `BG_SWATCHES`
  - `getTheme(themeId)`, `resolveColorToken(value, theme, fallbackToken)`
  - `applySlideThemeVars(targetEl, themeId, slideBackground)`
- `js/model.js`
  - Constants: `SLIDE_WIDTH = 1600`, `SLIDE_HEIGHT = 900`, `SCHEMA_VERSION = 1`, `LAYOUT_LIST`
  - Helpers: `uid`, `createRun`, `normalizeRuns`, `runsToPlainText`
  - Factories: `createTextElement`, `createShapeElement`, `createImageElement`, `createElementModel`, `createSlideFromLayout`, `createBlankDeck`, `cloneElement`, `cloneSlide`, `duplicateDeckModel`
  - Maintenance: `normalizeZOrder`, `getSlideLabel`, `migrateElement`, `migrateDeck`
- `js/store.js`
  - IndexedDB (`trio-slides-db`, stores `decks` and `assets`) with automatic in-memory fallback if IndexedDB is blocked.
  - Deck CRUD: `initStore()`, `listDecks()`, `getDeck(id)`, `saveDeck(deck, opts)`, `deleteDeck(id)` (including orphaned image asset cleanup)
  - Image assets: `saveAsset(file)` (validates image MIME + decodes dimensions), `getAssetUrlSync(assetId)`, `resolveAssetUrl(assetId)` (deduplicated object URL cache)
  - App settings (`localStorage` key `trio.settings`): `getSettings()`, `saveSettings(patch)`, `getColorMode()`, `setColorMode(mode)`, `initColorMode()`
- `js/history.js`
  - `HistoryManager` class: `capture(deck, activeSlideId, selectedIds)`, `record(beforeSnapshot, afterSnapshot, { label, coalesceKey, windowMs })`, `canUndo()`, `canRedo()`, `undo()`, `redo()`, `clear(initialSnapshot)`. Max 100 entries; 800ms coalescing for rapid typing, nudging, title edits, and notes.
- `js/ui.js`
  - Safe DOM creation: `el(tag, attrs, ...children)`, `svg(tag, attrs, ...children)`, `icon(name, extraClass)`
  - Shared scaling: `observeSlideScale(frameEl)` (single `ResizeObserver` updating `--slide-scale`)
  - Accessible overlays: `closeAllOverlays`, `openMenu` (arrow-key navigation, Esc close, focus restore), `openPopover` (focus trap, Esc close, viewport clamping), `openDialog`, `promptDialog`, `confirmDialog`, `showToast`, `pickImageFile`
- `js/render.js`
  - Extension registry: `registerElementRenderer(type, fn)`
  - Phase 1 element renderers: `'text'`, `'shape'` (`rect`, `ellipse`, `line`, `arrow`), `'image'` (object URLs + empty slot placeholder)
  - Exports: `renderSlide(slide, deck, { mode })`, `renderElementNode(elModel, theme, mode)`
- `js/home.js`
  - `mountHome(rootEl, { navigate })`: Top bar with Light/Dark/System toggle, Start card (`Blank presentation`), Recent decks grid with live slide-1 thumbnails and accessible `⋯` menu (`Open`, `Rename`, `Duplicate`, `Delete` with confirmation).
- `js/present.js`
  - `mountPresent(rootEl, deck, { startIndex, onExit })`: Fullscreen 16:9 letterboxed stage, keyboard navigation (`ArrowRight/Left/Up/Down`, `Space`, `PageUp/Down`, `Home/End`, `Esc`, `B` black screen, `number + Enter` slide jump), click-to-advance, auto-hiding HUD.
- `js/main.js`
  - Bootstraps `initColorMode()` + `initStore()`, handles hash routing (`#/home`, `#/edit/<id>`, `#/present/<id>`), flushes pending autosave and cleans up views/overlays on route transitions.

### Editor Modules (`demo/js/editor/`)
- `js/editor/text.js`
  - `InlineTextController` class, `applyRunsFormatting(runs, patch, range)`, `insertPlainTextIntoRuns(runs, text, start, end)`, `extractRunsFromDom(bodyNode)`.
  - Manages `contenteditable` on `.el-text-body`, plain-text-only `paste`, deterministic `Enter` (`\n`), keyboard shortcuts (`Ctrl/Cmd+B/I/U`), character-offset selection preservation across toolbar interactions.
- `js/editor/toolbar.js`
  - Extension registry: `registerToolbarBuilder(type, builderFn)`
  - `FloatingToolbar` class: Positions above (or flips below) selection bounding box, prevents focus loss on button `mousedown` while capturing inline text range, renders contextual controls for `text`, `shape`, `image`, plus z-order / duplicate / delete / lock controls.
- `js/editor/canvas.js`
  - `CanvasController` class: Renders active slide + selection overlay + snapping guides + marquee box; handles single/multi-select, drag-to-move with 8px slide/element snapping (`Alt` bypasses), 8-handle rotation-aware resize (`Shift` keeps ratio), rotation handle (`Shift` snaps 15°), drag-and-drop image upload, and fit-aware zoom (`50%`–`200%`).
- `js/editor/panels.js`
  - `mountEditor(rootEl, deck, { navigate, initialSlideIndex })`: Wires top bar (Home, title input, Undo/Redo, Saved/Saving status, Appearance menu, Present split button), left Add rail, slide list (5-layout picker, drag reorder, `Alt+↑/↓` keyboard reorder, `⋯`/right-click context menu, per-slide 120ms debounced thumbnail updates), speaker notes, collapsible right Design panel (4 themes, theme vs custom colour background, Apply to all slides), 500ms debounced autosave with flush, and document-level keyboard shortcuts.

---

## 2. Event Flows

### A. Selection & Multi-Select
1. `pointerdown` on `.slide-el`:
   - If currently inline-editing a different element, commit & stop editing first.
   - If currently inline-editing *this* element, let browser handle cursor placement inside `.el-text-body`.
   - If `Shift` is held: toggle `el.id` in `selectedIds`; otherwise if `el.id` is not already selected, set `selectedIds = [el.id]`.
2. `pointerdown` on empty slide/stage background:
   - Clears selection (unless `Shift` held) and starts a `.marquee-box` drag; on `pointermove`, highlights all elements intersecting the marquee rectangle.
3. Double-click on unlocked `text` enters `InlineTextController.startEditing`; double-click on unlocked `image` triggers image file replacement.
4. `Tab` / `Shift+Tab` on canvas cycles through slide elements in z-order.

### B. Drag Move, Resize & Rotate
1. At `pointerdown` on an unlocked element, handle (`nw..w`), or `.rot-knob`, `CanvasController` captures `beforeSnapshot = history.capture(...)`.
2. On `pointermove`:
   - **Move** (after >3px threshold): computes delta in 1600×900 slide space, checks snap candidates (`0/800/1600`, `0/450/900`, and unselected element edges/centers within 8px unless `Alt` is held), renders `.snap-guide-v` / `.snap-guide-h`, and updates element DOM `left`/`top` + selection box directly.
   - **Resize**: projects pointer onto the element's rotated local axes relative to the fixed opposite anchor so rotated elements never jump; `Shift` preserves initial `w0 / h0`; clamps `w >= 40`, `h >= 24`; updates element DOM & re-renders SVG shapes live.
   - **Rotate**: computes angle from element center to pointer; `Shift` snaps to `15°`; updates `transform: rotate(...)` and live degree badge.
3. On `pointerup`: if geometry changed, calls `onCommit(beforeSnapshot, label)` -> records 1 `HistoryManager` entry, updates floating toolbar, schedules per-slide thumbnail refresh (120ms), and marks deck dirty for autosave (500ms).

### C. Inline Text Editing & Toolbar Formatting
1. `InlineTextController.startEditing` sets `contentEditable="true"` on `.el-text-body`, captures `beforeSnapshot`, and focuses the text body.
2. `paste` intercepts clipboard `text/plain`, normalizes CRLF, splices into `element.text` runs via `insertPlainTextIntoRuns`, re-renders spans, and restores caret.
3. Clicking a toolbar button triggers `mousedown` on `.floating-toolbar`, which captures `{ elementId, start, end }` before focus changes and calls `e.preventDefault()` on buttons so selection remains visible.
4. Formatting (`Bold`, `Italic`, `Underline`, `Colour`) applies to `[start, end)` when a range is selected, or all runs when box-selected / collapsed, and immediately updates DOM + Undo history.

### D. Undo / Redo & Autosave Pipeline
```
Mutation -> HistoryManager.record(before, after, { coalesceKey })
         -> Update Undo/Redo button disabled states
         -> Schedule debounced thumbnail update (120ms, only changed slide)
         -> Schedule debounced IndexedDB saveDeck (500ms, "Saving…" -> "Saved")
```
Navigating (`Home` or `Present`) or `pagehide` cancels the timer and calls `flushSave()` synchronously/awaited before switching views.

---

## 3. Phase 2 Extension Points
- **`render.js`**: `registerElementRenderer('table', ...)` and `registerElementRenderer('chart', ...)` plug directly into `renderSlide` and `renderElementNode` without modifying core rendering.
- **`toolbar.js`**: `registerToolbarBuilder('table', ...)` and `registerToolbarBuilder('chart', ...)` extend the floating contextual toolbar cleanly.
- **`model.js`**: `migrateElement` preserves `table` and `chart` fields and `slide.transition` / `slide.background` (`type: 'image'`) schemas so Phase 2 decks open seamlessly.
- **`themes.js`**: Each theme includes `backgroundImage: null` ready for Phase 2 `assets/images/bg-*.jpg` wiring.

---

## 4. Build Order
1. `demo/css/slide.css` and `demo/css/app.css`
2. `demo/index.html`
3. `demo/js/themes.js` -> `demo/js/model.js` -> `demo/js/store.js` -> `demo/js/history.js`
4. `demo/js/ui.js` -> `demo/js/render.js` -> `demo/js/home.js`
5. `demo/js/editor/text.js` -> `demo/js/editor/toolbar.js` -> `demo/js/editor/canvas.js` -> `demo/js/editor/panels.js`
6. `demo/js/present.js` -> `demo/js/main.js`
7. Static verification of all ES module imports/exports, CSP/XSS safety, and Phase 1 checklist coverage.
