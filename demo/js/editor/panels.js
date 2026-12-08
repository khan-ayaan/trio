import {
  el,
  svg,
  icon,
  openMenu,
  openPopover,
  closeAllOverlays,
  getFocusableElements,
  trapTabKey,
  showToast,
  pickImageFile
} from '../ui.js';
import {
  SLIDE_WIDTH,
  SLIDE_HEIGHT,
  LAYOUT_LIST,
  createTextElement,
  createShapeElement,
  createImageElement,
  createTableElement,
  createChartElement,
  createSlideFromLayout,
  cloneElement,
  cloneSlide,
  normalizeZOrder,
  getSlideLabel,
  uid
} from '../model.js';
import { THEME_LIST, BG_SWATCHES } from '../themes.js';
import { saveDeck, saveAsset, getColorMode, setColorMode, isMemoryOnly } from '../store.js';
import { HistoryManager } from '../history.js';
import { renderSlide } from '../render.js';
import { InlineTextController, applyRunsFormatting } from './text.js';
import { FloatingToolbar } from './toolbar.js';
import { CanvasController } from './canvas.js';
import { TableEditController, openTablePickerPopover } from '../table.js';
import { openChartDialog } from '../chart.js';
import { openImageLibraryDialog } from '../library.js';
import { exportPdf, exportSlidePng, exportAllSlidesPng, exportDeckJson } from '../export.js';

function layoutThumbnailSvg(layoutId) {
  const s = (children) => svg('svg', { viewBox: '0 0 80 45', style: { width: '76px', height: 'auto' }, 'aria-hidden': 'true' }, ...children);
  const bg = svg('rect', { width: 80, height: 45, rx: 3, fill: 'var(--bg-surface)', stroke: 'var(--border-strong)' });
  if (layoutId === 'title') {
    return s([
      bg,
      svg('rect', { x: 20, y: 16, width: 40, height: 6, rx: 1.5, fill: 'var(--ink)' }),
      svg('rect', { x: 24, y: 25, width: 32, height: 4, rx: 1.5, fill: 'var(--ink-muted)' })
    ]);
  }
  if (layoutId === 'title-body') {
    return s([
      bg,
      svg('rect', { x: 8, y: 8, width: 44, height: 5, rx: 1.5, fill: 'var(--ink)' }),
      svg('rect', { x: 8, y: 18, width: 64, height: 19, rx: 2, fill: 'var(--accent-tint)', stroke: 'var(--accent-border)' })
    ]);
  }
  if (layoutId === 'two-col') {
    return s([
      bg,
      svg('rect', { x: 8, y: 8, width: 40, height: 5, rx: 1.5, fill: 'var(--ink)' }),
      svg('rect', { x: 8, y: 18, width: 30, height: 19, rx: 2, fill: 'var(--accent-tint)', stroke: 'var(--accent-border)' }),
      svg('rect', { x: 42, y: 18, width: 30, height: 19, rx: 2, fill: 'var(--accent-tint)', stroke: 'var(--accent-border)' })
    ]);
  }
  if (layoutId === 'pic-text') {
    return s([
      bg,
      svg('rect', { x: 8, y: 8, width: 40, height: 5, rx: 1.5, fill: 'var(--ink)' }),
      svg('rect', { x: 8, y: 18, width: 32, height: 19, rx: 2, fill: 'var(--accent-tint)', stroke: 'var(--accent-border)' }),
      svg('rect', { x: 44, y: 18, width: 28, height: 19, rx: 2, fill: 'var(--bg-subtle)', stroke: 'var(--border-strong)' })
    ]);
  }
  return s([bg]);
}

function themePreviewSvg(theme) {
  return svg('svg', { viewBox: '0 0 80 45', style: { width: '68px', height: 'auto' }, 'aria-hidden': 'true' },
    svg('rect', { width: 80, height: 45, rx: 4, fill: theme.background, stroke: theme.border }),
    svg('rect', { x: 10, y: 10, width: 38, height: 6, rx: 2, fill: theme.text }),
    svg('rect', { x: 10, y: 21, width: 24, height: 4, rx: 1.5, fill: theme.accent }),
    svg('rect', { x: 10, y: 29, width: 48, height: 4, rx: 1.5, fill: theme.muted })
  );
}

