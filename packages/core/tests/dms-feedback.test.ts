import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type CellRendererParams,
  type ComponentMountAdapter,
  createGrid,
  type GridApi,
  type GridOptions,
} from '../src/index.js';

type Row = { id: number; name: string; n: number };

const ROW_HEIGHT = 40;

const makeRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, id) => ({ id, name: `Row ${id}`, n: id }));

let hosts: HTMLElement[] = [];
afterEach(() => {
  for (const el of hosts) el.remove();
  hosts = [];
  vi.restoreAllMocks();
});

function setup(options: Partial<GridOptions<Row>> = {}, viewportHeight = 400) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  const api: GridApi<Row> = createGrid<Row>(el, {
    columnDefs: [{ field: 'name' }, { field: 'n' }],
    rowData: makeRows(1000),
    getRowId: ({ data }) => String(data.id),
    rowHeight: ROW_HEIGHT,
    virtualization: { enabled: true, overscan: 4, threshold: 50 },
    ...options,
  });
  const viewport = el.querySelector('.st-body-viewport') as HTMLDivElement;
  Object.defineProperty(viewport, 'clientHeight', { value: viewportHeight, configurable: true });
  const scrollTo = (top: number) => {
    // Run the frame the scroll schedules once the handler has stored its id
    let frame: FrameRequestCallback | undefined;
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frame = cb;
      return 1;
    });
    viewport.scrollTop = top;
    viewport.dispatchEvent(new Event('scroll'));
    raf.mockRestore();
    frame?.(0);
  };
  scrollTo(0);
  const cell = (rowId: number | string, colId: string) =>
    el.querySelector<HTMLElement>(`.st-row[data-st-row-id="${rowId}"] [data-st-col-id="${colId}"]`);
  const renderedIds = () =>
    [...el.querySelectorAll<HTMLElement>('.st-body-center-inner .st-row')].map(
      (r) => r.dataset.stRowId,
    );
  return { el, api, viewport, scrollTo, cell, renderedIds };
}

describe('initialState pagination', () => {
  it('opens on the saved page, after filtering and sorting', () => {
    const { api } = setup({
      columnDefs: [{ field: 'name', filter: 'text' }, { field: 'n' }],
      rowData: makeRows(50),
      pagination: true,
      initialState: {
        sortModel: [{ colId: 'n', sort: 'desc' }],
        filterModel: { name: { filterType: 'text', operator: 'contains', value: '1' } },
        pagination: { currentPage: 1, pageSize: 10 },
      },
    });
    expect(api.getState().pagination).toEqual({ currentPage: 1, pageSize: 10 });
    // 14 rows contain "1"; the second page holds the last 4 of them, highest n first
    expect(api.getDisplayedRows().map((r) => r.data.n)).toEqual([12, 11, 10, 1]);
  });

  it('keeps a saved page that no longer exists within range', () => {
    const { api } = setup({
      rowData: makeRows(15),
      pagination: true,
      initialState: { pagination: { currentPage: 7, pageSize: 10 } },
    });
    expect(api.getState().pagination?.currentPage).toBe(1);
  });
});

