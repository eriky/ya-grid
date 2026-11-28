import type { CellRendererParams, ColumnDefItem, GridApi } from '@ya-grid/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type App, createApp, defineComponent, h, nextTick, ref } from 'vue';
import { vanillaRenderer, YaGrid, type YaGridExpose } from '../src/index.js';

interface Row {
  id: number;
  name: string;
  v: number;
}

let activeApps: Array<{ app: App; el: HTMLDivElement }> = [];

function mountVue(rootComp: ReturnType<typeof defineComponent>): HTMLDivElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const app = createApp(rootComp);
  app.mount(el);
  activeApps.push({ app, el });
  return el;
}

async function flushPortals(): Promise<void> {
  await Promise.resolve();
  await nextTick();
  await Promise.resolve();
  await nextTick();
}

afterEach(() => {
  for (const { app, el } of activeApps) {
    app.unmount();
    el.remove();
  }
  activeApps = [];
});

const ValueBadge = defineComponent({
  name: 'ValueBadge',
  props: {
    value: { type: Number, required: true },
  },
  setup(props) {
    return () => h('b', { class: 'vue-comp-cell' }, `#${props.value}`);
  },
});

const StatefulCell = defineComponent({
  name: 'StatefulCell',
  props: {
    node: { type: Object, required: true },
  },
  setup(props) {
    const count = ref(0);
    return () =>
      h(
        'button',
        {
          type: 'button',
          class: 'stateful-vue-btn',
          'data-row': (props.node as { id: string }).id,
          onClick: () => {
            count.value += 1;
          },
        },
        String(count.value),
      );
  },
});

const ThrowingCell = defineComponent({
  name: 'ThrowingCell',
  setup() {
    return () => {
      throw new Error('vue cell boom');
    };
  },
});

