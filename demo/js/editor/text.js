import { createRun, normalizeRuns, runsToPlainText } from '../model.js';
import { renderRunsInto } from '../render.js';
import { getTheme } from '../themes.js';

export function applyRunsFormatting(runs, patch, range = null) {
  const norm = normalizeRuns(runs);
  const totalLen = runsToPlainText(norm).length;

  if (!range || range.start === range.end || totalLen === 0) {
    return normalizeRuns(
      norm.map((r) => ({
        ...r,
        ...patch
      }))
    );
  }

  const selStart = Math.max(0, Math.min(totalLen, range.start));
  const selEnd = Math.max(selStart, Math.min(totalLen, range.end));
  if (selStart === selEnd) {
    return normalizeRuns(norm.map((r) => ({ ...r, ...patch })));
  }

  const out = [];
  let cursor = 0;
  for (const run of norm) {
    const len = run.text.length;
    const rStart = cursor;
    const rEnd = cursor + len;
    cursor = rEnd;

    if (rEnd <= selStart || rStart >= selEnd) {
      out.push({ ...run });
      continue;
    }

    if (rStart < selStart) {
      out.push({ ...run, text: run.text.slice(0, selStart - rStart) });
    }

    const midFrom = Math.max(0, selStart - rStart);
    const midTo = Math.min(len, selEnd - rStart);
    if (midTo > midFrom) {
      out.push({
        ...run,
        ...patch,
        text: run.text.slice(midFrom, midTo)
      });
    }

    if (rEnd > selEnd) {
      out.push({ ...run, text: run.text.slice(selEnd - rStart) });
    }
  }

  return normalizeRuns(out);
}

export function insertPlainTextIntoRuns(runs, insertText, start, end) {
  const norm = normalizeRuns(runs);
  const full = runsToPlainText(norm);
  const totalLen = full.length;
  const s = Math.max(0, Math.min(totalLen, start));
  const e = Math.max(s, Math.min(totalLen, end));
  const cleanInsert = String(insertText || '').replace(/\r\n?/g, '\n');

  if (totalLen === 0) {
    const base = norm[0] || createRun('');
    return {
      runs: normalizeRuns([{ ...base, text: cleanInsert }]),
      caretOffset: cleanInsert.length
    };
  }

  // Pick style from the run covering `s` (or preceding run if at boundary)
  let inheritRun = norm[0];
  let cursor = 0;
  for (const run of norm) {
    const rEnd = cursor + run.text.length;
    if (s <= rEnd) {
      inheritRun = run;
      break;
    }
    cursor = rEnd;
  }

  const out = [];
  cursor = 0;
  let inserted = false;

  for (const run of norm) {
    const rStart = cursor;
    const rEnd = cursor + run.text.length;
    cursor = rEnd;

    if (rEnd <= s) {
      out.push({ ...run });
      if (!inserted && rEnd === s && s === e && rEnd === totalLen) {
        out.push({ ...inheritRun, text: cleanInsert });
        inserted = true;
      }
      continue;
    }

    if (rStart >= e) {
      if (!inserted) {
        out.push({ ...inheritRun, text: cleanInsert });
        inserted = true;
      }
      out.push({ ...run });
      continue;
    }

    if (rStart < s) {
      out.push({ ...run, text: run.text.slice(0, s - rStart) });
    }
    if (!inserted) {
      out.push({ ...inheritRun, text: cleanInsert });
      inserted = true;
    }
    if (rEnd > e) {
      out.push({ ...run, text: run.text.slice(e - rStart) });
    }
  }

  if (!inserted) {
    out.push({ ...inheritRun, text: cleanInsert });
  }

  return {
    runs: normalizeRuns(out),
    caretOffset: s + cleanInsert.length
  };
}

export function getFirstRunFormatAt(runs, offset = 0) {
  const norm = normalizeRuns(runs);
  const pos = Math.max(0, Number(offset) || 0);
  let cursor = 0;
  for (const run of norm) {
    const rEnd = cursor + run.text.length;
    if (pos < rEnd) {
      return {
        bold: Boolean(run.bold),
        italic: Boolean(run.italic),
        underline: Boolean(run.underline),
        color: run.color || null,
        href: run.href || null
      };
    }
    cursor = rEnd;
  }
  const fallback = norm[norm.length - 1] || createRun('');
  return {
    bold: Boolean(fallback.bold),
    italic: Boolean(fallback.italic),
    underline: Boolean(fallback.underline),
    color: fallback.color || null,
    href: fallback.href || null
  };
}

