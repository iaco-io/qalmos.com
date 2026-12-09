import { flushSync } from 'svelte';
import { on } from 'svelte/events';

const DISTANCE = 48; // px a finger must travel sideways to count as a swipe

// three panels side by side (previous, current, next) that follow the finger
// and slide into place; onChange(1) / onChange(-1) runs as soon as the finger lifts,
// so everything else reacts at once while the panels finish sliding;
// canStart decides which touches may start a drag (by default, all of them)
export class Carousel {
  offset = $state(0); // px the finger has dragged
  sliding = $state(false); // animating after release
  moving = $state(false); // dragging or sliding

  #onChange: (direction: -1 | 1) => void;
  #start: { x: number; y: number; dragging: boolean } | null = null;

  #canStart: (event: TouchEvent) => boolean;

  constructor(
    onChange: (direction: -1 | 1) => void,
    { canStart = (_event: TouchEvent): boolean => true } = {},
  ) {
    this.#onChange = onChange;
    this.#canStart = canStart;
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
        if (Math.abs(dx) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) return void (this.#start = null);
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
      if (Math.abs(this.offset) > DISTANCE) {
        // change now: the new current panel is the neighbour the finger dragged in,
        // so jump the track by one panel to keep it exactly where it is on screen
        const direction = this.offset < 0 ? 1 : -1;
        flushSync(() => {
          this.#onChange(direction);
          this.offset += direction * element.clientWidth;
        });
        element.offsetWidth; // apply the jump before animating
      }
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
