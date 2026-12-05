import type {
  ContextMenuItemDef,
  ContextMenuParams,
  GridApi,
  GridPlugin,
  GridPluginHost,
  GridPluginInstance,
  GridPluginToolbarItem,
} from '@stramien/core';
import { StramienChartCore } from '../chart.js';
import { resolveChartLocale } from '../i18n.js';
import type {
  ChartLocaleText,
  ChartOptions,
  ChartScope,
  ChartType,
  GridChartsHandle,
  GridChartsOptions,
} from '../types.js';

const ALL_CHART_TYPES: ChartType[] = ['column', 'bar', 'line', 'area', 'pie', 'donut', 'scatter'];

const TYPE_LABEL_KEYS: Record<ChartType, keyof ChartLocaleText> = {
  column: 'chartTypeColumn',
  bar: 'chartTypeBar',
  line: 'chartTypeLine',
  area: 'chartTypeArea',
  pie: 'chartTypePie',
  donut: 'chartTypeDonut',
  scatter: 'chartTypeScatter',
};

const SCOPE_LABEL_KEYS: Record<ChartScope, keyof ChartLocaleText> = {
  cellRange: 'chartScopeCells',
  selected: 'chartScopeSelected',
  filtered: 'chartScopeFiltered',
  displayed: 'chartScopeDisplayed',
  all: 'chartScopeAll',
};

const MIN_BOTTOM_HEIGHT = 170;
const MAX_BOTTOM_HEIGHT = 540;
const MIN_RIGHT_WIDTH = 260;
const MAX_RIGHT_WIDTH = 700;
const DRAWER_WIDTH_BREAKPOINT = 760;
const DRAWER_HEIGHT_BREAKPOINT = 380;

class GridChartsController<TData> implements GridPluginInstance<TData> {
  private readonly host: GridPluginHost<TData>;
  private options: GridChartsOptions<TData>;
  private panelEl: HTMLElement | null = null;
  private splitterEl: HTMLDivElement | null = null;
  private scopeBadgeEl: HTMLSpanElement | null = null;
  private typeButtons = new Map<ChartType, HTMLButtonElement>();
  private stackedBtn: HTMLButtonElement | null = null;
  private chart: StramienChartCore<TData> | null = null;

  private openState = false;
  private currentType: ChartType;
  private currentStacked: boolean;
  private currentScope: ChartScope;
  private panelSize: number;
  private unsubscribes: Array<() => void> = [];
  private resizeObserver: ResizeObserver | null = null;
  private dragCleanup: (() => void) | null = null;

  constructor(host: GridPluginHost<TData>, options: GridChartsOptions<TData>) {
    this.host = host;
    this.options = { ...options };
    this.currentType = options.defaultType ?? 'column';
    this.currentStacked = Boolean(options.chartOptions?.stacked);
    this.currentScope = options.fallbackScope ?? 'filtered';
    this.panelSize = this.clampPanelSize(
      options.panelSize ?? (this.getPosition() === 'right' ? 380 : 260),
    );
    if (options.open) {
      this.open(this.currentScope);
    }
  }

  private getPosition(): 'bottom' | 'right' {
    return this.options.position === 'right' ? 'right' : 'bottom';
  }

  private getLocale(): ChartLocaleText {
    return resolveChartLocale(this.host.api, this.options.localeText);
  }

  getToolbarItems(): GridPluginToolbarItem[] {
    if (!this.options.toolbarButton) return [];
    const locale = this.getLocale();
    return [
      {
        id: 'stramien-charts-toggle',
        label: locale.chartToolbarToggle,
        active: this.openState,
        onClick: () => this.toggle(),
      },
    ];
  }

  getContextMenuItems(_params: ContextMenuParams<TData>): ContextMenuItemDef<TData>[] {
    const locale = this.getLocale();
    return [
      {
        label: this.options.contextMenuLabel ?? locale.chartSelection,
        action: () => this.openFromContextMenu(),
      },
    ];
  }

