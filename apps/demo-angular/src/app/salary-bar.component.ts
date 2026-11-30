import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { CellRendererParams } from '@stramien/angular';

@Component({
  selector: 'app-salary-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="salary-wrap">
      <span class="salary-label">{{ formatted() }}</span>
      <div class="salary-track">
        <div class="salary-fill" [style.width.%]="percent()"></div>
      </div>
    </div>
  `,
  styles: `
    .salary-wrap {
      display: flex;
      flex-direction: column;
      gap: 3px;
      width: 100%;
    }
    .salary-label {
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .salary-track {
      height: 4px;
      border-radius: 999px;
      background: color-mix(in srgb, currentColor 14%, transparent);
      overflow: hidden;
    }
    .salary-fill {
      height: 100%;
      background: var(--st-accent, #2563eb);
      border-radius: 999px;
    }
  `,
})
export class SalaryBarComponent {
  readonly params = input.required<CellRendererParams<unknown, number>>();

  readonly formatted = computed(() => this.params().formattedValue);
  readonly percent = computed(() => {
    const val = Number(this.params().value ?? 0);
    return Math.min(100, Math.max(8, Math.round((val / 250000) * 100)));
  });
}
