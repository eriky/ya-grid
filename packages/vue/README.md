# @ya-grid/vue

Vue 3 adapter for [YA-Grid](https://github.com/eriky/ya-grid) with `<Teleport>`-based scoped slots (`#cell-<colId>`, `#detail`) and Vue component cell/detail renderers.

## Install

```bash
pnpm add @ya-grid/vue @ya-grid/core
```

## Usage

```vue
<script setup lang="ts">
import '@ya-grid/core/styles.css';
import { ref } from 'vue';
import { YaGrid, type ColumnDefItem } from '@ya-grid/vue';

interface Employee {
  id: number;
  name: string;
  status: string;
  salary: number;
  notes: string;
}

const employees = ref<Employee[]>([
  { id: 1, name: 'Alice', status: 'Active', salary: 142000, notes: 'Core architecture' },
]);

const columnDefs: ColumnDefItem<Employee>[] = [
  { field: 'name', pinned: 'left', filter: 'text', floatingFilter: true, editable: true },
  { field: 'status', filter: 'set' },
  { field: 'salary', dataType: 'number', editable: true, aggFunc: 'avg' },
  { field: 'notes', minWidth: 240, flex: 1, wrapText: true, autoHeight: true },
];
</script>

<template>
  <div style="height: 640px">
    <YaGrid
      :row-data="employees"
      :column-defs="columnDefs"
      :get-row-id="({ data }) => String(data.id)"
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
        <div><strong>{{ data.name }}</strong> — {{ data.notes }}</div>
      </template>
    </YaGrid>
  </div>
</template>
```

### How props & slots work

- **Scoped slots:** Provide `#cell-<colId>="{ value, formattedValue, data, node, colDef, api }"` for any column, and `#detail="{ data, node, api }"` for Master–Detail rows. All slots render through Vue `<Teleport>`, preserving Pinia, Vue Router, `provide`/`inject`, and reactivity.
- **Component renderers:** Pass any Vue component (SFC, `defineComponent`, functional component) as `cellRenderer` or `detailCellRenderer` in `columnDefs` / props. Both spread props (`value`, `data`, `node`, ...) and a `params` prop are passed.
- **Vanilla DOM renderers:** Wrap plain DOM functions with `vanillaRenderer(fn)` to mount directly without going through Vue (plain functions returning a DOM `Node` also work safely).
- **Changed-prop diffing:** After mount, only props whose value changed (`Object.is`) are sent to `updateOptions`, so unrelated updates never overwrite `applyTransaction` rows, active search text, or imperative `api.setTheme(...)`.
- **Grid API:** Access the API via `@grid-ready="({ api }) => ..."` or `gridRef.value?.getApi()`.

See the [YA-Grid documentation](https://github.com/eriky/ya-grid#readme) for full API details.

## License

MIT © 2026 Erik-Jan van Baaren
