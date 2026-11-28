import {
  type CellClickedEvent,
  type CellRendererParams,
  type CellValueChangedEvent,
  type ColDef,
  type ColumnDefItem,
  type ColumnMovedEvent,
  type ColumnPinnedEvent,
  type ColumnResizedEvent,
  type ColumnTypeDef,
  type ColumnVisibilityChangedEvent,
  type ComponentMountAdapter,
  type CsvExportParams,
  createGrid,
  type DetailCellRenderer,
  type DetailCellRendererParams,
  type FilterChangedEvent,
  type FilterModel,
  type GlobalSearchConfig,
  type GridApi,
  type GridDensity,
  type GridOptions,
  type GridReadyEvent,
  type GridState,
  type GridThemeMode,
  markVanillaRenderer,
  type PaginationChangedEvent,
  type PinnedSummaryConfig,
  type ResponsivePinningConfig,
  type RowClickedEvent,
  type RowDetailToggledEvent,
  type RowModelType,
  type RowNode,
  type RowSelectionConfig,
  type SelectionChangedEvent,
  type ServerSideDatasource,
  type SortChangedEvent,
  type SortModelItem,
  type StateChangedEvent,
  VANILLA_RENDERER_SYMBOL,
  type VanillaCellRendererFn,
  type VirtualizationConfig,
} from '@ya-grid/core';
import {
  type Component,
  defineComponent,
  Fragment,
  h,
  onBeforeUnmount,
  onErrorCaptured,
  onMounted,
  type PropType,
  ref,
  type Slot,
  shallowRef,
  Teleport,
  type VNode,
  watchEffect,
} from 'vue';

const VANILLA_RENDERER_BRAND = VANILLA_RENDERER_SYMBOL;

/**
 * Marks a function as a plain DOM cell renderer (returns an HTMLElement or string), so the
 * grid core renders it directly instead of mounting it as a Vue component.
 */
export function vanillaRenderer<TData = Record<string, unknown>, TValue = unknown>(
  fn: VanillaCellRendererFn<TData, TValue>,
): VanillaCellRendererFn<TData, TValue> {
  return markVanillaRenderer(fn);
}

type AnyParams = CellRendererParams<any, any> | DetailCellRendererParams<any>;

function isVueComponentObject(renderer: unknown): renderer is Component {
  if (!renderer || typeof renderer !== 'object') return false;
  const obj = renderer as Record<string, unknown>;
  return (
    typeof obj.render === 'function' ||
    typeof obj.setup === 'function' ||
    typeof obj.template === 'string' ||
    typeof obj.__vccOpts === 'object' ||
    typeof obj.__asyncLoader === 'function'
  );
}

function isVueRenderer(renderer: unknown): boolean {
  if (!renderer) return false;
  if (typeof renderer === 'function') {
    return !(VANILLA_RENDERER_BRAND in renderer);
  }
  return isVueComponentObject(renderer);
}

/** Appends a DOM node produced by an unbranded vanilla renderer function. */
const DomNodeHost = defineComponent({
  name: 'YaDomNodeHost',
  props: {
    node: { type: Object as PropType<Node>, required: true },
  },
  setup(props) {
    const hostRef = ref<HTMLSpanElement | null>(null);
    onMounted(() => {
      const host = hostRef.value;
      if (host && props.node) host.appendChild(props.node);
    });
    onBeforeUnmount(() => {
      const host = hostRef.value;
      if (host && props.node.parentNode === host) host.removeChild(props.node);
    });
    return () => h('span', { ref: hostRef, style: { display: 'contents' } });
  },
});

/** Keeps an error thrown by one cell or detail renderer from breaking the whole Vue tree. */
const CellErrorBoundary = defineComponent({
  name: 'YaCellErrorBoundary',
  setup(_props, { slots }) {
    const failed = ref(false);
    onErrorCaptured((err, _instance, info) => {
      failed.value = true;
      console.error('[ya-grid] A cell renderer threw an error', err, info);
      return false;
    });
    return () => (failed.value ? null : slots.default?.());
  },
});