export function extractRunsFromDom(bodyNode, fallbackFormat = null) {
  const runs = [];
  const defaultFmt = fallbackFormat
    ? {
        bold: Boolean(fallbackFormat.bold),
        italic: Boolean(fallbackFormat.italic),
        underline: Boolean(fallbackFormat.underline),
        color: fallbackFormat.color || null,
        href: fallbackFormat.href || null
      }
    : { bold: false, italic: false, underline: false, color: null, href: null };

  function readStyle(node) {
    let cur = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    while (cur && cur !== bodyNode) {
      if (cur.dataset && (cur.dataset.bold !== undefined || cur.dataset.italic !== undefined)) {
        return {
          bold: cur.dataset.bold === '1',
          italic: cur.dataset.italic === '1',
          underline: cur.dataset.underline === '1',
          color: cur.dataset.color || null,
          href: cur.dataset.href || null
        };
      }
      cur = cur.parentElement;
    }
    return { ...defaultFmt };
  }

  function walk(node, isBlockStart = false) {
    if (node.nodeType === Node.TEXT_NODE) {
      const val = node.nodeValue || '';
      if (val) {
        runs.push(createRun(val, readStyle(node)));
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName;
    if (tag === 'BR') {
      if (node.dataset?.trailing === '1') return;
      runs.push(createRun('\n', readStyle(node)));
      return;
    }

    const isBlock = tag === 'DIV' || tag === 'P';
    if (isBlock && !isBlockStart && runs.length > 0) {
      const last = runs[runs.length - 1];
      if (!last.text.endsWith('\n')) {
        runs.push(createRun('\n', readStyle(node)));
      }
    }

    for (let i = 0; i < node.childNodes.length; i += 1) {
      walk(node.childNodes[i], i === 0 && isBlockStart);
    }
  }

  for (let i = 0; i < bodyNode.childNodes.length; i += 1) {
    walk(bodyNode.childNodes[i], i === 0);
  }

  if (runs.length === 0) {
    return [createRun('', defaultFmt)];
  }

  return normalizeRuns(runs);
}

export class InlineTextController {
  constructor({ getDeck, getElementById, onBeginEdit, onLiveChange, onCommitEdit, onSelectionFormatSync }) {
    this.getDeck = getDeck;
    this.getElementById = getElementById;
    this.onBeginEdit = onBeginEdit;
    this.onLiveChange = onLiveChange;
    this.onCommitEdit = onCommitEdit;
    this.onSelectionFormatSync = onSelectionFormatSync;

    this.editingElId = null;
    this.wrapperNode = null;
    this.bodyNode = null;
    this.beforeSnapshot = null;
    this._carryFormat = null;
    this._isComposing = false;

    this._onBeforeInput = this._handleBeforeInput.bind(this);
    this._onInput = this._handleInput.bind(this);
    this._onPaste = this._handlePaste.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onCompositionStart = () => { this._isComposing = true; };
    this._onCompositionEnd = () => {
      this._isComposing = false;
      this._handleInput();
    };
    this._onSelectionChange = this._handleSelectionChange.bind(this);
  }

  _attachBodyListeners(bodyNode) {
    bodyNode.addEventListener('beforeinput', this._onBeforeInput);
    bodyNode.addEventListener('input', this._onInput);
    bodyNode.addEventListener('paste', this._onPaste);
    bodyNode.addEventListener('keydown', this._onKeyDown);
    bodyNode.addEventListener('compositionstart', this._onCompositionStart);
    bodyNode.addEventListener('compositionend', this._onCompositionEnd);
  }

  _detachBodyListeners(bodyNode) {
    if (!bodyNode) return;
    bodyNode.removeEventListener('beforeinput', this._onBeforeInput);
    bodyNode.removeEventListener('input', this._onInput);
    bodyNode.removeEventListener('paste', this._onPaste);
    bodyNode.removeEventListener('keydown', this._onKeyDown);
    bodyNode.removeEventListener('compositionstart', this._onCompositionStart);
    bodyNode.removeEventListener('compositionend', this._onCompositionEnd);
  }

  isEditing(elId = null) {
    if (!this.editingElId) return false;
    return elId ? this.editingElId === elId : true;
  }

  startEditing(elModel, wrapperNode, { selectAll = false } = {}) {
    if (!elModel || elModel.type !== 'text' || elModel.locked || !wrapperNode) return;
    if (this.editingElId === elModel.id) return;

    if (this.editingElId) {
      this.stopEditing();
    }

    const bodyNode = wrapperNode.querySelector('.el-text-body');
    if (!bodyNode) return;

    this.editingElId = elModel.id;
    this.wrapperNode = wrapperNode;
    this.bodyNode = bodyNode;
    this._carryFormat = getFirstRunFormatAt(elModel.text, 0);
    this.beforeSnapshot = this.onBeginEdit?.(elModel) || null;

    wrapperNode.classList.add('is-editing');
    bodyNode.contentEditable = 'true';
    bodyNode.spellcheck = true;

    this._attachBodyListeners(bodyNode);
    document.addEventListener('selectionchange', this._onSelectionChange);

    bodyNode.focus();

    const len = runsToPlainText(elModel.text).length;
    if (selectAll) {
      this.setSelectionOffsets(0, len);
    } else {
      this.setSelectionOffsets(len, len);
    }
  }

  syncDomToModel() {
    if (!this.editingElId || !this.bodyNode) return null;
    const elModel = this.getElementById?.(this.editingElId);
    if (elModel) {
      elModel.text = extractRunsFromDom(this.bodyNode, this._carryFormat);
    }
    return elModel || null;
  }

  rebindWrapper(elModel, newWrapperNode, restoreOffsets = null, { focusText = true } = {}) {
    if (!this.isEditing(elModel?.id) || !newWrapperNode) return;
    const newBody = newWrapperNode.querySelector('.el-text-body');
    if (!newBody) return;

    this._detachBodyListeners(this.bodyNode);
    this.wrapperNode?.classList.remove('is-editing');

    this.wrapperNode = newWrapperNode;
    this.bodyNode = newBody;
    newWrapperNode.classList.add('is-editing');
    newBody.contentEditable = 'true';
    newBody.spellcheck = true;
    this._attachBodyListeners(newBody);

    if (focusText) {
      newBody.focus();
      if (restoreOffsets && restoreOffsets.elementId === elModel.id) {
        this.setSelectionOffsets(restoreOffsets.start, restoreOffsets.end);
      } else {
        const len = runsToPlainText(elModel.text).length;
        this.setSelectionOffsets(len, len);
      }
    }
  }

  stopEditing() {
    if (!this.editingElId) return null;

    const elId = this.editingElId;
    const elModel = this.getElementById?.(elId);
    if (elModel && this.bodyNode) {
      elModel.text = extractRunsFromDom(this.bodyNode, this._carryFormat);
    }

    this._detachBodyListeners(this.bodyNode);
    document.removeEventListener('selectionchange', this._onSelectionChange);

    if (this.bodyNode) {
      this.bodyNode.contentEditable = 'false';
      const theme = getTheme(this.getDeck?.()?.themeId);
      if (elModel) {
        renderRunsInto(this.bodyNode, elModel, theme);
      }
    }
    this.wrapperNode?.classList.remove('is-editing');

    const snap = this.beforeSnapshot;
    this.editingElId = null;
    this.wrapperNode = null;
    this.bodyNode = null;
    this.beforeSnapshot = null;
    this._carryFormat = null;
    this._isComposing = false;

    if (elModel) {
      this.onCommitEdit?.(elModel, snap);
    }
    return elId;
  }

  getSelectionOffsets() {
    if (!this.editingElId || !this.bodyNode) return null;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    if (!this.bodyNode.contains(range.startContainer) || !this.bodyNode.contains(range.endContainer)) {
      return null;
    }

    const offsetOf = (targetNode, targetOffset) => {
      let total = 0;
      let done = false;

      const walk = (node) => {
        if (done) return;
        if (node === targetNode) {
          if (node.nodeType === Node.TEXT_NODE) {
            total += Math.min(targetOffset, (node.nodeValue || '').length);
          } else {
            const limit = Math.min(targetOffset, node.childNodes.length);
            for (let i = 0; i < limit; i += 1) {
              countFull(node.childNodes[i]);
            }
          }
          done = true;
          return;
        }
        if (node.nodeType === Node.TEXT_NODE) {
          total += (node.nodeValue || '').length;
          return;
        }
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.tagName === 'BR') {
            if (node.dataset?.trailing !== '1') total += 1;
            return;
          }
          for (const child of node.childNodes) {
            walk(child);
            if (done) return;
          }
        }
      };

      const countFull = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          total += (node.nodeValue || '').length;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.tagName === 'BR') {
            if (node.dataset?.trailing !== '1') total += 1;
          } else {
            for (const c of node.childNodes) countFull(c);
          }
        }
      };

      walk(this.bodyNode);
      return total;
    };

    const a = offsetOf(range.startContainer, range.startOffset);
    const b = offsetOf(range.endContainer, range.endOffset);
    return {
      elementId: this.editingElId,
      start: Math.min(a, b),
      end: Math.max(a, b),
      collapsed: a === b
    };
  }

  setSelectionOffsets(start, end) {
    if (!this.bodyNode) return;
    const total = this._getPlainLength();
    const s = Math.max(0, Math.min(total, start));
    const e = Math.max(s, Math.min(total, end));

    const resolvePoint = (targetIdx) => {
      if (
        targetIdx === total &&
        this.bodyNode.lastElementChild?.tagName === 'BR' &&
        this.bodyNode.lastElementChild.dataset?.trailing === '1'
      ) {
        return {
          node: this.bodyNode,
          offset: Math.max(0, this.bodyNode.childNodes.length - 1)
        };
      }
      let remaining = targetIdx;
      const walker = document.createTreeWalker(this.bodyNode, NodeFilter.SHOW_TEXT);
      let lastText = null;
      let node;
      while ((node = walker.nextNode())) {
        lastText = node;
        const len = (node.nodeValue || '').length;
        if (remaining <= len) {
          return { node, offset: remaining };
        }
        remaining -= len;
      }
      if (lastText) {
        return { node: lastText, offset: (lastText.nodeValue || '').length };
      }
      return { node: this.bodyNode, offset: 0 };
    };

    const pStart = resolvePoint(s);
    const pEnd = resolvePoint(e);
    const range = document.createRange();
    range.setStart(pStart.node, pStart.offset);
    range.setEnd(pEnd.node, pEnd.offset);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }

  _getPlainLength() {
    if (!this.bodyNode) return 0;
    return runsToPlainText(extractRunsFromDom(this.bodyNode)).length;
  }

  syncAfterExternalFormat(elModel, restoreRange = null) {
    if (!this.isEditing(elModel?.id) || !this.bodyNode) return;
    const theme = getTheme(this.getDeck?.()?.themeId);
    renderRunsInto(this.bodyNode, elModel, theme);
    this.bodyNode.focus();
    if (restoreRange) {
      this.setSelectionOffsets(restoreRange.start, restoreRange.end);
      this._carryFormat = getFirstRunFormatAt(elModel.text, restoreRange.start);
    }
  }

  _needsRunDomNormalization() {
    if (!this.bodyNode) return false;
    for (const child of this.bodyNode.childNodes) {
      if (child.nodeType === Node.TEXT_NODE && (child.nodeValue || '').length > 0) {
        return true;
      }
      if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.tagName === 'BR' && child.dataset?.trailing === '1') continue;
        if (child.tagName !== 'SPAN' || child.dataset?.bold === undefined) {
          return true;
        }
      }
    }
    return false;
  }

  _handleBeforeInput() {
    const elModel = this.getElementById?.(this.editingElId);
    if (!elModel || !this.bodyNode) return;
    const currentRuns = extractRunsFromDom(this.bodyNode, this._carryFormat);
    const offsets = this.getSelectionOffsets();
    if (offsets) {
      const sampleIdx = offsets.collapsed && offsets.start > 0 ? offsets.start - 1 : offsets.start;
      this._carryFormat = getFirstRunFormatAt(currentRuns, sampleIdx);
    } else {
      this._carryFormat = getFirstRunFormatAt(currentRuns, 0);
    }
  }

  _handleInput() {
    const elModel = this.getElementById?.(this.editingElId);
    if (!elModel || !this.bodyNode) return;
    const fallbackFmt = this._carryFormat || getFirstRunFormatAt(elModel.text, 0);
    elModel.text = extractRunsFromDom(this.bodyNode, fallbackFmt);

    const offsets = this.getSelectionOffsets();
    if (offsets) {
      const sampleIdx = offsets.collapsed && offsets.start > 0 ? offsets.start - 1 : offsets.start;
      this._carryFormat = getFirstRunFormatAt(elModel.text, sampleIdx);
    } else {
      this._carryFormat = fallbackFmt;
    }

    if (!this._isComposing && this._needsRunDomNormalization()) {
      const theme = getTheme(this.getDeck?.()?.themeId);
      renderRunsInto(this.bodyNode, elModel, theme);
      if (offsets) {
        this.setSelectionOffsets(offsets.start, offsets.end);
      }
    }

    this.onLiveChange?.(elModel, { coalesceKey: `text:${elModel.id}` });
  }

  _handlePaste(e) {
    e.preventDefault();
    const elModel = this.getElementById?.(this.editingElId);
    if (!elModel || !this.bodyNode) return;

    const plain = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
    const offsets = this.getSelectionOffsets() || { start: 0, end: 0 };
    elModel.text = extractRunsFromDom(this.bodyNode, this._carryFormat);
    const result = insertPlainTextIntoRuns(elModel.text, plain, offsets.start, offsets.end);
    elModel.text = result.runs;

    const theme = getTheme(this.getDeck?.()?.themeId);
    renderRunsInto(this.bodyNode, elModel, theme);
    this.setSelectionOffsets(result.caretOffset, result.caretOffset);
    this.onLiveChange?.(elModel, { coalesceKey: `text:${elModel.id}` });
  }

  _handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.stopEditing();
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    const elModel = this.getElementById?.(this.editingElId);
    if (!elModel || !this.bodyNode) return;

    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b' || k === 'i' || k === 'u') {
        e.preventDefault();
        e.stopPropagation();
        const prop = k === 'b' ? 'bold' : k === 'i' ? 'italic' : 'underline';
        const offsets = this.getSelectionOffsets();
        elModel.text = extractRunsFromDom(this.bodyNode);
        const curVal = this.getRangeActiveFormatting(elModel, offsets)[prop];
        elModel.text = applyRunsFormatting(elModel.text, { [prop]: !curVal }, offsets);
        this.syncAfterExternalFormat(elModel, offsets);
        this.onLiveChange?.(elModel, { coalesceKey: null });
        this.onSelectionFormatSync?.();
        return;
      }
      // Let Ctrl+Z / Ctrl+Y bubble up to Undo/Redo after syncing DOM
      if (k === 'z' || k === 'y') {
        elModel.text = extractRunsFromDom(this.bodyNode, this._carryFormat);
        return;
      }
    }

    if (e.key === 'Enter' && !mod) {
      e.preventDefault();
      e.stopPropagation();
      const offsets = this.getSelectionOffsets() || { start: 0, end: 0 };
      elModel.text = extractRunsFromDom(this.bodyNode, this._carryFormat);
      const result = insertPlainTextIntoRuns(elModel.text, '\n', offsets.start, offsets.end);
      elModel.text = result.runs;
      const theme = getTheme(this.getDeck?.()?.themeId);
      renderRunsInto(this.bodyNode, elModel, theme);
      this.setSelectionOffsets(result.caretOffset, result.caretOffset);
      this.onLiveChange?.(elModel, { coalesceKey: `text:${elModel.id}` });
      return;
    }

    // Prevent canvas shortcuts (Delete, Backspace, arrows, Space) from firing while typing
    e.stopPropagation();
  }

  _handleSelectionChange() {
    if (!this.editingElId || !this.bodyNode) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    if (this.bodyNode.contains(sel.anchorNode)) {
      this.onSelectionFormatSync?.();
    }
  }

  getRangeActiveFormatting(elModel, offsets = null) {
    const runs = normalizeRuns(elModel?.text);
    const range = offsets || this.getSelectionOffsets();
    if (!range || range.start === range.end) {
      const nonEmpty = runs.filter((r) => r.text.length > 0);
      const target = nonEmpty.length > 0 ? nonEmpty : runs;
      return {
        bold: target.every((r) => r.bold),
        italic: target.every((r) => r.italic),
        underline: target.every((r) => r.underline),
        color: target[0]?.color || null,
        href: target.find((r) => r.href)?.href || null
      };
    }

    let cursor = 0;
    const covered = [];
    for (const r of runs) {
      const rStart = cursor;
      const rEnd = cursor + r.text.length;
      cursor = rEnd;
      if (rEnd > range.start && rStart < range.end) {
        covered.push(r);
      }
    }
    const target = covered.length > 0 ? covered : runs;
    return {
      bold: target.every((r) => r.bold),
      italic: target.every((r) => r.italic),
      underline: target.every((r) => r.underline),
      color: target[0]?.color || null,
      href: target.find((r) => r.href)?.href || null
    };
  }
}
