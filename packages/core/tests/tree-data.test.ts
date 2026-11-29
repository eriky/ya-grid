import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGrid, type TreeNodeToggledEvent } from '../src/index.js';

interface OrgPerson {
  id: string;
  name: string;
  role: string;
  department: string;
  salary: number;
  orgPath: string[];
}

const ORG_DATA: OrgPerson[] = [
  {
    id: 'ceo',
    name: 'Clara Vance',
    role: 'CEO',
    department: 'Executive',
    salary: 380000,
    orgPath: ['Clara Vance'],
  },
  {
    id: 'vp-eng',
    name: 'Elena Rostova',
    role: 'VP of Engineering',
    department: 'Engineering',
    salary: 280000,
    orgPath: ['Clara Vance', 'Elena Rostova'],
  },
  {
    id: 'lead-platform',
    name: 'Marcus Chen',
    role: 'Platform Lead',
    department: 'Engineering',
    salary: 210000,
    orgPath: ['Clara Vance', 'Elena Rostova', 'Marcus Chen'],
  },
  {
    id: 'ic-alice',
    name: 'Alice Novak',
    role: 'Senior Engineer',
    department: 'Engineering',
    salary: 165000,
    orgPath: ['Clara Vance', 'Elena Rostova', 'Marcus Chen', 'Alice Novak'],
  },
  {
    id: 'ic-ben',
    name: 'Ben Ortiz',
    role: 'Engineer',
    department: 'Engineering',
    salary: 145000,
    orgPath: ['Clara Vance', 'Elena Rostova', 'Marcus Chen', 'Ben Ortiz'],
  },
  {
    id: 'vp-design',
    name: 'Sofia Lindqvist',
    role: 'VP of Design',
    department: 'Design',
    salary: 260000,
    orgPath: ['Clara Vance', 'Sofia Lindqvist'],
  },
  {
    id: 'ic-zoe',
    name: 'Zoe Park',
    role: 'Staff Designer',
    department: 'Design',
    salary: 175000,
    orgPath: ['Clara Vance', 'Sofia Lindqvist', 'Zoe Park'],
  },
];

let hosts: HTMLElement[] = [];

function makeHost(): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  return el;
}

afterEach(() => {
  for (const h of hosts) h.remove();
  hosts = [];
});

