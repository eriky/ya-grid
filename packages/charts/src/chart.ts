import { type GridApi, type GridThemeMode, resolveColumnFilterType } from '@stramien/core';
import { type ExtractedChartModel, extractChartModel } from './data/extract.js';
import { resolveChartLocale } from './i18n.js';
import { renderBarChart } from './renderers/bar-chart.js';
import { renderLineChart } from './renderers/line-chart.js';
import { renderPieChart } from './renderers/pie-chart.js';
import type { RendererContext } from './renderers/render-context.js';
import { renderScatterChart } from './renderers/scatter-chart.js';
import {
  exportSvgToPng,
  SVG_NS,
  serializeInlinedSvg,
  seriesColorVar,
  triggerBlobDownload,
} from './svg-utils.js';
import type { ChartDatum, ChartInstance, ChartLocaleText, ChartOptions } from './types.js';

const SYNCED_THEME_VARS = [
  '--st-bg',
  '--st-surface',
  '--st-surface-elevated',
  '--st-border-color',
  '--st-border-strong',
  '--st-text-primary',
  '--st-text-secondary',
  '--st-accent',
  '--st-accent-subtle',
  '--st-shadow-color',
] as const;

export class StramienChartCore<TData = Record<string, unknown>> implements ChartInstance<TData> {
  private readonly host: HTMLElement;
  private options: ChartOptions<TData>;
  private readonly rootEl: HTMLDivElement;
  private readonly headEl: HTMLDivElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly subtitleEl: HTMLParagraphElement;
  private readonly stageEl: HTMLDivElement;
  private readonly svgEl: SVGSVGElement;
  private readonly emptyEl: HTMLDivElement;
  private readonly tooltipEl: HTMLDivElement;
  private readonly legendEl: HTMLDivElement;

  private readonly hiddenSeries = new Set<string>();
  private unsubscribes: Array<() => void> = [];
  private boundApi: GridApi<TData> | undefined;
  private resizeObserver: ResizeObserver | null = null;
  private renderRaf: number | null = null;
  private destroyed = false;
  private suspended = false;
  private lastModel: ExtractedChartModel<TData> | null = null;
  private lastLocale: ChartLocaleText | null = null;
  private lastWidth = 560;
  private lastHeight = 240;

