import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildCsvString,
  type ColDef,
  createGrid,
  type GridApi,
  getFormattedCellValue,
  matchesColumnFilter,
  type ResolvedColDef,
  type RowNode,
} from '../src/index.js';

let hosts: HTMLElement[] = [];

function host(): HTMLDivElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  return el;
}

afterEach(() => {
  for (const el of hosts) el.remove();
  hosts = [];
});

function summaryText(el: HTMLElement, colId: string): string | null {
  const cell = el.querySelector(
    `.ya-pinned-bottom-root .ya-row-pinned-summary [data-ya-col-id="${colId}"]`,
  );
  return cell?.textContent ?? null;
}

function withTimeZone(tz: string, fn: () => void): void {
  const prev = process.env.TZ;
  process.env.TZ = tz;
  try {
    fn();
  } finally {
    if (prev === undefined) delete process.env.TZ;
    else process.env.TZ = prev;
  }
}

describe('pinned summary aggregation', () => {
  it('ignores blanks and does not round averages', () => {
    const el = host();
    const api = createGrid(el, {
      columnDefs: [
        { field: 'name' },
        { field: 'v', dataType: 'number', aggFunc: 'avg' },
        { field: 'mn', aggFunc: 'min' },
        { field: 'mx', aggFunc: 'max' },
        { field: 's', aggFunc: 'sum' },
      ],
      rowData: [
        { name: 'a', v: 1.5, mn: 5, mx: -5, s: 1 },
        { name: 'b', v: 2, mn: null, mx: null, s: '' },
        { name: 'c', v: null, mn: 7, mx: -7, s: 2 },
      ],
      pinnedBottomSummary: true,
    });
    expect(summaryText(el, 'v')).toBe('1.75');
    expect(summaryText(el, 'mn')).toBe('5');
    expect(summaryText(el, 'mx')).toBe('-5');
    expect(summaryText(el, 's')).toBe('3');
    api.destroy();
  });

  it('handles very large row counts without overflowing the call stack', () => {
    const rows = Array.from({ length: 200_000 }, (_, i) => ({ n: 'x', v: i }));
    const el = host();
    const api = createGrid(el, {
      columnDefs: [{ field: 'n' }, { field: 'v', aggFunc: 'min' }],
      rowData: rows,
      pinnedBottomSummary: true,
      getRowId: ({ data }) => String(data.v),
    });
    expect(summaryText(el, 'v')).toBe('0');
    // remove transaction rebuilds the row list; must not spread 200k args either
    api.applyTransaction({ remove: [rows[0]!] });
    expect(api.getTotalRowCount()).toBe(199_999);
    api.destroy();
  });
});

describe('local calendar dates', () => {
  const col = { colId: 'd', field: 'd', dataType: 'date' } as ResolvedColDef<
    { d: unknown },
    unknown
  >;
  const api = {} as GridApi<{ d: unknown }>;
  const node = (d: unknown): RowNode<{ d: unknown }> => ({
    id: '0',
    data: { d },
    sourceIndex: 0,
    rowIndex: 0,
    selected: false,
  });

  for (const tz of ['Europe/Amsterdam', 'Asia/Tokyo', 'America/Los_Angeles']) {
    it(`formats and filters local Dates by their local calendar day (${tz})`, () => {
      withTimeZone(tz, () => {
        const local = new Date(2024, 0, 15);
        expect(getFormattedCellValue(node(local), col, local, api)).toBe('2024-01-15');
        expect(
          matchesColumnFilter(
            node(local),
            col,
            { filterType: 'date', operator: 'equals', value: '2024-01-15' },
            api,
          ),
        ).toBe(true);
        // ISO date strings keep their literal calendar day in every zone
        expect(
          matchesColumnFilter(
            node('2024-01-15'),
            col,
            { filterType: 'date', operator: 'equals', value: '2024-01-15' },
            api,
          ),
        ).toBe(true);
      });
    });
  }
});

