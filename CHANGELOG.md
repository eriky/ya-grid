# Changelog

All notable changes to **YA-Grid** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.5.0] - 2026-11-29

### Added
- **`actionsColumn()` built-in preset (`@ya-grid/core`, re-exported by `@ya-grid/angular`, `@ya-grid/react`, `@ya-grid/vue`):**
  - Declarative row action buttons with optional built-in crisp inline SVG icons (`'edit'`, `'delete'`, `'view'`, `'copy'`, `'download'`, `'plus'`, `'check'`, `'external'`, `'more'`) or any custom text/DOM/SVG icon factory.
  - Supports icon-only (`iconOnly: true` with `aria-label` + tooltip), icon + label, or text-only buttons, `'ghost' | 'outline' | 'solid'` variants, `'default' | 'primary' | 'danger'` tones, and static or per-row `disabled` / `hidden` predicates.
  - Automatically stops `click` and `dblclick` propagation (preventing unintended row selection or editing), sets `sortable: false` / `filter: false` / `searchable: false` / `editable: false` / empty CSV export, and renders via native DOM (`VANILLA_RENDERER_SYMBOL`) at 60fps across all framework adapters.
- **Playgrounds (24 columns, 100% parity):** Wired live right-pinned **Actions** (**Inspect details**, **Duplicate row**, and **Delete row** with VP/server-side protection) into Angular, React, Vue, and Vanilla demos.

## [0.4.0] - 2026-11-29

### Added
- **Reusable `columnTypes` registry (`@ya-grid/core`, `@ya-grid/angular`, `@ya-grid/react`, `@ya-grid/vue`):** Define named column presets once in `GridOptions.columnTypes` and compose them on any column via `ColDef.type?: string | string[]` with `defaultColDef → columnTypes → colDef` precedence and cycle-safe nested type resolution.
- **Built-in zero-dependency column presets:** Tree-shakeable helpers exported from `@ya-grid/core` and re-exported by all framework adapters, with light/dark theme tokens and native DOM rendering (`VANILLA_RENDERER_SYMBOL`):
  - `currencyColumn()` — native `Intl.NumberFormat` with standard & accounting (`($3,200)`) notation, compact mode, tabular numerals, and optional positive/negative sign coloring.
  - `percentColumn()` — `'percent'` (`85` → `85%`) and `'unit'` (`0.85` → `85%`) scales with optional sign coloring.
  - `barColumn()` — accessible `role="progressbar"` inline bars with `min`/`max` clamping and threshold tones (`warn`, `danger`, `invert`).
  - `badgeColumn()` — semantic theme-aware status pills (`success`, `info`, `warning`, `danger`, `purple`, `neutral`) with optional status dots.
  - `booleanColumn()` — `'icon'`, `'pill'`, or `'text'` display with checkbox editor.
  - `sparklineColumn()` — inline SVG `'area'`, `'line'`, and `'bar'` charts for `number[]` series with trend coloring, optional latest value label, ARIA summary, and latest-value sorting.
  - `createBuiltInColumnTypes()` — ready-to-spread preset map (`currency`, `accounting`, `percent`, `bar`, `badge`, `boolean`, `sparkline`).
- **23-column playgrounds:** All four playgrounds (Angular, React, Vue, Vanilla) now showcase sparklines, threshold capacity bars, accounting YoY deltas, badges, booleans, and right-pinned financial totals.

### Changed
- **CI/CD:** Switched `.github/workflows/publish.yml` to tokenless **npm Trusted Publishing (OIDC)** with `npm >= 11.5.1` and Sigstore provenance.

## [0.3.1] - 2026-11-29

### Added
- **Automated npm publishing (`.github/workflows/publish.yml`):** Publishes `@ya-grid/core`, `@ya-grid/angular`, `@ya-grid/react`, and `@ya-grid/vue` in topological order with npm provenance attestation on published GitHub Releases (and manual `workflow_dispatch`).

### Changed
- **Select dropdown styling (`@ya-grid/core` & playgrounds):** Polished native `<select>` controls (`.ya-floating-select`, `.ya-popover-select`, `.ya-page-size-select`, `.ya-cell-editor-select`, and demo header controls) with a consistent `appearance: none` + SVG chevron baseline and progressive `appearance: base-select` top-layer menu styling on desktop hover devices while preserving native mobile OS pickers.
- **Playgrounds (Angular, React, Vue, Vanilla):** Expanded all four demos to 20 columns across 6 column groups (including left- and right-pinned zones), 500 default paginated rows, 10k & 50k virtualized modes, and a lazy-initialized 100k async server-side dataset.

