import { Component, computed, inject } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { EnquiryService } from '../enquiry/enquiry';
import { coords, dateLabel, inr, itineraryText } from '../core/format';
import { TripStore } from '../core/trip';
import { Icon } from '../ui/icon';

// The result: day cards on the left, sticky trip summary on the right (stacked on mobile).
@Component({
  selector: 'app-itinerary',
  imports: [Icon, MatProgressBarModule],
  templateUrl: './itinerary.html',
  styleUrl: './itinerary.scss'
})
export class Itinerary {
  readonly store = inject(TripStore);
  private enquiry = inject(EnquiryService);

  readonly it = this.store.itinerary;
  readonly a = this.store.answers;
  readonly coords = coords;
  readonly dateLabel = dateLabel;
  readonly inr = inr;

  readonly percent = computed(() => {
    const budget = this.a().budget;
    return budget ? Math.min(100, (this.store.total() / budget) * 100) : 0;
  });
  readonly canChoose = computed(() => (this.store.suggestions()?.suggestions.length ?? 0) > 1);

  enquire() { this.enquiry.open(itineraryText(this.it()!, this.a())); }
  print() { window.print(); } // print styles hide everything except the itinerary
}
