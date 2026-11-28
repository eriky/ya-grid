import type {
  CellClassParams,
  CellRendererParams,
  ColDef,
  ColumnTypeDef,
  VanillaCellRendererFn,
} from '../api/types.js';

/**
 * Shared brand symbol recognized by framework adapters (`@ya-grid/react`, `@ya-grid/vue`, etc.)
 * so built-in and user-marked vanilla DOM cell renderers bypass framework portal/teleport overhead.
 */
export const VANILLA_RENDERER_SYMBOL = Symbol.for('ya-grid.vanilla-renderer');

/**
 * Marks a function as a plain DOM cell renderer so framework adapters let `@ya-grid/core`
 * mount its returned `HTMLElement` or string directly without framework wrapper overhead.
 */
export function markVanillaRenderer<TData = Record<string, unknown>, TValue = unknown>(
  fn: VanillaCellRendererFn<TData, TValue>,
): VanillaCellRendererFn<TData, TValue> {
  Object.defineProperty(fn, VANILLA_RENDERER_SYMBOL, { value: true, configurable: true });
  return fn;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function signClassFor(value: unknown, colorizeSign: boolean): string[] {
  const classes = ['ya-col-numeric'];
  if (!colorizeSign) return classes;
  const n = toFiniteNumber(value);
  if (n === null) return classes;
  if (n > 0) classes.push('ya-num-pos');
  else if (n < 0) classes.push('ya-num-neg');
  else classes.push('ya-num-zero');
  return classes;
}

export interface CurrencyColumnOptions {
  /** BCP 47 locale (default `'en-US'`). */
  locale?: string;
  /** ISO 4217 currency code (default `'USD'`). */
  currency?: string;
  /** Minimum fraction digits (default `0`). */
  minimumFractionDigits?: number;
  /** Maximum fraction digits (default `2`, or `1` when `compact: true`). */
  maximumFractionDigits?: number;
  /** `'accounting'` renders negatives in parentheses, e.g. `($1,250)`. */
  currencySign?: 'standard' | 'accounting';
  /** Controls explicit `+`/`-` sign rendering. */
  signDisplay?: 'auto' | 'always' | 'exceptZero' | 'never';
  /** Compact notation (`$1.4M`, `$42K`). */
  compact?: boolean;
  /** Apply semantic positive (green) / negative (red) text coloring. */
  colorizeSign?: boolean;
  /** Horizontal alignment (default `'right'`). */
  align?: 'left' | 'center' | 'right';
}

/**
 * Built-in financial / currency column preset using native `Intl.NumberFormat`
 * with tabular numerals, right alignment, numeric sorting/filtering, and optional accounting notation.
 */
export function currencyColumn<TData = Record<string, unknown>>(
  options: CurrencyColumnOptions = {},
): Partial<ColDef<TData, number>> {
  const {
    locale = 'en-US',
    currency = 'USD',
    minimumFractionDigits = 0,
    maximumFractionDigits = options.compact ? 1 : 2,
    currencySign = 'standard',
    signDisplay = 'auto',
    compact = false,
    colorizeSign = false,
    align = 'right',
  } = options;

  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits,
    maximumFractionDigits,
    currencySign,
    signDisplay,
    notation: compact ? 'compact' : 'standard',
  });

  return {
    dataType: 'number',
    filter: 'number',
    cellEditor: 'number',
    align,
    cellClass: ({ value }: CellClassParams<TData, number>) => signClassFor(value, colorizeSign),
    valueFormatter: ({ value }) => {
      const n = toFiniteNumber(value);
      return n === null ? '' : formatter.format(n);
    },
  };
}

export interface PercentColumnOptions {
  /**
   * `'percent'` (default): `85` formats as `85%`.
   * `'unit'`: `0.85` formats as `85%`.
   */
  scale?: 'percent' | 'unit';
  /** BCP 47 locale (default `'en-US'`). */
  locale?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  signDisplay?: 'auto' | 'always' | 'exceptZero' | 'never';
  /** Apply semantic positive (green) / negative (red) text coloring. */
  colorizeSign?: boolean;
  align?: 'left' | 'center' | 'right';
}

