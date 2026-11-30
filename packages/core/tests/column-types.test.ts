import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  actionsColumn,
  badgeColumn,
  barColumn,
  booleanColumn,
  createBuiltInColumnTypes,
  createGrid,
  currencyColumn,
  percentColumn,
  sparklineColumn,
  VANILLA_RENDERER_SYMBOL,
} from '../src/index.js';

interface MetricRow {
  id: number;
  name: string;
  revenue: number;
  delta: number;
  margin: number;
  load: number;
  status: string;
  verified: boolean;
  trend: number[];
}

const SAMPLE_ROWS: MetricRow[] = [
  {
    id: 1,
    name: 'Alpha',
    revenue: 142000,
    delta: 12500,
    margin: 0.425,
    load: 68,
    status: 'Healthy',
    verified: true,
    trend: [10, 14, 13, 18, 22],
  },
  {
    id: 2,
    name: 'Beta',
    revenue: 98500,
    delta: -3200,
    margin: -0.08,
    load: 96,
    status: 'At Risk',
    verified: false,
    trend: [25, 22, 19, 15, 11],
  },
  {
    id: 3,
    name: 'Gamma',
    revenue: 120000,
    delta: 0,
    margin: 0.25,
    load: 86,
    status: 'Watch',
    verified: true,
    trend: [15, 15, 15],
  },
];

