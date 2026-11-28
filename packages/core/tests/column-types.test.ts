import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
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

    const revCells = host.querySelectorAll('.ya-cell[data-ya-col-id="revenue"]');
    expect(revCells[0]?.textContent).toBe('$142,000');

    const deltaCells = host.querySelectorAll('.ya-cell[data-ya-col-id="delta"]');
    expect(deltaCells[0]?.textContent).toBe('$12,500');
    expect(deltaCells[0]?.classList.contains('ya-num-pos')).toBe(true);
    expect(deltaCells[1]?.textContent).toBe('($3,200)');
    expect(deltaCells[1]?.classList.contains('ya-num-neg')).toBe(true);
    expect(deltaCells[2]?.textContent).toBe('$0');
    expect(deltaCells[2]?.classList.contains('ya-num-zero')).toBe(true);

    const compactCells = host.querySelectorAll('.ya-cell[data-ya-col-id="revCompact"]');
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

    const marginCells = host.querySelectorAll('.ya-cell[data-ya-col-id="margin"]');
    expect(marginCells[0]?.textContent).toBe('+42.5%');
    expect(marginCells[0]?.classList.contains('ya-num-pos')).toBe(true);
    expect(marginCells[1]?.textContent).toBe('-8%');
    expect(marginCells[1]?.classList.contains('ya-num-neg')).toBe(true);

    const loadCells = host.querySelectorAll('.ya-cell[data-ya-col-id="load"]');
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
    expect(bars[0]?.querySelector<HTMLElement>('.ya-bar-fill')?.dataset.tone).toBe('success');
    expect(bars[1]?.querySelector<HTMLElement>('.ya-bar-fill')?.dataset.tone).toBe('danger');
    expect(bars[2]?.querySelector<HTMLElement>('.ya-bar-fill')?.dataset.tone).toBe('warning');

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

    const badges = host.querySelectorAll<HTMLElement>('.ya-badge');
    expect(badges.length).toBe(3);
    expect(badges[0]?.dataset.tone).toBe('success');
    expect(badges[0]?.querySelector('.ya-badge-dot')).not.toBeNull();
    expect(badges[1]?.dataset.tone).toBe('danger');
    expect(badges[2]?.dataset.tone).toBe('warning');

    const boolIcons = host.querySelectorAll<HTMLElement>('.ya-bool-icon');
    expect(boolIcons.length).toBe(3);
    expect(boolIcons[0]?.getAttribute('aria-label')).toBe('Certified');
    expect(boolIcons[0]?.classList.contains('ya-bool-true')).toBe(true);
    expect(boolIcons[1]?.getAttribute('aria-label')).toBe('Pending');
    expect(boolIcons[1]?.classList.contains('ya-bool-false')).toBe(true);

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
      ],
    });

    const areaCells = host.querySelectorAll<HTMLElement>(
      '.ya-cell[data-ya-col-id="trend"] .ya-sparkline-cell',
    );
    expect(areaCells.length).toBe(3);
    expect(areaCells[0]?.dataset.trend).toBe('up');
    expect(areaCells[0]?.querySelector('svg')).not.toBeNull();
    expect(areaCells[0]?.querySelector('.ya-sparkline-value')?.textContent).toBe('22');
    expect(areaCells[1]?.dataset.trend).toBe('down');
    expect(areaCells[2]?.dataset.trend).toBe('flat');

    const barSvgs = host.querySelectorAll<SVGElement>(
      '.ya-cell[data-ya-col-id="trendBars"] svg rect',
    );
    expect(barSvgs.length).toBe(5 + 5 + 3);

    // Sort ascending by latest series value: Beta (11), Gamma (15), Alpha (22)
    api.setSortModel([{ colId: 'trend', sort: 'asc' }]);
    const orderedNames = Array.from(host.querySelectorAll('.ya-cell[data-ya-col-id="name"]')).map(
      (el) => el.textContent,
    );
    expect(orderedNames).toEqual(['Beta', 'Gamma', 'Alpha']);

    api.destroy();
  });
});
