import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSliderModule } from '@angular/material/slider';
import { catchError, debounceTime, of, switchMap } from 'rxjs';
import { cataloguePlaces } from '../core/catalogue-planner';
import { Api } from '../core/api';
import { fromIso, inr } from '../core/format';
import { HistoryService } from '../core/history';
import {
  BUDGET, DEST_OPTIONS, DestMode, HistoryEntry, LAST_STEP, Option, PACE_OPTIONS, STEPS, STYLES, WHO_OPTIONS, Who
} from '../core/models';
import { TripStore } from '../core/trip';
import { Icon } from '../ui/icon';
import { NumberField } from '../ui/number-field';
import { OptionTiles } from '../ui/option-tiles';
import { Results } from './results';

type DateMode = 'flexible' | 'dates';
const DATE_OPTIONS: Option<DateMode>[] = [
  { value: 'flexible', label: 'I’m flexible', icon: 'spark', hint: 'Just tell us how many days' },
  { value: 'dates', label: 'Pick dates', icon: 'clock', hint: 'Choose a start and end date' }
];
const SUGGESTED_BUDGETS = [25000, 75000, 150000, 300000];

// The stepped builder shell: progress bar, one question at a time, Back / Skip / Continue.
@Component({
  selector: 'app-builder',
  imports: [
    ReactiveFormsModule, MatSliderModule, MatDatepickerModule, MatAutocompleteModule,
    MatFormFieldModule, MatInputModule, Icon, OptionTiles, NumberField, Results
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './builder.html',
  styleUrl: './builder.scss'
})
export class Builder {
  readonly store = inject(TripStore);
  readonly history = inject(HistoryService);
  private api = inject(Api);

  // Option lists and helpers the template needs.
  readonly steps = STEPS;
  readonly last = LAST_STEP;
  readonly whoOptions = WHO_OPTIONS;
  readonly styles = STYLES;
  readonly destOptions = DEST_OPTIONS;
  readonly dateOptions = DATE_OPTIONS;
  readonly paceOptions = PACE_OPTIONS;
  readonly budget = BUDGET;
  readonly suggestedBudgets = SUGGESTED_BUDGETS;
  readonly inr = inr;
  readonly today = new Date(); // past dates are disabled (FR-05)

  readonly a = this.store.answers;
  readonly hasGroup = computed(() => ['Family', 'Friends', 'Group'].includes(this.a().who));
  readonly start = computed(() => fromIso(this.a().startDate));
  readonly end = computed(() => fromIso(this.a().endDate));
  readonly dateMode = signal<DateMode>(this.a().startDate ? 'dates' : 'flexible');

  // ---- "A specific place": autocomplete from the supported list (FR-02) ----
  readonly placeCtrl = new FormControl('', { nonNullable: true });
  readonly places = toSignal(
    this.placeCtrl.valueChanges.pipe(
      debounceTime(200),
      switchMap(q => (q.length >= 2 ? this.api.places(q).pipe(catchError(() => of([]))) : of([])))
    ),
    { initialValue: [] }
  );
  readonly placeError = signal('');
  readonly dateError = signal(false);
  readonly budgetError = signal('');
  readonly unlimited = BUDGET.max + BUDGET.step;
  readonly sliderBudget = computed(() => Math.min(this.a().budget ?? this.unlimited, this.a().budget === null ? this.unlimited : BUDGET.max));

  go(step: number) {
    if (step > 3 && this.a().startDate && !this.a().endDate) {
      this.dateError.set(true);
      this.store.go(3);
      return;
    }
    this.dateError.set(false);
    if (step > this.store.step()) {
      if (this.store.step() === 2 && this.a().destMode === 'specific' && !this.a().placeId) {
        const query = this.placeCtrl.value.trim().toLowerCase();
        const match = cataloguePlaces(query).find(p => p.name.toLowerCase() === query);
        if (!match) {
          this.placeError.set('Choose a suggested destination, or skip this step to explore anywhere.');
          return;
        }
        this.store.patch({ placeId: match.id, placeName: match.name });
      }
      if (this.store.step() === 5 && this.budgetError()) return;
    }
    this.placeError.set('');
    this.budgetError.set('');
    this.store.go(step);
  }

  editPlace(text: string) {
    this.placeError.set('');
    if (this.a().placeId && text !== this.a().placeName) this.store.patch({ placeId: null, placeName: null });
  }

  toggleStyle(style: string) {
    const styles = this.a().styles;
    this.store.patch({ styles: styles.includes(style) ? styles.filter(s => s !== style) : [...styles, style] });
  }

  setBudget(value: number | null) {
    this.budgetError.set('');
    this.store.patch({ budget: value });
  }

  customBudget(input: HTMLInputElement) {
    if (!input.validity.valid) {
      this.budgetError.set('Enter a whole rupee amount between 1 and 2,147,483,647.');
      return;
    }
    this.setBudget(input.value === '' ? null : input.valueAsNumber);
  }

  skip() {
    this.placeError.set('');
    this.budgetError.set('');
    if (this.store.step() === 3) this.setDateMode('flexible');
    this.store.skip();
  }

  constructor() {
    // Keep the text box in step with the stored answer (history restore, destination cards).
    effect(() => {
      const a = this.a();
      if (a.placeName || a.destMode !== 'specific') this.placeCtrl.setValue(a.placeName ?? '', { emitEvent: false });
      if (this.a().startDate) this.dateMode.set('dates');
    });
  }

  // ---- Answer handlers ----
  setWho(who: Who) {
    const people = who === 'Solo' ? 1 : who === 'Couple' ? 2 : Math.max(this.a().people, 2);
    this.store.patch({ who, people, kids: 0 });
  }

  setDestMode(destMode: DestMode) {
    if (this.a().destMode === destMode) return;
    this.placeError.set('');
    this.placeCtrl.setValue('');
    this.store.patch({ destMode, placeId: null, placeName: null });
  }

  choosePlace(name: string) {
    this.placeError.set('');
    const p = this.places().find(x => x.name === name);
    if (p) this.store.patch({ destMode: 'specific', placeId: p.id, placeName: p.name });
  }

  setDateMode(mode: DateMode) {
    this.dateError.set(false);
    this.dateMode.set(mode);
    if (mode === 'flexible') this.store.setDates(null, null);
  }

  onStart(date: Date | null) { this.store.setDates(date, null); }
  onEnd(date: Date | null) { if (this.start()) this.store.setDates(this.start(), date && date >= this.start()! ? date : null); }

  shortRupees = (v: number) => v === this.unlimited ? 'Unlimited' : (v >= 100000 ? `₹${v / 100000}L` : `₹${v / 1000}k`);

  // History row label, e.g. "Kerala · 5 days · ₹60,000".
  historyLabel(e: HistoryEntry) {
    const place = e.itinerary?.name ?? e.answers.placeName ?? DEST_OPTIONS.find(o => o.value === e.answers.destMode)!.label;
    return `${place} · ${e.answers.days} days${e.answers.budget ? ' · ' + inr(e.answers.budget) : ''}`;
  }
}