/** Built-in percentage column preset with tabular numerals and numeric sort/filter. */
export function percentColumn<TData = Record<string, unknown>>(
  options: PercentColumnOptions = {},
): Partial<ColDef<TData, number>> {
  const {
    scale = 'percent',
    locale = 'en-US',
    minimumFractionDigits = 0,
    maximumFractionDigits = 1,
    signDisplay = 'auto',
    colorizeSign = false,
    align = 'right',
  } = options;

  const formatter = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits,
    maximumFractionDigits,
    signDisplay,
  });

  return {
    dataType: 'number',
    filter: 'number',
    cellEditor: 'number',
    align,
    cellClass: ({ value }: CellClassParams<TData, number>) => signClassFor(value, colorizeSign),
    valueFormatter: ({ value }) => {
      const n = toFiniteNumber(value);
      if (n === null) return '';
      return formatter.format(scale === 'percent' ? n / 100 : n);
    },
  };
}

export interface BarColumnThresholds {
  /** Value at or above which the bar uses the warning tone (or at/below when `invert: true`). */
  warn?: number;
  /** Value at or above which the bar uses the danger tone (or at/below when `invert: true`). */
  danger?: number;
  /** When `true`, lower values trigger `warn`/`danger` and higher values render in the success tone. */
  invert?: boolean;
}

export interface BarColumnOptions {
  /** Minimum scale value (default `0`). */
  min?: number;
  /** Maximum scale value (default `100`). */
  max?: number;
  /** Display the formatted numeric label alongside the bar (default `true`). */
  showValue?: boolean;
  /** Custom value label formatter. Defaults to `${Math.round(v)}%` for 0–100 bars. */
  valueFormatter?: (value: number) => string;
  /** Optional custom CSS fill color (overrides tone coloring). */
  color?: string;
  /** Optional threshold-based semantic coloring (`accent`, `success`, `warning`, `danger`). */
  thresholds?: BarColumnThresholds;
  /** Bar track height in pixels (default `6`). */
  height?: number;
}

/**
 * Built-in progress / value bar column preset. Renders an accessible `role="progressbar"`
 * inline bar using `--ya-*` theme tokens at 60fps across all framework adapters.
 */
export function barColumn<TData = Record<string, unknown>>(
  options: BarColumnOptions = {},
): Partial<ColDef<TData, number>> {
  const {
    min = 0,
    max = 100,
    showValue = true,
    valueFormatter,
    color,
    thresholds,
    height = 6,
  } = options;

  const formatNum = (n: number): string => {
    if (valueFormatter) return valueFormatter(n);
    if (min === 0 && max === 100) return `${Math.round(n)}%`;
    return String(n);
  };

  const resolveTone = (n: number): 'accent' | 'success' | 'warning' | 'danger' => {
    if (!thresholds) return 'accent';
    const { warn, danger, invert } = thresholds;
    if (invert) {
      if (danger !== undefined && n <= danger) return 'danger';
      if (warn !== undefined && n <= warn) return 'warning';
      return 'success';
    }
    if (danger !== undefined && n >= danger) return 'danger';
    if (warn !== undefined && n >= warn) return 'warning';
    return 'success';
  };

  const renderer = markVanillaRenderer<TData, number>(
    ({ value, formattedValue }: CellRendererParams<TData, number>) => {
      const n = toFiniteNumber(value);
      if (n === null) return '';

      const span = max - min;
      const pct = span > 0 ? Math.min(100, Math.max(0, ((n - min) / span) * 100)) : 0;

      const wrap = document.createElement('div');
      wrap.className = 'ya-bar-cell';

      const track = document.createElement('div');
      track.className = 'ya-bar-track';
      track.setAttribute('role', 'progressbar');
      track.setAttribute('aria-valuemin', String(min));
      track.setAttribute('aria-valuemax', String(max));
      track.setAttribute('aria-valuenow', String(n));
      if (height !== 6) track.style.height = `${height}px`;

      const fill = document.createElement('div');
      fill.className = 'ya-bar-fill';
      fill.dataset.tone = resolveTone(n);
      fill.style.width = `${pct.toFixed(1)}%`;
      if (color) fill.style.backgroundColor = color;
      track.appendChild(fill);
      wrap.appendChild(track);

      if (showValue) {
        const label = document.createElement('span');
        label.className = 'ya-bar-value';
        label.textContent = formattedValue || formatNum(n);
        wrap.appendChild(label);
      }

      return wrap;
    },
  );

  return {
    dataType: 'number',
    filter: 'number',
    cellEditor: 'number',
    valueFormatter: ({ value }) => {
      const n = toFiniteNumber(value);
      return n === null ? '' : formatNum(n);
    },
    cellRenderer: renderer,
  };
}

