/**
 * Showcase grids for the playground tabs, shared by the four demos (each app has a copy of
 * this file; keep them identical). Each showcase is plain grid options, so every adapter can
 * render it: `<StramienGrid {...options}>`, `v-bind="options"`, Angular inputs, or
 * `createGrid(el, options)`.
 */
import {
  badgeColumn,
  barColumn,
  type ColumnDefItem,
  type CursorDatasource,
  currencyColumn,
  type GridApi,
  type GridOptions,
  percentColumn,
  relativeTimeColumn,
  sparklineColumn,
  toneColumn,
} from '@stramien/core';

/** Rows of any showcase: each grid has its own row type. */
// biome-ignore lint/suspicious/noExplicitAny: the tabs render grids with different row types
export type AnyRow = any;

export interface Showcase {
  id: string;
  title: string;
  tagline: string;
  /** Things to try, shown above the grid. */
  tryThis: string[];
  /** Fresh grid options (new data) each time the tab opens. */
  createOptions: () => Partial<GridOptions<AnyRow>>;
  /** Few rows: the grid takes the height of its rows (`heightMode: 'content'`). */
  fitContent?: boolean;
  /** Live updates and the like, started on grid ready; returns a stop function. */
  start?: (api: GridApi<AnyRow>) => () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(items: readonly T[], rand: () => number): T =>
  items[Math.floor(rand() * items.length)]!;

const isoDay = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

// ---------------------------------------------------------------- Devices (IoT fleet)

export interface Device {
  id: number;
  name: string;
  site: string;
  status: 'online' | 'offline' | 'maintenance';
  battery: number;
  signal: number;
  temps: number[];
  lastSeen: number;
  firmware: string;
}

const SITES = ['Amsterdam HQ', 'Rotterdam Port', 'Berlin Lab', 'Lisbon Office', 'Oslo Depot'];
const KINDS = ['Thermostat', 'Door sensor', 'Air quality', 'Water meter', 'Smart plug', 'Camera'];

function makeDevices(count: number): Device[] {
  const rand = mulberry32(42);
  return Array.from({ length: count }, (_, i) => {
    const status = rand() < 0.12 ? 'offline' : rand() < 0.08 ? 'maintenance' : 'online';
    const base = 18 + rand() * 6;
    return {
      id: 1000 + i,
      name: `${pick(KINDS, rand)} ${String(i + 1).padStart(3, '0')}`,
      site: pick(SITES, rand),
      status,
      battery: Math.round(rand() < 0.15 ? rand() * 25 : 30 + rand() * 70),
      signal: Math.round(15 + rand() * 85),
      temps: Array.from({ length: 12 }, () => Math.round((base + (rand() - 0.5) * 4) * 10) / 10),
      lastSeen:
        Date.now() -
        Math.round((status === 'offline' ? 3_600 + rand() * 200_000 : rand() * 600) * 1000),
      firmware: `v${2 + Math.floor(rand() * 2)}.${Math.floor(rand() * 10)}.${Math.floor(rand() * 20)}`,
    };
  });
}

const devicesShowcase: Showcase = {
  id: 'devices',
  title: 'Devices',
  tagline:
    'A live IoT fleet: colored values, rows that slide into place, links and a search syntax.',
  tryThis: [
    'Search for battery<20, status:offline or site:"berlin lab".',
    'Watch live updates move rows: the grid is sorted by battery.',
    'Rest the pointer on a cut-off firmware value, or open a column menu for its summary.',
    'Right-click a device, or make the window narrow to see the rows as cards.',
  ],
  createOptions: () => {
    const columnDefs: ColumnDefItem<Device>[] = [
      { field: 'name', headerName: 'Device', pinned: 'left', width: 170, filter: 'text' },
      {
        field: 'status',
        width: 140,
        filter: 'set',
        ...badgeColumn<Device>({
          dot: true,
          map: { online: 'success', offline: 'danger', maintenance: 'warning' },
        }),
      },
      {
        field: 'battery',
        width: 110,
        dataType: 'number',
        filter: 'number',
        align: 'right',
        valueFormatter: ({ value }) => (value == null ? '' : `${value}%`),
        ...toneColumn({ below: { 15: 'danger', 30: 'warning' } }),
        enableCellChangeFlash: true,
      },
      {
        field: 'signal',
        width: 110,
        dataType: 'number',
        align: 'right',
        valueFormatter: ({ value }) => (value == null ? '' : `${value}%`),
        ...toneColumn({ below: { 25: 'danger', 50: 'warning' }, style: 'dot' }),
      },
      {
        field: 'temps',
        headerName: 'Temperature 12h',
        width: 150,
        ...sparklineColumn<Device>({ variant: 'line', width: 80, height: 20, showLastValue: true }),
      },
      { field: 'lastSeen', headerName: 'Last seen', width: 140, ...relativeTimeColumn<Device>() },
      { field: 'site', width: 150, filter: 'set' },
      {
        field: 'firmware',
        width: 96,
        tooltip: ({ data }) => `Firmware ${data.firmware} on ${data.name}`,
      },
    ];
    return {
      rowData: makeDevices(240),
      columnDefs,
      getRowId: ({ data }) => String(data.id),
      globalSearch: { placeholder: 'Search… try battery<20 or status:offline' },
      columnChooser: true,
      initialSortModel: [{ colId: 'battery', sort: 'asc' }],
      rowClassRules: { 'demo-row-offline': ({ data }) => data.status === 'offline' },
      getRowHref: ({ data }) => `#devices/${data.id}`,
      contextMenu: true,
      cardLayout: true,
      rowSelection: 'multiple',
    };
  },
  start: (api) => {
    const rand = mulberry32(7);
    const timer = setInterval(() => {
      const rows = api.getDisplayedRows().map((n) => n.data as Device);
      if (rows.length === 0) return;
      const updates: Device[] = [];
      for (let k = 0; k < 4; k++) {
        const d = pick(rows, rand);
        const drained = d.battery - (1 + Math.floor(rand() * 6));
        updates.push({
          ...d,
          battery: drained <= 0 ? 100 : drained,
          signal: Math.max(5, Math.min(100, d.signal + Math.round((rand() - 0.5) * 12))),
          temps: [...d.temps.slice(1), Math.round((d.temps.at(-1)! + (rand() - 0.5)) * 10) / 10],
          lastSeen: d.status === 'offline' ? d.lastSeen : Date.now(),
        });
      }
      api.applyTransactionAsync({ update: updates });
    }, 1800);
    return () => clearInterval(timer);
  },
};

// ---------------------------------------------------------------- Tasks (sprint board)

export interface Task {
  id: number;
  title: string;
  status: 'Todo' | 'In progress' | 'Review' | 'Done';
  owner: string;
  points: number;
  due: string;
}

const STATUSES = ['Todo', 'In progress', 'Review', 'Done'] as const;
const OWNERS = ['Anna', 'Bram', 'Chen', 'Dewi', 'Emre'];

function makeTasks(): Task[] {
  const titles = [
    'Write the release notes',
    'Fix login redirect loop',
    'Design the onboarding emails',
    'Migrate the billing webhooks',
    'Add dark mode to settings',
    'Review accessibility audit',
    'Speed up the search index',
    'Clean up feature flags',
    'Plan the Q3 roadmap review',
    'Ship the mobile card view',
    'Translate the help center',
    'Rotate the API keys',
  ];
  const rand = mulberry32(11);
  return titles.map((title, i) => ({
    id: i + 1,
    title,
    status: STATUSES[Math.min(3, Math.floor(rand() * 4.4))]!,
    owner: pick(OWNERS, rand),
    points: pick([1, 2, 3, 5, 8, 13], rand),
    due: isoDay(Math.round(rand() * 20) - 6),
  }));
}

const tasksShowcase: Showcase = {
  id: 'tasks',
  title: 'Tasks',
  tagline: 'A sprint backlog you order by dragging, with editing, undo and a right-click menu.',
  fitContent: true,
  tryThis: [
    'Drag a row by its grip, or focus a cell and press Alt+↑ / Alt+↓.',
    'Double-click a cell to edit it; Ctrl/Cmd+Z undoes.',
    'Overdue dates are red, due within three days amber; done tasks are greyed out.',
    'Right-click a task: Mark as done, Duplicate, Delete.',
  ],
  createOptions: () => {
    const today = isoDay(0);
    const soon = isoDay(3);
    const columnDefs: ColumnDefItem<Task>[] = [
      {
        colId: 'drag',
        rowDrag: true,
        headerName: '',
        width: 44,
        pinned: 'left',
        sortable: false,
        resizable: false,
        cardHidden: true,
      },
      {
        field: 'title',
        width: 280,
        editable: true,
        validator: ({ value }) => (String(value ?? '').trim() ? null : 'A task needs a title'),
      },
      {
        field: 'status',
        width: 140,
        editable: true,
        cellEditor: 'select',
        cellEditorParams: { values: [...STATUSES] },
        ...badgeColumn<Task>({
          map: { Todo: 'neutral', 'In progress': 'info', Review: 'purple', Done: 'success' },
        }),
      },
      {
        field: 'owner',
        width: 120,
        editable: true,
        cellEditor: 'select',
        cellEditorParams: { values: OWNERS },
      },
      {
        field: 'points',
        width: 100,
        dataType: 'number',
        align: 'right',
        editable: true,
        cellEditor: 'number',
        cellEditorParams: { min: 1, max: 13, step: 1 },
        aggFunc: 'sum',
      },
      {
        field: 'due',
        width: 130,
        dataType: 'date',
        filter: 'date',
        editable: true,
        cellEditor: 'date',
        cellTone: ({ value, data }) =>
          data.status === 'Done'
            ? undefined
            : String(value) < today
              ? 'danger'
              : String(value) <= soon
                ? 'warning'
                : undefined,
      },
    ];
    return {
      rowData: makeTasks(),
      columnDefs,
      getRowId: ({ data }) => String(data.id),
      rowDragManaged: true,
      fitColumns: true,
      getRowClass: ({ data }) => (data.status === 'Done' ? 'demo-row-done' : undefined),
      pinnedBottomSummary: { label: 'Total', labelColId: 'title' },
      getContextMenuItems: ({ data, node, api, defaultItems }) => [
        {
          label: 'Mark as done',
          disabled: data.status === 'Done',
          action: () => api.applyTransaction({ update: [{ ...data, status: 'Done' }] }),
        },
        {
          label: 'Duplicate',
          action: () =>
            api.applyTransaction({
              add: [{ ...data, id: Date.now(), title: `${data.title} (copy)` }],
              addIndex: node.sourceIndex + 1,
            }),
        },
        'separator',
        ...defaultItems,
        'separator',
        { label: 'Delete', danger: true, action: () => api.applyTransaction({ remove: [data] }) },
      ],
    };
  },
};

// ---------------------------------------------------------------- Sales (finance)

export interface Sale {
  id: number;
  region: string;
  country: string;
  rep: string;
  product: string;
  units: number;
  price: number;
  revenue: number;
  margin: number;
  target: number;
}

const COUNTRIES: Record<string, string[]> = {
  EMEA: ['Netherlands', 'Germany', 'France', 'Spain'],
  Americas: ['United States', 'Canada', 'Brazil'],
  APAC: ['Japan', 'Australia', 'Singapore'],
};
const PRODUCTS = ['Starter', 'Team', 'Business', 'Enterprise'];
const PRICES: Record<string, number> = { Starter: 19, Team: 49, Business: 129, Enterprise: 499 };
const REPS = ['Iris', 'Joost', 'Kai', 'Lena', 'Mo', 'Noor'];

function makeSales(): Sale[] {
  const rand = mulberry32(3);
  const rows: Sale[] = [];
  let id = 1;
  for (const [region, countries] of Object.entries(COUNTRIES)) {
    for (const country of countries) {
      for (const product of PRODUCTS) {
        const units = Math.round(20 + rand() * 480);
        rows.push({
          id: id++,
          region,
          country,
          rep: pick(REPS, rand),
          product,
          units,
          price: PRICES[product]!,
          revenue: units * PRICES[product]!,
          margin: Math.round((rand() * 0.55 - 0.05) * 1000) / 10,
          target: Math.round(units * (0.8 + rand() * 0.5)),
        });
      }
    }
  }
  return rows;
}

const salesShowcase: Showcase = {
  id: 'sales',
  title: 'Sales',
  tagline:
    'Spreadsheet-style numbers: select cells for totals, copy as a table, summaries per column.',
  tryThis: [
    'Drag across the Revenue cells: Sum, Avg, Min, Max and Count show at the bottom right.',
    'Copy (Ctrl/Cmd+C) and paste into a document or chat: it stays a table.',
    'Open the menu (⋮) of a column for what it holds: lowest, highest, average.',
    'Rows are grouped by region, with totals per group and at the bottom.',
  ],
  createOptions: () => {
    const columnDefs: ColumnDefItem<Sale>[] = [
      { field: 'region', rowGroup: true, enableRowGroup: true },
      { field: 'country', width: 200, filter: 'set' },
      { field: 'product', width: 120, filter: 'set', enableRowGroup: true },
      { field: 'rep', width: 100, filter: 'set' },
      { field: 'units', width: 100, dataType: 'number', align: 'right', aggFunc: 'sum' },
      { field: 'price', width: 110, ...currencyColumn<Sale>({ currency: 'EUR' }) },
      {
        // A field (not a valueGetter), so group rows get its total too
        field: 'revenue',
        width: 140,
        ...currencyColumn<Sale>({ currency: 'EUR' }),
        aggFunc: 'sum',
      },
      {
        field: 'margin',
        width: 110,
        ...percentColumn<Sale>(),
        ...toneColumn({ negative: 'danger', above: { 30: 'success' } }),
        aggFunc: 'avg',
      },
      {
        colId: 'attainment',
        headerName: 'vs target',
        width: 160,
        valueGetter: ({ data }) => Math.round((data.units / Math.max(1, data.target)) * 100),
        ...barColumn<Sale>({
          min: 0,
          max: 150,
          thresholds: { warn: 90, danger: 75, invert: true },
        }),
      },
    ];
    return {
      rowData: makeSales(),
      columnDefs,
      getRowId: ({ data }) => String(data.id),
      treeColumnId: 'country',
      groupDefaultExpanded: 1,
      cellSelection: true,
      pinnedBottomSummary: { label: 'Total', labelColId: 'country' },
      csvExport: { fileName: 'sales.csv' },
      columnChooser: true,
      contextMenu: true,
    };
  },
};

// ---------------------------------------------------------------- Audit log (cursor datasource)

export interface AuditEvent {
  id: number;
  at: number;
  actor: string;
  action: string;
  target: string;
  ip: string;
}

function makeAuditLog(count: number): AuditEvent[] {
  const rand = mulberry32(99);
  const actions = [
    'user.login',
    'user.logout',
    'project.create',
    'project.update',
    'project.delete',
    'member.invite',
    'member.remove',
    'billing.update',
    'apikey.create',
    'apikey.delete',
  ];
  let t = Date.now();
  return Array.from({ length: count }, (_, i) => {
    t -= Math.round(rand() * 900_000);
    return {
      id: count - i,
      at: t,
      actor: pick(['anna@acme.test', 'bram@acme.test', 'chen@acme.test', 'ci-bot'], rand),
      action: pick(actions, rand),
      target: `${pick(['Website', 'Mobile app', 'Data platform', 'Billing'], rand)} #${Math.floor(rand() * 90 + 10)}`,
      ip: `10.${Math.floor(rand() * 255)}.${Math.floor(rand() * 255)}.${Math.floor(rand() * 255)}`,
    };
  });
}

/** A fake API that pages with "after" cursors, 450 ms per request. */
export function createAuditDatasource(): CursorDatasource<AuditEvent> {
  const all = makeAuditLog(5000);
  return {
    getRowsAfter: async ({ cursor, pageSize, sortModel, quickFilterText, signal }) => {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 450);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
      const q = quickFilterText.trim().toLowerCase();
      let rows = q
        ? all.filter((r) => `${r.actor} ${r.action} ${r.target} ${r.ip}`.toLowerCase().includes(q))
        : all;
      const sort = sortModel[0];
      if (sort) {
        const key = sort.colId as keyof AuditEvent;
        const dir = sort.sort === 'asc' ? 1 : -1;
        rows = [...rows].sort((a, b) => (a[key] > b[key] ? dir : a[key] < b[key] ? -dir : 0));
      }
      const start = cursor ? rows.findIndex((r) => String(r.id) === cursor) + 1 : 0;
      const page = rows.slice(start, start + pageSize);
      const last = page.at(-1);
      return {
        rows: page,
        nextCursor: last && start + pageSize < rows.length ? String(last.id) : null,
      };
    },
  };
}