export function mountEditor(rootEl, initialDeck, { navigate, initialSlideIndex = 0 }) {
  let deck = initialDeck;
  let activeSlideIndex = Math.max(0, Math.min(deck.slides.length - 1, initialSlideIndex));
  let clipboardElements = [];
  let pasteCount = 0;
  let saveTimer = null;
  let retryTimer = null;
  let retryDelay = 1200;
  let changeRev = 0;
  let savedRev = 0;
  let inflightSave = null;
  let isDestroyed = false;
  const thumbTimers = new Map();

  const getDeck = () => deck;
  const getSlide = () => deck.slides[activeSlideIndex] || deck.slides[0];
  const getElementById = (id) => getSlide()?.elements.find((e) => e.id === id) || null;

  document.title = `${deck.title} — Oratis`;

  // Save status & autosave
  const saveStatusEl = el('span', { className: 'save-status', role: 'status', 'aria-live': 'polite' });

  function setSaveStatus(kind) {
    saveStatusEl.classList.remove('is-saved', 'is-saving', 'is-warning', 'is-error');
    let label = 'Saved';
    if (kind === 'memory') {
      label = 'Not saved (memory only)';
      saveStatusEl.classList.add('is-warning');
    } else if (kind === 'error') {
      label = 'Not saved, retrying';
      saveStatusEl.classList.add('is-error');
    } else if (kind === 'saving') {
      label = 'Saving…';
      saveStatusEl.classList.add('is-saving');
    } else {
      saveStatusEl.classList.add('is-saved');
    }
    saveStatusEl.textContent = label;
    saveStatusEl.title = label;
    saveStatusEl.setAttribute('aria-label', label);
  }

  setSaveStatus(isMemoryOnly() ? 'memory' : 'saved');

  async function runSave() {
    if (inflightSave) return inflightSave;
    inflightSave = (async () => {
      try {
        while (savedRev < changeRev && !isDestroyed) {
          const targetRev = changeRev;
          await saveDeck(deck);
          savedRev = targetRev;
          retryDelay = 1200;
        }
        if (!isDestroyed) {
          setSaveStatus(isMemoryOnly() ? 'memory' : 'saved');
        }
        return true;
      } catch {
        if (!isDestroyed) {
          setSaveStatus('error');
          clearTimeout(retryTimer);
          retryTimer = setTimeout(() => {
            retryTimer = null;
            if (!isDestroyed && savedRev < changeRev) {
              runSave();
            }
          }, retryDelay);
          retryDelay = Math.min(8000, retryDelay * 2);
        }
        return false;
      } finally {
        inflightSave = null;
      }
    })();
    return inflightSave;
  }

  function markDirty() {
    if (deck.ephemeral) {
      delete deck.ephemeral;
    }
    changeRev += 1;
    clearTimeout(retryTimer);
    retryTimer = null;
    retryDelay = 1200;
    setSaveStatus(isMemoryOnly() ? 'memory' : 'saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      runSave();
    }, 500);
  }

  async function flushSave() {
    textController.stopEditing();
    tableController.stopEditing();
    clearTimeout(saveTimer);
    saveTimer = null;
    clearTimeout(retryTimer);
    retryTimer = null;
    if (inflightSave) {
      await inflightSave;
    }
    if (savedRev < changeRev) {
      await runSave();
    }
    // false = the latest changes are still unsaved (the caller decides whether to leave)
    return savedRev >= changeRev;
  }

  // History
  const undoBtn = el('button', {
    id: 'undo-btn',
    type: 'button',
    className: 'btn btn-ghost',
    disabled: true,
    'aria-label': 'Undo',
    title: 'Undo (Ctrl+Z)'
  }, icon('undo'), el('span', {}, 'Undo'));

  const redoBtn = el('button', {
    id: 'redo-btn',
    type: 'button',
    className: 'btn btn-ghost',
    disabled: true,
    'aria-label': 'Redo',
    title: 'Redo (Ctrl+Y)'
  }, icon('redo'), el('span', {}, 'Redo'));

  const history = new HistoryManager({
    maxEntries: 100,
    onChange: () => {
      undoBtn.disabled = !history.canUndo();
      redoBtn.disabled = !history.canRedo();
    }
  });

  function scheduleThumbnailUpdate(slideId) {
    if (!slideId) return;
    if (thumbTimers.has(slideId)) {
      clearTimeout(thumbTimers.get(slideId));
    }
    thumbTimers.set(slideId, setTimeout(() => {
      thumbTimers.delete(slideId);
      if (isDestroyed) return;
      const idx = deck.slides.findIndex((s) => s.id === slideId);
      if (idx === -1) return;
      const card = slidesListEl.querySelector(`.thumb-card[data-slide-id="${CSS.escape(slideId)}"]`);
      if (!card) return;
      const preview = card.querySelector('.thumb-preview');
      const labelEl = card.querySelector('.thumb-label');
      if (preview) {
        preview.replaceChildren(renderSlide(deck.slides[idx], deck, { mode: 'thumbnail' }));
      }
      if (labelEl) {
        labelEl.textContent = getSlideLabel(deck.slides[idx], idx);
      }
    }, 120));
  }

  // Inline text controller
  const textController = new InlineTextController({
    getDeck,
    getElementById,
    onBeginEdit: () => history.capture(deck, getSlide()?.id, canvas.getSelection()),
    onLiveChange: (elModel, { coalesceKey }) => {
      const snapAfter = history.capture(deck, getSlide()?.id, canvas.getSelection());
      if (textController.beforeSnapshot) {
        history.record(textController.beforeSnapshot, snapAfter, {
          label: 'Edit text',
          coalesceKey
        });
        textController.beforeSnapshot = snapAfter;
      }
      scheduleThumbnailUpdate(getSlide()?.id);
      markDirty();
    },
    onCommitEdit: (elModel, beforeSnap) => {
      const afterSnap = history.capture(deck, getSlide()?.id, canvas.getSelection());
      if (beforeSnap) {
        history.record(beforeSnap, afterSnap, { label: 'Edit text', coalesceKey: `text:${elModel.id}` });
      }
      canvas.refreshSelectionOverlay();
      toolbar.update(canvas.getSelectedElements(), deck, canvas.getScale());
      scheduleThumbnailUpdate(getSlide()?.id);
      markDirty();
      const active = document.activeElement;
      if (!active || active === document.body || stageEl.contains(active)) {
        canvas.focusCanvas();
      }
    },
    onSelectionFormatSync: () => {
      toolbar.update(canvas.getSelectedElements(), deck, canvas.getScale());
    }
  });

  const tableController = new TableEditController({
    getElementById,
    onBeginEdit: () => history.capture(deck, getSlide()?.id, canvas.getSelection()),
    onLiveChange: (elModel, { coalesceKey }) => {
      const snapAfter = history.capture(deck, getSlide()?.id, canvas.getSelection());
      if (tableController.beforeSnapshot) {
        history.record(tableController.beforeSnapshot, snapAfter, {
          label: 'Edit table',
          coalesceKey
        });
        tableController.beforeSnapshot = snapAfter;
      }
      scheduleThumbnailUpdate(getSlide()?.id);
      markDirty();
    },
    onCommitEdit: (elModel, beforeSnap) => {
      const afterSnap = history.capture(deck, getSlide()?.id, canvas.getSelection());
      if (beforeSnap) {
        history.record(beforeSnap, afterSnap, { label: 'Edit table', coalesceKey: `table:${elModel.id}` });
      }
      canvas.refreshSelectionOverlay();
      toolbar?.update(canvas.getSelectedElements(), deck, canvas.getScale());
      scheduleThumbnailUpdate(getSlide()?.id);
      markDirty();
      const active = document.activeElement;
      if (!active || active === document.body || stageEl.contains(active)) {
        canvas.focusCanvas();
      }
    }
  });

  // Topbar
  const homeBtn = el('button', {
    id: 'home-btn',
    type: 'button',
    className: 'btn btn-ghost',
    'aria-label': 'Back to Home',
    onClick: async () => {
      textController.stopEditing();
      tableController.stopEditing();
      if (!(deck.ephemeral && changeRev === 0)) {
        await flushSave();
      }
      navigate('#/home');
    }
  }, icon('home'), el('span', {}, 'Home'));

  const titleInput = el('input', {
    id: 'deck-title-input',
    type: 'text',
    className: 'file-name-input',
    value: deck.title,
    'aria-label': 'Presentation file name'
  });

  let titleBeforeSnap = null;
  titleInput.addEventListener('focus', () => {
    titleBeforeSnap = history.capture(deck, getSlide()?.id, canvas.getSelection());
  });
  titleInput.addEventListener('input', () => {
    const nextTitle = titleInput.value;
    deck.title = nextTitle || 'Untitled presentation';
    document.title = `${deck.title} — Oratis`;
    const after = history.capture(deck, getSlide()?.id, canvas.getSelection());
    if (titleBeforeSnap) {
      history.record(titleBeforeSnap, after, { label: 'Rename presentation', coalesceKey: 'deck:title' });
      titleBeforeSnap = after;
    }
    markDirty();
  });
  titleInput.addEventListener('blur', () => {
    if (!titleInput.value.trim()) {
      titleInput.value = 'Untitled presentation';
      deck.title = 'Untitled presentation';
      document.title = `${deck.title} — Oratis`;
    }
    titleBeforeSnap = null;
  });

  const appearanceBtn = el('button', {
    id: 'appearance-btn',
    type: 'button',
    className: 'btn btn-ghost',
    'aria-label': 'App appearance',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false'
  }, icon('sun-moon'), el('span', {}, 'Theme'));

  appearanceBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cur = getColorMode();
    openMenu(appearanceBtn, [
      { label: 'Light', checked: cur === 'light', onSelect: () => setColorMode('light') },
      { label: 'Dark', checked: cur === 'dark', onSelect: () => setColorMode('dark') },
      { label: 'System', checked: cur === 'system', onSelect: () => setColorMode('system') }
    ], { label: 'App appearance' });
  });

  async function startPresenting(startIndex) {
    // Ask for fullscreen first, while the click still counts as a user gesture, and never wait for it:
    // some browsers leave the promise pending, which used to block Present entirely.
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    textController.stopEditing();
    tableController.stopEditing();
    await flushSave();
    const sessionId = uid('sess');
    navigate(`#/present/${encodeURIComponent(deck.id)}?slide=${startIndex + 1}&session=${encodeURIComponent(sessionId)}`);
  }

  async function startPresenterView() {
    const sessionId = uid('sess');
    // Open popup synchronously inside user click gesture
    const popup = window.open('', `trio-presenter-${sessionId}`, 'width=1160,height=740,resizable=yes');
    textController.stopEditing();
    tableController.stopEditing();
    await flushSave();
    const encodedId = encodeURIComponent(deck.id);
    const query = `slide=${activeSlideIndex + 1}&session=${encodeURIComponent(sessionId)}`;
    if (popup && !popup.closed) {
      const base = location.href.split('#')[0];
      popup.location.href = `${base}#/presenter/${encodedId}?${query}`;
      navigate(`#/present/${encodedId}?${query}`);
    } else {
      showToast('Popup blocked — opening in-page presenter view');
      navigate(`#/presenter/${encodedId}?${query}&inline=1`);
    }
  }

  const presentMainBtn = el('button', {
    id: 'present-btn',
    type: 'button',
    className: 'btn btn-primary split-main',
    onClick: () => startPresenting(0)
  }, icon('play'), el('span', {}, 'Present'));

  const presentCaretBtn = el('button', {
    id: 'present-menu-btn',
    type: 'button',
    className: 'btn btn-primary split-caret',
    'aria-label': 'Present options',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false'
  }, icon('chevron-down', 'icon-sm'));

  presentCaretBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openMenu(presentCaretBtn, [
      { label: 'From beginning', onSelect: () => startPresenting(0) },
      { label: 'From current slide', onSelect: () => startPresenting(activeSlideIndex) },
      { separator: true },
      { label: 'Presenter view', icon: 'presenter', onSelect: () => startPresenterView() }
    ], { label: 'Present options' });
  });

  async function handleExportPdf() {
    await flushSave();
    await exportPdf(deck);
  }

  async function handleExportSlidePng() {
    try {
      await flushSave();
      await exportSlidePng(deck, activeSlideIndex);
      showToast('Downloaded slide PNG');
    } catch (err) {
      showToast(err?.message || 'Could not export PNG');
    }
  }

  async function handleExportAllPng() {
    try {
      await flushSave();
      await exportAllSlidesPng(deck);
      showToast(`Downloaded ${deck.slides.length} slide PNGs`);
    } catch (err) {
      showToast(err?.message || 'Could not export PNGs');
    }
  }

  async function handleExportDeckJson() {
    try {
      await flushSave();
      const info = await exportDeckJson(deck);
      if (info?.exceedsImportLimit) {
        const mb = (info.sizeBytes / (1024 * 1024)).toFixed(1);
        showToast(`Exported (${mb} MB) — exceeds the 50 MB import limit and cannot be re-imported`, 5000);
      } else {
        showToast('Exported .oratis.json');
      }
    } catch (err) {
      showToast(err?.message || 'Could not export deck');
    }
  }

  const exportBtn = el('button', {
    id: 'export-btn',
    type: 'button',
    className: 'btn',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false'
  }, icon('export'), el('span', {}, 'Export'), icon('chevron-down', 'icon-sm'));

  exportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openMenu(exportBtn, [
      { label: 'Export as PDF', onSelect: handleExportPdf },
      { label: 'Export current slide (PNG)', onSelect: handleExportSlidePng },
      { label: 'Export all slides (PNG)', onSelect: handleExportAllPng },
      { separator: true },
      { label: 'Export deck (.oratis.json)', onSelect: handleExportDeckJson }
    ], { label: 'Export options' });
  });

  const mobileMoreBtn = el('button', {
    id: 'editor-more-btn',
    type: 'button',
    className: 'btn btn-ghost mobile-more-btn',
    'aria-label': 'More options',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false'
  }, icon('dots'));

  mobileMoreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cur = getColorMode();
    const isNarrowHeader = typeof window.matchMedia === 'function'
      && window.matchMedia('(max-width: 360px)').matches;
    const undoRedoItems = isNarrowHeader
      ? [
          { label: 'Undo', icon: 'undo', disabled: !history.canUndo(), onSelect: runUndo },
          { label: 'Redo', icon: 'redo', disabled: !history.canRedo(), onSelect: runRedo },
          { separator: true }
        ]
      : [];
    openMenu(mobileMoreBtn, [
      ...undoRedoItems,
      {
        label: 'Design',
        restoreFocus: false,
        onSelect: () => setDesignCollapsed(false, { triggerEl: mobileMoreBtn })
      },
      { separator: true },
      { label: 'Theme: Light', checked: cur === 'light', onSelect: () => setColorMode('light') },
      { label: 'Theme: Dark', checked: cur === 'dark', onSelect: () => setColorMode('dark') },
      { label: 'Theme: System', checked: cur === 'system', onSelect: () => setColorMode('system') },
      { separator: true },
      { label: 'Export as PDF', onSelect: handleExportPdf },
      { label: 'Export slide (PNG)', onSelect: handleExportSlidePng },
      { label: 'Export all (PNG)', onSelect: handleExportAllPng },
      { label: 'Export (.oratis.json)', onSelect: handleExportDeckJson },
      { separator: true },
      { label: 'Presenter view', icon: 'presenter', onSelect: () => startPresenterView() }
    ], { label: 'Editor options' });
  });

  const topbar = el('header', { className: 'topbar' },
    el('div', { className: 'topbar-left' },
      homeBtn,
      el('div', { className: 'v-divider', 'aria-hidden': 'true' }),
      el('div', { className: 'brand' },
        el('img', { className: 'brand-mark', src: './assets/brand/oratis-mark.svg', alt: '', width: '22', height: '22' }),
        el('span', {}, 'Oratis')
      ),
      titleInput,
      undoBtn,
      redoBtn,
      saveStatusEl
    ),
    el('div', { className: 'topbar-right' },
      appearanceBtn,
      exportBtn,
      mobileMoreBtn,
      el('div', { className: 'split-btn' }, presentMainBtn, presentCaretBtn)
    )
  );

  // Center Stage + Notes
  const stageEl = el('div', { className: 'canvas-stage' });
  const notesTextarea = el('textarea', {
    id: 'speaker-notes',
    className: 'notes-textarea',
    placeholder: 'Add speaker notes for this slide…'
  });
  const zoomReadout = el('span', { id: 'zoom-label', className: 'zoom-readout', 'aria-live': 'polite' }, '100%');

  let toolbar = null; // created after the canvas, which owns its container
  const canvas = new CanvasController(stageEl, {
    getDeck,
    getSlide,
    textController,
    tableController,
    onSelectionChange: (selected) => {
      toolbar?.update(selected, deck, canvas.getScale());
    },
    onBeginMutation: () => history.capture(deck, getSlide()?.id, canvas.getSelection()),
    onCommitMutation: (beforeSnap, label) => {
      const afterSnap = history.capture(deck, getSlide()?.id, canvas.getSelection());
      history.record(beforeSnap, afterSnap, { label });
      toolbar?.update(canvas.getSelectedElements(), deck, canvas.getScale());
      scheduleThumbnailUpdate(getSlide()?.id);
      markDirty();
    },
    onZoomChange: (pct, scale) => {
      zoomReadout.textContent = `${pct}%`;
      toolbar?.update(canvas.getSelectedElements(), deck, scale);
    },
    onReplaceImage: (imgModel) => handleReplaceImage(imgModel),
    onEditChart: (chartModel) => handleEditChart(chartModel),
    onSlideStructureChange: () => {
      scheduleThumbnailUpdate(getSlide()?.id);
    }
  });

  // Floating toolbar inside stageWrap
  toolbar = new FloatingToolbar(canvas.stageWrap, stageEl, {
    isEditingElement: (id) => textController.isEditing(id) || tableController.isEditing(id),
    captureTextRange: () => textController.getSelectionOffsets(),
    getTextFormatState: (elModel) => textController.getRangeActiveFormatting(elModel),
    onApplyTextPatch: (elModel, patch, range, label) => {
      if (elModel.locked) return;
      const before = history.capture(deck, getSlide()?.id, canvas.getSelection());
      elModel.text = applyRunsFormatting(elModel.text, patch, range);
      if (textController.isEditing(elModel.id)) {
        textController.syncAfterExternalFormat(elModel, range);
        textController.beforeSnapshot = history.capture(deck, getSlide()?.id, canvas.getSelection());
      } else {
        canvas.updateElementInDom(elModel);
      }
      const after = history.capture(deck, getSlide()?.id, canvas.getSelection());
      history.record(before, after, { label });
      toolbar.update(canvas.getSelectedElements(), deck, canvas.getScale());
      scheduleThumbnailUpdate(getSlide()?.id);
      markDirty();
    },
    onUpdateElements: (ids, mutator, label) => {
      const slide = getSlide();
      if (!slide) return;
      const wasEditing = ids.length === 1 && textController.isEditing(ids[0]);
      const savedOffsets = wasEditing
        ? (textController.getSelectionOffsets() || toolbar.getSavedRangeFor(ids[0]))
        : null;
      if (wasEditing) {
        textController.syncDomToModel();
      }
      if (ids.length === 1 && tableController.isEditing(ids[0])) {
        tableController.stopEditing();
      }

      const before = history.capture(deck, slide.id, canvas.getSelection());
      for (const id of ids) {
        const m = slide.elements.find((e) => e.id === id);
        if (m && !m.locked) mutator(m);
      }
      if (ids.length === 1) {
        const m = slide.elements.find((e) => e.id === ids[0]);
        if (m) canvas.updateElementInDom(m);
      } else {
        canvas.render();
      }

      if (wasEditing) {
        const freshNode = canvas.getElementDomNode(ids[0]);
        const targetModel = slide.elements.find((e) => e.id === ids[0]);
        const overlayFocused = Boolean(document.getElementById('overlay-root')?.contains(document.activeElement));
        if (freshNode && targetModel) {
          textController.rebindWrapper(targetModel, freshNode, savedOffsets, { focusText: !overlayFocused });
          textController.beforeSnapshot = history.capture(deck, slide.id, canvas.getSelection());
          canvas.refreshSelectionOverlay();
        }
      }

      const after = history.capture(deck, slide.id, canvas.getSelection());
      history.record(before, after, { label });
      toolbar.update(canvas.getSelectedElements(), deck, canvas.getScale());
      scheduleThumbnailUpdate(slide.id);
      markDirty();
    },
    onReplaceImage: (imgModel) => handleReplaceImage(imgModel),
    onEditChart: (chartModel) => handleEditChart(chartModel),
    onZOrder: (dir) => changeZOrder(dir),
    onDuplicate: () => duplicateSelectedElements(),
    onToggleLock: () => toggleLockSelected(),
    onDelete: () => deleteSelectedElements()
  });

  // Left Add Rail
  function placeElementWithoutOverlap(slide, elModel) {
    const margin = 32;
    const maxX = Math.max(margin, SLIDE_WIDTH - elModel.w - margin);
    const maxY = Math.max(margin, SLIDE_HEIGHT - elModel.h - margin);
    let x = Math.max(margin, Math.min(maxX, Math.round(elModel.x)));
    let y = Math.max(margin, Math.min(maxY, Math.round(elModel.y)));
    const existing = slide?.elements || [];

    const isOccupied = (cx, cy) => {
      const midX = cx + elModel.w / 2;
      const midY = cy + elModel.h / 2;
      return existing.some((other) => {
        const sameOrigin = Math.abs((other.x ?? 0) - cx) < 28 && Math.abs((other.y ?? 0) - cy) < 28;
        const otherMidX = (other.x ?? 0) + (other.w ?? 0) / 2;
        const otherMidY = (other.y ?? 0) + (other.h ?? 0) / 2;
        const sameCentre = Math.abs(otherMidX - midX) < 64 && Math.abs(otherMidY - midY) < 64;
        return sameOrigin || sameCentre;
      });
    };

    const spanX = Math.max(1, maxX - margin);
    const spanY = Math.max(1, maxY - margin);
    for (let attempt = 0; attempt < 14 && isOccupied(x, y); attempt += 1) {
      if (x + 40 <= maxX && y + 40 <= maxY) {
        x += 40;
        y += 40;
      } else {
        x = margin + ((x - margin + 40) % spanX);
        y = margin + ((y - margin + 40) % spanY);
      }
      x = Math.max(margin, Math.min(maxX, Math.round(x)));
      y = Math.max(margin, Math.min(maxY, Math.round(y)));
    }

    elModel.x = x;
    elModel.y = y;
  }

  function addElementToSlide(elModel, label, { enterTextEdit = false } = {}) {
    const slide = getSlide();
    if (!slide) return;
    textController.stopEditing();
    tableController.stopEditing();
    const before = history.capture(deck, slide.id, canvas.getSelection());
    placeElementWithoutOverlap(slide, elModel);
    elModel.z = slide.elements.length;
    slide.elements.push(elModel);
    normalizeZOrder(slide);
    canvas.render();
    canvas.setSelection([elModel.id]);
    const after = history.capture(deck, slide.id, canvas.getSelection());
    history.record(before, after, { label });
    scheduleThumbnailUpdate(slide.id);
    markDirty();

    if (enterTextEdit && elModel.type === 'text') {
      const node = canvas.getElementDomNode(elModel.id);
      if (node) {
        textController.startEditing(elModel, node, { selectAll: true });
        canvas.refreshSelectionOverlay();
      }
    } else {
      canvas.focusCanvas();
    }
  }

  function insertSavedImage(uploaded) {
    const safeW = Math.max(1, Number(uploaded.width) || 800);
    const safeH = Math.max(1, Number(uploaded.height) || 600);
    const maxW = 720;
    const maxH = 540;
    let scale = Math.min(1, maxW / safeW, maxH / safeH);
    if (safeW * scale < 240 && safeH * scale < 240) {
      const upScale = Math.max(240 / safeW, 240 / safeH);
      scale = Math.min(upScale, maxW / safeW, maxH / safeH);
    }
    const finalW = Math.max(40, Math.round(safeW * scale));
    const finalH = Math.max(40, Math.round(safeH * scale));
    const imgEl = createImageElement({
      assetId: uploaded.assetId,
      x: Math.round((SLIDE_WIDTH - finalW) / 2),
      y: Math.round((SLIDE_HEIGHT - finalH) / 2),
      w: finalW,
      h: finalH,
      alt: uploaded.alt || (uploaded.name ? uploaded.name.replace(/\.[^.]+$/, '') : '')
    });
    addElementToSlide(imgEl, 'Insert picture');
  }

  async function handleInsertPicture() {
    const files = await pickImageFile();
    if (!files || files.length === 0) return;
    try {
      const uploaded = await saveAsset(files[0]);
      insertSavedImage(uploaded);
    } catch (err) {
      showToast(err?.message || 'Could not load image');
    }
  }

  async function handleEditChart(chartModel) {
    if (!chartModel || chartModel.locked) return;
    await openChartDialog({
      initialChart: chartModel,
      themeId: deck.themeId,
      onSave: (cfg) => {
        const slide = getSlide();
        if (!slide) return;
        const before = history.capture(deck, slide.id, canvas.getSelection());
        chartModel.kind = cfg.kind;
        chartModel.title = cfg.title;
        chartModel.showValues = cfg.showValues;
        chartModel.data = cfg.data;
        canvas.updateElementInDom(chartModel);
        const after = history.capture(deck, slide.id, canvas.getSelection());
        history.record(before, after, { label: 'Edit chart' });
        toolbar.update(canvas.getSelectedElements(), deck, canvas.getScale());
        scheduleThumbnailUpdate(slide.id);
        markDirty();
      }
    });
  }

  async function handleReplaceImage(imgModel) {
    if (!imgModel || imgModel.locked) return;
    const files = await pickImageFile();
    if (!files || files.length === 0) return;
    try {
      const uploaded = await saveAsset(files[0]);
      const slide = getSlide();
      const before = history.capture(deck, slide.id, canvas.getSelection());
      imgModel.assetId = uploaded.assetId;
      imgModel.src = null;
      if (!imgModel.alt) {
        imgModel.alt = uploaded.name.replace(/\.[^.]+$/, '');
      }
      canvas.updateElementInDom(imgModel);
      const after = history.capture(deck, slide.id, canvas.getSelection());
      history.record(before, after, { label: 'Replace picture' });
      toolbar.update(canvas.getSelectedElements(), deck, canvas.getScale());
      scheduleThumbnailUpdate(slide.id);
      markDirty();
    } catch (err) {
      showToast(err?.message || 'Could not load image');
    }
  }

  function openLayoutPopover(anchorBtn) {
    openPopover(anchorBtn, (popEl, close) => {
      popEl.appendChild(el('h3', { className: 'popover-title' }, 'Pick a layout for the new slide'));
      const grid = el('div', { className: 'layout-grid' });
      for (const layout of LAYOUT_LIST) {
        grid.appendChild(el('button', {
          type: 'button',
          className: 'layout-choice',
          onClick: () => {
            addSlideWithLayout(layout.id);
            close(false);
          }
        }, layoutThumbnailSvg(layout.id), el('span', {}, layout.name)));
      }
      popEl.appendChild(grid);
    }, { label: 'Choose slide layout', placement: 'right' });
  }

  const shapeRailBtn = el('button', {
    id: 'shape-btn',
    type: 'button',
    className: 'rail-tile',
    'aria-expanded': 'false'
  }, icon('shapes'), el('span', {}, 'Shape'));

  shapeRailBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openPopover(shapeRailBtn, (popEl, close) => {
      popEl.appendChild(el('h3', { className: 'popover-title' }, 'Choose a shape'));
      const grid = el('div', { className: 'shape-grid' });
      const shapes = [
        ['rect', 'Rectangle'],
        ['ellipse', 'Ellipse'],
        ['line', 'Line'],
        ['arrow', 'Arrow']
      ];
      for (const [kind, lbl] of shapes) {
        grid.appendChild(el('button', {
          type: 'button',
          className: 'shape-choice',
          onClick: () => {
            addElementToSlide(createShapeElement(kind), `Insert ${lbl.toLowerCase()}`);
            close(false);
          }
        }, icon(kind), el('span', {}, lbl)));
      }
      popEl.appendChild(grid);
    }, { label: 'Insert shape', placement: 'right' });
  });

  const railNewSlideBtn = el('button', {
    id: 'rail-new-slide-btn',
    type: 'button',
    className: 'rail-tile',
    'aria-expanded': 'false'
  }, icon('new-slide'), el('span', {}, 'New slide'));
  railNewSlideBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openLayoutPopover(railNewSlideBtn);
  });

  const pictureRailBtn = el('button', {
    id: 'add-picture-btn',
    type: 'button',
    className: 'rail-tile',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false'
  }, icon('image'), el('span', {}, 'Picture'));

  pictureRailBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openMenu(pictureRailBtn, [
      {
        label: 'Upload from computer…',
        icon: 'upload',
        onSelect: handleInsertPicture
      },
      {
        label: 'Image library…',
        icon: 'library',
        restoreFocus: false,
        onSelect: () => openImageLibraryDialog({
          onPick: (saved) => insertSavedImage(saved),
          returnFocusTo: pictureRailBtn
        })
      }
    ], { label: 'Insert picture', align: 'left' });
  });

  const tableRailBtn = el('button', {
    id: 'table-btn',
    type: 'button',
    className: 'rail-tile',
    'aria-expanded': 'false'
  }, icon('table'), el('span', {}, 'Table'));

  tableRailBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openTablePickerPopover(tableRailBtn, (rows, cols) => {
      addElementToSlide(createTableElement({ rows, cols }), `Insert ${rows} × ${cols} table`);
    });
  });

  const chartRailBtn = el('button', {
    id: 'open-chart-btn',
    type: 'button',
    className: 'rail-tile',
    onClick: () => openChartDialog({
      themeId: deck.themeId,
      onSave: (cfg) => {
        addElementToSlide(createChartElement(cfg), `Insert ${cfg.kind} chart`);
      }
    })
  }, icon('chart'), el('span', {}, 'Chart'));

  const addRail = el('nav', { className: 'add-rail', 'aria-label': 'Add tools' },
    el('button', {
      id: 'tool-select',
      type: 'button',
      className: 'rail-tile',
      'aria-pressed': 'true',
      onClick: () => {
        textController.stopEditing();
        tableController.stopEditing();
      }
    }, icon('select'), el('span', {}, 'Select')),
    el('div', { className: 'rail-section-label' }, 'Add'),
    el('button', {
      id: 'add-text-btn',
      type: 'button',
      className: 'rail-tile',
      onClick: () => addElementToSlide(
        createTextElement({ x: 460, y: 340, w: 680, h: 140, text: 'Type text here', fontSize: 38 }),
        'Insert text box',
        { enterTextEdit: true }
      )
    }, icon('text'), el('span', {}, 'Text')),
    pictureRailBtn,
    shapeRailBtn,
    tableRailBtn,
    chartRailBtn,
    railNewSlideBtn
  );

  // Slide List Column
  const slidesListEl = el('div', { id: 'slides-list', className: 'slides-list' });
  const dupSlideBtn = el('button', {
    id: 'dup-slide-btn',
    type: 'button',
    className: 'btn',
    'aria-label': 'Duplicate current slide',
    onClick: () => duplicateSlideAt(activeSlideIndex)
  }, icon('duplicate', 'icon-sm'), el('span', {}, 'Duplicate'));

  const delSlideBtn = el('button', {
    id: 'del-slide-btn',
    type: 'button',
    className: 'btn',
    'aria-label': 'Delete current slide',
    onClick: () => deleteSlideAt(activeSlideIndex)
  }, icon('trash', 'icon-sm'), el('span', {}, 'Delete'));

  const listNewSlideBtn = el('button', {
    id: 'thumb-new-slide-btn',
    type: 'button',
    className: 'btn btn-ghost slides-add-btn',
    'aria-label': 'New slide',
    'aria-expanded': 'false',
    title: 'New slide'
  }, icon('plus'));
  listNewSlideBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openLayoutPopover(listNewSlideBtn);
  });

  const slidesPanel = el('aside', { className: 'slides-panel', 'aria-label': 'Slide list' },
    el('div', { className: 'slides-header' },
      el('div', { className: 'slides-header-text' },
        el('span', { className: 'slides-title' }, 'Slides'),
        el('span', { className: 'reorder-hint' }, 'Drag or Alt+↑/↓')
      ),
      listNewSlideBtn
    ),
    slidesListEl,
    el('div', { className: 'slides-footer' }, dupSlideBtn, delSlideBtn)
  );

  function selectSlide(index, { focusCard = false } = {}) {
    textController.stopEditing();
    tableController.stopEditing();
    activeSlideIndex = Math.max(0, Math.min(deck.slides.length - 1, index));
    canvas.setSelection([], { notify: false });
    canvas.render();
    syncSlideDependentUi();
    if (focusCard) {
      const btn = slidesListEl.querySelectorAll('.thumb-select-btn')[activeSlideIndex];
      btn?.focus();
    }
  }

  function addSlideWithLayout(layoutId) {
    textController.stopEditing();
    tableController.stopEditing();
    const before = history.capture(deck, getSlide()?.id, canvas.getSelection());
    const newSlide = createSlideFromLayout(layoutId);
    const insertIdx = activeSlideIndex + 1;
    deck.slides.splice(insertIdx, 0, newSlide);
    activeSlideIndex = insertIdx;
    canvas.setSelection([], { notify: false });
    const after = history.capture(deck, newSlide.id, []);
    history.record(before, after, { label: 'Add slide' });
    renderSlidesList();
    canvas.render();
    syncSlideDependentUi();
    markDirty();
  }

  function duplicateSlideAt(index) {
    const src = deck.slides[index];
    if (!src) return;
    textController.stopEditing();
    tableController.stopEditing();
    const before = history.capture(deck, getSlide()?.id, canvas.getSelection());
    const copy = cloneSlide(src);
    deck.slides.splice(index + 1, 0, copy);
    activeSlideIndex = index + 1;
    canvas.setSelection([], { notify: false });
    const after = history.capture(deck, copy.id, []);
    history.record(before, after, { label: 'Duplicate slide' });
    renderSlidesList();
    canvas.render();
    syncSlideDependentUi();
    markDirty();
  }

  function deleteSlideAt(index) {
    if (deck.slides.length <= 1) return;
    textController.stopEditing();
    tableController.stopEditing();
    const before = history.capture(deck, getSlide()?.id, canvas.getSelection());
    deck.slides.splice(index, 1);
    activeSlideIndex = Math.max(0, Math.min(deck.slides.length - 1, index > activeSlideIndex ? activeSlideIndex : activeSlideIndex - (index <= activeSlideIndex && activeSlideIndex > 0 ? 1 : 0)));
    canvas.setSelection([], { notify: false });
    const after = history.capture(deck, getSlide()?.id, []);
    history.record(before, after, { label: 'Delete slide' });
    renderSlidesList();
    canvas.render();
    syncSlideDependentUi();
    markDirty();
  }

  function moveSlide(fromIndex, toIndex, { focusMoved = false } = {}) {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= deck.slides.length) return;
    textController.stopEditing();
    tableController.stopEditing();
    const before = history.capture(deck, getSlide()?.id, canvas.getSelection());
    const [moved] = deck.slides.splice(fromIndex, 1);
    deck.slides.splice(toIndex, 0, moved);
    if (activeSlideIndex === fromIndex) {
      activeSlideIndex = toIndex;
    } else if (fromIndex < activeSlideIndex && toIndex >= activeSlideIndex) {
      activeSlideIndex -= 1;
    } else if (fromIndex > activeSlideIndex && toIndex <= activeSlideIndex) {
      activeSlideIndex += 1;
    }
    const after = history.capture(deck, getSlide()?.id, canvas.getSelection());
    history.record(before, after, { label: 'Reorder slides' });
    renderSlidesList();
    syncSlideDependentUi();
    markDirty();
    if (focusMoved) {
      const btn = slidesListEl.querySelectorAll('.thumb-select-btn')[toIndex];
      btn?.focus();
    }
  }

  let dragFromIndex = null;

  function renderSlidesList() {
    slidesListEl.replaceChildren();
    delSlideBtn.disabled = deck.slides.length <= 1;

    deck.slides.forEach((slide, idx) => {
      const isSelected = idx === activeSlideIndex;
      const label = getSlideLabel(slide, idx);

      const selectBtn = el('button', {
        type: 'button',
        className: 'thumb-select-btn',
        'aria-current': isSelected ? 'true' : 'false',
        'aria-label': `Slide ${idx + 1}: ${label}`,
        onClick: () => selectSlide(idx)
      },
        el('span', { className: 'thumb-meta' },
          el('span', {}, String(idx + 1)),
          icon('grip', 'icon-sm')
        ),
        el('span', { className: 'thumb-body' },
          el('span', { className: 'thumb-preview' }, renderSlide(slide, deck, { mode: 'thumbnail' })),
          el('span', { className: 'thumb-label' }, label)
        )
      );

      selectBtn.addEventListener('keydown', (e) => {
        if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          e.preventDefault();
          e.stopPropagation();
          const target = e.key === 'ArrowUp' ? idx - 1 : idx + 1;
          moveSlide(idx, target, { focusMoved: true });
          return;
        }
        if (!e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          e.preventDefault();
          e.stopPropagation();
          const target = e.key === 'ArrowUp' ? idx - 1 : idx + 1;
          if (target >= 0 && target < deck.slides.length) {
            selectSlide(target, { focusCard: true });
          }
        }
      });

      const openSlideMenu = (anchorOrPoint) => {
        openMenu(anchorOrPoint, [
          { label: 'Duplicate slide', icon: 'duplicate', onSelect: () => duplicateSlideAt(idx) },
          { label: 'Move up', disabled: idx === 0, onSelect: () => moveSlide(idx, idx - 1) },
          { label: 'Move down', disabled: idx === deck.slides.length - 1, onSelect: () => moveSlide(idx, idx + 1) },
          { separator: true },
          { label: 'Delete slide', icon: 'trash', danger: true, disabled: deck.slides.length <= 1, onSelect: () => deleteSlideAt(idx) }
        ], { label: `Slide ${idx + 1} options` });
      };

      const moreBtn = el('button', {
        type: 'button',
        className: 'thumb-menu-btn',
        'aria-label': `Slide ${idx + 1} options`,
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        onClick: (e) => {
          e.stopPropagation();
          openSlideMenu(moreBtn);
        }
      }, icon('dots', 'icon-sm'));

      const card = el('div', {
        className: `thumb-card${isSelected ? ' is-selected' : ''}`,
        draggable: true,
        dataset: { slideId: slide.id, slideIdx: String(idx) }
      }, selectBtn, moreBtn);

      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        openSlideMenu({ x: e.clientX, y: e.clientY, triggerEl: selectBtn });
      });

      card.addEventListener('dragstart', (e) => {
        dragFromIndex = idx;
        card.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', slide.id);
        }
      });

      card.addEventListener('dragover', (e) => {
        if (dragFromIndex === null || dragFromIndex === idx) return;
        e.preventDefault();
        const rect = card.getBoundingClientRect();
        const beforeHalf = e.clientY < rect.top + rect.height / 2;
        card.classList.toggle('drop-before', beforeHalf);
        card.classList.toggle('drop-after', !beforeHalf);
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drop-before', 'drop-after');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        const rect = card.getBoundingClientRect();
        const beforeHalf = e.clientY < rect.top + rect.height / 2;
        card.classList.remove('drop-before', 'drop-after');
        if (dragFromIndex === null) return;
        let toIndex = beforeHalf ? idx : idx + 1;
        if (dragFromIndex < toIndex) toIndex -= 1;
        const from = dragFromIndex;
        dragFromIndex = null;
        moveSlide(from, toIndex);
      });

      card.addEventListener('dragend', () => {
        dragFromIndex = null;
        slidesListEl.querySelectorAll('.thumb-card').forEach((c) => {
          c.classList.remove('is-dragging', 'drop-before', 'drop-after');
        });
      });

      slidesListEl.appendChild(card);
    });
  }

  // Speaker Notes + Zoom Bar
  let notesBeforeSnap = null;
  notesTextarea.addEventListener('focus', () => {
    notesBeforeSnap = history.capture(deck, getSlide()?.id, canvas.getSelection());
  });
  notesTextarea.addEventListener('input', () => {
    const slide = getSlide();
    if (!slide) return;
    slide.notes = notesTextarea.value;
    const after = history.capture(deck, slide.id, canvas.getSelection());
    if (notesBeforeSnap) {
      history.record(notesBeforeSnap, after, { label: 'Edit speaker notes', coalesceKey: `notes:${slide.id}` });
      notesBeforeSnap = after;
    }
    markDirty();
  });
  notesTextarea.addEventListener('blur', () => {
    notesBeforeSnap = null;
  });

  const mobileLayoutMq = typeof window.matchMedia === 'function'
    ? window.matchMedia('(max-width: 767px)')
    : { matches: false };

  const notesToggleBtn = el('button', {
    id: 'notes-toggle-btn',
    type: 'button',
    className: 'btn btn-ghost btn-sm notes-toggle-btn',
    'aria-expanded': 'true',
    'aria-controls': 'speaker-notes'
  }, el('span', {}, 'Notes'));

  const mobileDesignBtn = el('button', {
    id: 'mobile-design-btn',
    type: 'button',
    className: 'btn btn-ghost btn-sm mobile-design-btn',
    'aria-expanded': 'false',
    'aria-controls': 'design-panel'
  }, el('span', {}, 'Design'));

  const notesBar = el('section', { className: 'notes-bar', 'aria-label': 'Speaker notes' },
    el('div', { className: 'notes-header' },
      el('label', { for: 'speaker-notes', className: 'notes-label' }, 'Notes for you (only you see these)'),
      notesToggleBtn,
      mobileDesignBtn,
      el('div', { className: 'zoom-controls', role: 'group', 'aria-label': 'Canvas zoom' },
        el('button', {
          id: 'zoom-out',
          type: 'button',
          className: 'btn btn-ghost',
          'aria-label': 'Zoom out',
          onClick: () => canvas.setZoom(canvas.getZoom() - 10)
        }, icon('minus')),
        zoomReadout,
        el('button', {
          id: 'zoom-in',
          type: 'button',
          className: 'btn btn-ghost',
          'aria-label': 'Zoom in',
          onClick: () => canvas.setZoom(canvas.getZoom() + 10)
        }, icon('plus')),
        el('button', {
          id: 'zoom-fit',
          type: 'button',
          className: 'btn btn-ghost',
          'aria-label': 'Fit slide to window',
          onClick: () => canvas.setZoom(100)
        }, el('span', {}, 'Fit'))
      )
    ),
    notesTextarea
  );

  notesToggleBtn.addEventListener('click', () => {
    const collapsed = notesBar.classList.toggle('is-notes-collapsed');
    notesToggleBtn.setAttribute('aria-expanded', String(!collapsed));
    if (!collapsed) {
      notesTextarea.focus({ preventScroll: true });
    }
  });

  function syncMobileNotesMode() {
    const isMobile = Boolean(mobileLayoutMq.matches);
    notesBar.classList.toggle('is-notes-collapsed', isMobile);
    notesToggleBtn.setAttribute('aria-expanded', String(!isMobile));
  }
  syncMobileNotesMode();
  mobileLayoutMq.addEventListener?.('change', syncMobileNotesMode);

  const centerColumn = el('main', { className: 'center-column' }, stageEl, notesBar);

  // Right Collapsible Design Panel (Themes + Slide Background Colour)
  const themeButtons = new Map();
  const themeGrid = el('div', { className: 'theme-grid' });
  for (const theme of THEME_LIST) {
    const btn = el('button', {
      type: 'button',
      className: `theme-card${deck.themeId === theme.id ? ' is-active' : ''}`,
      dataset: { themeId: theme.id },
      'aria-pressed': String(deck.themeId === theme.id),
      onClick: () => {
        if (deck.themeId === theme.id) return;
        const before = history.capture(deck, getSlide()?.id, canvas.getSelection());
        deck.themeId = theme.id;
        const after = history.capture(deck, getSlide()?.id, canvas.getSelection());
        history.record(before, after, { label: `Theme: ${theme.name}` });
        canvas.render();
        renderSlidesList();
        syncDesignPanel();
        markDirty();
      }
    }, themePreviewSvg(theme), el('span', {}, theme.name));
    themeButtons.set(theme.id, btn);
    themeGrid.appendChild(btn);
  }

  const bgThemeBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    'aria-pressed': 'true',
    onClick: () => setSlideBg({ type: 'theme', value: '' }, 'Use theme background')
  }, 'Theme');

  const bgColorBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    'aria-pressed': 'false',
    onClick: () => {
      const slide = getSlide();
      const fallback = slide?.background?.type === 'color' && slide.background.value
        ? slide.background.value
        : '#FFFFFF';
      setSlideBg({ type: 'color', value: fallback }, 'Set slide background');
    }
  }, 'Colour');

  const bgImageBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    'aria-pressed': 'false',
    onClick: () => setSlideBg({ type: 'image', value: 'theme' }, 'Use background image')
  }, 'Image');

  const bgColorPicker = el('input', {
    type: 'color',
    className: 'color-picker-input',
    value: '#FFFFFF',
    'aria-label': 'Custom slide background colour'
  });
  let bgPickerBefore = null;
  const captureBgBefore = () => {
    if (!bgPickerBefore) {
      bgPickerBefore = history.capture(deck, getSlide()?.id, canvas.getSelection());
    }
  };
  bgColorPicker.addEventListener('pointerdown', captureBgBefore);
  bgColorPicker.addEventListener('focus', captureBgBefore);
  bgColorPicker.addEventListener('input', () => {
    const slide = getSlide();
    if (!slide) return;
    captureBgBefore();
    const prevType = slide.background?.type;
    slide.background = { type: 'color', value: bgColorPicker.value };
    if (prevType === 'image') {
      canvas.render();
    } else {
      canvas.refreshThemeAndBackground();
    }
    const after = history.capture(deck, slide.id, canvas.getSelection());
    history.record(bgPickerBefore, after, { label: 'Slide background colour', coalesceKey: `bg:${slide.id}` });
    bgPickerBefore = after;
    syncDesignPanel();
    scheduleThumbnailUpdate(slide.id);
    markDirty();
  });
  bgColorPicker.addEventListener('blur', () => {
    bgPickerBefore = null;
  });

  const bgSwatchBtns = [];
  const bgSwatchRow = el('div', { className: 'bg-swatch-row' });
  for (const sw of BG_SWATCHES) {
    const b = el('button', {
      type: 'button',
      className: 'swatch-btn',
      style: { background: sw.value },
      'aria-label': `Background ${sw.label}`,
      title: sw.label,
      onClick: () => setSlideBg({ type: 'color', value: sw.value }, 'Slide background colour')
    });
    bgSwatchBtns.push({ value: sw.value, btn: b });
    bgSwatchRow.appendChild(b);
  }

  const bgColorControls = el('div', {},
    bgSwatchRow,
    el('div', { className: 'custom-color-row', style: { marginTop: '0', paddingTop: '6px', borderTop: 'none', marginBottom: '10px' } },
      el('span', {}, 'Custom colour'),
      bgColorPicker
    )
  );

  const bgThemeImgChoiceBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    style: { width: '100%', marginBottom: '8px' },
    'aria-pressed': 'false',
    onClick: () => setSlideBg({ type: 'image', value: 'theme' }, 'Use theme background image')
  }, 'Use active theme image');

  const bgImgChoices = [];
  const bgImgGrid = el('div', { className: 'bg-img-grid' });
  for (const theme of THEME_LIST) {
    if (!theme.backgroundImage) continue;
    const choiceBtn = el('button', {
      type: 'button',
      className: 'bg-img-choice',
      onClick: () => setSlideBg({ type: 'image', value: theme.backgroundImage }, `Background: ${theme.name}`)
    },
      el('img', { src: theme.backgroundImage, alt: `${theme.name} texture` }),
      el('span', {}, theme.name)
    );
    bgImgChoices.push({ src: theme.backgroundImage, btn: choiceBtn });
    bgImgGrid.appendChild(choiceBtn);
  }

  const bgUploadImgBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    style: { width: '100%', marginBottom: '10px' },
    onClick: async () => {
      const files = await pickImageFile();
      if (!files || files.length === 0) return;
      try {
        const uploaded = await saveAsset(files[0]);
        setSlideBg({ type: 'image', value: '', assetId: uploaded.assetId }, 'Upload background image');
      } catch (err) {
        showToast(err?.message || 'Could not load background image');
      }
    }
  }, icon('upload', 'icon-sm'), el('span', {}, 'Upload image…'));

  const bgImageControls = el('div', { hidden: true },
    bgThemeImgChoiceBtn,
    bgImgGrid,
    bgUploadImgBtn
  );

  function setSlideBg(bgObj, label) {
    const slide = getSlide();
    if (!slide) return;
    const prevType = slide.background?.type;
    const before = history.capture(deck, slide.id, canvas.getSelection());
    slide.background = { ...bgObj };
    const after = history.capture(deck, slide.id, canvas.getSelection());
    history.record(before, after, { label });
    if (prevType === 'image' || slide.background.type === 'image') {
      canvas.render();
    } else {
      canvas.refreshThemeAndBackground();
    }
    syncDesignPanel();
    scheduleThumbnailUpdate(slide.id);
    markDirty();
  }

  const transitionBtns = new Map();
  const transitionGrid = el('div', { className: 'transition-grid' });
  for (const [kind, lbl, ic] of [['none', 'None', 'tr-none'], ['fade', 'Fade', 'tr-fade'], ['push', 'Push', 'tr-push'], ['zoom', 'Zoom', 'tr-zoom']]) {
    const btn = el('button', {
      type: 'button',
      className: 'btn btn-sm',
      'aria-pressed': 'false',
      onClick: () => {
        const slide = getSlide();
        if (!slide) return;
        const before = history.capture(deck, slide.id, canvas.getSelection());
        slide.transition = {
          type: kind,
          duration: Number(transitionDurSelect.value) || slide.transition?.duration || 500
        };
        const after = history.capture(deck, slide.id, canvas.getSelection());
        history.record(before, after, { label: `Transition: ${lbl}` });
        syncDesignPanel();
        markDirty();
      }
    }, icon(ic, 'icon-sm'), el('span', {}, lbl));
    transitionBtns.set(kind, btn);
    transitionGrid.appendChild(btn);
  }

  const transitionDurSelect = el('select', {
    id: 'transition-duration',
    className: 'field-select',
    style: { height: '38px', minWidth: '110px' },
    'aria-label': 'Transition duration'
  },
    el('option', { value: '300' }, '0.3s (Fast)'),
    el('option', { value: '500' }, '0.5s (Normal)'),
    el('option', { value: '800' }, '0.8s (Medium)'),
    el('option', { value: '1200' }, '1.2s (Slow)')
  );
  transitionDurSelect.addEventListener('change', () => {
    const slide = getSlide();
    if (!slide) return;
    const before = history.capture(deck, slide.id, canvas.getSelection());
    slide.transition = {
      type: slide.transition?.type || 'none',
      duration: Number(transitionDurSelect.value) || 500
    };
    const after = history.capture(deck, slide.id, canvas.getSelection());
    history.record(before, after, { label: 'Transition duration' });
    markDirty();
  });

  const applyAllBgBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    style: { width: '100%' },
    onClick: () => {
      const slide = getSlide();
      if (!slide) return;
      const before = history.capture(deck, slide.id, canvas.getSelection());
      for (const s of deck.slides) {
        s.background = { ...slide.background };
        s.transition = { ...slide.transition };
      }
      const after = history.capture(deck, slide.id, canvas.getSelection());
      history.record(before, after, { label: 'Apply design to all slides' });
      renderSlidesList();
      markDirty();
      showToast('Applied background and transition to all slides');
    }
  }, 'Apply to all slides');

  const designToggleIconHost = el('span', { style: { display: 'inline-flex' } }, icon('chevron-right'));
  const designToggleLabel = el('span', { className: 'hide-label' }, 'Hide');
  const designToggleBtn = el('button', {
    id: 'design-toggle-btn',
    type: 'button',
    className: 'btn btn-ghost',
    'aria-expanded': 'true',
    'aria-label': 'Collapse Design panel'
  }, designToggleIconHost, designToggleLabel);

  const designSheetBackdrop = el('div', { className: 'design-sheet-backdrop', hidden: true });

  const designPanel = el('aside', { id: 'design-panel', className: 'design-panel', 'aria-label': 'Design panel' },
    el('div', { className: 'design-header' },
      el('span', { className: 'design-header-title' }, 'Design'),
      designToggleBtn
    ),
    el('div', { className: 'design-body' },
      el('div', {},
        el('h2', { className: 'panel-section-title' }, 'Theme'),
        themeGrid
      ),
      el('div', {},
        el('h2', { className: 'panel-section-title' }, 'Slide background'),
        el('div', { className: 'bg-mode-row-3' }, bgThemeBtn, bgColorBtn, bgImageBtn),
        bgColorControls,
        bgImageControls
      ),
      el('div', {},
        el('h2', { className: 'panel-section-title' }, 'Slide transition'),
        transitionGrid,
        el('div', { className: 'duration-row' },
          el('label', { for: 'transition-duration' }, 'Duration'),
          transitionDurSelect
        )
      ),
      applyAllBgBtn,
      el('div', { className: 'tip-box' },
        icon('info'),
        el('span', {}, 'Tip: double-click text, tables, or charts to edit.')
      )
    )
  );

  const narrowDesignMq = typeof window.matchMedia === 'function'
    ? window.matchMedia('(max-width: 1023px)')
    : { matches: false };
  let designSheetReturnFocus = null;

  function isDesignSheetOpen() {
    return Boolean(narrowDesignMq.matches) && !designPanel.classList.contains('is-collapsed');
  }

  function handleDesignSheetKeyDown(e) {
    if (!isDesignSheetOpen()) return;
    const overlayRoot = document.getElementById('overlay-root');
    if (overlayRoot && overlayRoot.children.length > 0) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setDesignCollapsed(true, { restoreFocus: true });
    } else if (e.key === 'Tab') {
      trapTabKey(designPanel, e);
    }
  }

  function setDesignCollapsed(collapsed, { triggerEl = null, restoreFocus = false } = {}) {
    const isNarrow = Boolean(narrowDesignMq.matches);
    const shouldCollapse = Boolean(collapsed);

    designPanel.classList.toggle('is-collapsed', shouldCollapse);
    designToggleBtn.setAttribute('aria-expanded', String(!shouldCollapse));
    mobileDesignBtn.setAttribute('aria-expanded', String(!shouldCollapse && isNarrow));

    if (isNarrow && !shouldCollapse) {
      designSheetReturnFocus = triggerEl || document.activeElement;
      designPanel.setAttribute('role', 'dialog');
      designPanel.setAttribute('aria-modal', 'true');
      designPanel.classList.add('is-sheet-open');
      designSheetBackdrop.hidden = false;
      designToggleIconHost.replaceChildren(icon('close'));
      designToggleBtn.setAttribute('aria-label', 'Close Design panel');
      designToggleLabel.textContent = 'Close';
      document.addEventListener('keydown', handleDesignSheetKeyDown, true);
      requestAnimationFrame(() => {
        if (!isDestroyed && isDesignSheetOpen()) {
          const focusables = getFocusableElements(designPanel);
          (designToggleBtn || focusables[0])?.focus();
        }
      });
    } else {
      designPanel.removeAttribute('role');
      designPanel.removeAttribute('aria-modal');
      designPanel.classList.remove('is-sheet-open');
      designSheetBackdrop.hidden = true;
      document.removeEventListener('keydown', handleDesignSheetKeyDown, true);
      designToggleIconHost.replaceChildren(icon(shouldCollapse ? 'chevron-left' : 'chevron-right'));
      designToggleBtn.setAttribute('aria-label', shouldCollapse ? 'Open Design panel' : 'Collapse Design panel');
      designToggleLabel.textContent = 'Hide';
      if (restoreFocus && designSheetReturnFocus && typeof designSheetReturnFocus.focus === 'function' && designSheetReturnFocus.isConnected) {
        const ret = designSheetReturnFocus;
        designSheetReturnFocus = null;
        ret.focus();
      } else {
        designSheetReturnFocus = null;
      }
    }
  }

  function onNarrowDesignChange() {
    setDesignCollapsed(Boolean(narrowDesignMq.matches));
  }
  narrowDesignMq.addEventListener?.('change', onNarrowDesignChange);
  setDesignCollapsed(Boolean(narrowDesignMq.matches));

  designSheetBackdrop.addEventListener('click', () => {
    setDesignCollapsed(true, { restoreFocus: true });
  });

  mobileDesignBtn.addEventListener('click', () => {
    setDesignCollapsed(false, { triggerEl: mobileDesignBtn });
  });

  designToggleBtn.addEventListener('click', () => {
    const currentlyCollapsed = designPanel.classList.contains('is-collapsed');
    setDesignCollapsed(!currentlyCollapsed, {
      triggerEl: designToggleBtn,
      restoreFocus: !currentlyCollapsed && isDesignSheetOpen()
    });
  });

  function syncDesignPanel() {
    for (const [id, btn] of themeButtons.entries()) {
      const active = deck.themeId === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    const slide = getSlide();
    const bgType = slide?.background?.type || 'theme';
    const isColor = bgType === 'color' && Boolean(slide.background.value);
    const isImage = bgType === 'image';
    const isTheme = !isColor && !isImage;

    bgThemeBtn.classList.toggle('is-active', isTheme);
    bgThemeBtn.setAttribute('aria-pressed', String(isTheme));
    bgColorBtn.classList.toggle('is-active', isColor);
    bgColorBtn.setAttribute('aria-pressed', String(isColor));
    bgImageBtn.classList.toggle('is-active', isImage);
    bgImageBtn.setAttribute('aria-pressed', String(isImage));

    bgColorControls.hidden = !isColor;
    bgImageControls.hidden = !isImage;

    const curHex = isColor && /^#[0-9a-fA-F]{6}$/.test(slide.background.value)
      ? slide.background.value
      : '#FFFFFF';
    bgColorPicker.value = curHex;
    for (const { value, btn } of bgSwatchBtns) {
      btn.classList.toggle('is-active', isColor && slide.background.value.toUpperCase() === value.toUpperCase());
    }

    const imgVal = slide?.background?.value || '';
    const isThemeImg = isImage && !slide?.background?.assetId && (!imgVal || imgVal === 'theme');
    bgThemeImgChoiceBtn.classList.toggle('is-active', isThemeImg);
    bgThemeImgChoiceBtn.setAttribute('aria-pressed', String(isThemeImg));
    for (const { src, btn } of bgImgChoices) {
      btn.classList.toggle('is-active', isImage && !slide?.background?.assetId && imgVal === src);
    }

    const trType = slide?.transition?.type || 'none';
    for (const [kind, btn] of transitionBtns.entries()) {
      const active = trType === kind;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    const dur = String(slide?.transition?.duration || 500);
    if (Array.from(transitionDurSelect.options).some((o) => o.value === dur)) {
      transitionDurSelect.value = dur;
    } else {
      transitionDurSelect.value = '500';
    }
  }

  function syncSlideDependentUi() {
    const slide = getSlide();
    notesTextarea.value = slide?.notes || '';
    notesBeforeSnap = document.activeElement === notesTextarea
      ? history.capture(deck, slide?.id, canvas.getSelection())
      : null;
    bgPickerBefore = null;
    slidesListEl.querySelectorAll('.thumb-card').forEach((c, idx) => {
      const on = idx === activeSlideIndex;
      c.classList.toggle('is-selected', on);
      const selBtn = c.querySelector('.thumb-select-btn');
      selBtn?.setAttribute('aria-current', on ? 'true' : 'false');
    });
    delSlideBtn.disabled = deck.slides.length <= 1;
    syncDesignPanel();
  }

  // Element Actions (Z-order, Lock, Copy/Paste/Duplicate, Delete, Undo/Redo)
  function changeZOrder(direction) {
    const slide = getSlide();
    const sel = new Set(canvas.getSelection());
    if (!slide || sel.size === 0) return;

    const before = history.capture(deck, slide.id, canvas.getSelection());
    normalizeZOrder(slide);
    const els = slide.elements;

    if (direction === 'front') {
      slide.elements = [
        ...els.filter((e) => !sel.has(e.id)),
        ...els.filter((e) => sel.has(e.id))
      ];
    } else if (direction === 'back') {
      slide.elements = [
        ...els.filter((e) => sel.has(e.id)),
        ...els.filter((e) => !sel.has(e.id))
      ];
    } else if (direction === 'forward') {
      for (let i = els.length - 2; i >= 0; i -= 1) {
        if (sel.has(els[i].id) && !sel.has(els[i + 1].id)) {
          [els[i], els[i + 1]] = [els[i + 1], els[i]];
        }
      }
    } else {
      for (let i = 1; i < els.length; i += 1) {
        if (sel.has(els[i].id) && !sel.has(els[i - 1].id)) {
          [els[i], els[i - 1]] = [els[i - 1], els[i]];
        }
      }
    }

    slide.elements.forEach((item, idx) => {
      item.z = idx;
    });
    normalizeZOrder(slide);
    canvas.render();
    const after = history.capture(deck, slide.id, canvas.getSelection());
    const labelMap = {
      forward: 'Bring forward',
      backward: 'Send back',
      front: 'Bring to front',
      back: 'Send to back'
    };
    history.record(before, after, { label: labelMap[direction] || 'Reorder elements' });
    scheduleThumbnailUpdate(slide.id);
    markDirty();
  }

  function toggleLockSelected() {
    const slide = getSlide();
    const selected = canvas.getSelectedElements();
    if (!slide || selected.length === 0) return;
    const before = history.capture(deck, slide.id, canvas.getSelection());
    const nextLocked = !selected.every((e) => e.locked);
    for (const m of selected) {
      m.locked = nextLocked;
    }
    canvas.render();
    const after = history.capture(deck, slide.id, canvas.getSelection());
    history.record(before, after, { label: nextLocked ? 'Lock' : 'Unlock' });
    markDirty();
  }

  function deleteSelectedElements() {
    const slide = getSlide();
    const sel = canvas.getSelection();
    if (!slide || sel.length === 0) return;
    const toDelete = new Set(slide.elements.filter((e) => sel.includes(e.id) && !e.locked).map((e) => e.id));
    if (toDelete.size === 0) return;

    const before = history.capture(deck, slide.id, sel);
    slide.elements = slide.elements.filter((e) => !toDelete.has(e.id));
    normalizeZOrder(slide);
    canvas.setSelection([], { notify: false });
    canvas.render();
    const after = history.capture(deck, slide.id, []);
    history.record(before, after, { label: 'Delete' });
    scheduleThumbnailUpdate(slide.id);
    markDirty();
  }

  function duplicateSelectedElements() {
    const slide = getSlide();
    const selected = canvas.getSelectedElements();
    if (!slide || selected.length === 0) return;
    const before = history.capture(deck, slide.id, canvas.getSelection());
    const newIds = [];
    for (const src of selected) {
      const copy = cloneElement(src, 24, 24);
      copy.locked = false;
      copy.z = slide.elements.length;
      slide.elements.push(copy);
      newIds.push(copy.id);
    }
    normalizeZOrder(slide);
    canvas.render();
    canvas.setSelection(newIds);
    const after = history.capture(deck, slide.id, newIds);
    history.record(before, after, { label: 'Duplicate' });
    scheduleThumbnailUpdate(slide.id);
    markDirty();
  }

  function applyHistoryResult(res) {
    if (!res) return;
    textController.stopEditing();
    tableController.stopEditing();
    const { snapshot } = res;
    deck = structuredClone(snapshot.deck);
    titleInput.value = deck.title;
    document.title = `${deck.title} — Oratis`;
    const idx = deck.slides.findIndex((s) => s.id === snapshot.activeSlideId);
    activeSlideIndex = idx >= 0 ? idx : Math.max(0, Math.min(deck.slides.length - 1, activeSlideIndex));
    renderSlidesList();
    canvas.render();
    canvas.setSelection(snapshot.selectedIds || []);
    syncSlideDependentUi();
    const freshSnap = history.capture(deck, getSlide()?.id, canvas.getSelection());
    titleBeforeSnap = document.activeElement === titleInput ? freshSnap : null;
    notesBeforeSnap = document.activeElement === notesTextarea ? freshSnap : null;
    bgPickerBefore = document.activeElement === bgColorPicker ? freshSnap : null;
    markDirty();
  }

  function runUndo() {
    textController.stopEditing();
    tableController.stopEditing();
    applyHistoryResult(history.undo());
  }

  function runRedo() {
    textController.stopEditing();
    tableController.stopEditing();
    applyHistoryResult(history.redo());
  }

  undoBtn.addEventListener('click', runUndo);
  redoBtn.addEventListener('click', runRedo);

  // Document-level keyboard shortcuts
  function handleKeyDown(e) {
    if (e.defaultPrevented) return;
    if (isDesignSheetOpen()) return;
    const overlayRoot = document.getElementById('overlay-root');
    if (overlayRoot && overlayRoot.children.length > 0) return;

    const mod = e.ctrlKey || e.metaKey;
    const activeEl = document.activeElement;
    const inTextField = activeEl && (
      activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      activeEl.tagName === 'SELECT' ||
      activeEl.isContentEditable
    );

    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        runUndo();
        return;
      }
      if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        runRedo();
        return;
      }
    }

    if (inTextField) return;

    const slide = getSlide();
    if (!slide) return;

    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'c') {
        const sel = canvas.getSelectedElements();
        if (sel.length > 0) {
          e.preventDefault();
          clipboardElements = sel.map((item) => structuredClone(item));
          pasteCount = 0;
        }
        return;
      }
      if (k === 'x') {
        const sel = canvas.getSelectedElements().filter((item) => !item.locked);
        if (sel.length > 0) {
          e.preventDefault();
          clipboardElements = sel.map((item) => structuredClone(item));
          pasteCount = 0;
          deleteSelectedElements();
        }
        return;
      }
      if (k === 'v') {
        if (clipboardElements.length > 0) {
          e.preventDefault();
          pasteCount += 1;
          const offset = pasteCount * 24;
          const before = history.capture(deck, slide.id, canvas.getSelection());
          const newIds = [];
          for (const src of clipboardElements) {
            const copy = cloneElement(src, offset, offset);
            copy.id = uid('el');
            copy.locked = false;
            copy.z = slide.elements.length;
            slide.elements.push(copy);
            newIds.push(copy.id);
          }
          normalizeZOrder(slide);
          canvas.render();
          canvas.setSelection(newIds);
          const after = history.capture(deck, slide.id, newIds);
          history.record(before, after, { label: 'Paste' });
          scheduleThumbnailUpdate(slide.id);
          markDirty();
        }
        return;
      }
      if (k === 'd') {
        e.preventDefault();
        duplicateSelectedElements();
        return;
      }
      if (k === 'a') {
        e.preventDefault();
        canvas.setSelection(slide.elements.map((item) => item.id));
        return;
      }
    }

    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const target = e.key === 'ArrowUp' ? activeSlideIndex - 1 : activeSlideIndex + 1;
      moveSlide(activeSlideIndex, target);
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (canvas.getSelection().length > 0) {
        e.preventDefault();
        deleteSelectedElements();
      }
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const movable = canvas.getSelectedElements().filter((item) => !item.locked);
      if (movable.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const before = history.capture(deck, slide.id, canvas.getSelection());
        for (const m of movable) {
          m.x = Math.round(m.x + dx);
          m.y = Math.round(m.y + dy);
          const domNode = canvas.getElementDomNode(m.id);
          if (domNode) {
            domNode.style.left = `${m.x}px`;
            domNode.style.top = `${m.y}px`;
          }
        }
        canvas.refreshSelectionOverlay();
        toolbar.update(canvas.getSelectedElements(), deck, canvas.getScale());
        const after = history.capture(deck, slide.id, canvas.getSelection());
        history.record(before, after, { label: 'Nudge', coalesceKey: `nudge:${slide.id}:${movable.map((m) => m.id).join(',')}` });
        scheduleThumbnailUpdate(slide.id);
        markDirty();
      }
      return;
    }

    if (e.key === 'Tab' && !activeEl.closest('.slides-panel')) {
      if (slide.elements.length > 0 && (activeEl === document.body || stageEl.contains(activeEl))) {
        e.preventDefault();
        const ordered = [...slide.elements].sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
        const curId = canvas.getSelection()[0];
        const curIdx = ordered.findIndex((item) => item.id === curId);
        const nextIdx = e.shiftKey
          ? (curIdx <= 0 ? ordered.length - 1 : curIdx - 1)
          : (curIdx + 1) % ordered.length;
        canvas.setSelection([ordered[nextIdx].id]);
      }
      return;
    }

    if (e.key === 'Enter' && canvas.getSelection().length === 1) {
      const m = canvas.getSelectedElements()[0];
      if (m && !m.locked && (activeEl === document.body || stageEl.contains(activeEl))) {
        if (m.type === 'text') {
          e.preventDefault();
          const node = canvas.getElementDomNode(m.id);
          if (node) {
            textController.startEditing(m, node);
            canvas.refreshSelectionOverlay();
          }
        } else if (m.type === 'table') {
          e.preventDefault();
          const node = canvas.getElementDomNode(m.id);
          if (node) {
            tableController.startEditingCell(m, node, 0, 0);
            canvas.refreshSelectionOverlay();
          }
        } else if (m.type === 'chart') {
          e.preventDefault();
          handleEditChart(m);
        }
      }
      return;
    }

    if (e.key === 'Escape') {
      if (canvas.getSelection().length > 0) {
        canvas.setSelection([]);
      }
    }
  }

  function handlePageHide() {
    textController.stopEditing();
    tableController.stopEditing();
    clearTimeout(saveTimer);
    saveTimer = null;
    clearTimeout(retryTimer);
    retryTimer = null;
    if (savedRev < changeRev) {
      saveDeck(deck).catch(() => {});
    }
  }

  document.addEventListener('keydown', handleKeyDown);
  window.addEventListener('pagehide', handlePageHide);

  const shell = el('div', { className: 'app-shell' },
    topbar,
    el('div', { className: 'workspace' },
      addRail,
      slidesPanel,
      centerColumn,
      designSheetBackdrop,
      designPanel
    )
  );
  rootEl.replaceChildren(shell);

  renderSlidesList();
  canvas.render();
  syncSlideDependentUi();

  return {
    flushSave,
    getDeckId: () => deck.id,
    isUntouchedEphemeral: () => Boolean(deck.ephemeral) && changeRev === 0,
    destroy() {
      isDestroyed = true;
      textController.stopEditing();
      tableController.stopEditing();
      closeAllOverlays(false);
      clearTimeout(saveTimer);
      clearTimeout(retryTimer);
      for (const t of thumbTimers.values()) clearTimeout(t);
      thumbTimers.clear();
      narrowDesignMq.removeEventListener?.('change', onNarrowDesignChange);
      mobileLayoutMq.removeEventListener?.('change', syncMobileNotesMode);
      document.removeEventListener('keydown', handleDesignSheetKeyDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pagehide', handlePageHide);
      canvas.destroy();
    }
  };
}