export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'purple' | 'neutral';

export interface BadgeStyleConfig {
  tone?: BadgeTone;
  label?: string;
  bg?: string;
  color?: string;
}

export interface BadgeColumnOptions {
  /** Maps raw cell values to a semantic tone or custom label/color config. */
  map?: Record<string, BadgeTone | BadgeStyleConfig>;
  /** Fallback tone when a value is not present in `map` (default `'neutral'`). */
  defaultTone?: BadgeTone;
  /** Render a subtle status indicator dot before the label (default `false`). */
  dot?: boolean;
}

/** Built-in theme-aware pill / status badge column preset. */
export function badgeColumn<TData = Record<string, unknown>>(
  options: BadgeColumnOptions = {},
): Partial<ColDef<TData, string>> {
  const { map = {}, defaultTone = 'neutral', dot = false } = options;

  const renderer = markVanillaRenderer<TData, string>(
    ({ value, formattedValue }: CellRendererParams<TData, string>) => {
      if (value === null || value === undefined || value === '') return '';
      const key = String(value);
      const entry = map[key];
      const cfg: BadgeStyleConfig = typeof entry === 'string' ? { tone: entry } : (entry ?? {});
      const tone = cfg.tone ?? defaultTone;
      const text = cfg.label ?? (formattedValue || key);

      const pill = document.createElement('span');
      pill.className = 'ya-badge';
      pill.dataset.tone = tone;
      if (cfg.bg) pill.style.backgroundColor = cfg.bg;
      if (cfg.color) pill.style.color = cfg.color;

      if (dot) {
        const dotEl = document.createElement('span');
        dotEl.className = 'ya-badge-dot';
        dotEl.setAttribute('aria-hidden', 'true');
        pill.appendChild(dotEl);
      }

      pill.appendChild(document.createTextNode(text));
      return pill;
    },
  );

  return {
    filter: 'set',
    cellRenderer: renderer,
  };
}

