# @ya-grid/react

React 18/19 adapter for [YA-Grid](https://github.com/eriky/ya-grid) with Portal-based custom cell and Master–Detail renderers.

## Install

```bash
pnpm add @ya-grid/react @ya-grid/core
```

## Usage

```tsx
import '@ya-grid/core/styles.css';
import { type ColDef, YaGrid } from '@ya-grid/react';

interface Row {
  id: number;
  name: string;
  notes: string;
}

// Define columns outside the component (or with useMemo). A new columnDefs array on every
// render makes the grid rebuild its columns and remount custom cells each time.
const columnDefs: ColDef<Row>[] = [{ field: 'name', filter: 'text', floatingFilter: true }];

export function Example({ rows }: { rows: Row[] }) {
  return (
    <div style={{ height: 640 }}>
      <YaGrid<Row>
        rowData={rows}
        columnDefs={columnDefs}
        getRowId={({ data }) => String(data.id)}
        masterDetail
        detailCellRenderer={({ data }) => <div>{data.notes}</div>}
        globalSearch
        pagination
      />
    </div>
  );
}
```

### How props are applied

- After the first render, only props whose value changed (by `Object.is`) are sent to the
  grid. Unchanged props never overwrite state the grid changed itself, such as rows added
  with `api.applyTransaction`, the user's search text or a theme set through the API.
- Event handlers (`onCellClicked`, `onSelectionChanged`, …), `getRowId` and `isRowMaster`
  can be inline functions: the grid always calls the latest one. Changing what
  `isRowMaster` returns for existing rows takes effect on the next render of those rows;
  call `api.refreshCells()` to apply it immediately.
- Get the grid API from `onGridReady={(e) => …e.api}`.

### Custom cell renderers

`cellRenderer` and `detailCellRenderer` accept React components (function components,
class components, `memo`, `forwardRef`). A plain function that returns a DOM element is
mounted as DOM too, but wrapping it in `vanillaRenderer` lets the grid render it directly
without going through React, which is faster for large grids:

```tsx
import { vanillaRenderer } from '@ya-grid/react';

const flagCell = vanillaRenderer(({ value }) => {
  const img = document.createElement('img');
  img.src = `/flags/${value}.svg`;
  return img;
});
```

An error thrown by one cell renderer is logged and leaves that cell empty instead of
unmounting your app.

See the [YA-Grid documentation](https://github.com/eriky/ya-grid#readme) for full API details.

## License

MIT © 2026 Erik-Jan van Baaren
