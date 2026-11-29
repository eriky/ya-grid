import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGrid, type GridOptions } from '../src/index.js';
import {
  describeFilterModel,
  formatNumberFilterText,
  parseNumberFilterText,
} from '../src/pipeline/filter-text.js';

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
  vi.useRealTimers();
});

interface Device {
  id: string;
  path: string[];
  name: string;
  devId: string;
  type: string;
  battery: number;
  drift: number;
}

const devices = (): Device[] => [
  { id: 'o1', path: ['o1'], name: 'Anouk Mulder', devId: '', type: '', battery: 0, drift: 0 },
  {
    id: 'd1',
    path: ['o1', 'd1'],
    name: 'Pixel 8a',
    devId: 'mdm:pixel-01',
    type: 'Phone',
    battery: 15,
    drift: 1,
  },
  {
    id: 'd2',
    path: ['o1', 'd2'],
    name: 'Tab S9',
    devId: 'mdm:tab-02',
    type: 'Tablet',
    battery: 55,
    drift: 0,
  },
  {
    id: 'd3',
    path: ['g', 'd3'],
    name: 'Rugged X',
    devId: 'mdm:rug-03',
    type: '',
    battery: 80,
    drift: 1,
  },
];

function grid(extra: Partial<GridOptions<Device>> = {}) {
  const el = host();
  const api = createGrid<Device>(el, {
    rowData: devices(),
    getRowId: ({ data }) => data.id,
    treeData: true,
    getDataPath: (d) => d.path,
    groupDefaultExpanded: -1,
    columnDefs: [
      { field: 'name', cellSubtitle: ({ data }) => data.devId, filter: 'text' },
      { field: 'type', filter: 'set', floatingFilter: true },
      { field: 'battery', dataType: 'number', filter: 'number', floatingFilter: true },
      { field: 'drift', aggFunc: 'sum', filter: 'number' },
    ],
    ...extra,
  });
  const row = (id: string) =>
    el.querySelector<HTMLElement>(
      `.ya-body-viewport .ya-body-center .ya-row[data-ya-row-id$="${id}"]`,
    );
  const cell = (id: string, colId: string) =>
    el.querySelector<HTMLElement>(
      `.ya-body-viewport .ya-row[data-ya-row-id$="${id}"] .ya-cell[data-ya-col-id="${colId}"]`,
    );
  return { el, api, row, cell };
}

describe('tree toggle accessible name', () => {
  it('uses the displayed value for real rows and the path segment for group rows', () => {
    const { api, cell } = grid();
    expect(
      cell('o1', 'name')!.querySelector('.ya-tree-toggle-btn')!.getAttribute('aria-label'),
    ).toBe('Toggle Anouk Mulder');
    expect(
      cell(':g', 'name')!.querySelector('.ya-tree-toggle-btn')!.getAttribute('aria-label'),
    ).toBe('Toggle g');
    api.destroy();
  });

  it('can be configured', () => {
    const { api, cell } = grid({
      treeToggleLabel: ({ label, expanded }) => `${expanded ? 'Collapse' : 'Expand'} ${label}`,
    });
    expect(
      cell('o1', 'name')!.querySelector('.ya-tree-toggle-btn')!.getAttribute('aria-label'),
    ).toBe('Collapse Anouk Mulder');
    api.destroy();
  });
});

describe('tree group aggregates', () => {
  it('re-render when rowData is replaced with new objects', () => {
    const { api, cell } = grid();
    expect(cell(':g', 'drift')!.textContent).toBe('1');
    const next = devices();
    next[3]!.drift = 0;
    api.updateOptions({ rowData: next });
    expect(cell(':g', 'drift')!.textContent).toBe('0');
    api.destroy();
  });
});

