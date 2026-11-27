import type { CsvExportParams, GridApi, ResolvedColDef, RowNode } from '../api/types.js';
import { getFormattedCellValue, getRawCellValue } from '../pipeline/filter-engine.js';

function escapeCsvField(value: string, separator: string): string {
  const needsQuotes =
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r') ||
    value.includes(separator);
  if (!needsQuotes) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

export function buildCsvString<TData>(
  rows: RowNode<TData>[],
  allColumns: ResolvedColDef<TData, unknown>[],
  api: GridApi<TData>,
  params: CsvExportParams = {},
): string {
  const separator = params.columnSeparator ?? ',';
  const targetRows = params.onlySelected ? rows.filter((r) => r.selected) : rows;

  let cols = allColumns.filter((c) => !c.isSelectionColumn && !c.isDetailColumn);
  if (params.columnIds && params.columnIds.length > 0) {
    const idSet = new Set(params.columnIds);
    cols = cols.filter((c) => idSet.has(c.colId));
  } else if (!params.includeHiddenColumns) {
    cols = cols.filter((c) => !c.hide);
  }

  const lines: string[] = [];

  if (!params.skipHeader) {
    lines.push(cols.map((c) => escapeCsvField(c.headerName, separator)).join(separator));
  }

  for (const node of targetRows) {
    const line = cols
      .map((col) => {
        const raw = getRawCellValue(node, col, api);
        const formatted = getFormattedCellValue(node, col, raw, api);
        return escapeCsvField(formatted, separator);
      })
      .join(separator);
    lines.push(line);
  }

  return lines.join('\r\n');
}

export function buildTsvString<TData>(
  rows: RowNode<TData>[],
  visibleColumns: ResolvedColDef<TData, unknown>[],
  api: GridApi<TData>,
): string {
  const cols = visibleColumns.filter((c) => !c.isSelectionColumn && !c.isDetailColumn && !c.hide);
  return rows
    .map((node) =>
      cols
        .map((col) => {
          const raw = getRawCellValue(node, col, api);
          return getFormattedCellValue(node, col, raw, api).replace(/[\t\r\n]+/g, ' ');
        })
        .join('\t'),
    )
    .join('\n');
}

export function downloadCsvFile(csv: string, fileName = 'ya-grid-export.csv'): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
