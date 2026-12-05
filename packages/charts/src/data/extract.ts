import {
  filterRowNodes,
  type GridApi,
  getFormattedCellValue,
  getRawCellValue,
  matchesColumnFilter,
  type ResolvedColDef,
  type RowNode,
} from '@stramien/core';
import { formatChartValue } from '../scales/nice-scale.js';
import type {
  ChartAggFunc,
  ChartColumnMeta,
  ChartDatum,
  ChartLocaleText,
  ChartOptions,
  ChartSeriesDef,
  ChartType,
} from '../types.js';

export interface ExtractedSeries<TData = Record<string, unknown>> {
  id: string;
  label: string;
  colorIndex: number;
  colorOverride?: string;
  formatter: (value: number) => string;
  datums: Array<ChartDatum<TData> | null>;
}

export interface ExtractedScatterPoint<TData = Record<string, unknown>> {
  seriesId: string;
  seriesLabel: string;
  colorIndex: number;
  colorOverride?: string;
  category: string;
  rawCategory: unknown;
  x: number;
  y: number;
  size?: number;
  formattedX: string;
  formattedY: string;
  formattedSize?: string;
  datum: ChartDatum<TData>;
}

export interface ExtractedChartModel<TData = Record<string, unknown>> {
  type: ChartType;
  stacked: boolean;
  categories: string[];
  rawCategories: unknown[];
  categoryColId?: string;
  categoryHeaderName?: string;
  series: ExtractedSeries<TData>[];
  scatterPoints: ExtractedScatterPoint<TData>[];
  scatterXLabel?: string;
  scatterYLabel?: string;
  scatterSizeLabel?: string;
  scatterXFormatter: (value: number) => string;
  scatterYFormatter: (value: number) => string;
  activeCategories: Set<string>;
  hasFilterSelection: boolean;
  totalValue: number;
  isEmpty: boolean;
}

