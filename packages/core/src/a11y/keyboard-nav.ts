export interface GridFocusPosition {
  rowIndex: number; // -1 for header row, 0..N-1 for displayed body rows
  colIndex: number; // 0..M-1 across flat displayed columns
}

export interface KeyboardNavCallbacks {
  getRowCount: () => number;
  getColCount: () => number;
  focusCell: (pos: GridFocusPosition) => void;
  onActivateRowSelection: (rowIndex: number, shiftKey: boolean) => void;
  onPageNext: (rowIndex: number, colIndex: number) => void;
  onPagePrev: (rowIndex: number, colIndex: number) => void;
  onStartEditing?: (rowIndex: number, colIndex: number) => void;
  onCopy?: (rowIndex: number, colIndex: number) => void;
  onUndo?: () => boolean;
  onRedo?: () => boolean;
  onTreeArrowRight?: (rowIndex: number, colIndex: number) => boolean;
  onTreeArrowLeft?: (rowIndex: number, colIndex: number) => boolean;
  /** Shift+navigation in the body: extend the cell selection to `to`; true if handled. */
  onExtendSelection?: (from: GridFocusPosition, to: GridFocusPosition) => boolean;
  /** Plain navigation moved focus to `to` (collapses a cell selection). */
  onMoveSelection?: (to: GridFocusPosition) => void;
  /** Escape: clear the cell selection; true if there was one. */
  onClearSelection?: () => boolean;
}

export class KeyboardNavigationController {
  private current: GridFocusPosition = { rowIndex: 0, colIndex: 0 };

  getCurrentPosition(): GridFocusPosition {
    return this.current;
  }

  setPosition(pos: GridFocusPosition): void {
    this.current = pos;
  }

  handleKeyDown(event: KeyboardEvent, callbacks: KeyboardNavCallbacks): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    // Do not hijack keys typed inside text inputs, selects, open popovers, or inline cell editors
    const tag = target.tagName;
    if (tag === 'INPUT' && (target as HTMLInputElement).type !== 'checkbox') {
      return;
    }
    if (
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.closest('[popover]') ||
      target.closest('.ya-cell-editing')
    ) {
      return;
    }

    const cellEl = target.closest<HTMLElement>('[data-ya-row-index][data-ya-col-index]');
    if (!cellEl) return;

    const rowIndex = Number(cellEl.dataset.yaRowIndex);
    const colIndex = Number(cellEl.dataset.yaColIndex);
    const rowCount = callbacks.getRowCount();
    const colCount = callbacks.getColCount();
    if (colCount === 0) return;

    // Clipboard copy & Undo/Redo shortcuts
    if (event.ctrlKey || event.metaKey) {
      const keyLower = event.key.toLowerCase();
      if (keyLower === 'c' && !event.shiftKey && !event.altKey) {
        const selectionText =
          typeof window !== 'undefined' ? window.getSelection()?.toString() : '';
        if (!selectionText && callbacks.onCopy) {
          event.preventDefault();
          callbacks.onCopy(rowIndex, colIndex);
          return;
        }
      }
      if (keyLower === 'z' && !event.shiftKey && !event.altKey) {
        if (callbacks.onUndo?.()) {
          event.preventDefault();
          return;
        }
      }
      if ((keyLower === 'y' && !event.shiftKey) || (keyLower === 'z' && event.shiftKey)) {
        if (callbacks.onRedo?.()) {
          event.preventDefault();
          return;
        }
      }
    }

    let nextRow = rowIndex;
    let nextCol = colIndex;
    let handled = false;

    switch (event.key) {
      case 'ArrowRight':
        if (rowIndex >= 0 && callbacks.onTreeArrowRight?.(rowIndex, colIndex)) {
          event.preventDefault();
          return;
        }
        nextCol = Math.min(colCount - 1, colIndex + 1);
        handled = true;
        break;
      case 'ArrowLeft':
        if (rowIndex >= 0 && callbacks.onTreeArrowLeft?.(rowIndex, colIndex)) {
          event.preventDefault();
          return;
        }
        nextCol = Math.max(0, colIndex - 1);
        handled = true;
        break;
      case 'ArrowDown':
        nextRow = Math.min(rowCount - 1, rowIndex + 1);
        handled = true;
        break;
      case 'ArrowUp':
        nextRow = Math.max(-1, rowIndex - 1);
        handled = true;
        break;
      case 'Home':
        if (event.ctrlKey || event.metaKey) {
          nextRow = rowCount > 0 ? 0 : -1;
        }
        nextCol = 0;
        handled = true;
        break;
      case 'End':
        if (event.ctrlKey || event.metaKey) {
          nextRow = Math.max(-1, rowCount - 1);
        }
        nextCol = colCount - 1;
        handled = true;
        break;
      case 'PageDown':
        callbacks.onPageNext(rowIndex, colIndex);
        event.preventDefault();
        return;
      case 'PageUp':
        callbacks.onPagePrev(rowIndex, colIndex);
        event.preventDefault();
        return;
      case 'Enter':
      case 'F2':
        if (rowIndex >= 0 && tag !== 'BUTTON' && tag !== 'INPUT') {
          callbacks.onStartEditing?.(rowIndex, colIndex);
          event.preventDefault();
          return;
        }
        return;
      case 'Escape':
        if (callbacks.onClearSelection?.()) event.preventDefault();
        return;
      case ' ':
        if (rowIndex >= 0 && tag !== 'BUTTON' && tag !== 'INPUT') {
          callbacks.onActivateRowSelection(rowIndex, event.shiftKey);
          event.preventDefault();
          return;
        }
        return;
      default:
        return;
    }

    if (handled) {
      event.preventDefault();
      const to = { rowIndex: nextRow, colIndex: nextCol };
      const extended =
        event.shiftKey &&
        rowIndex >= 0 &&
        nextRow >= 0 &&
        callbacks.onExtendSelection?.({ rowIndex, colIndex }, to);
      this.current = to;
      callbacks.focusCell(to);
      if (!extended) callbacks.onMoveSelection?.(to);
    }
  }
}