describe('refreshCells', () => {
  it('renders every rendered cell again in place from mutated data', () => {
    const { api, cell } = setup();
    const rows = api.getDisplayedRows();
    const before = cell(2, 'name')!;
    rows[2]!.data.name = 'Changed';
    api.refreshCells();
    expect(cell(2, 'name')).toBe(before);
    expect(before.textContent).toBe('Changed');
  });

  it('renders only the given columns and rows', () => {
    const { api, cell } = setup();
    const rows = api.getDisplayedRows();
    for (const r of rows.slice(0, 3)) {
      r.data.name = `new ${r.data.id}`;
      r.data.n = -1;
    }
    api.refreshCells({ columns: ['name'], rowIds: ['0', '2'] });
    expect(cell(0, 'name')!.textContent).toBe('new 0');
    expect(cell(2, 'name')!.textContent).toBe('new 2');
    expect(cell(1, 'name')!.textContent).toBe('Row 1');
    expect(cell(0, 'n')!.textContent).toBe('0');
  });

  it('updates cell components in place instead of mounting them again', () => {
    const mounts: string[] = [];
    const updates: string[] = [];
    const adapter: ComponentMountAdapter = {
      canMount: (r) => r === 'badge',
      mount: (container, _r, params: CellRendererParams<Row>) => {
        mounts.push(params.data.name);
        container.textContent = params.data.name;
        return {
          update: (p) => {
            updates.push((p.data as Row).name);
            container.textContent = (p.data as Row).name;
          },
          destroy: () => {},
        };
      },
    };
    const { api, cell } = setup({
      columnDefs: [{ field: 'name', cellRenderer: 'badge' as never }, { field: 'n' }],
      componentMountAdapter: adapter,
    });
    const mounted = mounts.length;
    api.getRowNode('1')!.data.name = 'Renamed';
    api.refreshCells({ columns: ['name'] });
    expect(mounts.length).toBe(mounted);
    expect(updates).toContain('Renamed');
    expect(cell(1, 'name')!.textContent).toBe('Renamed');
  });

  it('leaves the cell being edited alone', () => {
    const { el, api } = setup({ defaultColDef: { editable: true } });
    api.startEditingCell({ rowId: '1', colId: 'name' });
    const input = el.querySelector('.st-cell-editor-input') as HTMLInputElement;
    input.value = 'typing';
    api.refreshCells();
    expect(el.querySelector('.st-cell-editor-input')).toBe(input);
    expect(input.value).toBe('typing');
  });
});

describe('getQuickFilterText', () => {
  it('receives the value from the valueGetter', () => {
    const seen: unknown[] = [];
    const { api } = setup({
      rowData: makeRows(3),
      columnDefs: [
        {
          colId: 'live',
          valueGetter: ({ data }) => data.n % 2 === 0,
          getQuickFilterText: ({ value }) => {
            seen.push(value);
            return value ? 'live' : '';
          },
        },
      ],
    });
    api.setQuickFilter('live');
    expect(seen).toEqual(expect.arrayContaining([true, false]));
    expect(api.getDisplayedRows().map((r) => r.data.id)).toEqual([0, 2]);
  });
});

describe('row index attribute', () => {
  it('is on body rows and follows the displayed order', () => {
    const { el, api } = setup({ rowData: makeRows(5) });
    const indexOf = (id: number) =>
      el.querySelector<HTMLElement>(`.st-body-center-inner .st-row[data-st-row-id="${id}"]`)!
        .dataset.stRowIndex;
    expect(indexOf(0)).toBe('0');
    expect(indexOf(4)).toBe('4');
    api.setSortModel([{ colId: 'n', sort: 'desc' }]);
    expect(indexOf(4)).toBe('0');
    expect(indexOf(0)).toBe('4');
  });
});

describe('getRowHeight', () => {
  const tall = (r: Row) => (r.id % 10 === 0 ? 120 : undefined);

  it('sizes each row from its data', () => {
    const { el } = setup({ getRowHeight: ({ data }) => tall(data) });
    const row = (id: number) =>
      el.querySelector<HTMLElement>(`.st-body-center-inner .st-row[data-st-row-id="${id}"]`)!;
    expect(row(0).style.getPropertyValue('--st-row-height')).toBe('120px');
    expect(row(1).style.getPropertyValue('--st-row-height')).toBe('');
  });

  it('counts the heights in the scroll space and the scroll positions', () => {
    const { el, api, viewport } = setup({ getRowHeight: ({ data }) => tall(data) });
    const center = el.querySelector('.st-body-center-inner') as HTMLElement;
    const rendered = center.querySelectorAll('.st-row').length;
    const pad = Number.parseFloat(center.style.paddingBottom);
    // 100 rows of 120px and 900 of 40px in all; the rendered ones are not in the padding
    const renderedHeight = [...center.querySelectorAll<HTMLElement>('.st-row')].reduce(
      (sum, r) => sum + (Number(r.dataset.stRowId) % 10 === 0 ? 120 : 40),
      0,
    );
    expect(rendered).toBeGreaterThan(0);
    expect(pad + renderedHeight).toBe(100 * 120 + 900 * 40);
    // Row 20 starts after rows 0 and 10 (120px each) and 18 rows of 40px
    expect(api.ensureRowVisible('20', 'start')).toBe(true);
    expect(viewport.scrollTop).toBe(2 * 120 + 18 * 40);
  });

  it('uses rowHeight for undefined, zero and invalid results', () => {
    const { el } = setup({
      rowData: makeRows(3),
      getRowHeight: ({ data }) => [undefined, 0, Number.NaN][data.id],
    });
    for (const r of el.querySelectorAll<HTMLElement>('.st-body-center-inner .st-row')) {
      expect(r.style.getPropertyValue('--st-row-height')).toBe('');
    }
  });
});

