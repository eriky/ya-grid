# Theming, CSS Layers & Accessibility

## Importing Styles

Import the base stylesheet once in your app entry point:

```ts
import '@ya-grid/core/styles.css';
```

All built-in styles live inside two CSS cascade layers:

```css
@layer ya-grid.base, ya-grid.theme;
```

Because unlayered author CSS always takes precedence over `@layer` rules, any custom classes or overrides in your app CSS work cleanly without `!important`.

---

## Light, Dark & Compact Modes

Set `theme` and `density` via options/props/inputs or imperatively via `api.setTheme(...)` and `api.setDensity(...)`:

- **`theme`**: `'auto'` (default — follows OS `prefers-color-scheme`), `'light'`, or `'dark'`
- **`density`**: `'default'` (`40px` rows) or `'compact'` (`30px` rows, tighter padding)

```html
<!-- Angular -->
<ya-grid [rowData]="rows()" [columnDefs]="cols" theme="dark" density="compact" />
```

```tsx
// React
<YaGrid rowData={rows} columnDefs={cols} theme="dark" density="compact" />
```

---

## CSS Custom Properties

Override any `--ya-*` token on `.ya-grid` (or a wrapper class) to match your brand palette. Light/dark pairs resolve automatically via CSS `light-dark()` with a `@media (prefers-color-scheme: dark)` fallback.

### Color Tokens

| Token | Light Default | Dark Default | Usage |
| --- | --- | --- | --- |
| `--ya-bg-light` / `--ya-bg-dark` | `#ffffff` | `#11161f` | Grid outer background |
| `--ya-surface-light` / `--ya-surface-dark` | `#f8fafc` | `#18202c` | Header, toolbar, footer, and detail panel surface |
| `--ya-surface-elevated-light` / `--ya-surface-elevated-dark` | `#ffffff` | `#1f2937` | Popovers, inputs, and buttons |
| `--ya-row-odd-light` / `--ya-row-odd-dark` | `#ffffff` | `#11161f` | Odd row background |
| `--ya-row-even-light` / `--ya-row-even-dark` | `#fafbfc` | `#141a24` | Even row background |
| `--ya-row-hover-light` / `--ya-row-hover-dark` | `#f1f5f9` | `#1e293b` | Row hover highlight |
| `--ya-row-selected-light` / `--ya-row-selected-dark` | `#eff6ff` | `#172554` | Selected row background |
| `--ya-row-selected-hover-light` / `--ya-row-selected-hover-dark` | `#dbeafe` | `#1e3a8a` | Selected + hovered row background |
| `--ya-border-light` / `--ya-border-dark` | `#e2e8f0` | `#2a3444` | Cell and row borders |
| `--ya-border-strong-light` / `--ya-border-strong-dark` | `#cbd5e1` | `#3b475c` | Pinned zone dividers and inputs |
| `--ya-text-primary-light` / `--ya-text-primary-dark` | `#0f172a` | `#f1f5f9` | Primary cell & header text |
| `--ya-text-secondary-light` / `--ya-text-secondary-dark` | `#475569` | `#94a3b8` | Muted labels, group headers, icons |
| `--ya-accent-light` / `--ya-accent-dark` | `#2563eb` | `#60a5fa` | Focus rings, active sort/filter, checkboxes |
| `--ya-accent-subtle-light` / `--ya-accent-subtle-dark` | `rgba(37, 99, 235, 0.12)` | `rgba(96, 165, 250, 0.18)` | Active pill/badge tint |

### Typography & Sizing Tokens

| Token | Default | Description |
| --- | --- | --- |
| `--ya-font-family` | `system-ui, -apple-system, ...` | Base grid font stack |
| `--ya-font-size` | `13.5px` | Cell text size |
| `--ya-header-font-size` | `12.5px` | Header text size |
| `--ya-row-height` | `40px` | Default row height (`30px` in compact density). Virtual scrolling reads the effective value, so overriding it in a theme is safe. |
| `--ya-header-height` | `42px` | Leaf header row height |
| `--ya-floating-filter-height` | `36px` | Floating filter row height |
| `--ya-cell-padding-x` | `12px` | Horizontal cell padding |
| `--ya-border-radius` | `10px` | Outer grid border radius |
| `--ya-focus-ring` | `2px solid var(--ya-accent)` | Keyboard focus outline |

## Custom Brand Example

```css
.my-brand-grid .ya-grid {
  --ya-accent-light: #7c3aed;
  --ya-accent-dark: #a78bfa;
  --ya-border-radius: 6px;
  --ya-font-family: 'Inter', system-ui, sans-serif;
}
```

---

## Responsive & Touch Support

- **Automatic pinned-column collapse (`responsivePinning`):** On narrow viewports where pinned columns would leave less than `220px` for the scrollable center zone, left/right pinned columns temporarily fold into the center scroll area so every column remains reachable. Widening the container restores pinning automatically via `ResizeObserver` without altering saved column state. Opt out with `responsivePinning: false` or tune `responsivePinning: { minCenterWidth: 260 }`.
- **Narrow grids (`.ya-narrow`, 600px or less):** The grid adds the `ya-narrow` class to its root when it is 600px wide or less, which switches to a compact toolbar, full-width search box, wrapped toolbar controls, tighter pagination and tighter detail panel padding. Target `.ya-grid.ya-narrow` to adjust the narrow layout. (A CSS container query is not used, because the inline-size containment it needs would collapse the grid to zero width inside shrink-to-fit parents.)
- **Touch devices (`@media (hover: none)`):** Column header filter and menu buttons remain visible and tappable without requiring pointer hover, and popovers clamp to `min(300px, calc(100vw - 24px))`.

---

## Keyboard Shortcuts & Accessibility

YA-Grid implements the WAI-ARIA `grid` pattern (`role="grid"`, `row`, `columnheader`, `gridcell`, `aria-rowcount`, `aria-colcount`, `aria-sort`, `aria-selected`, `aria-expanded`, and roving `tabindex`).

| Shortcut | Action |
| --- | --- |
| `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` | Move cell focus across body rows and header row |
| `Home` / `End` | Jump to first / last column in the current row |
| `Cmd/Ctrl + Home` / `Cmd/Ctrl + End` | Jump to first cell / last cell of the displayed rows |
| `PageUp` / `PageDown` | Navigate to previous / next page (when paginated) |
| `Space` | Toggle row selection (hold `Shift` for range select) |
| `Enter` / `F2` / Double-click | Start inline editing on an editable cell |
| `Enter` / `Tab` / `Shift + Tab` (while editing) | Commit edit (and move to next/previous editable cell on `Tab`) |
| `Escape` (while editing) | Cancel edit and restore original value |
| `Escape` (in Global Search) | Clear search query |
| `Cmd/Ctrl + C` | Copy selected rows (or focused cell) as TSV to clipboard |
| `Cmd/Ctrl + Z` | Undo last cell edit |
| `Cmd/Ctrl + Shift + Z` / `Ctrl + Y` | Redo undone cell edit |
| `Shift + Click` on column header | Multi-column sort |
