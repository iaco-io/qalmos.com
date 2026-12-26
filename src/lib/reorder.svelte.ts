// moving items by hand: a long press on one ([data-id]) lifts it; dragged, it follows the finger and the others
// glide aside to make room; let go, the new order is saved (and shown till the saved one comes back)

import { tick } from 'svelte'
import { on } from 'svelte/events'

const HOLD = 450 // ms: a long press
const SLACK = 8 // px a finger may wander while pressing, before it counts as a scroll
const GLIDE = 180 // ms: the others making room

// the item being moved, if any: other gestures (a row's swipes) stand aside meanwhile; and where it would be
// thrown, if the finger is over one of the drop targets ([data-drop]: the trash, the archive)
export type Drop = 'trash' | 'archive'
export const lifting = $state({ id: null as string | null, over: null as Drop | null })

export class Reorder<T extends { id: string }> {
  // the order while moving, and just after (till the saved order shows)
  draft = $state<string[] | null>(null)

  constructor(
    private source: () => readonly T[],
    private save: (rows: T[]) => void,
    private enabled: () => boolean = () => true,
    private together: (a: T, b: T) => boolean = () => true, // two items that may swap places
    private toss?: (row: T, where: Drop) => void // dropped on the trash or the archive
  ) {
    // the saved order arrived: the draft can go (or after a while, whatever came)
    $effect(() => {
      const ids = this.source()
        .map((row) => row.id)
        .join()
      if (this.draft && !lifting.id && ids === this.draft.join()) this.draft = null
    })
  }

  // the rows, in the draft's order while there's one
  get rows(): readonly T[] {
    const rows = this.source()
    if (!this.draft) return rows
    const byId = new Map(rows.map((row) => [row.id, row]))
    const drafted = this.draft.flatMap((id) => byId.get(id) ?? [])
    return drafted.length === rows.length ? drafted : rows
  }