describe('tree group aggregates, other changes', () => {
  it('follow removed and added rows, edits and transactions', () => {
    const { api, cell } = grid();
    expect(cell(':o1', 'drift')).toBeNull(); // o1 is a real row, not a group
    expect(cell(':g', 'drift')!.textContent).toBe('1');
    // applyTransaction update
    api.applyTransaction({ update: [{ ...devices()[3]!, drift: 3 }] });
    expect(cell(':g', 'drift')!.textContent).toBe('3');
    // add a row under the same group
    api.applyTransaction({
      add: [
        { id: 'd4', path: ['g', 'd4'], name: 'X', devId: '', type: 'Phone', battery: 1, drift: 2 },
      ],
    });
    expect(cell(':g', 'drift')!.textContent).toBe('5');
    // remove it again
    api.applyTransaction({ remove: [{ id: 'd4' } as Device] });
    expect(cell(':g', 'drift')!.textContent).toBe('3');
    // rowData with one row fewer
    api.updateOptions({
      rowData: devices()
        .filter((d) => d.id !== 'd3')
        .concat([
          {
            id: 'd5',
            path: ['g', 'd5'],
            name: 'Y',
            devId: '',
            type: 'Phone',
            battery: 1,
            drift: 7,
          },
        ]),
    });
    expect(cell(':g', 'drift')!.textContent).toBe('7');
    api.destroy();
  });

  it('follow an edit of a leaf', () => {
    const { api, cell } = grid({
      columnDefs: [
        { field: 'name' },
        { field: 'drift', aggFunc: 'sum', editable: true, dataType: 'number' },
      ],
    });
    api.startEditingCell({ rowId: 'd3', colId: 'drift' });
    const input = cell('d3', 'drift')!.querySelector<HTMLInputElement>('input')!;
    input.value = '4';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(cell(':g', 'drift')!.textContent).toBe('4');
    api.destroy();
  });
});

describe('set filter options', () => {
  it('shows blanks as (Blank), never as the "All" value, and skips blank tree parents', () => {
    const el = host();
    const api = createGrid(el, {
      rowData: [{ t: 'A' }, { t: '' }, { t: null }],
      columnDefs: [{ field: 't', filter: 'set', floatingFilter: true }],
    });
    const select = el.querySelector<HTMLSelectElement>('.ya-floating-select')!;
    expect([...select.options].map((o) => o.value)).toEqual(['', '(Blank)', 'A']);
    api.setColumnFilter('t', { filterType: 'set', values: ['(Blank)'] });
    expect(api.getFilteredRowCount()).toBe(2);
    api.destroy();

    // Tree: the owner row (a parent) has no type; with every leaf typed, no (Blank) choice
    const t = grid({
      rowData: devices().map((d) => (d.id === 'd3' ? { ...d, type: 'Rugged' } : d)),
    });
    const opts = [...t.el.querySelector<HTMLSelectElement>('.ya-floating-select')!.options].map(
      (o) => o.value,
    );
    expect(opts).toEqual(['', 'Phone', 'Rugged', 'Tablet']);
    t.api.destroy();
  });

  it('come from filterValues when given', () => {
    const { el, api } = grid({
      columnDefs: [
        { field: 'name' },
        {
          field: 'type',
          filter: 'set',
          floatingFilter: true,
          filterValues: ['Tablet', 'Phone', 'Watch'],
        },
        {
          field: 'battery',
          filter: 'set',
          floatingFilter: true,
          filterValues: ({ values }) => values.filter((v) => v !== '(Blank)').reverse(),
        },
      ],
    });
    const [typeSel, batSel] = el.querySelectorAll<HTMLSelectElement>('.ya-floating-select');
    expect([...typeSel!.options].map((o) => o.value)).toEqual(['', 'Tablet', 'Phone', 'Watch']);
    expect([...batSel!.options].map((o) => o.value)).toEqual(['', '80', '55', '15', '0']);
    api.destroy();
  });

  it('show "N selected" in the floating dropdown for several values', () => {
    const { el, api } = grid();
    api.setColumnFilter('type', { filterType: 'set', values: ['Phone', 'Tablet'] });
    const select = el.querySelector<HTMLSelectElement>('.ya-floating-select')!;
    expect(select.options[select.selectedIndex]!.textContent).toBe('2 selected');
    expect(select.options[select.selectedIndex]!.hidden).toBe(true);
    // Choosing All still clears it
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(api.getFilterModel().type).toBeUndefined();
    api.destroy();
  });
});

