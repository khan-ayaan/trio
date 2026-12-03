import { el, icon, closeAllOverlays, showToast } from '../ui.js';
import { SLIDE_WIDTH, SLIDE_HEIGHT, createImageElement, normalizeZOrder } from '../model.js';
import { getTheme, applySlideThemeVars } from '../themes.js';
import { renderSlide, renderElementNode } from '../render.js';
import { saveAsset } from '../store.js';

const HANDLE_SPECS = [
  { id: 'nw', hx: -1, hy: -1, cls: 'h-nw' },
  { id: 'n',  hx: 0,  hy: -1, cls: 'h-n' },
  { id: 'ne', hx: 1,  hy: -1, cls: 'h-ne' },
  { id: 'e',  hx: 1,  hy: 0,  cls: 'h-e' },
  { id: 'se', hx: 1,  hy: 1,  cls: 'h-se' },
  { id: 's',  hx: 0,  hy: 1,  cls: 'h-s' },
  { id: 'sw', hx: -1, hy: 1,  cls: 'h-sw' },
  { id: 'w',  hx: -1, hy: 0,  cls: 'h-w' }
];

export class CanvasController {
  constructor(stageEl, {
    getDeck,
    getSlide,
    textController,
    tableController = null,
    onSelectionChange,
    onBeginMutation,
    onCommitMutation,
    onZoomChange,
    onReplaceImage,
    onEditChart = null,
    onSlideStructureChange
  }) {
    this.stageEl = stageEl;
    this.getDeck = getDeck;
    this.getSlide = getSlide;
    this.textController = textController;
    this.tableController = tableController;
    this.onSelectionChange = onSelectionChange;
    this.onBeginMutation = onBeginMutation;
    this.onCommitMutation = onCommitMutation;
    this.onZoomChange = onZoomChange;
    this.onReplaceImage = onReplaceImage;
    this.onEditChart = onEditChart;
    this.onSlideStructureChange = onSlideStructureChange;

    this.selectedIds = [];
    this.zoomPercent = 100;
    this.baseFitWidth = 720;
    this.slideFrame = null;
    this.slideCanvas = null;
    this._lastElPointerDown = { id: null, time: 0, x: 0, y: 0 };

    this.stageEl.tabIndex = -1;
    this.stageEl.setAttribute('aria-label', 'Slide canvas');

    this.stageWrap = el('div', { className: 'slide-stage-wrap' });
    this.slideSheet = el('div', { className: 'slide-sheet' });
    this.guidesLayer = el('div', { className: 'guides-layer', 'aria-hidden': 'true' });
    this.selectionLayer = el('div', { className: 'selection-layer' });

    this.stageWrap.appendChild(this.slideSheet);
    this.stageWrap.appendChild(this.guidesLayer);
    this.stageWrap.appendChild(this.selectionLayer);
    this.stageEl.appendChild(this.stageWrap);

    this._bindStageEvents();
    this._setupResizeObserver();
  }

