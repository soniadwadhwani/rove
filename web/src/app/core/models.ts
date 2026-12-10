// All shared types and option lists live here, so every component reads from one source.

export type Who = 'Solo' | 'Couple' | 'Family' | 'Friends' | 'Group';
export type DestMode = 'india' | 'abroad' | 'specific' | 'surprise';
export type Pace = 'Relaxed' | 'Balanced' | 'Packed';

// The traveller's answers. Every field has a default, so every step can be skipped.
export interface Answers {
  who: Who;
  people: number;
  kids: number;
  styles: string[];
  destMode: DestMode;
  placeId: string | null;
  placeName: string | null;
  startDate: string | null; // ISO yyyy-mm-dd
  endDate: string | null;
  days: number;
  budget: number | null; // total INR, null = no limit
  pace: Pace;
}

export const DEFAULTS: Answers = {
  who: 'Solo', people: 1, kids: 0, styles: [], destMode: 'surprise', placeId: null, placeName: null,
  startDate: null, endDate: null, days: 5, budget: null, pace: 'Balanced'
};

// ---- Builder steps: the last one (index 7) is the result ----
export interface Step { label: string; title: string; hint: string; fields: (keyof Answers)[]; }
export const STEPS: Step[] = [
  { label: 'Travellers', title: "Who's travelling?", hint: 'Choose the closest fit. You can fine-tune the group below.', fields: ['who', 'people', 'kids'] },
  { label: 'Travel style', title: 'What kind of trip?', hint: 'Pick as many as you like. Leave it blank for a balanced mix.', fields: ['styles'] },
  { label: 'Destination', title: 'Where do you want to go?', hint: 'A direction is enough. We will suggest places that fit.', fields: ['destMode', 'placeId', 'placeName'] },
  { label: 'Dates', title: 'When are you thinking?', hint: 'Pick exact dates, or stay flexible.', fields: ['startDate', 'endDate'] },
  { label: 'Duration', title: 'How many days?', hint: 'Between 1 and 30 days.', fields: ['days', 'startDate', 'endDate'] },
  { label: 'Budget', title: "What's your budget?", hint: 'An approximate total for the whole trip, in rupees. We will stay within it.', fields: ['budget'] },
  { label: 'Pace', title: 'How full should the days be?', hint: 'You can change any day later.', fields: ['pace'] },
  { label: 'Your itinerary', title: 'Your itinerary', hint: '', fields: [] }
];
export const LAST_STEP = STEPS.length - 1;

export interface Option<T = string> { value: T; label: string; icon: string; hint?: string; }
export const WHO_OPTIONS: Option<Who>[] = ['Solo', 'Couple', 'Family', 'Friends', 'Group'].map(v => ({ value: v as Who, label: v, icon: 'user' }));
export const STYLES = ['Adventure', 'Nature', 'Culture', 'Food', 'Beaches', 'Nightlife', 'Wellness', 'Slow travel'];
export const DEST_OPTIONS: Option<DestMode>[] = [
  { value: 'india', label: 'Within India', icon: 'pin' },
  { value: 'abroad', label: 'Outside India', icon: 'compass' },
  { value: 'specific', label: 'A specific place', icon: 'search' },
  { value: 'surprise', label: 'Surprise me', icon: 'spark' }
];
export const PACE_OPTIONS: Option<Pace>[] = [
  { value: 'Relaxed', label: 'Relaxed', icon: 'clock', hint: 'Two activities a day, plenty of room' },
  { value: 'Balanced', label: 'Balanced', icon: 'clock', hint: 'Three activities a day' },
  { value: 'Packed', label: 'Packed', icon: 'clock', hint: 'Four activities, see as much as possible' }
];
export const BUDGET = { min: 10000, max: 500000, step: 5000 };

// ---- API shapes (match the .NET records) ----
export interface Place { id: string; name: string; country: string; }
export interface Suggestion {
  id: string; name: string; country: string; lat: number; lon: number; tags: string[];
  image: string | null; pitch: string; highlights: string[]; estimate: number;
}
export interface SuggestionsResult { suggestions: Suggestion[]; minBudget: number | null; maxDays: number | null; }
export interface Activity { slot: string; title: string; description: string; cost: number; }
export interface DayPlan { day: number; title: string; activities: Activity[]; }
export interface Itinerary {
  destinationId: string; name: string; country: string; lat: number; lon: number;
  summary: string; dailyBase: number; days: DayPlan[]; aiGenerated: boolean;
}
export interface ActivityOption { title: string; description: string; cost: number; }

export interface HistoryEntry {
  key: string; savedAt: number; answers: Answers;
  suggestions: SuggestionsResult | null; itinerary: Itinerary | null;
}
