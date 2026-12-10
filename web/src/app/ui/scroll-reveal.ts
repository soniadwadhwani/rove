import { Directive, ElementRef, OnDestroy, afterNextRender, inject } from '@angular/core';

@Directive({ selector: '[appScrollReveal]' })
export class ScrollReveal implements OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private frame = 0;
  private onScroll = () => { this.frame ||= requestAnimationFrame(() => { this.frame = 0; this.update(); }); };

  constructor() {
    afterNextRender(() => {
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.onScroll);
      this.update();
    });
  }

  private update() {
    const { top, height } = this.el.getBoundingClientRect();
    // The top edge enters first. Finish while the bottom edge is still on screen.
    const start = window.innerHeight * 0.8;
    const progress = Math.max(0, Math.min(1, (start - top) / (height * 0.84)));
    this.el.style.setProperty('--covered', ((1 - progress) * 100).toFixed(2) + '%');
  }

  ngOnDestroy() {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onScroll);
    cancelAnimationFrame(this.frame);
  }
}
