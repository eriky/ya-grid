import { afterEach, describe, expect, it } from 'vitest';
import {
  createGrid,
  DEFAULT_LOCALE_TEXT,
  formatLocaleText,
  type GridOptions,
  type LocaleText,
} from '../src/index.js';

interface Row {
  id: string;
  name: string;
  team: string | null;
  score: number;
}

const ROWS: Row[] = [
  { id: '1', name: 'Anna', team: 'Red', score: 10 },
  { id: '2', name: 'Bram', team: null, score: 20 },
  { id: '3', name: 'Cees', team: 'Blue', score: 30 },
];

const NL: LocaleText = {
  columns: 'Kolommen',
  exportCsv: 'CSV exporteren',
  clearFilters: 'Filters wissen',
  rowCount: '{count} rijen',
  rowCountFiltered: '{filtered} van {total} rijen',
  searchPlaceholder: 'Zoeken…',
  filterColumn: 'Filter {column}',
  columnActions: 'Acties voor {column}',
  filterTitle: 'Filter: {column}',
  filterContains: 'Bevat',
  applyFilter: 'Toepassen',
  blankValue: '(Leeg)',
  selectAll: '(Alles)',
  pageOf: 'Pagina {page} van {total}',
  firstPage: 'Eerste pagina',
  sortedBy: 'Gesorteerd op {column}, {direction}, {count} rijen',
  sortAscending: 'oplopend',
  hideColumn: 'Kolom verbergen',
  floatingSetAll: 'Alle',
};

let hosts: HTMLElement[] = [];
afterEach(() => {
  for (const h of hosts) h.remove();
  hosts = [];
});

function setup(options: Partial<GridOptions<Row>> = {}) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  const api = createGrid<Row>(el, {
    rowData: ROWS,
    columnDefs: [
      { field: 'name', headerName: 'Naam', sortable: true, filter: 'text' },
      { field: 'team', headerName: 'Team', filter: 'set', floatingFilter: true },
      { field: 'score', headerName: 'Score' },
    ],
    getRowId: ({ data }) => data.id,
    globalSearch: true,
    columnChooser: true,
    csvExport: true,
    pagination: true,
    paginationPageSize: 2,
    ...options,
  });
  const text = (sel: string) => el.querySelector<HTMLElement>(sel)?.textContent ?? null;
  const live = () => text('.ya-sr-only[role="status"]');
  return { el, api, text, live };
}

describe('formatLocaleText', () => {
  it('fills placeholders and leaves unknown ones', () => {
    expect(formatLocaleText('{a} of {b} ({c})', { a: 1, b: 'two' })).toBe('1 of two ({c})');
    expect(formatLocaleText('no params')).toBe('no params');
  });
});