const MAX_UNAGGREGATED_POINTS = 1200;

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean' || value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function resolveProperty(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  const record = obj as Record<string, unknown>;
  if (path in record) return record[path];
  if (!path.includes('.')) return undefined;
  let cur: unknown = obj;
  for (const part of path.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function formatFieldTitle(field: string): string {
  const leaf = field.split('.').pop() ?? field;
  return leaf
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

function isNumericMeta<TData>(col: ChartColumnMeta<TData>, nodes: RowNode<TData>[]): boolean {
  if (col.dataType === 'number') return true;
  if (col.dataType === 'text' || col.dataType === 'date' || col.dataType === 'boolean') {
    return false;
  }
  let numeric = 0;
  let seen = 0;
  for (let i = 0; i < Math.min(nodes.length, 40); i++) {
    const raw = col.nodeToRaw(nodes[i]!);
    if (raw === null || raw === undefined || raw === '') continue;
    seen++;
    if (toFiniteNumber(raw) !== null) numeric++;
  }
  return seen > 0 && numeric / seen >= 0.8;
}

function buildGridColumnMetas<TData>(api: GridApi<TData>): ChartColumnMeta<TData>[] {
  return api
    .getColumns()
    .filter((c) => !c.isSelectionColumn && !c.isDetailColumn)
    .map((colDef) => ({
      colId: colDef.colId,
      headerName: colDef.headerName || formatFieldTitle(colDef.colId),
      dataType: colDef.dataType,
      colDef,
      nodeToRaw: (node) => getRawCellValue(node, colDef, api),
      nodeToFormatted: (node, raw) => getFormattedCellValue(node, colDef, raw, api),
    }));
}

function buildPlainColumnMetas<TData>(rows: TData[]): ChartColumnMeta<TData>[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const row = rows[i];
    if (!row || typeof row !== 'object') continue;
    for (const key of Object.keys(row as Record<string, unknown>)) {
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }
  return keys.map((key) => {
    let dataType: ChartColumnMeta<TData>['dataType'];
    for (const row of rows.slice(0, 25)) {
      const val = resolveProperty(row, key);
      if (val === null || val === undefined || val === '') continue;
      if (typeof val === 'number') dataType = 'number';
      else if (val instanceof Date) dataType = 'date';
      else if (typeof val === 'boolean') dataType = 'boolean';
      else dataType = 'text';
      break;
    }
    return {
      colId: key,
      headerName: formatFieldTitle(key),
      dataType,
      nodeToRaw: (node) => resolveProperty(node.data, key),
      nodeToFormatted: (_node, raw) => {
        if (raw === null || raw === undefined) return '';
        if (raw instanceof Date) return raw.toISOString().slice(0, 10);
        return String(raw);
      },
    };
  });
}

function makeSyntheticNodes<TData>(rows: TData[]): RowNode<TData>[] {
  return rows.map((data, idx) => ({
    id: String(idx),
    data,
    sourceIndex: idx,
    rowIndex: idx,
    selected: false,
  }));
}

function makeFormatter<TData>(
  col: ChartColumnMeta<TData> | undefined,
  api: GridApi<TData> | undefined,
  seriesFormatter?: (value: number) => string,
): (value: number) => string {
  if (seriesFormatter) return seriesFormatter;
  if (col?.colDef?.valueFormatter && api) {
    const vf = col.colDef.valueFormatter;
    const colDef = col.colDef;
    const dummyNode: RowNode<TData> = {
      id: '__st_chart_fmt__',
      data: {} as TData,
      sourceIndex: -1,
      rowIndex: -1,
      selected: false,
    };
    return (value: number) => {
      try {
        const out = vf({
          value,
          data: dummyNode.data,
          node: dummyNode,
          colDef,
          api,
        });
        if (typeof out === 'string' && out.length > 0) return out;
      } catch {
        // Column valueFormatter may read row fields; fall back to standard number formatting
      }
      return formatChartValue(value);
    };
  }
  return formatChartValue;
}

function aggregateValues(values: number[], agg: ChartAggFunc, rowCount: number): number {
  if (agg === 'count') return rowCount;
  if (values.length === 0) return 0;
  switch (agg) {
    case 'avg': {
      let total = 0;
      for (const v of values) total += v;
      return total / values.length;
    }
    case 'min': {
      let min = values[0]!;
      for (let i = 1; i < values.length; i++) if (values[i]! < min) min = values[i]!;
      return min;
    }
    case 'max': {
      let max = values[0]!;
      for (let i = 1; i < values.length; i++) if (values[i]! > max) max = values[i]!;
      return max;
    }
    default: {
      let sum = 0;
      for (const v of values) sum += v;
      return sum;
    }
  }
}

/** A date value (`Date`, timestamp, or a string `Date.parse` reads) as a time, else `null`. */
function toTimeValue(raw: unknown): number | null {
  if (raw instanceof Date) {
    const t = raw.getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw === 'string' && raw.trim()) {
    const t = Date.parse(raw);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

function downsampleIndices(length: number, maxPoints: number): number[] {
  if (length <= maxPoints) {
    return Array.from({ length }, (_, i) => i);
  }
  const indices: number[] = [];
  const step = (length - 1) / (maxPoints - 1);
  let last = -1;
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.round(i * step);
    if (idx !== last && idx < length) {
      indices.push(idx);
      last = idx;
    }
  }
  return indices;
}

function downsampleMinMaxIndices(values: Array<number | null>, maxPoints: number): number[] {
  const n = values.length;
  if (n <= maxPoints) return Array.from({ length: n }, (_, i) => i);
  const buckets = Math.max(2, Math.floor(maxPoints / 2));
  const bucketSize = n / buckets;
  const out = new Set<number>([0, n - 1]);
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor(b * bucketSize);
    const end = Math.min(n, Math.floor((b + 1) * bucketSize));
    let minIdx = -1;
    let maxIdx = -1;
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = start; i < end; i++) {
      const v = values[i];
      if (v === null || v === undefined) continue;
      if (v < minVal) {
        minVal = v;
        minIdx = i;
      }
      if (v > maxVal) {
        maxVal = v;
        maxIdx = i;
      }
    }
    if (minIdx >= 0) out.add(minIdx);
    if (maxIdx >= 0) out.add(maxIdx);
  }
  return [...out].sort((a, b) => a - b);
}

function resolveFieldMeta<TData>(
  fieldOrId: string | undefined,
  metas: ChartColumnMeta<TData>[],
): ChartColumnMeta<TData> | undefined {
  if (!fieldOrId) return undefined;
  const direct = metas.find((m) => m.colId === fieldOrId);
  if (direct) return direct;
  const byField = metas.find((m) => m.colDef?.field === fieldOrId);
  if (byField) return byField;
  return {
    colId: fieldOrId,
    headerName: formatFieldTitle(fieldOrId),
    nodeToRaw: (node) => resolveProperty(node.data, fieldOrId),
    nodeToFormatted: (_node, raw) => (raw == null ? '' : String(raw)),
  };
}

function pickDefaultCategory<TData>(
  metas: ChartColumnMeta<TData>[],
  nodes: RowNode<TData>[],
  excludeIds: Set<string>,
  api: GridApi<TData> | undefined,
): ChartColumnMeta<TData> | undefined {
  const visible = metas.filter((m) => !m.colDef?.hide && !excludeIds.has(m.colId));
  // Prefer active row-group / tree column when available
  if (api) {
    const groupIds = api.getRowGroupColumns();
    for (const gid of groupIds) {
      const match = metas.find((m) => m.colId === gid && !excludeIds.has(m.colId));
      if (match) return match;
    }
  }
  const nonNumeric = visible.find((m) => !isNumericMeta(m, nodes) && m.dataType !== 'boolean');
  if (nonNumeric) return nonNumeric;
  return visible[0] ?? metas.find((m) => !excludeIds.has(m.colId));
}

function resolveNormalizedSeries<TData>(
  options: ChartOptions<TData>,
  metas: ChartColumnMeta<TData>[],
  nodes: RowNode<TData>[],
  rangeColIds: string[] | null,
  categoryId: string | undefined,
): ChartSeriesDef<TData>[] {
  if (options.values && options.values.length > 0) {
    return options.values.map((v) => (typeof v === 'string' ? { field: v } : v));
  }
  const candidateIds = rangeColIds ?? metas.filter((m) => !m.colDef?.hide).map((m) => m.colId);
  const numericMetas = candidateIds
    .map((id) => metas.find((m) => m.colId === id))
    .filter((m): m is ChartColumnMeta<TData> => Boolean(m && m.colId !== categoryId))
    .filter((m) => isNumericMeta(m, nodes));

  if (numericMetas.length > 0) {
    const nonId = numericMetas.filter((m) => !/^(id|_id)$/i.test(m.colId));
    const preferred = nonId.length > 0 ? nonId : numericMetas;
    return preferred.slice(0, 6).map((m) => ({
      field: m.colId,
      label: m.headerName,
    }));
  }
  return [];
}

function resolveCategoryAndSeriesFromRange<TData>(
  options: ChartOptions<TData>,
  metas: ChartColumnMeta<TData>[],
  nodes: RowNode<TData>[],
  rangeColIds: string[],
  api: GridApi<TData>,
): { categoryMeta: ChartColumnMeta<TData> | undefined; seriesDefs: ChartSeriesDef<TData>[] } {
  const rangeMetas = rangeColIds
    .map((id) => metas.find((m) => m.colId === id))
    .filter((m): m is ChartColumnMeta<TData> => Boolean(m));

  const nonNumeric = rangeMetas.filter((m) => !isNumericMeta(m, nodes));
  const numeric = rangeMetas.filter((m) => isNumericMeta(m, nodes));

  let categoryMeta = options.category ? resolveFieldMeta(options.category, metas) : nonNumeric[0];
  if (!categoryMeta) {
    const exclude = new Set(numeric.map((m) => m.colId));
    categoryMeta = pickDefaultCategory(metas, nodes, exclude, api);
  }

  const seriesDefs =
    options.values && options.values.length > 0
      ? options.values.map((v) => (typeof v === 'string' ? { field: v } : v))
      : numeric
          .filter((m) => m.colId !== categoryMeta?.colId)
          .slice(0, 6)
          .map((m) => ({ field: m.colId, label: m.headerName }));

  return { categoryMeta, seriesDefs };
}

function getCategoryDisplay<TData>(
  node: RowNode<TData>,
  index: number,
  categoryMeta: ChartColumnMeta<TData> | undefined,
): { label: string; raw: unknown } {
  if (node.isGroupRow && node.treeGroupKey && !categoryMeta) {
    return { label: node.treeGroupKey, raw: node.treeGroupKey };
  }
  if (!categoryMeta) {
    const fallback = String(index + 1);
    return { label: fallback, raw: fallback };
  }
  const raw = categoryMeta.nodeToRaw(node);
  const formatted = categoryMeta.nodeToFormatted(node, raw).trim();
  const label = formatted || (node.isGroupRow && node.treeGroupKey ? node.treeGroupKey : '—');
  return { label, raw };
}

export function extractChartModel<TData = Record<string, unknown>>(
  options: ChartOptions<TData>,
  locale: ChartLocaleText,
): ExtractedChartModel<TData> {
  const type: ChartType = options.type ?? 'column';
  const stacked = Boolean(
    options.stacked && (type === 'column' || type === 'bar' || type === 'area'),
  );
  const api = options.api;
  const scope = options.scope ?? 'filtered';

  const emptyModel = (catMeta?: ChartColumnMeta<TData>): ExtractedChartModel<TData> => ({
    type,
    stacked,
    categories: [],
    rawCategories: [],
    categoryColId: catMeta?.colId,
    categoryHeaderName: catMeta?.headerName,
    series: [],
    scatterPoints: [],
    scatterXFormatter: formatChartValue,
    scatterYFormatter: formatChartValue,
    activeCategories: new Set(),
    hasFilterSelection: false,
    totalValue: 0,
    isEmpty: true,
  });

  if (!api) {
    const plainRows = options.data ?? [];
    if (plainRows.length === 0) return emptyModel();
    const metas = buildPlainColumnMetas(plainRows);
    const nodes = makeSyntheticNodes(plainRows);
    return extractFromNodes(
      options,
      locale,
      undefined,
      metas,
      nodes,
      null,
      new Set(),
      false,
      type,
      stacked,
    );
  }

  const metas = buildGridColumnMetas(api);
  const allCols = api.getColumns();
  let nodes: RowNode<TData>[] = [];
  let rangeColIds: string[] | null = null;
  const activeCategories = new Set<string>();
  let hasFilterSelection = false;

  if (scope === 'cellRange') {
    const range = api.getCellRange();
    if (range && range.colIds.length > 0) {
      const displayed = api.getDisplayedRows();
      const slice = displayed.slice(range.startRowIndex, range.endRowIndex + 1);
      const dataOnly = slice.filter((n) => !n.isGroupRow);
      nodes = dataOnly.length > 0 ? dataOnly : slice;
      rangeColIds = range.colIds.filter((id) => metas.some((m) => m.colId === id));
    }
  } else if (scope === 'selected') {
    nodes = api.getSelectedNodes().filter((n) => !n.isGroupRow);
  } else if (scope === 'displayed') {
    const displayed = api.getDisplayedRows();
    const dataOnly = displayed.filter((n) => !n.isGroupRow);
    nodes = dataOnly.length > 0 ? dataOnly : displayed;
  } else if (scope === 'all') {
    nodes = api.getAllRows().filter((n) => !n.isGroupRow);
  } else {
    // 'filtered' (default) — preserve sibling categories when cross-filtering on categoryColId
    const filterModel = api.getFilterModel();
    const explicitCatMeta = options.category
      ? resolveFieldMeta(options.category, metas)
      : undefined;
    const catColId =
      explicitCatMeta?.colId ?? pickDefaultCategory(metas, api.getAllRows(), new Set(), api)?.colId;

    const catFilter = catColId ? filterModel[catColId] : undefined;
    if (options.clickAction === 'filter' && catColId && catFilter) {
      hasFilterSelection = true;
      const restModel = { ...filterModel };
      delete restModel[catColId];
      const baseNodes = api.getAllRows().filter((n) => !n.isGroupRow);
      nodes = filterRowNodes(
        baseNodes,
        allCols as ResolvedColDef<TData, unknown>[],
        restModel,
        api.getQuickFilter(),
        api,
      );
      const catColDef = allCols.find((c) => c.colId === catColId);
      const catMeta = metas.find((m) => m.colId === catColId);
      if (catColDef && catMeta) {
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i]!;
          if (matchesColumnFilter(node, catColDef, catFilter, api)) {
            activeCategories.add(getCategoryDisplay(node, i, catMeta).label);
          }
        }
      }
    } else {
      const filtered = api.getFilteredRows();
      nodes = filtered.length > 0 ? filtered : api.getDisplayedRows().filter((n) => !n.isGroupRow);
    }
  }

  if (nodes.length === 0) return emptyModel();
  return extractFromNodes(
    options,
    locale,
    api,
    metas,
    nodes,
    rangeColIds,
    activeCategories,
    hasFilterSelection,
    type,
    stacked,
  );
}

