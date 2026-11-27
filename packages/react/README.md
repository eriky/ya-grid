# @ya-grid/react

React 18/19 adapter for [YA-Grid](https://github.com/eriky/ya-grid) with Portal-based custom cell and Master–Detail renderers.

## Install

```bash
pnpm add @ya-grid/react @ya-grid/core
```

## Usage

```tsx
import '@ya-grid/core/styles.css';
import { YaGrid } from '@ya-grid/react';

export function Example({ rows }: { rows: Array<{ id: number; name: string; notes: string }> }) {
  return (
    <div style={{ height: 640 }}>
      <YaGrid
        rowData={rows}
        columnDefs={[{ field: 'name', filter: 'text', floatingFilter: true }]}
        masterDetail
        detailCellRenderer={({ data }) => <div>{data.notes}</div>}
        globalSearch
        pagination
      />
    </div>
  );
}
```

See the [YA-Grid documentation](https://github.com/eriky/ya-grid#readme) for full API details.

## License

MIT © 2026 Erik-Jan van Baaren
