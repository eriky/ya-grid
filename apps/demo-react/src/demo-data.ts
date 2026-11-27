import type { GridState, ServerSideDatasource, ServerSideGetRowsRequest } from '@ya-grid/core';

export interface Employee {
  id: number;
  name: string;
  department: 'Engineering' | 'Design' | 'Product' | 'Sales' | 'Operations';
  role: string;
  location: string;
  status: 'Active' | 'Remote' | 'On Leave';
  salary: number;
  hiredAt: string;
  notes: string;
}

export type DatasetMode = 'standard' | 'virtual10k' | 'serverSide';

export const DEPARTMENTS: Employee['department'][] = [
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Operations',
];
export const STATUSES: Employee['status'][] = ['Active', 'Remote', 'On Leave'];
export const LOCATIONS = ['Amsterdam', 'Berlin', 'London', 'New York', 'San Francisco', 'Tokyo'];

const SAMPLE_NOTES = [
  'Leading the YA-Grid core virtualization & rendering architecture across Angular and React.',
  'Owns the multi-brand CSS variable design tokens, dark mode contrast audits, and component specs.',
  'Driving Q4 enterprise roadmap: server-side data sources, master-detail views, and exports.',
  'Architecting high-throughput streaming pipelines and low-latency transaction batching.',
  'Managing key EMEA & North America enterprise renewals and solution engineering handoffs.',
  'Maintaining framework-agnostic adapters, strict TypeScript ergonomics, and zoneless Angular support.',
];

