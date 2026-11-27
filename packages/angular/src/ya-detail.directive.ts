import { Directive, inject, input, TemplateRef } from '@angular/core';
import type { GridApi, RowNode } from '@ya-grid/core';

export interface YaDetailTemplateContext<TData = Record<string, unknown>> {
  $implicit: TData;
  data: TData;
  node: RowNode<TData>;
  api: GridApi<TData>;
}

@Directive({
  selector: 'ng-template[yaDetail]',
  standalone: true,
})
export class YaDetailDirective<TData = Record<string, unknown>> {
  /**
   * Optional type-inference binding: pass `[yaDetail]="rowData()"` to get full
   * strict TypeScript inference on `let-row` inside Angular templates.
   */
  readonly yaDetail = input<readonly TData[] | TData | ''>('');
  readonly templateRef = inject(TemplateRef<YaDetailTemplateContext<TData>>);

  static ngTemplateContextGuard<TData>(
    _dir: YaDetailDirective<TData>,
    ctx: unknown,
  ): ctx is YaDetailTemplateContext<TData> {
    return true;
  }
}
