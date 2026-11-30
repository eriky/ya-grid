import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatRelativeTime } from '../src/columns/column-types.js';
import { createGrid, type GridApi, relativeTimeColumn } from '../src/index.js';

type Row = { id: number; name: string; seen: number | string | Date | null };

const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);
const MIN = 60_000;

let hosts: HTMLElement[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  for (const el of hosts) el.remove();
  hosts = [];
  vi.useRealTimers();
});

function setup(rows: Row[], extra: Parameters<typeof relativeTimeColumn>[0] = {}) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  const api: GridApi<Row> = createGrid<Row>(el, {
    columnDefs: [{ field: 'name' }, { field: 'seen', ...relativeTimeColumn<Row>(extra) }],
    rowData: rows,
    getRowId: ({ data }) => String(data.id),
  });
  const cell = (id: number, col = 'seen') =>
    el.querySelector<HTMLElement>(`.ya-row[data-ya-row-id="${id}"] [data-ya-col-id="${col}"]`)!;
  return { el, api, cell };
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('formatRelativeTime', () => {
  const en = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });
  const at = (ms: number) => formatRelativeTime(en, NOW + ms, NOW);

  it('uses the largest unit that fits', () => {
    expect(at(-10_000)).toBe('now');
    expect(at(0)).toBe('now');
    expect(at(-50_000)).toBe('1 minute ago');
    expect(at(-5 * MIN)).toBe('5 minutes ago');
    expect(at(-50 * MIN)).toBe('1 hour ago');
    expect(at(-3 * 60 * MIN)).toBe('3 hours ago');
    expect(at(-24 * 60 * MIN)).toBe('yesterday');
    expect(at(-3 * 24 * 60 * MIN)).toBe('3 days ago');
    expect(at(-14 * 24 * 60 * MIN)).toBe('2 weeks ago');
    expect(at(-90 * 24 * 60 * MIN)).toBe('3 months ago');
    expect(at(-800 * 24 * 60 * MIN)).toBe('2 years ago');
    expect(at(5 * MIN)).toBe('in 5 minutes');
  });

  it('says 0 minutes instead of now with numeric always', () => {
    const always = new Intl.RelativeTimeFormat('en-US', { numeric: 'always' });
    expect(formatRelativeTime(always, NOW - 10_000, NOW)).toBe('0 minutes ago');
    expect(formatRelativeTime(always, NOW - 24 * 60 * MIN, NOW)).toBe('1 day ago');
  });

  it('speaks the locale', () => {
    const nl = new Intl.RelativeTimeFormat('nl', { numeric: 'auto' });
    expect(formatRelativeTime(nl, NOW - 5 * MIN, NOW)).toBe('5 minuten geleden');
  });
});

describe('relativeTimeColumn', () => {
  it('shows the relative time, with the exact time as tooltip', () => {
    const { cell } = setup([{ id: 1, name: 'a', seen: NOW - 5 * MIN }], { locale: 'en-US' });
    const span = cell(1).querySelector<HTMLElement>('.ya-relative-time')!;
    expect(span.textContent).toBe('5 minutes ago');
    expect(span.title).toBe(
      new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(
        NOW - 5 * MIN,
      ),
    );
  });

  it('accepts Date objects, date strings, and leaves empty values empty', () => {
    const { cell } = setup([
      { id: 1, name: 'a', seen: new Date(NOW - 2 * MIN) },
      { id: 2, name: 'b', seen: new Date(NOW - 3 * MIN).toISOString() },
      { id: 3, name: 'c', seen: null },
    ]);
    expect(cell(1).textContent).toBe('2 minutes ago');
    expect(cell(2).textContent).toBe('3 minutes ago');
    expect(cell(3).textContent).toBe('');
  });

  it('keeps the text current in place, without touching other columns', () => {
    const { cell } = setup([{ id: 1, name: 'a', seen: NOW - 5 * MIN }]);
    const seen = cell(1);
    const name = cell(1, 'name');
    const nameContent = name.firstChild;
    vi.advanceTimersByTime(2 * MIN);
    expect(cell(1)).toBe(seen);
    expect(seen.textContent).toBe('7 minutes ago');
    expect(name.firstChild).toBe(nameContent);
  });

  it('pauses while the page is hidden and catches up when it shows', () => {
    const { cell } = setup([{ id: 1, name: 'a', seen: NOW - 5 * MIN }]);
    try {
      setVisibility('hidden');
      vi.advanceTimersByTime(3 * MIN);
      expect(cell(1).textContent).toBe('5 minutes ago');
      setVisibility('visible');
      expect(cell(1).textContent).toBe('8 minutes ago');
    } finally {
      setVisibility('visible');
    }
  });

  it('stops its timer when the column goes or the grid is destroyed', () => {
    const before = vi.getTimerCount();
    const { api } = setup([{ id: 1, name: 'a', seen: NOW }]);
    expect(vi.getTimerCount()).toBe(before + 1);
    api.setColumnDefs([{ field: 'name' }]);
    expect(vi.getTimerCount()).toBe(before);
    api.setColumnDefs([{ field: 'name' }, { field: 'seen', ...relativeTimeColumn<Row>() }]);
    expect(vi.getTimerCount()).toBe(before + 1);
    api.destroy();
    expect(vi.getTimerCount()).toBe(before);
  });

  it('sorts by the time and exports the exact time', () => {
    const { api } = setup([
      { id: 1, name: 'old', seen: NOW - 90 * MIN },
      { id: 2, name: 'new', seen: NOW - MIN },
      { id: 3, name: 'mid', seen: NOW - 30 * MIN },
    ]);
    api.setSortModel([{ colId: 'seen', sort: 'desc' }]);
    expect(api.getDisplayedRows().map((r) => r.data.name)).toEqual(['new', 'mid', 'old']);
    const csv = api.getDataAsCsv();
    const exact = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
    expect(csv).toContain(exact.format(NOW - MIN));
    expect(csv).not.toContain('ago');
  });
});
