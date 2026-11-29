import '@angular/compiler';
import {
  ChangeDetectionStrategy,
  Component,
  provideExperimentalZonelessChangeDetection,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import type { CellRendererParams } from '@ya-grid/core';
import { describe, expect, it, vi } from 'vitest';
import { AngularMountAdapter } from '../src/angular-mount-adapter.js';

// Decorators applied by hand: vitest's esbuild does not emit Angular-style decorators
class PlainFieldCell {
  params?: CellRendererParams<unknown, number>;
}
Component({
  selector: 'plain-field-cell',
  standalone: true,
  template: '<span class="plain">{{ params?.value }}</span>',
})(PlainFieldCell);

class DeclaredInputCell {
  params?: CellRendererParams<unknown, number>;
}
Component({
  selector: 'declared-input-cell',
  standalone: true,
  inputs: ['params'],
  template: '<span class="declared">{{ params?.value }}</span>',
})(DeclaredInputCell);

class OnPushPlainFieldCell {
  params?: CellRendererParams<unknown, number>;
}
Component({
  selector: 'on-push-plain-field-cell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<span class="on-push">{{ params?.value }}</span>',
})(OnPushPlainFieldCell);

async function createAdapter() {
  const app = await createApplication({
    providers: [provideExperimentalZonelessChangeDetection()],
  });
  const detachView = vi.spyOn(app, 'detachView');
  return { adapter: new AngularMountAdapter(app, app.injector), app, detachView };
}

const params = (value: number) =>
  ({ value, formattedValue: String(value), colDef: { colId: 'v' } }) as CellRendererParams<
    unknown,
    number
  >;

describe('AngularMountAdapter', () => {
  it('passes params to components that declare them as a plain field', async () => {
    const { adapter, app } = await createAdapter();
    const cell = document.createElement('div');
    const handle = adapter.mount(cell, PlainFieldCell, params(42));
    expect(cell.querySelector('.plain')?.textContent).toBe('42');
    handle.destroy();
    app.destroy();
  });

  it('uses setInput for components that declare a params input', async () => {
    const { adapter, app, detachView } = await createAdapter();
    const cell = document.createElement('div');
    const handle = adapter.mount(cell, DeclaredInputCell, params(7));
    expect(cell.querySelector('.declared')?.textContent).toBe('7');
    handle.destroy();
    expect(detachView).toHaveBeenCalledTimes(1);
    app.destroy();
  });

  it('updates a mounted component in place with new params', async () => {
    const { adapter, app } = await createAdapter();
    for (const Cell of [PlainFieldCell, DeclaredInputCell, OnPushPlainFieldCell]) {
      const cell = document.createElement('div');
      const handle = adapter.mount(cell, Cell, params(1));
      const span = cell.querySelector('span');
      handle.update?.(params(2));
      expect(cell.querySelector('span')).toBe(span);
      expect(span?.textContent).toBe('2');
      handle.destroy();
    }
    app.destroy();
  });
});