describe('Tree Data (hierarchical rows)', () => {
  it('renders an org hierarchy with groupDefaultExpanded, ARIA treegrid attributes, and expand/collapse APIs', () => {
    const el = makeHost();
    const toggled: TreeNodeToggledEvent<OrgPerson>[] = [];

    const api = createGrid<OrgPerson>(el, {
      rowData: ORG_DATA,
      columnDefs: [
        { field: 'name', headerName: 'Name', sortable: true, filter: 'text' },
        { field: 'role', headerName: 'Role', sortable: true, filter: 'text' },
        { field: 'salary', headerName: 'Salary', sortable: true, aggFunc: 'sum' },
      ],
      getRowId: ({ data }) => data.id,
      treeData: true,
      getDataPath: (data) => data.orgPath,
      treeColumnId: 'name',
      groupDefaultExpanded: 1,
      onTreeNodeToggled: (e) => toggled.push(e),
    });

    const surface = el.querySelector('.ya-grid-surface')!;
    expect(surface.getAttribute('role')).toBe('treegrid');

    // groupDefaultExpanded: 1 expands CEO (level 0), showing CEO + 2 VPs
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual(['ceo', 'vp-eng', 'vp-design']);
    expect(api.getExpandedTreeNodeIds()).toEqual(['ceo']);

    const ceoRow = el.querySelector('.ya-row[data-ya-row-id="ceo"]')!;
    expect(ceoRow.getAttribute('aria-level')).toBe('1');
    expect(ceoRow.getAttribute('aria-expanded')).toBe('true');

    const vpEngRow = el.querySelector('.ya-row[data-ya-row-id="vp-eng"]')!;
    expect(vpEngRow.getAttribute('aria-level')).toBe('2');
    expect(vpEngRow.getAttribute('aria-expanded')).toBe('false');

    // Click VP Engineering chevron to expand
    const vpToggle = vpEngRow.querySelector<HTMLButtonElement>('.ya-tree-toggle-btn')!;
    expect(vpToggle).toBeTruthy();
    vpToggle.click();

    expect(api.getDisplayedRows().map((n) => n.id)).toEqual([
      'ceo',
      'vp-eng',
      'lead-platform',
      'vp-design',
    ]);
    expect(toggled).toHaveLength(1);
    expect(toggled[0]!.node.id).toBe('vp-eng');
    expect(toggled[0]!.expanded).toBe(true);

    // Expand all shows all 7 rows; leaf nodes omit aria-expanded
    api.expandAllTreeNodes();
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual([
      'ceo',
      'vp-eng',
      'lead-platform',
      'ic-alice',
      'ic-ben',
      'vp-design',
      'ic-zoe',
    ]);
    const leafRow = el.querySelector('.ya-row[data-ya-row-id="ic-alice"]')!;
    expect(leafRow.getAttribute('aria-level')).toBe('4');
    expect(leafRow.hasAttribute('aria-expanded')).toBe(false);

    // Collapse all shows only root CEO
    api.collapseAllTreeNodes();
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual(['ceo']);
    expect(api.getExpandedTreeNodeIds()).toEqual([]);

    api.destroy();
  });

  it('sorts siblings within each parent level without breaking hierarchy', () => {
    const el = makeHost();
    const api = createGrid<OrgPerson>(el, {
      rowData: ORG_DATA,
      columnDefs: [
        { field: 'name', sortable: true },
        { field: 'salary', sortable: true },
      ],
      getRowId: ({ data }) => data.id,
      treeData: true,
      getDataPath: (data) => data.orgPath,
      groupDefaultExpanded: -1,
    });

    // Sort by name descending: Sofia (VP Design) before Elena (VP Eng), Ben before Alice
    api.setSortModel([{ colId: 'name', sort: 'desc' }]);
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual([
      'ceo',
      'vp-design',
      'ic-zoe',
      'vp-eng',
      'lead-platform',
      'ic-ben',
      'ic-alice',
    ]);

    // Sort by salary ascending: Sofia (260k) before Elena (280k), Ben (145k) before Alice (165k)
    api.setSortModel([{ colId: 'salary', sort: 'asc' }]);
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual([
      'ceo',
      'vp-design',
      'ic-zoe',
      'vp-eng',
      'lead-platform',
      'ic-ben',
      'ic-alice',
    ]);

    api.destroy();
  });

  it('retains ancestors and auto-expands matching branches during quick search and column filters', () => {
    const el = makeHost();
    const api = createGrid<OrgPerson>(el, {
      rowData: ORG_DATA,
      columnDefs: [
        { field: 'name', filter: 'text' },
        { field: 'role', filter: 'text' },
        { field: 'department', filter: 'text' },
      ],
      getRowId: ({ data }) => data.id,
      treeData: true,
      getDataPath: (data) => data.orgPath,
      groupDefaultExpanded: 0, // Start fully collapsed
    });

    expect(api.getDisplayedRows().map((n) => n.id)).toEqual(['ceo']);

    // Search for a deeply nested leaf ("Alice"): ancestors auto-expand to reveal Alice
    api.setQuickFilter('Alice');
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual([
      'ceo',
      'vp-eng',
      'lead-platform',
      'ic-alice',
    ]);
    expect(api.getFilteredRowCount()).toBe(1);

    // User can still collapse a branch while filtered
    api.setTreeNodeExpanded('vp-eng', false);
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual(['ceo', 'vp-eng']);

    // Clearing search restores the default collapsed state
    api.clearAllFilters();
    expect(api.getDisplayedRows().map((n) => n.id)).toEqual(['ceo']);
    expect(api.getFilteredRowCount()).toBe(7);

    api.destroy();
  });

  it('synthesizes filler group rows with aggFunc rollups and avoids double-counting summary totals', () => {
    interface Item {
      id: string;
      name: string;
      path: string[];
      budget: number;
    }
    const items: Item[] = [
      {
        id: '1',
        name: 'API Gateway',
        path: ['Engineering', 'Platform', 'API Gateway'],
        budget: 100,
      },
      {
        id: '2',
        name: 'Auth Service',
        path: ['Engineering', 'Platform', 'Auth Service'],
        budget: 200,
      },
      { id: '3', name: 'Design System', path: ['Design', 'Design System'], budget: 150 },
    ];

    const el = makeHost();
    const api = createGrid<Item>(el, {
      rowData: items,
      columnDefs: [
        { field: 'name', headerName: 'Item', editable: true },
        { field: 'budget', headerName: 'Budget', aggFunc: 'sum' },
      ],
      getRowId: ({ data }) => data.id,
      treeData: true,
      getDataPath: (d) => d.path,
      treeColumnId: 'name',
      groupDefaultExpanded: -1,
      pinnedBottomSummary: true,
    });

    const rows = api.getDisplayedRows();
    // Engineering (synth) -> Platform (synth) -> 1, 2; Design (synth) -> 3
    expect(
      rows.map((r) => ({ key: r.treeGroupKey, group: r.isGroupRow, budget: r.data.budget })),
    ).toEqual([
      { key: 'Engineering', group: true, budget: 300 },
      { key: 'Platform', group: true, budget: 300 },
      { key: 'API Gateway', group: false, budget: 100 },
      { key: 'Auth Service', group: false, budget: 200 },
      { key: 'Design', group: true, budget: 150 },
      { key: 'Design System', group: false, budget: 150 },
    ]);

    // Summary row aggregates only real rows (100 + 200 + 150 = 450, NOT double-counted)
    const summaryBudget = el.querySelector(
      '.ya-pinned-bottom-root .ya-row-pinned-summary [data-ya-col-id="budget"]',
    );
    expect(summaryBudget?.textContent?.trim()).toBe('450');

    // Synthesized group rows are not editable
    const allRows = [...el.querySelectorAll<HTMLElement>('.ya-row[data-ya-row-id]')];
    const engRow = allRows.find((r) => r.dataset.yaRowId === rows[0]!.id)!;
    const engCell = engRow.querySelector<HTMLElement>('.ya-cell[data-ya-col-id="name"]')!;
    expect(engCell.classList.contains('ya-cell-editable')).toBe(false);

    api.destroy();
  });

  it('supports ArrowRight / ArrowLeft tree keyboard navigation on the tree column', () => {
    const el = makeHost();
    const api = createGrid<OrgPerson>(el, {
      rowData: ORG_DATA,
      columnDefs: [
        { field: 'name', headerName: 'Name' },
        { field: 'role', headerName: 'Role' },
      ],
      getRowId: ({ data }) => data.id,
      treeData: true,
      getDataPath: (d) => d.orgPath,
      treeColumnId: 'name',
      groupDefaultExpanded: 0,
    });

    const surface = el.querySelector<HTMLElement>('.ya-grid-surface')!;
    const ceoNameCell = el.querySelector<HTMLElement>(
      '.ya-row[data-ya-row-id="ceo"] .ya-cell[data-ya-col-id="name"]',
    )!;
    ceoNameCell.focus();

    // ArrowRight on collapsed CEO expands CEO
    ceoNameCell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(api.getDisplayedRows().map((r) => r.id)).toEqual(['ceo', 'vp-eng', 'vp-design']);

    // ArrowRight again on already-expanded CEO moves focus to next column ("role")
    const activeCell = document.activeElement as HTMLElement;
    activeCell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect((document.activeElement as HTMLElement).dataset.yaColId).toBe('role');

    // Move to vp-eng name cell and press ArrowLeft (collapsed child -> jumps to parent CEO)
    const vpNameCell = el.querySelector<HTMLElement>(
      '.ya-row[data-ya-row-id="vp-eng"] .ya-cell[data-ya-col-id="name"]',
    )!;
    vpNameCell.focus();
    vpNameCell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(
      (document.activeElement as HTMLElement).closest('.ya-row')?.getAttribute('data-ya-row-id'),
    ).toBe('ceo');

    // ArrowLeft on expanded CEO collapses CEO
    (document.activeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    );
    expect(api.getDisplayedRows().map((r) => r.id)).toEqual(['ceo']);
    expect(surface.getAttribute('role')).toBe('treegrid');

    api.destroy();
  });

  it('updates tree counts on live applyTransaction and toggles cleanly off via updateOptions', () => {
    const el = makeHost();
    const api = createGrid<OrgPerson>(el, {
      rowData: ORG_DATA,
      columnDefs: [{ field: 'name' }, { field: 'role' }],
      getRowId: ({ data }) => data.id,
      treeData: true,
      getDataPath: (d) => d.orgPath,
      groupDefaultExpanded: -1,
    });

    expect(api.getRowNode('lead-platform')?.descendantCount).toBe(2);

    api.applyTransaction({
      add: [
        {
          id: 'ic-new',
          name: 'Nora Hayes',
          role: 'Engineer',
          department: 'Engineering',
          salary: 155000,
          orgPath: ['Clara Vance', 'Elena Rostova', 'Marcus Chen', 'Nora Hayes'],
        },
      ],
    });

    expect(api.getRowNode('lead-platform')?.descendantCount).toBe(3);
    expect(api.getDisplayedRows().some((n) => n.id === 'ic-new')).toBe(true);

    // Disable treeData -> reverts to flat grid and role="grid"
    api.updateOptions({ treeData: false });
    expect(el.querySelector('.ya-grid-surface')?.getAttribute('role')).toBe('grid');
    expect(api.getRowNode('ceo')?.treeLevel).toBeUndefined();

    api.destroy();
  });

  it('places the horizontal scrollbar directly beneath the body viewport and above the pinned summary footer', () => {
    const el = makeHost();
    const api = createGrid<OrgPerson>(el, {
      rowData: ORG_DATA.slice(0, 2),
      columnDefs: [
        { field: 'name', width: 300, pinned: 'left' },
        { field: 'role', width: 400 },
        { field: 'salary', width: 200, aggFunc: 'sum' },
      ],
      pinnedBottomSummary: true,
      pagination: true,
    });

    const surface = el.querySelector('.ya-grid-surface')!;
    const children = [...surface.children];
    const bodyIdx = children.findIndex((c) => c.classList.contains('ya-body-viewport'));
    const hScrollIdx = children.findIndex((c) => c.classList.contains('ya-hscroll'));
    const pinnedBottomIdx = children.findIndex((c) =>
      c.classList.contains('ya-pinned-bottom-root'),
    );

    expect(bodyIdx).toBeGreaterThanOrEqual(0);
    expect(hScrollIdx).toBe(bodyIdx + 1);
    expect(pinnedBottomIdx).toBe(hScrollIdx + 1);

    const listener = vi.fn();
    api.on('treeNodeToggled', listener);
    api.destroy();
  });
});
