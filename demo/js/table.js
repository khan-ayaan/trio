import { el, openPopover } from './ui.js';
import { registerElementRenderer } from './render.js';
import { registerToolbarBuilder } from './editor/toolbar.js';

function renderTableElement(elModel) {
  const rows = Math.max(1, elModel.rows || elModel.cells?.length || 1);
  const cols = Math.max(1, elModel.cols || elModel.cells?.[0]?.length || 1);
  const headerRow = Boolean(elModel.headerRow);

  const table = el('table', { className: 'el-table' });
  const buildRow = (r, isHeader) => {
    const tr = el('tr');
    for (let c = 0; c < cols; c += 1) {
      const cellText = String(elModel.cells?.[r]?.[c] ?? '');
      const cellEl = el(isHeader ? 'th' : 'td', {
        dataset: { row: String(r), col: String(c) }
      }, cellText);
      tr.appendChild(cellEl);
    }
    return tr;
  };

  if (headerRow && rows >= 1) {
    table.appendChild(el('thead', {}, buildRow(0, true)));
  }

  const tbody = el('tbody');
  const startRow = headerRow ? 1 : 0;
  for (let r = startRow; r < rows; r += 1) {
    tbody.appendChild(buildRow(r, false));
  }
  table.appendChild(tbody);

  return el('div', { className: 'el-table-wrap' }, table);
}

registerElementRenderer('table', renderTableElement);

registerToolbarBuilder('table', (toolbar, targetEl, ctx) => {
  const rows = targetEl.rows || targetEl.cells?.length || 1;
  const cols = targetEl.cols || targetEl.cells?.[0]?.length || 1;

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'tbl-add-row' },
    'aria-label': 'Add row',
    disabled: targetEl.locked || rows >= 12,
    onClick: () => ctx.updateSelected((m) => {
      const cCount = m.cols || m.cells?.[0]?.length || 1;
      m.cells = Array.isArray(m.cells) ? m.cells : [];
      m.cells.push(Array.from({ length: cCount }, () => ''));
      m.rows = m.cells.length;
      m.h = Math.min(760, Math.round(m.h + 72));
    }, 'Add table row')
  }, el('span', {}, '+ Row')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'tbl-del-row' },
    'aria-label': 'Remove last row',
    disabled: targetEl.locked || rows <= 1,
    onClick: () => ctx.updateSelected((m) => {
      if ((m.cells?.length || 0) <= 1) return;
      m.cells.pop();
      m.rows = m.cells.length;
      m.h = Math.max(120, Math.round(m.h - 64));
    }, 'Remove table row')
  }, el('span', {}, '− Row')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'tbl-add-col' },
    'aria-label': 'Add column',
    disabled: targetEl.locked || cols >= 10,
    onClick: () => ctx.updateSelected((m) => {
      m.cells = Array.isArray(m.cells) ? m.cells : [[]];
      const nextColIdx = (m.cells[0]?.length || 0) + 1;
      m.cells.forEach((row, rIdx) => {
        row.push(rIdx === 0 && m.headerRow ? `Column ${nextColIdx}` : '');
      });
      m.cols = m.cells[0]?.length || 1;
      m.w = Math.min(1480, Math.round(m.w + 160));
    }, 'Add table column')
  }, el('span', {}, '+ Col')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'tbl-del-col' },
    'aria-label': 'Remove last column',
    disabled: targetEl.locked || cols <= 1,
    onClick: () => ctx.updateSelected((m) => {
      if (!m.cells?.[0] || m.cells[0].length <= 1) return;
      m.cells.forEach((row) => row.pop());
      m.cols = m.cells[0].length;
      m.w = Math.max(240, Math.round(m.w - 140));
    }, 'Remove table column')
  }, el('span', {}, '− Col')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'tbl-header' },
    'aria-pressed': String(Boolean(targetEl.headerRow)),
    'aria-label': 'Toggle header row',
    disabled: targetEl.locked,
    onClick: () => ctx.updateSelected((m) => {
      m.headerRow = !m.headerRow;
    }, 'Toggle table header')
  }, el('span', {}, 'Header')));
});

export function openTablePickerPopover(anchorBtn, onPick) {
  return openPopover(anchorBtn, (popEl, close) => {
    popEl.appendChild(el('h3', { className: 'popover-title' }, 'Insert table'));
    let activeR = 3;
    let activeC = 4;

    const labelEl = el('div', { className: 'table-picker-label', 'aria-live': 'polite' }, `${activeR} × ${activeC} table`);
    const grid = el('div', { className: 'table-picker-grid', role: 'grid', 'aria-label': 'Table dimensions up to 8 by 8' });
    const cells = [];

    const updateHighlight = (rMax, cMax) => {
      activeR = rMax;
      activeC = cMax;
      labelEl.textContent = `${rMax} × ${cMax} table`;
      for (const item of cells) {
        const lit = item.r <= rMax && item.c <= cMax;
        item.btn.classList.toggle('is-lit', lit);
      }
    };

    for (let r = 1; r <= 8; r += 1) {
      for (let c = 1; c <= 8; c += 1) {
        const btn = el('button', {
          type: 'button',
          className: 'table-picker-cell',
          'aria-label': `${r} by ${c} table`,
          onMouseenter: () => updateHighlight(r, c),
          onFocus: () => updateHighlight(r, c),
          onClick: () => {
            close(false);
            onPick?.(r, c);
          }
        });
        btn.addEventListener('keydown', (e) => {
          let nr = r;
          let nc = c;
          if (e.key === 'ArrowRight') nc = Math.min(8, c + 1);
          else if (e.key === 'ArrowLeft') nc = Math.max(1, c - 1);
          else if (e.key === 'ArrowDown') nr = Math.min(8, r + 1);
          else if (e.key === 'ArrowUp') nr = Math.max(1, r - 1);
          else return;
          e.preventDefault();
          const target = cells.find((it) => it.r === nr && it.c === nc);
          target?.btn.focus();
        });
        cells.push({ r, c, btn });
        grid.appendChild(btn);
      }
    }

    updateHighlight(3, 4);
    popEl.appendChild(grid);
    popEl.appendChild(labelEl);
  }, { label: 'Insert table', placement: 'right' });
}

