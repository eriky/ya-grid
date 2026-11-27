import type { RowNode, RowSelectionConfig } from '../api/types.js';

export type HeaderCheckboxState = 'checked' | 'unchecked' | 'indeterminate';

export function normalizeSelectionConfig<TData>(
  input?: 'single' | 'multiple' | RowSelectionConfig<TData>,
): RowSelectionConfig<TData> | null {
  if (!input) return null;
  if (typeof input === 'string') {
    return {
      mode: input,
      checkboxes: input === 'multiple',
      headerCheckbox: input === 'multiple',
      selectAll: 'filtered',
      enableClickSelection: true,
    };
  }
  return {
    mode: input.mode,
    checkboxes: input.checkboxes ?? input.mode === 'multiple',
    headerCheckbox: input.headerCheckbox ?? input.mode === 'multiple',
    selectAll: input.selectAll ?? 'filtered',
    enableClickSelection: input.enableClickSelection ?? true,
    isRowSelectable: input.isRowSelectable,
  };
}

export class SelectionController<TData = Record<string, unknown>> {
  private config: RowSelectionConfig<TData> | null = null;
  private selectedIds = new Set<string>();
  private lastAnchorId: string | null = null;

  setConfig(config: RowSelectionConfig<TData> | null): void {
    this.config = config;
    if (!config) {
      this.selectedIds.clear();
      this.lastAnchorId = null;
    } else if (config.mode === 'single' && this.selectedIds.size > 1) {
      const first = this.selectedIds.values().next().value;
      this.selectedIds.clear();
      if (first !== undefined) this.selectedIds.add(first);
    }
  }

  getConfig(): RowSelectionConfig<TData> | null {
    return this.config;
  }

  getSelectedIds(): ReadonlySet<string> {
    return this.selectedIds;
  }

  isSelectable(node: RowNode<TData>): boolean {
    if (!this.config) return false;
    return this.config.isRowSelectable ? this.config.isRowSelectable(node) : true;
  }

  syncNodes(allNodes: RowNode<TData>[]): void {
    const validIds = new Set<string>();
    for (const node of allNodes) {
      validIds.add(node.id);
      node.selected = this.selectedIds.has(node.id);
    }
    for (const id of [...this.selectedIds]) {
      if (!validIds.has(id)) {
        this.selectedIds.delete(id);
      }
    }
  }

  selectRow(node: RowNode<TData>, allNodes: RowNode<TData>[], selected?: boolean): boolean {
    if (!this.config || !this.isSelectable(node)) return false;

    const target = selected !== undefined ? selected : !this.selectedIds.has(node.id);
    const already = this.selectedIds.has(node.id);
    if (already === target) return false;

    if (this.config.mode === 'single') {
      this.selectedIds.clear();
      if (target) {
        this.selectedIds.add(node.id);
      }
    } else {
      if (target) {
        this.selectedIds.add(node.id);
      } else {
        this.selectedIds.delete(node.id);
      }
    }

    this.lastAnchorId = node.id;
    this.syncNodes(allNodes);
    return true;
  }

  selectRangeTo(
    targetNode: RowNode<TData>,
    displayedNodes: RowNode<TData>[],
    allNodes: RowNode<TData>[],
  ): boolean {
    if (!this.config || this.config.mode !== 'multiple') {
      return this.selectRow(targetNode, allNodes);
    }
    if (!this.lastAnchorId) {
      return this.selectRow(targetNode, allNodes, true);
    }

    const anchorIdx = displayedNodes.findIndex((n) => n.id === this.lastAnchorId);
    const targetIdx = displayedNodes.findIndex((n) => n.id === targetNode.id);
    if (anchorIdx === -1 || targetIdx === -1) {
      return this.selectRow(targetNode, allNodes, true);
    }

    const lo = Math.min(anchorIdx, targetIdx);
    const hi = Math.max(anchorIdx, targetIdx);
    let changed = false;

    for (let i = lo; i <= hi; i++) {
      const node = displayedNodes[i]!;
      if (this.isSelectable(node) && !this.selectedIds.has(node.id)) {
        this.selectedIds.add(node.id);
        changed = true;
      }
    }

    if (changed) {
      this.syncNodes(allNodes);
    }
    return changed;
  }

  selectAll(targetNodes: RowNode<TData>[], allNodes: RowNode<TData>[]): boolean {
    if (!this.config || this.config.mode !== 'multiple') return false;
    let changed = false;
    for (const node of targetNodes) {
      if (this.isSelectable(node) && !this.selectedIds.has(node.id)) {
        this.selectedIds.add(node.id);
        changed = true;
      }
    }
    if (changed) {
      this.syncNodes(allNodes);
    }
    return changed;
  }

  deselectNodes(targetNodes: RowNode<TData>[], allNodes: RowNode<TData>[]): boolean {
    if (!this.config) return false;
    let changed = false;
    for (const node of targetNodes) {
      if (this.selectedIds.delete(node.id)) {
        changed = true;
      }
    }
    if (changed) {
      this.syncNodes(allNodes);
    }
    return changed;
  }

  deselectAll(allNodes: RowNode<TData>[]): boolean {
    if (this.selectedIds.size === 0) return false;
    this.selectedIds.clear();
    this.lastAnchorId = null;
    this.syncNodes(allNodes);
    return true;
  }

  getHeaderCheckboxState(scopeNodes: RowNode<TData>[]): HeaderCheckboxState {
    const selectable = scopeNodes.filter((n) => this.isSelectable(n));
    if (selectable.length === 0) return 'unchecked';
    let selectedCount = 0;
    for (const node of selectable) {
      if (this.selectedIds.has(node.id)) selectedCount++;
    }
    if (selectedCount === 0) return 'unchecked';
    if (selectedCount === selectable.length) return 'checked';
    return 'indeterminate';
  }

  getSelectedNodes(allNodes: RowNode<TData>[]): RowNode<TData>[] {
    return allNodes.filter((n) => this.selectedIds.has(n.id));
  }
}