  update(plugin: GridPlugin<TData>): void {
    const next = plugin as GridChartsPluginInternal<TData>;
    // `attachGridCharts()` on a grid that already has a chart panel takes that panel over
    next.adopt?.(this);
    // The options of `attachGridCharts()` are a call the user made. Those of `gridCharts()`
    // come in again on every option sync of the grid, changed or not.
    if (next.options) this.updateOptions(next.options, Boolean(next.adopt));
  }

  /**
   * `explicit` is a call the user made (`handle.update()`, `attachGridCharts()`): what it
   * passes is applied. Otherwise the options are the declared ones coming in again, and only
   * those that changed are applied.
   */
  updateOptions(next: Partial<GridChartsOptions<TData>>, explicit = true): void {
    const prev = this.options;
    const prevPos = this.getPosition();
    const prevSize = this.panelSize;
    this.options = { ...prev, ...next };
    const posChanged = this.getPosition() !== prevPos;

    // A declared option that comes in again with the value it already had is not a new
    // command (a framework passes a fresh `gridCharts()` on every render): what the user did
    // since then (resizing, the Stacked button, closing the panel) stays as it is.
    if (next.panelSize !== undefined && (explicit || next.panelSize !== prev.panelSize)) {
      this.panelSize = next.panelSize;
    }
    this.panelSize = this.clampPanelSize(this.panelSize);
    const nextStacked = next.chartOptions?.stacked;
    const stackedIsNew = explicit
      ? nextStacked !== undefined
      : next.chartOptions !== undefined &&
        Boolean(nextStacked) !== Boolean(prev.chartOptions?.stacked);
    if (stackedIsNew) this.currentStacked = Boolean(nextStacked);
    const prevFallback = prev.fallbackScope ?? 'filtered';
    if (
      next.fallbackScope &&
      next.fallbackScope !== prevFallback &&
      (!this.openState || this.currentScope === prevFallback)
    ) {
      this.currentScope = next.fallbackScope;
    }

    if (this.panelEl && (posChanged || this.panelSize !== prevSize)) {
      if (posChanged) {
        this.panelEl.remove();
        this.mountPanelEl();
      }
      this.syncResponsiveDrawer();
    }
    if (next.open !== undefined && (explicit || next.open !== Boolean(prev.open))) {
      if (next.open) this.open();
      else this.close();
    }
    this.syncPanelChrome();
    this.syncChartOptions();
    this.host.refreshToolbar();
  }

  isOpen(): boolean {
    return this.openState;
  }

  setType(type: ChartType): void {
    this.currentType = type;
    this.syncPanelChrome();
    this.syncChartOptions();
  }

  openFromContextMenu(): void {
    const range = this.host.api.getCellRange();
    const hasMultiCellRange =
      Boolean(range) && (range!.endRowIndex > range!.startRowIndex || range!.colIds.length > 1);
    if (hasMultiCellRange) {
      this.open('cellRange');
      return;
    }
    if (this.host.api.getSelectedNodes().length > 1) {
      this.open('selected');
      return;
    }
    this.open(this.options.fallbackScope ?? 'filtered');
  }

  open(scope?: ChartScope): void {
    if (scope) this.currentScope = scope;
    const wasOpen = this.openState;
    this.openState = true;
    this.ensurePanelBuilt();
    this.mountPanelEl();
    this.panelEl!.hidden = false;
    this.applyPanelSize();
    this.syncResponsiveDrawer();
    this.syncPanelChrome();
    this.chart?.resume();
    this.syncChartOptions();
    this.chart?.refresh();
    this.host.refreshToolbar();
    if (!wasOpen) this.options.onOpenChange?.(true);
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    if (this.panelEl) this.panelEl.hidden = true;
    // A closed panel does no work: the chart stops following the grid until it opens again
    this.chart?.suspend();
    this.host.refreshToolbar();
    this.options.onOpenChange?.(false);
  }

  toggle(): void {
    if (this.openState) this.close();
    else this.openFromContextMenu();
  }