export class TableEditController {
  constructor({ getElementById, onBeginEdit, onLiveChange, onCommitEdit }) {
    this.getElementById = getElementById;
    this.onBeginEdit = onBeginEdit;
    this.onLiveChange = onLiveChange;
    this.onCommitEdit = onCommitEdit;

    this.editingElId = null;
    this.wrapperNode = null;
    this.activeCell = null;
    this.activeRow = 0;
    this.activeCol = 0;
    this.beforeSnapshot = null;

    this._onInput = this._handleInput.bind(this);
    this._onPaste = this._handlePaste.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);
  }

  isEditing(elId = null) {
    if (!this.editingElId) return false;
    return elId ? this.editingElId === elId : true;
  }

  _detachCell() {
    if (!this.activeCell) return;
    this.activeCell.removeEventListener('input', this._onInput);
    this.activeCell.removeEventListener('paste', this._onPaste);
    this.activeCell.removeEventListener('keydown', this._onKeyDown);
    this.activeCell.contentEditable = 'false';
    this.activeCell = null;
  }

  startEditingCell(elModel, wrapperNode, row = 0, col = 0) {
    if (!elModel || elModel.type !== 'table' || elModel.locked || !wrapperNode) return;
    const targetCell = wrapperNode.querySelector(`[data-row="${row}"][data-col="${col}"]`)
      || wrapperNode.querySelector('[data-row="0"][data-col="0"]');
    if (!targetCell) return;

    if (this.editingElId && this.editingElId !== elModel.id) {
      this.stopEditing();
    }

    if (!this.editingElId) {
      this.editingElId = elModel.id;
      this.wrapperNode = wrapperNode;
      this.beforeSnapshot = this.onBeginEdit?.(elModel) || null;
      wrapperNode.classList.add('is-editing');
    } else {
      this.syncDomToModel();
      this._detachCell();
    }

    this.activeCell = targetCell;
    this.activeRow = Number(targetCell.dataset.row || 0);
    this.activeCol = Number(targetCell.dataset.col || 0);

    targetCell.contentEditable = 'true';
    targetCell.spellcheck = true;
    targetCell.addEventListener('input', this._onInput);
    targetCell.addEventListener('paste', this._onPaste);
    targetCell.addEventListener('keydown', this._onKeyDown);

    targetCell.focus();
    // Place caret at end of cell text
    const range = document.createRange();
    range.selectNodeContents(targetCell);
    range.collapse(false);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }

  syncDomToModel() {
    if (!this.editingElId || !this.activeCell) return null;
    const elModel = this.getElementById?.(this.editingElId);
    if (elModel && Array.isArray(elModel.cells) && elModel.cells[this.activeRow]) {
      elModel.cells[this.activeRow][this.activeCol] = this.activeCell.textContent || '';
    }
    return elModel || null;
  }

  stopEditing() {
    if (!this.editingElId) return null;
    const elId = this.editingElId;
    const elModel = this.syncDomToModel();
    this._detachCell();
    this.wrapperNode?.classList.remove('is-editing');

    const snap = this.beforeSnapshot;
    this.editingElId = null;
    this.wrapperNode = null;
    this.beforeSnapshot = null;

    if (elModel) {
      this.onCommitEdit?.(elModel, snap);
    }
    return elId;
  }

  _handleInput() {
    const elModel = this.syncDomToModel();
    if (!elModel) return;
    this.onLiveChange?.(elModel, { coalesceKey: `table:${elModel.id}:${this.activeRow}:${this.activeCol}` });
  }

  _handlePaste(e) {
    e.preventDefault();
    if (!this.activeCell) return;
    const plain = ((e.clipboardData || window.clipboardData)?.getData('text/plain') || '').replace(/\r\n?/g, ' ');
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && this.activeCell.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const textNode = document.createTextNode(plain);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      this.activeCell.textContent = (this.activeCell.textContent || '') + plain;
    }
    this._handleInput();
  }

  _handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.stopEditing();
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'y') {
        this.syncDomToModel();
        return;
      }
    }

    const elModel = this.getElementById?.(this.editingElId);
    if (!elModel || !this.wrapperNode) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      const rows = elModel.rows || elModel.cells?.length || 1;
      const cols = elModel.cols || elModel.cells?.[0]?.length || 1;
      let nextR = this.activeRow;
      let nextC = this.activeCol + (e.shiftKey ? -1 : 1);
      if (nextC >= cols) {
        nextC = 0;
        nextR += 1;
      } else if (nextC < 0) {
        nextC = cols - 1;
        nextR -= 1;
      }
      if (nextR >= 0 && nextR < rows) {
        this.startEditingCell(elModel, this.wrapperNode, nextR, nextC);
      } else {
        this.stopEditing();
      }
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      const rows = elModel.rows || elModel.cells?.length || 1;
      if (this.activeRow + 1 < rows) {
        this.startEditingCell(elModel, this.wrapperNode, this.activeRow + 1, this.activeCol);
      } else {
        this.stopEditing();
      }
      return;
    }

    e.stopPropagation();
  }
}