describe('localeText', () => {
  it('uses English by default', () => {
    const { el, text } = setup();
    expect(text('.ya-column-chooser-btn')).toBe(DEFAULT_LOCALE_TEXT.columns);
    expect(text('.ya-result-count')).toBe('3 rows');
    expect(el.querySelector<HTMLInputElement>('.ya-search-input')!.placeholder).toBe(
      'Search all columns…',
    );
  });

  it('translates the toolbar, header, pagination and announcements', () => {
    const { el, api, text, live } = setup({ localeText: NL });
    expect(text('.ya-column-chooser-btn')).toBe('Kolommen');
    expect(text('.ya-export-csv-btn')).toBe('CSV exporteren');
    expect(text('.ya-result-count')).toBe('3 rijen');
    expect(el.querySelector<HTMLInputElement>('.ya-search-input')!.placeholder).toBe('Zoeken…');
    expect(el.querySelector('.ya-menu-btn')!.getAttribute('aria-label')).toBe('Acties voor Naam');
    expect(el.querySelector('[aria-label="Eerste pagina"]')).toBeTruthy();
    expect(el.textContent).toContain('Pagina 1 van 2');

    el.querySelector<HTMLButtonElement>('.ya-header-sort-btn')!.click();
    expect(live()).toBe('Gesorteerd op Naam, oplopend, 3 rijen');

    api.setQuickFilter('Anna');
    expect(text('.ya-result-count')).toBe('1 van 3 rijen');
    expect(text('.ya-clear-filters-btn')).toBe('Filters wissen');
  });

  it('accepts function values (e.g. for plurals)', () => {
    const { text } = setup({
      localeText: { rowCount: ({ count }) => (count === '1' ? '1 row' : `${count} rows!`) },
    });
    expect(text('.ya-result-count')).toBe('3 rows!');
  });

  it('translates the filter popover and the blank label, keeping the filter model key', () => {
    const { el, api } = setup({ localeText: NL });
    el.querySelector<HTMLButtonElement>('.ya-filter-btn')!.click();
    const popover = el.querySelector<HTMLElement>('.ya-popover')!;
    expect(popover.textContent).toContain('Filter: Naam');
    expect([...popover.querySelectorAll('option')].map((o) => o.textContent)).toContain('Bevat');
    expect(popover.textContent).toContain('Toepassen');

    // Set filter on Team: "(Leeg)" is shown, the model keeps "(Blank)"
    el.querySelectorAll<HTMLButtonElement>('.ya-filter-btn')[1]!.click();
    const setPopover = el.querySelector<HTMLElement>('.ya-popover')!;
    expect(setPopover.textContent).toContain('(Alles)');
    expect(setPopover.textContent).toContain('(Leeg)');
    expect(setPopover.textContent).not.toContain('(Blank)');

    api.setColumnFilter('team', { filterType: 'set', values: ['(Blank)'] });
    expect(api.getFilteredRowCount()).toBe(1);
    const floating = el.querySelector<HTMLSelectElement>('.ya-floating-select')!;
    const labels = [...floating.options].map((o) => o.textContent);
    expect(labels[0]).toBe('Alle');
    expect(labels).toContain('(Leeg)');
    expect(floating.selectedOptions[0]!.textContent).toBe('(Leeg)');
  });

  it('translates the column menu', () => {
    const { el } = setup({ localeText: NL });
    el.querySelector<HTMLButtonElement>('.ya-menu-btn')!.click();
    expect(el.querySelector('.ya-popover')!.textContent).toContain('Kolom verbergen');
  });

  it('applies a new localeText at runtime, including the toolbar and pagination', () => {
    const { el, api, text } = setup();
    expect(text('.ya-column-chooser-btn')).toBe('Columns');
    api.updateOptions({ localeText: NL });
    expect(text('.ya-column-chooser-btn')).toBe('Kolommen');
    expect(text('.ya-result-count')).toBe('3 rijen');
    expect(el.querySelector('[aria-label="Eerste pagina"]')).toBeTruthy();
    expect(el.querySelectorAll('.ya-toolbar .ya-search-input')).toHaveLength(1);
    expect(el.querySelectorAll('.ya-page-btn')).toHaveLength(4);
  });

  it('translates row grouping: the blank group and the column menu items', () => {
    const { el } = setup({
      localeText: {
        blankValue: '(Leeg)',
        groupBy: 'Groeperen op {column}',
        ungroup: 'Niet groeperen op {column}',
      },
      columnDefs: [
        { field: 'name', headerName: 'Naam' },
        { field: 'team', headerName: 'Team', rowGroup: true, enableRowGroup: true },
        { field: 'score', headerName: 'Score', enableRowGroup: true },
      ],
      pagination: false,
    });
    const groupCells = [
      ...el.querySelectorAll('.ya-row-tree-group [data-ya-col-id="name"] .ya-tree-content'),
    ];
    expect(groupCells.map((c) => c.textContent?.trim())).toContain('(Leeg)');
    el.querySelectorAll<HTMLButtonElement>('.ya-menu-btn')[1]!.click();
    const menu = el.querySelector('.ya-popover')!.textContent ?? '';
    expect(menu).toContain('Groeperen op Score');
    expect(menu).toContain('Niet groeperen op Team');
  });

  it('lets text-specific options win', () => {
    const { el } = setup({
      localeText: { searchPlaceholder: 'Zoeken…', gridLabel: 'Tabel', noRows: 'Geen rijen' },
      globalSearch: { placeholder: 'Eigen tekst' },
      ariaLabel: 'Mijn grid',
      rowData: [],
    });
    expect(el.querySelector<HTMLInputElement>('.ya-search-input')!.placeholder).toBe('Eigen tekst');
    expect(el.querySelector('[aria-label="Mijn grid"]')).toBeTruthy();
    expect(el.textContent).toContain('Geen rijen');
  });
});