interface PortalEntry {
  id: string;
  container: HTMLElement;
  kind: 'slot' | 'component';
  slotName?: string;
  renderer?: unknown;
  params: AnyParams;
}

function renderEntryContent(
  entry: PortalEntry,
  slots: Record<string, Slot | undefined>,
): VNode | VNode[] | string | null | undefined {
  if (entry.kind === 'slot' && entry.slotName) {
    const slotFn = slots[entry.slotName];
    return slotFn ? slotFn(entry.params) : null;
  }

  const renderer = entry.renderer;
  if (isVueComponentObject(renderer)) {
    return h(renderer, { ...entry.params, params: entry.params });
  }

  if (typeof renderer === 'function') {
    const fn = renderer as (p: AnyParams) => unknown;
    const result = fn(entry.params);
    if (typeof Node !== 'undefined' && result instanceof Node) {
      return h(DomNodeHost, { node: result });
    }
    return result as VNode | string | null | undefined;
  }

  return null;
}

export interface YaGridExpose<TData = Record<string, unknown>> {
  getApi: () => GridApi<TData> | null;
}

const OPTION_KEYS = [
  'rowData',
  'columnDefs',
  'defaultColDef',
  'columnTypes',
  'rowModelType',
  'serverSideDatasource',
  'masterDetail',
  'detailRowHeight',
  'detailCellRenderer',
  'pinnedTopRowData',
  'pinnedBottomRowData',
  'pinnedBottomSummary',
  'globalSearch',
  'quickFilterText',
  'columnChooser',
  'csvExport',
  'rowSelection',
  'pagination',
  'paginationPageSize',
  'paginationPageSizeSelector',
  'virtualization',
  'responsivePinning',
  'undoRedoCellEditing',
  'undoRedoCellEditingLimit',
  'initialState',
  'initialSortModel',
  'initialFilterModel',
  'rowHeight',
  'headerHeight',
  'theme',
  'density',
  'enableCellChangeFlash',
  'ariaLabel',
  'noRowsMessage',
  'noMatchingRowsMessage',
  'loading',
] as const;