describe('selection', () => {
  it('keeps server-side selection across page changes', async () => {
    const all = Array.from({ length: 30 }, (_, i) => ({ id: i }));
    const api = createGrid<{ id: number }>(host(), {
      columnDefs: [{ field: 'id' }],
      rowModelType: 'serverSide',
      pagination: true,
      paginationPageSize: 10,
      getRowId: ({ data }) => String(data.id),
      rowSelection: 'multiple',
      serverSideDatasource: {
        getRows: async (r) => ({ rows: all.slice(r.startRow, r.endRow), totalRows: all.length }),
      },
    });
    const flush = () => new Promise((r) => setTimeout(r, 0));
    await flush();
    api.selectRow('3');
    api.goToNextPage();
    await flush();
    expect(api.getSelectedRows()).toEqual([{ id: 3 }]);
    api.selectRow('12');
    expect(api.getSelectedRows().map((r) => r.id)).toEqual([3, 12]);
    api.goToPreviousPage();
    await flush();
    expect(
      api
        .getSelectedRows()
        .map((r) => r.id)
        .sort((a, b) => a - b),
    ).toEqual([3, 12]);
    expect(api.getRowNode('3')?.selected).toBe(true);
    api.destroy();
  });

  it('emits selectionChanged when selected rows disappear from the data', () => {
    const onSelectionChanged = vi.fn();
    const rows = [{ id: 1 }, { id: 2 }];
    const api = createGrid(host(), {
      columnDefs: [{ field: 'id' }],
      rowData: rows,
      getRowId: ({ data }) => String(data.id),
      rowSelection: 'multiple',
      onSelectionChanged,
    });
    api.selectRow('2');
    onSelectionChanged.mockClear();
    api.setRowData([{ id: 1 }]);
    expect(onSelectionChanged).toHaveBeenCalledTimes(1);
    expect(api.getSelectedRows()).toEqual([]);
    api.destroy();
  });

  it('default row ids stay attached to the same row object after a removal', () => {
    const rows = [{ n: 'a' }, { n: 'b' }, { n: 'c' }];
    const api = createGrid(host(), {
      columnDefs: [{ field: 'n' }],
      rowData: rows,
      rowSelection: 'multiple',
    });
    // initial ids are still the row positions
    expect(api.getRowNode('1')?.data).toBe(rows[1]);
    api.selectRow('1'); // 'b'
    api.applyTransaction({ remove: [rows[0]!] });
    expect(api.getSelectedRows()).toEqual([{ n: 'b' }]);
    api.applyTransaction({ add: [{ n: 'd' }] });
    const ids = api.getDisplayedRows().map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    api.destroy();
  });
});

describe('updateOptions', () => {
  it('re-renders the toolbar when toolbar options change after creation', () => {
    const el = host();
    const api = createGrid(el, { columnDefs: [{ field: 'n' }], rowData: [{ n: 'a' }] });
    const toolbar = el.querySelector('.ya-toolbar') as HTMLElement;
    expect(toolbar.hidden).toBe(true);
    api.updateOptions({ globalSearch: true });
    expect(toolbar.hidden).toBe(false);
    const searchBox = () => toolbar.querySelector('.ya-search-box') as HTMLElement;
    expect(searchBox().hidden).toBe(false);
    api.updateOptions({ globalSearch: false, columnChooser: true });
    expect(toolbar.hidden).toBe(false);
    expect(searchBox().hidden).toBe(true);
    expect((toolbar.querySelector('.ya-column-chooser-btn') as HTMLElement).hidden).toBe(false);
    api.destroy();
  });

  it('re-reads getRowId when it changes', () => {
    const api = createGrid<{ id: number }>(host(), {
      columnDefs: [{ field: 'id' }],
      rowData: [{ id: 7 }],
    });
    api.updateOptions({ getRowId: ({ data }) => `r${data.id}` });
    expect(api.getRowNode('r7')?.data).toEqual({ id: 7 });
    api.destroy();
  });
});

describe('master-detail', () => {
  it('forgets expanded ids of rows that were removed', () => {
    const rows = [{ id: 1 }, { id: 2 }];
    const api = createGrid(host(), {
      columnDefs: [{ field: 'id' }],
      rowData: rows,
      getRowId: ({ data }) => String(data.id),
      masterDetail: true,
      detailCellRenderer: () => 'detail',
    });
    api.setRowExpanded('2', true);
    api.applyTransaction({ remove: [rows[1]!] });
    expect(api.getExpandedRowIds()).toEqual([]);
    api.destroy();
  });
});

describe('CSV export', () => {
  interface Row {
    a: unknown;
    b: unknown;
  }
  const nodes = (rows: Row[]): RowNode<Row>[] =>
    rows.map((data, i) => ({ id: String(i), data, sourceIndex: i, rowIndex: i, selected: false }));
  const cols = [
    { colId: 'a', field: 'a', headerName: 'A', hide: false },
    { colId: 'b', field: 'b', headerName: 'B', hide: false },
  ] as ResolvedColDef<Row, unknown>[];
  const api = {} as GridApi<Row>;

  it('neutralises spreadsheet formulas but keeps numbers intact', () => {
    const csv = buildCsvString(
      nodes([
        { a: '=1+1', b: -5 },
        { a: '@SUM(A1)', b: '+3.5' },
        { a: '-cmd', b: '\t=x' },
      ]),
      cols,
      api,
    );
    expect(csv.split('\r\n')).toEqual(['A,B', "'=1+1,-5", "'@SUM(A1),+3.5", "'-cmd,'\t=x"]);
  });

  it('can opt out of formula neutralising', () => {
    const csv = buildCsvString(nodes([{ a: '=1+1', b: 1 }]), cols, api, {
      sanitizeFormulas: false,
    });
    expect(csv.split('\r\n')[1]).toBe('=1+1,1');
  });

  it('exports columns in on-screen order when columns are pinned', () => {
    const colDefs: ColDef<{ a: number; b: number; c: number }>[] = [
      { field: 'a', pinned: 'right' },
      { field: 'b' },
      { field: 'c', pinned: 'left' },
    ];
    const api2 = createGrid(host(), { columnDefs: colDefs, rowData: [{ a: 1, b: 2, c: 3 }] });
    expect(api2.getDataAsCsv().split('\r\n')).toEqual(['C,B,A', '3,2,1']);
    api2.destroy();
  });
});

