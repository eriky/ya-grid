import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  actionsColumn,
  booleanColumn,
  type ColDef,
  createGrid,
  currencyColumn,
  percentColumn,
  sparklineColumn,
} from '../src/index.js';

interface Row {
  id: number;
  name: string;
  delta: number;
  pct: number;
  note?: string;
  flag?: unknown;
  trend?: unknown;
}

const ROWS: Row[] = [
  { id: 1, name: 'Alpha', delta: 12500, pct: 3.2 },
  { id: 2, name: 'Beta', delta: -1250, pct: -5 },
  { id: 3, name: 'Gamma', delta: 0, pct: 0 },
];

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

function svgMarkup(el: Element | null | undefined): string {
  return el?.querySelector('svg')?.outerHTML ?? '';
}

describe('CSV export of formatted signed numbers (bug 1)', () => {
  it('does not prefix currency / percent text formatted from numeric raw values', () => {
    const api = createGrid<Row>(host, {
      rowData: ROWS,
      columnDefs: [
        { field: 'name' },
        { field: 'delta', ...currencyColumn<Row>() },
        { field: 'pct', ...percentColumn<Row>({ signDisplay: 'always' }) },
      ],
    });
    expect(api.getDataAsCsv()).toBe(
      ['Name,Delta,Pct', 'Alpha,"$12,500",+3.2%', 'Beta,"-$1,250",-5%', 'Gamma,$0,+0%'].join(
        '\r\n',
      ),
    );
    api.destroy();
  });

  it('accepts numeric-string raw values formatted by a preset', () => {
    const api = createGrid<{ v: string }>(host, {
      rowData: [{ v: '-1250' }],
      columnDefs: [{ field: 'v', ...currencyColumn<{ v: string }>() }],
    });
    expect(api.getDataAsCsv({ skipHeader: true })).toBe('"-$1,250"');
    api.destroy();
  });

  it('still neutralises formula-like text, headers and hostile formatter output', () => {
    const rows = [
      { name: 'a', note: "=cmd|' /C calc'!A0", delta: 1 },
      { name: 'b', note: '-2+3', delta: 2 },
      { name: 'c', note: '@SUM(A1)', delta: 3 },
      { name: 'd', note: '+1', delta: 4 },
    ];
    const api = createGrid<(typeof rows)[number]>(host, {
      rowData: rows,
      columnDefs: [
        { field: 'note', headerName: '=Total' },
        {
          colId: 'evilEq',
          field: 'delta',
          headerName: 'E1',
          valueFormatter: ({ data }) => `=HYPERLINK("x","${data.name}")`,
        },
        {
          colId: 'evilExpr',
          field: 'delta',
          headerName: 'E3',
          valueFormatter: () => '-1+A1',
        },
        {
          colId: 'evilDash',
          field: 'delta',
          headerName: 'E2',
          valueFormatter: () => "-1+cmd|' /C calc'!A0",
        },
      ],
    });
    const lines = api.getDataAsCsv().split('\r\n');
    expect(lines[0]).toBe("'=Total,E1,E3,E2");
    expect(lines[1]).toBe(
      `'=cmd|' /C calc'!A0,"'=HYPERLINK(""x"",""a"")",'-1+A1,'-1+cmd|' /C calc'!A0`,
    );
    expect(lines[2]?.startsWith("'-2+3,")).toBe(true);
    expect(lines[3]?.startsWith("'@SUM(A1),")).toBe(true);
    expect(lines[4]?.startsWith('+1,')).toBe(true);
    api.destroy();
  });
});