export const YaGrid = defineComponent({
  name: 'YaGrid',
  props: {
    rowData: { type: Array as PropType<any[]>, default: () => [] },
    columnDefs: { type: Array as PropType<ColumnDefItem<any>[]>, default: () => [] },
    defaultColDef: { type: Object as PropType<Partial<ColDef<any, any>>>, default: undefined },
    columnTypes: {
      type: Object as PropType<Record<string, ColumnTypeDef<any>>>,
      default: undefined,
    },
    getRowId: {
      type: Function as PropType<(params: { data: any; index: number }) => string>,
      default: undefined,
    },
    rowModelType: { type: String as PropType<RowModelType>, default: undefined },
    serverSideDatasource: {
      type: Object as PropType<ServerSideDatasource<any> | null>,
      default: undefined,
    },
    masterDetail: { type: Boolean as PropType<boolean | undefined>, default: undefined },
    isRowMaster: {
      type: Function as PropType<(data: any, node: RowNode<any>) => boolean>,
      default: undefined,
    },
    detailRowHeight: { type: Number, default: undefined },
    detailCellRenderer: {
      type: [Function, Object, String] as PropType<DetailCellRenderer<any>>,
      default: undefined,
    },
    pinnedTopRowData: { type: Array as PropType<any[]>, default: undefined },
    pinnedBottomRowData: { type: Array as PropType<any[]>, default: undefined },
    pinnedBottomSummary: {
      type: [Boolean, Object] as PropType<boolean | PinnedSummaryConfig>,
      default: undefined,
    },
    globalSearch: {
      type: [Boolean, Object] as PropType<boolean | GlobalSearchConfig>,
      default: undefined,
    },
    quickFilterText: { type: String, default: undefined },
    columnChooser: { type: Boolean as PropType<boolean | undefined>, default: undefined },
    csvExport: {
      type: [Boolean, Object] as PropType<boolean | CsvExportParams>,
      default: undefined,
    },
    rowSelection: {
      type: [String, Object] as PropType<'single' | 'multiple' | RowSelectionConfig<any>>,
      default: undefined,
    },
    pagination: { type: Boolean as PropType<boolean | undefined>, default: undefined },
    paginationPageSize: { type: Number, default: undefined },
    paginationPageSizeSelector: {
      type: [Array, Boolean] as PropType<number[] | false>,
      default: undefined,
    },
    virtualization: {
      type: [Boolean, Object] as PropType<boolean | VirtualizationConfig>,
      default: undefined,
    },
    responsivePinning: {
      type: [Boolean, Object] as PropType<boolean | ResponsivePinningConfig>,
      default: undefined,
    },
    undoRedoCellEditing: { type: Boolean as PropType<boolean | undefined>, default: undefined },
    undoRedoCellEditingLimit: { type: Number, default: undefined },
    initialState: { type: Object as PropType<Partial<GridState>>, default: undefined },
    initialSortModel: { type: Array as PropType<SortModelItem[]>, default: undefined },
    initialFilterModel: { type: Object as PropType<FilterModel>, default: undefined },
    rowHeight: { type: Number, default: undefined },
    headerHeight: { type: Number, default: undefined },
    theme: { type: String as PropType<GridThemeMode>, default: undefined },
    density: { type: String as PropType<GridDensity>, default: undefined },
    enableCellChangeFlash: { type: Boolean as PropType<boolean | undefined>, default: undefined },
    ariaLabel: { type: String, default: undefined },
    noRowsMessage: { type: String, default: undefined },
    noMatchingRowsMessage: { type: String, default: undefined },
    loading: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  },
  emits: {
    gridReady: (_e: GridReadyEvent<any>) => true,
    rowClicked: (_e: RowClickedEvent<any>) => true,
    cellClicked: (_e: CellClickedEvent<any>) => true,
    cellValueChanged: (_e: CellValueChangedEvent<any, any>) => true,
    selectionChanged: (_e: SelectionChangedEvent<any>) => true,
    sortChanged: (_e: SortChangedEvent<any>) => true,
    filterChanged: (_e: FilterChangedEvent<any>) => true,
    columnResized: (_e: ColumnResizedEvent<any>) => true,
    columnMoved: (_e: ColumnMovedEvent<any>) => true,
    columnPinned: (_e: ColumnPinnedEvent<any>) => true,
    columnVisibilityChanged: (_e: ColumnVisibilityChangedEvent<any>) => true,
    paginationChanged: (_e: PaginationChangedEvent<any>) => true,
    stateChanged: (_e: StateChangedEvent<any>) => true,
    rowDetailToggled: (_e: RowDetailToggledEvent<any>) => true,
  },
  setup(props, { emit, slots, expose }) {
    const hostRef = ref<HTMLDivElement | null>(null);
    let api: GridApi<any> | null = null;
    let sentOptions: Record<string, unknown> = {};
    let mounted = false;

    const portalMap = new Map<string, PortalEntry>();
    let portalCounter = 0;
    const portals = shallowRef<PortalEntry[]>([]);
    let syncScheduled = false;

    const schedulePortalSync = () => {
      if (syncScheduled) return;
      syncScheduled = true;
      queueMicrotask(() => {
        syncScheduled = false;
        if (!mounted) return;
        portals.value = [...portalMap.values()];
      });
    };

    const mountPortal = (
      prefix: string,
      container: HTMLElement,
      kind: 'slot' | 'component',
      params: AnyParams,
      slotName?: string,
      renderer?: unknown,
    ) => {
      const id = `${prefix}-${++portalCounter}`;
      // Adapter-owned host element so the core can clear cell children without breaking
      // Vue's deferred Teleport cleanup.
      const portalHost = document.createElement('div');
      portalHost.className = 'ya-vue-cell';
      portalHost.style.display = 'contents';
      container.appendChild(portalHost);
      portalMap.set(id, { id, container: portalHost, kind, slotName, renderer, params });
      schedulePortalSync();
      return {
        destroy: () => {
          portalHost.remove();
          if (portalMap.delete(id)) {
            schedulePortalSync();
          }
        },
      };
    };

    const mountAdapter: ComponentMountAdapter = {
      canMount: (renderer, colId) => {
        if (typeof slots[`cell-${colId}`] === 'function') return true;
        return isVueRenderer(renderer);
      },
      mount: (container, renderer, params) => {
        const slotName = `cell-${params.colDef.colId}`;
        if (typeof slots[slotName] === 'function') {
          return mountPortal('ya-vue-slot', container, 'slot', params, slotName);
        }
        return mountPortal('ya-vue-comp', container, 'component', params, undefined, renderer);
      },
      canMountDetail: (renderer) => {
        if (typeof slots.detail === 'function') return true;
        return isVueRenderer(renderer);
      },
      mountDetail: (container, renderer, params) => {
        if (typeof slots.detail === 'function') {
          return mountPortal('ya-vue-detail-slot', container, 'slot', params, 'detail');
        }
        return mountPortal(
          'ya-vue-detail-comp',
          container,
          'component',
          params,
          undefined,
          renderer,
        );
      },
    };

    // Stable wrappers so inline arrow props do not re-key rows or trigger full re-renders
    const getRowIdWrapper = (p: { data: any; index: number }) =>
      props.getRowId ? props.getRowId(p) : String(p.index);
    const isRowMasterWrapper = (data: any, node: RowNode<any>) =>
      props.isRowMaster ? props.isRowMaster(data, node) : true;

    const eventOptions: Partial<GridOptions<any>> = {
      componentMountAdapter: mountAdapter,
      onGridReady: (e) => {
        api = e.api;
        emit('gridReady', e);
      },
      onRowClicked: (e) => emit('rowClicked', e),
      onCellClicked: (e) => emit('cellClicked', e),
      onCellValueChanged: (e) => emit('cellValueChanged', e),
      onSelectionChanged: (e) => emit('selectionChanged', e),
      onSortChanged: (e) => emit('sortChanged', e),
      onFilterChanged: (e) => emit('filterChanged', e),
      onColumnResized: (e) => emit('columnResized', e),
      onColumnMoved: (e) => emit('columnMoved', e),
      onColumnPinned: (e) => emit('columnPinned', e),
      onColumnVisibilityChanged: (e) => emit('columnVisibilityChanged', e),
      onPaginationChanged: (e) => emit('paginationChanged', e),
      onStateChanged: (e) => emit('stateChanged', e),
      onRowDetailToggled: (e) => emit('rowDetailToggled', e),
    };

    const snapshotProps = (): Record<string, unknown> => {
      const out: Record<string, unknown> = {};
      for (const key of OPTION_KEYS) {
        out[key] = props[key];
      }
      out.getRowId = typeof props.getRowId === 'function' ? getRowIdWrapper : undefined;
      out.isRowMaster = typeof props.isRowMaster === 'function' ? isRowMasterWrapper : undefined;
      return out;
    };

    onMounted(() => {
      const el = hostRef.value;
      if (!el) return;
      mounted = true;
      const initial = snapshotProps();
      sentOptions = initial;
      api = createGrid(el, {
        ...(initial as unknown as GridOptions<any>),
        ...eventOptions,
      });
    });

    // Reactively diff bound props and forward only changed options to the grid
    watchEffect(() => {
      const next = snapshotProps();
      if (!api) return;
      const changed: Record<string, unknown> = {};
      let hasChanges = false;
      for (const key of Object.keys(next)) {
        if (!Object.is(sentOptions[key], next[key])) {
          changed[key] = next[key];
          hasChanges = true;
        }
      }
      sentOptions = next;
      if (hasChanges) {
        api.updateOptions(changed as Partial<GridOptions<any>>);
      }
    });

    onBeforeUnmount(() => {
      mounted = false;
      api?.destroy();
      api = null;
      portalMap.clear();
      portals.value = [];
    });

    expose<YaGridExpose>({
      getApi: () => api,
    });

    return () =>
      h(Fragment, null, [
        h('div', {
          ref: hostRef,
          class: 'ya-grid-vue-host',
          style: { width: '100%', height: '100%' },
        }),
        ...portals.value.map((entry) =>
          h(Teleport, { key: entry.id, to: entry.container }, [
            h(CellErrorBoundary, null, {
              default: () => renderEntryContent(entry, slots),
            }),
          ]),
        ),
      ]);
  },
});