describe('scroll API', () => {
  it('scrolls a row into view, aligned as asked', () => {
    const { api, viewport, renderedIds } = setup();
    expect(api.ensureRowVisible('500')).toBe(true);
    // auto: scrolled just far enough to show the row at the bottom
    expect(viewport.scrollTop).toBe(501 * ROW_HEIGHT - 400);
    expect(renderedIds()).toContain('500');
    api.ensureRowVisible('500', 'start');
    expect(viewport.scrollTop).toBe(500 * ROW_HEIGHT);
    api.ensureRowVisible('500', 'center');
    expect(viewport.scrollTop).toBe(500 * ROW_HEIGHT + 20 - 200);
    api.ensureRowVisible('500', 'end');
    expect(viewport.scrollTop).toBe(501 * ROW_HEIGHT - 400);
  });

  it('does not scroll for auto when the row is already in view', () => {
    const { api, viewport, scrollTo } = setup();
    scrollTo(4000);
    expect(api.ensureRowVisible('103')).toBe(true);
    expect(viewport.scrollTop).toBe(4000);
  });

  it('clamps at the end and reports rows that are not displayed', () => {
    const { api, viewport } = setup({
      columnDefs: [{ field: 'name', filter: 'text' }, { field: 'n' }],
    });
    api.ensureRowVisible('999', 'start');
    expect(viewport.scrollTop).toBe(1000 * ROW_HEIGHT - 400);
    expect(api.ensureRowVisible('nope')).toBe(false);
    expect(api.ensureIndexVisible(1000)).toBe(false);
    api.setFilterModel({ name: { filterType: 'text', operator: 'equals', value: 'Row 5' } });
    expect(api.ensureRowVisible('6')).toBe(false);
  });

  it('moves to the page of the row first', () => {
    const { api, renderedIds } = setup({ pagination: true, paginationPageSize: 100 });
    expect(api.ensureIndexVisible(250)).toBe(true);
    expect(api.getPaginationState().currentPage).toBe(2);
    expect(renderedIds()).toContain('250');
    expect(api.ensureRowVisible('42', 'start')).toBe(true);
    expect(api.getPaginationState().currentPage).toBe(0);
    expect(renderedIds()).toContain('42');
  });

  it('reads and restores the scroll position', () => {
    const { api, renderedIds, scrollTo } = setup();
    scrollTo(8000);
    expect(api.getScrollPosition()).toEqual({ top: 8000, left: 0 });
    scrollTo(0);
    api.setScrollPosition({ top: 8000 });
    expect(api.getScrollPosition().top).toBe(8000);
    expect(renderedIds()).toContain('200');
  });
});

describe('sticky header in a padded scroll container', () => {
  it("counts the container's top padding into the sticky offset", () => {
    const container = document.createElement('div');
    container.style.overflowY = 'auto';
    container.style.paddingTop = '40px';
    const el = document.createElement('div');
    container.appendChild(el);
    document.body.appendChild(container);
    hosts.push(container);
    const api = createGrid<Row>(el, {
      columnDefs: [{ field: 'name' }],
      rowData: makeRows(5),
      heightMode: 'content',
    });
    const root = el.querySelector<HTMLElement>('.st-grid')!;
    expect(root.style.getPropertyValue('--st-sticky-inset')).toBe('40px');
    api.updateOptions({ stickyHeader: false });
    expect(root.style.getPropertyValue('--st-sticky-inset')).toBe('');
  });
});

describe("theme 'inherit'", () => {
  it('marks the grid so CSS takes the color-scheme from the page', () => {
    const { el, api } = setup({ theme: 'inherit' });
    const root = el.querySelector<HTMLElement>('.st-grid')!;
    expect(root.dataset.stTheme).toBe('inherit');
    api.setTheme('auto');
    expect(root.hasAttribute('data-st-theme')).toBe(false);
  });
});
