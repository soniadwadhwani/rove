import { Component, inject } from '@angular/core';
import { EnquiryService } from '../enquiry/enquiry';

// Dark "personal touch" band, plus the full emblem. "Let's talk" opens the Contact modal.
@Component({
  selector: 'app-cta',
  template: `
    <section class="cta no-print" id="contact">
      <img class="emblem" src="logo-dark.svg" alt="Rove emblem: a bridge over water beneath a sun" width="150" />
      <p class="label kicker">A more personal way to travel</p>
      <h2>Some journeys deserve<br />a personal touch.</h2>
      <p class="text">If you have somewhere in mind, or simply want to explore what’s possible, we’d love to hear from you.</p>
      <button type="button" class="btn-pale" (click)="enquiry.open()">Let’s talk</button>
    </section>`,
  styles: `
    .cta { background: radial-gradient(ellipse at 50% 100%, #2d4a3b 0%, var(--ink) 62%); color: var(--ivory); text-align: center; padding: 96px 24px 112px; display: flex; flex-direction: column; align-items: center; }
    .emblem { opacity: 0.9; margin-bottom: 32px; }
    .kicker { color: #a9c3ab; margin-bottom: 20px; }
    h2 { font-size: clamp(34px, 4.4vw, 52px); line-height: 1.1; }
    .text { max-width: 460px; margin: 20px 0 36px; color: #cdd8cb; }`
})
export class Cta { enquiry = inject(EnquiryService); }
