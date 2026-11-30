/**
 * Every piece of text the grid shows or announces, in English. Override any of them with the
 * `localeText` grid option. `{name}` placeholders are filled in by the grid; a function value
 * gets the same values as an object (useful for plurals).
 */
export const DEFAULT_LOCALE_TEXT = {
  // Grid
  gridLabel: 'Data Grid',
  loading: 'Loading…',
  retry: 'Retry',
  noRows: 'No rows to display',
  noMatchingRows: 'No matching rows found',
  loadError: 'Failed to load rows from server',
  summaryLabel: 'Summary',

  // Toolbar
  searchPlaceholder: 'Search all columns…',
  searchLabel: 'Search all columns',
  clearSearch: 'Clear search',
  clearFilters: 'Clear filters',
  columns: 'Columns',
  exportCsv: 'Export CSV',
  expandAll: 'Expand all',
  collapseAll: 'Collapse all',
  /** Result count without filters. Placeholders: `{count}`. */
  rowCount: '{count} rows',
  /** Result count while filtered. Placeholders: `{filtered}`, `{total}`. */
  rowCountFiltered: 'Showing {filtered} of {total} rows',

  // Header
  selectAllRows: 'Select all rows',
  /** Placeholders: `{column}`. */
  filterColumn: 'Filter {column}',
  /** Placeholders: `{column}`. */
  columnActions: 'Column actions for {column}',

  // Floating filters
  /** Placeholders: `{column}`. */
  floatingFilterPlaceholder: 'Filter {column}…',
  floatingNumberFilterHint: 'A number, a comparison (<20, <=20, >50, >=50, !=0) or a range (10-20)',
  /** Placeholders: `{column}`. */
  clearColumnFilter: 'Clear filter on {column}',
  floatingSetAll: 'All',
  /** Placeholders: `{count}`. */
  selectedCount: '{count} selected',

  // Rows and cells
  /** Placeholders: `{index}` (1-based). */
  selectRow: 'Select row {index}',
  expandRowDetails: 'Expand row details',
  collapseRowDetails: 'Collapse row details',
  /** Placeholders: `{id}`. */
  rowDetails: 'Details for row {id}',
  /** Placeholders: `{label}`. The `treeToggleLabel` option takes precedence. */
  treeToggle: 'Toggle {label}',
  /** Placeholders: `{column}`. */
  editCell: 'Edit {column}',
  /** Placeholders: `{error}`. */
  editNotSaved: 'Edit not saved: {error}',

  // Pagination
  pageSize: 'Page size:',
  rowsPerPage: 'Rows per page',
  firstPage: 'First page',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  lastPage: 'Last page',
  /** Rows shown on this page. Placeholders: `{start}`, `{end}`, `{total}`. */
  pageRange: '{start}–{end} of {total}',
  /** Placeholders: `{page}`, `{total}`. */
  pageOf: 'Page {page} of {total}',

  // Column chooser
  findColumn: 'Find column…',
  showAllColumns: 'Show all',
  resetLayout: 'Reset layout',

  // Column menu
  pinTooNarrow: 'The grid is too narrow to pin columns',
  pinLeft: 'Pin Left',
  pinRight: 'Pin Right',
  noPin: 'No Pin',
  autoSizeColumn: 'Auto-size Column',
  fitAllColumns: 'Fit All Columns',
  hideColumn: 'Hide Column',
  /** Row grouping. Placeholders: `{column}`. */
  groupBy: 'Group by {column}',
  /** Row grouping. Placeholders: `{column}`. */
  ungroup: 'Ungroup {column}',
  /** Column chooser tooltip of a column hidden because the rows are grouped by it. */
  groupHiddenHint: 'Hidden while the rows are grouped by this column',
  showHiddenColumns: 'Show Hidden Columns',
  /** Placeholders: `{column}`. */
  showColumn: 'Show "{column}"',

  // Filter popover
  /** Placeholders: `{column}`. */
  filterTitle: 'Filter: {column}',
  filterContains: 'Contains',
  filterNotContains: 'Does not contain',
  filterEquals: 'Equals',
  filterTextNotEqual: 'Does not equal',
  filterNotEqual: 'Not equal',
  filterStartsWith: 'Starts with',
  filterEndsWith: 'Ends with',
  filterBlank: 'Blank',
  filterNotBlank: 'Not blank',
  filterLessThan: 'Less than',
  filterLessThanOrEqual: 'Less than or equal',
  filterGreaterThan: 'Greater than',
  filterGreaterThanOrEqual: 'Greater than or equal',
  filterInRange: 'In range',
  filterBefore: 'Before',
  filterAfter: 'After',
  filterValuePlaceholder: 'Filter value…',
  filterFromPlaceholder: 'Value…',
  filterToPlaceholder: 'To value…',
  searchValues: 'Search values…',
  selectAll: '(Select All)',
  /** Label of the empty-value choice in set filters (the filter model keeps `(Blank)`). */
  blankValue: '(Blank)',
  clearFilter: 'Clear',
  applyFilter: 'Apply',

  // Active filter summaries (floating row)
  /** Placeholders: `{value}`. */
  summaryBefore: 'before {value}',
  /** Placeholders: `{value}`. */
  summaryAfter: 'after {value}',
  /** Placeholders: `{value}`. */
  summaryNotContains: 'not “{value}”',
  summaryFiltered: 'Filtered',

  // Screen reader announcements
  copied: 'Copied to clipboard',
  copyFailed: 'Copy to clipboard failed',
  /** Placeholders: `{query}`, `{count}`. */
  searchMatched: 'Search "{query}" matched {count} rows',
  /** Placeholders: `{count}`. */
  searchCleared: 'Search cleared, showing {count} rows',
  /** Placeholders: `{count}`. */
  filterUpdated: 'Filter updated, {count} matching rows',
  /** Placeholders: `{count}`. */
  filtersCleared: 'All filters cleared, showing {count} rows',
  /** Placeholders: `{column}`, `{direction}` (`sortAscending` / `sortDescending`), `{count}`. */
  sortedBy: 'Sorted by {column}, {direction}, {count} rows',
  sortAscending: 'ascending',
  sortDescending: 'descending',
  /** Placeholders: `{column}`. */
  sortCleared: 'Cleared sort on {column}',
  /** Placeholders: `{label}`. */
  nodeExpanded: '{label} expanded',
  /** Placeholders: `{label}`. */
  nodeCollapsed: '{label} collapsed',
  /** Placeholders: `{count}`. */
  pastedCells: 'Pasted {count} cells',
  /** Placeholders: `{count}`, `{skipped}`. */
  pastedCellsSkipped: 'Pasted {count} cells, skipped {skipped}',
  /** Placeholders: `{rows}`, `{columns}`. */
  cellsSelected: '{rows} by {columns} cells selected',
  expandedAll: 'Expanded all tree branches',
  collapsedAll: 'Collapsed all tree branches',
} as const;

