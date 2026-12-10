import { Answers, Itinerary } from './models';

// Indian digit grouping: ₹1,25,000
export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

export const coords = (lat: number, lon: number) =>
  `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'} · ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;

// Total = stay/food/transport for the days kept + every activity left in the plan.
export const itineraryTotal = (it: Itinerary) =>
  it.dailyBase * it.days.length + it.days.reduce((sum, d) => sum + d.activities.reduce((s, a) => s + a.cost, 0), 0);

// ---- Dates: kept as ISO strings (yyyy-mm-dd) in state, Date objects only for the picker ----
export const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromIso = (s: string | null) => (s ? new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) : null);
export const addDays = (iso: string, n: number) => { const d = fromIso(iso)!; d.setDate(d.getDate() + n); return toIso(d); };
export const daysBetween = (a: string, b: string) => Math.round((fromIso(b)!.getTime() - fromIso(a)!.getTime()) / 86400000) + 1;

// Plain-text version of the plan, attached to booking enquiries.
export function itineraryText(it: Itinerary, a: Answers): string {
  const when = a.startDate && a.endDate ? `${a.startDate} to ${a.endDate}` : `Flexible, ${it.days.length} days`;
  const lines = [
    `ITINERARY (estimate only, not a confirmed booking)`,
    `Destination: ${it.name}, ${it.country}`,
    `Travellers: ${a.who}, ${a.people} people`,
    `When: ${when}`,
    `Budget: ${a.budget ? inr(a.budget) : 'No limit'}   Estimated total: ${inr(itineraryTotal(it))}`,
    ''
  ];
  for (const d of it.days) {
    lines.push(`Day ${d.day}: ${d.title}`);
    d.activities.forEach(x => lines.push(`  - ${x.slot}: ${x.title} (about ${inr(x.cost)})`));
  }
  return lines.join('\n');
}

export const dateLabel = (iso: string) =>
  fromIso(iso)!.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
