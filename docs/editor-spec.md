# Trio Slides: editor spec

Written by Claude (architect) for agy (builder). Codex reviews each phase. This spec is the contract: if something isn't here, ask instead of inventing scope.

## Goal

A real, local presentation editor in the browser. It runs from a tiny static server with no build step, no npm and no internet. It should be light enough for an old laptop. The visual design follows mockup C ("Simple for anyone", `mockups/c-simple.html`) plus a light/dark setting and a Home screen.

It replaces the old Markdown demo in `demo/`.

## Non-negotiables

- Plain HTML, CSS and JavaScript with native ES modules (`<script type="module">`). No frameworks, no bundler, no CDN, no web fonts, no external requests. Allowed: system fonts and inline SVG icons we draw ourselves.
- Runs by serving `demo/` (`python -m http.server`). ES modules don't load from `file://`, so we don't support it.
- Own identity, called **Trio Slides**. No logos, icon sets, colours or names from Microsoft, Apple or Google products.
- Everything the UI shows must work. If a feature isn't built yet, its control is not shown. No dead buttons.
- Accessibility: every control has an accessible name and a visible focus ring. Dialogs and popovers move focus in, trap it, close on Esc and return focus to their trigger. Menus support arrow keys. These were Codex's findings on the mockups.
- Security: user text never goes into `innerHTML` unescaped. Build the DOM with `textContent` and `createElement`, or escape it. This covers chart labels, table cells, slide titles in lists and file names. Imported files are validated before use.
- Performance: editing a 30-slide deck with 20 images stays smooth. Thumbnails re-render only for the slide that changed, debounced.

## File layout (`demo/`)

```
index.html            one page; Home and Editor are views inside it
css/app.css           tokens (light + dark), layout, components
css/slide.css         slide rendering (shared by canvas, thumbnails, present, print)
js/main.js            boot, routing between Home / Editor / Present (hash: #/home, #/edit/<id>, #/present/<id>)
js/store.js           IndexedDB: decks + image blobs; settings in localStorage
js/model.js           deck/slide/element schema, factories, migrations
js/history.js         undo/redo (command stack, max 100, coalesce rapid typing and drags)
js/home.js            Home screen
js/editor/canvas.js   render the current slide, selection, drag/resize/rotate, snapping guides
js/editor/text.js     inline text editing (contenteditable restricted to text, paste as plain text)
js/editor/toolbar.js  floating format toolbar for the selection
js/editor/panels.js   left Add rail, slide list, right Design panel, notes
js/render.js          render a slide model to DOM (one function used everywhere)
js/chart.js           SVG bar/line/pie from data
js/table.js           table element: render + cell editing
js/themes.js          theme definitions
js/present.js         full-screen presenting with transitions
js/presenter.js       presenter view (second window via window.open + BroadcastChannel)
js/export.js          PDF via print CSS, PNG via SVG foreignObject to canvas
js/library.js         built-in image library and templates
assets/images/        Codex images (JPEG, at most 1600px wide)
assets/decks/         demo deck + templates as JSON
```

## Data model

```js
Deck    { id, title, createdAt, updatedAt, themeId, aspect: "16:9", slides: Slide[] }
Slide   { id, layout, background: { type: "theme"|"color"|"image", value }, transition: { type: "none"|"fade"|"push"|"zoom", duration: 300..1500 }, notes: string, elements: Element[] }
Element { id, type: "text"|"shape"|"image"|"table"|"chart", x, y, w, h, rotation, z, locked?, ...typeProps }
  text:  { text: rich runs [{ text, bold, italic, underline, color }], fontSize, align, valign, role: "title"|"body"|"caption" }
  shape: { shape: "rect"|"ellipse"|"line"|"arrow", fill, stroke, strokeWidth, radius }
  image: { assetId | src, fit: "cover"|"contain", alt }
  table: { rows, cols, cells: string[][], headerRow: true, style }
  chart: { kind: "bar"|"line"|"pie", data: [{ label, value }], title, showValues }
```

