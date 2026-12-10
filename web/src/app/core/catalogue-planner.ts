import destinations from '../../../../api/Data/destinations.json';
import { Answers, Itinerary, SuggestionsResult } from './models';

const walks: Record<string, string[]> = {
  Adventure: ['Explore a walking trail', 'Take a scenic hike'],
  Nature: ['Walk at sunrise', 'Find a quiet viewpoint'],
  Culture: ['Explore the historic quarter', 'Take a self-guided architecture walk'],
  Food: ['Explore the local food market', 'Look around the produce stalls'],
  Beaches: ['Walk along the coast', 'Watch the waves at sunset'],
  Nightlife: ['Explore the evening market', 'Walk through the entertainment district'],
  Wellness: ['Stretch in a quiet spot', 'Take a mindful morning walk'],
  'Slow travel': ['Explore a neighbourhood on foot', 'Spend time people-watching']
};

export function cataloguePlaces(query: string) {
  return destinations.filter(d => (d.name + ' ' + d.country).toLowerCase().includes(query.toLowerCase())).slice(0, 6);
}

function activities(d: typeof destinations[number], styles: string[]) {
  const preferred = d.tags.filter(tag => styles.includes(tag));
  return [...new Set([...preferred, ...d.tags])].flatMap(tag => walks[tag] ?? []).concat(
    'Photograph the local streets', 'Find a spot to watch the sunset', 'Browse a neighbourhood market'
  );
}

export function catalogueSuggestions(a: Answers, seen: string[] = []): SuggestionsResult {
  const pool = destinations.filter(d => {
    if (a.destMode === 'specific') return d.id === a.placeId;
    if (a.destMode === 'india') return d.region === 'India';
    if (a.destMode === 'abroad') return d.region === 'International';
    return true;
  });
  if (!pool.length) throw { error: { error: 'Please choose a place from the list.' } };
  const groupDays = a.days * a.people;
  const score = (tags: string[]) => tags.filter(t => a.styles.includes(t)).length;
  const suggestions = pool.filter(d => a.budget === null || d.dailyBase * groupDays <= a.budget)
    .map(d => ({ d, match: score(d.tags), seen: seen.lastIndexOf(d.id), variety: Math.random() + (d.pitch ? 0.8 : 0) }))
    .sort((x, y) => Number(y.match > 0) - Number(x.match > 0) || x.seen - y.seen || y.match - x.match || y.variety - x.variety)
    .slice(0, 4).map(({ d }) => ({
      ...d, highlights: activities(d, a.styles).slice(0, 3),
      pitch: d.pitch ?? 'Explore ' + d.name + ' through ' + d.tags.slice(0, 2).join(' and ').toLowerCase() + '.',
      estimate: Math.min(a.budget ?? Infinity, groupDays * (d.dailyBase + d.dailyActivity))
    }));
  const cheapest = Math.min(...pool.map(d => d.dailyBase)) * a.people;
  return { suggestions, minBudget: suggestions.length ? null : cheapest * a.days,
    maxDays: suggestions.length ? null : Math.floor((a.budget ?? 0) / cheapest) };
}

export function catalogueItinerary(a: Answers, id: string): Itinerary {
  const d = destinations.find(place => place.id === id);
  if (!d) throw { error: { error: 'Please choose a place from the list.' } };
  const dailyBase = d.dailyBase * a.people;
  if (a.budget !== null && dailyBase * a.days > a.budget)
    throw { error: { error: 'That budget is too low for this trip.' } };
  const slots = a.pace === 'Relaxed' ? ['Morning', 'Evening'] : a.pace === 'Packed'
    ? ['Early morning', 'Late morning', 'Afternoon', 'Evening'] : ['Morning', 'Afternoon', 'Evening'];
  const options = activities(d, a.styles);
  return { destinationId: id, name: d.name, country: d.country, lat: d.lat, lon: d.lon, dailyBase,
    aiGenerated: false, summary: 'A self-guided trip to ' + d.name + ' from the Rove destination guide.',
    days: Array.from({ length: a.days }, (_, i) => ({
      day: i + 1, title: 'Day ' + (i + 1) + ' in ' + d.name,
      activities: slots.map((slot, j) => ({ slot, title: options[(i * slots.length + j) % options.length],
        description: 'Explore ' + d.name + ' at your own pace.', cost: 0 }))
    }))
  };
}
