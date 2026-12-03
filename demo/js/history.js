// Command snapshot history with max-100 cap and coalescing window

export class HistoryManager {
  constructor({ maxEntries = 100, onChange = null } = {}) {
    this.maxEntries = maxEntries;
    this.onChange = onChange;
    this.undoStack = [];
    this.redoStack = [];
  }

  capture(deck, activeSlideId = null, selectedIds = []) {
    return {
      deck: structuredClone(deck),
      activeSlideId,
      selectedIds: Array.isArray(selectedIds) ? [...selectedIds] : []
    };
  }

  record(beforeSnapshot, afterSnapshot, { label = '', coalesceKey = null, windowMs = 800 } = {}) {
    if (!beforeSnapshot || !afterSnapshot) return false;
    if (JSON.stringify(beforeSnapshot.deck) === JSON.stringify(afterSnapshot.deck)) {
      return false;
    }

    const now = Date.now();
    const top = this.undoStack[this.undoStack.length - 1];

    if (
      coalesceKey &&
      top &&
      top.coalesceKey === coalesceKey &&
      now - top.timestamp <= windowMs
    ) {
      top.after = structuredClone(afterSnapshot);
      top.timestamp = now;
      this.redoStack.length = 0;
      this.onChange?.();
      return true;
    }

    this.undoStack.push({
      before: structuredClone(beforeSnapshot),
      after: structuredClone(afterSnapshot),
      label,
      coalesceKey,
      timestamp: now
    });

    if (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
    }

    this.redoStack.length = 0;
    this.onChange?.();
    return true;
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  clear() {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.onChange?.();
  }

  undo() {
    if (this.undoStack.length === 0) return null;
    const entry = this.undoStack.pop();
    this.redoStack.push(entry);
    this.onChange?.();
    return {
      snapshot: structuredClone(entry.before),
      label: entry.label
    };
  }

  redo() {
    if (this.redoStack.length === 0) return null;
    const entry = this.redoStack.pop();
    this.undoStack.push(entry);
    this.onChange?.();
    return {
      snapshot: structuredClone(entry.after),
      label: entry.label
    };
  }
}