describe('floating number filter', () => {
  it('parses comparisons and ranges', () => {
    expect(parseNumberFilterText('20')).toEqual({
      filterType: 'number',
      operator: 'equals',
      value: 20,
    });
    expect(parseNumberFilterText('<20')).toMatchObject({ operator: 'lessThan', value: 20 });
    expect(parseNumberFilterText('<= 20')).toMatchObject({
      operator: 'lessThanOrEqual',
      value: 20,
    });
    expect(parseNumberFilterText('>50')).toMatchObject({ operator: 'greaterThan', value: 50 });
    expect(parseNumberFilterText('>=1,5')).toMatchObject({
      operator: 'greaterThanOrEqual',
      value: 1.5,
    });
    expect(parseNumberFilterText('!=0')).toMatchObject({ operator: 'notEqual', value: 0 });
    expect(parseNumberFilterText('-5')).toMatchObject({ operator: 'equals', value: -5 });
    expect(parseNumberFilterText('20-10')).toMatchObject({
      operator: 'inRange',
      value: 10,
      valueTo: 20,
    });
    expect(parseNumberFilterText('-5 - 5')).toMatchObject({
      operator: 'inRange',
      value: -5,
      valueTo: 5,
    });
    expect(parseNumberFilterText('')).toBeNull();
    expect(parseNumberFilterText('<')).toBeUndefined();
    expect(parseNumberFilterText('abc')).toBeUndefined();
    for (const text of ['20', '<20', '<=20', '>50', '>=50', '!=0', '10-20']) {
      expect(formatNumberFilterText(parseNumberFilterText(text)!)).toBe(text);
    }
  });

  it('applies typed comparisons and leaves the filter alone on incomplete text', () => {
    vi.useFakeTimers();
    const { el, api } = grid();
    const input = el.querySelector<HTMLInputElement>('.ya-floating-input')!;
    expect(input.type).toBe('text');
    input.value = '<20';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(200);
    expect(api.getFilterModel().battery).toEqual({
      filterType: 'number',
      operator: 'lessThan',
      value: 20,
    });
    input.value = '<';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(200);
    expect(api.getFilterModel().battery).toMatchObject({ operator: 'lessThan', value: 20 });
    api.destroy();
  });
});

describe('active filter summaries in the floating row', () => {
  it('show a filter set in the column menu and clear it', () => {
    const { el, api } = grid();
    api.setColumnFilter('drift', { filterType: 'number', operator: 'lessThan', value: 1 });
    const chip = el.querySelector('.ya-floating-cell .ya-floating-summary')!;
    expect(chip.querySelector('.ya-floating-summary-text')!.textContent).toBe('< 1');
    chip.querySelector<HTMLButtonElement>('.ya-floating-summary-clear')!.click();
    expect(api.getFilterModel().drift).toBeUndefined();
    expect(el.querySelector('.ya-floating-summary')).toBeNull();
    api.destroy();
  });

  it('describe each filter type', () => {
    expect(describeFilterModel({ filterType: 'set', values: ['A'] })).toBe('A');
    expect(describeFilterModel({ filterType: 'set', values: ['A', 'B', 'C'] })).toBe('3 selected');
    expect(
      describeFilterModel({ filterType: 'number', operator: 'inRange', value: 1, valueTo: 5 }),
    ).toBe('1–5');
    expect(describeFilterModel({ filterType: 'text', operator: 'contains', value: 'ab' })).toBe(
      '“ab”',
    );
    expect(
      describeFilterModel({ filterType: 'date', operator: 'before', value: '2026-01-01' }),
    ).toBe('before 2026-01-01');
    expect(describeFilterModel({ filterType: 'text', operator: 'blank' })).toBe('Blank');
  });
});

