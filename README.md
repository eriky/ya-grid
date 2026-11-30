# YA-Grid (Yet Another Grid)

[![CI](https://github.com/eriky/ya-grid/actions/workflows/ci.yml/badge.svg)](https://github.com/eriky/ya-grid/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2563eb.svg)](https://eriky.github.io/ya-grid/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

A modern, framework-agnostic TypeScript data grid built with a **zero-dependency core engine** and built-in virtualized DOM renderer, with first-class **Angular (v18+, Signals, zoneless)**, **React (18/19)**, and **Vue 3** adapters.

### Live Playgrounds

Try all four identical interactive playgrounds directly on GitHub Pages:

- **[Angular 19 Playground (Signals + Zoneless)](https://eriky.github.io/ya-grid/angular/)**
- **[React 19 Playground (Portals)](https://eriky.github.io/ya-grid/react/)**
- **[Vue 3 Playground (Teleport + Scoped Slots)](https://eriky.github.io/ya-grid/vue/)**
- **[Vanilla TypeScript Playground](https://eriky.github.io/ya-grid/vanilla/)**

[![YA-Grid interactive playground screenshot showing multi-level column headers, Master-Detail row expansion, wrapped text, custom cell renderers, and live pinned bottom summary](./docs/demo-screenshot.png)](https://eriky.github.io/ya-grid/)

## Packages

| Package | Description |
| --- | --- |
| [`@ya-grid/core`](./packages/core) | Zero-dependency data grid engine, virtualized DOM renderer, and CSS-variable light/dark theme system |
| [`@ya-grid/angular`](./packages/angular) | Modern Angular standalone `<ya-grid>` component, Signal inputs/outputs, zoneless-ready, `<ng-template yaCell>`, `<ng-template yaDetail>`, and custom Angular component renderers |
| [`@ya-grid/react`](./packages/react) | React 18/19 `<YaGrid>` component with Portal-based custom React cell and Master–Detail renderers |
| [`@ya-grid/vue`](./packages/vue) | Vue 3 `<YaGrid>` component with `<Teleport>`-based scoped slots (`#cell-<colId>`, `#detail`) and Vue component renderers |

## Features

- **Built-in Column Types, Sparklines & Row Actions:** Reusable `columnTypes` registry (`type: 'currency'` or `type: [...]`) plus tree-shakeable zero-dependency presets: `currencyColumn` (including accounting notation & sign coloring), `percentColumn`, `barColumn` (accessible threshold progress bars), `badgeColumn`, `booleanColumn`, `sparklineColumn` (inline SVG area/line/bar charts with trend coloring), `relativeTimeColumn` ("5 minutes ago" in any locale, kept current), `actionsColumn` (icon/text row action buttons with per-row disabled/hidden state), and `createBuiltInColumnTypes()`.
- **Built-in Global Search:** One toolbar search box to filter across all searchable fields (multi-term, case- & diacritic-insensitive, debounced, with result count, clear button, `Escape` to clear, and per-column `searchable` / `getQuickFilterText` controls).
- **Text Wrap & Auto Row Height:** Per-column `wrapText: true` and `autoHeight: true` (plus grid-level defaults) with synchronized row height measurement across pinned-left, center, and pinned-right zones.
- **Multi-Level Column Headers:** Arbitrary nested `ColGroupDef` (`{ headerName, children: [...] }`) in `columnDefs` with sticky group headers aligned across pinned-left, center, and pinned-right zones, preserving leaf sort, filter, resize, and drag-reorder.
- **Master–Detail Rows:** `masterDetail: true` with an inline expand chevron column, full-width collapsible detail panel spanning pinned and center zones, programmatic API (`setRowExpanded`, `toggleRowExpanded`, `expandAllRows`, `collapseAllRows`), and native framework templates (`<ng-template yaDetail>` in Angular, React Portals in React, DOM elements in Vanilla).
- **Tree Data (Hierarchical Rows):** `treeData: true` + `getDataPath: (row) => string[]` for org charts (`CEO → VP → Lead → Team`) and folder/category hierarchies, with `treeColumnId`, `groupDefaultExpanded`, auto-synthesized group rows with `aggFunc` rollups, sibling-only sorting, ancestor-preserving search/filtering, WAI-ARIA `treegrid` semantics (`ArrowRight` / `ArrowLeft`), `expandAllTreeNodes` / `collapseAllTreeNodes` APIs, and an optional expand/collapse-all control in the tree column header or toolbar (`treeExpandAllControl`).
- **Row Grouping:** group rows by column values (`rowGroup: true` on e.g. Department and Team, or `api.setRowGroupColumns([...])`, or **Group by** in the column menu) into collapsible group rows with `aggFunc` aggregates and child counts, built on the tree data model (same expand/collapse APIs, filtering and sorting). Grouping is saved in the grid state, and CSV export writes the grouped data rows.
- **Pinned Summary Rows (Top & Bottom):** Sticky `pinnedTopRowData` / `pinnedBottomRowData` plus live declarative `pinnedBottomSummary` aggregation (`sum`, `avg`, `min`, `max`, `count`, or custom `AggFunc`) that updates automatically on filter, edit, or live transaction ticks.
- **Translatable Text:** `localeText` replaces every built-in label, placeholder, filter operator and screen reader announcement (English defaults exported as `DEFAULT_LOCALE_TEXT`), with Dutch, German, French and Spanish included in `@ya-grid/core/locales`.
- **Row & Column Virtualization:** Windowed vertical rendering (`virtualization: true`) for 10k–100k+ rows at 60fps across pinned-left, center, and pinned-right zones, and windowed center columns for wide grids.
- **Inline Cell Editing & Undo/Redo:** Double-click / `Enter` / `F2` inline editing (`text`, `number`, `select`, `date`, `checkbox`), custom `valueParser`/`valueSetter`/`validator`, `Tab`/`Shift+Tab` traversal, and `Cmd/Ctrl+Z` undo / `Cmd/Ctrl+Shift+Z` redo.
- **Live Data Updates:** replace all the data (`setRowData` or the `rowData` prop) and the grid updates only the cells that changed, or send the changes with `api.applyTransaction({ add, update, remove })`, or batch a busy feed with `api.applyTransactionAsync(...)`. Cells are patched in place without stealing focus, with directional cell change flashing (`enableCellChangeFlash: true`).
- **Grid State Persistence & Column Chooser:** `api.getState()` / `api.applyState()` / `api.resetState()` + `onStateChanged` + built-in toolbar **Columns** chooser popover.
- **Cell Range Selection & Paste:** `cellSelection: true` selects blocks of cells by drag, Shift+click or Shift+arrows, copies them as tab-separated text and pastes spreadsheet blocks into editable cells as one undo step.
- **CSV Export & Clipboard Copy:** RFC-4180 `api.exportDataAsCsv()` / `api.getDataAsCsv()`, toolbar **Export CSV** button, and `Cmd/Ctrl+C` TSV clipboard copy.
- **Server-Side / Async Data Source:** `rowModelType: 'serverSide'` + `serverSideDatasource` with `AbortSignal` cancellation, non-disruptive loading bar, and retryable error overlay.
- **Sorting, Column Filtering, Pagination, Column Interactions & Row Selection:** Multi-sort, `text`/`number`/`date`/`set` filters + floating filters, pagination bar, drag resize/reorder/pinning, single/multi/Shift-range selection, Light/Dark/Compact themes, and WAI-ARIA keyboard navigation.

## Quick Start (Monorepo)

Requires **Node.js >= 20** and **pnpm 10+**.

```bash
pnpm install
pnpm build
pnpm test
```

### Run the Playgrounds

All four playgrounds (`apps/demo-angular`, `apps/demo-react`, `apps/demo-vue`, `apps/demo-vanilla`) implement the exact same feature set for side-by-side parity:

```bash
pnpm dev:angular   # Angular 19 (Signals + Zoneless) demo on http://localhost:4200
pnpm dev:react     # React 19 demo on http://localhost:5173
pnpm dev:vue       # Vue 3 demo on http://localhost:5174
pnpm dev:vanilla   # Vanilla TypeScript demo
```

## Usage

### Angular (v18+, Signals & Zoneless)

Add the stylesheet once in your global `styles.css`:

```css
@import "@ya-grid/core/styles.css";
```

```ts
import { Component, signal } from '@angular/core';
import {
  YaGridComponent,
  YaCellDirective,
  YaDetailDirective,
  type ColumnDefItem,
} from '@ya-grid/angular';

interface Employee {
  id: number;
  name: string;
  status: string;
  salary: number;
  notes: string;
}

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [YaGridComponent, YaCellDirective, YaDetailDirective],
  template: `
    <ya-grid
      [rowData]="employees()"
      [columnDefs]="colDefs"
      [masterDetail]="true"
      [globalSearch]="true"
      [pagination]="true"
      [pinnedBottomSummary]="{ labelColId: 'name', label: 'Summary' }"
      rowSelection="multiple"
    >
      <ng-template yaCell="status" let-status>
        <span class="badge">{{ status }}</span>
      </ng-template>

      <ng-template [yaDetail]="employees()" let-emp>
        <div><strong>{{ emp.name }}</strong> — {{ emp.notes }}</div>
      </ng-template>
    </ya-grid>
  `,
})
export class EmployeesComponent {
  readonly employees = signal<Employee[]>([/* ... */]);
  readonly colDefs: ColumnDefItem<Employee>[] = [
    {
      headerName: 'Identity',
      children: [
        { field: 'id', width: 80, pinned: 'left', aggFunc: 'count' },
        { field: 'name', pinned: 'left', filter: 'text', floatingFilter: true, editable: true },
      ],
    },
    {
      headerName: 'Details',
      children: [
        { field: 'status', filter: 'set' },
        { field: 'salary', dataType: 'number', editable: true, aggFunc: 'avg' },
        { field: 'notes', minWidth: 240, flex: 1, wrapText: true, autoHeight: true },
      ],
    },
  ];
}
```

`<ya-grid>` fills its parent's height by default. Give it a height of your own (for example `.grid { height: 60vh }` on `<ya-grid class="grid">`) and that height wins, or use `heightMode="content"` to make it as tall as its rows.

### React (18 / 19)

```tsx
import '@ya-grid/core/styles.css';
import { YaGrid, type ColumnDefItem } from '@ya-grid/react';

export function EmployeesTable({ rows }: { rows: Employee[] }) {
  const columnDefs: ColumnDefItem<Employee>[] = [
    { field: 'name', pinned: 'left', filter: 'text', floatingFilter: true, editable: true },
    { field: 'status', cellRenderer: ({ value }) => <span className="badge">{String(value)}</span> },
    { field: 'salary', dataType: 'number', aggFunc: 'avg' },
  ];

  return (
    <div style={{ height: 640 }}>
      <YaGrid
        rowData={rows}
        columnDefs={columnDefs}
        masterDetail
        detailCellRenderer={({ data }) => <div>{data.notes}</div>}
        pinnedBottomSummary={{ labelColId: 'name', label: 'Summary' }}
        globalSearch
        pagination
        rowSelection="multiple"
      />
    </div>
  );
}
```

### Vue 3 (Composition API + Scoped Slots)

```vue
<script setup lang="ts">
import '@ya-grid/core/styles.css';
import { YaGrid, type ColumnDefItem } from '@ya-grid/vue';

const props = defineProps<{ rows: Employee[] }>();
const columnDefs: ColumnDefItem<Employee>[] = [
  { field: 'name', pinned: 'left', filter: 'text', floatingFilter: true, editable: true },
  { field: 'status', filter: 'set' },
  { field: 'salary', dataType: 'number', aggFunc: 'avg' },
];
</script>

<template>
  <div style="height: 640px">
    <YaGrid
      :row-data="props.rows"
      :column-defs="columnDefs"
      :master-detail="true"
      :pinned-bottom-summary="{ labelColId: 'name', label: 'Summary' }"
      :global-search="true"
      :pagination="true"
      row-selection="multiple"
    >
      <template #cell-status="{ value }">
        <span class="badge">{{ value }}</span>
      </template>
      <template #detail="{ data }">
        <div>{{ data.notes }}</div>
      </template>
    </YaGrid>
  </div>
</template>
```

### Vanilla TypeScript

```ts
import '@ya-grid/core/styles.css';
import { createGrid } from '@ya-grid/core';

const grid = createGrid(document.getElementById('grid')!, {
  rowData: employees,
  columnDefs: [
    { field: 'name', pinned: 'left', filter: 'text', floatingFilter: true },
    { field: 'salary', dataType: 'number', editable: true, aggFunc: 'avg' },
  ],
  globalSearch: true,
  pagination: true,
  pinnedBottomSummary: { labelColId: 'name', label: 'Summary' },
});
```

## Documentation

| Guide | Contents |
| --- | --- |
| [API Reference](./docs/api.md) | `GridOptions`, `ColDef` / `ColGroupDef`, `GridApi` methods, and events |
| [Feature Guides](./docs/guides.md) | Inline editing, live `applyTransaction`, server-side datasource, Master–Detail, pinned summary, text wrap, and state persistence |
| [Migrating from AG Grid](./docs/migrating-from-ag-grid.md) | Option, filter model and API names that differ |
| [Theming & Accessibility](./docs/theming.md) | `--ya-*` CSS custom properties, `@layer` overrides, dark/compact modes, and keyboard shortcuts |

## Theming

Import `@ya-grid/core/styles.css` (wrapped in `@layer ya-grid.base, ya-grid.theme`) and customize any `--ya-*` CSS custom property or toggle `theme="auto" | "light" | "dark"` and `density="default" | "compact"`. The default, `auto`, follows the operating system's light or dark mode; pass `theme="light"` in an app that is always light. See [docs/theming.md](./docs/theming.md) for the full token reference.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup and pull request guidelines.

## License

[MIT](./LICENSE) © 2026 Erik-Jan van Baaren
