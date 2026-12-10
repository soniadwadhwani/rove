import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, Observable, of, throwError, timeout, TimeoutError } from 'rxjs';
import { ActivityOption, Answers, Itinerary, Place, SuggestionsResult } from './models';

import { catalogueItinerary, cataloguePlaces, catalogueSuggestions } from './catalogue-planner';

function withCatalogue<T>(fallback: () => T, waitMs = 25_000) {
  return (request: Observable<T>) => request.pipe(timeout(waitMs), catchError(err => {
    if (err instanceof TimeoutError || err instanceof HttpErrorResponse &&
        ([0, 200, 404, 405].includes(err.status) || err.status >= 500)) return of(fallback());
    return throwError(() => err);
  }));
}

// The ONLY place that talks to the .NET API. Keys never reach the browser.
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  // Builder answers -> the request body the API expects (no personal details here).
  private trip(a: Answers, destinationId: string | null) {
    return {
      who: a.who, people: a.people, kids: a.kids, styles: a.styles, destMode: a.destMode,
      destinationId, days: a.days, budget: a.budget, pace: a.pace, startDate: a.startDate
    };
  }

  places(q: string): Observable<Place[]> {
    return this.http.get<Place[]>('/api/destinations', { params: { q } }).pipe(withCatalogue<Place[]>(() => cataloguePlaces(q), 12_000));
  }

  suggest(a: Answers, seen: string[]): Observable<SuggestionsResult> {
    return this.http.post<SuggestionsResult>('/api/suggestions', { ...this.trip(a, a.placeId), seen }).pipe(withCatalogue(() => catalogueSuggestions(a, seen)));
  }

  itinerary(a: Answers, destinationId: string): Observable<Itinerary> {
    return this.http.post<Itinerary>('/api/itineraries', this.trip(a, destinationId)).pipe(withCatalogue(() => catalogueItinerary(a, destinationId)));
  }

  swap(body: { destinationId: string; styles: string[]; pace: string; slot: string; current: string; people: number; maxCost: number | null }): Observable<ActivityOption[]> {
    return this.http.post<ActivityOption[]>('/api/swap', body);
  }

  enquire(body: { name: string; email: string; notes: string; consent: boolean; itinerary: string | null }) {
    return this.http.post<{ ok: boolean; delivery?: 'emailed' | 'saved' }>('/api/enquiries', body);
  }

  // Turns any HTTP failure into a sentence a traveller can act on.
  static message(err: unknown): string {
    const e = err as HttpErrorResponse;
    return e?.error?.error ?? 'Something went wrong on our side. Please try again in a moment.';
  }
}