function extractFromNodes<TData>(
  options: ChartOptions<TData>,
  locale: ChartLocaleText,
  api: GridApi<TData> | undefined,
  metas: ChartColumnMeta<TData>[],
  nodes: RowNode<TData>[],
  rangeColIds: string[] | null,
  activeCategories: Set<string>,
  hasFilterSelection: boolean,
  type: ChartType,
  stacked: boolean,
): ExtractedChartModel<TData> {
  let categoryMeta: ChartColumnMeta<TData> | undefined;
  let seriesDefs: ChartSeriesDef<TData>[];

  if (rangeColIds && rangeColIds.length > 0 && api) {
    const resolved = resolveCategoryAndSeriesFromRange(options, metas, nodes, rangeColIds, api);
    categoryMeta = resolved.categoryMeta;
    seriesDefs = resolved.seriesDefs;
  } else {
    categoryMeta = options.category ? resolveFieldMeta(options.category, metas) : undefined;
    const tentativeSeries = resolveNormalizedSeries(
      options,
      metas,
      nodes,
      null,
      categoryMeta?.colId,
    );
    if (!categoryMeta) {
      const exclude = new Set(tentativeSeries.map((s) => s.field));
      categoryMeta = pickDefaultCategory(metas, nodes, exclude, api);
    }
    seriesDefs =
      tentativeSeries.length > 0
        ? tentativeSeries
        : resolveNormalizedSeries(options, metas, nodes, null, categoryMeta?.colId);
  }

  if (type === 'scatter') {
    return extractScatterModel(
      options,
      api,
      metas,
      nodes,
      rangeColIds,
      categoryMeta,
      seriesDefs,
      activeCategories,
      hasFilterSelection,
      stacked,
    );
  }

  if (seriesDefs.length === 0) {
    return {
      type,
      stacked,
      categories: [],
      rawCategories: [],
      categoryColId: categoryMeta?.colId,
      categoryHeaderName: categoryMeta?.headerName,
      series: [],
      scatterPoints: [],
      scatterXFormatter: formatChartValue,
      scatterYFormatter: formatChartValue,
      activeCategories,
      hasFilterSelection,
      totalValue: 0,
      isEmpty: true,
    };
  }

  const seriesMetas = seriesDefs.map((def) => {
    const meta = resolveFieldMeta(def.field, metas);
    return {
      def,
      meta,
      label: def.label ?? meta?.headerName ?? formatFieldTitle(def.field),
      formatter: makeFormatter(meta, api, def.valueFormatter),
    };
  });

  // Group rows by category key
  interface Bucket {
    label: string;
    raw: unknown;
    rows: TData[];
    rowIds: string[];
    perSeriesNums: number[][];
  }

  const buckets: Bucket[] = [];
  const bucketMap = new Map<string, Bucket>();
  let hasDuplicateCategory = false;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    const { label, raw } = getCategoryDisplay(node, i, categoryMeta);
    let bucket = bucketMap.get(label);
    if (!bucket) {
      bucket = {
        label,
        raw,
        rows: [],
        rowIds: [],
        perSeriesNums: seriesMetas.map(() => []),
      };
      bucketMap.set(label, bucket);
      buckets.push(bucket);
    } else {
      hasDuplicateCategory = true;
    }
    bucket.rows.push(node.data);
    if (api) bucket.rowIds.push(node.id);

    for (let s = 0; s < seriesMetas.length; s++) {
      const sm = seriesMetas[s]!;
      const rawVal = sm.def.valueGetter ? sm.def.valueGetter(node.data) : sm.meta?.nodeToRaw(node);
      const n = toFiniteNumber(rawVal);
      if (n !== null) bucket.perSeriesNums[s]!.push(n);
    }
  }

  // Sort chronological dates when the category column is a date
  if (categoryMeta?.dataType === 'date' && buckets.length > 1) {
    const times = new Map(buckets.map((b) => [b, toTimeValue(b.raw)]));
    buckets.sort((a, b) => {
      const ta = times.get(a) ?? null;
      const tb = times.get(b) ?? null;
      if (ta !== null && tb !== null) return ta - tb;
      // Values that are not a date go after the dates, in the order of their text
      if (ta !== null) return -1;
      if (tb !== null) return 1;
      return String(a.raw ?? a.label).localeCompare(String(b.raw ?? b.label));
    });
  }

  const effectiveSeries =
    type === 'pie' || type === 'donut' ? seriesMetas.slice(0, 1) : seriesMetas;

  // Pie / Donut slice bucketing (top N + Other)
  if ((type === 'pie' || type === 'donut') && effectiveSeries.length === 1) {
    const sm = effectiveSeries[0]!;
    const colAgg =
      typeof sm.meta?.colDef?.aggFunc === 'string' ? sm.meta.colDef.aggFunc : undefined;
    const agg: ChartAggFunc =
      sm.def.aggFunc ?? options.aggFunc ?? colAgg ?? (hasDuplicateCategory ? 'sum' : 'none');

    const slices = buckets
      .map((b) => {
        const nums = b.perSeriesNums[0]!;
        const value = agg === 'none' ? (nums[0] ?? 0) : aggregateValues(nums, agg, b.rows.length);
        return {
          label: b.label,
          raw: b.raw,
          value: Math.max(0, value),
          rows: b.rows,
          rowIds: b.rowIds,
        };
      })
      .filter((s) => Number.isFinite(s.value) && s.value > 0)
      .sort((a, b) => b.value - a.value);

    const maxSlices = Math.max(2, options.maxSlices ?? 8);
    let finalSlices = slices;
    if (slices.length > maxSlices) {
      const head = slices.slice(0, maxSlices - 1);
      const tail = slices.slice(maxSlices - 1);
      const otherValue = tail.reduce((acc, s) => acc + s.value, 0);
      const otherRows = tail.flatMap((s) => s.rows);
      const otherRowIds = tail.flatMap((s) => s.rowIds);
      finalSlices = [
        ...head,
        {
          label: locale.chartOther,
          raw: locale.chartOther,
          value: otherValue,
          rows: otherRows,
          rowIds: otherRowIds,
        },
      ];
    }

    const totalValue = finalSlices.reduce((acc, s) => acc + s.value, 0);
    if (totalValue <= 0 || finalSlices.length === 0) {
      return {
        type,
        stacked,
        categories: [],
        rawCategories: [],
        categoryColId: categoryMeta?.colId,
        categoryHeaderName: categoryMeta?.headerName,
        series: [],
        scatterPoints: [],
        scatterXFormatter: formatChartValue,
        scatterYFormatter: formatChartValue,
        activeCategories,
        hasFilterSelection,
        totalValue: 0,
        isEmpty: true,
      };
    }

    const datums: ChartDatum<TData>[] = finalSlices.map((s) => ({
      seriesId: sm.def.field,
      seriesLabel: sm.label,
      category: s.label,
      rawCategory: s.raw,
      value: s.value,
      formattedValue: sm.formatter(s.value),
      percentage: (s.value / totalValue) * 100,
      rows: s.rows,
      rowIds: s.rowIds,
    }));

    return {
      type,
      stacked: false,
      categories: finalSlices.map((s) => s.label),
      rawCategories: finalSlices.map((s) => s.raw),
      categoryColId: categoryMeta?.colId,
      categoryHeaderName: categoryMeta?.headerName,
      series: [
        {
          id: sm.def.field,
          label: sm.label,
          colorIndex: 0,
          colorOverride: sm.def.color,
          formatter: sm.formatter,
          datums,
        },
      ],
      scatterPoints: [],
      scatterXFormatter: formatChartValue,
      scatterYFormatter: formatChartValue,
      activeCategories,
      hasFilterSelection,
      totalValue,
      isEmpty: false,
    };
  }

  // Categorical bar / column / line / area
  const seriesModels: ExtractedSeries<TData>[] = effectiveSeries.map((sm, sIdx) => {
    const colAgg =
      typeof sm.meta?.colDef?.aggFunc === 'string' ? sm.meta.colDef.aggFunc : undefined;
    const agg: ChartAggFunc =
      sm.def.aggFunc ?? options.aggFunc ?? colAgg ?? (hasDuplicateCategory ? 'sum' : 'none');

    const datums: Array<ChartDatum<TData> | null> = buckets.map((b) => {
      const nums = b.perSeriesNums[sIdx]!;
      if (agg !== 'count' && nums.length === 0) return null;
      const val = agg === 'none' ? nums[0]! : aggregateValues(nums, agg, b.rows.length);
      if (!Number.isFinite(val)) return null;
      return {
        seriesId: sm.def.field,
        seriesLabel: sm.label,
        category: b.label,
        rawCategory: b.raw,
        value: val,
        formattedValue: sm.formatter(val),
        rows: b.rows,
        rowIds: b.rowIds,
      };
    });

    return {
      id: sm.def.field,
      label: sm.label,
      colorIndex: sIdx,
      colorOverride: sm.def.color,
      formatter: sm.formatter,
      datums,
    };
  });

  // Downsample huge unaggregated line/area series while preserving extrema
  let categories = buckets.map((b) => b.label);
  let rawCategories = buckets.map((b) => b.raw);
  if ((type === 'line' || type === 'area') && categories.length > MAX_UNAGGREGATED_POINTS) {
    const firstNums = seriesModels[0]?.datums.map((d) => (d ? d.value : null)) ?? [];
    const keep = downsampleMinMaxIndices(firstNums, MAX_UNAGGREGATED_POINTS);
    categories = keep.map((i) => categories[i]!);
    rawCategories = keep.map((i) => rawCategories[i]);
    for (const ser of seriesModels) {
      ser.datums = keep.map((i) => ser.datums[i] ?? null);
    }
  }

  let totalValue = 0;
  let hasAnyValue = false;
  for (const ser of seriesModels) {
    for (const d of ser.datums) {
      if (d) {
        hasAnyValue = true;
        totalValue += d.value;
      }
    }
  }

  // Compute stacked percentages for tooltip context
  if (stacked && hasAnyValue) {
    for (let i = 0; i < categories.length; i++) {
      let colSum = 0;
      for (const ser of seriesModels) {
        const d = ser.datums[i];
        if (d) colSum += Math.abs(d.value);
      }
      if (colSum > 0) {
        for (const ser of seriesModels) {
          const d = ser.datums[i];
          if (d) d.percentage = (Math.abs(d.value) / colSum) * 100;
        }
      }
    }
  }

  return {
    type,
    stacked,
    categories,
    rawCategories,
    categoryColId: categoryMeta?.colId,
    categoryHeaderName: categoryMeta?.headerName,
    series: seriesModels,
    scatterPoints: [],
    scatterXFormatter: formatChartValue,
    scatterYFormatter: formatChartValue,
    activeCategories,
    hasFilterSelection,
    totalValue,
    isEmpty: !hasAnyValue,
  };
}

