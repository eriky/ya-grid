import type {
  ColumnFilterModel,
  CustomFilterDef,
  DateFilterModel,
  FilterModel,
  FilterType,
  GridApi,
  NumberFilterModel,
  ResolvedColDef,
  RowNode,
  SetFilterModel,
  TextFilterModel,
} from '../api/types.js';

export function getRawCellValue<TData>(
  node: RowNode<TData>,
  colDef: ResolvedColDef<TData, unknown>,
  api: GridApi<TData>,
): unknown {
  if (colDef.valueGetter) {
    return colDef.valueGetter({ data: node.data, node, colDef, api });
  }
  if (!colDef.field) return undefined;
  const field = colDef.field;
  if (!field.includes('.')) {
    return (node.data as Record<string, unknown>)?.[field];
  }
  let current: unknown = node.data;
  for (const part of field.split('.')) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/**
 * Formats a Date as `YYYY-MM-DD` using its local calendar day. Dates built with
 * `new Date(y, m, d)` represent local midnight, so formatting them in UTC would shift
 * them to the previous day for anyone east of Greenwich.
 */
export function formatLocalDate(date: Date): string {
  if (Number.isNaN(date.getTime())) return '';
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parses `YYYY-MM-DD` into a local-midnight Date, or returns null. */
export function parseLocalDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getFormattedCellValue<TData>(
  node: RowNode<TData>,
  colDef: ResolvedColDef<TData, unknown>,
  rawValue: unknown,
  api: GridApi<TData>,
): string {
  if (colDef.valueFormatter) {
    return colDef.valueFormatter({
      value: rawValue,
      data: node.data,
      node,
      colDef,
      api,
    });
  }
  if (rawValue === null || rawValue === undefined) return '';
  if (rawValue instanceof Date) return formatLocalDate(rawValue);
  return String(rawValue);
}

export function resolveColumnFilterType<TData>(
  colDef: ResolvedColDef<TData, unknown>,
): FilterType | null {
  if (!colDef.filter || colDef.isSelectionColumn || colDef.isDetailColumn) return null;
  if (typeof colDef.filter === 'string') return colDef.filter;
  if (typeof colDef.filter === 'object') return colDef.filter.type;
  if (colDef.dataType === 'number') return 'number';
  if (colDef.dataType === 'date') return 'date';
  return 'text';
}

function normalizeForSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function buildQuickFilterHaystack<TData>(
  node: RowNode<TData>,
  columns: ResolvedColDef<TData, unknown>[],
  api: GridApi<TData>,
): string {
  const parts: string[] = [];
  for (const col of columns) {
    if (!col.searchable || col.isSelectionColumn || col.isDetailColumn) continue;
    if (col.getQuickFilterText) {
      const text = col.getQuickFilterText({ data: node.data, node, colDef: col, api });
      if (text) parts.push(text);
      continue;
    }
    const raw = getRawCellValue(node, col, api);
    const formatted = getFormattedCellValue(node, col, raw, api);
    if (formatted) {
      parts.push(formatted);
    }
    if (raw !== null && raw !== undefined) {
      const rawStr = raw instanceof Date ? formatLocalDate(raw) : String(raw);
      if (rawStr && rawStr !== formatted) {
        parts.push(rawStr);
      }
    }
  }
  return normalizeForSearch(parts.join(' '));
}

export function parseQuickFilterTokens(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  return normalizeForSearch(trimmed)
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

function isBlankValue(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === '';
}

function matchesTextFilter(value: unknown, formatted: string, model: TextFilterModel): boolean {
  if (model.operator === 'blank') return isBlankValue(value) && formatted.trim() === '';
  if (model.operator === 'notBlank') return !isBlankValue(value) || formatted.trim() !== '';

  const needle = normalizeForSearch((model.value ?? '').trim());
  if (!needle) return true;

  const target = normalizeForSearch(formatted || (value == null ? '' : String(value)));
  switch (model.operator) {
    case 'contains':
      return target.includes(needle);
    case 'notContains':
      return !target.includes(needle);
    case 'equals':
      return target === needle;
    case 'notEqual':
      return target !== needle;
    case 'startsWith':
      return target.startsWith(needle);
    case 'endsWith':
      return target.endsWith(needle);
    default:
      return true;
  }
}

function toNumericValue(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isNaN(value) ? null : value;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function matchesNumberFilter(value: unknown, model: NumberFilterModel): boolean {
  const num = toNumericValue(value);
  if (model.operator === 'blank') return num === null;
  if (model.operator === 'notBlank') return num !== null;

  if (model.value === null || model.value === undefined || Number.isNaN(model.value)) {
    return true;
  }
  if (num === null) return false;

  switch (model.operator) {
    case 'equals':
      return num === model.value;
    case 'notEqual':
      return num !== model.value;
    case 'lessThan':
      return num < model.value;
    case 'lessThanOrEqual':
      return num <= model.value;
    case 'greaterThan':
      return num > model.value;
    case 'greaterThanOrEqual':
      return num >= model.value;
    case 'inRange': {
      const upper = model.valueTo;
      if (upper === null || upper === undefined || Number.isNaN(upper)) {
        return num >= model.value;
      }
      const lo = Math.min(model.value, upper);
      const hi = Math.max(model.value, upper);
      return num >= lo && num <= hi;
    }
    default:
      return true;
  }
}

/** Local calendar day of a Date, as a comparable day number (UTC ms of that y/m/d). */
function localDayMs(d: Date): number | null {
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Normalises a cell or filter value to a calendar day. Date objects and timestamps use
 * their local calendar day (matching how they are displayed); `YYYY-MM-DD…` strings keep
 * their literal day in every time zone.
 */
function toDateDayMs(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return localDayMs(value);
  if (typeof value === 'number') return localDayMs(new Date(value));
  const str = String(value).trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (isoMatch) {
    return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  const parsed = Date.parse(str);
  if (Number.isNaN(parsed)) return null;
  return localDayMs(new Date(parsed));
}

function matchesDateFilter(value: unknown, model: DateFilterModel): boolean {
  const dayMs = toDateDayMs(value);
  if (model.operator === 'blank') return dayMs === null;
  if (model.operator === 'notBlank') return dayMs !== null;

  const targetMs = toDateDayMs(model.value);
  if (targetMs === null) return true;
  if (dayMs === null) return false;

  switch (model.operator) {
    case 'equals':
      return dayMs === targetMs;
    case 'before':
      return dayMs < targetMs;
    case 'after':
      return dayMs > targetMs;
    case 'inRange': {
      const toMs = toDateDayMs(model.valueTo);
      if (toMs === null) return dayMs >= targetMs;
      const lo = Math.min(targetMs, toMs);
      const hi = Math.max(targetMs, toMs);
      return dayMs >= lo && dayMs <= hi;
    }
    default:
      return true;
  }
}

function matchesSetFilter(value: unknown, formatted: string, model: SetFilterModel): boolean {
  const key = formatted || (value == null ? '(Blank)' : String(value));
  return model.values.includes(key);
}

export function matchesColumnFilter<TData>(
  node: RowNode<TData>,
  colDef: ResolvedColDef<TData, unknown>,
  model: ColumnFilterModel,
  api: GridApi<TData>,
): boolean {
  const raw = getRawCellValue(node, colDef, api);

  if (typeof colDef.filter === 'object' && (colDef.filter as CustomFilterDef<TData>).predicate) {
    return (colDef.filter as CustomFilterDef<TData>).predicate!(raw, model, node);
  }

  const formatted = getFormattedCellValue(node, colDef, raw, api);
  switch (model.filterType) {
    case 'text':
      return matchesTextFilter(raw, formatted, model);
    case 'number':
      return matchesNumberFilter(raw, model);
    case 'date':
      return matchesDateFilter(raw, model);
    case 'set':
      return matchesSetFilter(raw, formatted, model);
    default:
      return true;
  }
}

export function filterRowNodes<TData>(
  nodes: RowNode<TData>[],
  columns: ResolvedColDef<TData, unknown>[],
  filterModel: FilterModel,
  quickFilterText: string,
  api: GridApi<TData>,
): RowNode<TData>[] {
  const tokens = parseQuickFilterTokens(quickFilterText);
  const activeFilterEntries: Array<{
    colDef: ResolvedColDef<TData, unknown>;
    model: ColumnFilterModel;
  }> = [];

  for (const [colId, model] of Object.entries(filterModel)) {
    const colDef = columns.find((c) => c.colId === colId);
    if (colDef && model) {
      activeFilterEntries.push({ colDef, model });
    }
  }

  if (tokens.length === 0 && activeFilterEntries.length === 0) {
    return [...nodes];
  }

  return nodes.filter((node) => {
    for (const { colDef, model } of activeFilterEntries) {
      if (!matchesColumnFilter(node, colDef, model, api)) {
        return false;
      }
    }

    if (tokens.length > 0) {
      const haystack = buildQuickFilterHaystack(node, columns, api);
      for (const token of tokens) {
        if (!haystack.includes(token)) {
          return false;
        }
      }
    }

    return true;
  });
}