const auditShowcase: Showcase = {
  id: 'audit',
  title: 'Audit log',
  tagline:
    'Infinite scroll from an API that pages with cursors, with placeholder rows while loading.',
  tryThis: [
    'Scroll down: the next 50 events load as you near the end.',
    'Sort or search: the server starts over from the first page.',
    'Actions are colored by what they do: create green, delete red.',
  ],
  createOptions: () => {
    const columnDefs: ColumnDefItem<AuditEvent>[] = [
      { field: 'at', headerName: 'When', width: 150, ...relativeTimeColumn<AuditEvent>() },
      { field: 'actor', width: 170 },
      {
        field: 'action',
        width: 150,
        ...badgeColumn<AuditEvent>({
          map: (value) =>
            /delete|remove/.test(value)
              ? 'danger'
              : /create|invite/.test(value)
                ? 'success'
                : /update/.test(value)
                  ? 'info'
                  : undefined,
        }),
      },
      { field: 'target', width: 200 },
      { field: 'ip', headerName: 'IP address', width: 140 },
    ];
    return {
      rowData: [],
      columnDefs,
      rowModelType: 'serverSide',
      serverSideDatasource: createAuditDatasource(),
      getRowId: ({ data }) => String(data.id),
      paginationPageSize: 50,
      initialSortModel: [{ colId: 'at', sort: 'desc' }],
      globalSearch: { placeholder: 'Search actor, action, target…' },
    };
  },
};