describe('copy to clipboard', () => {
  it('does not leak an unhandled rejection when the clipboard write fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const el = host();
    const api = createGrid(el, { columnDefs: [{ field: 'n' }], rowData: [{ n: 'a' }] });
    const cell = el.querySelector('[data-ya-row-index="0"][data-ya-col-id="n"]') as HTMLElement;
    cell.focus();
    cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 10));
    process.off('unhandledRejection', unhandled);
    expect(writeText).toHaveBeenCalledWith('a');
    expect(unhandled).not.toHaveBeenCalled();
    api.destroy();
  });
});

describe('column state across columnDefs updates', () => {
  const defs = (): ColDef<{ a: number; b: number; c: number }>[] => [
    { field: 'a' },
    { field: 'b' },
    { field: 'c' },
  ];

  it('keeps user widths, order, pinning and visibility when columnDefs gets a new identity', () => {
    const api = createGrid(host(), { columnDefs: defs(), rowData: [{ a: 1, b: 2, c: 3 }] });
    api.setColumnWidth('a', 300);
    api.moveColumn('c', 0);
    api.setColumnPinned('b', 'right');
    api.setColumnVisible('a', false);
    const before = api.getState().columns;
    api.updateOptions({ columnDefs: defs() });
    expect(api.getState().columns).toEqual(before);
    api.setColumnDefs([...defs(), { field: 'd' as never }]);
    const after = api.getState().columns.map((c) => c.colId);
    expect(after.slice(0, 3)).toEqual(before.map((c) => c.colId));
    expect(after).toContain('d');
    api.resetState();
    expect(api.getState().columns.map((c) => [c.colId, c.width, c.pinned, c.hide])).toEqual([
      ['a', 160, null, false],
      ['b', 160, null, false],
      ['c', 160, null, false],
      ['d', 160, null, false],
    ]);
    api.destroy();
  });
});

describe('date editor', () => {
  it('opens with the local date and keeps Date values as Dates', () => {
    const el = host();
    const row = { d: new Date(2024, 0, 15) };
    const api = createGrid(el, {
      columnDefs: [{ field: 'd', dataType: 'date', editable: true }],
      rowData: [row],
    });
    api.startEditingCell({ rowId: '0', colId: 'd' });
    const input = el.querySelector('.ya-cell-editor-input') as HTMLInputElement;
    expect(input.type).toBe('date');
    expect(input.value).toBe('2024-01-15');
    input.value = '2024-02-01';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(row.d).toBeInstanceOf(Date);
    expect([row.d.getFullYear(), row.d.getMonth(), row.d.getDate()]).toEqual([2024, 1, 1]);
    api.destroy();
  });
});

describe('default row ids with immutable data', () => {
  it('keeps selection when rows are replaced by updated copies', () => {
    const onSelectionChanged = vi.fn();
    const rows = [{ n: 'a' }, { n: 'b' }, { n: 'c' }];
    const api = createGrid(host(), {
      columnDefs: [{ field: 'n' }],
      rowData: rows,
      rowSelection: 'multiple',
      onSelectionChanged,
    });
    api.selectRow('1');
    onSelectionChanged.mockClear();
    api.setRowData(rows.map((r) => ({ ...r })));
    expect(api.getSelectedRows()).toEqual([{ n: 'b' }]);
    expect(onSelectionChanged).not.toHaveBeenCalled();
    api.destroy();
  });
});

describe('row height token in other units', () => {
  it('does not read a rem token as pixels', () => {
    const el = host();
    const rows = Array.from({ length: 500 }, (_, i) => ({ id: i }));
    const api = createGrid(el, { columnDefs: [{ field: 'id' }], rowData: rows });
    (el.querySelector('.ya-grid') as HTMLElement).style.setProperty('--ya-row-height', '2.5rem');
    api.refreshCells();
    const center = el.querySelector('.ya-body-center-inner') as HTMLElement;
    const rendered = center.querySelectorAll('.ya-row').length;
    // jsdom has no layout, so the configured 40px is used rather than 2.5px
    expect(center.style.paddingBottom).toBe(`${(500 - rendered) * 40}px`);
    api.destroy();
  });

  it('shows 0 for the average of an empty set (formatters never receive null)', () => {
    const el = host();
    const summaryFormatter = vi.fn(
      ({ value }: { value: unknown }) => `Avg ${(value as number).toFixed(0)}`,
    );
    const api = createGrid(el, {
      columnDefs: [{ field: 'n' }, { field: 'v', aggFunc: 'avg', summaryFormatter }],
      rowData: [{ n: 'a', v: 1 }],
      pinnedBottomSummary: true,
    });
    api.setQuickFilter('zzz');
    expect(summaryText(el, 'v')).toBe('Avg 0');
    api.destroy();
  });
});
