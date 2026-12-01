import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  badgeColumn,
  createGrid,
  type GridApi,
  type GridOptions,
  type RowsNearEndEvent,
} from '../src/index.js';

type Row = { id: number; name: string; action: string };

const ROW_HEIGHT = 40;
const VIEWPORT = 400; // 10 rows

const makeRows = (from: number, count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({
    id: from + i,
    name: `Row ${from + i}`,
    action: i % 2 ? 'delete.user' : 'create.user',
  }));

let hosts: HTMLElement[] = [];
let frames: FrameRequestCallback[] = [];
const flushFrames = () => {
  for (let i = 0; i < 5 && frames.length; i++) {
    const run = frames;
    frames = [];
    for (const cb of run) cb(0);
  }
};

beforeEach(() => {
  frames = [];
  let id = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    frames.push(cb);
    return ++id;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
});

afterEach(() => {
  for (const el of hosts) el.remove();
  hosts = [];
  vi.restoreAllMocks();
});

function setup(options: Partial<GridOptions<Row>> = {}, rowCount = 100) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  const events: RowsNearEndEvent<Row>[] = [];
  const api: GridApi<Row> = createGrid<Row>(el, {
    columnDefs: [{ field: 'name' }],
    rowData: makeRows(0, rowCount),
    getRowId: ({ data }) => String(data.id),
    rowHeight: ROW_HEIGHT,
    virtualization: { enabled: true, overscan: 4, threshold: 50 },
    onRowsNearEnd: (e) => events.push(e),
    ...options,
  });
  const viewport = el.querySelector('.st-body-viewport') as HTMLDivElement;
  Object.defineProperty(viewport, 'clientHeight', { value: VIEWPORT, configurable: true });
  const scrollTo = (top: number) => {
    viewport.scrollTop = top;
    viewport.dispatchEvent(new Event('scroll'));
    flushFrames();
  };
  flushFrames();
  return { el, api, events, scrollTo };
}

describe('onRowsNearEnd', () => {
  it('fires once the user scrolls within the threshold of the last row', () => {
    const { events, scrollTo } = setup();
    expect(events).toHaveLength(0);
    // Rows 0-9 visible: far from the end
    scrollTo(50 * ROW_HEIGHT); // last visible row 59
    expect(events).toHaveLength(0);
    scrollTo(80 * ROW_HEIGHT); // last visible row 89 = 100 - 1 - 10
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ lastVisibleRowIndex: 89, rowCount: 100 });
  });

  it('does not fire again for the same row count, but does after rows are added', () => {
    const { api, events, scrollTo } = setup();
    scrollTo(85 * ROW_HEIGHT);
    scrollTo(88 * ROW_HEIGHT);
    scrollTo(90 * ROW_HEIGHT);
    expect(events).toHaveLength(1);
    api.applyTransaction({ add: makeRows(100, 50) });
    flushFrames();
    // Still at row 99 of 150: not near the end any more
    expect(events).toHaveLength(1);
    scrollTo(140 * ROW_HEIGHT);
    expect(events).toHaveLength(2);
    expect(events[1]!.rowCount).toBe(150);
  });

  it('fires when the rows do not fill the grid, and again after setRowData', () => {
    const { api, events } = setup({}, 5);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ rowCount: 5, lastVisibleRowIndex: 4 });
    api.setRowData(makeRows(0, 5));
    flushFrames();
    expect(events).toHaveLength(2);
  });

  it('fires for an empty grid, so the first batch can load', () => {
    const { api, events } = setup({}, 0);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ rowCount: 0, lastVisibleRowIndex: -1 });
    api.applyTransaction({ add: makeRows(0, 3) });
    flushFrames();
    expect(events.map((e) => e.rowCount)).toEqual([0, 3]);
  });

  it('waits while the grid shows its loading state', () => {
    const { api, events } = setup({ loading: true }, 0);
    expect(events).toHaveLength(0);
    api.setLoading(false);
    flushFrames();
    expect(events).toHaveLength(1);
  });

  it('honours rowsNearEndThreshold and the event bus', () => {
    const { api, events, scrollTo } = setup({ rowsNearEndThreshold: 0 });
    const viaBus: number[] = [];
    api.on('rowsNearEnd', (e) => viaBus.push(e.rowCount));
    scrollTo(89 * ROW_HEIGHT); // last visible 98
    expect(events).toHaveLength(0);
    scrollTo(90 * ROW_HEIGHT); // last visible 99
    expect(events).toHaveLength(1);
    expect(viaBus).toEqual([100]);
  });

  it('fires again after the user scrolls away from the end and back (retry)', () => {
    const { events, scrollTo } = setup();
    scrollTo(90 * ROW_HEIGHT);
    expect(events).toHaveLength(1);
    scrollTo(40 * ROW_HEIGHT);
    scrollTo(90 * ROW_HEIGHT);
    expect(events).toHaveLength(2);
  });

  it('fires again when a new rowData option replaces the rows', () => {
    const { api, events, scrollTo } = setup();
    scrollTo(90 * ROW_HEIGHT);
    expect(events).toHaveLength(1);
    api.updateOptions({ rowData: makeRows(0, 100) });
    flushFrames();
    expect(events).toHaveLength(2);
  });

  it('skips the check without a listener, and checks once one subscribes', () => {
    const { api, scrollTo } = setup({ onRowsNearEnd: undefined }, 5);
    frames = [];
    scrollTo(10);
    expect(frames).toHaveLength(0);
    const viaBus: number[] = [];
    api.on('rowsNearEnd', (e) => viaBus.push(e.rowCount));
    flushFrames();
    expect(viaBus).toEqual([5]);
  });

  it('is not called with pagination', () => {
    const { events } = setup({ pagination: true, paginationPageSize: 5 });
    expect(events).toHaveLength(0);
  });

  it('lets the handler add rows synchronously', () => {
    let api!: GridApi<Row>;
    const {
      api: created,
      scrollTo,
      el,
    } = setup({
      onRowsNearEnd: ({ rowCount }) => api.applyTransaction({ add: makeRows(rowCount, 20) }),
    });
    api = created;
    scrollTo(90 * ROW_HEIGHT);
    expect(api.getDisplayedRows()).toHaveLength(120);
    expect(el.querySelector('.st-row')).not.toBeNull();
  });
});

