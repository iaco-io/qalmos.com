import { EDGE, DISTANCE } from './swipe.ts';

// three panels side by side (previous, current, next) that follow the finger
// and slide into place; onChange(1) / onChange(-1) runs once a slide finishes;
// with edgeOnly, a drag must start at the left or right edge of the screen
export class Carousel {
  offset = $state(0); // px the finger has dragged
  slide = $state(0); // -1 previous, 1 next, 0 back to current
  sliding = $state(false); // animating after release
  moving = $state(false); // dragging or sliding

  #onChange: (direction: -1 | 1) => void;
  #start: { x: number; y: number; dragging: boolean } | null = null;

  #edgeOnly: boolean;

  constructor(onChange: (direction: -1 | 1) => void, { edgeOnly = false } = {}) {
    this.#onChange = onChange;
    this.#edgeOnly = edgeOnly;
  }

  get translate() {
    return `calc(${(-1 - this.slide) * 100} / 3 * 1% + ${this.offset}px)`;
  }

  attach = (element: HTMLElement) => {
    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      const atEdge = x < EDGE || x > innerWidth - EDGE;
      this.#start = this.sliding || (this.#edgeOnly && !atEdge) ? null : { x, y, dragging: false };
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
      this.slide = Math.abs(this.offset) > DISTANCE ? (this.offset < 0 ? 1 : -1) : 0;
      if (this.slide === 0 && this.offset === 0) return void (this.moving = false);
      this.sliding = true;
      this.offset = 0;
    };

    element.addEventListener('touchstart', touchStart, { passive: true });
    element.addEventListener('touchmove', touchMove, { passive: true });
    element.addEventListener('touchend', touchEnd);
    element.addEventListener('touchcancel', touchEnd);
    return () => {
      element.removeEventListener('touchstart', touchStart);
      element.removeEventListener('touchmove', touchMove);
      element.removeEventListener('touchend', touchEnd);
      element.removeEventListener('touchcancel', touchEnd);
    };
  };

  // call from the track's transitionend
  settle = (event: TransitionEvent) => {
    if (event.target !== event.currentTarget || !this.sliding) return;
    if (this.slide) this.#onChange(this.slide as -1 | 1);
    this.sliding = false;
    this.moving = false;
    this.slide = 0;
  };
}
