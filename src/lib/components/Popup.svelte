<script module lang="ts">
  // what the last tap or click landed on (its button, if inside one): a popup grows out of its middle
  let touched: Element | null = null
  if (typeof document !== 'undefined')
    document.addEventListener(
      'pointerdown',
      (event) => {
        const target = event.target instanceof Element ? event.target : null
        touched = target?.closest('button, a, [role="button"]') ?? target
      },
      { capture: true, passive: true }
    )
</script>

<script lang="ts">
  import { untrack, type Snippet } from 'svelte'
  import { on } from 'svelte/events'
  import { keyboard } from '#lib/ui.svelte.ts'
  import { listen } from '#lib/gestures.ts'

  // a small question over everything: shown while `open`; a tap outside (or escape) is onclose.
  // inside: <p> for the question, <p class="named"> for what it's about (up to 3 lines),
  // and <div class="answers"> with buttons .no (grey), .ok (green) or .yes (red)
  let { open, onclose, children }: { open: boolean; onclose: () => void; children: Snippet } = $props()

  let dialog: HTMLDialogElement
  // a tap outside closes it, if it also began outside (the finger that opened it, lifting, doesn't)
  let pressedOutside = false
  // its content stays while it shrinks away
  let shown = $state(false)

  // it sits by what was tapped to open it: just above it (or below, without room), centered on it,
  // and always inside the screen (above the keyboard too). without a tap, it's in the middle
  // kept from the screen's edges: 16px, past the notch and the home bar too (as the css below gives them:
  // its scroll-margin, unused otherwise, holds them; above the keyboard, there's no home bar)
  const EDGE = 16 // px
  function edges() {
    const style = getComputedStyle(dialog)
    const bottom = keyboard.height ? EDGE : parseFloat(style.scrollMarginBottom) || EDGE
    return { top: parseFloat(style.scrollMarginTop) || EDGE, bottom, side: parseFloat(style.scrollMarginLeft) || EDGE }
  }
  const GAP = 12 // px, between what was tapped and the popup
  let opener: Element | null = null // what was tapped to open it (later taps land inside it)
  // (measured each time: it may have moved since, as a button over the keyboard does when it goes)
  const openerBox = () => (opener?.isConnected ? opener.getBoundingClientRect() : null)
  function place() {
    dialog.style.cssText = ''
    const from = openerBox()
    if (!from) return
    // (its own size, not as drawn: it may be growing still, scaled down)
    const [width, height] = [dialog.offsetWidth, dialog.offsetHeight]
    // what's in sight: the screen less the keyboard (and wherever the browser has scrolled that to)
    const view = { top: visualViewport?.offsetTop ?? 0, height: visualViewport?.height ?? innerHeight }
    const edge = edges()
    // (too tall for what's in sight: its top stays in sight)
    const fit = (at: number, size: number, start: number, end: number) => Math.max(Math.min(at, end - size), start)
    const above = from.top - GAP - height
    const top = above >= view.top + edge.top ? above : from.bottom + GAP
    dialog.style.inset = 'auto'
    dialog.style.margin = '0'
    const left = from.left + from.width / 2 - width / 2
    dialog.style.left = `${fit(left, width, edge.side, innerWidth - edge.side)}px`
    dialog.style.top = `${fit(top, height, view.top + edge.top, view.top + view.height - edge.bottom)}px`
  }

  // the keyboard, coming or going, changes the room: with a field inside it, it lifts above the keyboard,
  // whole if it fits (its top kept in sight), and at least enough to keep that field in sight; otherwise it's
  // placed again (by what opened it, inside what's left of the screen). the room is watched itself, not only
  // the keyboard's height: in the app, the keyboard shrinks the whole page (that height stays 0), and in some
  // browsers it scrolls what's in sight instead
  function refit() {
    if (!dialog.open) return
    const field = document.activeElement
    if (!field || field === dialog || !dialog.contains(field)) return place()
    const view = visualViewport
    const sight = { top: view?.offsetTop ?? 0, bottom: view ? view.offsetTop + view.height : innerHeight }
    // (where it is laid out, not as drawn: it may be growing still, scaled down)
    const box = {
      left: dialog.offsetLeft,
      top: dialog.offsetTop,
      bottom: dialog.offsetTop + dialog.offsetHeight
    }
    let top = Math.max(box.top - Math.max(0, box.bottom + EDGE - sight.bottom), sight.top + EDGE)
    const fieldBottom = field.getBoundingClientRect().bottom + (top - box.top)
    if (fieldBottom + EDGE > sight.bottom) top -= fieldBottom + EDGE - sight.bottom
    if (Math.abs(top - box.top) < 1) return
    dialog.style.inset = 'auto'
    dialog.style.margin = '0'
    dialog.style.left = `${box.left}px`
    dialog.style.top = `${top}px`
  }
  $effect(() => {
    void keyboard.height
    untrack(refit)
  })
  $effect(() =>
    listen(
      on(window, 'resize', refit),
      ...(visualViewport ? [on(visualViewport, 'resize', refit), on(visualViewport, 'scroll', refit)] : [])
    )
  )

  // it grows out of the middle of what was tapped, and shrinks back into it when it goes
  const GROW = 220 // ms
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  function grow(reverse = false) {
    const box = dialog.getBoundingClientRect()
    const from = openerBox() ?? box
    const at = { x: from.left + from.width / 2, y: from.top + from.height / 2 }
    dialog.style.transformOrigin = `${at.x - box.left}px ${at.y - box.top}px`
    return dialog.animate(
      [
        { scale: '0.15', opacity: 0 },
        { scale: '1', opacity: 1 }
      ],
      {
        duration: GROW,
        easing: reverse ? 'cubic-bezier(0.4, 0, 1, 1)' : 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        direction: reverse ? 'reverse' : 'normal'
      }
    )
  }

  $effect(() => {
    if (open) {
      shown = true
      // opened while typing: the field lets go, so the keyboard goes; meanwhile, it's in the middle (a field
      // focused tells, not the keyboard's height: in the app, the keyboard shrinks the page, that stays 0)
      const typing = document.activeElement?.matches('input, textarea, [contenteditable="true"]')
      opener = typing || untrack(() => keyboard.height) ? null : touched
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      dialog.showModal()
      untrack(place) // (placing reads the keyboard: its coming must not open it again, taking a field's focus)
      // the popup itself takes the focus, not its first button (which would show a focus ring)
      dialog.focus()
      if (!calm()) grow()
    } else if (dialog.open && !calm()) {
      grow(true).finished.then(() => {
        dialog.close()
        shown = false
      })
    } else {
      dialog.close()
      shown = false
    }
  })
