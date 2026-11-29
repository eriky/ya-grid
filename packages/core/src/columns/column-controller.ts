import {
  type ColDef,
  type ColumnDefItem,
  type ColumnStateItem,
  type HeaderGroupMeta,
  isColGroupDef,
  type PinnedDirection,
  type ResolvedColDef,
  type ResponsivePinningConfig,
  type RowSelectionConfig,
} from '../api/types.js';

export const SELECTION_COL_ID = '__ya_selection__';
export const DETAIL_COL_ID = '__ya_detail__';

const DEFAULT_COL_WIDTH = 160;
const DEFAULT_MIN_WIDTH = 64;
const DEFAULT_MAX_WIDTH = 2000;
const SELECTION_COL_WIDTH = 44;
const DETAIL_COL_WIDTH = 40;

function humanizeField(field: string): string {
  if (!field) return '';
  return field
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_.-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export interface ColumnZones<TData> {
  left: ResolvedColDef<TData, unknown>[];
  center: ResolvedColDef<TData, unknown>[];
  right: ResolvedColDef<TData, unknown>[];
}

export interface HeaderGroupCellSpan {
  groupId: string | null;
  headerName: string;
  headerClass?: string | string[];
  width: number;
  colIds: string[];
}

export interface HeaderGroupRowZones {
  left: HeaderGroupCellSpan[];
  center: HeaderGroupCellSpan[];
  right: HeaderGroupCellSpan[];
}

export class ColumnController<TData = Record<string, unknown>> {
  private columns: ResolvedColDef<TData, unknown>[] = [];
  private manualWidths = new Set<string>();
  private viewportWidth = 0;
  private responsivePinning: Required<ResponsivePinningConfig> = {
    enabled: true,
    minCenterWidth: 220,
  };
  private pinningCollapsed = false;
  /**
   * Column changes made by the user or through the API (resize, pin, hide, move, applyState).
   * They are re-applied when column definitions are replaced, so passing a new columnDefs
   * array with the same columns does not reset the layout. Cleared by resetUserState().
   */
  private userOverrides = new Map<
    string,
    { width?: number; pinned?: PinnedDirection; hide?: boolean }
  >();
  private userOrder: string[] | null = null;

  /** Forget user column changes; the next setColumnDefs uses the definitions as written. */
  resetUserState(): void {
    this.userOverrides.clear();
    this.userOrder = null;
  }

  private setOverride(
    colId: string,
    patch: { width?: number; pinned?: PinnedDirection; hide?: boolean },
  ): void {
    this.userOverrides.set(colId, { ...this.userOverrides.get(colId), ...patch });
  }

  private recordUserOrder(): void {
    this.userOrder = this.columns.filter((c) => !this.isSystemColumn(c)).map((c) => c.colId);
  }

  private applyUserState(): void {
    for (const col of this.columns) {
      const o = this.userOverrides.get(col.colId);
      if (!o || this.isSystemColumn(col)) continue;
      if (o.pinned !== undefined) col.pinned = o.pinned;
      if (o.hide !== undefined) col.hide = o.hide;
      if (o.width !== undefined) {
        col.width = Math.round(Math.min(col.maxWidth, Math.max(col.minWidth, o.width)));
        this.manualWidths.add(col.colId);
      }
    }
    if (!this.userOrder) return;
    const rank = new Map(this.userOrder.map((id, i) => [id, i]));
    const system = this.columns.filter((c) => this.isSystemColumn(c));
    const data = this.columns.filter((c) => !this.isSystemColumn(c));
    const known = data.filter((c) => rank.has(c.colId));
    known.sort((a, b) => rank.get(a.colId)! - rank.get(b.colId)!);
    // Columns that are new since the order was recorded keep their definition position
    const ordered = [...known];
    data.forEach((col, defIdx) => {
      if (!rank.has(col.colId)) ordered.splice(Math.min(defIdx, ordered.length), 0, col);
    });
    this.columns = [...system, ...ordered];
  }

  setColumnDefs(
    columnDefs: ColumnDefItem<TData>[],
    defaultColDef?: Partial<ColDef<TData, any>>,
    selectionConfig?: RowSelectionConfig<TData> | null,
    masterDetail = false,
    columnTypes?: Record<string, Partial<ColDef<TData, any>>>,
  ): void {
    const usedIds = new Set<string>();
    const resolved: ResolvedColDef<TData, unknown>[] = [];

    if (selectionConfig?.checkboxes) {
      usedIds.add(SELECTION_COL_ID);
      resolved.push({
        colId: SELECTION_COL_ID,
        headerName: '',
        width: SELECTION_COL_WIDTH,
        minWidth: SELECTION_COL_WIDTH,
        maxWidth: SELECTION_COL_WIDTH,
        resizable: false,
        movable: false,
        sortable: false,
        pinned: 'left',
        hide: false,
        searchable: false,
        wrapText: false,
        autoHeight: false,
        headerGroupPath: [],
        align: 'center',
        isSelectionColumn: true,
      });
    }

    if (masterDetail) {
      usedIds.add(DETAIL_COL_ID);
      resolved.push({
        colId: DETAIL_COL_ID,
        headerName: '',
        width: DETAIL_COL_WIDTH,
        minWidth: DETAIL_COL_WIDTH,
        maxWidth: DETAIL_COL_WIDTH,
        resizable: false,
        movable: false,
        sortable: false,
        pinned: 'left',
        hide: false,
        searchable: false,
        wrapText: false,
        autoHeight: false,
        headerGroupPath: [],
        align: 'center',
        isDetailColumn: true,
      });
    }

    let leafIdx = 0;
    let groupCounter = 0;

    // `path` holds only the types currently being expanded (the ancestor chain), so a cycle
    // such as a -> b -> a stops, while a type listed again by a sibling is still applied in
    // its left-to-right position.
    const resolveTypeDefs = (
      typeSpec: string | string[] | undefined,
      path = new Set<string>(),
    ): Partial<ColDef<TData, any>> => {
      if (!typeSpec || !columnTypes) return {};
      const names = Array.isArray(typeSpec) ? typeSpec : [typeSpec];
      let acc: Partial<ColDef<TData, any>> = {};
      for (const name of names) {
        if (path.has(name)) continue;
        if (!Object.hasOwn(columnTypes, name)) continue;
        const preset = columnTypes[name];
        if (!preset) continue;
        path.add(name);
        if (preset.type) {
          acc = { ...acc, ...resolveTypeDefs(preset.type, path) };
        }
        path.delete(name);
        acc = { ...acc, ...preset };
      }
      return acc;
    };

    const visit = (items: ColumnDefItem<TData>[], groupPath: HeaderGroupMeta[]) => {
      for (const item of items) {
        if (isColGroupDef(item)) {
          const groupMeta: HeaderGroupMeta = {
            groupId: item.groupId ?? `group_${++groupCounter}`,
            headerName: item.headerName,
            headerClass: item.headerClass,
          };
          visit(item.children, [...groupPath, groupMeta]);
          continue;
        }

        const typeDef = resolveTypeDefs(item.type ?? defaultColDef?.type);
        const merged: ColDef<TData, any> = {
          ...defaultColDef,
          ...typeDef,
          ...item,
        };

        const baseId = merged.colId ?? merged.field ?? `col_${leafIdx}`;
        leafIdx++;
        let colId = baseId;
        let suffix = 1;
        while (usedIds.has(colId)) {
          colId = `${baseId}_${suffix++}`;
        }
        usedIds.add(colId);

        const minWidth = Math.max(36, merged.minWidth ?? DEFAULT_MIN_WIDTH);
        const maxWidth = Math.max(minWidth, merged.maxWidth ?? DEFAULT_MAX_WIDTH);
        const rawWidth = merged.width ?? DEFAULT_COL_WIDTH;
        const width = Math.min(maxWidth, Math.max(minWidth, rawWidth));

        resolved.push({
          ...merged,
          colId,
          headerName:
            merged.headerName !== undefined
              ? merged.headerName
              : merged.field
                ? humanizeField(merged.field)
                : colId,
          width,
          minWidth,
          maxWidth,
          resizable: merged.resizable ?? true,
          movable: merged.movable ?? true,
          sortable: merged.sortable ?? true,
          pinned: merged.pinned ?? null,
          hide: merged.hide ?? false,
          searchable: merged.searchable ?? true,
          wrapText: merged.wrapText ?? false,
          autoHeight: merged.autoHeight ?? false,
          headerGroupPath: groupPath,
        });
      }
    };

    visit(columnDefs, []);

    this.columns = resolved;
    this.manualWidths.clear();
    this.applyUserState();
    if (this.viewportWidth > 0) {
      this.applyFlexWidths(this.viewportWidth);
    }
    this.updatePinningCollapse();
  }

  /**
   * Configures automatic unpinning on narrow viewports. Returns true if the effective
   * collapsed state changed (requiring a zone re-render).
   */
  setResponsivePinning(config?: boolean | ResponsivePinningConfig): boolean {
    if (config === false) {
      this.responsivePinning = { enabled: false, minCenterWidth: 220 };
    } else if (config === true || config === undefined) {
      this.responsivePinning = { enabled: true, minCenterWidth: 220 };
    } else {
      this.responsivePinning = {
        enabled: config.enabled ?? true,
        minCenterWidth: Math.max(0, config.minCenterWidth ?? 220),
      };
    }
    return this.updatePinningCollapse();
  }

  isPinningCollapsed(): boolean {
    return this.pinningCollapsed;
  }

  /**
   * Re-evaluates whether pinned left/right zones should collapse into the center scroll zone
   * to keep at least `minCenterWidth` available. Returns true if the state changed.
   */
  updatePinningCollapse(): boolean {
    const next = this.computePinningCollapsed();
    if (next === this.pinningCollapsed) return false;
    this.pinningCollapsed = next;
    return true;
  }

  private computePinningCollapsed(): boolean {
    if (!this.responsivePinning.enabled || this.viewportWidth <= 0) return false;
    let pinnedWidth = 0;
    let hasCenter = false;
    for (const col of this.columns) {
      if (col.hide) continue;
      if (col.pinned === 'left' || col.pinned === 'right') {
        pinnedWidth += col.width;
      } else {
        hasCenter = true;
      }
    }
    if (pinnedWidth === 0 || !hasCenter) return false;
    return this.viewportWidth - pinnedWidth < this.responsivePinning.minCenterWidth;
  }

  private isSystemColumn(col: ResolvedColDef<TData, unknown>): boolean {
    return Boolean(col.isSelectionColumn || col.isDetailColumn);
  }

  getAllColumns(): ResolvedColDef<TData, unknown>[] {
    return this.columns;
  }

  /** All columns (hidden ones included) in on-screen order: left-pinned, center, right-pinned. */
  getAllColumnsInDisplayOrder(): ResolvedColDef<TData, unknown>[] {
    const left = this.columns.filter((c) => c.pinned === 'left');
    const center = this.columns.filter((c) => c.pinned !== 'left' && c.pinned !== 'right');
    const right = this.columns.filter((c) => c.pinned === 'right');
    return [...left, ...center, ...right];
  }

  getDataColumns(): ResolvedColDef<TData, unknown>[] {
    return this.columns.filter((c) => !this.isSystemColumn(c));
  }

  getVisibleColumns(): ResolvedColDef<TData, unknown>[] {
    return this.columns.filter((c) => !c.hide);
  }

  hasAutoHeightColumns(): boolean {
    return this.columns.some((c) => !c.hide && c.autoHeight);
  }

  getColumn(colId: string): ResolvedColDef<TData, unknown> | undefined {
    return this.columns.find((c) => c.colId === colId);
  }

  getDisplayedColumnsByZone(): ColumnZones<TData> {
    const left: ResolvedColDef<TData, unknown>[] = [];
    const center: ResolvedColDef<TData, unknown>[] = [];
    const right: ResolvedColDef<TData, unknown>[] = [];

    for (const col of this.columns) {
      if (col.hide) continue;
      if (col.pinned === 'left') {
        left.push(col);
      } else if (col.pinned === 'right') {
        right.push(col);
      } else {
        center.push(col);
      }
    }

    if (this.pinningCollapsed) {
      return { left: [], center: [...left, ...center, ...right], right: [] };
    }

    return { left, center, right };
  }

  getDisplayedColumnsFlat(): ResolvedColDef<TData, unknown>[] {
    const { left, center, right } = this.getDisplayedColumnsByZone();
    return [...left, ...center, ...right];
  }

  getHeaderGroupDepth(): number {
    let maxDepth = 0;
    for (const col of this.getVisibleColumns()) {
      if (col.headerGroupPath.length > maxDepth) {
        maxDepth = col.headerGroupPath.length;
      }
    }
    return maxDepth;
  }

  getHeaderGroupRows(): HeaderGroupRowZones[] {
    const depth = this.getHeaderGroupDepth();
    if (depth === 0) return [];

    const zones = this.getDisplayedColumnsByZone();

    const buildZoneLevel = (
      cols: ResolvedColDef<TData, unknown>[],
      level: number,
    ): HeaderGroupCellSpan[] => {
      const spans: HeaderGroupCellSpan[] = [];
      for (const col of cols) {
        const meta = col.headerGroupPath[level];
        const groupId = meta?.groupId ?? null;
        const prev = spans[spans.length - 1];
        if (prev && prev.groupId === groupId && groupId !== null) {
          prev.width += col.width;
          prev.colIds.push(col.colId);
        } else if (prev && prev.groupId === null && groupId === null) {
          prev.width += col.width;
          prev.colIds.push(col.colId);
        } else {
          spans.push({
            groupId,
            headerName: meta?.headerName ?? '',
            headerClass: meta?.headerClass,
            width: col.width,
            colIds: [col.colId],
          });
        }
      }
      return spans;
    };

    const rows: HeaderGroupRowZones[] = [];
    for (let level = 0; level < depth; level++) {
      rows.push({
        left: buildZoneLevel(zones.left, level),
        center: buildZoneLevel(zones.center, level),
        right: buildZoneLevel(zones.right, level),
      });
    }
    return rows;
  }

  setViewportWidth(width: number): { widthsChanged: boolean; zonesChanged: boolean } {
    if (width <= 0 || Math.abs(width - this.viewportWidth) < 1) {
      return { widthsChanged: false, zonesChanged: false };
    }
    this.viewportWidth = width;
    const widthsChanged = this.applyFlexWidths(width);
    const zonesChanged = this.updatePinningCollapse();
    return { widthsChanged, zonesChanged };
  }

  applyFlexWidths(availableWidth: number): boolean {
    const visible = this.getVisibleColumns();
    const flexCols = visible.filter((c) => (c.flex ?? 0) > 0 && !this.manualWidths.has(c.colId));
    if (flexCols.length === 0 || availableWidth <= 0) {
      return false;
    }

    const fixedWidth = visible
      .filter((c) => !flexCols.includes(c))
      .reduce((sum, c) => sum + c.width, 0);

    const remaining = Math.max(0, availableWidth - fixedWidth);
    const totalFlex = flexCols.reduce((sum, c) => sum + (c.flex ?? 0), 0);
    if (totalFlex <= 0) return false;

    let changed = false;
    for (const col of flexCols) {
      const share = Math.floor((remaining * (col.flex ?? 1)) / totalFlex);
      const clamped = Math.min(col.maxWidth, Math.max(col.minWidth, share));
      if (col.width !== clamped) {
        col.width = clamped;
        changed = true;
      }
    }
    return changed;
  }

  setColumnWidth(colId: string, requestedWidth: number): number | null {
    const col = this.getColumn(colId);
    if (!col?.resizable) return null;
    const clamped = Math.round(Math.min(col.maxWidth, Math.max(col.minWidth, requestedWidth)));
    col.width = clamped;
    this.manualWidths.add(colId);
    this.setOverride(colId, { width: clamped });
    return clamped;
  }

  setColumnPinned(colId: string, pinned: PinnedDirection): boolean {
    const col = this.getColumn(colId);
    if (!col || this.isSystemColumn(col) || col.pinned === pinned) return false;
    col.pinned = pinned;
    this.setOverride(colId, { pinned });
    this.updatePinningCollapse();
    return true;
  }

  setColumnVisible(colId: string, visible: boolean): boolean {
    const col = this.getColumn(colId);
    if (!col || this.isSystemColumn(col)) return false;
    const nextHide = !visible;
    if (col.hide === nextHide) return false;
    col.hide = nextHide;
    this.setOverride(colId, { hide: nextHide });
    if (this.viewportWidth > 0) {
      this.applyFlexWidths(this.viewportWidth);
    }
    this.updatePinningCollapse();
    return true;
  }

  moveColumn(colId: string, toDisplayedIndex: number, targetPinned?: PinnedDirection): boolean {
    const col = this.getColumn(colId);
    if (!col?.movable || this.isSystemColumn(col)) return false;

    const currentIdx = this.columns.indexOf(col);
    if (currentIdx === -1) return false;

    if (targetPinned !== undefined) {
      col.pinned = targetPinned;
      this.setOverride(colId, { pinned: targetPinned });
    }

    const flatWithout = this.getDisplayedColumnsFlat().filter((c) => c.colId !== colId);
    let minIndex = 0;
    while (minIndex < flatWithout.length && this.isSystemColumn(flatWithout[minIndex]!)) {
      minIndex++;
    }
    const clampedIndex = Math.max(minIndex, Math.min(flatWithout.length, toDisplayedIndex));

    const targetCol = flatWithout[clampedIndex];
    this.columns.splice(currentIdx, 1);

    if (targetCol) {
      const insertIdx = this.columns.indexOf(targetCol);
      this.columns.splice(insertIdx, 0, col);
    } else {
      this.columns.push(col);
    }

    this.recordUserOrder();
    this.updatePinningCollapse();
    return true;
  }

  sizeColumnsToFit(availableWidth: number): boolean {
    if (availableWidth <= 0) return false;
    const visible = this.getVisibleColumns();
    const resizableCols = visible.filter((c) => !this.isSystemColumn(c));
    if (resizableCols.length === 0) return false;

    const fixedWidth = visible
      .filter((c) => this.isSystemColumn(c))
      .reduce((sum, c) => sum + c.width, 0);

    const targetSpace = Math.max(0, availableWidth - fixedWidth);
    const currentTotal = resizableCols.reduce((sum, c) => sum + c.width, 0);
    if (currentTotal <= 0) return false;

    let allocated = 0;
    resizableCols.forEach((col, index) => {
      const isLast = index === resizableCols.length - 1;
      const ideal = isLast
        ? targetSpace - allocated
        : Math.round((col.width / currentTotal) * targetSpace);
      const clamped = Math.min(col.maxWidth, Math.max(col.minWidth, ideal));
      col.width = clamped;
      allocated += clamped;
      this.manualWidths.add(col.colId);
      this.setOverride(col.colId, { width: clamped });
    });

    this.updatePinningCollapse();
    return true;
  }

  getColumnState(): ColumnStateItem[] {
    return this.columns
      .filter((c) => !this.isSystemColumn(c))
      .map((c) => ({
        colId: c.colId,
        width: c.width,
        pinned: c.pinned,
        hide: c.hide,
      }));
  }

  applyColumnState(state: ColumnStateItem[]): boolean {
    if (!Array.isArray(state) || state.length === 0) return false;
    const systemCols = this.columns.filter((c) => this.isSystemColumn(c));
    const byId = new Map<string, ResolvedColDef<TData, unknown>>();
    for (const col of this.columns) {
      if (!this.isSystemColumn(col)) byId.set(col.colId, col);
    }

    const ordered: ResolvedColDef<TData, unknown>[] = [...systemCols];
    const seen = new Set<string>();
    for (const item of state) {
      const col = byId.get(item.colId);
      if (!col || seen.has(item.colId)) continue;
      seen.add(item.colId);
      col.pinned = item.pinned ?? null;
      col.hide = Boolean(item.hide);
      this.setOverride(col.colId, { pinned: col.pinned, hide: col.hide });
      if (typeof item.width === 'number' && Number.isFinite(item.width)) {
        col.width = Math.round(Math.min(col.maxWidth, Math.max(col.minWidth, item.width)));
        this.manualWidths.add(col.colId);
        this.setOverride(col.colId, { width: col.width });
      }
      ordered.push(col);
    }

    for (const col of this.columns) {
      if (!this.isSystemColumn(col) && !seen.has(col.colId)) {
        ordered.push(col);
      }
    }

    this.columns = ordered;
    this.recordUserOrder();
    this.updatePinningCollapse();
    return true;
  }
}
