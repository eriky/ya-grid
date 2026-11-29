import { Directive, inject, input, TemplateRef } from '@angular/core';
import type { GridApi, ResolvedColDef, RowNode } from '@ya-grid/core';

export interface YaCellTemplateContext<TData = Record<string, unknown>, TValue = unknown> {
  $implicit: TValue;
  value: TValue;
  formattedValue: string;
  /** The column's `cellSubtitle` for this cell (`''` when it has none), e.g. `let-sub="subtitle"`. */
  subtitle: string;
  data: TData;
  node: RowNode<TData>;
  colDef: ResolvedColDef<TData, TValue>;
  api: GridApi<TData>;
}

@Directive({
  selector: 'ng-template[yaCell]',
  standalone: true,
})
export class YaCellDirective<TData = Record<string, unknown>, TValue = unknown> {
  readonly colId = input.required<string>({ alias: 'yaCell' });
  /**
   * Optional type-inference binding: `[yaCellRows]="rowData()"` types `let-row="data"`
   * (and `node`) as the grid's row type in strict templates.
   */
  readonly rows = input<readonly TData[] | undefined>(undefined, { alias: 'yaCellRows' });
  readonly templateRef = inject(TemplateRef<YaCellTemplateContext<TData, TValue>>);

  static ngTemplateContextGuard<TData, TValue>(
    _dir: YaCellDirective<TData, TValue>,
    ctx: unknown,
  ): ctx is YaCellTemplateContext<TData, TValue> {
    return true;
  }
}
