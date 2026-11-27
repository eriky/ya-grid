# @ya-grid/core

Zero-dependency TypeScript data grid engine with built-in virtualized DOM renderer and layered CSS-variable themes (`light`, `dark`, `auto`, `compact`).

## Install

```bash
pnpm add @ya-grid/core
```

## Usage

```ts
import '@ya-grid/core/styles.css';
import { createGrid } from '@ya-grid/core';

const grid = createGrid(document.getElementById('grid')!, {
  rowData: rows,
  columnDefs: [
    { field: 'name', pinned: 'left', filter: 'text', floatingFilter: true },
    { field: 'salary', dataType: 'number', editable: true, aggFunc: 'avg' },
  ],
  globalSearch: true,
  pagination: true,
  pinnedBottomSummary: { labelColumn: 'name', label: 'Summary' },
});
```

See the [YA-Grid documentation](https://github.com/eriky/ya-grid#readme) for full API details.

## License

MIT © 2026 Erik-Jan van Baaren
