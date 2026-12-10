import { Component } from '@angular/core';
import { Builder } from './builder/builder';
import { Cta } from './sections/cta';
import { Destinations } from './sections/destinations';
import { Footer } from './sections/footer';
import { Header } from './sections/header';
import { Hero } from './sections/hero';

// The whole site is one page. The builder is lazy-loaded with @defer so the first screen loads fast.
@Component({
  selector: 'app-root',
  imports: [Header, Hero, Builder, Destinations, Cta, Footer],
  template: `
    <app-header />
    <main>
      <app-hero />
      @defer (on viewport; prefetch on idle) {
        <app-builder />
      } @placeholder {
        <section class="builder-placeholder" id="journey" aria-hidden="true"></section>
      }
      <app-destinations />
      <app-cta />
    </main>
    <app-footer />`,
  styles: `.builder-placeholder { min-height: 900px; }`
})
export class App {}
