export function droplet(element: Element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const box = element.getBoundingClientRect();
  const size = box.height;

  element.animate([{ scale: '1' }, { scale: '1.08' }, { scale: '1' }], {
    duration: 280,
    easing: 'ease-out'
  });

  const ring = document.createElement('span');
  Object.assign(ring.style, {
    position: 'fixed',
    left: `${box.left + box.width / 2 - size / 2}px`,
    top: `${box.top + box.height / 2 - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    border: '1.5px solid var(--accent)',
    borderRadius: '50%',
    pointerEvents: 'none',
    zIndex: '20'
  });
  document.body.append(ring);

  ring
    .animate(
      [
        { scale: '0.9', opacity: 0.6 },
        { scale: '1.7', opacity: 0 }
      ],
      { duration: 450, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }
    )
    .finished.then(() => ring.remove());
}