// ---------------------------------------------------------------- Instant grid (no columnDefs)

export const INSTANT_SAMPLE = JSON.stringify(
  [
    {
      id: 1,
      name: 'Aurora lamp',
      inStock: true,
      price: 89.5,
      rating: 4.6,
      released: '2024-03-14',
      updatedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
      url: 'https://example.com/products/aurora',
      salesByMonth: [12, 18, 15, 22, 30, 28],
      maker: { name: 'Lumen', country: 'Sweden' },
      tags: ['lighting', 'living room'],
    },
    {
      id: 2,
      name: 'Basalt mug',
      inStock: false,
      price: 14,
      rating: 4.1,
      released: '2023-11-02',
      updatedAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
      url: 'https://example.com/products/basalt',
      salesByMonth: [40, 38, 35, 31, 29, 24],
      maker: { name: 'Klei', country: 'Netherlands' },
      tags: ['kitchen'],
    },
    {
      id: 3,
      name: 'Cirrus chair',
      inStock: true,
      price: 349,
      rating: 4.8,
      released: '2025-01-20',
      updatedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      url: 'https://example.com/products/cirrus',
      salesByMonth: [3, 5, 9, 14, 13, 19],
      maker: { name: 'Form', country: 'Denmark' },
      tags: ['furniture', 'office'],
    },
    {
      id: 4,
      name: 'Delta rug',
      inStock: true,
      price: 199,
      rating: 3.9,
      released: '2024-08-09',
      updatedAt: new Date(Date.now() - 40 * 60_000).toISOString(),
      url: 'https://example.com/products/delta',
      salesByMonth: [8, 7, 9, 6, 10, 11],
      maker: { name: 'Weave', country: 'Portugal' },
      tags: ['living room'],
    },
  ],
  null,
  2,
);

