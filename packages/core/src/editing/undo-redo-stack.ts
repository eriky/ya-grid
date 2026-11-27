export interface CellEditRecord {
  rowId: string;
  colId: string;
  oldValue: unknown;
  newValue: unknown;
}

export class UndoRedoStack {
  private undoStack: CellEditRecord[] = [];
  private redoStack: CellEditRecord[] = [];
  private limit: number;

  constructor(limit = 50) {
    this.limit = Math.max(1, limit);
  }

  setLimit(limit: number): void {
    this.limit = Math.max(1, limit);
    if (this.undoStack.length > this.limit) {
      this.undoStack = this.undoStack.slice(this.undoStack.length - this.limit);
    }
  }

  push(record: CellEditRecord): void {
    this.undoStack.push(record);
    if (this.undoStack.length > this.limit) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  popUndo(): CellEditRecord | undefined {
    const rec = this.undoStack.pop();
    if (rec) {
      this.redoStack.push(rec);
    }
    return rec;
  }

  popRedo(): CellEditRecord | undefined {
    const rec = this.redoStack.pop();
    if (rec) {
      this.undoStack.push(rec);
    }
    return rec;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
