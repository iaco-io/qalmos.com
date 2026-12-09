import { flushSync } from 'svelte';
import { on } from 'svelte/events';

// temporary: with ?debug in the address, the trackpad handling reports what it sees
export const debug = $state({ on: false, lines: [] as string[] });
if (typeof location !== 'undefined' && location.search.includes('debug')) {
  debug.on = true;
  addEventListener(
    'wheel',
    (event) => {
      const target = event.target as Element;
      log(`wheel at window: dx ${Math.round(event.deltaX)} dy ${Math.round(event.deltaY)} on ${target.tagName?.toLowerCase()}.${target.className}${target.isConnected ? '' : ' (removed!)'}`);
    },
    { capture: true, passive: true }
  );
}
function log(line: string) {
  if (!debug.on) return;
  debug.lines = [`${new Date().toISOString().slice(17, 23)} ${line}`, ...debug.lines].slice(0, 14);
}

const SLOP = 12; // px a finger may wander before a drag is decided
const STEEP = 1.5; // a drag must be this many times more sideways than vertical

// three panels side by side (previous, current, next) that follow the finger
// and slide into place; onChange(1) / onChange(-1) runs as soon as the finger lifts,
// so everything else reacts at once while the panels finish sliding;
// canStart decides which touches may start a drag (by default, all of them);
// distance is how far (px) a drag must go to change panel
export class Carousel {
  offset = $state(0); // px the finger has dragged
  sliding = $state(false); // animating after release
  moving = $state(false); // dragging or sliding

  #onChange: (direction: -1 | 1) => void;
  #start: { x: number; y: number; dragging: boolean } | null = null;

  #canStart: (event: Event) => boolean;
  #distance: number;

  constructor(
    onChange: (direction: -1 | 1) => void,
    { canStart = (_event: Event): boolean => true, distance = 48 } = {},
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
      if (dragged) release();
    };

    // lets go of the panels: on to the neighbour past the distance, otherwise back
    const release = () => {
      if (this.offset === 0) return void (this.moving = false);
      if (Math.abs(this.offset) > this.#distance) {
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

    // trackpad (two fingers sideways) or shift + wheel: the panels follow, and once past
    // the distance they slide on; further events of the same gesture (its inertia) wait
    let quiet: ReturnType<typeof setTimeout> | undefined;
    let spent = false;
    let last = 0; // the previous event's sideways delta
    // after the fingers lift, the trackpad's momentum keeps sending ever smaller deltas
    // for seconds; a new swipe shows up as a sudden jump in size, or a turn the other way
    const isNewSwipe = (dx: number) =>
      (Math.abs(dx) > Math.abs(last) * 2 && Math.abs(dx) > 8) || (Math.sign(dx) === -Math.sign(last) && Math.abs(dx) > 4);
    const wheel = (event: WheelEvent) => {
      // judged by what is under the pointer now, not by the event's target: after a slide
      // that element may have been replaced, and the browser keeps sending the gesture to
      // the old, removed one until the mouse moves
      if (!element.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
      log(`${element.className.split(' ')[0]}: spent ${spent} sliding ${this.sliding} moving ${this.moving} offset ${Math.round(this.offset)}`);
      const dx = event.deltaX || (event.shiftKey ? event.deltaY : 0);
      if (Math.abs(dx) <= Math.abs(event.shiftKey ? 0 : event.deltaY)) return;
      event.preventDefault(); // also keeps the browser from going back or forward
      if (spent && !this.sliding && isNewSwipe(dx)) spent = false;
      last = dx;
      clearTimeout(quiet);
      quiet = setTimeout(() => {
        spent = false;
        last = 0;
        if (this.moving && !this.sliding) release();
      }, 200);
      if (spent || this.sliding || !this.#canStart(event)) return;
      this.moving = true;
      this.offset -= dx;
      if (Math.abs(this.offset) > this.#distance) {
        spent = true;
        release();
      }
    };

    const off = [
      on(document, 'wheel', wheel, { passive: false }),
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
    if (event.target === event.currentTarget) log('settled');
    if (event.target !== event.currentTarget || !this.sliding) return;
    this.sliding = false;
    this.moving = false;
  };
}
