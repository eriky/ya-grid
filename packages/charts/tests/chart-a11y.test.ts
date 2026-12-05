import { createGrid, type GridApi } from '@stramien/core';
import { afterEach, describe, expect, it } from 'vitest';
import { createChart } from '../src/chart.js';
import { gridCharts } from '../src/plugin/grid-charts-plugin.js';

interface Row {
  id: number;
  region: string;
  revenue: number;
  profit: number;
}

const threeRows = (): Row[] => [
  { id: 1, region: 'EMEA', revenue: 400, profit: 120 },
  { id: 2, region: 'Americas', revenue: 300, profit: 90 },
  { id: 3, region: 'APAC', revenue: 200, profit: 60 },
];

const hosts: HTMLElement[] = [];

function mountHost(): HTMLDivElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  return el;
}

function setupGrid(options: Record<string, unknown> = {}) {
  const el = mountHost();
  const api: GridApi<Row> = createGrid<Row>(el, {
    rowData: threeRows(),
    getRowId: ({ data }) => String(data.id),
    rowSelection: 'multiple',
    columnDefs: [
      { field: 'region', filter: 'set' },
      { field: 'revenue', dataType: 'number' },
      { field: 'profit', dataType: 'number' },
    ],
    ...options,
  });
  return { el, api };
}

const datums = (host: HTMLElement) => [...host.querySelectorAll<SVGElement>('.st-chart-datum')];
const tabStops = (host: HTMLElement) =>
  datums(host).filter((d) => d.getAttribute('tabindex') === '0');
const press = (el: Element, key: string) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const focusedLabel = () => document.activeElement?.getAttribute('aria-label');

afterEach(() => {
  for (const h of hosts) h.remove();
  hosts.length = 0;
});

describe('keyboard access to the points of a chart', () => {
  it.each(['column', 'bar', 'line', 'area', 'pie', 'donut', 'scatter'] as const)(
    'has one tab stop in a %s chart',
    (type) => {
      const host = mountHost();
      const chart = createChart(host, {
        data: threeRows(),
        type,
        category: 'region',
        values: type === 'pie' || type === 'donut' ? ['revenue'] : ['revenue', 'profit'],
        xField: 'revenue',
        yField: 'profit',
      });
      expect(datums(host).length).toBeGreaterThan(1);
      expect(tabStops(host)).toHaveLength(1);
      expect(tabStops(host)[0]).toBe(datums(host)[0]);
      chart.destroy();
    },
  );

  it('moves between points with the arrow keys, Home and End', () => {
    const host = mountHost();
    const chart = createChart(host, {
      data: threeRows(),
      type: 'column',
      category: 'region',
      values: ['revenue'],
    });
    const [first, second, third] = datums(host);
    first!.focus();
    expect(document.activeElement).toBe(first);

    press(first!, 'ArrowRight');
    expect(document.activeElement).toBe(second);
    expect(tabStops(host)).toEqual([second]);

    press(second!, 'ArrowDown');
    expect(document.activeElement).toBe(third);
    press(third!, 'ArrowRight'); // the last one: stays
    expect(document.activeElement).toBe(third);

    press(third!, 'ArrowLeft');
    expect(document.activeElement).toBe(second);
    press(second!, 'ArrowUp');
    expect(document.activeElement).toBe(first);

    press(first!, 'End');
    expect(document.activeElement).toBe(third);
    press(third!, 'Home');
    expect(document.activeElement).toBe(first);
    expect(tabStops(host)).toEqual([first]);
    chart.destroy();
  });

  it('keeps focus on the same point when the chart is drawn again', () => {
    const host = mountHost();
    const chart = createChart(host, {
      data: threeRows(),
      type: 'column',
      category: 'region',
      values: ['revenue', 'profit'],
    });
    const target = datums(host)[3]!; // Americas, Profit
    target.focus();
    const label = target.getAttribute('aria-label');
    expect(label).toContain('Americas');

    chart.refresh();
    expect(document.activeElement).not.toBe(target); // a new element
    expect(focusedLabel()).toBe(label);
    expect(tabStops(host)).toEqual([document.activeElement]);

    // Also when the points around it change
    chart.update({ data: [{ id: 9, region: 'Nordics', revenue: 50, profit: 5 }, ...threeRows()] });
    expect(focusedLabel()).toBe(label);
    chart.destroy();
  });

  it('keeps the tab stop where the user left it, without taking focus', () => {
    const host = mountHost();
    const outside = document.createElement('button');
    host.appendChild(outside);
    const chart = createChart(host, {
      data: threeRows(),
      type: 'column',
      category: 'region',
      values: ['revenue'],
    });
    datums(host)[2]!.focus();
    outside.focus();
    chart.refresh();
    expect(document.activeElement).toBe(outside);
    expect(tabStops(host)[0]!.getAttribute('aria-label')).toContain('APAC');
    chart.destroy();
  });

  it('keeps focus in the chart after Enter filters the grid', () => {
    const { api } = setupGrid();
    const host = mountHost();
    const chart = createChart(host, {
      api,
      clickAction: 'filter',
      category: 'region',
      values: ['revenue'],
    });
    const bar = datums(host)[1]!;
    bar.focus();
    press(bar, 'Enter');
    expect(api.getFilterModel().region).toEqual({ filterType: 'set', values: ['Americas'] });
    chart.refresh();
    expect(focusedLabel()).toContain('Americas');

    // Enter again clears the filter, still from the keyboard
    press(document.activeElement!, 'Enter');
    expect(api.getFilterModel().region).toBeUndefined();
    chart.destroy();
    api.destroy();
  });
});

