import { Injectable, signal } from '@angular/core';
import { Answers, HistoryEntry } from './models';

const KEY = 'rove.history.v1';
const MAX = 8;

// Search history kept ONLY in this browser's localStorage (nothing is sent to a server).
@Injectable({ providedIn: 'root' })
export class HistoryService {
  readonly entries = signal<HistoryEntry[]>(this.load());

  // Same answers = same key, so re-running a search finds the old result.
  static keyOf(a: Answers) { return JSON.stringify(a); }

  get(a: Answers) { return this.entries().find(e => e.key === HistoryService.keyOf(a)) ?? null; }

  save(entry: HistoryEntry) {
    // Newest first, no duplicates, capped so storage stays small.
    const rest = this.entries().filter(e => e.key !== entry.key);
    this.entries.set([entry, ...rest].slice(0, MAX));
    this.persist();
  }

  clear() { this.entries.set([]); this.persist(); }

  private load(): HistoryEntry[] {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
  }

  private persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.entries())); } catch { /* storage full or blocked: history is optional */ }
  }
}