export const SAMPLE_EMPLOYEES: Employee[] = [
  {
    id: 101,
    name: 'Alice de Vries',
    department: 'Engineering',
    role: 'Staff Frontend Engineer',
    location: 'Amsterdam',
    status: 'Active',
    salary: 142000,
    hiredAt: '2021-03-14',
    notes: SAMPLE_NOTES[0]!,
  },
  {
    id: 102,
    name: 'Bram Bakker',
    department: 'Design',
    role: 'Design Systems Lead',
    location: 'Berlin',
    status: 'Remote',
    salary: 124000,
    hiredAt: '2022-06-01',
    notes: SAMPLE_NOTES[1]!,
  },
  {
    id: 103,
    name: 'Clara Jansen',
    department: 'Product',
    role: 'Principal Product Manager',
    location: 'London',
    status: 'Active',
    salary: 156000,
    hiredAt: '2020-11-20',
    notes: SAMPLE_NOTES[2]!,
  },
  {
    id: 104,
    name: 'Daan Visser',
    department: 'Engineering',
    role: 'Backend Architect',
    location: 'Amsterdam',
    status: 'Remote',
    salary: 149000,
    hiredAt: '2021-08-09',
    notes: SAMPLE_NOTES[3]!,
  },
  {
    id: 105,
    name: 'Elena Smit',
    department: 'Sales',
    role: 'Enterprise Account Lead',
    location: 'New York',
    status: 'On Leave',
    salary: 131000,
    hiredAt: '2023-02-12',
    notes: SAMPLE_NOTES[4]!,
  },
  {
    id: 106,
    name: 'Felix Mulder',
    department: 'Engineering',
    role: 'Core Framework Specialist',
    location: 'Berlin',
    status: 'Active',
    salary: 138000,
    hiredAt: '2022-01-19',
    notes: SAMPLE_NOTES[5]!,
  },
  {
    id: 107,
    name: 'Grace Meijer',
    department: 'Design',
    role: 'Senior UX Researcher',
    location: 'London',
    status: 'Remote',
    salary: 118000,
    hiredAt: '2023-09-05',
    notes: SAMPLE_NOTES[1]!,
  },
  {
    id: 108,
    name: 'Hugo Bos',
    department: 'Engineering',
    role: 'Performance Engineer',
    location: 'Tokyo',
    status: 'Active',
    salary: 152000,
    hiredAt: '2020-05-11',
    notes: SAMPLE_NOTES[0]!,
  },
  {
    id: 109,
    name: 'Iris Vos',
    department: 'Product',
    role: 'Technical PM',
    location: 'San Francisco',
    status: 'Remote',
    salary: 144000,
    hiredAt: '2024-01-22',
    notes: SAMPLE_NOTES[2]!,
  },
  {
    id: 110,
    name: 'Jasper Koster',
    department: 'Sales',
    role: 'Solutions Architect',
    location: 'Amsterdam',
    status: 'Active',
    salary: 129000,
    hiredAt: '2022-10-03',
    notes: SAMPLE_NOTES[4]!,
  },
  {
    id: 111,
    name: 'Kira Vermeer',
    department: 'Engineering',
    role: 'Accessibility Lead',
    location: 'Berlin',
    status: 'Remote',
    salary: 136000,
    hiredAt: '2021-12-01',
    notes: SAMPLE_NOTES[5]!,
  },
  {
    id: 112,
    name: 'Liam Peters',
    department: 'Design',
    role: 'Product Designer',
    location: 'New York',
    status: 'Active',
    salary: 115000,
    hiredAt: '2024-04-17',
    notes: SAMPLE_NOTES[1]!,
  },
  {
    id: 113,
    name: 'Maya Hendriks',
    department: 'Operations',
    role: 'Finance Analyst',
    location: 'Amsterdam',
    status: 'Active',
    salary: 104000,
    hiredAt: '2023-05-10',
    notes: SAMPLE_NOTES[3]!,
  },
  {
    id: 114,
    name: 'Noah van Dijk',
    department: 'Engineering',
    role: 'QA Automation Lead',
    location: 'London',
    status: 'Remote',
    salary: 121000,
    hiredAt: '2022-08-29',
    notes: SAMPLE_NOTES[0]!,
  },
  {
    id: 115,
    name: 'Olivia Dekker',
    department: 'Product',
    role: 'Group Product Manager',
    location: 'San Francisco',
    status: 'Active',
    salary: 162000,
    hiredAt: '2019-09-14',
    notes: SAMPLE_NOTES[2]!,
  },
  {
    id: 116,
    name: 'Piet Brouwer',
    department: 'Sales',
    role: 'Sales Director',
    location: 'Berlin',
    status: 'Active',
    salary: 148000,
    hiredAt: '2020-07-06',
    notes: SAMPLE_NOTES[4]!,
  },
  {
    id: 117,
    name: 'Quinn Kok',
    department: 'Design',
    role: 'Visual Designer',
    location: 'Tokyo',
    status: 'On Leave',
    salary: 109000,
    hiredAt: '2023-11-18',
    notes: SAMPLE_NOTES[1]!,
  },
  {
    id: 118,
    name: 'Rosa Vermeulen',
    department: 'Engineering',
    role: 'Senior Frontend Engineer',
    location: 'Amsterdam',
    status: 'Active',
    salary: 134000,
    hiredAt: '2022-03-25',
    notes: SAMPLE_NOTES[5]!,
  },
  {
    id: 119,
    name: 'Sam Schouten',
    department: 'Operations',
    role: 'Program Manager',
    location: 'New York',
    status: 'Remote',
    salary: 119000,
    hiredAt: '2021-06-15',
    notes: SAMPLE_NOTES[2]!,
  },
  {
    id: 120,
    name: 'Tessa Kramer',
    department: 'Engineering',
    role: 'Security Engineer',
    location: 'London',
    status: 'Active',
    salary: 147000,
    hiredAt: '2020-10-08',
    notes: SAMPLE_NOTES[3]!,
  },
  {
    id: 121,
    name: 'Uma Willems',
    department: 'Product',
    role: 'Product Analyst',
    location: 'Berlin',
    status: 'Remote',
    salary: 112000,
    hiredAt: '2024-02-11',
    notes: SAMPLE_NOTES[2]!,
  },
  {
    id: 122,
    name: 'Victor Timmer',
    department: 'Sales',
    role: 'Account Executive',
    location: 'San Francisco',
    status: 'Active',
    salary: 126000,
    hiredAt: '2023-04-03',
    notes: SAMPLE_NOTES[4]!,
  },
  {
    id: 123,
    name: 'Wendy Kuipers',
    department: 'Operations',
    role: 'People Operations Lead',
    location: 'Amsterdam',
    status: 'On Leave',
    salary: 116000,
    hiredAt: '2021-01-27',
    notes: SAMPLE_NOTES[1]!,
  },
  {
    id: 124,
    name: 'Xander Jacobs',
    department: 'Engineering',
    role: 'Staff Systems Engineer',
    location: 'Tokyo',
    status: 'Active',
    salary: 158000,
    hiredAt: '2019-12-02',
    notes: SAMPLE_NOTES[0]!,
  },
];

const FIRST_NAMES = [
  'Alice',
  'Bram',
  'Clara',
  'Daan',
  'Elena',
  'Felix',
  'Grace',
  'Hugo',
  'Iris',
  'Jasper',
  'Kira',
  'Liam',
  'Maya',
  'Noah',
  'Olivia',
  'Piet',
  'Quinn',
  'Rosa',
  'Sam',
  'Tessa',
  'Uma',
  'Victor',
  'Wendy',
  'Xander',
];
const LAST_NAMES = [
  'de Vries',
  'Bakker',
  'Jansen',
  'Visser',
  'Smit',
  'Mulder',
  'Meijer',
  'Bos',
  'Vos',
  'Koster',
  'Vermeer',
  'Peters',
  'Hendriks',
  'van Dijk',
];
const ROLES_BY_DEPT: Record<Employee['department'], string[]> = {
  Engineering: ['Staff Frontend Engineer', 'Backend Architect', 'Performance Engineer', 'QA Lead'],
  Design: ['Design Systems Lead', 'Senior UX Researcher', 'Product Designer', 'Visual Designer'],
  Product: [
    'Principal Product Manager',
    'Technical PM',
    'Group Product Manager',
    'Product Analyst',
  ],
  Sales: ['Enterprise Account Lead', 'Solutions Architect', 'Sales Director', 'Account Executive'],
  Operations: ['Finance Analyst', 'Program Manager', 'People Operations Lead', 'Ops Specialist'],
};