### Fixed
- **`@ya-grid/core` README:** Corrected `pinnedBottomSummary` example option name from `labelColumn` to `labelColId`.

## [0.3.0] - 2026-11-28

### Added
- **`@ya-grid/vue`** — Vue 3 adapter (`<YaGrid>`) with `<Teleport>`-based scoped slots (`#cell-<colId>`, `#detail`), Vue component cell/detail renderers, `vanillaRenderer()` escape hatch, per-cell `onErrorCaptured` error isolation, changed-prop diffing, and `getApi()` via `defineExpose`.
- **`apps/demo-vue`** — Vue 3 playground with 100% feature parity alongside the Angular, React, and Vanilla demos, deployed automatically to GitHub Pages (`/vue/`).

## [0.2.1] - 2026-11-28

### Fixed
- **Touch & horizontal scroll smoothness:** Eliminated a bidirectional scroll-event echo loop between `.ya-body-center` and the bottom `.ya-hscroll-viewport` scrollbar strip that pulled the table backwards behind the user's finger during fast horizontal swipes. Added a scroll-leader lock (`hScrollLeader`), passive scroll/touch/wheel listeners, cached synced zone elements & max scroll bounds (removing per-frame `querySelectorAll` and synchronous reflows), and `overscroll-behavior-x: contain`.

## [0.2.0] - 2026-11-28

