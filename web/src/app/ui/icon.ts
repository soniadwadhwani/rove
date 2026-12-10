import { Component, input } from '@angular/core';

// Outline icons, 24px grid, 2px stroke (DLS). One component instead of an icon font.
const PATHS: Record<string, string> = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  user: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4.5 20.5c.6-3.4 3.6-5.5 7.5-5.5s6.9 2.1 7.5 5.5',
  pin: 'M12 21s7-6 7-11.500a7 7 0 10-14 0C5 15 12 21 12 21zM12 12.500a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  compass: 'M12 21a9 9 0 100-18 9 9 0 000 18zM15.500 8.500l-2 5-5 2 2-5 5-2z',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  spark: 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800L12 3z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  swap: 'M7 8h12l-3-3M17 16H5l3 3',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  print: 'M7 9V3h10v6M7 17H5a1 1 0 01-1-1v-5a1 1 0 011-1h14a1 1 0 011 1v5a1 1 0 01-1 1h-2M7 14h10v7H7z',
  refresh: 'M20 11a8 8 0 10-2.300 5.700M20 4v7h-7',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.010',
  alert: 'M12 4l9 16H3L12 4zM12 10v4M12 17h.010'
};

@Component({
  selector: 'app-icon',
  template: `<svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="path()" /></svg>`,
  styles: `:host { display: inline-flex; flex: none; } svg { display: block; }`
})
export class Icon {
  name = input.required<string>();
  size = input(20); // DLS: 16 inline, 24 default, 32 feature
  path = () => PATHS[this.name()] ?? '';
}
