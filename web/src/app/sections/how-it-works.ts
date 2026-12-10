import { Component } from '@angular/core';
import { MatDialogModule } from '@angular/material/dialog';
import { Icon } from '../ui/icon';

@Component({
  selector: 'app-how-it-works',
  imports: [MatDialogModule, Icon],
  template: `
    <h2 mat-dialog-title>How Rove works</h2>
    <button type="button" mat-dialog-close aria-label="Close guide"><app-icon name="close" /></button>
    <mat-dialog-content>
      <ol>
        <li><strong>Tell us about your trip</strong>
          <p>Share who’s going, what you enjoy, and how much you’d like to spend. You can skip anything you’re unsure about.</p></li>
        <li><strong>Find a place that fits</strong>
          <p>Compare destinations by their highlights and estimated cost, or pick a place you already have in mind.</p></li>
        <li><strong>Make the itinerary yours</strong>
          <p>Choose a destination to see a day-by-day plan. Swap activities, save the plan as a PDF, or send the team a booking enquiry.</p></li>
      </ol>
    </mat-dialog-content>`,
  styles: `
    :host { display: block; position: relative; }
    h2 { padding-right: 68px; }
    button { position: absolute; top: 12px; right: 12px; width: 44px; height: 44px; display: grid; place-items: center;
      border: 0; border-radius: 50%; background: transparent; color: var(--forest); cursor: pointer; }
    button:hover { background: var(--sage); }
    ol { margin: 0; padding-left: 1.5em; }
    li { padding-left: 6px; }
    li + li { margin-top: 18px; }
    strong, li::marker { color: var(--forest); font-weight: 700; }
    p { margin-top: 4px; }
  `
})
export class HowItWorks {}