describe('actionsColumn is excluded from CSV (bug 2)', () => {
  it('omits the actions column via suppressCsvExport', () => {
    const preset = actionsColumn<Row>({
      actions: [{ id: 'edit', label: 'Edit', onClick: () => {} }],
    });
    expect(preset.suppressCsvExport).toBe(true);
    const api = createGrid<Row>(host, {
      rowData: ROWS,
      columnDefs: [{ field: 'name' }, { colId: 'actions', headerName: 'Actions', ...preset }],
    });
    expect(api.getDataAsCsv()).toBe('Name\r\nAlpha\r\nBeta\r\nGamma');
    // Explicit columnIds cannot re-include a suppressed column.
    expect(api.getDataAsCsv({ columnIds: ['name', 'actions'], skipHeader: true })).toBe(
      'Alpha\r\nBeta\r\nGamma',
    );
    api.destroy();
  });

  it('honours suppressCsvExport on any column and can be overridden back to false', () => {
    const api = createGrid<Row>(host, {
      rowData: ROWS.slice(0, 1),
      columnTypes: { internal: { suppressCsvExport: true } },
      columnDefs: [
        { field: 'name' },
        { field: 'delta', type: 'internal' },
        { field: 'pct', type: 'internal', suppressCsvExport: false },
      ],
    });
    expect(api.getDataAsCsv()).toBe('Name,Pct\r\nAlpha,3.2');
    api.destroy();
  });
});

describe('columnTypes resolution order (bug 3)', () => {
  const columnTypes = {
    baseNum: { dataType: 'number' as const, align: 'right' as const, width: 140 },
    currency: { type: 'baseNum', width: 160 },
    cycA: { type: 'cycB', width: 111, resizable: false },
    cycB: { type: 'cycA', width: 222, movable: false },
    self: { type: 'self', width: 333 },
  };

  it('applies sibling types left-to-right even when an earlier type extends a later one', () => {
    const api = createGrid<Row>(host, {
      rowData: ROWS,
      columnTypes,
      columnDefs: [
        { field: 'delta', type: ['currency', 'baseNum'] },
        { field: 'pct', type: ['baseNum', 'currency'] },
      ],
    });
    const cols = api.getColumns();
    expect(cols.find((c) => c.colId === 'delta')?.width).toBe(140);
    expect(cols.find((c) => c.colId === 'pct')?.width).toBe(160);
    api.destroy();
  });

  it('terminates on real cycles (a -> b -> a, self-reference)', () => {
    const api = createGrid<Row>(host, {
      rowData: ROWS,
      columnTypes,
      columnDefs: [
        { field: 'delta', type: 'cycA' },
        { field: 'pct', type: 'self' },
      ],
    });
    const cols = api.getColumns();
    const delta = cols.find((c) => c.colId === 'delta')!;
    expect(delta.width).toBe(111);
    expect(delta.resizable).toBe(false);
    expect(delta.movable).toBe(false);
    expect(cols.find((c) => c.colId === 'pct')?.width).toBe(333);
    api.destroy();
  });
});

describe('sparkline comparator (bug 4)', () => {
  const cmp = sparklineColumn<Row>().comparator as (a: unknown, b: unknown) => number;

  it('never returns NaN and places empty series after non-empty ones', () => {
    expect(cmp([], [])).toBe(0);
    expect(cmp(undefined, null)).toBe(0);
    expect(cmp([], [1])).toBeGreaterThan(0);
    expect(cmp([1], [])).toBeLessThan(0);
    expect(cmp([1, 2], [5, 2])).toBe(0);
    expect(cmp([1, 3], [2])).toBeGreaterThan(0);
    expect(cmp([-1e308], [1e308])).toBeLessThan(0);
  });

  it('keeps multi-sort tiebreaks working for rows with empty series', () => {
    const rows: Row[] = [
      { id: 1, name: 'Delta', delta: 0, pct: 0, trend: [] },
      { id: 2, name: 'Bravo', delta: 0, pct: 0, trend: [4] },
      { id: 3, name: 'Charlie', delta: 0, pct: 0, trend: undefined },
      { id: 4, name: 'Alpha', delta: 0, pct: 0, trend: [] },
    ];
    const api = createGrid<Row>(host, {
      rowData: rows,
      columnDefs: [{ field: 'name' }, { field: 'trend', ...sparklineColumn<Row>() }],
    });
    const names = () => api.getDisplayedRows().map((n) => n.data.name);
    api.setSortModel([
      { colId: 'trend', sort: 'asc' },
      { colId: 'name', sort: 'asc' },
    ]);
    expect(names()).toEqual(['Bravo', 'Alpha', 'Charlie', 'Delta']);
    api.setSortModel([
      { colId: 'trend', sort: 'desc' },
      { colId: 'name', sort: 'asc' },
    ]);
    const desc = names();
    expect(desc.filter((n) => n !== 'Bravo')).toEqual(['Alpha', 'Charlie', 'Delta']);
    api.destroy();
  });
});

