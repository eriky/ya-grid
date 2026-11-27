import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ColDef, createGrid, type ServerSideDatasource } from '../src/index.js';

interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
}

const PRODUCTS: Product[] = [
  { id: 1, name: 'Alpha, "Pro"', category: 'Hardware', price: 120 },
  { id: 2, name: 'Beta Suite', category: 'Software', price: 250 },
  { id: 3, name: 'Gamma Sensor', category: 'Hardware', price: 80 },
  { id: 4, name: 'Delta Cloud', category: 'Software', price: 340 },
];

const COLS: ColDef<Product>[] = [
  { field: 'id', headerName: 'ID', width: 80, pinned: 'left', dataType: 'number' },
  {
    field: 'name',
    headerName: 'Name',
    width: 180,
    editable: true,
    validator: ({ value }) => (!String(value ?? '').trim() ? 'Name required' : null),
  },
  {
    field: 'category',
    headerName: 'Category',
    width: 140,
    filter: 'set',
    editable: true,
    cellEditor: 'select',
    cellEditorParams: { values: ['Hardware', 'Software', 'Services'] },
  },
  {
    field: 'price',
    headerName: 'Price',
    width: 120,
    dataType: 'number',
    editable: true,
    validator: ({ value }) => (Number(value) < 0 ? 'Price must be >= 0' : null),
    valueFormatter: ({ value }) => `$${value}`,
  },
];

let host: HTMLDivElement;

afterEach(() => {
  host?.remove();
});

function makeHost(): HTMLDivElement {
  host = document.createElement('div');
  document.body.appendChild(host);
  return host;
}

