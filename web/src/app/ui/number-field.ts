import { Component, input, model } from '@angular/core';
import { Icon } from './icon';

// "- 3 +" stepper for group size, children and days.
@Component({
  selector: 'app-number-field',
  imports: [Icon],
  template: `
    <div class="field">
      <span class="label name" [id]="labelId">{{ label() }}</span>
      <div class="stepper" role="group" [attr.aria-labelledby]="labelId">
        <button type="button" aria-label="Decrease" [disabled]="value() <= min()" (click)="value.set(value() - 1)"><app-icon name="minus" /></button>
        <output aria-live="polite">{{ value() }}</output>
        <button type="button" aria-label="Increase" [disabled]="value() >= max()" (click)="value.set(value() + 1)"><app-icon name="plus" /></button>
      </div>
    </div>`,
  styles: `
    .field { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); }
    .name { color: var(--muted); }
    .stepper { display: flex; align-items: center; gap: 16px; }
    output { min-width: 32px; text-align: center; font: 700 20px/28px var(--font-body); }
    button { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--moss); background: transparent;
      color: var(--forest); cursor: pointer; display: grid; place-items: center; transition: background var(--duration-hover);
      &:hover:not(:disabled) { background: rgba(84, 116, 90, 0.15); } }`
})
export class NumberField {
  private static count = 0;
  readonly labelId = `num-${NumberField.count++}`;
  label = input.required<string>();
  min = input(1);
  max = input(20);
  value = model.required<number>();
}
