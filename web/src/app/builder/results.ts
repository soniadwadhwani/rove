import { Component, inject } from '@angular/core';
import { inr } from '../core/format';
import { TripStore } from '../core/trip';
import { Icon } from '../ui/icon';
import { Itinerary } from './itinerary';

// Final step: loading -> 3 to 4 place suggestions -> (pick one) -> full itinerary.
@Component({
  selector: 'app-results',
  imports: [Icon, Itinerary],
  templateUrl: './results.html',
  styleUrl: './results.scss'
})
export class Results {
  readonly store = inject(TripStore);
  readonly inr = inr;
}
