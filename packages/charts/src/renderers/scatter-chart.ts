import { formatAxisTick, niceLinearScale } from '../scales/nice-scale.js';
import { seriesColorVar, svgEl, truncateLabel } from '../svg-utils.js';
import {
  bindDatumInteraction,
  drawHorizontalGridlines,
  drawVerticalGridlines,
  type RendererContext,
} from './render-context.js';

export function renderScatterChart<TData>(ctx: RendererContext<TData>): void {
  const { svg, width, height, model, visibleSeries } = ctx;
  const visibleIds = new Set(visibleSeries.map((s) => s.id));
  const points = model.scatterPoints.filter(
    (p) => visibleSeries.length === 0 || visibleIds.has(p.seriesId),
  );
  if (points.length === 0) return;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minSize = Infinity;
  let maxSize = -Infinity;

  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (p.size !== undefined) {
      if (p.size < minSize) minSize = p.size;
      if (p.size > maxSize) maxSize = p.size;
    }
  }

  const xScale = niceLinearScale(minX, maxX, 5, false);
  const yScale = niceLinearScale(minY, maxY, 5, false);
  const xSpan = Math.max(1e-9, xScale.max - xScale.min);
  const ySpan = Math.max(1e-9, yScale.max - yScale.min);

  const pad = { top: 14, right: 18, bottom: 40, left: 56 };
  const plotW = Math.max(40, width - pad.left - pad.right);
  const plotH = Math.max(40, height - pad.top - pad.bottom);

  const valToX = (v: number) => pad.left + ((v - xScale.min) / xSpan) * plotW;
  const valToY = (v: number) => pad.top + ((yScale.max - v) / ySpan) * plotH;

  const gridG = svgEl('g', { class: 'st-chart-grid' });
  drawHorizontalGridlines(gridG, pad.left, plotW, yScale.ticks, valToY, ctx.gridlines, (v) =>
    Math.abs(v) >= 10_000 ? formatAxisTick(v) : ctx.model.scatterYFormatter(v),
  );
  drawVerticalGridlines(gridG, pad.top, plotH, xScale.ticks, valToX, ctx.gridlines, (v) =>
    Math.abs(v) >= 10_000 ? formatAxisTick(v) : ctx.model.scatterXFormatter(v),
  );
  svg.appendChild(gridG);

  const ptsG = svgEl('g', { class: 'st-chart-scatter-points' });
  const sizeSpan = maxSize > minSize ? maxSize - minSize : 0;

  for (const p of points) {
    const cx = valToX(p.x);
    const cy = valToY(p.y);
    const r = p.size !== undefined && sizeSpan > 0 ? 4 + ((p.size - minSize) / sizeSpan) * 9 : 4.8;
    const color = seriesColorVar(p.colorIndex, p.colorOverride);
    const dot = svgEl('circle', {
      cx: cx.toFixed(1),
      cy: cy.toFixed(1),
      r: r.toFixed(1),
      fill: color,
      'fill-opacity': '0.78',
      stroke: color,
      'stroke-width': '1.5',
      class: 'st-chart-scatter-dot',
    });
    const label = `${p.category}: ${model.scatterXLabel ?? 'X'} ${p.formattedX}, ${model.scatterYLabel ?? 'Y'} ${p.formattedY}`;
    bindDatumInteraction(dot, p.datum, label, ctx);
    ptsG.appendChild(dot);
  }
  svg.appendChild(ptsG);

  if (model.scatterXLabel) {
    const xAxisLbl = svgEl('text', {
      x: (pad.left + plotW / 2).toFixed(1),
      y: height - 4,
      'text-anchor': 'middle',
      class: 'st-chart-axis-title',
    });
    xAxisLbl.textContent = truncateLabel(model.scatterXLabel, 32);
    svg.appendChild(xAxisLbl);
  }
}