/** Parses the instant grid's JSON: an array of objects, or an error message. */
export function parseInstantJson(
  text: string,
): { rows: Record<string, unknown>[] } | { error: string } {
  try {
    const value: unknown = JSON.parse(text);
    const rows = Array.isArray(value) ? value : [value];
    if (!rows.every((r) => typeof r === 'object' && r !== null && !Array.isArray(r))) {
      return { error: 'Paste an array of objects, like [{ "name": "…" }].' };
    }
    return { rows: rows as Record<string, unknown>[] };
  } catch (err) {
    return { error: `Not valid JSON: ${err instanceof Error ? err.message : String(err)}` };
  }
}

const instantShowcase: Showcase = {
  id: 'instant',
  title: 'Instant grid',
  tagline: 'No column definitions: paste any JSON and the grid picks the columns and their types.',
  fitContent: true,
  tryThis: [
    'Numbers are right aligned, dates get a date filter, URLs become links.',
    'Arrays of numbers become sparklines; nested objects become columns like maker.name.',
    'Paste your own JSON below and press Show.',
  ],
  createOptions: () => ({
    rowData: (parseInstantJson(INSTANT_SAMPLE) as { rows: Record<string, unknown>[] }).rows,
    globalSearch: true,
  }),
};

export const SHOWCASES: Showcase[] = [
  devicesShowcase,
  tasksShowcase,
  salesShowcase,
  auditShowcase,
  instantShowcase,
];

/** The grid options of a showcase, with its height mode. */
export function showcaseOptions(
  sc: Showcase,
  override: Partial<GridOptions<AnyRow>> = {},
): Partial<GridOptions<AnyRow>> {
  return {
    ...sc.createOptions(),
    ...(sc.fitContent ? { heightMode: 'content' as const } : {}),
    ...override,
  };
}

/** The tab in the URL hash (`#devices`, `#devices/1003`), or `employees`. */
export function tabFromHash(hash: string): string {
  const id = hash.replace(/^#/, '').split('/')[0] ?? '';
  return SHOWCASES.some((s) => s.id === id) ? id : 'employees';
}