</script>

<dialog
  bind:this={dialog}
  tabindex="-1"
  {onclose}
  onpointerdown={(event) => (pressedOutside = event.target === dialog)}
  onclick={(event) => pressedOutside && event.target === dialog && onclose()}
>
  {#if open || shown}{@render children()}{/if}
</dialog>

<style>
  /* the question box, over a blurred page */
  dialog {
    overflow: visible; /* the calendar's loupe may float past the edge */
    /* how far it keeps from the screen's edges (read by its placing, above) */
    scroll-margin: calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) + 16px);
    /* in the middle too */
    max-width: calc(100vw - 32px);
    padding: var(--space-3) var(--space-3) var(--space-3);
    border: 1px solid var(--border);
    border-radius: 1.25rem;
    background: var(--surface);
    color: var(--text);
    text-align: center;
  }

  dialog::backdrop {
    background: color-mix(in srgb, var(--bg) 40%, transparent);
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
    /* fading out toward the top, none at its very edge (on the iphone, a blur there stayed on after) */
    --fade: linear-gradient(transparent, black 25%);
    -webkit-mask-image: var(--fade);
    mask-image: var(--fade);
    animation: fade-in 0.22s ease-out;
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    dialog::backdrop {
      animation: none;
    }
  }

  dialog :global(p) {
    margin: 0 0 var(--space-3);
    font-weight: var(--weight-light);
  }

  /* the title of the entry asked about, up to 3 lines */
  dialog :global(.named) {
    display: -webkit-box;
    max-width: 16rem;
    margin: calc(-1 * var(--space-2)) auto var(--space-3);
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    color: var(--text-muted);
    font-size: 0.9rem;
    overflow-wrap: anywhere;
  }

  dialog :global(.answers) {
    display: flex;
    justify-content: center;
    gap: var(--space-2);
  }

  dialog :global(.answers button) {
    display: grid;
    place-items: center;
    width: 6rem;
    height: 2.75rem;
    border: none;
    border-radius: 999px;
    cursor: pointer;
  }

  dialog :global(.no) {
    background: color-mix(in srgb, var(--text-muted) 15%, var(--surface));
    color: var(--text-muted);
  }

  dialog :global(.ok) {
    background: color-mix(in srgb, var(--accent) var(--ink), black);
    color: var(--surface);
  }

  dialog :global(.yes) {
    background: color-mix(in srgb, var(--red) var(--ink), black);
    color: var(--surface);
  }

  /* while pressed, an answer deepens */
  dialog :global(.answers button:active) {
    filter: brightness(0.9);
  }

  /* an answer that can't be given now (as adding a reminder that's there already) */
  dialog :global(.answers button:disabled) {
    opacity: 0.35;
    cursor: default;
  }

  dialog:focus {
    outline: none;
  }
</style>