  destroy(): void {
    this.dragCleanup?.();
    this.dragCleanup = null;
    for (const off of this.unsubscribes) off();
    this.unsubscribes = [];
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.chart?.destroy();
    this.chart = null;
    this.panelEl?.remove();
    this.panelEl = null;
  }

  private ensurePanelBuilt(): void {
    if (this.panelEl) return;
    const locale = this.getLocale();

    const panel = document.createElement('section');
    panel.className = 'st-chart-panel';
    panel.setAttribute('aria-label', locale.chartTitleDefault);
    panel.hidden = true;
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        this.close();
      }
    });

    const splitter = document.createElement('div');
    splitter.className = 'st-chart-splitter';
    splitter.setAttribute('role', 'separator');
    splitter.setAttribute('tabindex', '0');
    splitter.setAttribute('aria-label', locale.chartResizePanel);
    this.bindSplitterEvents(splitter);

    const head = document.createElement('div');
    head.className = 'st-chart-panel-head';

    const left = document.createElement('div');
    left.className = 'st-chart-panel-meta';
    const scopeBadge = document.createElement('span');
    scopeBadge.className = 'st-chart-panel-scope';
    left.appendChild(scopeBadge);

    const controls = document.createElement('div');
    controls.className = 'st-chart-panel-controls';

    const typeGroup = document.createElement('div');
    typeGroup.className = 'st-chart-type-group';
    typeGroup.setAttribute('role', 'group');

    const allowed = this.options.allowedTypes ?? ALL_CHART_TYPES;
    for (const t of allowed) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'st-chart-panel-btn';
      btn.dataset.chartType = t;
      btn.textContent = locale[TYPE_LABEL_KEYS[t]];
      btn.addEventListener('click', () => this.setType(t));
      this.typeButtons.set(t, btn);
      typeGroup.appendChild(btn);
    }

    const stackedBtn = document.createElement('button');
    stackedBtn.type = 'button';
    stackedBtn.className = 'st-chart-panel-btn';
    stackedBtn.textContent = locale.chartStacked;
    stackedBtn.addEventListener('click', () => {
      this.currentStacked = !this.currentStacked;
      this.syncPanelChrome();
      this.syncChartOptions();
    });

    const svgBtn = document.createElement('button');
    svgBtn.type = 'button';
    svgBtn.className = 'st-chart-panel-btn';
    svgBtn.textContent = 'SVG';
    svgBtn.setAttribute('aria-label', locale.chartDownloadSvg);
    svgBtn.title = locale.chartDownloadSvg;
    svgBtn.addEventListener('click', () => this.chart?.exportSvg('stramien-chart.svg'));

    const pngBtn = document.createElement('button');
    pngBtn.type = 'button';
    pngBtn.className = 'st-chart-panel-btn';
    pngBtn.textContent = 'PNG';
    pngBtn.setAttribute('aria-label', locale.chartDownloadPng);
    pngBtn.title = locale.chartDownloadPng;
    pngBtn.addEventListener('click', () => void this.chart?.exportPng('stramien-chart.png'));

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'st-chart-panel-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', locale.chartClose);
    closeBtn.title = locale.chartClose;
    closeBtn.addEventListener('click', () => this.close());

    controls.append(typeGroup, stackedBtn, svgBtn, pngBtn, closeBtn);
    head.append(left, controls);

    const chartBody = document.createElement('div');
    chartBody.className = 'st-chart-panel-body';

    panel.append(splitter, head, chartBody);

    this.panelEl = panel;
    this.splitterEl = splitter;
    this.scopeBadgeEl = scopeBadge;
    this.stackedBtn = stackedBtn;

    this.chart = new StramienChartCore<TData>(chartBody, this.buildChartOptions());

    const syncLive = () => {
      if (!this.openState) return;
      this.syncPanelChrome();
      this.syncChartOptions();
    };
    this.unsubscribes.push(
      this.host.api.on('cellSelectionChanged', syncLive),
      this.host.api.on('selectionChanged', syncLive),
      this.host.api.on('modelUpdated', syncLive),
    );

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncResponsiveDrawer());
      this.resizeObserver.observe(this.host.rootEl);
    }
  }

  private mountPanelEl(): void {
    if (!this.panelEl) return;
    const pos = this.getPosition();
    this.panelEl.classList.toggle('st-chart-panel-right', pos === 'right');
    this.panelEl.classList.toggle('st-chart-panel-bottom', pos === 'bottom');
    if (pos === 'right') {
      if (this.panelEl.parentElement !== this.host.mainEl) {
        this.host.mainEl.appendChild(this.panelEl);
      }
    } else if (this.panelEl.parentElement !== this.host.rootEl) {
      this.host.rootEl.appendChild(this.panelEl);
    }
  }

  private resolveEffectiveScope(): ChartScope {
    if (this.currentScope === 'cellRange') {
      const range = this.host.api.getCellRange();
      const hasMulti =
        Boolean(range) && (range!.endRowIndex > range!.startRowIndex || range!.colIds.length > 1);
      if (hasMulti) return 'cellRange';
      return this.options.fallbackScope ?? 'filtered';
    }
    return this.currentScope;
  }

  private syncPanelChrome(): void {
    if (!this.panelEl) return;
    const locale = this.getLocale();
    const effectiveScope = this.resolveEffectiveScope();
    if (this.scopeBadgeEl) {
      this.scopeBadgeEl.textContent = locale[SCOPE_LABEL_KEYS[effectiveScope]];
    }
    for (const [t, btn] of this.typeButtons.entries()) {
      const active = t === this.currentType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.textContent = locale[TYPE_LABEL_KEYS[t]];
    }
    if (this.stackedBtn) {
      const canStack =
        this.currentType === 'column' || this.currentType === 'bar' || this.currentType === 'area';
      this.stackedBtn.hidden = !canStack;
      this.stackedBtn.classList.toggle('is-active', this.currentStacked);
      this.stackedBtn.setAttribute('aria-pressed', String(this.currentStacked));
      this.stackedBtn.textContent = locale.chartStacked;
    }
  }

  /**
   * Options of the docked chart. What the panel's own controls set (type, Stacked) comes after
   * `chartOptions`, which only gives their starting values.
   */
  private buildChartOptions(): ChartOptions<TData> {
    return {
      ...this.options.chartOptions,
      api: this.host.api,
      type: this.currentType,
      scope: this.resolveEffectiveScope(),
      stacked: this.currentStacked,
      clickAction: this.options.clickAction ?? 'none',
      localeText: this.options.localeText,
    };
  }

  private syncChartOptions(): void {
    if (!this.chart) return;
    this.chart.update(this.buildChartOptions());
  }

  /** The panel size within the limits of its dock position, so state and screen agree. */
  private clampPanelSize(size: number): number {
    return this.getPosition() === 'right'
      ? Math.max(MIN_RIGHT_WIDTH, Math.min(MAX_RIGHT_WIDTH, size))
      : Math.max(MIN_BOTTOM_HEIGHT, Math.min(MAX_BOTTOM_HEIGHT, size));
  }

  private applyPanelSize(): void {
    if (!this.panelEl) return;
    if (this.panelEl.classList.contains('st-chart-panel-drawer')) {
      this.panelEl.style.removeProperty('height');
      this.panelEl.style.removeProperty('width');
      return;
    }
    const size = this.clampPanelSize(this.panelSize);
    if (this.getPosition() === 'right') {
      this.panelEl.style.width = `${size}px`;
      this.panelEl.style.removeProperty('height');
    } else {
      this.panelEl.style.height = `${size}px`;
      this.panelEl.style.removeProperty('width');
    }
    this.splitterEl?.setAttribute(
      'aria-orientation',
      this.getPosition() === 'right' ? 'vertical' : 'horizontal',
    );
  }

  private syncResponsiveDrawer(): void {
    if (!this.panelEl) return;
    const w = this.host.rootEl.clientWidth;
    const h = this.host.rootEl.clientHeight;
    const contentMode = this.host.rootEl.dataset.stHeightMode === 'content';
    const isDrawer =
      (this.getPosition() === 'right' && w > 0 && w < DRAWER_WIDTH_BREAKPOINT) ||
      (this.getPosition() === 'bottom' && !contentMode && h > 0 && h < DRAWER_HEIGHT_BREAKPOINT);
    this.panelEl.classList.toggle('st-chart-panel-drawer', isDrawer);
    this.applyPanelSize();
  }

  private bindSplitterEvents(splitter: HTMLDivElement): void {
    splitter.addEventListener('pointerdown', (e) => {
      if (this.panelEl?.classList.contains('st-chart-panel-drawer')) return;
      e.preventDefault();
      const startPos = this.getPosition() === 'right' ? e.clientX : e.clientY;
      const startSize = this.panelSize;
      const isRight = this.getPosition() === 'right';

      const onMove = (moveEvent: PointerEvent) => {
        const currentPos = isRight ? moveEvent.clientX : moveEvent.clientY;
        const delta = startPos - currentPos;
        this.panelSize = this.clampPanelSize(startSize + delta);
        this.applyPanelSize();
      };
      const onUp = () => {
        cleanup();
        this.chart?.refresh();
      };
      const cleanup = () => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
        this.dragCleanup = null;
      };
      this.dragCleanup?.();
      this.dragCleanup = cleanup;
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    });

    splitter.addEventListener('keydown', (e) => {
      const isRight = this.getPosition() === 'right';
      const growKey = isRight ? 'ArrowLeft' : 'ArrowUp';
      const shrinkKey = isRight ? 'ArrowRight' : 'ArrowDown';
      if (e.key === growKey) {
        e.preventDefault();
        this.panelSize = this.clampPanelSize(this.panelSize + 20);
        this.applyPanelSize();
        this.chart?.refresh();
      } else if (e.key === shrinkKey) {
        e.preventDefault();
        this.panelSize = this.clampPanelSize(this.panelSize - 20);
        this.applyPanelSize();
        this.chart?.refresh();
      }
    });
  }
}