  _setupResizeObserver() {
    const computeFit = () => {
      const cs = getComputedStyle(this.stageEl);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) + 8;
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + 8;
      const availW = Math.max(160, this.stageEl.clientWidth - padX);
      const availH = Math.max(100, this.stageEl.clientHeight - padY);
      this.baseFitWidth = Math.max(160, Math.floor(Math.min(availW, availH * (16 / 9))));
      this._applyStageWidth();
    };
    this._resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(computeFit)
      : null;
    this._resizeObserver?.observe(this.stageEl);
    computeFit();
  }

  _applyStageWidth() {
    const px = Math.round(this.baseFitWidth * (this.zoomPercent / 100));
    this.stageWrap.style.width = `${px}px`;
    const zoomedIn = this.zoomPercent > 100;
    this.stageEl.classList.toggle('is-zoomed-in', zoomedIn);
    if (!zoomedIn) {
      this.stageEl.scrollLeft = 0;
      this.stageEl.scrollTop = 0;
    }
    this.refreshSelectionOverlay();
    this.onZoomChange?.(this.zoomPercent, this.getScale());
  }

  focusCanvas() {
    if (this.stageEl && typeof this.stageEl.focus === 'function') {
      this.stageEl.focus({ preventScroll: true });
    }
  }

  hitTestElementAt(clientX, clientY) {
    const slide = this.getSlide();
    if (!slide || !Array.isArray(slide.elements)) return null;
    const pt = this.clientToSlide(clientX, clientY);
    const ordered = [...slide.elements].sort((a, b) => (b.z ?? 0) - (a.z ?? 0));
    for (const m of ordered) {
      const cx = m.x + m.w / 2;
      const cy = m.y + m.h / 2;
      const rad = -((m.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= m.w / 2 && Math.abs(ly) <= m.h / 2) {
        return m;
      }
    }
    return null;
  }

  setZoom(percent) {
    this.zoomPercent = Math.min(200, Math.max(50, Math.round(percent)));
    this._applyStageWidth();
  }

  getZoom() {
    return this.zoomPercent;
  }

  getScale() {
    const w = this.slideSheet.clientWidth || this.stageWrap.clientWidth || 720;
    return w / SLIDE_WIDTH;
  }

  clientToSlide(clientX, clientY) {
    const rect = this.slideSheet.getBoundingClientRect();
    const scale = rect.width / SLIDE_WIDTH || 0.5;
    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale
    };
  }

  getSelection() {
    return [...this.selectedIds];
  }

  getSelectedElements() {
    const slide = this.getSlide();
    if (!slide) return [];
    const idSet = new Set(this.selectedIds);
    return slide.elements.filter((e) => idSet.has(e.id));
  }

  setSelection(ids, { notify = true } = {}) {
    const slide = this.getSlide();
    const validSet = new Set((slide?.elements || []).map((e) => e.id));
    const next = Array.isArray(ids) ? ids.filter((id) => validSet.has(id)) : [];
    this.selectedIds = [...new Set(next)];

    if (this.textController.isEditing() && !this.selectedIds.includes(this.textController.editingElId)) {
      this.textController.stopEditing();
    }
    if (this.tableController?.isEditing() && !this.selectedIds.includes(this.tableController.editingElId)) {
      this.tableController.stopEditing();
    }

    this.refreshSelectionOverlay();
    if (notify) {
      this.onSelectionChange?.(this.getSelectedElements());
    }
  }

  render() {
    const deck = this.getDeck();
    const slide = this.getSlide();
    if (!deck || !slide) return;

    const editingId = this.textController.editingElId;
    if (editingId) {
      this.textController.stopEditing();
    }
    if (this.tableController?.isEditing()) {
      this.tableController.stopEditing();
    }

    this.slideFrame = renderSlide(slide, deck, { mode: 'canvas' });
    this.slideCanvas = this.slideFrame.querySelector('.slide-canvas');
    this.slideSheet.replaceChildren(this.slideFrame);

    // Filter out any deleted element IDs from selection
    const valid = new Set(slide.elements.map((e) => e.id));
    this.selectedIds = this.selectedIds.filter((id) => valid.has(id));
    this.refreshSelectionOverlay();
    this.onSelectionChange?.(this.getSelectedElements());
  }

  refreshThemeAndBackground() {
    const deck = this.getDeck();
    const slide = this.getSlide();
    if (!deck || !slide || !this.slideFrame) return;
    applySlideThemeVars(this.slideFrame, deck.themeId, slide.background);
  }

  updateElementInDom(elModel) {
    if (!elModel || !this.slideCanvas) return;
    const deck = this.getDeck();
    const theme = getTheme(deck?.themeId);
    const oldNode = this.slideCanvas.querySelector(`.slide-el[data-el-id="${CSS.escape(elModel.id)}"]`);
    if (!oldNode) {
      this.render();
      return;
    }
    const freshNode = renderElementNode(elModel, theme, 'canvas');
    oldNode.replaceWith(freshNode);
    this.refreshSelectionOverlay();
  }

  getElementDomNode(elId) {
    return this.slideCanvas?.querySelector(`.slide-el[data-el-id="${CSS.escape(elId)}"]`) || null;
  }

  refreshSelectionOverlay() {
    this.selectionLayer.replaceChildren();
    const selected = this.getSelectedElements();
    if (selected.length === 0) return;

    const scale = this.getScale();
    const editingId = this.textController.editingElId || this.tableController?.editingElId || null;

    if (selected.length === 1) {
      const m = selected[0];
      const box = el('div', {
        className: `sel-box${m.locked ? ' is-locked' : ''}`,
        style: {
          left: `${m.x * scale}px`,
          top: `${m.y * scale}px`,
          width: `${m.w * scale}px`,
          height: `${m.h * scale}px`,
          transform: `rotate(${m.rotation || 0}deg)`
        }
      });

      if (m.locked) {
        box.appendChild(el('div', { className: 'lock-badge', title: 'Locked' }, icon('lock', 'icon-sm')));
      } else if (editingId !== m.id) {
        box.appendChild(el('span', { className: 'rot-stem' }));
        box.appendChild(el('span', {
          className: 'rot-knob',
          dataset: { role: 'rotate' },
          title: 'Rotate (hold Shift for 15° steps)'
        }));
        for (const h of HANDLE_SPECS) {
          box.appendChild(el('span', {
            className: `handle-sq ${h.cls}`,
            dataset: { handle: h.id }
          }));
        }
      }
      this.selectionLayer.appendChild(box);
      return;
    }

    // Multi-selection: per-element outline + combined bounding outline
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of selected) {
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + m.w);
      maxY = Math.max(maxY, m.y + m.h);

      this.selectionLayer.appendChild(el('div', {
        className: `sel-box${m.locked ? ' is-locked' : ''}`,
        style: {
          left: `${m.x * scale}px`,
          top: `${m.y * scale}px`,
          width: `${m.w * scale}px`,
          height: `${m.h * scale}px`,
          transform: `rotate(${m.rotation || 0}deg)`
        }
      }));
    }

    this.selectionLayer.appendChild(el('div', {
      className: 'sel-box-multi',
      style: {
        left: `${minX * scale}px`,
        top: `${minY * scale}px`,
        width: `${(maxX - minX) * scale}px`,
        height: `${(maxY - minY) * scale}px`
      }
    }));
  }

  _clearGuides() {
    this.guidesLayer.replaceChildren();
  }

  _renderGuides(guides) {
    this.guidesLayer.replaceChildren();
    for (const g of guides) {
      if (g.axis === 'x') {
        this.guidesLayer.appendChild(el('div', {
          className: 'snap-guide-v',
          style: { left: `${(g.pos / SLIDE_WIDTH) * 100}%` }
        }));
      } else {
        this.guidesLayer.appendChild(el('div', {
          className: 'snap-guide-h',
          style: { top: `${(g.pos / SLIDE_HEIGHT) * 100}%` }
        }));
      }
    }
  }

  _computeMoveSnap(movingIds, rawDx, rawDy, bypassSnap) {
    if (bypassSnap) return { dx: rawDx, dy: rawDy, guides: [] };
    const slide = this.getSlide();
    if (!slide) return { dx: rawDx, dy: rawDy, guides: [] };

    const movingSet = new Set(movingIds);
    const movingEls = slide.elements.filter((e) => movingSet.has(e.id));
    if (movingEls.length === 0) return { dx: rawDx, dy: rawDy, guides: [] };

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of movingEls) {
      minX = Math.min(minX, m.x + rawDx);
      minY = Math.min(minY, m.y + rawDy);
      maxX = Math.max(maxX, m.x + m.w + rawDx);
      maxY = Math.max(maxY, m.y + m.h + rawDy);
    }

    const xTargets = [0, SLIDE_WIDTH / 2, SLIDE_WIDTH];
    const yTargets = [0, SLIDE_HEIGHT / 2, SLIDE_HEIGHT];
    for (const other of slide.elements) {
      if (movingSet.has(other.id)) continue;
      xTargets.push(other.x, other.x + other.w / 2, other.x + other.w);
      yTargets.push(other.y, other.y + other.h / 2, other.y + other.h);
    }

    const boxXs = [minX, (minX + maxX) / 2, maxX];
    const boxYs = [minY, (minY + maxY) / 2, maxY];
    const THRESH = 8;

    let bestDx = 0;
    let bestDistX = THRESH + 1;
    let snapXPos = null;
    for (const bx of boxXs) {
      for (const tx of xTargets) {
        const d = Math.abs(tx - bx);
        if (d < bestDistX) {
          bestDistX = d;
          bestDx = tx - bx;
          snapXPos = tx;
        }
      }
    }

    let bestDy = 0;
    let bestDistY = THRESH + 1;
    let snapYPos = null;
    for (const by of boxYs) {
      for (const ty of yTargets) {
        const d = Math.abs(ty - by);
        if (d < bestDistY) {
          bestDistY = d;
          bestDy = ty - by;
          snapYPos = ty;
        }
      }
    }

    const guides = [];
    if (snapXPos !== null && bestDistX <= THRESH) {
      guides.push({ axis: 'x', pos: snapXPos });
    } else {
      bestDx = 0;
    }
    if (snapYPos !== null && bestDistY <= THRESH) {
      guides.push({ axis: 'y', pos: snapYPos });
    } else {
      bestDy = 0;
    }

    return { dx: rawDx + bestDx, dy: rawDy + bestDy, guides };
  }

  _bindStageEvents() {
    this.stageEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('.floating-toolbar')) return;

      closeAllOverlays(false);

      const slide = this.getSlide();
      if (!slide) return;

      const now = performance.now();
      const isRapidSecondTap = (
        this._lastElPointerDown.id &&
        now - this._lastElPointerDown.time < 450 &&
        Math.hypot(e.clientX - this._lastElPointerDown.x, e.clientY - this._lastElPointerDown.y) < 8
      );

      // 1. Check rotation knob (skip if this is a rapid double-click on an element)
      const rotKnob = !isRapidSecondTap ? e.target.closest('.rot-knob') : null;
      if (rotKnob && this.selectedIds.length === 1) {
        const m = slide.elements.find((elItem) => elItem.id === this.selectedIds[0]);
        if (m && !m.locked) {
          e.preventDefault();
          this.focusCanvas();
          this._startRotateDrag(e, m);
          return;
        }
      }

      // 2. Check resize handle (skip if this is a rapid double-click on an element)
      const handleEl = !isRapidSecondTap ? e.target.closest('.handle-sq') : null;
      if (handleEl && this.selectedIds.length === 1) {
        const m = slide.elements.find((elItem) => elItem.id === this.selectedIds[0]);
        if (m && !m.locked) {
          e.preventDefault();
          this.focusCanvas();
          this._startResizeDrag(e, m, handleEl.dataset.handle);
          return;
        }
      }

      // 3. Check slide element
      const elNode = e.target.closest('.slide-el');
      const targetId = elNode?.dataset.elId || (isRapidSecondTap ? this._lastElPointerDown.id : null);
      if (targetId) {
        const m = slide.elements.find((elItem) => elItem.id === targetId);
        if (!m) return;

        // If actively editing this exact text element, let native cursor/selection work
        if (this.textController.isEditing(targetId)) {
          return;
        }
        if (this.tableController?.isEditing(targetId)) {
          const cell = e.target.closest('td, th');
          if (cell && cell === this.tableController.activeCell) {
            return;
          }
          if (cell && elNode && cell !== this.tableController.activeCell) {
            e.preventDefault();
            this.tableController.startEditingCell(
              m,
              elNode,
              Number(cell.dataset.row || 0),
              Number(cell.dataset.col || 0)
            );
          }
          return;
        }

        if (this.textController.isEditing()) {
          this.textController.stopEditing();
        }
        if (this.tableController?.isEditing()) {
          this.tableController.stopEditing();
        }

        this._lastElPointerDown = { id: targetId, time: now, x: e.clientX, y: e.clientY };
        this.focusCanvas();

        if (e.shiftKey) {
          if (this.selectedIds.includes(targetId)) {
            this.setSelection(this.selectedIds.filter((id) => id !== targetId));
            return;
          }
          this.setSelection([...this.selectedIds, targetId]);
        } else if (!this.selectedIds.includes(targetId)) {
          this.setSelection([targetId]);
        }

        const movable = this.getSelectedElements().filter((item) => !item.locked);
        if (movable.length > 0) {
          this._startMoveDrag(e, movable);
        }
        return;
      }

      // 4. Empty stage / slide background -> stop editing & start marquee select
      this._lastElPointerDown = { id: null, time: 0, x: 0, y: 0 };
      if (this.textController.isEditing()) {
        this.textController.stopEditing();
      }
      if (this.tableController?.isEditing()) {
        this.tableController.stopEditing();
      }
      this.focusCanvas();
      if (!e.shiftKey) {
        this.setSelection([]);
      }
      if (e.target === this.stageEl || e.target.closest('.slide-sheet')) {
        e.preventDefault();
        this._startMarqueeSelect(e);
      }
    });

    this.stageEl.addEventListener('dblclick', (e) => {
      if (e.target.closest('.floating-toolbar')) return;
      const slide = this.getSlide();
      if (!slide) return;

      const directNode = e.target.closest('.slide-el');
      const recentTapMatch = (
        this._lastElPointerDown.id &&
        performance.now() - this._lastElPointerDown.time < 600 &&
        Math.hypot(e.clientX - this._lastElPointerDown.x, e.clientY - this._lastElPointerDown.y) < 10
      ) ? this._lastElPointerDown.id : null;

      const elId = directNode?.dataset.elId || recentTapMatch || this.hitTestElementAt(e.clientX, e.clientY)?.id;
      if (!elId) return;

      const m = slide.elements.find((item) => item.id === elId);
      if (!m || m.locked) return;

      if (m.type === 'text') {
        if (!this.selectedIds.includes(m.id) || this.selectedIds.length !== 1) {
          this.setSelection([m.id]);
        }
        const liveNode = this.getElementDomNode(m.id);
        if (liveNode) {
          this.textController.startEditing(m, liveNode);
          this.refreshSelectionOverlay();
        }
      } else if (m.type === 'table') {
        const cell = e.target.closest('td, th');
        const row = Number(cell?.dataset.row || 0);
        const col = Number(cell?.dataset.col || 0);
        if (!this.selectedIds.includes(m.id) || this.selectedIds.length !== 1) {
          this.setSelection([m.id]);
        }
        const liveNode = this.getElementDomNode(m.id);
        if (liveNode && this.tableController) {
          this.tableController.startEditingCell(m, liveNode, row, col);
          this.refreshSelectionOverlay();
        }
      } else if (m.type === 'chart') {
        this.setSelection([m.id]);
        this.onEditChart?.(m);
      } else if (m.type === 'image') {
        this.setSelection([m.id]);
        this.onReplaceImage?.(m);
      }
    });

    // Drag & drop local image onto canvas
    this.stageEl.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types && Array.from(e.dataTransfer.types).includes('Files')) {
        e.preventDefault();
      }
    });

    this.stageEl.addEventListener('drop', async (e) => {
      const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) return;
      e.preventDefault();
      const slide = this.getSlide();
      if (!slide) return;

      const dropPt = this.clientToSlide(e.clientX, e.clientY);
      const before = this.onBeginMutation?.();
      const createdIds = [];

      for (let i = 0; i < files.length; i += 1) {
        try {
          const uploaded = await saveAsset(files[i]);
          const safeW = Math.max(1, Number(uploaded.width) || 800);
          const safeH = Math.max(1, Number(uploaded.height) || 600);
          const maxW = 680;
          const maxH = 540;
          let scale = Math.min(1, maxW / safeW, maxH / safeH);
          if (safeW * scale < 220 && safeH * scale < 220) {
            const upScale = Math.max(220 / safeW, 220 / safeH);
            scale = Math.min(upScale, maxW / safeW, maxH / safeH);
          }
          const w = Math.max(40, Math.round(safeW * scale));
          const h = Math.max(40, Math.round(safeH * scale));
          const x = Math.round(Math.max(40, Math.min(SLIDE_WIDTH - w - 40, dropPt.x - w / 2 + i * 24)));
          const y = Math.round(Math.max(40, Math.min(SLIDE_HEIGHT - h - 40, dropPt.y - h / 2 + i * 24)));
          const imgEl = createImageElement({
            assetId: uploaded.assetId,
            x,
            y,
            w,
            h,
            alt: uploaded.name.replace(/\.[^.]+$/, '')
          });
          slide.elements.push(imgEl);
          createdIds.push(imgEl.id);
        } catch (err) {
          showToast(err?.message || 'Only PNG, JPEG, WebP, and GIF images are supported');
        }
      }

      if (createdIds.length > 0) {
        normalizeZOrder(slide);
        this.render();
        this.setSelection(createdIds);
        this.onCommitMutation?.(before, 'Drop image');
        this.onSlideStructureChange?.();
      }
    });
  }

  _startMoveDrag(startEvent, movableElements) {
    const startPt = this.clientToSlide(startEvent.clientX, startEvent.clientY);
    const startCoords = new Map(movableElements.map((m) => [m.id, { x: m.x, y: m.y }]));
    const movingIds = movableElements.map((m) => m.id);
    const before = this.onBeginMutation?.();
    let moved = false;

    const onMove = (ev) => {
      const dxPx = ev.clientX - startEvent.clientX;
      const dyPx = ev.clientY - startEvent.clientY;
      if (!moved && Math.hypot(dxPx, dyPx) < 3) return;
      moved = true;
      ev.preventDefault();

      const pt = this.clientToSlide(ev.clientX, ev.clientY);
      const rawDx = pt.x - startPt.x;
      const rawDy = pt.y - startPt.y;

      // Temporarily restore start positions before snapping calculation
      for (const m of movableElements) {
        const s = startCoords.get(m.id);
        m.x = s.x;
        m.y = s.y;
      }

      const snapped = this._computeMoveSnap(movingIds, rawDx, rawDy, ev.altKey);
      this._renderGuides(snapped.guides);

      for (const m of movableElements) {
        const s = startCoords.get(m.id);
        m.x = Math.round(s.x + snapped.dx);
        m.y = Math.round(s.y + snapped.dy);
        const domNode = this.getElementDomNode(m.id);
        if (domNode) {
          domNode.style.left = `${m.x}px`;
          domNode.style.top = `${m.y}px`;
        }
      }
      this.refreshSelectionOverlay();
      this.onSelectionChange?.(this.getSelectedElements());
    };

    const onUp = () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onUp, true);
      this._clearGuides();
      if (moved) {
        this.onCommitMutation?.(before, 'Move element');
      }
    };

    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
  }

  _startResizeDrag(startEvent, elModel, handleId) {
    const spec = HANDLE_SPECS.find((h) => h.id === handleId);
    if (!spec) return;

    const before = this.onBeginMutation?.();
    const x0 = elModel.x;
    const y0 = elModel.y;
    const w0 = elModel.w;
    const h0 = elModel.h;
    const theta = ((elModel.rotation || 0) * Math.PI) / 180;
    const ux = Math.cos(theta);
    const uy = Math.sin(theta);
    const vx = -Math.sin(theta);
    const vy = Math.cos(theta);

    const cx0 = x0 + w0 / 2;
    const cy0 = y0 + h0 / 2;
    const axLocal = spec.hx !== 0 ? -spec.hx * (w0 / 2) : 0;
    const ayLocal = spec.hy !== 0 ? -spec.hy * (h0 / 2) : 0;
    const anchorX = cx0 + axLocal * ux + ayLocal * vx;
    const anchorY = cy0 + axLocal * uy + ayLocal * vy;

    const startPt = this.clientToSlide(startEvent.clientX, startEvent.clientY);
    const startProjU = (startPt.x - anchorX) * ux + (startPt.y - anchorY) * uy;
    const startProjV = (startPt.x - anchorX) * vx + (startPt.y - anchorY) * vy;
    const ratio = w0 / Math.max(1, h0);
    let resized = false;

    const onMove = (ev) => {
      resized = true;
      const pt = this.clientToSlide(ev.clientX, ev.clientY);
      const projU = (pt.x - anchorX) * ux + (pt.y - anchorY) * uy;
      const projV = (pt.x - anchorX) * vx + (pt.y - anchorY) * vy;
      const deltaU = projU - startProjU;
      const deltaV = projV - startProjV;

      let newW = spec.hx !== 0 ? Math.max(40, w0 + spec.hx * deltaU) : w0;
      let newH = spec.hy !== 0 ? Math.max(24, h0 + spec.hy * deltaV) : h0;

      if (ev.shiftKey) {
        if (spec.hx !== 0 && spec.hy !== 0) {
          if (Math.abs(newW - w0) / w0 >= Math.abs(newH - h0) / h0) {
            newH = Math.max(24, newW / ratio);
          } else {
            newW = Math.max(40, newH * ratio);
          }
        } else if (spec.hx !== 0) {
          newH = Math.max(24, newW / ratio);
        } else if (spec.hy !== 0) {
          newW = Math.max(40, newH * ratio);
        }
      }

      const shiftU = spec.hx !== 0 ? spec.hx * (newW / 2) : 0;
      const shiftV = spec.hy !== 0 ? spec.hy * (newH / 2) : 0;
      const newCx = anchorX + shiftU * ux + shiftV * vx;
      const newCy = anchorY + shiftU * uy + shiftV * vy;

      elModel.w = Math.round(newW);
      elModel.h = Math.round(newH);
      elModel.x = Math.round(newCx - elModel.w / 2);
      elModel.y = Math.round(newCy - elModel.h / 2);

      this.updateElementInDom(elModel);
      this.onSelectionChange?.(this.getSelectedElements());
    };

    const onUp = () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onUp, true);
      if (resized) {
        this.onCommitMutation?.(before, 'Resize element');
      }
    };

    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
  }

  _startRotateDrag(startEvent, elModel) {
    const before = this.onBeginMutation?.();
    const cx = elModel.x + elModel.w / 2;
    const cy = elModel.y + elModel.h / 2;
    let rotated = false;

    const badge = el('div', { className: 'rot-badge' }, `${Math.round(elModel.rotation || 0)}°`);

    const onMove = (ev) => {
      rotated = true;
      const pt = this.clientToSlide(ev.clientX, ev.clientY);
      let deg = (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI + 90;
      deg = ((deg % 360) + 360) % 360;
      if (ev.shiftKey) {
        deg = Math.round(deg / 15) * 15;
        if (deg === 360) deg = 0;
      } else {
        deg = Math.round(deg);
      }

      elModel.rotation = deg;
      const domNode = this.getElementDomNode(elModel.id);
      if (domNode) {
        domNode.style.transform = `rotate(${deg}deg)`;
      }
      this.refreshSelectionOverlay();
      badge.textContent = `${deg}°`;
      const selBox = this.selectionLayer.querySelector('.sel-box');
      selBox?.appendChild(badge);
      this.onSelectionChange?.(this.getSelectedElements());
    };

    const onUp = () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onUp, true);
      badge.remove();
      this.refreshSelectionOverlay();
      if (rotated) {
        this.onCommitMutation?.(before, 'Rotate element');
      }
    };

    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
  }

  _startMarqueeSelect(startEvent) {
    const startPt = this.clientToSlide(startEvent.clientX, startEvent.clientY);
    const initialSelection = startEvent.shiftKey ? [...this.selectedIds] : [];
    const marqueeNode = el('div', { className: 'marquee-box' });
    this.guidesLayer.appendChild(marqueeNode);
    let dragging = false;

    const onMove = (ev) => {
      if (!dragging && Math.hypot(ev.clientX - startEvent.clientX, ev.clientY - startEvent.clientY) < 4) {
        return;
      }
      dragging = true;
      const pt = this.clientToSlide(ev.clientX, ev.clientY);
      const x1 = Math.min(startPt.x, pt.x);
      const y1 = Math.min(startPt.y, pt.y);
      const x2 = Math.max(startPt.x, pt.x);
      const y2 = Math.max(startPt.y, pt.y);
      const scale = this.getScale();

      marqueeNode.style.left = `${x1 * scale}px`;
      marqueeNode.style.top = `${y1 * scale}px`;
      marqueeNode.style.width = `${(x2 - x1) * scale}px`;
      marqueeNode.style.height = `${(y2 - y1) * scale}px`;

      const slide = this.getSlide();
      if (!slide) return;
      const hits = slide.elements
        .filter((m) => m.x < x2 && m.x + m.w > x1 && m.y < y2 && m.y + m.h > y1)
        .map((m) => m.id);
      this.setSelection([...initialSelection, ...hits]);
    };

    const onUp = () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onUp, true);
      marqueeNode.remove();
    };

    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
  }

  destroy() {
    this._resizeObserver?.disconnect();
  }
}