export interface BooleanColumnOptions {
  /** Visual presentation: `'icon'` (default), `'pill'`, or `'text'`. */
  style?: 'icon' | 'pill' | 'text';
  /** Accessible / formatted label for `true` (default `'Yes'`). */
  trueLabel?: string;
  /** Accessible / formatted label for `false` (default `'No'`). */
  falseLabel?: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Built-in boolean column preset with checkbox editing and icon/pill/text rendering. */
export function booleanColumn<TData = Record<string, unknown>>(
  options: BooleanColumnOptions = {},
): Partial<ColDef<TData, boolean>> {
  const { style = 'icon', trueLabel = 'Yes', falseLabel = 'No' } = options;

  const renderer = markVanillaRenderer<TData, boolean>(
    ({ value }: CellRendererParams<TData, boolean>) => {
      if (value === null || value === undefined) return '';
      const truthy = Boolean(value);
      const label = truthy ? trueLabel : falseLabel;

      if (style === 'text') {
        const span = document.createElement('span');
        span.className = truthy ? 'ya-bool-text ya-bool-true' : 'ya-bool-text ya-bool-false';
        span.textContent = label;
        return span;
      }

      if (style === 'pill') {
        const pill = document.createElement('span');
        pill.className = 'ya-badge';
        pill.dataset.tone = truthy ? 'success' : 'neutral';
        pill.textContent = label;
        return pill;
      }

      const wrap = document.createElement('span');
      wrap.className = truthy ? 'ya-bool-icon ya-bool-true' : 'ya-bool-icon ya-bool-false';
      wrap.setAttribute('role', 'img');
      wrap.setAttribute('aria-label', label);
      wrap.title = label;

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('width', '15');
      svg.setAttribute('height', '15');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('aria-hidden', 'true');

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', truthy ? 'M3.5 8.5 6.5 11.5 12.5 4.5' : 'M4.5 8h7');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
      wrap.appendChild(svg);
      return wrap;
    },
  );

  return {
    dataType: 'boolean',
    align: 'center',
    filter: 'set',
    cellEditor: 'checkbox',
    valueFormatter: ({ value }) => {
      if (value === null || value === undefined) return '';
      return value ? trueLabel : falseLabel;
    },
    cellRenderer: renderer,
  };
}

export interface SparklineColumnOptions {
  /** Chart style: `'area'` (default), `'line'`, or `'bar'`. */
  variant?: 'area' | 'line' | 'bar';
  /** SVG width in pixels (default `88`). */
  width?: number;
  /** SVG height in pixels (default `22`). */
  height?: number;
  /** Line stroke width in pixels (default `1.6`). */
  strokeWidth?: number;
  /** Fixed CSS color override (disables automatic trend coloring unless omitted). */
  color?: string;
  /** Color green when last > first, red when last < first, neutral when flat (default `true`). */
  trendColor?: boolean;
  /** Show the formatted latest series value next to the sparkline (default `false`). */
  showLastValue?: boolean;
  /** Formats individual values for `showLastValue`, `aria-label`, and CSV export. */
  valueFormatter?: (value: number) => string;
}

function extractSeries(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const nums: number[] = [];
  for (const item of value) {
    const n = toFiniteNumber(item);
    if (n !== null) nums.push(n);
  }
  return nums;
}

/**
 * Built-in zero-dependency inline SVG sparkline column preset for `number[]` series.
 * Supports `'area'`, `'line'`, and `'bar'` variants, trend coloring, and sorting by latest value.
 */
export function sparklineColumn<TData = Record<string, unknown>>(
  options: SparklineColumnOptions = {},
): Partial<ColDef<TData, number[]>> {
  const {
    variant = 'area',
    width = 88,
    height = 22,
    strokeWidth = 1.6,
    color,
    trendColor = true,
    showLastValue = false,
    valueFormatter = (v: number) => String(Math.round(v * 10) / 10),
  } = options;

  const renderer = markVanillaRenderer<TData, number[]>(
    ({ value }: CellRendererParams<TData, number[]>) => {
      const series = extractSeries(value);
      if (series.length === 0) return '';

      const first = series[0]!;
      const last = series[series.length - 1]!;
      let minVal = first;
      let maxVal = first;
      for (let i = 1; i < series.length; i++) {
        const v = series[i]!;
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }

      const trend: 'up' | 'down' | 'flat' = last > first ? 'up' : last < first ? 'down' : 'flat';

      const wrap = document.createElement('div');
      wrap.className = 'ya-sparkline-cell';
      if (trendColor && !color) {
        wrap.dataset.trend = trend;
      }
      if (color) {
        wrap.style.color = color;
      }

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'ya-sparkline-svg');
      svg.setAttribute('width', String(width));
      svg.setAttribute('height', String(height));
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svg.setAttribute('role', 'img');
      svg.setAttribute(
        'aria-label',
        `Trend: ${valueFormatter(first)} to ${valueFormatter(last)} (min ${valueFormatter(minVal)}, max ${valueFormatter(maxVal)})`,
      );

      const padY = 2.5;
      const innerH = Math.max(1, height - padY * 2);
      const range = maxVal - minVal;

      if (variant === 'bar') {
        const gap = 1.5;
        const barW = Math.max(1.5, (width - gap * (series.length - 1)) / series.length);
        const baseline = Math.min(minVal, 0);
        const barSpan = Math.max(1e-6, maxVal - baseline);
        for (let i = 0; i < series.length; i++) {
          const v = series[i]!;
          const h = Math.max(2, ((v - baseline) / barSpan) * innerH);
          const rect = document.createElementNS(SVG_NS, 'rect');
          rect.setAttribute('x', (i * (barW + gap)).toFixed(1));
          rect.setAttribute('y', (height - padY - h).toFixed(1));
          rect.setAttribute('width', barW.toFixed(1));
          rect.setAttribute('height', h.toFixed(1));
          rect.setAttribute('rx', '1');
          rect.setAttribute('fill', 'currentColor');
          rect.setAttribute('fill-opacity', i === series.length - 1 ? '1' : '0.68');
          svg.appendChild(rect);
        }
      } else {
        const padX = 2;
        const innerW = Math.max(1, width - padX * 2);
        const stepX = series.length > 1 ? innerW / (series.length - 1) : 0;
        const points: Array<[number, number]> = series.map((v, i) => {
          const x = series.length > 1 ? padX + i * stepX : width / 2;
          const norm = range > 0 ? (v - minVal) / range : 0.5;
          const y = padY + (1 - norm) * innerH;
          return [x, y];
        });

        const linePath = points
          .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
          .join(' ');

        if (variant === 'area' && points.length > 1) {
          const firstPt = points[0]!;
          const lastPt = points[points.length - 1]!;
          const area = document.createElementNS(SVG_NS, 'path');
          area.setAttribute(
            'd',
            `${linePath} L${lastPt[0].toFixed(1)} ${(height - padY).toFixed(1)} L${firstPt[0].toFixed(1)} ${(height - padY).toFixed(1)} Z`,
          );
          area.setAttribute('fill', 'currentColor');
          area.setAttribute('fill-opacity', '0.16');
          svg.appendChild(area);
        }

        if (points.length > 1) {
          const stroke = document.createElementNS(SVG_NS, 'path');
          stroke.setAttribute('d', linePath);
          stroke.setAttribute('fill', 'none');
          stroke.setAttribute('stroke', 'currentColor');
          stroke.setAttribute('stroke-width', String(strokeWidth));
          stroke.setAttribute('stroke-linecap', 'round');
          stroke.setAttribute('stroke-linejoin', 'round');
          svg.appendChild(stroke);
        }

        const lastPt = points[points.length - 1]!;
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', lastPt[0].toFixed(1));
        dot.setAttribute('cy', lastPt[1].toFixed(1));
        dot.setAttribute('r', '2.1');
        dot.setAttribute('fill', 'currentColor');
        svg.appendChild(dot);
      }

      wrap.appendChild(svg);

      if (showLastValue) {
        const lbl = document.createElement('span');
        lbl.className = 'ya-sparkline-value';
        lbl.textContent = valueFormatter(last);
        wrap.appendChild(lbl);
      }

      return wrap;
    },
  );

