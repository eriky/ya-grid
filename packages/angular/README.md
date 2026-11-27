# @ya-grid/angular

Modern Angular (v18+, standalone, Signals, zoneless-ready) adapter for [YA-Grid](https://github.com/eriky/ya-grid).

## Install

```bash
pnpm add @ya-grid/angular @ya-grid/core
```

## Usage

```ts
import '@ya-grid/core/styles.css';
import { Component, signal } from '@angular/core';
import { YaGridComponent, YaCellDirective, YaDetailDirective } from '@ya-grid/angular';

@Component({
  selector: 'app-example',
  standalone: true,
  imports: [YaGridComponent, YaCellDirective, YaDetailDirective],
  template: `
    <ya-grid [rowData]="rows()" [columnDefs]="columns" [masterDetail]="true" [globalSearch]="true">
      <ng-template yaCell="status" let-status>
        <span>{{ status }}</span>
      </ng-template>
      <ng-template [yaDetail]="rows()" let-row>
        <div>{{ row.notes }}</div>
      </ng-template>
    </ya-grid>
  `,
})
export class ExampleComponent {
  readonly rows = signal([]);
  readonly columns = [{ field: 'name' }, { field: 'status' }];
}
```

See the [YA-Grid documentation](https://github.com/eriky/ya-grid#readme) for full API details.

## License

MIT © 2026 Erik-Jan van Baaren