interface GridChartsPluginInternal<TData> extends GridPlugin<TData> {
  options?: GridChartsOptions<TData>;
  /** Hands the running controller to an `attachGridCharts()` handle that joined later. */
  adopt?: (controller: GridChartsController<TData>) => void;
}

/**
 * Declarative Stramien plugin (`plugins: [gridCharts()]`) that adds "Chart selection" to the
 * grid's context menu, optional toolbar button, and a live resizable docked chart panel.
 */
export function gridCharts<TData = Record<string, unknown>>(
  options: GridChartsOptions<TData> = {},
): GridPlugin<TData> {
  const plugin: GridChartsPluginInternal<TData> = {
    id: 'stramien-charts',
    options,
    setup: (host) => new GridChartsController(host, options),
  };
  return plugin;
}

/**
 * Imperatively attaches Stramien charts to an existing `GridApi` and returns a handle to
 * open, close, switch chart types, or detach it.
 */
export function attachGridCharts<TData = Record<string, unknown>>(
  api: GridApi<TData>,
  options: GridChartsOptions<TData> = {},
): GridChartsHandle<TData> {
  let controller: GridChartsController<TData> | null = null;
  const plugin: GridChartsPluginInternal<TData> = {
    id: 'stramien-charts',
    options,
    setup: (host) => {
      controller = new GridChartsController(host, options);
      return controller;
    },
    // A grid has one chart panel. When it already has one (from `gridCharts()` or an earlier
    // call), the grid updates that one instead of running `setup`: this handle then controls it.
    adopt: (existing) => {
      controller = existing;
    },
  };
  const unregister = api.registerPlugin(plugin);

  return {
    open: (scope) => controller?.open(scope),
    close: () => controller?.close(),
    toggle: () => controller?.toggle(),
    isOpen: () => controller?.isOpen() ?? false,
    setType: (type) => controller?.setType(type),
    update: (next) => controller?.updateOptions(next),
    destroy: () => {
      unregister();
      controller = null;
    },
  };
}