describe('fraction digit options (bug 5)', () => {
  it('raises maximumFractionDigits to minimumFractionDigits when only min is set', () => {
    const pct = percentColumn<Row>({ minimumFractionDigits: 2 });
    const cur = currencyColumn<Row>({ minimumFractionDigits: 3 });
    const fmt = (def: Partial<ColDef<Row, number>>, value: number) =>
      def.valueFormatter?.({ value } as never);
    expect(fmt(pct, 12.5)).toBe('12.50%');
    expect(fmt(cur, 1.25)).toBe('$1.250');
  });

  it('clamps an inconsistent maximumFractionDigits up to the minimum', () => {
    const cur = currencyColumn<Row>({ minimumFractionDigits: 3, maximumFractionDigits: 1 });
    const pct = percentColumn<Row>({ minimumFractionDigits: 2, maximumFractionDigits: 0 });
    expect(cur.valueFormatter?.({ value: 1.25 } as never)).toBe('$1.250');
    expect(pct.valueFormatter?.({ value: 7 } as never)).toBe('7.00%');
  });
});

describe('actionsColumn keyboard / icons (bugs 6, 7)', () => {
  it('removes action buttons from the native tab order', () => {
    const api = createGrid<Row>(host, {
      rowData: ROWS,
      columnDefs: [
        { field: 'name' },
        {
          colId: 'actions',
          ...actionsColumn<Row>({
            actions: [
              { id: 'a', label: 'A', onClick: () => {} },
              { id: 'b', label: 'B', disabled: true, onClick: () => {} },
            ],
          }),
        },
      ],
    });
    const buttons = host.querySelectorAll<HTMLButtonElement>('.st-actions-cell .st-action-btn');
    expect(buttons.length).toBe(6);
    for (const btn of buttons) {
      expect(btn.tabIndex).toBe(-1);
      expect(btn.getAttribute('tabindex')).toBe('-1');
    }
    api.destroy();
  });

  it('renders Object.prototype names such as "constructor" as text icons', () => {
    const api = createGrid<Row>(host, {
      rowData: ROWS.slice(0, 1),
      columnDefs: [
        {
          colId: 'actions',
          ...actionsColumn<Row>({
            actions: [
              { id: 'c', label: 'C', icon: 'constructor', onClick: () => {} },
              { id: 't', label: 'T', icon: 'toString', onClick: () => {} },
              { id: 'p', label: 'P', icon: '__proto__', onClick: () => {} },
            ],
          }),
        },
      ],
    });
    const icons = Array.from(host.querySelectorAll('.st-action-btn .st-action-icon'));
    expect(icons.map((i) => [i.tagName.toLowerCase(), i.textContent])).toEqual([
      ['span', 'constructor'],
      ['span', 'toString'],
      ['span', '__proto__'],
    ]);
    api.destroy();
  });
});

describe('booleanColumn string values (bug 7)', () => {
  it('treats "false", "0", "no", "off" and "" as false in renderer and formatter', () => {
    const values: unknown[] = ['false', ' FALSE ', '0', 'No', 'off', '', 'true', 'yes', 1, true, 0];
    const expected = ['N', 'N', 'N', 'N', 'N', 'N', 'Y', 'Y', 'Y', 'Y', 'N'];
    const rows: Row[] = values.map((flag, i) => ({ id: i, name: `r${i}`, delta: 0, pct: 0, flag }));
    const api = createGrid<Row>(host, {
      rowData: rows,
      columnDefs: [
        {
          field: 'flag',
          ...booleanColumn<Row>({ style: 'text', trueLabel: 'Y', falseLabel: 'N' }),
        },
      ],
    });
    const rendered = Array.from(host.querySelectorAll('.st-cell[data-st-col-id="flag"]')).map(
      (c) => c.textContent,
    );
    expect(rendered).toEqual(expected);
    expect(api.getDataAsCsv({ skipHeader: true }).split('\r\n')).toEqual(expected);
    api.destroy();
  });
});

