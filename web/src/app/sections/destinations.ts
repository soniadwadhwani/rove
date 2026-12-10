import { Component, inject } from '@angular/core';
import { coords } from '../core/format';
import { TripStore } from '../core/trip';
import { Icon } from '../ui/icon';
import { ScrollReveal } from '../ui/scroll-reveal';

// Three editorial places. Their photos come from the design file; "image" is just a path.
interface Feature {
  id: string; name: string; country: string; lat: number; lon: number; tags: string;
  eyebrow: string; title: string; text: string; cta: string; image: string; alt: string;
}
const FEATURES: Feature[] = [
  { id: 'ladakh', name: 'Ladakh', country: 'India', lat: 34.1526, lon: 77.5771, tags: 'Adventure · Nature',
    eyebrow: '01 / Begin with you', title: 'Tell us how you travel.',
    text: 'No long forms and no fixed packages. Begin with an instinct, quiet or energetic, familiar or far away, and we’ll listen for what matters.',
    cta: 'Start the conversation', image: 'img/ladakh.jpg', alt: 'A river winding through a wide, empty mountain valley at sunrise' },
  { id: 'kerala', name: 'Kerala', country: 'India', lat: 9.9312, lon: 76.2673, tags: 'Nature · Slow travel',
    eyebrow: '02 / Possibility, considered', title: 'Discover what fits.',
    text: 'ROVE connects your pace, interests and budget to a place with the right feeling, not simply the place everyone else is visiting.',
    cta: 'Explore Kerala', image: 'img/kerala.jpg', alt: 'A wooden boat on still backwaters beside palm trees, and a misty sunrise over the water' },
  { id: 'kyoto', name: 'Kyoto', country: 'Japan', lat: 35.0116, lon: 135.7681, tags: 'Culture · Food',
    eyebrow: '03 / Yours to refine', title: 'Make the journey yours.',
    text: 'Swap an activity, slow a day down, or follow a new idea. Your itinerary remains alive until it feels entirely your own.',
    cta: 'Explore Kyoto', image: 'img/kyoto.jpg', alt: 'A mossy stone path leading to a temple gate under autumn maples' }
];

@Component({
  selector: 'app-destinations',
  imports: [Icon, ScrollReveal],
  templateUrl: './destinations.html',
  styleUrl: './destinations.scss'
})
export class Destinations {
  private store = inject(TripStore);
  readonly features = FEATURES;
  readonly coords = coords;

  // "Start the conversation" begins fresh; the other cards pre-fill that place as the destination.
  choose(f: Feature, index: number) {
    if (index > 0) this.store.preselect(f.id, f.name);
    location.hash = 'journey';
  }
}