describe('Tier 1 Production Features', () => {
  it('virtualizes large datasets so only a windowed slice of DOM rows is rendered', () => {
    const bigData: Product[] = Array.from({ length: 5000 }, (_, i) => ({
      id: i + 1,
      name: `Product ${i + 1}`,
      category: i % 2 === 0 ? 'Hardware' : 'Software',
      price: 100 + (i % 500),
    }));

    const el = makeHost();
    const api = createGrid<Product>(el, {
      rowData: bigData,
      columnDefs: COLS,
      getRowId: ({ data }) => String(data.id),
      pagination: false,
      virtualization: { enabled: true, overscan: 5, threshold: 50 },
    });

    const renderedCenterRows = el.querySelectorAll('.ya-body-center .ya-row');
    expect(api.getDisplayedRows()).toHaveLength(5000);
    // Viewport defaults to 480px / 40px = 12 visible + 10 overscan = 22 rows (far fewer than 5000!)
    expect(renderedCenterRows.length).toBeGreaterThan(10);
    expect(renderedCenterRows.length).toBeLessThan(60);

    // Bottom spacer accounts for remaining unrendered rows
    const centerInner = el.querySelector<HTMLElement>('.ya-body-center-inner')!;
    expect(Number.parseInt(centerInner.style.paddingBottom, 10)).toBeGreaterThan(150000);

    api.destroy();
  });

  it('persists and restores full grid state (columns, sort, filter, search, pagination) and resets cleanly', () => {
    const el = makeHost();
    const onStateChanged = vi.fn();
    const api = createGrid<Product>(el, {
      rowData: PRODUCTS,
      columnDefs: COLS,
      getRowId: ({ data }) => String(data.id),
      globalSearch: true,
      columnChooser: true,
      pagination: true,
      paginationPageSize: 2,
      onStateChanged,
    });

    api.setColumnWidth('name', 260);
    api.setColumnPinned('price', 'right');
    api.setColumnVisible('category', false);
    api.setSortModel([{ colId: 'price', sort: 'desc' }]);
    api.setQuickFilter('Hardware');

    const snapshot = api.getState();
    expect(onStateChanged).toHaveBeenCalled();
    expect(snapshot.sortModel).toEqual([{ colId: 'price', sort: 'desc' }]);
    expect(snapshot.quickFilterText).toBe('Hardware');
    expect(snapshot.columns.find((c) => c.colId === 'name')?.width).toBe(260);
    expect(snapshot.columns.find((c) => c.colId === 'category')?.hide).toBe(true);
    expect(snapshot.columns.find((c) => c.colId === 'price')?.pinned).toBe('right');

    // Reset layout & filters
    api.resetState();
    expect(api.getQuickFilter()).toBe('');
    expect(api.getSortModel()).toEqual([]);
    expect(api.getColumns().find((c) => c.colId === 'category')?.hide).toBe(false);

    // Re-apply saved snapshot
    api.applyState(snapshot);
    expect(api.getQuickFilter()).toBe('Hardware');
    expect(api.getColumns().find((c) => c.colId === 'name')?.width).toBe(260);
    expect(api.getColumns().find((c) => c.colId === 'category')?.hide).toBe(true);

    // Column chooser button is rendered in toolbar
    expect(el.querySelector('.ya-column-chooser-btn')).toBeTruthy();

    api.destroy();
  });

  it('exports RFC-4180 escaped CSV respecting filters, sort order, visibility, and onlySelected', () => {
    const el = makeHost();
    const api = createGrid<Product>(el, {
      rowData: PRODUCTS,
      columnDefs: COLS,
      getRowId: ({ data }) => String(data.id),
      rowSelection: 'multiple',
      csvExport: true,
    });

    api.setSortModel([{ colId: 'id', sort: 'asc' }]);
    api.setColumnVisible('category', false);

    const csvAll = api.getDataAsCsv();
    const lines = csvAll.split('\r\n');
    expect(lines[0]).toBe('ID,Name,Price');
    // Name contains comma and quotes -> properly RFC-4180 escaped
    expect(lines[1]).toBe('1,"Alpha, ""Pro""",$120');

    api.selectRow('2', true);
    const csvSelected = api.getDataAsCsv({ onlySelected: true });
    expect(csvSelected.split('\r\n')).toEqual(['ID,Name,Price', '2,Beta Suite,$250']);

    expect(el.querySelector('.ya-export-csv-btn')).toBeTruthy();

    api.destroy();
  });

  it('supports inline cell editing with validation, cellValueChanged event, and Undo/Redo', () => {
    const el = makeHost();
    const onCellValueChanged = vi.fn();
    const rows = PRODUCTS.map((p) => ({ ...p }));
    const api = createGrid<Product>(el, {
      rowData: rows,
      columnDefs: COLS,
      getRowId: ({ data }) => String(data.id),
      enableCellChangeFlash: true,
      onCellValueChanged,
    });

    const priceCell = el.querySelector<HTMLElement>(
      '.ya-row[data-ya-row-id="2"] .ya-cell[data-ya-col-id="price"]',
    )!;
    priceCell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

    const input = priceCell.querySelector<HTMLInputElement>('.ya-cell-editor-input')!;
    expect(input).toBeTruthy();
    expect(input.value).toBe('250');

    // Invalid value triggers validation error and keeps editor open
    input.value = '-10';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(priceCell.querySelector('.ya-cell-editor-error')?.textContent).toBe(
      'Price must be >= 0',
    );
    expect(rows[1]!.price).toBe(250);

    // Valid value commits cleanly
    input.value = '300';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(rows[1]!.price).toBe(300);
    expect(onCellValueChanged).toHaveBeenCalledWith(
      expect.objectContaining({
        colId: 'price',
        oldValue: 250,
        newValue: 300,
        source: 'edit',
      }),
    );

    // Undo reverts value
    expect(api.canUndo()).toBe(true);
    expect(api.undoCellEditing()).toBe(true);
    expect(rows[1]!.price).toBe(250);
    expect(api.canRedo()).toBe(true);

    // Redo reapplies value
    expect(api.redoCellEditing()).toBe(true);
    expect(rows[1]!.price).toBe(300);

    api.destroy();
  });

  it('preserves cell DOM nodes on row click selection so double-clicking custom-rendered cells opens the editor reliably', () => {
    const el = makeHost();
    const rows = PRODUCTS.map((p) => ({ ...p }));
    const api = createGrid<Product>(el, {
      rowData: rows,
      columnDefs: COLS,
      getRowId: ({ data }) => String(data.id),
      rowSelection: 'multiple',
      componentMountAdapter: {
        canMount: (_r, colId) => colId === 'price',
        mount: (container, _r, params) => {
          const wrap = document.createElement('div');
          wrap.className = 'custom-price-bar';
          wrap.textContent = params.formattedValue;
          container.appendChild(wrap);
          return { destroy: () => wrap.remove() };
        },
      },
    });

    const priceCell = el.querySelector<HTMLElement>(
      '.ya-row[data-ya-row-id="1"] .ya-cell[data-ya-col-id="price"]',
    )!;
    const customInner = priceCell.querySelector<HTMLElement>('.custom-price-bar')!;

    // Simulate click 1 of double-click (toggles row selection)
    customInner.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(api.getSelectedRows().map((r) => r.id)).toEqual([1]);
    // Cell and custom component MUST stay mounted in-place so dblclick fires cleanly
    expect(el.querySelector('.ya-row[data-ya-row-id="1"] .ya-cell[data-ya-col-id="price"]')).toBe(
      priceCell,
    );
    expect(priceCell.querySelector('.custom-price-bar')).toBe(customInner);

    // Simulate dblclick on the custom component child
    customInner.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    const editor = priceCell.querySelector<HTMLInputElement>('.ya-cell-editor-input')!;
    expect(editor).toBeTruthy();
    expect(editor.value).toBe('120');

    editor.value = '175';
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(rows[0]!.price).toBe(175);
    expect(priceCell.querySelector('.custom-price-bar')?.textContent).toBe('$175');

    api.destroy();
  });

  it('fetches rows asynchronously in serverSide mode, supports search/sort/page, and handles errors with retry', async () => {
    const el = makeHost();
    let shouldFail = false;

    const getRows = vi.fn(async (req) => {
      if (shouldFail) {
        throw new Error('Backend 503');
      }
      const filtered = req.quickFilterText
        ? PRODUCTS.filter((p) => p.name.toLowerCase().includes(req.quickFilterText.toLowerCase()))
        : PRODUCTS;
      return {
        rows: filtered.slice(req.startRow, req.endRow),
        totalRows: filtered.length,
      };
    });

    const datasource: ServerSideDatasource<Product> = { getRows };

    const api = createGrid<Product>(el, {
      rowData: [],
      columnDefs: COLS,
      getRowId: ({ data }) => String(data.id),
      rowModelType: 'serverSide',
      serverSideDatasource: datasource,
      pagination: true,
      paginationPageSize: 2,
    });

    // Wait for initial async fetch
    await vi.waitFor(() => {
      expect(api.getDisplayedRows()).toHaveLength(2);
    });
    expect(api.getPaginationState()).toMatchObject({
      totalRows: 4,
      totalPages: 2,
      currentPage: 0,
    });

    // Go to page 2
    api.goToNextPage();
    await vi.waitFor(() => {
      expect(api.getDisplayedRows()[0]?.data.id).toBe(3);
    });

    // Trigger server error -> overlay displays error + Retry button
    shouldFail = true;
    api.setQuickFilter('Delta');
    await vi.waitFor(() => {
      expect(el.querySelector('.ya-overlay')?.textContent).toContain('Backend 503');
    });

    // Retry recovers cleanly
    shouldFail = false;
    el.querySelector<HTMLButtonElement>('.ya-overlay button')!.click();
    await vi.waitFor(() => {
      expect(api.getDisplayedRows()).toHaveLength(1);
      expect(api.getDisplayedRows()[0]?.data.name).toBe('Delta Cloud');
    });

    api.destroy();
  });
});
