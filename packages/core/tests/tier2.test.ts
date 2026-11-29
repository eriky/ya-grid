import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ColumnDefItem, createGrid } from '../src/index.js';

interface Staff {
  id: number;
  name: string;
  dept: string;
  salary: number;
  notes: string;
}

const STAFF: Staff[] = [
  {
    id: 1,
    name: 'Alice',
    dept: 'Engineering',
    salary: 100000,
    notes: 'Long wrapped architecture note spanning multiple lines for testing.',
  },
  { id: 2, name: 'Bob', dept: 'Design', salary: 80000, notes: 'Short note' },
  {
    id: 3,
    name: 'Clara',
    dept: 'Engineering',
    salary: 120000,
    notes: 'Another detailed multi-line engineering note.',
  },
];

const GROUPED_COLS: ColumnDefItem<Staff>[] = [
  {
    groupId: 'identity',
    headerName: 'Identity',
    children: [
      {
        field: 'id',
        headerName: 'ID',
        width: 70,
        pinned: 'left',
        dataType: 'number',
        aggFunc: 'count',
      },
      { field: 'name', headerName: 'Name', width: 140, pinned: 'left' },
    ],
  },
  {
    groupId: 'work',
    headerName: 'Work',
    children: [
      { field: 'dept', headerName: 'Dept', width: 120 },
      {
        field: 'salary',
        headerName: 'Salary',
        width: 130,
        dataType: 'number',
        aggFunc: 'avg',
        valueFormatter: ({ value }) => `$${Number(value).toLocaleString('en-US')}`,
      },
      { field: 'notes', headerName: 'Notes', width: 200, wrapText: true, autoHeight: true },
    ],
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

describe('Tier 2 Power Features', () => {
  it('renders multi-level column header groups and recalculates group widths on resize & hide', () => {
    const el = makeHost();
    const api = createGrid<Staff>(el, {
      rowData: STAFF,
      columnDefs: GROUPED_COLS,
      getRowId: ({ data }) => String(data.id),
    });

    const groupRoot = el.querySelector<HTMLElement>('.ya-header-groups-root')!;
    expect(groupRoot.hidden).toBe(false);

    const groupCells = Array.from(el.querySelectorAll<HTMLElement>('.ya-header-group-cell'));
    const identityGroup = groupCells.find((c) => c.textContent === 'Identity')!;
    const workGroup = groupCells.find((c) => c.textContent === 'Work')!;

    expect(identityGroup).toBeTruthy();
    expect(identityGroup.style.width).toBe('210px'); // 70 + 140
    expect(workGroup).toBeTruthy();
    expect(workGroup.style.width).toBe('450px'); // 120 + 130 + 200

    // Resizing a child updates parent group width immediately
    api.setColumnWidth('salary', 180);
    const updatedWork = Array.from(el.querySelectorAll<HTMLElement>('.ya-header-group-cell')).find(
      (c) => c.textContent === 'Work',
    )!;
    expect(updatedWork.style.width).toBe('500px'); // 120 + 180 + 200

    // Hiding a child shrinks parent group
    api.setColumnVisible('dept', false);
    const shrunkWork = Array.from(el.querySelectorAll<HTMLElement>('.ya-header-group-cell')).find(
      (c) => c.textContent === 'Work',
    )!;
    expect(shrunkWork.style.width).toBe('380px'); // 180 + 200

    api.destroy();
  });

  it('applies text wrapping and auto-height classes across rows and cells', () => {
    const el = makeHost();
    const api = createGrid<Staff>(el, {
      rowData: STAFF,
      columnDefs: GROUPED_COLS,
      getRowId: ({ data }) => String(data.id),
    });

    const rows = el.querySelectorAll('.ya-body-center .ya-row');
    expect(rows.length).toBe(3);
    for (const r of rows) {
      expect(r.classList.contains('ya-row-auto-height')).toBe(true);
    }

    const notesCell = el.querySelector('.ya-cell[data-ya-col-id="notes"]')!;
    const deptCell = el.querySelector('.ya-cell[data-ya-col-id="dept"]')!;
    expect(notesCell.classList.contains('ya-cell-wrap')).toBe(true);
    expect(deptCell.classList.contains('ya-cell-wrap')).toBe(false);

    api.destroy();
  });

  it('expands and collapses Master-Detail panels with custom renderer & 3-zone spacers', () => {
    const el = makeHost();
    const onRowDetailToggled = vi.fn();

    const api = createGrid<Staff>(el, {
      rowData: STAFF,
      columnDefs: GROUPED_COLS,
      getRowId: ({ data }) => String(data.id),
      masterDetail: true,
      detailCellRenderer: ({ data }) => {
        const div = document.createElement('div');
        div.className = 'custom-detail-box';
        div.textContent = `Detail:${data.name}:${data.salary}`;
        return div;
      },
      onRowDetailToggled,
    });

    // Expand toggle button is rendered in the detail chevron column
    const firstToggle = el.querySelector<HTMLButtonElement>(
      '.ya-row[data-ya-row-id="1"] .ya-detail-toggle-btn',
    )!;
    expect(firstToggle).toBeTruthy();
    expect(firstToggle.getAttribute('aria-expanded')).toBe('false');

    // Click chevron -> expands row 1
    firstToggle.click();
    expect(api.getExpandedRowIds()).toEqual(['1']);
    expect(onRowDetailToggled).toHaveBeenCalledWith(expect.objectContaining({ expanded: true }));
    expect(el.querySelector('.ya-detail-row .custom-detail-box')?.textContent).toBe(
      'Detail:Alice:100000',
    );
    // Spacers exist in both left and center zones to keep alignment locked
    expect(el.querySelectorAll('.ya-detail-spacer[data-ya-detail-for="1"]').length).toBe(2);

    // Collapse all cleans up detail panel and spacers
    api.collapseAllRows();
    expect(api.getExpandedRowIds()).toEqual([]);
    expect(el.querySelector('.ya-detail-row')).toBeNull();
    expect(el.querySelectorAll('.ya-detail-spacer')).toHaveLength(0);

    api.destroy();
  });

  it('expands detail panel on row click without selecting when expandOnRowClick is true', () => {
    const el = makeHost();
    const api = createGrid<Staff>(el, {
      rowData: STAFF,
      columnDefs: GROUPED_COLS,
      getRowId: ({ data }) => String(data.id),
      masterDetail: true,
      expandOnRowClick: true,
      rowSelection: 'multiple',
      detailCellRenderer: ({ data }) => `Detail:${data.name}`,
    });

    const nameCell = el.querySelector<HTMLElement>(
      '.ya-row[data-ya-row-id="1"] .ya-cell[data-ya-col-id="name"]',
    )!;
    // Clicking the row expands details and does NOT select the row
    nameCell.click();
    expect(api.getExpandedRowIds()).toEqual(['1']);
    expect(api.getSelectedRows()).toHaveLength(0);

    // Clicking the selection checkbox selects the row without collapsing the detail panel
    const checkbox = el.querySelector<HTMLInputElement>(
      '.ya-row[data-ya-row-id="1"] .ya-checkbox',
    )!;
    checkbox.click();
    expect(api.getSelectedRows()).toHaveLength(1);
    expect(api.getExpandedRowIds()).toEqual(['1']);

    // Clicking the row again collapses the detail panel without changing selection
    nameCell.click();
    expect(api.getExpandedRowIds()).toEqual([]);
    expect(api.getSelectedRows()).toHaveLength(1);

    api.destroy();
  });

  it('renders pinned top/bottom summary rows and auto-updates aggFunc values on filter & live edits', () => {
    const el = makeHost();
    const api = createGrid<Staff>(el, {
      rowData: STAFF.map((s) => ({ ...s })),
      columnDefs: GROUPED_COLS,
      getRowId: ({ data }) => String(data.id),
      pinnedTopRowData: [
        { id: 0, name: 'Target', dept: 'All', salary: 150000, notes: 'Benchmark' },
      ],
      pinnedBottomSummary: { label: 'Total/Avg', labelColId: 'name' },
    });

    // Pinned top row rendered
    const topRoot = el.querySelector<HTMLElement>('.ya-pinned-top-root')!;
    expect(topRoot.hidden).toBe(false);
    expect(topRoot.querySelector('.ya-cell[data-ya-col-id="name"]')?.textContent).toBe('Target');
    expect(topRoot.querySelector('.ya-cell[data-ya-col-id="salary"]')?.textContent).toBe(
      '$150,000',
    );

    // Auto-aggregated pinned bottom summary row: count=3, avg=(100k+80k+120k)/3 = 100k
    const bottomRoot = el.querySelector<HTMLElement>('.ya-pinned-bottom-root')!;
    expect(bottomRoot.hidden).toBe(false);
    expect(bottomRoot.querySelector('.ya-cell[data-ya-col-id="id"]')?.textContent).toBe('3');
    expect(bottomRoot.querySelector('.ya-cell[data-ya-col-id="name"]')?.textContent).toBe(
      'Total/Avg',
    );
    expect(bottomRoot.querySelector('.ya-cell[data-ya-col-id="salary"]')?.textContent).toBe(
      '$100,000',
    );

    // Filtering updates pinned bottom summary dynamically: Engineering only -> count=2, avg=$110,000
    api.setQuickFilter('Engineering');
    expect(bottomRoot.querySelector('.ya-cell[data-ya-col-id="id"]')?.textContent).toBe('2');
    expect(bottomRoot.querySelector('.ya-cell[data-ya-col-id="salary"]')?.textContent).toBe(
      '$110,000',
    );

    // Live transaction updates pinned bottom summary dynamically
    api.applyTransaction({ update: [{ ...STAFF[0]!, salary: 140000 }] });
    expect(bottomRoot.querySelector('.ya-cell[data-ya-col-id="salary"]')?.textContent).toBe(
      '$130,000',
    );

    api.destroy();
  });
});