### Added
- **Keyed row pool during virtual scrolling (#2):** `DomRenderer` now keeps rendered rows keyed by `rowId` across left, center, and right zones. Virtual scroll steps, Master–Detail toggles, and live transactions only mount entering rows and evict leaving rows, preserving DOM nodes, `aria-owns` links, and local React/Angular cell component state (`useState`, component fields) while rows remain in the window.
- **Variable-height virtualization (#3):** Grids with `autoHeight` columns and/or expanded Master–Detail rows stay virtualized via a Fenwick-tree `VirtualHeightIndex` (`O(log n)` prefix sums, height updates, and offset lookups), per-row measured height caching, targeted cache invalidation on resize/data/collapse, and scroll-anchor correction when rows above the viewport change height.
- **Responsive small-screen & touch support:**
  - `responsivePinning` (enabled by default, `minCenterWidth: 220`) automatically collapses pinned left/right columns into the center horizontal scroll zone on narrow viewports and restores pinning automatically via `ResizeObserver` when widened, without losing saved column state.
  - `@media (hover: none)` keeps column filter/menu actions visible and tappable on touch devices.
  - `@container ya-grid (max-width: 600px)` adapts toolbar, search input, pagination, and detail panel spacing inside narrow containers, and popovers clamp to `min(300px, calc(100vw - 24px))`.

### Fixed
- **React:** custom cell renderers no longer crash the whole React tree when a cell value changes or a cell is edited; event callbacks always see the latest props; changing one prop no longer re-applies all others (which undid `applyTransaction`, cleared the user's search and reset theme/density set via the API).
- **Angular:** only bound, changed inputs are sent to the grid (unbound `theme`/`density`/`loading` no longer reset API changes); `getApi()` works inside `(gridReady)`; components with a plain `params` field receive their params; template changes re-render cells; the published `package.json` no longer points `main`/`types` at missing files.
- **Virtual scrolling:** no more blank viewport at the bottom of long grids or after filtering while scrolled; `--ya-row-height` overrides and viewport height changes are respected.
- **Pinned summary:** `avg` is no longer rounded to an integer, blank cells are no longer counted as `0`, and `min`/`max` no longer overflow the stack on very large data sets.
- **Dates** are displayed and filtered by their local calendar day (they showed one day early east of UTC); the date editor opens with the cell's date.
- **Selection:** server-side selection survives page/sort/filter changes; `selectionChanged` fires when selected rows leave the data.
- **Editing:** open editors survive re-renders (scrolling, live updates); the select editor no longer writes its first option into empty cells or mutates `cellEditorParams.values`; Tab at the last editable cell keeps focus in the grid; destroying the grid while editing no longer fires callbacks.
- **Rendering:** `cellClass` classes are removed when they stop applying; popovers anchor to the button that opened them; the horizontal scrollbar sits at the bottom of the grid; pinned columns stay aligned with classic scrollbars; column resize uses pointer capture.
- **Accessibility:** one `role="row"` per data row, correct `aria-rowindex`/`aria-rowcount` with pagination, header groups and pinned rows; Ctrl+End/Home and PageUp/PageDown work in virtualized grids.
- **Filters & options:** floating filters keep the popover's operator; the set filter popover ignores values that left the data; `updateOptions` applies `globalSearch`, `columnChooser`, `csvExport`, `virtualization`, detail options, messages, `getRowId` and `rowHeight` after creation; a failed clipboard write no longer causes an unhandled rejection.

### Changed
- Default row IDs (no `getRowId`) follow the row object instead of its position, so removals no longer shift selection, expansion and undo onto other rows. The first load still produces `"0"`…`"n-1"`, and a new object replacing one that left the data at the same position keeps that position's ID (immutable updates behave as before).
- Dates are formatted, searched and filtered in local time instead of UTC.
- CSV export neutralises spreadsheet formulas by default (`sanitizeFormulas: false` to opt out) and uses on-screen column order.
- A new `columnDefs` array keeps the user's column widths, order, pinning and visibility; `resetState()` restores the definitions.
- `api.setDensity()` and row height changes re-render the body.

## [0.1.0] - 2026-11-27

### Added
- **`@ya-grid/core`** — Zero-dependency TypeScript data grid engine, virtualized DOM renderer, and layered CSS-variable theme system (`light`, `dark`, `auto`, `compact`).
  - Built-in toolbar **Global Search** (multi-term, case- & diacritic-insensitive, debounced, per-column `searchable` & `getQuickFilterText`).
  - **Sorting & Column Filtering:** Multi-column sort (`Intl.Collator` natural + numeric/date), `text`/`number`/`date`/`set` filters with floating filters and non-blocking empty-state overlay.
  - **Row Virtualization:** Windowed vertical rendering for 10k–100k+ rows across pinned-left, center, and pinned-right zones.
  - **Inline Cell Editing & Undo/Redo:** Double-click / `Enter` / `F2` editors (`text`, `number`, `select`, `date`, `checkbox`), `valueParser`/`valueSetter`/`validator`, `Tab`/`Shift+Tab` navigation, and `Cmd/Ctrl+Z` undo / `Cmd/Ctrl+Shift+Z` redo.
  - **Live Data Updates:** `api.applyTransaction({ add, update, remove })` with surgical in-place cell patching (preserves focus) and directional change flashing (`enableCellChangeFlash`).
  - **Grid State Persistence & Column Chooser:** `getState()`, `applyState()`, `resetState()`, `onStateChanged`, and toolbar Columns popover.
  - **CSV Export & Clipboard Copy:** RFC-4180 CSV export and `Cmd/Ctrl+C` TSV clipboard copy.
  - **Server-Side / Async Row Model:** `rowModelType: 'serverSide'` with `AbortSignal` cancellation, non-disruptive loading indicator, and retryable error overlay.
  - **Text Wrap & Auto Row Height:** Per-column and grid-level `wrapText` / `autoHeight` with synchronized 3-zone row heights.
  - **Multi-Level Column Headers:** Arbitrary nested `ColGroupDef` across pinned and center zones.
  - **Master–Detail Rows:** Collapsible full-width detail panels, programmatic expand/collapse API, and `ResizeObserver` height syncing.
  - **Pinned Summary Rows:** Sticky `pinnedTopRowData` / `pinnedBottomRowData` and live declarative `pinnedBottomSummary` (`sum`, `avg`, `min`, `max`, `count`, custom `AggFunc`).
  - **Column Interactions, Selection & A11y:** Drag resize/reorder, left/right pinning, single/multi/Shift-range selection, pagination bar, and WAI-ARIA `grid` keyboard navigation.
- **`@ya-grid/angular`** — Modern Angular (v18+, standalone, Signals, zoneless-ready) `<ya-grid>` component with `<ng-template yaCell>`, `<ng-template yaDetail>`, and standalone component cell/detail renderers.
- **`@ya-grid/react`** — React 18/19 `<YaGrid>` component with Portal-based custom cell and Master–Detail renderers that preserve React Context.
- **Identical Playgrounds** — Angular 19, React 19, and Vanilla TypeScript demos showcasing full feature parity.