  constructor(container: HTMLElement, options: ChartOptions<TData> = {}) {
    this.host = container;
    this.options = { ...options };

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'st-chart';
    this.rootEl.setAttribute('role', 'region');

    this.headEl = document.createElement('div');
    this.headEl.className = 'st-chart-head';
    this.headEl.hidden = true;

    this.titleEl = document.createElement('h3');
    this.titleEl.className = 'st-chart-title';
    this.subtitleEl = document.createElement('p');
    this.subtitleEl.className = 'st-chart-subtitle';
    this.subtitleEl.hidden = true;
    this.headEl.append(this.titleEl, this.subtitleEl);

    this.stageEl = document.createElement('div');
    this.stageEl.className = 'st-chart-stage';

    this.svgEl = document.createElementNS(SVG_NS, 'svg');
    this.svgEl.setAttribute('class', 'st-chart-svg');
    this.svgEl.setAttribute('role', 'img');

    this.emptyEl = document.createElement('div');
    this.emptyEl.className = 'st-chart-empty';
    this.emptyEl.hidden = true;

    this.tooltipEl = document.createElement('div');
    this.tooltipEl.className = 'st-chart-tooltip';
    this.tooltipEl.setAttribute('role', 'status');
    this.tooltipEl.hidden = true;

    this.stageEl.append(this.svgEl, this.emptyEl, this.tooltipEl);

    this.legendEl = document.createElement('div');
    this.legendEl.className = 'st-chart-legend';
    this.legendEl.hidden = true;

    this.rootEl.append(this.headEl, this.stageEl, this.legendEl);
    this.host.appendChild(this.rootEl);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.scheduleRender();
      });
      this.resizeObserver.observe(this.stageEl);
    }

    this.bindToApi(this.options.api);
    this.renderNow();
  }

  getElement(): HTMLElement {
    return this.rootEl;
  }

  update(next: Partial<ChartOptions<TData>>): void {
    if (this.destroyed) return;
    const prevApi = this.options.api;
    const prevType = this.options.type;
    this.options = { ...this.options, ...next };
    if (this.options.type !== prevType) {
      this.hiddenSeries.clear();
    }
    if (this.options.api !== prevApi && !this.suspended) {
      this.bindToApi(this.options.api);
    }
    this.renderNow();
  }

  refresh(): void {
    if (this.destroyed) return;
    this.renderNow();
  }

  /**
   * Stops following the grid and drawing, for a chart nobody can see (a closed panel).
   * `update()` still stores options; `resume()` picks up where the grid is by then.
   */
  suspend(): void {
    if (this.destroyed || this.suspended) return;
    this.suspended = true;
    if (this.renderRaf !== null) {
      cancelAnimationFrame(this.renderRaf);
      this.renderRaf = null;
    }
    this.unbindApi();
  }

  /** Follows the grid again after `suspend()`. The caller draws, with `update()` or `refresh()`. */
  resume(): void {
    if (this.destroyed || !this.suspended) return;
    this.suspended = false;
    this.bindToApi(this.options.api);
  }

  exportSvg(fileName?: string): string {
    const markup = serializeInlinedSvg(this.svgEl, this.rootEl);
    if (fileName) {
      triggerBlobDownload(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }), fileName);
    }
    return markup;
  }

  async exportPng(fileName = 'chart.png'): Promise<void> {
    const markup = serializeInlinedSvg(this.svgEl, this.rootEl);
    await exportSvgToPng(markup, this.lastWidth, this.lastHeight, fileName);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.renderRaf !== null) {
      cancelAnimationFrame(this.renderRaf);
      this.renderRaf = null;
    }
    this.unbindApi();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.rootEl.remove();
  }

  private bindToApi(api: GridApi<TData> | undefined): void {
    if (this.boundApi === api) return;
    this.unbindApi();
    this.boundApi = api;
    if (!api) return;
    const schedule = () => this.scheduleRender();
    this.unsubscribes.push(
      api.on('modelUpdated', schedule),
      api.on('filterChanged', schedule),
      api.on('sortChanged', schedule),
      api.on('selectionChanged', schedule),
      api.on('cellSelectionChanged', schedule),
      api.on('columnVisibilityChanged', schedule),
      api.on('themeChanged', schedule),
      // Another page or page size shows other rows (`scope: 'displayed'`) without a new model
      api.on('paginationChanged', schedule),
    );
  }

  private unbindApi(): void {
    for (const off of this.unsubscribes) off();
    this.unsubscribes = [];
    this.boundApi = undefined;
  }

  private scheduleRender(): void {
    if (this.destroyed || this.suspended || this.renderRaf !== null) return;
    if (typeof requestAnimationFrame === 'function') {
      this.renderRaf = requestAnimationFrame(() => {
        this.renderRaf = null;
        if (!this.destroyed) this.renderNow();
      });
    } else {
      this.renderNow();
    }
  }

  private syncTheme(): void {
    const explicitTheme = this.options.theme;
    const api = this.options.api;
    const gridRoot = api?.getRootElement();
    const theme: GridThemeMode | undefined = explicitTheme ?? api?.getTheme();

    if (theme) {
      this.rootEl.dataset.stTheme = theme;
    } else {
      delete this.rootEl.dataset.stTheme;
    }

    // Companion charts placed outside .st-grid inherit custom theme palettes (e.g. .st-theme-nordic)
    if (
      !explicitTheme &&
      gridRoot &&
      !gridRoot.contains(this.rootEl) &&
      typeof getComputedStyle === 'function'
    ) {
      const cs = getComputedStyle(gridRoot);
      for (const prop of SYNCED_THEME_VARS) {
        const val = cs.getPropertyValue(prop).trim();
        if (val) this.rootEl.style.setProperty(prop, val);
      }
      const scheme = cs.colorScheme;
      if (scheme) this.rootEl.style.colorScheme = scheme;
    } else {
      for (const prop of SYNCED_THEME_VARS) {
        this.rootEl.style.removeProperty(prop);
      }
      this.rootEl.style.removeProperty('color-scheme');
    }
  }

  private renderNow(): void {
    if (this.destroyed || this.suspended) return;
    this.syncTheme();

    const locale = resolveChartLocale(this.options.api, this.options.localeText);
    const model = extractChartModel(this.options, locale);
    this.lastModel = model;
    this.lastLocale = locale;
    this.pruneHiddenSeries(model);

    const titleText = this.options.title?.trim() ?? '';
    const subtitleText = this.options.subtitle?.trim() ?? '';
    this.headEl.hidden = !titleText && !subtitleText;
    this.titleEl.textContent = titleText;
    this.titleEl.hidden = !titleText;
    this.subtitleEl.textContent = subtitleText;
    this.subtitleEl.hidden = !subtitleText;

    const ariaLabel =
      this.options.ariaLabel ?? (titleText || model.categoryHeaderName || locale.chartTitleDefault);
    this.rootEl.setAttribute('aria-label', ariaLabel);
    this.svgEl.setAttribute('aria-label', ariaLabel);

    const hasHeightOption = typeof this.options.height === 'number' && this.options.height > 0;
    if (hasHeightOption) {
      this.stageEl.style.height = `${this.options.height}px`;
    } else {
      this.stageEl.style.removeProperty('height');
    }

    const width = Math.max(
      160,
      Math.floor(this.stageEl.clientWidth || this.rootEl.clientWidth || 560),
    );
    const height = Math.max(
      120,
      Math.floor(hasHeightOption ? this.options.height! : this.stageEl.clientHeight || 240),
    );
    this.lastWidth = width;
    this.lastHeight = height;

    this.svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.svgEl.setAttribute('width', String(width));
    this.svgEl.setAttribute('height', String(height));
    this.svgEl.innerHTML = '';
    this.hideTooltip();

    this.renderLegend(model);

    if (model.isEmpty) {
      this.svgEl.style.display = 'none';
      this.emptyEl.hidden = false;
      this.emptyEl.textContent = this.options.emptyMessage ?? locale.chartNoData;
      return;
    }

    this.svgEl.style.display = '';
    this.emptyEl.hidden = true;

    const isPie = model.type === 'pie' || model.type === 'donut';
    const visibleSeries = isPie
      ? model.series
      : model.series.filter((s) => !this.hiddenSeries.has(s.id));

    if (visibleSeries.length === 0 && model.series.length > 0) {
      this.svgEl.style.display = 'none';
      this.emptyEl.hidden = false;
      this.emptyEl.textContent = this.options.emptyMessage ?? locale.chartNoData;
      return;
    }

    const interactive = Boolean(
      this.options.onDatumClick ||
        (this.options.api && (this.options.clickAction ?? 'none') !== 'none'),
    );

    const ctx: RendererContext<TData> = {
      svg: this.svgEl,
      width,
      height,
      model,
      visibleSeries,
      locale,
      gridlines: this.options.gridlines !== false,
      dataLabels: Boolean(this.options.dataLabels),
      interactive,
      onHoverDatum: (datum, clientX, clientY, anchorEl) => {
        if (!datum) {
          this.hideTooltip();
          return;
        }
        this.showTooltip(datum, clientX, clientY, anchorEl);
      },
      onActivateDatum: (datum, event) => {
        this.handleActivateDatum(datum, event);
      },
    };

    if (model.type === 'column' || model.type === 'bar') {
      renderBarChart(ctx);
    } else if (model.type === 'line' || model.type === 'area') {
      renderLineChart(ctx);
    } else if (isPie) {
      renderPieChart(ctx);
    } else if (model.type === 'scatter') {
      renderScatterChart(ctx);
    }
  }

  /**
   * Forgets hidden series the chart no longer has, and shows every series again when none
   * would be left to draw: with one series there is no legend to bring a hidden one back.
   */
  private pruneHiddenSeries(model: ExtractedChartModel<TData>): void {
    if (this.hiddenSeries.size === 0 || model.series.length === 0) return;
    const present = new Set(model.series.map((s) => s.id));
    for (const id of [...this.hiddenSeries]) {
      if (!present.has(id)) this.hiddenSeries.delete(id);
    }
    if (model.series.length < 2 || this.hiddenSeries.size >= model.series.length) {
      this.hiddenSeries.clear();
    }
  }

  private renderLegend(model: ExtractedChartModel<TData>): void {
    const isPie = model.type === 'pie' || model.type === 'donut';
    const items = isPie
      ? model.categories.map((cat, i) => ({
          id: cat,
          label: cat,
          color: seriesColorVar(i),
          toggleable: false,
          active: model.hasFilterSelection && model.activeCategories.has(cat),
        }))
      : model.series.map((s) => ({
          id: s.id,
          label: s.label,
          color: seriesColorVar(s.colorIndex, s.colorOverride),
          toggleable: model.series.length > 1,
          active: false,
        }));

    const showLegend =
      this.options.legend !== undefined ? this.options.legend : items.length > 1 || isPie;

    if (!showLegend || items.length === 0 || model.isEmpty) {
      this.legendEl.hidden = true;
      this.legendEl.innerHTML = '';
      return;
    }

    this.legendEl.hidden = false;
    this.legendEl.innerHTML = '';

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'st-chart-legend-item';
      if (item.toggleable && this.hiddenSeries.has(item.id)) {
        btn.classList.add('is-muted');
        btn.setAttribute('aria-pressed', 'false');
      } else if (item.toggleable) {
        btn.setAttribute('aria-pressed', 'true');
      }
      if (item.active) btn.classList.add('is-active');

      const swatch = document.createElement('span');
      swatch.className = 'st-chart-legend-swatch';
      swatch.style.backgroundColor = item.color;
      swatch.setAttribute('aria-hidden', 'true');

      const lbl = document.createElement('span');
      lbl.textContent = item.label;

      btn.append(swatch, lbl);

      if (item.toggleable) {
        btn.addEventListener('click', () => {
          if (this.hiddenSeries.has(item.id)) this.hiddenSeries.delete(item.id);
          else if (items.length - this.hiddenSeries.size > 1) this.hiddenSeries.add(item.id);
          this.renderNow();
        });
      } else {
        btn.disabled =
          !isPie || !this.options.api || (this.options.clickAction ?? 'none') === 'none';
        if (!btn.disabled) {
          btn.addEventListener('click', (e) => {
            const datum = model.series[0]?.datums.find((d) => d?.category === item.id);
            if (datum) this.handleActivateDatum(datum, e);
          });
        }
      }

      this.legendEl.appendChild(btn);
    }
  }

  private showTooltip(
    datum: ChartDatum<TData>,
    clientX?: number,
    clientY?: number,
    anchorEl?: Element,
  ): void {
    const model = this.lastModel;
    this.tooltipEl.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'st-chart-tooltip-cat';
    head.textContent = datum.category;
    this.tooltipEl.appendChild(head);

    if (model?.type === 'scatter' && datum.xValue !== undefined && datum.yValue !== undefined) {
      const row = document.createElement('div');
      row.className = 'st-chart-tooltip-row';
      row.textContent = `${model.scatterXLabel ?? 'X'}: ${model.scatterXFormatter(datum.xValue)} · ${model.scatterYLabel ?? 'Y'}: ${model.scatterYFormatter(datum.yValue)}`;
      this.tooltipEl.appendChild(row);
    } else {
      const row = document.createElement('div');
      row.className = 'st-chart-tooltip-row';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = datum.seriesLabel;
      const valSpan = document.createElement('strong');
      valSpan.textContent =
        datum.percentage !== undefined
          ? `${datum.formattedValue} (${datum.percentage.toFixed(1)}%)`
          : datum.formattedValue;
      row.append(nameSpan, valSpan);
      this.tooltipEl.appendChild(row);
    }

    this.tooltipEl.hidden = false;

    const stageRect = this.stageEl.getBoundingClientRect();
    let x = 12;
    let y = 12;
    if (clientX !== undefined && clientY !== undefined && stageRect.width > 0) {
      x = clientX - stageRect.left + 12;
      y = clientY - stageRect.top - 14;
    } else if (anchorEl && stageRect.width > 0) {
      const r = anchorEl.getBoundingClientRect();
      x = r.left - stageRect.left + r.width / 2 + 8;
      y = r.top - stageRect.top + r.height / 2 - 12;
    }

    const tipW = this.tooltipEl.offsetWidth || 140;
    const tipH = this.tooltipEl.offsetHeight || 44;
    const clampedX = Math.max(6, Math.min(Math.max(6, this.lastWidth - tipW - 6), x));
    const clampedY = Math.max(6, Math.min(Math.max(6, this.lastHeight - tipH - 6), y));
    this.tooltipEl.style.left = `${Math.round(clampedX)}px`;
    this.tooltipEl.style.top = `${Math.round(clampedY)}px`;
  }

  private hideTooltip(): void {
    this.tooltipEl.hidden = true;
  }

  private handleActivateDatum(datum: ChartDatum<TData>, event: MouseEvent | KeyboardEvent): void {
    this.options.onDatumClick?.({ datum, chart: this, event });
    const api = this.options.api;
    const action = this.options.clickAction ?? 'none';
    if (!api || action === 'none') return;

    if (action === 'filter') {
      const colId = this.lastModel?.categoryColId;
      if (!colId) return;
      if (this.lastLocale && datum.category === this.lastLocale.chartOther) return;
      const current = api.getFilterModel()[colId];
      const alreadyActive =
        this.lastModel?.hasFilterSelection && this.lastModel.activeCategories.has(datum.category);
      if (alreadyActive && current) {
        api.setColumnFilter(colId, null);
        return;
      }
      const colDef = api.getColumns().find((c) => c.colId === colId);
      const filterType = colDef ? resolveColumnFilterType(colDef) : null;
      if (filterType === 'date' || colDef?.dataType === 'date') {
        api.setColumnFilter(colId, {
          filterType: 'date',
          operator: 'equals',
          value: String(datum.rawCategory ?? datum.category),
        });
      } else if (filterType === 'text') {
        api.setColumnFilter(colId, {
          filterType: 'text',
          operator: 'equals',
          value: datum.category,
        });
      } else {
        api.setColumnFilter(colId, {
          filterType: 'set',
          values: [datum.category],
        });
      }
      return;
    }

    if (action === 'select' && datum.rowIds.length > 0) {
      // One call and one `selectionChanged` event, however many rows the bar stands for
      const before = api.getSelectedNodes().map((n) => n.id);
      api.setSelectedRows(datum.rowIds);
      const after = api.getSelectedNodes();
      const unchanged =
        before.length > 0 &&
        after.length === before.length &&
        after.every((n, i) => n.id === before[i]);
      // The bar's rows were the selection already: a second click clears it
      if (unchanged) api.setSelectedRows([]);
    }
  }
}

export function createChart<TData = Record<string, unknown>>(
  container: HTMLElement,
  options: ChartOptions<TData> = {},
): ChartInstance<TData> {
  return new StramienChartCore<TData>(container, options);
}