describe('columnTypes & built-in column presets', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    host.style.width = '1200px';
    host.style.height = '500px';
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
  });

  it('resolves defaultColDef -> columnTypes (in order, nested, cycle-safe) -> colDef', () => {
    const api = createGrid<MetricRow>(host, {
      rowData: SAMPLE_ROWS,
      defaultColDef: { sortable: true, width: 120, align: 'left' },
      columnTypes: {
        baseNum: { dataType: 'number', align: 'right', width: 140 },
        currency: { type: 'baseNum', width: 160 },
        cyclicA: { type: 'cyclicB', resizable: false },
        cyclicB: { type: 'cyclicA', movable: false },
      },
      columnDefs: [
        { field: 'name', type: 'nonExistent' },
        { field: 'revenue', type: ['baseNum', 'currency'] },
        { field: 'delta', type: 'currency', width: 200 },
        { field: 'load', type: 'cyclicA' },
      ],
    });

    const cols = api.getColumns();
    expect(cols.find((c) => c.colId === 'name')?.width).toBe(120);

    const rev = cols.find((c) => c.colId === 'revenue')!;
    expect(rev.dataType).toBe('number');
    expect(rev.align).toBe('right');
    expect(rev.width).toBe(160);

    const delta = cols.find((c) => c.colId === 'delta')!;
    expect(delta.align).toBe('right');
    expect(delta.width).toBe(200);

    const load = cols.find((c) => c.colId === 'load')!;
    expect(load.resizable).toBe(false);
    expect(load.movable).toBe(false);

    // Updating columnTypes via updateOptions re-resolves columns
    api.updateOptions({
      columnTypes: {
        baseNum: { dataType: 'number', align: 'center', width: 150 },
        currency: { type: 'baseNum', width: 175 },
      },
    });
    expect(api.getColumns().find((c) => c.colId === 'revenue')?.width).toBe(175);
    expect(api.getColumns().find((c) => c.colId === 'revenue')?.align).toBe('center');

    api.destroy();
  });

  it('formats standard, accounting, compact, and sign-colored currency columns', () => {
    const api = createGrid<MetricRow>(host, {
      rowData: SAMPLE_ROWS,
      columnTypes: {
        ...createBuiltInColumnTypes<MetricRow>(),
        compactUsd: currencyColumn<MetricRow>({ compact: true }),
      },
      columnDefs: [
        { field: 'revenue', type: 'currency' },
        { field: 'delta', type: 'accounting' },
        { colId: 'revCompact', field: 'revenue', type: 'compactUsd' },
      ],
    });

    const revCells = host.querySelectorAll('.st-cell[data-st-col-id="revenue"]');
    expect(revCells[0]?.textContent).toBe('$142,000');

    const deltaCells = host.querySelectorAll('.st-cell[data-st-col-id="delta"]');
    expect(deltaCells[0]?.textContent).toBe('$12,500');
    expect(deltaCells[0]?.classList.contains('st-num-pos')).toBe(true);
    expect(deltaCells[1]?.textContent).toBe('($3,200)');
    expect(deltaCells[1]?.classList.contains('st-num-neg')).toBe(true);
    expect(deltaCells[2]?.textContent).toBe('$0');
    expect(deltaCells[2]?.classList.contains('st-num-zero')).toBe(true);

    const compactCells = host.querySelectorAll('.st-cell[data-st-col-id="revCompact"]');
    expect(compactCells[0]?.textContent).toBe('$142K');

    api.destroy();
  });

  it('formats percentColumn for both unit (0-1) and percent (0-100) scales', () => {
    const api = createGrid<MetricRow>(host, {
      rowData: SAMPLE_ROWS,
      columnDefs: [
        {
          field: 'margin',
          ...percentColumn<MetricRow>({
            scale: 'unit',
            signDisplay: 'exceptZero',
            colorizeSign: true,
          }),
        },
        {
          field: 'load',
          ...percentColumn<MetricRow>({ scale: 'percent' }),
        },
      ],
    });

    const marginCells = host.querySelectorAll('.st-cell[data-st-col-id="margin"]');
    expect(marginCells[0]?.textContent).toBe('+42.5%');
    expect(marginCells[0]?.classList.contains('st-num-pos')).toBe(true);
    expect(marginCells[1]?.textContent).toBe('-8%');
    expect(marginCells[1]?.classList.contains('st-num-neg')).toBe(true);

    const loadCells = host.querySelectorAll('.st-cell[data-st-col-id="load"]');
    expect(loadCells[0]?.textContent).toBe('68%');

    api.destroy();
  });

  it('renders accessible progressbar cells with threshold tones in barColumn', () => {
    const barPreset = barColumn<MetricRow>({
      min: 0,
      max: 100,
      thresholds: { warn: 85, danger: 95 },
    });
    expect(VANILLA_RENDERER_SYMBOL in (barPreset.cellRenderer as object)).toBe(true);

    const api = createGrid<MetricRow>(host, {
      rowData: SAMPLE_ROWS,
      columnDefs: [{ field: 'load', ...barPreset }],
    });

    const bars = host.querySelectorAll('[role="progressbar"]');
    expect(bars.length).toBe(3);
    expect(bars[0]?.getAttribute('aria-valuenow')).toBe('68');
    expect(bars[0]?.querySelector<HTMLElement>('.st-bar-fill')?.dataset.tone).toBe('success');
    expect(bars[1]?.querySelector<HTMLElement>('.st-bar-fill')?.dataset.tone).toBe('danger');
    expect(bars[2]?.querySelector<HTMLElement>('.st-bar-fill')?.dataset.tone).toBe('warning');

    api.destroy();
  });

  it('renders themed badges and boolean indicators', () => {
    const api = createGrid<MetricRow>(host, {
      rowData: SAMPLE_ROWS,
      columnDefs: [
        {
          field: 'status',
          ...badgeColumn<MetricRow>({
            dot: true,
            map: { Healthy: 'success', Watch: 'warning', 'At Risk': 'danger' },
          }),
        },
        {
          field: 'verified',
          ...booleanColumn<MetricRow>({ trueLabel: 'Certified', falseLabel: 'Pending' }),
        },
      ],
    });

    const badges = host.querySelectorAll<HTMLElement>('.st-badge');
    expect(badges.length).toBe(3);
    expect(badges[0]?.dataset.tone).toBe('success');
    expect(badges[0]?.querySelector('.st-badge-dot')).not.toBeNull();
    expect(badges[1]?.dataset.tone).toBe('danger');
    expect(badges[2]?.dataset.tone).toBe('warning');

    const boolIcons = host.querySelectorAll<HTMLElement>('.st-bool-icon');
    expect(boolIcons.length).toBe(3);
    expect(boolIcons[0]?.getAttribute('aria-label')).toBe('Certified');
    expect(boolIcons[0]?.classList.contains('st-bool-true')).toBe(true);
    expect(boolIcons[1]?.getAttribute('aria-label')).toBe('Pending');
    expect(boolIcons[1]?.classList.contains('st-bool-false')).toBe(true);

    api.destroy();
  });

  it('renders inline SVG sparklines (area, line, bar) with trend coloring and sorts by latest value', () => {
    const api = createGrid<MetricRow>(host, {
      rowData: SAMPLE_ROWS,
      columnDefs: [
        { field: 'name' },
        {
          field: 'trend',
          ...sparklineColumn<MetricRow>({ variant: 'area', showLastValue: true }),
        },
        {
          colId: 'trendBars',
          field: 'trend',
          ...sparklineColumn<MetricRow>({ variant: 'bar', trendColor: true }),
        },
        {
          colId: 'trendLine',
          field: 'trend',
          ...sparklineColumn<MetricRow>({ variant: 'line', color: 'rgb(1, 2, 3)' }),
        },
      ],
    });

    const areaCells = host.querySelectorAll<HTMLElement>(
      '.st-cell[data-st-col-id="trend"] .st-sparkline-cell',
    );
    expect(areaCells.length).toBe(3);
    expect(areaCells[0]?.dataset.trend).toBe('up');
    expect(areaCells[0]?.querySelector('svg')).not.toBeNull();
    expect(areaCells[0]?.querySelector('.st-sparkline-value')?.textContent).toBe('22');
    expect(areaCells[1]?.dataset.trend).toBe('down');
    expect(areaCells[2]?.dataset.trend).toBe('flat');

    const barSvgs = host.querySelectorAll<SVGElement>(
      '.st-cell[data-st-col-id="trendBars"] svg rect',
    );
    expect(barSvgs.length).toBe(5 + 5 + 3);

    // Line variant: one stroke path (no filled area) plus the last-point dot; a fixed color
    // disables trend coloring
    const lineCells = host.querySelectorAll<HTMLElement>(
      '.st-cell[data-st-col-id="trendLine"] .st-sparkline-cell',
    );
    expect(lineCells.length).toBe(3);
    const linePaths = lineCells[0]!.querySelectorAll('svg path');
    expect(linePaths.length).toBe(1);
    expect(linePaths[0]?.getAttribute('fill')).toBe('none');
    expect(linePaths[0]?.getAttribute('d')).toMatch(/^M2\.0 \d+(\.\d)? (L[\d.]+ [\d.]+ ?){4}$/);
    expect(lineCells[0]!.querySelectorAll('svg circle').length).toBe(1);
    expect(lineCells[0]!.dataset.trend).toBeUndefined();
    expect(lineCells[0]!.style.color).toBe('rgb(1, 2, 3)');

    // Sort ascending by latest series value: Beta (11), Gamma (15), Alpha (22)
    api.setSortModel([{ colId: 'trend', sort: 'asc' }]);
    const orderedNames = Array.from(host.querySelectorAll('.st-cell[data-st-col-id="name"]')).map(
      (el) => el.textContent,
    );
    expect(orderedNames).toEqual(['Beta', 'Gamma', 'Alpha']);

    api.destroy();
  });

  it('keeps empty and missing sparkline series last in both ascending and descending sorts (#5)', () => {
    const rowsWithBlanks: MetricRow[] = [
      { ...SAMPLE_ROWS[0]!, id: 1, name: 'Empty', trend: [] },
      { ...SAMPLE_ROWS[0]!, id: 2, name: 'Low', trend: [1, 5] },
      { ...SAMPLE_ROWS[0]!, id: 3, name: 'Missing', trend: null as unknown as number[] },
      { ...SAMPLE_ROWS[0]!, id: 4, name: 'High', trend: [10, 40] },
      { ...SAMPLE_ROWS[0]!, id: 5, name: 'Mid', trend: [20, 20] },
    ];

    const api = createGrid<MetricRow>(host, {
      rowData: rowsWithBlanks,
      columnDefs: [{ field: 'name' }, { field: 'trend', ...sparklineColumn<MetricRow>() }],
    });

    api.setSortModel([{ colId: 'trend', sort: 'asc' }]);
    expect(api.getDisplayedRows().map((n) => n.data.name)).toEqual([
      'Low',
      'Mid',
      'High',
      'Empty',
      'Missing',
    ]);

    api.setSortModel([{ colId: 'trend', sort: 'desc' }]);
    expect(api.getDisplayedRows().map((n) => n.data.name)).toEqual([
      'High',
      'Mid',
      'Low',
      'Empty',
      'Missing',
    ]);

    api.destroy();
  });

  it('supports ColDef.sortBlanksLast with custom comparators without altering opt-out comparators', () => {
    interface OptRow {
      id: number;
      score: number | null;
    }
    const rows: OptRow[] = [
      { id: 1, score: null },
      { id: 2, score: 10 },
      { id: 3, score: 30 },
    ];

    const api = createGrid<OptRow>(host, {
      rowData: rows,
      columnDefs: [
        {
          colId: 'blanksLast',
          field: 'score',
          sortBlanksLast: true,
          comparator: (a, b) => Number(a) - Number(b),
        },
      ],
    });

    api.setSortModel([{ colId: 'blanksLast', sort: 'asc' }]);
    expect(api.getDisplayedRows().map((n) => n.data.id)).toEqual([2, 3, 1]);

    api.setSortModel([{ colId: 'blanksLast', sort: 'desc' }]);
    expect(api.getDisplayedRows().map((n) => n.data.id)).toEqual([3, 2, 1]);

    api.destroy();
  });

  it('renders actionsColumn buttons with icons, dynamic disabled/hidden, and stops row click propagation', () => {
    const onRowClicked = vi.fn();
    const onInspect = vi.fn();
    const onDelete = vi.fn();

    const preset = actionsColumn<MetricRow>({
      actions: [
        {
          id: 'inspect',
          label: 'Inspect row',
          icon: 'view',
          iconOnly: true,
          onClick: ({ data }) => onInspect(data.id),
        },
        {
          id: 'custom',
          label: 'Flag',
          icon: '★',
          hidden: ({ data }) => data.id === 3,
          onClick: () => {},
        },
        {
          id: 'delete',
          label: 'Delete row',
          icon: 'delete',
          iconOnly: true,
          tone: 'danger',
          disabled: ({ data }) => data.id === 2,
          onClick: ({ api, data }) => {
            onDelete(data.id);
            api.applyTransaction({ remove: [data] });
          },
        },
      ],
    });

    expect(preset.sortable).toBe(false);
    expect(preset.filter).toBe(false);
    expect(preset.searchable).toBe(false);
    expect(preset.editable).toBe(false);
    expect(VANILLA_RENDERER_SYMBOL in (preset.cellRenderer as object)).toBe(true);

    const api = createGrid<MetricRow>(host, {
      rowData: SAMPLE_ROWS,
      getRowId: ({ data }) => String(data.id),
      rowSelection: { mode: 'multiple', enableClickSelection: true },
      onRowClicked,
      columnDefs: [{ field: 'name' }, { colId: 'actions', headerName: 'Actions', ...preset }],
    });

    const row1Inspect = host.querySelector<HTMLButtonElement>(
      '.st-row[data-st-row-id="1"] button[data-st-action="inspect"]',
    )!;
    expect(row1Inspect.getAttribute('aria-label')).toBe('Inspect row');
    expect(row1Inspect.querySelector('svg.st-action-icon')).not.toBeNull();
    expect(row1Inspect.querySelector('.st-action-label')).toBeNull();

    // Clicking an action button invokes onClick without bubbling to row click or row selection
    row1Inspect.click();
    expect(onInspect).toHaveBeenCalledWith(1);
    expect(onRowClicked).not.toHaveBeenCalled();
    expect(api.getSelectedRows().length).toBe(0);

    // Row 2 delete button is disabled; the listener's guard ignores clicks that still reach
    // it (jsdom's .click() is a no-op on disabled buttons, so dispatch the event directly)
    const row2Delete = host.querySelector<HTMLButtonElement>(
      '.st-row[data-st-row-id="2"] button[data-st-action="delete"]',
    )!;
    expect(row2Delete.disabled).toBe(true);
    row2Delete.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(onRowClicked).not.toHaveBeenCalled();

    // Row 3 hides the custom action button
    expect(
      host.querySelector('.st-row[data-st-row-id="3"] button[data-st-action="custom"]'),
    ).toBeNull();

    // Row 1 delete removes the row cleanly via applyTransaction
    const row1Delete = host.querySelector<HTMLButtonElement>(
      '.st-row[data-st-row-id="1"] button[data-st-action="delete"]',
    )!;
    row1Delete.click();
    expect(onDelete).toHaveBeenCalledWith(1);
    expect(api.getDisplayedRows().map((n) => n.data.id)).toEqual([2, 3]);

    // The actions column is left out of CSV export entirely
    expect(api.getDataAsCsv()).toBe('Name\r\nBeta\r\nGamma');

    api.destroy();
  });
});
