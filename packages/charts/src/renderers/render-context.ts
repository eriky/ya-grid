import type { ExtractedChartModel, ExtractedSeries } from '../data/extract.js';
import { formatAxisTick } from '../scales/nice-scale.js';
import { svgEl } from '../svg-utils.js';
import type { ChartDatum, ChartLocaleText } from '../types.js';

export interface RendererContext<TData = Record<string, unknown>> {
  svg: SVGSVGElement;
  width: number;
  height: number;
  model: ExtractedChartModel<TData>;
  visibleSeries: ExtractedSeries<TData>[];
  locale: ChartLocaleText;
  gridlines: boolean;
  dataLabels: boolean;
  interactive: boolean;
  onHoverDatum: (
    datum: ChartDatum<TData> | null,
    clientX?: number,
    clientY?: number,
    anchorEl?: Element,
  ) => void;
  onActivateDatum: (datum: ChartDatum<TData>, event: MouseEvent | KeyboardEvent) => void;
}

export function bindDatumInteraction<TData>(
  el: SVGElement,
  datum: ChartDatum<TData>,
  ariaLabel: string,
  ctx: RendererContext<TData>,
): void {
  el.setAttribute('tabindex', '0');
  el.setAttribute('role', 'graphics-symbol');
  el.setAttribute('aria-label', ariaLabel);
  el.classList.add('st-chart-datum');
  if (ctx.interactive) el.classList.add('st-chart-datum-clickable');

  if (ctx.model.hasFilterSelection) {
    const active = ctx.model.activeCategories.has(datum.category);
    el.classList.toggle('is-active', active);
    el.classList.toggle('is-dimmed', !active);
  }

  el.addEventListener('pointerenter', (e) => {
    ctx.onHoverDatum(datum, e.clientX, e.clientY, el);
  });
  el.addEventListener('pointermove', (e) => {
    ctx.onHoverDatum(datum, e.clientX, e.clientY, el);
  });
  el.addEventListener('pointerleave', () => {
    ctx.onHoverDatum(null);
  });
  el.addEventListener('focus', () => {
    ctx.onHoverDatum(datum, undefined, undefined, el);
  });
  el.addEventListener('blur', () => {
    ctx.onHoverDatum(null);
  });
  el.addEventListener('click', (e) => {
    ctx.onActivateDatum(datum, e);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      ctx.onActivateDatum(datum, e);
    }
  });
}

export function drawHorizontalGridlines(
  parent: SVGGElement,
  plotLeft: number,
  plotWidth: number,
  ticks: number[],
  valueToY: (val: number) => number,
  showGridlines: boolean,
  tickFormatter: (v: number) => string = formatAxisTick,
): void {
  for (const t of ticks) {
    const y = valueToY(t);
    const isZero = t === 0;
    if (showGridlines || isZero) {
      parent.appendChild(
        svgEl('line', {
          x1: plotLeft,
          y1: y,
          x2: plotLeft + plotWidth,
          y2: y,
          class: isZero ? 'st-chart-axis-line' : 'st-chart-gridline',
        }),
      );
    }
    const label = svgEl('text', {
      x: plotLeft - 8,
      y: y + 3.5,
      'text-anchor': 'end',
      class: 'st-chart-tick-label',
    });
    label.textContent = tickFormatter(t);
    parent.appendChild(label);
  }
}

export function drawVerticalGridlines(
  parent: SVGGElement,
  plotTop: number,
  plotHeight: number,
  ticks: number[],
  valueToX: (val: number) => number,
  showGridlines: boolean,
  tickFormatter: (v: number) => string = formatAxisTick,
): void {
  for (const t of ticks) {
    const x = valueToX(t);
    const isZero = t === 0;
    if (showGridlines || isZero) {
      parent.appendChild(
        svgEl('line', {
          x1: x,
          y1: plotTop,
          x2: x,
          y2: plotTop + plotHeight,
          class: isZero ? 'st-chart-axis-line' : 'st-chart-gridline',
        }),
      );
    }
    const label = svgEl('text', {
      x,
      y: plotTop + plotHeight + 16,
      'text-anchor': 'middle',
      class: 'st-chart-tick-label',
    });
    label.textContent = tickFormatter(t);
    parent.appendChild(label);
  }
}
