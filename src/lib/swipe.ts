export const EDGE = 24; // px from the screen edges reserved for edge swipes
export const DISTANCE = 48; // px a finger must travel sideways to count as a swipe

// calls onSwipe(1) when swiped to the left (next) and onSwipe(-1) when swiped to the right (previous)
export function swipe(onSwipe: (direction: -1 | 1) => void) {
  return (element: HTMLElement) => {
    let start: { x: number; y: number } | null = null;

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      start = x < EDGE || x > innerWidth - EDGE ? null : { x, y };
    };

    const touchEnd = (event: TouchEvent) => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      start = null;
      if (Math.abs(dx) > DISTANCE && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    };

    element.addEventListener('touchstart', touchStart, { passive: true });
    element.addEventListener('touchend', touchEnd);
    return () => {
      element.removeEventListener('touchstart', touchStart);
      element.removeEventListener('touchend', touchEnd);
    };
  };
}
