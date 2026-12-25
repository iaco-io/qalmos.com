import { flushSync } from 'svelte'
import { on } from 'svelte/events'
import { listen, touchDrag } from './gestures.ts'

const SLOP = 12 // px a finger may wander before a drag is decided
const STEEP = 1.5 // a drag must be this many times more sideways than vertical
const FLICK = { time: 300, distance: 20 } // ms, px: a quick, short drag changes panel too

// three panels side by side (previous, current, next) that follow the finger
// and slide into place; onChange(1) / onChange(-1) runs as soon as the finger lifts,
// so everything else reacts at once while the panels finish sliding;
// canStart decides which touches may start a drag (by default, all of them);
// distance is how far (px) a drag must go to change panel
export class Carousel {
  offset = $state(0) // px the finger has dragged
  sliding = $state(false) // animating after release
  moving = $state(false) // dragging or sliding

  #onChange: (direction: -1 | 1) => void
  #dropped = false // the current touch was handed to another gesture

  #canStart: (event: Event) => boolean
  #distance: number

  constructor(
    onChange: (direction: -1 | 1) => void,
    { canStart = (_event: Event): boolean => true, distance = 48 } = {}
  ) {
    this.#onChange = onChange
    this.#canStart = canStart
    this.#distance = distance
  }

  get translate() {
    return `calc(-100% / 3 + ${this.offset}px)`
  }

  attach = (element: HTMLElement) => {
    // a finger, sideways: the panels follow it
    const touches = touchDrag(
      element,
      {
        start: (_touch, event) => {
          this.#dropped = false
          if (!this.#canStart(event)) return false
          // still sliding from the last swipe: it's done at once (the panel already changed),
          // so swipe after swipe goes month after month
          if (this.sliding) flushSync(() => ((this.sliding = false), (this.moving = false), (this.offset = 0)))
          clearTimeout(stuck)
          began = performance.now()
          return true
        },
        move: ({ dx }) => {
          if (this.#dropped) return
          this.moving = true
          this.offset = dx
        },
        end: () => this.moving && !this.#dropped && release(true),
        cancel: () => this.moving && release()
      },
      { axis: 'x', slop: SLOP, steep: STEEP }
    )

    // one panel's width (the element's, less any room it keeps at its sides)
    const width = () => {
      const style = getComputedStyle(element)
      return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    }

    // lets go of the panels: on to the neighbour past the distance (or after a flick), otherwise back
    let began = 0 // when the finger came down
    const release = (flick = false) => {
      if (this.offset === 0) return void (this.moving = false)
      const flicked = flick && performance.now() - began < FLICK.time && Math.abs(this.offset) > FLICK.distance
      if (Math.abs(this.offset) > this.#distance || flicked) {
        // change now: the new current panel is the neighbour the finger dragged in,
        // so jump the track by one panel to keep it exactly where it is on screen
        const direction = this.offset < 0 ? 1 : -1
        flushSync(() => {
          this.#onChange(direction)
          this.offset += direction * width()
        })
      }
      // put the track exactly where the finger left it before animating, so the slide
      // always runs (a quick flick may lift before the last move was ever drawn)
      flushSync()
      element.offsetWidth
      this.sliding = true
      this.offset = 0
      // (should its slide never end, as when there was nothing left to slide, it ends anyway)
      clearTimeout(stuck)
      stuck = setTimeout(() => ((this.sliding = false), (this.moving = false)), 500)
    }
    let stuck: ReturnType<typeof setTimeout> | undefined

    // trackpad (two fingers sideways) or shift + wheel: the panels follow, and once past
    // the distance they slide on; further events of the same gesture (its inertia) wait
    let quiet: ReturnType<typeof setTimeout> | undefined
    let spent = false
    let last = 0 // the previous event's sideways delta
    // after the fingers lift, the trackpad's momentum keeps sending ever smaller deltas
    // for seconds; a new swipe shows up as a sudden jump in size, or a turn the other way
    const isNewSwipe = (dx: number) =>
      (Math.abs(dx) > Math.abs(last) * 2 && Math.abs(dx) > 8) ||
      (Math.sign(dx) === -Math.sign(last) && Math.abs(dx) > 4)
    const wheel = (event: WheelEvent) => {
      // judged by what is under the pointer now, not by the event's target: after a slide
      // that element may have been replaced, and the browser keeps sending the gesture to
      // the old, removed one until the mouse moves
      if (!element.contains(document.elementFromPoint(event.clientX, event.clientY))) return
      const dx = event.deltaX || (event.shiftKey ? event.deltaY : 0)
      if (Math.abs(dx) <= Math.abs(event.shiftKey ? 0 : event.deltaY)) return
      event.preventDefault() // also keeps the browser from going back or forward
      if (spent && !this.sliding && isNewSwipe(dx)) spent = false
      last = dx
      clearTimeout(quiet)
      quiet = setTimeout(() => {
        spent = false
        last = 0
        if (this.moving && !this.sliding) release()
      }, 200)
      if (spent || this.sliding || !this.#canStart(event)) return
      this.moving = true
      this.offset -= dx
      if (Math.abs(this.offset) > this.#distance) {
        spent = true
        release()
      }
    }

    return listen(
      touches,
      on(document, 'wheel', wheel, { passive: false }),
      () => clearTimeout(quiet),
      () => clearTimeout(stuck)
    )
  }

  // forget the current touch, so another gesture can take over
  cancel = () => {
    this.#dropped = true
  }

  // call from the track's transitionend
  settle = (event: TransitionEvent) => {
    if (event.target !== event.currentTarget || !this.sliding) return
    this.sliding = false
    this.moving = false
  }
}
