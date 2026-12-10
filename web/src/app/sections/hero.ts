import { Component } from '@angular/core';
import { Icon } from '../ui/icon';

@Component({
  selector: 'app-hero',
  imports: [Icon],
  template: `
    <section class="hero" id="top">
      <img class="photo" src="img/hero.jpg" alt="Limestone cliffs rising from turquoise water at sunset" fetchpriority="high" />
      <div class="shade"></div>
      <div class="rove-container content">
        <p class="label eyebrow"><span class="rule"></span>Intelligent exploration · 2026</p>
        <h1>Your exploration<br /><em>begins with</em><br />a question.</h1>
        <div class="actions">
          <a class="btn-pale" href="#journey">Begin your journey <app-icon name="arrow" /></a>
          <a class="discover" href="#destinations"><span class="ring"><app-icon name="compass" [size]="16" /></span>Discover the Rove experience</a>
        </div>
      </div>
    </section>`,
  styleUrl: './hero.scss'
})
export class Hero {}
