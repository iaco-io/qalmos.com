import { flushSync } from 'svelte';
import { on } from 'svelte/events';

const SLOP = 12; // px a finger may wander before a drag is decided
const STEEP = 1.5; // a drag must be this many times more sideways than vertical

// three panels side by side (previous, current, next) that follow the finger
// and slide into place; onChange(1) / onChange(-1) runs as soon as the finger lifts,
// so everything else reacts at once while the panels finish sliding;
// canStart decides which touches may start a drag (by default, all of them);
// distance is how far (px, or a fraction of the width) a drag must go to change panel
export class Carousel {
  offset = $state(0); // px the finger has dragged
  sliding = $state(false); // animating after release
  moving = $state(false); // dragging or sliding

  #onChange: (direction: -1 | 1) => void;
  #start: { x: number; y: number; dragging: boolean } | null = null;

  #canStart: (event: TouchEvent) => boolean;
  #distance: number;

  constructor(
    onChange: (direction: -1 | 1) => void,
    { canStart = (_event: TouchEvent): boolean => true, distance = 48 } = {},
  ) {
    this.#onChange = onChange;
    this.#canStart = canStart;
    this.#distance = distance;
  }

  get translate() {
    return `calc(-100% / 3 + ${this.offset}px)`;
  }

  attach = (element: HTMLElement) => {
    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      this.#start = this.sliding || !this.#canStart(event) ? null : { x, y, dragging: false };
    };

    const touchMove = (event: TouchEvent) => {
      const start = this.#start;
      if (!start) return;
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!start.dragging) {
        if (Math.hypot(dx, dy) < SLOP) return;
        if (Math.abs(dx) < STEEP * Math.abs(dy)) return void (this.#start = null);
        start.dragging = true;
        this.moving = true;
      }
      this.offset = dx;
    };

    const touchEnd = () => {
      const dragged = this.#start?.dragging;
      this.#start = null;
      if (!dragged) return;
      if (this.offset === 0) return void (this.moving = false);
      const distance = this.#distance < 1 ? this.#distance * element.clientWidth : this.#distance;
      if (Math.abs(this.offset) > distance) {
        // change now: the new current panel is the neighbour the finger dragged in,
        // so jump the track by one panel to keep it exactly where it is on screen
        const direction = this.offset < 0 ? 1 : -1;
        flushSync(() => {
          this.#onChange(direction);
          this.offset += direction * element.clientWidth;
        });
      }
      // put the track exactly where the finger left it before animating, so the slide
      // always runs (a quick flick may lift before the last move was ever drawn)
      flushSync();
      element.offsetWidth;
      this.sliding = true;
      this.offset = 0;
    };

    const off = [
      on(element, 'touchstart', touchStart, { passive: true }),
      on(element, 'touchmove', touchMove, { passive: true }),
      on(element, 'touchend', touchEnd),
      on(element, 'touchcancel', touchEnd),
    ];
    return () => off.forEach((remove) => remove());
  };

  // forget the current touch, so another gesture can take over
  cancel = () => {
    this.#start = null;
  };

  // call from the track's transitionend
  settle = (event: TransitionEvent) => {
    if (event.target !== event.currentTarget || !this.sliding) return;
    this.sliding = false;
    this.moving = false;
  };
}
