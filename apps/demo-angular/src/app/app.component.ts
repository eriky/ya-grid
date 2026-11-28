import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  type ColDef,
  type ColumnDefItem,
  type GridApi,
  type GridDensity,
  type GridState,
  type GridThemeMode,
  type SelectionChangedEvent,
  type StateChangedEvent,
  YaCellDirective,
  YaDetailDirective,
  YaGridComponent,
} from '@ya-grid/angular';
import {
  applyRandomLiveTick,
  createMockServerDatasource,
  type DatasetMode,
  DEPARTMENTS,
  type Employee,
  formatSalary,
  generateLargeEmployees,
  LOCATIONS,
  loadSavedGridState,
  SAMPLE_EMPLOYEES,
  STATUSES,
  saveGridState,
} from './demo-data';
import { SalaryBarComponent } from './salary-bar.component';

const STATE_KEY = 'ya-grid-demo-state-v2';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [YaGridComponent, YaCellDirective, YaDetailDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page">
      <header class="header">
        <div>
          <h1>YA-Grid — Angular Playground</h1>
          <p>
            Multi-level headers · Master–Detail · Pinned summary · Text wrap · Virtual 10k ·
            Server-side 50k · Inline editing · CSV export
          </p>
        </div>

        <div class="controls">
          <select [value]="datasetMode()" (change)="onDatasetChange($event)" aria-label="Dataset mode">
            <option value="standard">Data: 24 rows (Paginated)</option>
            <option value="virtual10k">Data: 10,000 rows (Virtualized)</option>
            <option value="serverSide">Data: Server-Side (50k async)</option>
          </select>

          <button
            type="button"
            class="toggle-btn"
            [class.active]="wrapText()"
            (click)="toggleWrapText()"
          >
            {{ wrapText() ? 'Wrap Text: On' : 'Wrap Text: Off' }}
          </button>

          <button
            type="button"
            class="toggle-btn"
            [class.active]="liveUpdates()"
            [disabled]="datasetMode() === 'serverSide'"
            (click)="toggleLiveUpdates()"
          >
            {{ liveUpdates() ? '⏸ Pause Live' : '▶ Live Updates' }}
          </button>

          <select [value]="theme()" (change)="onThemeChange($event)" aria-label="Grid theme">
            <option value="auto">Theme: Auto</option>
            <option value="light">Theme: Light</option>
            <option value="dark">Theme: Dark</option>
          </select>

          <select [value]="density()" (change)="onDensityChange($event)" aria-label="Grid density">
            <option value="default">Density: Default</option>
            <option value="compact">Density: Compact</option>
          </select>

          <span class="badge">{{ selectedCount() }} selected</span>
        </div>
      </header>

      <section class="grid-container">
        <ya-grid
          [rowData]="employees()"
          [columnDefs]="columnDefs()"
          [defaultColDef]="defaultColDef"
          [getRowId]="getRowId"
          [rowModelType]="rowModelType()"
          [serverSideDatasource]="serverDatasource"
          [masterDetail]="true"
          [pinnedBottomSummary]="pinnedSummaryConfig"
          [globalSearch]="globalSearchConfig"
          [columnChooser]="true"
          [csvExport]="csvExportConfig"
          rowSelection="multiple"
          [pagination]="paginationEnabled()"
          [paginationPageSize]="10"
          [paginationPageSizeSelector]="pageSizeSelector"
          [initialState]="savedState"
          [enableCellChangeFlash]="true"
          [theme]="theme()"
          [density]="density()"
          (gridReady)="onGridReady($event.api)"
          (selectionChanged)="onSelectionChanged($event)"
          (stateChanged)="onStateChanged($event)"
        >
          <ng-template yaCell="status" let-status>
            <span class="status-pill" [attr.data-status]="status">{{ status }}</span>
          </ng-template>

          <ng-template [yaDetail]="employees()" let-emp>
            <div class="detail-card">
              <div class="detail-header">
                <div>
                  <strong>{{ emp.name }}</strong>
                  <span class="detail-sub"> · {{ emp.role }} ({{ emp.department }})</span>
                </div>
                <span class="status-pill" [attr.data-status]="emp.status">{{ emp.status }}</span>
              </div>
              <p class="detail-notes">{{ emp.notes }}</p>
              <div class="detail-metrics">
                <div>
                  <span class="metric-label">Base Salary</span>
                  <span class="metric-val">{{ formatMoney(emp.salary) }}</span>
                </div>
                <div>
                  <span class="metric-label">Est. 15% Bonus</span>
                  <span class="metric-val">{{ formatMoney(emp.salary * 0.15) }}</span>
                </div>
                <div>
                  <span class="metric-label">Total Comp</span>
                  <span class="metric-val">{{ formatMoney(emp.salary * 1.15) }}</span>
                </div>
                <div>
                  <span class="metric-label">Location</span>
                  <span class="metric-val">{{ emp.location }}</span>
                </div>
                <div>
                  <span class="metric-label">Hired</span>
                  <span class="metric-val">{{ emp.hiredAt }}</span>
                </div>
              </div>
            </div>
          </ng-template>
        </ya-grid>
      </section>
    </main>
  `,
  styles: `
    .page {
      max-width: 1460px;
      margin: clamp(12px, 2.5vw, 24px) auto;
      padding: 0 clamp(12px, 2.5vw, 20px);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 16px;
    }
    .header h1 {
      margin: 0;
      font-size: 22px;
    }
    .header p {
      margin: 4px 0 0;
      font-size: 13.5px;
      color: #64748b;
    }
    .controls {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .controls select {
      appearance: none;
      height: 32px;
      padding: 0 30px 0 10px;
      border-radius: 7px;
      border: 1px solid #cbd5e1;
      background-color: #ffffff;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 16 16' fill='none'%3E%3Cpath d='M4 6.25 8 10.25 12 6.25' stroke='%2364748b' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 9px center;
      background-size: 14px 14px;
      color: #0f172a;
      font-family: inherit;
      font-size: 13px;
      font-weight: 500;
      line-height: 1;
      cursor: pointer;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      transition:
        border-color 120ms ease,
        box-shadow 120ms ease,
        background-color 120ms ease;
    }
    .controls select:hover {
      border-color: #94a3b8;
      background-color: #f8fafc;
    }
    .controls select:focus-visible {
      outline: none;
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
    }
    @media (hover: hover) {
      @supports (appearance: base-select) {
        .controls select,
        .controls select::picker(select) {
          appearance: base-select;
        }
        .controls select {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 0 10px;
          background-image: none;
        }
        .controls select::picker-icon {
          color: #64748b;
          font-size: 11px;
          margin-inline-start: auto;
          transition: transform 140ms ease;
        }
        .controls select:open::picker-icon {
          transform: rotate(180deg);
        }
        .controls select::picker(select) {
          margin-top: 4px;
          padding: 4px;
          border: 1px solid #cbd5e1;
          border-radius: 9px;
          background: #ffffff;
          color: #0f172a;
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12);
        }
        .controls select option {
          padding: 6px 10px;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 500;
          color: #0f172a;
          cursor: pointer;
        }
        .controls select option:hover {
          background: #f1f5f9;
        }
        .controls select option:checked {
          color: #2563eb;
          background: #eff6ff;
        }
        .controls select option::checkmark {
          color: #2563eb;
        }
      }
    }
    .toggle-btn {
      height: 32px;
      padding: 0 11px;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .toggle-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .toggle-btn.active {
      background: #2563eb;
      border-color: #2563eb;
      color: #ffffff;
    }
    .badge {
      font-size: 13px;
      font-weight: 600;
      color: #2563eb;
    }
    .grid-container {
      height: clamp(520px, calc(100dvh - 165px), 960px);
    }
    .status-pill {
      display: inline-flex;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
    }
    .status-pill[data-status='Active'] {
      background: #dcfce7;
      color: #166534;
    }
    .status-pill[data-status='Remote'] {
      background: #dbeafe;
      color: #1e40af;
    }
    .status-pill[data-status='On Leave'] {
      background: #fef3c7;
      color: #92400e;
    }
    .detail-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .detail-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .detail-sub {
      color: var(--ya-text-secondary, #64748b);
      font-size: 13px;
    }
    .detail-notes {
      margin: 0;
      font-size: 13px;
      color: var(--ya-text-secondary, #475569);
    }
    .detail-metrics {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      padding-top: 6px;
      border-top: 1px solid var(--ya-border-color, #e2e8f0);
    }
    .detail-metrics > div {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .metric-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: var(--ya-text-secondary, #64748b);
    }
    .metric-val {
      font-size: 13.5px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class AppComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly datasetMode = signal<DatasetMode>('standard');
  readonly employees = signal<Employee[]>(SAMPLE_EMPLOYEES.map((e) => ({ ...e })));
  readonly wrapText = signal(true);
  readonly theme = signal<GridThemeMode>('auto');
  readonly density = signal<GridDensity>('default');
  readonly selectedCount = signal(0);
  readonly liveUpdates = signal(false);

  readonly rowModelType = computed(() =>
    this.datasetMode() === 'serverSide' ? 'serverSide' : 'clientSide',
  );
  readonly paginationEnabled = computed(() => this.datasetMode() !== 'virtual10k');

  readonly serverDatasource = createMockServerDatasource(50000);
  readonly savedState: Partial<GridState> = loadSavedGridState(STATE_KEY) ?? {};
  readonly globalSearchConfig = { placeholder: 'Search name, role, city, department, notes…' };
  readonly csvExportConfig = { fileName: 'ya-grid-employees.csv' };
  readonly pinnedSummaryConfig = { label: 'Summary', labelColId: 'name' };
  readonly pageSizeSelector = [5, 10, 25, 50];

  private gridApi: GridApi<Employee> | null = null;
  private liveTimer: ReturnType<typeof setInterval> | null = null;

  readonly defaultColDef: Partial<ColDef<Employee>> = {
    sortable: true,
    resizable: true,
    movable: true,
  };

  readonly getRowId = ({ data }: { data: Employee }) => String(data.id);

  readonly columnDefs = computed<ColumnDefItem<Employee>[]>(() => {
    const wrap = this.wrapText();
    return [
      {
        groupId: 'identity',
        headerName: 'Identity',
        children: [
          {
            field: 'id',
            headerName: 'ID',
            width: 82,
            pinned: 'left',
            dataType: 'number',
            filter: 'number',
            aggFunc: 'count',
            summaryFormatter: ({ value }) => `${value} rows`,
          },
          {
            field: 'name',
            headerName: 'Employee',
            width: 170,
            pinned: 'left',
            filter: 'text',
            floatingFilter: true,
            editable: true,
            validator: ({ value }) => (!String(value ?? '').trim() ? 'Name is required' : null),
          },
        ],
      },
      {
        groupId: 'organization',
        headerName: 'Organization',
        children: [
          {
            field: 'department',
            headerName: 'Department',
            width: 135,
            filter: 'set',
            floatingFilter: true,
            editable: true,
            cellEditor: 'select',
            cellEditorParams: { values: DEPARTMENTS },
          },
          {
            field: 'role',
            headerName: 'Role',
            width: 195,
            filter: 'text',
            floatingFilter: true,
            editable: true,
          },
          {
            field: 'location',
            headerName: 'Location',
            width: 128,
            filter: 'set',
            floatingFilter: true,
            editable: true,
            cellEditor: 'select',
            cellEditorParams: { values: LOCATIONS },
          },
          {
            field: 'status',
            headerName: 'Status',
            width: 118,
            filter: 'set',
            floatingFilter: true,
            editable: true,
            cellEditor: 'select',
            cellEditorParams: { values: STATUSES },
          },
        ],
      },
      {
        groupId: 'compensation',
        headerName: 'Compensation & Notes',
        children: [
          {
            field: 'salary',
            headerName: 'Salary',
            width: 155,
            dataType: 'number',
            filter: 'number',
            editable: true,
            cellEditor: 'number',
            cellEditorParams: { min: 40000, max: 300000, step: 1000 },
            validator: ({ value }) => {
              const n = Number(value);
              if (Number.isNaN(n) || n < 40000 || n > 300000) {
                return 'Salary must be $40,000–$300,000';
              }
              return null;
            },
            aggFunc: 'avg',
            summaryFormatter: ({ value }) => `Avg ${formatSalary(value)}`,
            cellRenderer: SalaryBarComponent,
            valueFormatter: ({ value }) => formatSalary(value),
          },
          {
            field: 'hiredAt',
            headerName: 'Hired',
            width: 118,
            dataType: 'date',
            filter: 'date',
            editable: true,
            cellEditor: 'date',
          },
          {
            field: 'notes',
            headerName: 'Notes',
            width: 260,
            minWidth: 240,
            flex: 1,
            filter: 'text',
            editable: true,
            wrapText: wrap,
            autoHeight: wrap,
          },
        ],
      },
    ];
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.stopLiveUpdates());
  }

  formatMoney(val: number): string {
    return formatSalary(Math.round(val));
  }

  onGridReady(api: GridApi<Employee>): void {
    this.gridApi = api;
  }

  toggleWrapText(): void {
    this.wrapText.update((v) => !v);
  }

  onDatasetChange(event: Event): void {
    const mode = (event.target as HTMLSelectElement).value as DatasetMode;
    this.stopLiveUpdates();
    this.datasetMode.set(mode);
    if (mode === 'standard') {
      this.employees.set(SAMPLE_EMPLOYEES.map((e) => ({ ...e })));
    } else if (mode === 'virtual10k') {
      this.employees.set(generateLargeEmployees(10000));
    }
  }

  toggleLiveUpdates(): void {
    if (this.liveUpdates()) {
      this.stopLiveUpdates();
    } else {
      this.liveUpdates.set(true);
      this.liveTimer = setInterval(() => {
        this.employees.update((rows) => applyRandomLiveTick(rows).nextRows);
      }, 2500);
    }
  }

  private stopLiveUpdates(): void {
    this.liveUpdates.set(false);
    if (this.liveTimer) {
      clearInterval(this.liveTimer);
      this.liveTimer = null;
    }
  }

  onSelectionChanged(event: SelectionChangedEvent<Employee>): void {
    this.selectedCount.set(event.selectedRows.length);
  }

  onStateChanged(event: StateChangedEvent<Employee>): void {
    saveGridState(STATE_KEY, event.state);
  }

  onThemeChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as GridThemeMode;
    this.theme.set(val);
    this.gridApi?.setTheme(val);
  }

  onDensityChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as GridDensity;
    this.density.set(val);
    this.gridApi?.setDensity(val);
  }
}