describe('badgeColumn with a function map', () => {
  it('derives the tone from the value and row, falling back to defaultTone', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    hosts.push(el);
    createGrid<Row>(el, {
      columnDefs: [
        {
          field: 'action',
          ...badgeColumn<Row>({
            map: (value, data) =>
              value.startsWith('delete')
                ? { tone: 'danger', label: `${value} #${data.id}` }
                : undefined,
            defaultTone: 'info',
          }),
        },
      ],
      rowData: makeRows(0, 2),
      getRowId: ({ data }) => String(data.id),
    });
    const badges = [...el.querySelectorAll<HTMLElement>('.st-badge')];
    expect(badges.map((b) => [b.dataset.tone, b.textContent])).toEqual([
      ['info', 'create.user'],
      ['danger', 'delete.user #1'],
    ]);
  });

  it('ignores inherited object keys in an object map', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    hosts.push(el);
    createGrid<{ id: number; s: string }>(el, {
      columnDefs: [{ field: 's', ...badgeColumn({ map: { ok: 'success' } }) }],
      rowData: [{ id: 0, s: 'constructor' }],
    });
    expect(el.querySelector<HTMLElement>('.st-badge')?.dataset.tone).toBe('neutral');
  });
});

describe('reset-guard.css', () => {
  it("covers the grid's own elements but not content rendered in cells", () => {
    const css = readFileSync(
      resolve(process.cwd(), 'packages/core/src/styles/reset-guard.css'),
      'utf8',
    );
    const rule = css.slice(css.indexOf('*/') + 2).trim();
    expect(rule).toContain('all: revert-layer');
    expect(rule).not.toContain('@layer');
    const style = document.createElement('style');
    style.textContent = rule;
    document.head.appendChild(style);
    const el = document.createElement('div');
    el.className = 'st-grid';
    el.innerHTML =
      '<button class="st-btn"></button><span><svg></svg></span>' +
      '<div class="st-cell"><span class="st-badge"></span><button class="user-btn"><svg></svg></button></div>' +
      '<div class="st-detail-row"><p></p></div>';
    document.body.appendChild(el);
    hosts.push(el, style);
    // Split the selector list on top-level commas and drop the pseudo-element parts
    const parts: string[] = [];
    let depth = 0;
    let current = '';
    for (const ch of (style.sheet!.cssRules[0] as CSSStyleRule).selectorText) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(current);
        current = '';
      } else current += ch;
    }
    parts.push(current);
    const selector = parts.filter((part) => !part.includes('::')).join(',');
    const guarded = (sel: string) => el.querySelector(sel)!.matches(selector);
    expect(el.matches(selector)).toBe(true);
    // The grid's own elements, with or without a class
    expect(guarded('.st-btn')).toBe(true);
    expect(guarded(':scope > span > svg')).toBe(true);
    expect(guarded('.st-cell')).toBe(true);
    expect(guarded('.st-badge')).toBe(true);
    // Content rendered in cells and detail rows keeps the reset
    expect(guarded('.user-btn')).toBe(false);
    expect(guarded('.user-btn svg')).toBe(false);
    expect(guarded('.st-detail-row p')).toBe(false);
  });
});