function extractScatterModel<TData>(
  options: ChartOptions<TData>,
  api: GridApi<TData> | undefined,
  metas: ChartColumnMeta<TData>[],
  nodes: RowNode<TData>[],
  rangeColIds: string[] | null,
  categoryMeta: ChartColumnMeta<TData> | undefined,
  seriesDefs: ChartSeriesDef<TData>[],
  activeCategories: Set<string>,
  hasFilterSelection: boolean,
  stacked: boolean,
): ExtractedChartModel<TData> {
  const numericCandidates = metas.filter((m) => isNumericMeta(m, nodes));
  const rangeNumeric = rangeColIds
    ? rangeColIds
        .map((id) => metas.find((m) => m.colId === id))
        .filter((m): m is ChartColumnMeta<TData> => Boolean(m && isNumericMeta(m, nodes)))
    : [];

  const xFieldName = options.xField ?? seriesDefs[0]?.field ?? rangeNumeric[0]?.colId;
  const yFieldName =
    options.yField ??
    seriesDefs[1]?.field ??
    rangeNumeric.find((m) => m.colId !== xFieldName)?.colId ??
    numericCandidates.find((m) => m.colId !== xFieldName)?.colId;

  const xMeta = resolveFieldMeta(xFieldName, metas);
  const yMeta = resolveFieldMeta(yFieldName, metas);
  const sizeMeta = options.sizeField ? resolveFieldMeta(options.sizeField, metas) : undefined;

  const xFormatter = makeFormatter(xMeta, api, seriesDefs[0]?.valueFormatter);
  const yFormatter = makeFormatter(yMeta, api, seriesDefs[1]?.valueFormatter);
  const sizeFormatter = makeFormatter(sizeMeta, api);

  const rawPoints: ExtractedScatterPoint<TData>[] = [];
  const groupColorMap = new Map<string, number>();

  const indices = downsampleIndices(nodes.length, MAX_UNAGGREGATED_POINTS);
  for (const idx of indices) {
    const node = nodes[idx]!;
    const xRaw = xMeta ? xMeta.nodeToRaw(node) : idx + 1;
    const yRaw = yMeta ? yMeta.nodeToRaw(node) : undefined;
    const x = toFiniteNumber(xRaw);
    const y = toFiniteNumber(yRaw);
    if (x === null || y === null) continue;

    const sizeRaw = sizeMeta ? sizeMeta.nodeToRaw(node) : undefined;
    const size = sizeRaw !== undefined ? (toFiniteNumber(sizeRaw) ?? undefined) : undefined;
    const cat = categoryMeta
      ? getCategoryDisplay(node, idx, categoryMeta)
      : { label: String(idx + 1), raw: idx + 1 };

    const groupKey = categoryMeta ? cat.label : (yMeta?.headerName ?? 'Series');
    let colorIndex = groupColorMap.get(groupKey);
    if (colorIndex === undefined) {
      colorIndex = categoryMeta ? groupColorMap.size : 0;
      groupColorMap.set(groupKey, colorIndex);
    }

    const datum: ChartDatum<TData> = {
      seriesId: groupKey,
      seriesLabel: yMeta?.headerName ?? groupKey,
      category: cat.label,
      rawCategory: cat.raw,
      value: y,
      formattedValue: yFormatter(y),
      xValue: x,
      yValue: y,
      sizeValue: size,
      rows: [node.data],
      rowIds: api ? [node.id] : [],
    };

    rawPoints.push({
      seriesId: groupKey,
      seriesLabel: categoryMeta ? cat.label : (yMeta?.headerName ?? 'Series'),
      colorIndex,
      category: cat.label,
      rawCategory: cat.raw,
      x,
      y,
      size,
      formattedX: xFormatter(x),
      formattedY: yFormatter(y),
      formattedSize: size !== undefined ? sizeFormatter(size) : undefined,
      datum,
    });
  }

  // Group into legend series when a category column has <= 8 distinct values
  const legendSeries: ExtractedSeries<TData>[] = [];
  const groupedByCategory = Boolean(categoryMeta) && groupColorMap.size <= 8;
  if (!groupedByCategory && yMeta) {
    // One series: every point belongs to it and has its colour, so the legend matches the dots
    for (const p of rawPoints) {
      p.seriesId = yMeta.colId;
      p.colorIndex = 0;
      p.datum.seriesId = yMeta.colId;
    }
  }
  if (categoryMeta && groupedByCategory) {
    for (const [label, colorIndex] of groupColorMap.entries()) {
      legendSeries.push({
        id: label,
        label,
        colorIndex,
        formatter: yFormatter,
        datums: [],
      });
    }
  } else if (yMeta) {
    legendSeries.push({
      id: yMeta.colId,
      label: yMeta.headerName,
      colorIndex: 0,
      formatter: yFormatter,
      datums: [],
    });
  }

  return {
    type: 'scatter',
    stacked,
    categories: rawPoints.map((p) => p.category),
    rawCategories: rawPoints.map((p) => p.rawCategory),
    categoryColId: categoryMeta?.colId,
    categoryHeaderName: categoryMeta?.headerName,
    series: legendSeries,
    scatterPoints: rawPoints,
    scatterXLabel: xMeta?.headerName ?? 'X',
    scatterYLabel: yMeta?.headerName ?? 'Y',
    scatterSizeLabel: sizeMeta?.headerName,
    scatterXFormatter: xFormatter,
    scatterYFormatter: yFormatter,
    activeCategories,
    hasFilterSelection,
    totalValue: rawPoints.length,
    isEmpty: rawPoints.length === 0,
  };
}
