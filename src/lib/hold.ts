import { on } from 'svelte/events'

export const HOLD = 350 // ms of pressing that count as a long press (everywhere in the app)
const STILL = 10 // px the finger may drift: past that it's a slide or a scroll, not a long press

// a long press on an element calls onhold (and the click that follows then does nothing);
// the finger has to stay put: sliding away cancels it
export function hold(onhold: () => void) {
  return (element: HTMLElement) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let held = false
    let start = { x: 0, y: 0 }
    const off = [
      on(element, 'pointerdown', (event) => {
        held = false
        start = { x: event.clientX, y: event.clientY }
        timer = setTimeout(() => {
          held = true
          onhold()
        }, HOLD)
      }),
      on(element, 'pointermove', (event) => {
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > STILL) clearTimeout(timer)
      }),
      on(element, 'pointerup', () => clearTimeout(timer)),
      on(element, 'pointerleave', () => clearTimeout(timer)),
      on(element, 'pointercancel', () => clearTimeout(timer)),
      on(element, 'contextmenu', (event) => event.preventDefault()),
      on(element, 'click', (event) => held && event.stopImmediatePropagation(), { capture: true })
    ]
    return () => {
      clearTimeout(timer)
      off.forEach((stop) => stop())
    }
  }
}
