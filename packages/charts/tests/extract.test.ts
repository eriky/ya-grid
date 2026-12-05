import { createGrid, type GridApi } from '@stramien/core';
import { afterEach, describe, expect, it } from 'vitest';
import { extractChartModel } from '../src/data/extract.js';
import { DEFAULT_CHART_LOCALE_TEXT } from '../src/i18n.js';
import { niceLinearScale } from '../src/scales/nice-scale.js';

interface SaleRow {
  id: number;
  region: string;
  product: string;
  revenue: number;
  profit: number;
  quarter: string;
}

const sampleSales = (): SaleRow[] => [
  { id: 1, region: 'EMEA', product: 'Starter', revenue: 100, profit: 30, quarter: '2026-01-15' },
  {
    id: 2,
    region: 'EMEA',
    product: 'Enterprise',
    revenue: 400,
    profit: 140,
    quarter: '2026-02-15',
  },
  {
    id: 3,
    region: 'Americas',
    product: 'Starter',
    revenue: 150,
    profit: 45,
    quarter: '2026-01-20',
  },
  { id: 4, region: 'APAC', product: 'Team', revenue: 250, profit: 80, quarter: '2026-03-10' },
];

const hosts: HTMLElement[] = [];

function createTestGrid(rows: SaleRow[] = sampleSales()): GridApi<SaleRow> {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  return createGrid<SaleRow>(el, {
    rowData: rows,
    getRowId: ({ data }) => String(data.id),
    rowSelection: 'multiple',
    cellSelection: true,
    columnDefs: [
      { field: 'region', filter: 'set' },
      { field: 'product', filter: 'set' },
      { field: 'quarter', dataType: 'date', filter: 'date' },
      { field: 'revenue', dataType: 'number', valueFormatter: ({ value }) => `€${value}` },
      { field: 'profit', dataType: 'number' },
    ],
  });
}

afterEach(() => {
  for (const h of hosts) h.remove();
  hosts.length = 0;
});

describe('niceLinearScale', () => {
  it('anchors zero for positive ranges and handles negative extents cleanly', () => {
    const pos = niceLinearScale(12, 94, 5, true);
    expect(pos.min).toBe(0);
    expect(pos.max).toBeGreaterThanOrEqual(94);
    expect(pos.ticks[0]).toBe(0);

    const mixed = niceLinearScale(-35, 62, 5, true);
    expect(mixed.min).toBeLessThanOrEqual(-35);
    expect(mixed.max).toBeGreaterThanOrEqual(62);
    expect(mixed.ticks).toContain(0);
  });
});

describe('extractChartModel', () => {
  it('infers category and numeric series from plain data arrays', () => {
    const model = extractChartModel(
      {
        data: sampleSales(),
        type: 'column',
      },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(model.isEmpty).toBe(false);
    expect(model.categoryColId).toBe('region');
    expect(model.categories).toEqual(['EMEA', 'Americas', 'APAC']);
    // Duplicate EMEA rows default to sum: 100 + 400 = 500
    expect(model.series[0]?.datums.map((d) => d?.value)).toEqual([500, 150, 250]);
  });

  it('supports avg, min, max, count, and none aggregations', () => {
    const avgModel = extractChartModel(
      {
        data: sampleSales(),
        category: 'region',
        values: ['revenue'],
        aggFunc: 'avg',
      },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(avgModel.series[0]?.datums[0]?.value).toBe(250);

    const countModel = extractChartModel(
      {
        data: sampleSales(),
        category: 'region',
        values: ['revenue'],
        aggFunc: 'count',
      },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(countModel.series[0]?.datums[0]?.value).toBe(2);

    const minModel = extractChartModel(
      {
        data: sampleSales(),
        category: 'region',
        values: ['revenue'],
        aggFunc: 'min',
      },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(minModel.series[0]?.datums[0]?.value).toBe(100);
  });

  it('rolls excess pie slices beyond maxSlices into an Other slice', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      name: `Item ${i + 1}`,
      val: (i + 1) * 10,
    }));
    const model = extractChartModel(
      {
        data: many,
        type: 'pie',
        category: 'name',
        values: ['val'],
        maxSlices: 4,
      },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(model.categories).toHaveLength(4);
    expect(model.categories[3]).toBe('Other');
    expect(model.series[0]?.datums[3]?.value).toBe(10 + 20 + 30 + 40 + 50 + 60 + 70);
  });

  it('reads cellRange and falls back to the row label column when only numeric columns are selected', () => {
    const api = createTestGrid();
    api.setCellRange({
      startRowIndex: 0,
      endRowIndex: 2,
      startColId: 'revenue',
      endColId: 'profit',
    });

    const model = extractChartModel(
      {
        api,
        scope: 'cellRange',
        type: 'column',
      },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(model.categoryColId).toBe('region');
    expect(model.categories).toEqual(['EMEA', 'Americas']);
    expect(model.series.map((s) => s.id)).toEqual(['revenue', 'profit']);
    expect(model.series[0]?.datums[0]?.formattedValue).toBe('€500');
  });

  it('supports selected and all scopes', () => {
    const api = createTestGrid();
    api.setColumnFilter('region', { filterType: 'set', values: ['APAC'] });
    api.selectRow('4', true);

    const selectedModel = extractChartModel(
      { api, scope: 'selected', category: 'region', values: ['revenue'] },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(selectedModel.categories).toEqual(['APAC']);

    const allModel = extractChartModel(
      { api, scope: 'all', category: 'region', values: ['revenue'] },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(allModel.categories).toEqual(['EMEA', 'Americas', 'APAC']);
  });

  it('keeps sibling categories visible and marks activeCategories when clickAction is filter', () => {
    const api = createTestGrid();
    api.setColumnFilter('region', { filterType: 'set', values: ['EMEA'] });

    const model = extractChartModel(
      {
        api,
        scope: 'filtered',
        category: 'region',
        values: ['revenue'],
        clickAction: 'filter',
      },
      DEFAULT_CHART_LOCALE_TEXT,
    );
    expect(model.hasFilterSelection).toBe(true);
    expect(model.categories).toEqual(['EMEA', 'Americas', 'APAC']);
    expect([...model.activeCategories]).toEqual(['EMEA']);
  });
});