  // on the list (or grid) holding the items
  attach = (list: HTMLElement) => {
    let holding: ReturnType<typeof setTimeout> | undefined
    let pressed: { x: number; y: number; pointer: number; item: HTMLElement } | null = null
    let lifted: { item: HTMLElement; x: number; y: number; left: number; top: number; dx: number; dy: number } | null =
      null
    let order: string[] = []
    let finger = { x: 0, y: 0 }
    // what's drawn under the finger: a copy of the item over everything (the item itself is clipped by the
    // scrolling list, and hidden under the bars around it), the item stays in its place, unseen, meanwhile
    let ghost: { layer: HTMLElement; copy: HTMLElement; from: DOMRect } | null = null

    const items = () => [...list.querySelectorAll<HTMLElement>('[data-id]')]
    // the lifted one stays under the finger, wherever its place now is
    const follow = () => {
      if (!lifted) return
      const { item, x, y, left, top } = lifted
      lifted.dx = finger.x - x - (item.offsetLeft - left)
      lifted.dy = finger.y - y - (item.offsetTop - top)
      if (ghost) ghost.copy.style.translate = `${finger.x - x}px ${finger.y - y}px`
    }

    // the copy keeps its styles: inside copies of the item's ancestors (which take no room: display contents)
    const copy = (item: HTMLElement) => {
      const layer = document.createElement('div')
      layer.style.cssText = 'position: fixed; inset: 0; z-index: 30; pointer-events: none'
      let into: HTMLElement = layer
      const chain: HTMLElement[] = []
      for (let at = item.parentElement; at && at !== document.body; at = at.parentElement) chain.unshift(at)
      for (const ancestor of chain) {
        const shell = ancestor.cloneNode(false) as HTMLElement
        shell.removeAttribute('id')
        shell.style.cssText = 'display: contents'
        into = into.appendChild(shell)
      }
      const from = item.getBoundingClientRect()
      const copy = into.appendChild(item.cloneNode(true) as HTMLElement)
      copy.removeAttribute('data-id')
      Object.assign(copy.style, {
        position: 'fixed',
        left: `${from.left}px`,
        top: `${from.top}px`,
        width: `${from.width}px`,
        height: `${from.height}px`,
        margin: '0'
      })
      copy.classList.add('lifted')
      document.body.append(layer)
      return { layer, copy, from }
    }

    const lift = () => {
      if (!pressed) return
      const { item, x, y, pointer } = pressed
      lifted = { item, x, y, left: item.offsetLeft, top: item.offsetTop, dx: 0, dy: 0 }
      order = this.source().map((row) => row.id)
      this.draft = order
      lifting.id = item.dataset.id ?? null
      ghost = copy(item)
      item.style.visibility = 'hidden'
      list.setPointerCapture(pointer)
      navigator.vibrate?.(10)
    }

    // (one at a time: a move waits for the page to redraw; the finger may move on meanwhile, so one more after)
    let busy = false
    let again = false
    const move = async () => {
      if (!lifted) return
      if (busy) return void (again = true)
      busy = true
      await place()
      busy = false
      if (again) {
        again = false
        void move()
      }
    }

    const place = async () => {
      if (!lifted) return
      follow()
      // the other item the lifted one's middle is over, once past that one's middle in the way it moves (up or
      // down; in a grid's row, left or right): it takes that one's place, and doesn't swap back as the other
      // glides into its old place
      // (measured where the items rest in the layout, not where they're drawn mid-glide: their gliding would
      // otherwise read as moving, and swap them back and forth)
      const rest = (item: HTMLElement) => ({
        left: item.offsetLeft,
        top: item.offsetTop,
        right: item.offsetLeft + item.offsetWidth,
        bottom: item.offsetTop + item.offsetHeight,
        x: item.offsetLeft + item.offsetWidth / 2,
        y: item.offsetTop + item.offsetHeight / 2
      })
      const home = rest(lifted.item)
      const middle = { x: home.x + lifted.dx, y: home.y + lifted.dy }
      const position = order.indexOf(lifted.item.dataset.id!)
      const byId = new Map(this.source().map((row) => [row.id, row]))
      const mine = byId.get(lifted.item.dataset.id!)
      const over = items().find((other) => {
        if (other === lifted!.item) return false
        const theirs = byId.get(other.dataset.id!)
        if (mine && theirs && !this.together(mine, theirs)) return false
        const r = rest(other)
        if (middle.x < r.left || middle.x > r.right || middle.y < r.top || middle.y > r.bottom) return false
        const sameRow = Math.abs(r.y - home.y) < (r.bottom - r.top) / 2
        const earlier = order.indexOf(other.dataset.id!) < position
        if (sameRow) return earlier ? middle.x < r.x : middle.x > r.x
        return earlier ? middle.y < r.y : middle.y > r.y
      })
      if (!over) return
      const [id, to] = [lifted.item.dataset.id!, order.indexOf(over.dataset.id!)]
      const from = order.indexOf(id)
      if (to < 0 || from === to) return
      // the others glide from where they were (first, last, invert, play)
      const before = new Map(items().map((item) => [item, item.getBoundingClientRect()]))
      order = order.toSpliced(from, 1).toSpliced(to, 0, id)
      this.draft = order
      await tick()
      for (const [item, was] of before) {
        if (item === lifted?.item || !item.isConnected) continue
        const now = item.getBoundingClientRect()
        const [dx, dy] = [was.left - now.left, was.top - now.top]
        if (dx || dy)
          item.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
            duration: GLIDE,
            easing: 'ease-out'
          })
      }
      follow()
    }

    const drop = () => {
      clearTimeout(holding)
      pressed = null
      if (!lifted) return
      const { item } = lifted
      lifted = null
      lifting.id = null
      const byId = new Map(this.source().map((row) => [row.id, row]))
      const where = lifting.over
      lifting.over = null
      const row = byId.get(item.dataset.id ?? '')
      // the copy glides into the item's place (or, thrown away, shrinks into the trash or the archive)
      const { layer, copy: shown, from } = ghost!
      ghost = null
      const to = item.getBoundingClientRect()
      const end = where
        ? { scale: '0.3', opacity: 0 }
        : { translate: `${to.left - from.left}px ${to.top - from.top}px`, scale: '1' }
      shown
        .animate([{}, end], { duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' })
        .finished.finally(() => {
          layer.remove()
          item.style.visibility = ''
        })
      if (where && row && this.toss) {
        this.draft = null
        this.toss(row, where)
      } else this.save(order.flatMap((id) => byId.get(id) ?? []))
      setTimeout(() => (this.draft = null), 1500) // (the saved order, by then)
      // the click this press ends in opens nothing
      list.addEventListener('click', (event) => (event.stopPropagation(), event.preventDefault()), {
        capture: true,
        once: true
      })
    }

    const offs = [
      on(list, 'pointerdown', (event) => {
        const item = (event.target as Element).closest<HTMLElement>('[data-id]')
        if (!this.enabled() || !item || !list.contains(item) || (event.target as Element).closest('.actions')) return
        pressed = { x: event.clientX, y: event.clientY, pointer: event.pointerId, item }
        finger = { x: event.clientX, y: event.clientY }
        holding = setTimeout(lift, HOLD)
      }),
      on(list, 'pointermove', (event) => {
        finger = { x: event.clientX, y: event.clientY }
        if (lifted) {
          // over a drop target? (the lifted item itself is under the finger too: look through it)
          const target = document
            .elementsFromPoint(event.clientX, event.clientY)
            .map((element) => element.closest<HTMLElement>('[data-drop]'))
            .find(Boolean)
          lifting.over = this.toss ? ((target?.dataset.drop as Drop | undefined) ?? null) : null
          return void move()
        }
        if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > SLACK) {
          clearTimeout(holding)
          pressed = null
        }
      }),
      on(list, 'pointerup', drop),
      on(list, 'pointercancel', drop),
      // while lifted, the finger moves the item, not the page; no menu for the long press
      on(list, 'touchmove', (event) => lifted && event.preventDefault(), { passive: false }),
      on(list, 'contextmenu', (event) => (pressed || lifted) && event.preventDefault())
    ]
    return () => {
      clearTimeout(holding)
      offs.forEach((off) => off())
    }
  }
}
