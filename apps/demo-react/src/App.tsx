import {
  type CellRendererParams,
  type ColDef,
  type ColumnDefItem,
  type DetailCellRendererParams,
  type GridDensity,
  type GridThemeMode,
  YaGrid,
} from '@ya-grid/react';
import { useEffect, useMemo, useState } from 'react';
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

const STATE_KEY = 'ya-grid-demo-state-v2';
const DEFAULT_COL_DEF: Partial<ColDef<Employee>> = {
  sortable: true,
  resizable: true,
  movable: true,
};
const GLOBAL_SEARCH_CONFIG = { placeholder: 'Search name, role, city, department, notes…' };
const CSV_EXPORT_CONFIG = { fileName: 'ya-grid-employees.csv' };
const PINNED_SUMMARY_CONFIG = { label: 'Summary', labelColId: 'name' };
const PAGE_SIZE_SELECTOR = [5, 10, 25, 50];

const STATUS_PALETTE: Record<Employee['status'], { bg: string; color: string }> = {
  Active: { bg: '#dcfce7', color: '#166534' },
  Remote: { bg: '#dbeafe', color: '#1e40af' },
  'On Leave': { bg: '#fef3c7', color: '#92400e' },
};

function StatusBadge({ value }: CellRendererParams<Employee, Employee['status']>) {
  const style = STATUS_PALETTE[value] ?? { bg: '#e2e8f0', color: '#334155' };
  return (
    <span
      style={{
        display: 'inline-flex',
        padding: '2px 9px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        backgroundColor: style.bg,
        color: style.color,
      }}
    >
      {value}
    </span>
  );
}

function SalaryBar({ value, formattedValue }: CellRendererParams<Employee, number>) {
  const percent = Math.min(100, Math.max(8, Math.round((Number(value ?? 0) / 170000) * 100)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, width: '100%' }}>
      <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
        {formattedValue}
      </span>
      <div
        style={{
          height: 4,
          borderRadius: 999,
          background: 'color-mix(in srgb, currentColor 14%, transparent)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${percent}%`,
            background: 'var(--ya-accent, #2563eb)',
            borderRadius: 999,
          }}
        />
      </div>
    </div>
  );
}

