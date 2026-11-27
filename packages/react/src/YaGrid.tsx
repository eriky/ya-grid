import {
  type CellRendererParams,
  type ComponentMountAdapter,
  createGrid,
  type DetailCellRendererParams,
  type GridApi,
  type GridOptions,
  type VanillaCellRendererFn,
} from '@ya-grid/core';
import { type ComponentType, type CSSProperties, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const VANILLA_RENDERER_BRAND = Symbol('ya-grid.vanilla-renderer');

export function vanillaRenderer<TData = Record<string, unknown>, TValue = unknown>(
  fn: VanillaCellRendererFn<TData, TValue>,
): VanillaCellRendererFn<TData, TValue> {
  Object.defineProperty(fn, VANILLA_RENDERER_BRAND, { value: true });
  return fn;
}

function isReactCellRenderer(
  renderer: unknown,
): renderer is ComponentType<CellRendererParams<any, any>> {
  if (!renderer) return false;
  if (typeof renderer === 'function') {
    return !(VANILLA_RENDERER_BRAND in renderer);
  }
  // React.memo / React.forwardRef are objects with $$typeof
  if (typeof renderer === 'object' && '$$typeof' in (renderer as object)) {
    return true;
  }
  return false;
}

interface PortalEntry {
  id: string;
  container: HTMLElement;
  Component: ComponentType<any>;
  params: CellRendererParams<any, any> | DetailCellRendererParams<any>;
}

export interface YaGridProps<TData = Record<string, unknown>>
  extends Omit<GridOptions<TData>, 'componentMountAdapter'> {
  className?: string;
  style?: CSSProperties;
}

export function YaGrid<TData = Record<string, unknown>>(props: YaGridProps<TData>) {
  const { className, style, ...gridOptions } = props;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<GridApi<TData> | null>(null);
  const optionsRef = useRef(gridOptions);
  optionsRef.current = gridOptions;

  const portalMapRef = useRef(new Map<string, PortalEntry>());
  const portalCounterRef = useRef(0);
  const flushScheduledRef = useRef(false);
  const [portals, setPortals] = useState<PortalEntry[]>([]);

  const schedulePortalSync = () => {
    if (flushScheduledRef.current) return;
    flushScheduledRef.current = true;
    queueMicrotask(() => {
      flushScheduledRef.current = false;
      setPortals([...portalMapRef.current.values()]);
    });
  };

  const mountAdapterRef = useRef<ComponentMountAdapter>({
    canMount: (renderer) => isReactCellRenderer(renderer),
    mount: (container, renderer, params) => {
      const id = `ya-react-portal-${++portalCounterRef.current}`;
      portalMapRef.current.set(id, {
        id,
        container,
        Component: renderer as ComponentType<any>,
        params,
      });
      schedulePortalSync();
      return {
        destroy: () => {
          if (portalMapRef.current.delete(id)) {
            schedulePortalSync();
          }
        },
      };
    },
    canMountDetail: (renderer) => isReactCellRenderer(renderer),
    mountDetail: (container, renderer, params) => {
      const id = `ya-react-detail-portal-${++portalCounterRef.current}`;
      portalMapRef.current.set(id, {
        id,
        container,
        Component: renderer as ComponentType<any>,
        params,
      });
      schedulePortalSync();
      return {
        destroy: () => {
          if (portalMapRef.current.delete(id)) {
            schedulePortalSync();
          }
        },
      };
    },
  });

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const api = createGrid<TData>(el, {
      ...optionsRef.current,
      componentMountAdapter: mountAdapterRef.current,
    });
    apiRef.current = api;

    return () => {
      api.destroy();
      apiRef.current = null;
      portalMapRef.current.clear();
      setPortals([]);
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: gridOptions is a fresh rest-object each render; sync only when option values change.
  useEffect(() => {
    apiRef.current?.updateOptions({
      ...gridOptions,
      componentMountAdapter: mountAdapterRef.current,
    });
  }, [
    gridOptions.rowData,
    gridOptions.columnDefs,
    gridOptions.defaultColDef,
    gridOptions.rowModelType,
    gridOptions.serverSideDatasource,
    gridOptions.masterDetail,
    gridOptions.detailRowHeight,
    gridOptions.detailCellRenderer,
    gridOptions.pinnedTopRowData,
    gridOptions.pinnedBottomRowData,
    gridOptions.pinnedBottomSummary,
    gridOptions.globalSearch,
    gridOptions.quickFilterText,
    gridOptions.columnChooser,
    gridOptions.csvExport,
    gridOptions.rowSelection,
    gridOptions.pagination,
    gridOptions.paginationPageSize,
    gridOptions.paginationPageSizeSelector,
    gridOptions.virtualization,
    gridOptions.undoRedoCellEditing,
    gridOptions.undoRedoCellEditingLimit,
    gridOptions.rowHeight,
    gridOptions.headerHeight,
    gridOptions.theme,
    gridOptions.density,
    gridOptions.enableCellChangeFlash,
    gridOptions.ariaLabel,
    gridOptions.noRowsMessage,
    gridOptions.noMatchingRowsMessage,
    gridOptions.loading,
  ]);

  return (
    <>
      <div
        ref={hostRef}
        className={className}
        style={{ width: '100%', height: '100%', ...style }}
      />
      {portals.map((entry) =>
        createPortal(<entry.Component {...entry.params} />, entry.container, entry.id),
      )}
    </>
  );
}
