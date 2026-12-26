import { on } from 'svelte/events'

// the app's gestures share these: listen() bundles listeners into one cleanup (an attachment's return),
// and touchDrag() follows one finger: a touch that wanders past the slop in the wrong direction is let go
// (a scroll, or another gesture), so each gesture only sees its own

type Off = () => void

// one cleanup for many listeners (and timers, and anything else with a stop)
export const listen =
  (...offs: Off[]): Off =>
  () =>
    offs.forEach((off) => off())

export type Drag = {
  x: number // where the finger is
  y: number
  dx: number // how far it is from where it started
  dy: number
  event: TouchEvent
}

type Handlers = {
  start?: (touch: Touch, event: TouchEvent) => boolean | void // false: not this touch
  move?: (drag: Drag) => void
  end?: (drag: Drag) => void
  cancel?: () => void
}

const SLOP = 10 // px a finger may wander before its direction is judged
const STEEP = 1.5 // that many times more along the axis than across it

// one finger dragging on an element (touch events, passive: scrolling goes on as it is); with an axis,
// only drags along it count, decided once the finger is past the slop
export function touchDrag(
  element: HTMLElement,
  { start, move, end, cancel }: Handlers,
  { axis, slop = SLOP, steep = STEEP }: { axis?: 'x' | 'y'; slop?: number; steep?: number } = {}
) {
  let from: { x: number; y: number } | null = null
  let decided = false

  const drag = (touch: Touch, event: TouchEvent): Drag => {
    const [x, y] = [touch.clientX, touch.clientY]
    return { x, y, dx: x - from!.x, dy: y - from!.y, event }
  }

  return listen(
    on(
      element,
      'touchstart',
      (event) => {
        const touch = event.touches[0]
        // (a popup, though inside the element in the page, floats over it: its touches stay its own,
        // for what's in it, as its calendar, and not for what's behind)
        const popup = event.target instanceof Element ? event.target.closest('dialog') : null
        const inPopup = popup !== null && !popup.contains(element)
        from =
          !inPopup && event.touches.length === 1 && start?.(touch, event) !== false
            ? { x: touch.clientX, y: touch.clientY }
            : null
        decided = !axis
      },
      { passive: true }
    ),
    on(
      element,
      'touchmove',
      (event) => {
        if (!from) return
        const now = drag(event.touches[0], event)
        if (!decided) {
          if (Math.hypot(now.dx, now.dy) < slop) return
          const [along, across] = axis === 'x' ? [now.dx, now.dy] : [now.dy, now.dx]
          if (Math.abs(along) < steep * Math.abs(across)) return void (from = null)
          decided = true
        }
        move?.(now)
      },
      { passive: true }
    ),
    on(element, 'touchend', (event) => {
      if (from && decided) end?.(drag(event.changedTouches[0], event))
      from = null
    }),
    on(element, 'touchcancel', () => {
      if (from) cancel?.()
      from = null
    })
  )
}

// a second tap on the same thing soon after the first (dblclick isn't sent for taps everywhere)
export function doubleTap(gap = 350) {
  let last = { id: '', at: 0 }
  return (id: string) => {
    const now = performance.now()
    const twice = last.id === id && now - last.at < gap
    last = twice ? { id: '', at: 0 } : { id, at: now }
    return twice
  }
}