export type LocaleTextKey = keyof typeof DEFAULT_LOCALE_TEXT;

export type LocaleTextParams = Record<string, string | number>;

/** A translated text: a string with `{name}` placeholders, or a function of the values. */
export type LocaleTextValue = string | ((params: LocaleTextParams) => string);

/** A full translation: every key of `DEFAULT_LOCALE_TEXT`. */
export type CompleteLocaleText = Record<LocaleTextKey, LocaleTextValue>;

/** Overrides for the grid's built-in text (see `DEFAULT_LOCALE_TEXT` for the keys). */
export type LocaleText = Partial<Record<LocaleTextKey, LocaleTextValue>>;

export type Translate = (key: LocaleTextKey, params?: LocaleTextParams) => string;

const PLACEHOLDER = /\{(\w+)\}/g;

/** Fills `{name}` placeholders; unknown names are left as they are. */
export function formatLocaleText(template: string, params?: LocaleTextParams): string {
  if (!params) return template;
  return template.replace(PLACEHOLDER, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** A translate function reading the current overrides on every call. */
export function createTranslator(getOverrides: () => LocaleText | undefined): Translate {
  return (key, params) => {
    const value = getOverrides()?.[key] ?? DEFAULT_LOCALE_TEXT[key];
    return typeof value === 'function'
      ? value(params ?? {})
      : formatLocaleText(value as string, params);
  };
}