describe('@ya-grid/vue adapter', () => {
  it('renders scoped #cell-<colId> slots, Vue component renderers, and #detail slots cleanly', async () => {
    let api: GridApi<Row> | null = null;
    let exposedApiInsideReady: GridApi<Row> | null = null;

    const Host = defineComponent({
      setup() {
        const gridRef = ref<YaGridExpose<Row> | null>(null);
        const rows = ref<Row[]>([
          { id: 1, name: 'Alice', v: 10 },
          { id: 2, name: 'Bram', v: 20 },
        ]);
        const cols: ColumnDefItem<Row>[] = [
          { field: 'name' },
          { field: 'v', cellRenderer: ValueBadge as never, editable: true },
        ];
        return () =>
          h(
            YaGrid,
            {
              ref: gridRef,
              rowData: rows.value,
              columnDefs: cols,
              getRowId: ({ data }: { data: Row }) => String(data.id),
              masterDetail: true,
              onGridReady: (e: { api: GridApi<Row> }) => {
                api = e.api;
                exposedApiInsideReady = gridRef.value?.getApi() ?? null;
              },
            },
            {
              'cell-name': ({ value }: CellRendererParams<Row, string>) =>
                h('span', { class: 'vue-slot-cell' }, `Name:${value}`),
              detail: ({ data }: { data: Row }) =>
                h('div', { class: 'vue-detail-slot' }, `Detail:${data.name}`),
            },
          );
      },
    });

    const el = mountVue(Host);
    await flushPortals();

    expect(api).not.toBeNull();
    expect(exposedApiInsideReady).toBe(api);
    expect([...el.querySelectorAll('.vue-slot-cell')].map((n) => n.textContent)).toEqual([
      'Name:Alice',
      'Name:Bram',
    ]);
    expect([...el.querySelectorAll('.vue-comp-cell')].map((n) => n.textContent)).toEqual([
      '#10',
      '#20',
    ]);

    api!.setRowExpanded('1', true);
    await flushPortals();
    expect(el.querySelector('.vue-detail-slot')?.textContent).toBe('Detail:Alice');
  });

  it('sends only changed props so unrelated updates do not clobber API state', async () => {
    let api: GridApi<Row> | null = null;
    const theme = ref<'light' | 'dark'>('light');

    const Host = defineComponent({
      setup() {
        const rows = [{ id: 1, name: 'Alice', v: 10 }];
        const cols: ColumnDefItem<Row>[] = [{ field: 'name' }];
        return () =>
          h(YaGrid, {
            rowData: rows,
            columnDefs: cols,
            getRowId: ({ data }: { data: Row }) => String(data.id),
            theme: theme.value,
            onGridReady: (e: { api: GridApi<Row> }) => {
              api = e.api;
            },
          });
      },
    });

    mountVue(Host);
    await flushPortals();

    api!.applyTransaction({ add: [{ id: 2, name: 'Bram', v: 20 }] });
    api!.setQuickFilter('Bram');
    expect(api!.getTotalRowCount()).toBe(2);
    expect(api!.getFilteredRowCount()).toBe(1);

    theme.value = 'dark';
    await flushPortals();

    expect(api!.getTotalRowCount()).toBe(2);
    expect(api!.getQuickFilter()).toBe('Bram');
    expect(api!.getFilteredRowCount()).toBe(1);
  });

  it('supports vanillaRenderer and isolates throwing cell renderers', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const domCell = vanillaRenderer<Row, string>(({ value }) => {
      const i = document.createElement('i');
      i.className = 'vanilla-cell';
      i.textContent = `raw:${value}`;
      return i;
    });

    const Host = defineComponent({
      setup() {
        const rows = [{ id: 1, name: 'Alice', v: 10 }];
        const cols: ColumnDefItem<Row>[] = [
          { field: 'name', cellRenderer: domCell },
          { field: 'v', cellRenderer: ThrowingCell as never },
        ];
        return () =>
          h('div', [
            h('p', { class: 'outside-vue' }, 'alive'),
            h(YaGrid, { rowData: rows, columnDefs: cols }),
          ]);
      },
    });

    const el = mountVue(Host);
    await flushPortals();

    expect(el.querySelector('.outside-vue')?.textContent).toBe('alive');
    expect(el.querySelector('.vanilla-cell')?.textContent).toBe('raw:Alice');
    errSpy.mockRestore();
  });

  it('preserves Vue cell ref() state across virtual scroll steps while row stays in window', async () => {
    let api: GridApi<Row> | null = null;
    const rows: Row[] = Array.from({ length: 500 }, (_, i) => ({
      id: i,
      name: `User ${i}`,
      v: i,
    }));
    const cols: ColumnDefItem<Row>[] = [
      { field: 'id', width: 80 },
      { field: 'v', width: 120, cellRenderer: StatefulCell as never },
    ];

    const Host = defineComponent({
      setup() {
        return () =>
          h(YaGrid, {
            rowData: rows,
            columnDefs: cols,
            getRowId: ({ data }: { data: Row }) => String(data.id),
            rowHeight: 40,
            virtualization: { enabled: true, overscan: 4, threshold: 50 },
            onGridReady: (e: { api: GridApi<Row> }) => {
              api = e.api;
            },
          });
      },
    });

    const el = mountVue(Host);
    await flushPortals();

    const viewport = el.querySelector('.ya-body-viewport') as HTMLDivElement;
    Object.defineProperty(viewport, 'clientHeight', { value: 400, configurable: true });
    api!.refreshCells();
    await flushPortals();

    const btn10 = el.querySelector('.stateful-vue-btn[data-row="10"]') as HTMLButtonElement;
    expect(btn10).not.toBeNull();
    expect(btn10.textContent).toBe('0');
    btn10.click();
    await flushPortals();
    expect(btn10.textContent).toBe('1');

    // Scroll down by 280px (window shifts [0..15) -> [3..22); row 10 stays in the window)
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    viewport.scrollTop = 280;
    viewport.dispatchEvent(new Event('scroll'));
    rafSpy.mockRestore();
    await flushPortals();

    const btn10After = el.querySelector('.stateful-vue-btn[data-row="10"]') as HTMLButtonElement;
    expect(btn10After).toBe(btn10);
    expect(btn10After.textContent).toBe('1');
    expect(el.querySelector('.stateful-vue-btn[data-row="0"]')).toBeNull();
    expect(el.querySelector('.stateful-vue-btn[data-row="18"]')).not.toBeNull();
  });
});
