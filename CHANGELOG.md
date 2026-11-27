# Changelog

All notable changes to **YA-Grid** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
