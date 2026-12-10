import { Component, input, model } from '@angular/core';
import { Option } from '../core/models';
import { Icon } from './icon';

// A group of selectable rows (Who's travelling, Destination, Pace). Used by three steps = written once.
@Component({
  selector: 'app-option-tiles',
  imports: [Icon],
  template: `
    <div class="tiles" role="radiogroup" [attr.aria-label]="label()">
      @for (o of options(); track o.value) {
        <label class="tile" [class.on]="o.value === value()">
          <input type="radio" [name]="groupName" [value]="o.value"
                 [checked]="o.value === value()" (change)="value.set(o.value)" />
          <app-icon [name]="o.icon" [size]="18" />
          <span class="text"><span class="name">{{ o.label }}</span>@if (o.hint) {<span class="hint">{{ o.hint }}</span>}</span>
          <span class="tick"><app-icon name="check" [size]="14" /></span>
        </label>
      }
    </div>`,
  styleUrl: './option-tiles.scss'
})
export class OptionTiles<T extends string> {
  private static sequence = 0;
  readonly groupName = `rove-choice-${OptionTiles.sequence++}`;
  options = input.required<Option<T>[]>();
  label = input('');
  value = model.required<T>();
}