export function generateLargeEmployees(count: number): Employee[] {
  const rows: Employee[] = [];
  for (let i = 0; i < count; i++) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length]!;
    const last = LAST_NAMES[(i * 7) % LAST_NAMES.length]!;
    const department = DEPARTMENTS[i % DEPARTMENTS.length]!;
    const roles = ROLES_BY_DEPT[department];
    const role = roles[(i * 3) % roles.length]!;
    const location = LOCATIONS[(i * 5) % LOCATIONS.length]!;
    const status = STATUSES[(i * 11) % STATUSES.length]!;
    const salary = 82000 + ((i * 7919) % 92000);
    const year = 2019 + (i % 7);
    const month = String((i % 12) + 1).padStart(2, '0');
    const day = String(((i * 5) % 27) + 1).padStart(2, '0');
    rows.push({
      id: 1001 + i,
      name: `${first} ${last}`,
      department,
      role,
      location,
      status,
      salary,
      hiredAt: `${year}-${month}-${day}`,
      notes: SAMPLE_NOTES[i % SAMPLE_NOTES.length]!,
    });
  }
  return rows;
}

export function createMockServerDatasource(totalCount = 50000): ServerSideDatasource<Employee> {
  const db = generateLargeEmployees(totalCount);
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  return {
    async getRows(req: ServerSideGetRowsRequest) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, 260);
        req.signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });

      let list = db;

      const tokens = req.quickFilterText.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (tokens.length > 0) {
        list = list.filter((row) => {
          const hay =
            `${row.id} ${row.name} ${row.department} ${row.role} ${row.location} ${row.status} ${row.salary} ${row.hiredAt} ${row.notes}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });
      }

      for (const [colId, model] of Object.entries(req.filterModel)) {
        if (model.filterType === 'text' && model.value) {
          const needle = model.value.toLowerCase();
          list = list.filter((row) =>
            String((row as unknown as Record<string, unknown>)[colId] ?? '')
              .toLowerCase()
              .includes(needle),
          );
        } else if (model.filterType === 'set') {
          const allowed = new Set(model.values);
          list = list.filter((row) =>
            allowed.has(String((row as unknown as Record<string, unknown>)[colId] ?? '')),
          );
        } else if (model.filterType === 'number' && model.value != null) {
          const target = model.value;
          list = list.filter((row) => {
            const v = Number((row as unknown as Record<string, unknown>)[colId]);
            if (model.operator === 'greaterThan') return v > target;
            if (model.operator === 'lessThan') return v < target;
            return v === target;
          });
        }
      }

      if (req.sortModel.length > 0) {
        list = [...list].sort((a, b) => {
          for (const s of req.sortModel) {
            const va = (a as unknown as Record<string, unknown>)[s.colId];
            const vb = (b as unknown as Record<string, unknown>)[s.colId];
            const cmp =
              typeof va === 'number' && typeof vb === 'number'
                ? va - vb
                : collator.compare(String(va ?? ''), String(vb ?? ''));
            if (cmp !== 0) return s.sort === 'asc' ? cmp : -cmp;
          }
          return 0;
        });
      }

      return {
        rows: list.slice(req.startRow, req.endRow),
        totalRows: list.length,
        distinctValues: {
          department: DEPARTMENTS,
          location: LOCATIONS,
          status: STATUSES,
        },
      };
    },
  };
}

export function formatSalary(value: unknown): string {
  return typeof value === 'number'
    ? new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(value)
    : '';
}

export function applyRandomLiveTick(rows: Employee[]): {
  nextRows: Employee[];
  updated: Employee[];
} {
  const nextRows = [...rows];
  const updated: Employee[] = [];
  const count = Math.min(2, nextRows.length);
  const picked = new Set<number>();

  while (picked.size < count) {
    picked.add(Math.floor(Math.random() * nextRows.length));
  }

  let first = true;
  for (const idx of picked) {
    const emp = nextRows[idx]!;
    const delta = (Math.random() > 0.48 ? 1 : -1) * (1500 + Math.floor(Math.random() * 4500));
    const nextSalary = Math.max(85000, Math.min(185000, emp.salary + delta));
    const nextStatus =
      first && Math.random() > 0.55
        ? STATUSES[(STATUSES.indexOf(emp.status) + 1) % STATUSES.length]!
        : emp.status;
    first = false;

    const nextEmp: Employee = { ...emp, salary: nextSalary, status: nextStatus };
    nextRows[idx] = nextEmp;
    updated.push(nextEmp);
  }

  return { nextRows, updated };
}

export function loadSavedGridState(storageKey: string): Partial<GridState> | undefined {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as Partial<GridState>) : undefined;
  } catch {
    return undefined;
  }
}

export function saveGridState(storageKey: string, state: GridState): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors
  }
}