function EmployeeDetailPanel({ data: emp }: DetailCellRendererParams<Employee>) {
  const badgeStyle = STATUS_PALETTE[emp.status] ?? { bg: '#e2e8f0', color: '#334155' };
  const metricLabel = {
    fontSize: 11,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.03em',
    color: 'var(--ya-text-secondary, #64748b)',
  };
  const metricVal = {
    fontSize: 13.5,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
      >
        <div>
          <strong>{emp.name}</strong>
          <span style={{ color: 'var(--ya-text-secondary, #64748b)', fontSize: 13 }}>
            {' '}
            · {emp.role} ({emp.department})
          </span>
        </div>
        <span
          style={{
            display: 'inline-flex',
            padding: '2px 9px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            backgroundColor: badgeStyle.bg,
            color: badgeStyle.color,
          }}
        >
          {emp.status}
        </span>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--ya-text-secondary, #475569)' }}>
        {emp.notes}
      </p>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 20,
          paddingTop: 6,
          borderTop: '1px solid var(--ya-border-color, #e2e8f0)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={metricLabel}>Base Salary</span>
          <span style={metricVal}>{formatSalary(emp.salary)}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={metricLabel}>Est. 15% Bonus</span>
          <span style={metricVal}>{formatSalary(Math.round(emp.salary * 0.15))}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={metricLabel}>Total Comp</span>
          <span style={metricVal}>{formatSalary(Math.round(emp.salary * 1.15))}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={metricLabel}>Location</span>
          <span style={metricVal}>{emp.location}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={metricLabel}>Hired</span>
          <span style={metricVal}>{emp.hiredAt}</span>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const [datasetMode, setDatasetMode] = useState<DatasetMode>('standard');
  const [employees, setEmployees] = useState<Employee[]>(() =>
    SAMPLE_EMPLOYEES.map((e) => ({ ...e })),
  );
  const [wrapText, setWrapText] = useState(true);
  const [liveUpdates, setLiveUpdates] = useState(false);
  const [theme, setTheme] = useState<GridThemeMode>('auto');
  const [density, setDensity] = useState<GridDensity>('default');
  const [selectedCount, setSelectedCount] = useState(0);

  const serverDatasource = useMemo(() => createMockServerDatasource(50000), []);
  const savedState = useMemo(() => loadSavedGridState(STATE_KEY), []);

  useEffect(() => {
    if (!liveUpdates) return;
    const timer = setInterval(() => {
      setEmployees((rows) => applyRandomLiveTick(rows).nextRows);
    }, 2500);
    return () => clearInterval(timer);
  }, [liveUpdates]);

  const handleDatasetChange = (mode: DatasetMode) => {
    setLiveUpdates(false);
    setDatasetMode(mode);
    if (mode === 'standard') {
      setEmployees(SAMPLE_EMPLOYEES.map((e) => ({ ...e })));
    } else if (mode === 'virtual10k') {
      setEmployees(generateLargeEmployees(10000));
    }
  };

  const columnDefs = useMemo<ColumnDefItem<Employee>[]>(() => {
    const wrap = wrapText && datasetMode !== 'virtual10k';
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
            cellRenderer: StatusBadge,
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
            cellRenderer: SalaryBar,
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
  }, [wrapText, datasetMode]);

  const selectStyle = {
    height: 32,
    padding: '0 8px',
    borderRadius: 6,
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#0f172a',
    fontSize: 13,
  };

  const toggleBtnStyle = (active: boolean, disabled = false) => ({
    height: 32,
    padding: '0 11px',
    borderRadius: 6,
    border: `1px solid ${active ? '#2563eb' : '#cbd5e1'}`,
    background: active ? '#2563eb' : '#ffffff',
    color: active ? '#ffffff' : '#0f172a',
    fontSize: 13,
    fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
  });

  return (
    <main style={{ maxWidth: 1460, margin: '24px auto', padding: '0 20px' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>YA-Grid — React Playground</h1>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13.5 }}>
            Multi-level headers · Master–Detail · Pinned summary · Text wrap · Virtual 10k ·
            Server-side 50k · Inline editing · CSV export
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            style={selectStyle}
            aria-label="Dataset mode"
            value={datasetMode}
            onChange={(e) => handleDatasetChange(e.target.value as DatasetMode)}
          >
            <option value="standard">Data: 24 rows (Paginated)</option>
            <option value="virtual10k">Data: 10,000 rows (Virtualized)</option>
            <option value="serverSide">Data: Server-Side (50k async)</option>
          </select>

          <button
            type="button"
            disabled={datasetMode === 'virtual10k'}
            onClick={() => setWrapText((v) => !v)}
            style={toggleBtnStyle(wrapText, datasetMode === 'virtual10k')}
          >
            {wrapText ? 'Wrap Text: On' : 'Wrap Text: Off'}
          </button>

          <button
            type="button"
            disabled={datasetMode === 'serverSide'}
            onClick={() => setLiveUpdates((v) => !v)}
            style={toggleBtnStyle(liveUpdates, datasetMode === 'serverSide')}
          >
            {liveUpdates ? '⏸ Pause Live' : '▶ Live Updates'}
          </button>

          <select
            style={selectStyle}
            aria-label="Grid theme"
            value={theme}
            onChange={(e) => setTheme(e.target.value as GridThemeMode)}
          >
            <option value="auto">Theme: Auto</option>
            <option value="light">Theme: Light</option>
            <option value="dark">Theme: Dark</option>
          </select>

          <select
            style={selectStyle}
            aria-label="Grid density"
            value={density}
            onChange={(e) => setDensity(e.target.value as GridDensity)}
          >
            <option value="default">Density: Default</option>
            <option value="compact">Density: Compact</option>
          </select>

          <span style={{ fontSize: 13, fontWeight: 600, color: '#2563eb' }}>
            {selectedCount} selected
          </span>
        </div>
      </header>

      <section style={{ height: 'clamp(720px, calc(100vh - 155px), 960px)' }}>
        <YaGrid
          rowData={employees}
          columnDefs={columnDefs}
          defaultColDef={DEFAULT_COL_DEF}
          getRowId={({ data }) => String(data.id)}
          rowModelType={datasetMode === 'serverSide' ? 'serverSide' : 'clientSide'}
          serverSideDatasource={serverDatasource}
          masterDetail
          detailCellRenderer={EmployeeDetailPanel}
          pinnedBottomSummary={PINNED_SUMMARY_CONFIG}
          globalSearch={GLOBAL_SEARCH_CONFIG}
          columnChooser
          csvExport={CSV_EXPORT_CONFIG}
          rowSelection="multiple"
          pagination={datasetMode !== 'virtual10k'}
          paginationPageSize={10}
          paginationPageSizeSelector={PAGE_SIZE_SELECTOR}
          initialState={savedState}
          enableCellChangeFlash
          theme={theme}
          density={density}
          onSelectionChanged={({ selectedRows }) => setSelectedCount(selectedRows.length)}
          onStateChanged={({ state }) => saveGridState(STATE_KEY, state)}
        />
      </section>
    </main>
  );
}
