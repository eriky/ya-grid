import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createGrid,
  type GridApi,
  type GridOptions,
  type GridPlugin,
  type GridPluginInstance,
} from '../src/index.js';

type Row = { id: number; name: string };

let hosts: HTMLElement[] = [];

function setup(options: Partial<GridOptions<Row>> = {}) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  hosts.push(el);
  const api: GridApi<Row> = createGrid<Row>(el, {
    rowData: [
      { id: 1, name: 'Ada' },
      { id: 2, name: 'Grace' },
      { id: 3, name: 'Edsger' },
    ],
    getRowId: ({ data }) => String(data.id),
    columnDefs: [{ field: 'id' }, { field: 'name' }],
    ...options,
  });
  return { el, api };
}

/** A plugin that counts its lifecycle calls and adds one toolbar button. */
function probePlugin(id: string, label = 'Probe') {
  const calls = { setup: 0, update: 0, destroy: 0 };
  const plugin: GridPlugin<Row> = {
    id,
    setup: (): GridPluginInstance<Row> => {
      calls.setup++;
      return {
        getToolbarItems: () => [{ id: `${id}-btn`, label, active: false, onClick: () => {} }],
        update: () => {
          calls.update++;
        },
        destroy: () => {
          calls.destroy++;
        },
      };
    },
  };
  return { plugin, calls };
}

afterEach(() => {
  for (const el of hosts) el.remove();
  hosts = [];
  vi.restoreAllMocks();
});

describe('plugin toolbar items', () => {
  it('leaves the buttons in place when the toolbar renders again', () => {
    const a = probePlugin('a', 'First');
    const b = probePlugin('b', 'Second');
    const { el, api } = setup({ plugins: [a.plugin, b.plugin] });
    const host = el.querySelector<HTMLElement>('.st-plugin-toolbar-items')!;
    expect([...host.children].map((c) => c.textContent)).toEqual(['First', 'Second']);

    const observer = new MutationObserver(() => {});
    observer.observe(host, { childList: true });
    api.setQuickFilter('a');
    api.updateOptions({ plugins: [a.plugin, b.plugin] });
    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
    api.destroy();
  });

  it('keeps focus on a plugin button whose click refreshes the toolbar', () => {
    let active = false;
    let refresh = () => {};
    const plugin: GridPlugin<Row> = {
      id: 'toggle',
      setup: (host) => {
        refresh = host.refreshToolbar;
        return {
          getToolbarItems: () => [
            {
              id: 'toggle-btn',
              label: 'Toggle',
              active,
              onClick: () => {
                active = !active;
                refresh();
              },
            },
          ],
        };
      },
    };
    const { el, api } = setup({ plugins: [plugin] });
    const btn = el.querySelector<HTMLButtonElement>('[data-st-plugin-item="toggle-btn"]')!;
    btn.focus();
    btn.click();
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(btn);
    api.destroy();
  });

  it('removes and adds buttons as plugins go and come', () => {
    const a = probePlugin('a', 'First');
    const b = probePlugin('b', 'Second');
    const { el, api } = setup({ plugins: [a.plugin, b.plugin] });
    const labels = () =>
      [...el.querySelectorAll('.st-plugin-toolbar-items > button')].map((c) => c.textContent);
    api.updateOptions({ plugins: [b.plugin] });
    expect(labels()).toEqual(['Second']);
    api.updateOptions({ plugins: [b.plugin, a.plugin] });
    expect(labels()).toEqual(['Second', 'First']);
    api.updateOptions({ plugins: [] });
    expect(labels()).toEqual([]);
    api.destroy();
  });
});

describe('plugin lifecycle', () => {
  it('unregisters a plugin after the options passed one with the same id', () => {
    const imperative = probePlugin('same');
    const declared = probePlugin('same');
    const { el, api } = setup();
    const unregister = api.registerPlugin(imperative.plugin);
    expect(imperative.calls.setup).toBe(1);

    api.updateOptions({ plugins: [declared.plugin] });
    // One instance per id: the running one is told about the new plugin object
    expect(declared.calls.setup).toBe(0);
    expect(imperative.calls.update).toBe(1);

    unregister();
    expect(imperative.calls.destroy).toBe(1);
    expect(el.querySelector('[data-st-plugin-item="same-btn"]')).toBeNull();
    api.destroy();
  });

  it('ignores the unregister of a registration that a later one replaced', () => {
    const first = probePlugin('same');
    const second = probePlugin('same');
    const { el, api } = setup();
    const unregisterFirst = api.registerPlugin(first.plugin);
    const unregisterSecond = api.registerPlugin(second.plugin);

    unregisterFirst();
    expect(first.calls.destroy).toBe(0);
    expect(el.querySelector('[data-st-plugin-item="same-btn"]')).not.toBeNull();

    unregisterSecond();
    expect(first.calls.destroy).toBe(1);
    expect(el.querySelector('[data-st-plugin-item="same-btn"]')).toBeNull();
    api.destroy();
  });

  it('keeps the grid and the other plugins working when a setup throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const good = probePlugin('good', 'Good');
    const broken: GridPlugin<Row> = {
      id: 'broken',
      setup: () => {
        throw new Error('boom');
      },
    };
    const { el, api } = setup({ plugins: [broken, good.plugin] });
    expect(el.querySelectorAll('.st-body-viewport .st-row').length).toBeGreaterThan(0);
    expect(good.calls.setup).toBe(1);
    expect(el.querySelector('[data-st-plugin-item="good-btn"]')).not.toBeNull();
    expect(error).toHaveBeenCalledTimes(1);

    // The same for a plugin registered later
    expect(() => api.registerPlugin({ ...broken, id: 'broken-2' })).not.toThrow();
    expect(error).toHaveBeenCalledTimes(2);
    api.destroy();
    expect(good.calls.destroy).toBe(1);
  });
});

describe('api.setSelectedRows', () => {
  it('replaces the selection with one selectionChanged event', () => {
    const { api } = setup({ rowSelection: 'multiple' });
    api.selectRow('3', true);
    const events: string[][] = [];
    api.on('selectionChanged', (e) => {
      events.push(e.selectedNodes.map((n) => n.id));
    });

    api.setSelectedRows(['1', '2', 'missing']);
    expect(events).toEqual([['1', '2']]);
    expect(api.getRowNode('3')!.selected).toBe(false);

    // The same selection again changes nothing
    api.setSelectedRows(['2', '1']);
    expect(events).toHaveLength(1);

    api.setSelectedRows([]);
    expect(events).toHaveLength(2);
    expect(api.getSelectedNodes()).toHaveLength(0);
    api.destroy();
  });

  it('keeps the first row in single selection mode and skips unselectable rows', () => {
    const single = setup({ rowSelection: 'single' });
    single.api.setSelectedRows(['2', '3']);
    expect(single.api.getSelectedNodes().map((n) => n.id)).toEqual(['2']);
    single.api.destroy();

    const guarded = setup({
      rowSelection: { mode: 'multiple', isRowSelectable: (node) => node.data.id !== 2 },
    });
    guarded.api.setSelectedRows(['1', '2', '3']);
    expect(guarded.api.getSelectedNodes().map((n) => n.id)).toEqual(['1', '3']);
    guarded.api.destroy();
  });

  it('does nothing without row selection', () => {
    const { api } = setup();
    api.setSelectedRows(['1']);
    expect(api.getSelectedNodes()).toHaveLength(0);
    api.destroy();
  });
});
