export function droplet(element: Element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  element.animate([{ scale: '1' }, { scale: '1.11' }, { scale: '1' }], {
    duration: 320,
    easing: 'ease-out'
  });

  // chips keep their color for a moment, then it fades away
  const style = getComputedStyle(element);
  const color = style.getPropertyValue('--chip-color').trim();
  if (color) {
    const tint = `color-mix(in srgb, ${color} 22%, ${style.getPropertyValue('--glass').trim()})`;
    element.animate(
      [{ backgroundColor: tint }, { backgroundColor: tint, offset: 0.35 }, {}],
      { duration: 1200, easing: 'ease-out' }
    );
  }

  // the ring lives inside the element, so it can't land elsewhere (on iPhone, the keyboard shifts
  // the page's coordinates, and a ring placed by them would show up far from the button)
  const ring = document.createElement('span');
  Object.assign(ring.style, {
    position: 'absolute',
    inset: '0',
    borderRadius: 'inherit',
    outline: `2px solid ${color || 'var(--accent)'}`, // the chip's own color, otherwise mint
    pointerEvents: 'none',
    zIndex: '20'
  });
  if (getComputedStyle(element).position === 'static') (element as HTMLElement).style.position = 'relative';
  element.append(ring);

  ring
    .animate(
      [
        { outlineOffset: '-2px', opacity: 0.9 },
        { outlineOffset: '16px', opacity: 0 }
      ],
      { duration: 600, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }
    )
    .finished.then(() => ring.remove());
}