- The slide coordinate system is fixed at 1600×900 and scaled to fit wherever it's shown.
- User images go into IndexedDB as Blobs, referenced by `assetId`. Built-in images are referenced by path.
- Saving is automatic (debounced 500 ms) and shows "Saved" / "Saving…" in the top bar.
- Export and import of a whole deck as a `.trio.json` file, with images inlined as data URLs, is how people move decks between machines.

## Screens

### Home

- Top bar: app name, a light/dark/system setting, and an Import button for `.trio.json`.
- **Start**: "Blank presentation" card, then 4 template cards, each with its Codex hero image as the thumbnail.
- **Showcase**: one large card, "How Trio was built", that opens the demo deck. If the user has no decks yet, it's the first thing they see.
- **Your presentations**: recent decks as cards (thumbnail of slide 1, title, last edited), each with a menu: Open, Rename, Duplicate, Export, Delete (Delete asks to confirm). An empty state with one sentence and the Blank button.
- Opening a template or the demo creates a *copy* the user owns. The originals never change.

### Editor (mockup C layout)

- **Top bar**: Home button, editable deck title, Undo/Redo, save status, theme toggle, **Present** (split: From beginning / From current slide / Presenter view), **Export** (PDF, PNG of current slide, PNG of all slides as separate downloads, `.trio.json`).
- **Left Add rail**: Select, Text, Picture (upload, or "Image library" dialog with the Codex images), Shape (rect, ellipse, line, arrow), Table (size picker up to 8×8), Chart (dialog: type, editable data grid, live preview, Insert), New slide.
- **Slide list**: thumbnails, drag to reorder, keyboard reorder (Alt+↑/↓), right-click or ⋯ menu: Duplicate, Delete, Move up/down. "New slide" opens the layout picker (Title, Title + text, Two columns, Picture + text, Blank).
- **Canvas**: click to select, Shift-click for multi-select, drag to move, 8 handles to resize (Shift keeps the ratio), a rotation handle (Shift snaps 15°), arrow keys nudge 1px (Shift = 10px), snapping guides to slide centre/edges and other elements, double-click text to edit, Delete/Backspace removes, Ctrl+C/V/D/Z/Y/A work. Zoom −/+/Fit in the bottom bar.
- **Floating format toolbar** above the selection, contextual:
  - text: font size −/+, bold, italic, underline, colour, alignment, "More" (font family from a short list of system stacks, line height, vertical alignment)
  - shape: fill, stroke, stroke width
  - image: replace, fit cover/contain, alt text
  - table: add/remove row/column, header row on/off
  - chart: edit data (reopens the dialog), type
  - all: bring forward/back, duplicate, delete, lock
- **Design panel** (right, collapsible): Theme cards (4), slide background (theme / colour / image), transition for this slide (None, Fade, Push, Zoom + duration), "Apply to all slides".
- **Notes**: under the canvas, "Notes for you (only you see these)".

### Present

- Full screen, with the slide scaled to fit and letterboxed. Keys: →/Space/PageDown/click = next, ←/PageUp = previous, Home/End, Esc exits, B blacks out the screen, number + Enter jumps to that slide. Transitions are animated with CSS (respect `prefers-reduced-motion`).
- **Presenter view**: opens a second window (`window.open`) with the current slide, next slide, notes, an elapsed timer with reset, a clock, and the slide counter. Both windows stay in sync with `BroadcastChannel`. If popups are blocked, fall back to an in-page presenter view.

### Export

- **PDF**: print CSS, one slide per page at 16:9 (`@page { size: 13.333in 7.5in; margin: 0 }`), no blank last page, colours kept, the browser's print dialog says "Save as PDF".
- **PNG**: render the slide DOM into an SVG `foreignObject`, draw it onto a canvas at 1600×900 and download. Images must be inlined as data URLs first, or the canvas is tainted.

## Themes (4) and dark mode