describe('cellSubtitle', () => {
  it('renders muted next to the value with a full-text tooltip', () => {
    const { api, cell } = grid();
    const c = cell('d1', 'name')!;
    expect(c.querySelector('.ya-cell-value')!.textContent).toBe('Pixel 8a');
    expect(c.querySelector('.ya-cell-subtitle')!.textContent).toBe('mdm:pixel-01');
    expect(c.querySelector<HTMLElement>('.ya-cell-text')!.title).toBe('Pixel 8a · mdm:pixel-01');
    api.destroy();
  });

  it('takes part in the quick filter and the text filter, not in set filters or CSV', () => {
    const { api } = grid({ treeData: false });
    api.setQuickFilter('tab-02');
    expect(api.getFilteredRowCount()).toBe(1);
    api.setQuickFilter('');
    api.setColumnFilter('name', { filterType: 'text', operator: 'contains', value: 'rug-03' });
    expect(api.getFilteredRowCount()).toBe(1);
    api.setColumnFilter('name', { filterType: 'text', operator: 'notContains', value: 'mdm' });
    expect(api.getFilteredRowCount()).toBe(1); // only the owner row has no ID
    api.setFilterModel({});
    expect(api.getDataAsCsv()).not.toContain('mdm:');
    api.destroy();
  });

  it('is passed to custom renderers, also after a live update', () => {
    const seen: Array<string | undefined> = [];
    const { api } = grid({
      treeData: false,
      columnDefs: [
        {
          field: 'name',
          cellSubtitle: ({ data }) => data.devId,
          cellRenderer: (p) => {
            seen.push(p.subtitle);
            return `${p.value}`;
          },
        },
      ],
    });
    expect(seen).toContain('mdm:pixel-01');
    seen.length = 0;
    api.applyTransaction({ update: [{ ...devices()[1]!, devId: 'mdm:pixel-99' }] });
    expect(seen).toEqual(['mdm:pixel-99']);
    api.destroy();
  });

  it('can go below the value', () => {
    const { api, cell } = grid({
      columnDefs: [
        { field: 'name', cellSubtitle: ({ data }) => data.devId, cellSubtitlePosition: 'below' },
      ],
    });
    expect(cell('d1', 'name')!.querySelector('.ya-cell-text-stacked')).not.toBeNull();
    api.destroy();
  });
});

describe('layout options', () => {
  it('set the content-height, page-scroll and sticky attributes', () => {
    const { el, api } = grid({ heightMode: 'content', stickyHeader: { top: '48px' } });
    const root = el.querySelector<HTMLElement>('.ya-grid')!;
    expect(root.dataset.yaHeight).toBe('content');
    expect(root.hasAttribute('data-ya-page-scroll')).toBe(true);
    expect(root.hasAttribute('data-ya-sticky')).toBe(true);
    expect(root.style.getPropertyValue('--ya-sticky-top')).toBe('48px');
    // The header rows sit in one sticky block
    const stack = root.querySelector('.ya-header-stack')!;
    expect(stack.querySelector('.ya-header-root')).not.toBeNull();
    expect(stack.querySelector('.ya-floating-root')).not.toBeNull();

    api.updateOptions({ maxHeight: '400px' });
    expect(root.style.maxHeight).toBe('400px');
    expect(root.hasAttribute('data-ya-page-scroll')).toBe(false);
    expect(root.hasAttribute('data-ya-sticky')).toBe(false);

    api.updateOptions({ heightMode: 'fill', maxHeight: undefined });
    expect(root.dataset.yaHeight).toBeUndefined();
    expect(root.style.maxHeight).toBe('');
    api.destroy();
  });

  it('listen to page scrolling only in page-scroll mode, and stop on destroy', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { api } = grid({ heightMode: 'content' });
    expect(add.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
    api.destroy();
    expect(remove.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
    add.mockRestore();
    remove.mockRestore();
  });

  it('supports the comfortable density', () => {
    const { el, api } = grid({ density: 'comfortable' });
    expect(el.querySelector<HTMLElement>('.ya-grid')!.dataset.yaDensity).toBe('comfortable');
    api.destroy();
  });
});

describe('singleClickEdit', () => {
  it('starts editing on a single click, with a per-column override', () => {
    const { api, cell } = grid({
      treeData: false,
      singleClickEdit: true,
      columnDefs: [
        { field: 'name', editable: true },
        { field: 'type', editable: true, singleClickEdit: false },
      ],
    });
    cell('d1', 'name')!.click();
    expect(cell('d1', 'name')!.classList.contains('ya-cell-editing')).toBe(true);
    api.stopEditing(true);
    cell('d1', 'type')!.click();
    expect(cell('d1', 'type')!.classList.contains('ya-cell-editing')).toBe(false);
    api.destroy();
  });
});
