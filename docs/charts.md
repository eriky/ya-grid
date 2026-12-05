# Integrated & Companion Charts (`@stramien/charts`)

`@stramien/charts` adds lightweight, zero-dependency, accessible SVG charts built specifically for Stramien grids. `@stramien/core` stays chart-free; install `@stramien/charts` only where you use it.

## Installation

```bash
pnpm add @stramien/charts
```

Import the stylesheet once after `@stramien/core/styles.css`:

```ts
import '@stramien/core/styles.css';
import '@stramien/charts/styles.css';
```

## 1. Interactive Grid Charts (`gridCharts`)

Pass `plugins: [gridCharts()]` on any Stramien grid to enable **Chart selection** in the right-click context menu, an optional toolbar toggle, and a live resizable docked chart panel (`position: 'bottom' | 'right'`).

```ts
import { createGrid } from '@stramien/core';
import { gridCharts } from '@stramien/charts';

const api = createGrid(el, {
  rowData: sales,
  columnDefs,
  cellSelection: true,
  plugins: [
    gridCharts({
      position: 'bottom',
      toolbarButton: true,
      defaultType: 'column',
    }),
  ],
});
```

Or attach imperatively after `createGrid`:

```ts
import { attachGridCharts } from '@stramien/charts';

const charts = attachGridCharts(api, { position: 'right' });
charts.open('filtered');
```

A grid has one chart panel. On a grid that already has one (from `gridCharts()` or an earlier call), `attachGridCharts()` applies its options to that panel and returns a handle that controls it.

## 2. Companion & Master–Detail Charts (`createChart`)

Use `createChart()` (or framework components) to mount charts bound either to a live `GridApi` or to a plain `data` array (such as a row's trend history inside a Master–Detail panel).

### Vanilla TypeScript

```ts
import { createChart } from '@stramien/charts';

const chart = createChart(chartEl, {
  api,
  type: 'column',
  title: 'Revenue & Profit by Region',
  category: 'region',
  values: ['revenue', 'profit'],
  clickAction: 'filter',
});
```

### React (`@stramien/charts/react`)

```tsx
import { StramienChart } from '@stramien/charts/react';

<StramienChart
  api={gridApi}
  type="donut"
  title="Revenue Share by Product"
  category="product"
  values={['revenue']}
  height={220}
  clickAction="filter"
/>
```

### Vue 3 (`@stramien/charts/vue`)

```vue
<script setup lang="ts">
import { StramienChart } from '@stramien/charts/vue';
</script>

<template>
  <StramienChart
    :api="gridApi"
    type="column"
    category="region"
    :values="['revenue', 'profit']"
    click-action="filter"
  />
</template>
```

### Angular (`@stramien/angular/charts`)

```ts
import { StramienChartComponent } from '@stramien/angular/charts';
```

```html
<stramien-chart
  [api]="gridApi"
  type="area"
  category="quarter"
  [values]="['revenue']"
  [height]="220"
  clickAction="filter"
/>
```

## Chart Types & Options

- **`type`**: `'column' | 'bar' | 'line' | 'area' | 'pie' | 'donut' | 'scatter'`
- **`scope`** (with `api`): `'filtered'` (default), `'displayed'`, `'all'`, `'selected'`, `'cellRange'`
- **`stacked`**: `true | false` for `column`, `bar`, and `area`
- **`aggFunc`**: `'sum' | 'avg' | 'min' | 'max' | 'count' | 'none'` (defaults to the column's `aggFunc`, or `'sum'` when categories repeat)
- **`clickAction`**: `'none' | 'filter' | 'select'`. With `'filter'`, sibling categories stay visible in the chart with the active filter highlighted, and clicking the active category again clears that column's filter.
- **`exportSvg(fileName?)` / `exportPng(fileName?)`**: exports standalone vector SVG or 2× PNG with resolved theme colors.

## Theming

Charts inherit Stramien's `--st-*` light/dark/custom CSS variables automatically and use `--st-chart-1` through `--st-chart-8` (`--st-chart-1` defaults to `--st-accent`) for series colors.