describe('focus on a slice', () => {
  it('draws a ring over the other slices, for the eye only, and not in an export', () => {
    const host = mountHost();
    const chart = createChart(host, {
      data: threeRows(),
      type: 'pie',
      category: 'region',
      values: ['revenue'],
    });
    const slices = datums(host);
    slices[1]!.focus();
    press(slices[1]!, 'ArrowRight');
    const rings = host.querySelectorAll('.st-chart-focus-ring');
    expect(rings).toHaveLength(1);
    const ring = rings[0]!;
    expect(ring.getAttribute('d')).toBe(slices[2]!.getAttribute('d'));
    expect(ring.parentNode!.lastChild).toBe(ring); // over the slices
    expect(ring.getAttribute('aria-hidden')).toBe('true');
    expect(ring.hasAttribute('tabindex')).toBe(false);
    expect(ring.classList.contains('st-chart-datum')).toBe(false);
    expect(chart.exportSvg()).not.toContain('st-chart-focus-ring');

    slices[2]!.blur();
    expect(host.querySelectorAll('.st-chart-focus-ring')).toHaveLength(0);
    chart.destroy();
  });
});

describe('legend from the keyboard', () => {
  it('keeps focus on the item that switches a series off and on', () => {
    const host = mountHost();
    const chart = createChart(host, {
      data: threeRows(),
      category: 'region',
      values: ['revenue', 'profit'],
    });
    const items = () => [...host.querySelectorAll<HTMLButtonElement>('.st-chart-legend-item')];
    items()[1]!.focus();
    items()[1]!.click();
    expect(items()[1]!.getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe(items()[1]);
    items()[1]!.click();
    expect(items()[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(items()[1]);

    // A drawing for another reason does not move focus into the legend
    const outside = document.createElement('button');
    host.appendChild(outside);
    outside.focus();
    chart.refresh();
    expect(document.activeElement).toBe(outside);
    chart.destroy();
  });
});

describe('what assistive technology gets', () => {
  it('does not hide the points behind an image role', () => {
    const host = mountHost();
    const chart = createChart(host, {
      data: threeRows(),
      category: 'region',
      values: ['revenue'],
      title: 'Revenue',
    });
    const svg = host.querySelector('svg.st-chart-svg')!;
    expect(svg.getAttribute('role')).toBe('graphics-document');
    expect(svg.getAttribute('aria-label')).toBe('Revenue');
    expect(datums(host)[0]!.getAttribute('role')).toBe('graphics-symbol');
    expect(datums(host)[0]!.getAttribute('aria-label')).toBe('EMEA, Revenue: 400');
    chart.destroy();
  });

  it('does not announce the tooltip: the point it belongs to has the same text', () => {
    const host = mountHost();
    const chart = createChart(host, { data: threeRows(), category: 'region', values: ['revenue'] });
    const tooltip = host.querySelector('.st-chart-tooltip')!;
    expect(tooltip.getAttribute('role')).toBeNull();
    expect(tooltip.getAttribute('aria-hidden')).toBe('true');
    chart.destroy();
  });

  it('gives a chart of plain data its values as a table', () => {
    const host = mountHost();
    const chart = createChart(host, {
      data: threeRows(),
      category: 'region',
      values: ['revenue', 'profit'],
      title: 'Sales',
    });
    const table = host.querySelector('.st-chart-data table')!;
    expect(table.querySelector('caption')!.textContent).toBe('Sales');
    expect([...table.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual([
      'Region',
      'Revenue',
      'Profit',
    ]);
    const rows = [...table.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.children].map((c) => c.textContent),
    );
    expect(rows).toEqual([
      ['EMEA', '400', '120'],
      ['Americas', '300', '90'],
      ['APAC', '200', '60'],
    ]);
    expect(table.querySelectorAll('tbody th[scope="row"]')).toHaveLength(3);

    chart.update({ type: 'scatter', xField: 'revenue', yField: 'profit' });
    const scatterHead = [...host.querySelectorAll('.st-chart-data thead th')].map(
      (th) => th.textContent,
    );
    expect(scatterHead).toEqual(['Region', 'Revenue', 'Profit']);
    expect(host.querySelectorAll('.st-chart-data tbody tr')).toHaveLength(3);
    chart.destroy();
  });

  it('caps the table and says how much it shows', () => {
    const host = mountHost();
    const data = Array.from({ length: 250 }, (_, i) => ({ name: `N${i}`, total: i + 1 }));
    const chart = createChart(host, { data, category: 'name', values: ['total'], title: 'Totals' });
    expect(host.querySelectorAll('.st-chart-data tbody tr')).toHaveLength(100);
    expect(host.querySelector('.st-chart-data caption')!.textContent).toBe(
      'Totals. Showing 100 of 250 points',
    );
    chart.destroy();
  });

  it('adds no table to a chart of a grid, which is the table', () => {
    const { api } = setupGrid();
    const host = mountHost();
    const chart = createChart(host, { api, category: 'region', values: ['revenue'] });
    expect(host.querySelector('.st-chart-data table')).toBeNull();
    chart.destroy();
    api.destroy();
  });
});

describe('panel splitter', () => {
  it('reports its size and limits', () => {
    const { el, api } = setupGrid({ plugins: [gridCharts({ open: true })] });
    const splitter = el.querySelector<HTMLElement>('.st-chart-splitter')!;
    expect(splitter.getAttribute('aria-valuenow')).toBe('260');
    expect(splitter.getAttribute('aria-valuemin')).toBe('170');
    expect(splitter.getAttribute('aria-valuemax')).toBe('540');
    splitter.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(splitter.getAttribute('aria-valuenow')).toBe('280');
    api.destroy();
  });
});
