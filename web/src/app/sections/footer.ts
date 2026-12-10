import { Component, inject } from '@angular/core';
import { EnquiryService } from '../enquiry/enquiry';

@Component({
  selector: 'app-footer',
  template: `
    <footer class="no-print">
      <div class="rove-container grid">
        <div class="about">
          <p class="brand"><span class="mark" aria-hidden="true"></span>ROVE.</p>
          <p class="blurb">A personal travel companion for journeys shaped by curiosity.</p>
        </div>
        <nav aria-label="Footer">
          <p class="label head">Explore</p>
          <a href="#journey">How it works</a>
          <a href="#destinations">Destinations</a>
          <button type="button" (click)="enquiry.open()">Contact us</button>
        </nav>
        <div>
          <p class="label head">Contact</p>
          <p class="small">Questions about a trip? Send us an enquiry.</p>
          <p class="small">India · By appointment</p>
        </div>
      </div>
      <p class="rove-container legal">Itineraries are estimates and enquiries only. Nothing on this site is a confirmed booking.</p>
    </footer>`,
  styles: `
    footer { background: var(--ink); color: var(--ivory); padding: 72px 0 32px; }
    .grid { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 48px; }
    .brand { display: flex; align-items: center; gap: 14px; font: 700 15px/1 var(--font-body); letter-spacing: 0.32em; margin-bottom: 16px; }
    .mark { width: 40px; height: 40px; border-radius: 50%; background: url('/logo-dark.svg') -35px -21px / 109px auto no-repeat; }
    .blurb, .small { color: #b9c6b8; max-width: 280px; font-size: 14px; line-height: 22px; }
    .head { color: #8fb094; margin-bottom: 16px; }
    nav { display: flex; flex-direction: column; align-items: flex-start; }
    nav a, nav button { background: none; border: 0; padding: 6px 0; min-height: 36px; color: var(--ivory); font: 500 15px/1 var(--font-body); text-decoration: none; cursor: pointer; &:hover { color: var(--sage); } }
    .legal { margin-top: 56px; padding-top: 24px; border-top: 1px solid rgba(245, 241, 231, 0.14); color: #93a393; font-size: 13px; }
    @media (max-width: 767px) { .grid { grid-template-columns: 1fr; gap: 32px; } }`
})
export class Footer { enquiry = inject(EnquiryService); }
