import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from './api';
import { addDays, daysBetween, itineraryTotal, toIso } from './format';
import { HistoryService } from './history';
import {
  ActivityOption, Answers, DEFAULTS, HistoryEntry, Itinerary, LAST_STEP, STEPS, Suggestion, SuggestionsResult
} from './models';

export interface SwapState { day: number; act: number; options: ActivityOption[] | null; error?: string; }

// The single source of truth for the builder: answers, current step, and results.
// Components only read these signals and call the methods below.
@Injectable({ providedIn: 'root' })
export class TripStore {
  private api = inject(Api);
  private history = inject(HistoryService);

  private seen = this.history.entries().slice().reverse().flatMap(e => e.suggestions?.suggestions.map(s => s.id) ?? []);

  readonly answers = signal<Answers>({ ...DEFAULTS });
  readonly step = signal(0);
  readonly furthest = signal(0); // how far the traveller has got, so earlier steps stay clickable
  readonly suggestions = signal<SuggestionsResult | null>(null);
  readonly itinerary = signal<Itinerary | null>(null);
  readonly busy = signal<'' | 'suggesting' | 'building'>('');
  readonly error = signal('');
  readonly swap = signal<SwapState | null>(null);

  readonly total = computed(() => { const it = this.itinerary(); return it ? itineraryTotal(it) : 0; });

  // ---- Answers ----
  // Changing an answer makes old results stale, but never clears the other answers.
  patch(change: Partial<Answers>) {
    this.answers.update(a => ({ ...a, ...change }));
    this.suggestions.set(null);
    this.itinerary.set(null);
  }

  setDates(start: Date | null, end: Date | null) {
    const startDate = start ? toIso(start) : null;
    if (!startDate || !end) return this.patch({ startDate, endDate: null });
    const days = Math.min(30, daysBetween(startDate, toIso(end)));
    this.patch({ startDate, endDate: addDays(startDate, days - 1), days });
  }

  // Keeps the date range and the day stepper in sync (FR-06).
  setDays(days: number) {
    const start = this.answers().startDate;
    this.patch({ days, endDate: start ? addDays(start, days - 1) : null });
  }

  // Quick-start from a destination card.
  preselect(id: string, name: string) {
    this.patch({ destMode: 'specific', placeId: id, placeName: name });
    this.go(0);
  }

  // ---- Navigation ----
  go(i: number) {
    if (i > 2 && this.answers().destMode === 'specific' && !this.answers().placeId) i = 2;
    this.step.set(i);
    this.furthest.update(f => Math.max(f, i));
    if (i === LAST_STEP && !this.suggestions() && !this.itinerary()) this.find();
  }
  next() { this.go(Math.min(this.step() + 1, LAST_STEP)); }
  back() { this.go(Math.max(this.step() - 1, 0)); }

  // Skipping puts this step's answers back to their defaults.
  skip() {
    const reset: Record<string, unknown> = {};
    STEPS[this.step()].fields.forEach(f => (reset[f] = DEFAULTS[f]));
    this.patch(reset as Partial<Answers>);
    this.next();
  }

  startOver() {
    this.answers.set({ ...DEFAULTS });
    this.suggestions.set(null);
    this.itinerary.set(null);
    this.error.set('');
    this.furthest.set(0);
    this.step.set(0);
  }

  // ---- Results ----
  // `force` skips the saved result (used by Regenerate).
  async find(force = false) {
    const a = this.answers();
    this.error.set('');
    const saved = !force && a.destMode === 'specific' ? this.history.get(a) : null;
    if (saved) return this.restore(saved);

    this.busy.set('suggesting');
    try {
      const result = await firstValueFrom(this.api.suggest(a, this.seen));
      const ids = result.suggestions.map(s => s.id);
      this.seen = [...this.seen.filter(id => !ids.includes(id)), ...ids];
      this.suggestions.set(result);
      this.itinerary.set(null);
      this.save();
      // A specific place has only one option, so go straight to the full plan.
      if (a.destMode === 'specific' && result.suggestions.length === 1) await this.pick(result.suggestions[0]);
    } catch (e) {
      this.error.set(Api.message(e));
    } finally {
      this.busy.set('');
    }
  }

  async pick(s: Suggestion) {
    this.error.set('');
    this.busy.set('building');
    try {
      this.itinerary.set(await firstValueFrom(this.api.itinerary(this.answers(), s.id)));
      this.save();
    } catch (e) {
      this.error.set(Api.message(e));
    } finally {
      this.busy.set('');
    }
  }

  async regenerate() {
    const it = this.itinerary();
    if (!it) return this.find(true);
    await this.pick({ id: it.destinationId } as Suggestion);
  }

  backToSuggestions() { this.itinerary.set(null); this.swap.set(null); this.save(); if (!this.suggestions()) this.find(); }

  // Reload an old search exactly as it was, without calling the API.
  restore(e: HistoryEntry) {
    this.answers.set(e.answers);
    this.suggestions.set(e.suggestions);
    this.itinerary.set(e.itinerary);
    this.furthest.set(LAST_STEP);
    this.step.set(LAST_STEP);
  }

  // ---- Editing the itinerary. Every change is a new object so signals update; totals recompute. ----
  private edit(fn: (it: Itinerary) => Itinerary) {
    this.itinerary.update(it => (it ? fn(it) : it));
    this.save();
  }

  removeDay(index: number) {
    this.edit(it => ({ ...it, days: it.days.filter((_, i) => i !== index).map((d, i) => ({ ...d, day: i + 1 })) }));
  }

  removeActivity(day: number, act: number) {
    this.edit(it => ({ ...it, days: it.days.map((d, i) => i !== day ? d : { ...d, activities: d.activities.filter((_, j) => j !== act) }) }));
  }

  async openSwap(day: number, act: number) {
    const it = this.itinerary()!;
    const current = it.days[day].activities[act];
    const a = this.answers();
    // Whatever an alternative costs, the new total must stay within the budget.
    const maxCost = a.budget == null ? null : a.budget - (this.total() - current.cost);
    this.swap.set({ day, act, options: null });
    try {
      const options = await firstValueFrom(this.api.swap({
        destinationId: it.destinationId, styles: a.styles, pace: a.pace, slot: current.slot,
        current: current.title, people: a.people, maxCost
      }));
      this.swap.set({ day, act, options });
    } catch (e) {
      this.swap.set({ day, act, options: [], error: Api.message(e) });
    }
  }

  applySwap(option: ActivityOption) {
    const s = this.swap();
    if (!s) return;
    this.edit(it => ({
      ...it,
      days: it.days.map((d, i) => i !== s.day ? d : {
        ...d, activities: d.activities.map((x, j) => j !== s.act ? x : { ...x, ...option })
      })
    }));
    this.swap.set(null);
  }

  private save() {
    const answers = this.answers();
    this.history.save({
      key: HistoryService.keyOf(answers), savedAt: Date.now(), answers,
      suggestions: this.suggestions(), itinerary: this.itinerary()
    });
  }
}
