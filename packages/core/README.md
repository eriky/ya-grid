# @stramien/core

Zero-dependency TypeScript data grid engine with built-in virtualized DOM renderer and layered CSS-variable themes (`light`, `dark`, `auto`, `compact`).

## Install

```bash
pnpm add @stramien/core
```

## Usage

```ts
import '@stramien/core/styles.css';
import { createGrid } from '@stramien/core';

const grid = createGrid(document.getElementById('grid')!, {
  rowData: rows,
  columnDefs: [
    { field: 'name', pinned: 'left', filter: 'text', floatingFilter: true },
    { field: 'salary', dataType: 'number', editable: true, aggFunc: 'avg' },
  ],
  globalSearch: true,
  pagination: true,
  pinnedBottomSummary: { labelColId: 'name', label: 'Summary' },
});
```

See the [Stramien documentation](https://github.com/stramien/stramien#readme) for full API details.

## License

MIT © 2026 Erik-Jan van Baaren