  return {
    sortable: true,
    filter: false,
    comparator: (a, b) => {
      const sa = extractSeries(a);
      const sb = extractSeries(b);
      const la = sa.length > 0 ? sa[sa.length - 1]! : Number.NEGATIVE_INFINITY;
      const lb = sb.length > 0 ? sb[sb.length - 1]! : Number.NEGATIVE_INFINITY;
      return la - lb;
    },
    valueFormatter: ({ value }) => {
      const series = extractSeries(value);
      return series.map(valueFormatter).join(', ');
    },
    cellRenderer: renderer,
  };
}

/**
 * Convenience map of default built-in column presets ready to pass into `GridOptions.columnTypes`:
 * `currency`, `accounting`, `percent`, `bar`, `badge`, `boolean`, and `sparkline`.
 */
export function createBuiltInColumnTypes<TData = Record<string, unknown>>(): Record<
  string,
  ColumnTypeDef<TData>
> {
  return {
    currency: currencyColumn<TData>(),
    accounting: currencyColumn<TData>({ currencySign: 'accounting', colorizeSign: true }),
    percent: percentColumn<TData>(),
    bar: barColumn<TData>(),
    badge: badgeColumn<TData>(),
    boolean: booleanColumn<TData>(),
    sparkline: sparklineColumn<TData>(),
  };
}
