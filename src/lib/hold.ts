import { on } from 'svelte/events';

const HOLD = 350; // ms of pressing that count as a long press

// a long press on an element calls onhold (and the click that follows then does nothing)
export function hold(onhold: () => void) {
  return (element: HTMLElement) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let held = false;
    const off = [
      on(element, 'pointerdown', () => {
        held = false;
        timer = setTimeout(() => {
          held = true;
          onhold();
        }, HOLD);
      }),
      on(element, 'pointerup', () => clearTimeout(timer)),
      on(element, 'pointerleave', () => clearTimeout(timer)),
      on(element, 'pointercancel', () => clearTimeout(timer)),
      on(element, 'contextmenu', (event) => event.preventDefault()),
      on(element, 'click', (event) => held && event.stopImmediatePropagation(), { capture: true })
    ];
    return () => {
      clearTimeout(timer);
      off.forEach((stop) => stop());
    };
  };
}
