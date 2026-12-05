export interface LinearScale {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

function niceNum(range: number, round: boolean): number {
  const exp = Math.floor(Math.log10(range));
  const frac = range / 10 ** exp;
  let niceFrac: number;
  if (round) {
    if (frac < 1.5) niceFrac = 1;
    else if (frac < 3) niceFrac = 2;
    else if (frac < 7) niceFrac = 5;
    else niceFrac = 10;
  } else {
    if (frac <= 1) niceFrac = 1;
    else if (frac <= 2) niceFrac = 2;
    else if (frac <= 5) niceFrac = 5;
    else niceFrac = 10;
  }
  return niceFrac * 10 ** exp;
}

/**
 * Computes clean human-readable axis bounds and tick marks.
 * Zero is anchored when `anchorZero` is true (bar/column/stacked charts).
 */
export function niceLinearScale(
  rawMin: number,
  rawMax: number,
  maxTicks = 5,
  anchorZero = true,
): LinearScale {
  let lo = Number.isFinite(rawMin) ? rawMin : 0;
  let hi = Number.isFinite(rawMax) ? rawMax : 0;
  if (anchorZero) {
    if (lo > 0) lo = 0;
    if (hi < 0) hi = 0;
  }
  if (lo === hi) {
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.1 || 1;
    lo = anchorZero && lo >= 0 ? 0 : lo - pad;
    hi = anchorZero && hi <= 0 ? 0 : hi + pad;
  }

  const count = Math.max(2, maxTicks);
  const range = niceNum(hi - lo, false);
  const step = niceNum(range / (count - 1), true);
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;

  const precision = Math.max(0, -Math.floor(Math.log10(step)) + 2);
  const clean = (n: number) => {
    const rounded = Number(n.toFixed(Math.min(12, precision)));
    return Object.is(rounded, -0) ? 0 : rounded;
  };

  const ticks: number[] = [];
  for (let v = min; v <= max + step * 0.25; v += step) {
    ticks.push(clean(v));
  }
  return {
    min: clean(min),
    max: clean(ticks[ticks.length - 1] ?? max),
    step: clean(step),
    ticks,
  };
}

const COMPACT_FORMATTER = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const STANDARD_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});

export function formatAxisTick(value: number): string {
  if (Math.abs(value) >= 10_000) return COMPACT_FORMATTER.format(value);
  return STANDARD_FORMATTER.format(value);
}

export function formatChartValue(value: number): string {
  return STANDARD_FORMATTER.format(value);
}
