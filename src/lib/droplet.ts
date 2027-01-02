export function droplet(element: Element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const box = element.getBoundingClientRect()

  element.animate([{ scale: '1' }, { scale: '1.11' }, { scale: '1' }], {
    duration: 320,
    easing: 'ease-out'
  })

  // chips keep their color for a moment, then it fades away
  const style = getComputedStyle(element)
  const color = style.getPropertyValue('--chip-color').trim()
  if (color) {
    const tint = `color-mix(in srgb, ${color} 22%, ${style.getPropertyValue('--glass').trim()})`
    element.animate([{ backgroundColor: tint }, { backgroundColor: tint, offset: 0.35 }, {}], {
      duration: 1200,
      easing: 'ease-out'
    })
  }

  // the ring floats over the app (or the open dialog), outside any bar that clips; it's placed
  // relative to that container, both measured now, so a shifted page (the iPhone keyboard) can't
  // throw it away from the button
  const host = (element.closest('dialog') ?? element.closest('.app') ?? document.body) as HTMLElement
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
  const room = host.getBoundingClientRect()
  const ring = document.createElement('span')
  Object.assign(ring.style, {
    position: 'absolute',
    left: `${box.left - room.left - host.clientLeft + host.scrollLeft}px`,
    top: `${box.top - room.top - host.clientTop + host.scrollTop}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    borderRadius: getComputedStyle(element).borderRadius,
    outline: `2px solid ${style.getPropertyValue('--droplet').trim() || color || 'var(--accent)'}`, // its own color, otherwise mint
    pointerEvents: 'none',
    zIndex: '20'
  })
  host.append(ring)

  ring
    .animate(
      [
        { outlineOffset: '-2px', opacity: 0.9 },
        { outlineOffset: '16px', opacity: 0 }
      ],
      { duration: 600, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }
    )
    .finished.then(() => ring.remove())
}