describe('sparkline edge cases (bugs 7, 9)', () => {
  const variants = ['area', 'line', 'bar'] as const;
  const series: Record<string, unknown> = {
    empty: [],
    single: [5],
    withNaN: [1, Number.NaN, 'x', 3, Number.POSITIVE_INFINITY],
    huge: [-1e308, 1e308, 0],
    hugeSame: [1e308, 1e308],
  };

  it('renders every variant without NaN/Infinity coordinates', () => {
    const rows: Row[] = Object.entries(series).map(([name, trend], i) => ({
      id: i,
      name,
      delta: 0,
      pct: 0,
      trend,
    }));
    const api = createGrid<Row>(host, {
      rowData: rows,
      getRowId: ({ data }) => data.name,
      columnDefs: [
        { field: 'name' },
        ...variants.map((variant) => ({
          colId: variant,
          field: 'trend',
          ...sparklineColumn<Row>({ variant }),
        })),
      ],
    });

    for (const variant of variants) {
      const cell = (name: string) =>
        host.querySelector(
          `.st-row[data-st-row-id="${name}"] .st-cell[data-st-col-id="${variant}"]`,
        );

      expect(cell('empty')?.querySelector('svg')).toBeNull();

      for (const name of ['single', 'withNaN', 'huge', 'hugeSame']) {
        const markup = svgMarkup(cell(name));
        expect(markup, `${variant}/${name}`).not.toBe('');
        expect(markup, `${variant}/${name}`).not.toMatch(/NaN|Infinity/);
      }
    }

    // single point: one dot for line/area, one bar for bar
    expect(cell2(host, 'single', 'line')?.querySelectorAll('circle').length).toBe(1);
    expect(cell2(host, 'single', 'line')?.querySelectorAll('path').length).toBe(0);
    expect(cell2(host, 'single', 'bar')?.querySelectorAll('rect').length).toBe(1);
    // NaN / non-numeric / Infinity entries are dropped: 2 bars
    expect(cell2(host, 'withNaN', 'bar')?.querySelectorAll('rect').length).toBe(2);
    api.destroy();
  });
});

function cell2(root: HTMLElement, rowId: string, colId: string) {
  return root.querySelector(
    `.st-row[data-st-row-id="${rowId}"] .st-cell[data-st-col-id="${colId}"]`,
  );
}

describe('adapter re-export parity (bug 8)', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const pkgs = resolve(here, '../..');
  const read = (p: string) => readFileSync(resolve(pkgs, p), 'utf8');

  const namesIn = (block: string) =>
    block
      .split(',')
      .map((s) =>
        s
          .replace(/\/\/.*$/gm, '')
          .replace(/^\s*type\s+/, '')
          .trim(),
      )
      .filter(Boolean);

  const coreIndex = read('core/src/index.ts');
  const typeBlock = /export type \{([^}]*)\} from '\.\/api\/types\.js'/.exec(coreIndex)?.[1] ?? '';
  const presetBlock =
    /export \{([^}]*)\} from '\.\/columns\/column-types\.js'/.exec(coreIndex)?.[1] ?? '';
  // Adapter plumbing that applications never need to name.
  const INTERNAL = new Set(['ComponentMountAdapter', 'MountedComponentHandle']);
  const expected = [...namesIn(typeBlock), ...namesIn(presetBlock)].filter((n) => !INTERNAL.has(n));

  it('found the core export lists', () => {
    expect(expected).toContain('ValueFormatterParams');
    expect(expected).toContain('markVanillaRenderer');
  });

  for (const file of ['react/src/index.ts', 'vue/src/index.ts', 'angular/src/public-api.ts']) {
    it(`${file} re-exports every public core type and preset helper`, () => {
      const src = read(file);
      const missing = expected.filter((name) => !new RegExp(`\\b${name}\\b`).test(src));
      expect(missing).toEqual([]);
    });
  }
});