- The app chrome has light and dark modes (tokens in `css/app.css`). The setting can be Light, Dark or System, saved in localStorage.
- Slide themes are separate from the chrome. Each defines background, text, muted, accent, font stacks for headings and body, and an optional Codex background image:
  - **Warm Light**: off-white `#FAF8F4`, ink `#1F1F24`, accent `#2563EB`
  - **Soft Sand**: `#F3EBDD`, ink `#2B2620`, accent `#B4532A`
  - **Slate Night**: `#151821`, text `#E8EAF0`, accent `#7AA2FF`
  - **Harbor Tint**: `#E8F1F2`, ink `#12303A`, accent `#0F766E`

## Built-in content (Codex images, listed in `js/library.js`)

- `assets/images/demo-*.jpg`: the showcase deck.
- `assets/images/tpl-*.jpg`: one hero image per template: pitch, school, travel, launch.
- `assets/images/lib-*.jpg`: a library of 10 images.
- `assets/images/bg-*.jpg`: one background per theme.

### Showcase deck: "How Trio was built" (8 slides)

1. Cover, with `demo-cover.jpg`: "How Trio was built" / "Three AI coding tools, one team, one afternoon"
2. The roles, with `../assets/roles.png` copied in as `demo-roles.jpg`: Claude Code plans and signs off, Antigravity builds, Codex reviews and draws
3. The loop, with `demo-brief.jpg`: brief → build → review → fix → verify (made with shapes and arrows in the editor, so it shows off shapes)
4. "Bugs Codex caught": a table with real entries from `docs/build-log.md` (the `# ` freeze, link clicks in present mode, quadratic regex, the `--uncommitted` + prompt clash)
5. "Time per step": a bar chart with real minutes from the build log (agy demo build 9.7, mockups ~9.5 each, Codex reviews 1 to 2, images 1 to 3)
6. With `demo-review.jpg`: "Every finding is a claim", how Claude checks findings before acting
7. With `demo-build.jpg`: "agy said SUCCESS and wrote nothing", the denied_actions story
8. Closing, with `demo-ship.jpg`: "Your turn", how to use Trio, link to the repo

The speaker notes on each slide explain what the slide shows, so presenter view has something real to display.

## Phases

**Phase 1, core editor:** the model, store, Home (blank deck, recent decks, rename/duplicate/delete, light/dark), the editor shell, slide list (add/duplicate/delete/reorder, layouts), canvas editing for text, shapes and images (upload into IndexedDB), the format toolbar for those three, undo/redo, autosave, notes, themes plus the design panel (no image backgrounds yet), and basic Present (no transitions, no presenter view).

**Phase 2, everything else:** tables, charts, transitions, presenter view, PDF/PNG/JSON export and import, templates, image library, theme background images, the showcase deck, keyboard polish, and the snapping guides if they aren't in yet.

Each phase ends with Codex reviewing it (medium effort) and Claude testing in a real browser against the checklist below.

## Acceptance checklist (Claude tests every item in a browser)

- Home: create a blank deck, rename it, reload, and it's still there. Duplicate and delete work. Light/dark/system switches and persists.
- Editor: add text, shape and image (upload). Move, resize with Shift, rotate with snapping, nudge with the arrow keys. Undo/redo all of it. Multi-select and delete.
- Text: double-click to edit, bold/italic/colour/size/alignment, and pasting HTML comes in as plain text.
- Slides: add from a layout, duplicate, delete, reorder by drag and by keyboard. The thumbnail updates after an edit.
- Table: insert 3×4, edit cells, add a row. Chart: insert a bar chart, edit the data, switch to pie.
- Theme: switch theme, and every slide and thumbnail follows. A slide background colour and image work.
- Present: keys work, transitions play, Esc exits, B blacks out. Presenter view opens in a second window and stays in sync.
- Export: the PDF print preview has one slide per page. PNG downloads at 1600×900. `.trio.json` export then import round-trips the deck with its images.
- Showcase deck and the 4 templates open as copies, with their images.
- Nothing in the console. No request leaves `127.0.0.1`.
- XSS: `<img src=x onerror=alert(1)>` typed into a title, a table cell, a chart label and the deck name shows up as text.
