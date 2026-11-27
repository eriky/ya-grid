import {
  ApplicationRef,
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  contentChild,
  contentChildren,
  DestroyRef,
  type ElementRef,
  EnvironmentInjector,
  effect,
  inject,
  input,
  output,
  type TemplateRef,
  viewChild,
} from '@angular/core';
import {
  type CellClickedEvent,
  type CellValueChangedEvent,
  type ColDef,
  type ColumnDefItem,
  type ColumnMovedEvent,
  type ColumnPinnedEvent,
  type ColumnResizedEvent,
  type ColumnVisibilityChangedEvent,
  type CsvExportParams,
  createGrid,
  type DetailCellRenderer,
  type FilterChangedEvent,
  type FilterModel,
  type GlobalSearchConfig,
  type GridApi,
  type GridDensity,
  type GridOptions,
  type GridReadyEvent,
  type GridState,
  type GridThemeMode,
  type PaginationChangedEvent,
  type PinnedSummaryConfig,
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
  type VirtualizationConfig,
} from '@ya-grid/core';
import { AngularMountAdapter } from './angular-mount-adapter';
import { YaCellDirective, type YaCellTemplateContext } from './ya-cell.directive';
import { YaDetailDirective } from './ya-detail.directive';

@Component({
  selector: 'ya-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #gridHost class="ya-grid-angular-host"></div>`,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
    .ya-grid-angular-host {
      width: 100%;
      height: 100%;
    }
  `,
})
export class YaGridComponent<TData = Record<string, unknown>> {
  private readonly appRef = inject(ApplicationRef);
  private readonly envInjector = inject(EnvironmentInjector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly gridHost = viewChild.required<ElementRef<HTMLElement>>('gridHost');
  private readonly cellTemplates = contentChildren(YaCellDirective);
  private readonly detailTemplate = contentChild(YaDetailDirective);

  // Inputs
  readonly rowData = input<TData[]>([]);
  readonly columnDefs = input<ColumnDefItem<TData>[]>([]);
  readonly defaultColDef = input<Partial<ColDef<TData, any>> | undefined>(undefined);
  readonly getRowId = input<((params: { data: TData; index: number }) => string) | undefined>(
    undefined,
  );
  readonly rowModelType = input<RowModelType | undefined>(undefined);
  readonly serverSideDatasource = input<ServerSideDatasource<TData> | null | undefined>(undefined);
  readonly masterDetail = input<boolean | undefined>(undefined);
  readonly isRowMaster = input<((data: TData, node: RowNode<TData>) => boolean) | undefined>(
    undefined,
  );
  readonly detailRowHeight = input<number | undefined>(undefined);
  readonly detailCellRenderer = input<DetailCellRenderer<TData> | undefined>(undefined);
  readonly pinnedTopRowData = input<TData[] | undefined>(undefined);
  readonly pinnedBottomRowData = input<TData[] | undefined>(undefined);
  readonly pinnedBottomSummary = input<boolean | PinnedSummaryConfig | undefined>(undefined);
  readonly globalSearch = input<boolean | GlobalSearchConfig | undefined>(undefined);
  readonly quickFilterText = input<string | undefined>(undefined);
  readonly columnChooser = input<boolean | undefined>(undefined);
  readonly csvExport = input<boolean | CsvExportParams | undefined>(undefined);
  readonly rowSelection = input<'single' | 'multiple' | RowSelectionConfig<TData> | undefined>(
    undefined,
  );
  readonly pagination = input<boolean | undefined>(undefined);
  readonly paginationPageSize = input<number | undefined>(undefined);
  readonly paginationPageSizeSelector = input<number[] | false | undefined>(undefined);
  readonly virtualization = input<boolean | VirtualizationConfig | undefined>(undefined);
  readonly undoRedoCellEditing = input<boolean | undefined>(undefined);
  readonly undoRedoCellEditingLimit = input<number | undefined>(undefined);
  readonly initialState = input<Partial<GridState> | undefined>(undefined);
  readonly initialSortModel = input<SortModelItem[] | undefined>(undefined);
  readonly initialFilterModel = input<FilterModel | undefined>(undefined);
  readonly rowHeight = input<number | undefined>(undefined);
  readonly headerHeight = input<number | undefined>(undefined);
  readonly theme = input<GridThemeMode>('auto');
  readonly density = input<GridDensity>('default');
  readonly enableCellChangeFlash = input<boolean | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly noRowsMessage = input<string | undefined>(undefined);
  readonly noMatchingRowsMessage = input<string | undefined>(undefined);
  readonly loading = input<boolean>(false);

  // Outputs
  readonly gridReady = output<GridReadyEvent<TData>>();
  readonly rowClicked = output<RowClickedEvent<TData>>();
  readonly cellClicked = output<CellClickedEvent<TData>>();
  readonly cellValueChanged = output<CellValueChangedEvent<TData, any>>();
  readonly selectionChanged = output<SelectionChangedEvent<TData>>();
  readonly sortChanged = output<SortChangedEvent<TData>>();
  readonly filterChanged = output<FilterChangedEvent<TData>>();
  readonly columnResized = output<ColumnResizedEvent<TData>>();
  readonly columnMoved = output<ColumnMovedEvent<TData>>();
  readonly columnPinned = output<ColumnPinnedEvent<TData>>();
  readonly columnVisibilityChanged = output<ColumnVisibilityChangedEvent<TData>>();
  readonly paginationChanged = output<PaginationChangedEvent<TData>>();
  readonly stateChanged = output<StateChangedEvent<TData>>();
  readonly rowDetailToggled = output<RowDetailToggledEvent<TData>>();

  private api: GridApi<TData> | null = null;
  private readonly mountAdapter = new AngularMountAdapter(this.appRef, this.envInjector);

  constructor() {
    afterNextRender(() => {
      this.syncTemplateMap();
      this.api = createGrid<TData>(this.gridHost().nativeElement, this.buildOptions());
    });

    effect(() => {
      // Track all reactive signal inputs and content templates
      this.syncTemplateMap();
      const options = this.buildOptions();
      if (this.api) {
        this.api.updateOptions(options);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.api?.destroy();
      this.api = null;
    });
  }

  getApi(): GridApi<TData> | null {
    return this.api;
  }

  private syncTemplateMap(): void {
    const map = new Map<string, TemplateRef<YaCellTemplateContext<any, any>>>();
    for (const dir of this.cellTemplates()) {
      map.set(dir.colId(), dir.templateRef);
    }
    this.mountAdapter.setTemplates(map);
    this.mountAdapter.setDetailTemplate(this.detailTemplate()?.templateRef ?? null);
  }

  private buildOptions(): GridOptions<TData> {
    return {
      rowData: this.rowData(),
      columnDefs: this.columnDefs(),
      defaultColDef: this.defaultColDef(),
      getRowId: this.getRowId(),
      rowModelType: this.rowModelType(),
      serverSideDatasource: this.serverSideDatasource(),
      masterDetail: this.masterDetail(),
      isRowMaster: this.isRowMaster(),
      detailRowHeight: this.detailRowHeight(),
      detailCellRenderer: this.detailCellRenderer(),
      pinnedTopRowData: this.pinnedTopRowData(),
      pinnedBottomRowData: this.pinnedBottomRowData(),
      pinnedBottomSummary: this.pinnedBottomSummary(),
      globalSearch: this.globalSearch(),
      quickFilterText: this.quickFilterText(),
      columnChooser: this.columnChooser(),
      csvExport: this.csvExport(),
      rowSelection: this.rowSelection(),
      pagination: this.pagination(),
      paginationPageSize: this.paginationPageSize(),
      paginationPageSizeSelector: this.paginationPageSizeSelector(),
      virtualization: this.virtualization(),
      undoRedoCellEditing: this.undoRedoCellEditing(),
      undoRedoCellEditingLimit: this.undoRedoCellEditingLimit(),
      initialState: this.initialState(),
      initialSortModel: this.initialSortModel(),
      initialFilterModel: this.initialFilterModel(),
      rowHeight: this.rowHeight(),
      headerHeight: this.headerHeight(),
      theme: this.theme(),
      density: this.density(),
      enableCellChangeFlash: this.enableCellChangeFlash(),
      ariaLabel: this.ariaLabel(),
      noRowsMessage: this.noRowsMessage(),
      noMatchingRowsMessage: this.noMatchingRowsMessage(),
      loading: this.loading(),
      componentMountAdapter: this.mountAdapter,
      onGridReady: (e) => this.gridReady.emit(e),
      onRowClicked: (e) => this.rowClicked.emit(e),
      onCellClicked: (e) => this.cellClicked.emit(e),
      onCellValueChanged: (e) => this.cellValueChanged.emit(e),
      onSelectionChanged: (e) => this.selectionChanged.emit(e),
      onSortChanged: (e) => this.sortChanged.emit(e),
      onFilterChanged: (e) => this.filterChanged.emit(e),
      onColumnResized: (e) => this.columnResized.emit(e),
      onColumnMoved: (e) => this.columnMoved.emit(e),
      onColumnPinned: (e) => this.columnPinned.emit(e),
      onColumnVisibilityChanged: (e) => this.columnVisibilityChanged.emit(e),
      onPaginationChanged: (e) => this.paginationChanged.emit(e),
      onStateChanged: (e) => this.stateChanged.emit(e),
      onRowDetailToggled: (e) => this.rowDetailToggled.emit(e),
    };
  }
}
