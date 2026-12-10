import { Component, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { HowItWorks } from './how-it-works';
import { EnquiryService } from '../enquiry/enquiry';

// Floating pill navigation. "Contact" opens the enquiry modal.
@Component({
  selector: 'app-header',
  template: `
    <header class="pill no-print">
      <a class="brand" href="#top" aria-label="Rove, back to top"><span class="mark" aria-hidden="true"></span><span class="word">ROVE.</span></a>
      <nav aria-label="Main">
        <button type="button" aria-haspopup="dialog" (click)="openGuide()">How it works</button>
        <a href="#destinations">Destinations</a>
        <button type="button" (click)="enquiry.open()">Contact</button>
      </nav>
    </header>`,
  styleUrl: './header.scss'
})
export class Header {
  private dialog = inject(MatDialog);
  openGuide() {
    this.dialog.open(HowItWorks, { width: '520px', maxWidth: 'calc(100vw - 24px)' });
  }
  enquiry = inject(EnquiryService);
}
