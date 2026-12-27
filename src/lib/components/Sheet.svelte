<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
  import { on } from 'svelte/events'
  import { ChevronLeft, X } from '@lucide/svelte'
  import { listen } from '#lib/gestures.ts'

  // a screen over everything (an entry's editor, the settings): it slides in from the right, and back, a swipe
  // from the left edge or escape put it away. a bar on top (back, and what `end` puts on the right), then the
  // page; both scroll together, while `footer` stays at the bottom. `side`: on a wide screen it sits on the
  // right, beside the agenda (then back is an x)
  let {
    side = false,
    heading,
    end,
    top,
    footer,
    children,
    onleave,
    onclosed,
    class: kind,
    ...rest
  }: {
    side?: boolean
    heading?: Snippet // the page's name, right after back
    end?: Snippet
    top?: Snippet // above even the bar, at the very top (as a search bar pulled down)
    footer?: Snippet
    children: Snippet
    onleave?: () => void // as it starts to leave (to save what's typed)
    onclosed: () => void // once it's gone
  } & HTMLAttributes<HTMLElement> = $props()

  // swiped from the left edge, the screen follows the finger; let go far (or fast) enough, it leaves
  const EDGE = 24 // px from the left where the swipe can start
  const FAR = 0.3 // of the width
  const FAST = 0.5 // px per ms
  let dx = $state(0)
  let dragging = $state(false)
  let leaving = $state(false)
  let width = 0

  function edgeSwipe(element: HTMLElement) {
    let start: { x: number; time: number } | null = null
    return listen(
      on(element, 'pointerdown', (event) => {
        if (event.clientX - element.getBoundingClientRect().left > EDGE) return
        start = { x: event.clientX, time: event.timeStamp }
        width = element.clientWidth
        element.setPointerCapture(event.pointerId)
      }),
      on(element, 'pointermove', (event) => {
        if (!start) return
        dragging = true
        dx = Math.max(event.clientX - start.x, 0)
      }),
      on(element, 'pointerup', (event) => {
        if (!start) return
        const speed = dx / Math.max(event.timeStamp - start.time, 1)
        start = null
        dragging = false
        if (dx > width * FAR || speed > FAST) leave()
        else dx = 0
      }),
      on(element, 'pointercancel', () => {
        start = null
        dragging = false
        dx = 0
      })
    )
  }

  export function leave() {
    onleave?.()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    leaving = true
  }

  // escape puts away the sheet on top (another may lie under it)
  let sheet: HTMLElement
  const onTop = () => [...document.querySelectorAll('.sheet')].at(-1) === sheet
  $effect(() => on(document, 'keydown', (event) => event.key === 'Escape' && onTop() && leave()))
</script>

<section
  {...rest}
  class={['sheet', kind, { side, dragging, leaving }]}
  style:translate={dx ? `${dx}px 0` : undefined}
  ontransitionend={(event) => event.target === event.currentTarget && leaving && onclosed()}
  bind:this={sheet}
  {@attach edgeSwipe}
>
  <div class="page" data-scroll>
    {#if top}<div class="top">{@render top()}</div>{/if}
    <div class="bar">
      <button type="button" class="back" aria-label="back" onclick={leave}>
        <!-- beside the agenda it closes (x); filling the screen it goes back (chevron) -->
        <ChevronLeft class="chevron" size={24} strokeWidth={1.5} />
        <X class="close" size={22} strokeWidth={1.5} />
      </button>
      {#if heading}<span class="heading">{@render heading()}</span>{/if}
      {#if end}<span class="end">{@render end()}</span>{/if}
    </div>
    {@render children()}
  </div>
  {@render footer?.()}
</section>

<style>
  /* the home bar's room at the bottom, gone while typing: the keyboard covers it */
  .sheet {
    --inset: env(safe-area-inset-bottom);
  }

  .sheet:focus-within {
    --inset: 0px;
  }

  /* over everything, sliding in from the right; it goes on under the keyboard (and its bar), its page
     scrolling clear of them */
  .sheet {
    position: absolute;
    inset: 0 0 calc(-1 * var(--keyboard, 0px));
    z-index: 20;
    display: flex;
    flex-direction: column;
    overflow: hidden; /* its page scrolls inside it */
    background: var(--bg);
    box-shadow: -8px 0 24px color-mix(in srgb, var(--text) 8%, transparent);
    /* the shadow falls only to the left (below, it showed behind the keyboard's toolbar) */
    clip-path: inset(0 0 0 -40px);
    animation: slide-in 0.3s ease-out;
    transition: translate 0.3s ease-out;
  }

  .sheet.dragging {
    transition: none;
  }

  .sheet.leaving {
    translate: 100% 0 !important;
  }

  @keyframes slide-in {
    from {
      translate: 100% 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .sheet {
      animation: none;
      transition: none;
    }
  }

  /* what's above the bar takes no room (nor the page's gap) until it opens; open, it stays where the bar rests
     as the page scrolls under it (over the page's own top room: the page fades out above it) */
  .top {
    position: sticky;
    top: calc(-1 * var(--space-3));
    z-index: 2;
    margin-bottom: calc(-1 * var(--space-3));
    background: var(--bg);
  }

  .top:has(:global(.open)) {
    margin-top: calc(-1 * var(--space-3));
    padding-top: var(--space-3);
  }

  .top :global(.search) {
    margin-bottom: 0;
  }

  .page {
    touch-action: pan-y; /* sideways is the swipe back (only here: the footer's bars scroll sideways) */
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-3);
    min-height: 0;
    padding: calc(env(safe-area-inset-top) + var(--space-3)) calc(env(safe-area-inset-right) + var(--space-3))
      var(--keyboard, 0px) calc(env(safe-area-inset-left) + var(--space-3));
    overflow-y: auto;
    /* what scrolls up fades out at the top, above where the bar rests */
    --fade: linear-gradient(
      transparent env(safe-area-inset-top),
      black calc(env(safe-area-inset-top) + var(--space-4))
    );
    -webkit-mask-image: var(--fade);
    mask-image: var(--fade);
  }

  /* a quiet bar on top: back on the left */
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    max-width: 40rem;
    margin: 0 auto;
  }

  .back {
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    margin-left: calc(-1 * var(--space-1));
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .back:active {
    background: color-mix(in srgb, var(--text-muted) 14%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    .back:hover {
      background: color-mix(in srgb, var(--text-muted) 14%, transparent);
    }
  }

  /* the page's name, by back */
  .heading {
    flex: 1;
    min-width: 0;
  }

  .end {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
    max-width: 75%;
  }

  .back :global(.close) {
    display: none;
  }

  /* wide enough, beside the agenda: it takes the right side (the layout makes room) */
  @media (min-width: 900px) {
    .sheet.side {
      left: auto;
      width: var(--editor-width);
      border-left: 1px solid var(--border);
      box-shadow: none;
    }

    .sheet.side .back :global(.chevron) {
      display: none;
    }

    .sheet.side .back :global(.close) {
      display: block;
    }
  }
</style>
