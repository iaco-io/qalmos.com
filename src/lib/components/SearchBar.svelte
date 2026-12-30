<script lang="ts">
  import { lifting } from '#lib/reorder.svelte.ts'
  import { on } from 'svelte/events'
  import { Search, X } from '@lucide/svelte'
  import { flushSync, type Snippet } from 'svelte'
  import { search as agendaSearch } from '#lib/ui.svelte.ts'
  import { listen, touchDrag } from '#lib/gestures.ts'

  // the search bar above the list: pulled down from the top of the list (a finger, or a trackpad), it
  // follows along and then settles, open or closed; slid back up while empty, it goes away. it searches into
  // the given state (the agenda's by default), and pulls from the list's scroller (marked data-scroll, or main)
  // with something on its sides (before, after: as wide as each other, so the field stays in the middle), and
  // enter doing more than putting the keyboard away (onenter). with pull off, nothing pulls it out: it's opened
  // by its open(), growing out of what was tapped (and closes shrinking back into it; slid up while empty too)
  let {
    search = agendaSearch,
    tag = 'li',
    before,
    after,
    onenter,
    pull = true
  }: {
    search?: { open: boolean; text: string }
    tag?: string
    before?: Snippet
    after?: Snippet
    onenter?: () => void
    pull?: boolean
  } = $props()
  const HEIGHT = 52 // px: the bar, with the room under it
  const KEEP = 0.6 // of it pulled out: it stays open
  const PULL = 0.5 // of a finger's way: a gentle pull
  const AWAY = 30 // px slid up, to put it away
  const SETTLE = 150 // ms of a quiet wheel, before it settles

  let pulled = $state(0)
  let input = $state<HTMLInputElement>()
  let bar = $state<HTMLElement>()
  let growing = $state(false) // opened out of something tapped: the bar itself grows, not its room
  const shown = $derived(search.open ? HEIGHT : Math.min(pulled, HEIGHT))
  const GROW = 260 // ms

  // the bar drawn as from (where it is, its size), or as itself; and its insides shown or not
  let origin: Element | undefined
  function morph(from: Element, growth: 'grow' | 'shrink') {
    const [a, b] = [from.getBoundingClientRect(), bar!.getBoundingClientRect()]
    const small = {
      translate: `0 ${a.top + a.height / 2 - (b.top + b.height / 2)}px`,
      clipPath: `inset(${(b.height - a.height) / 2}px ${b.right - a.right}px ${(b.height - a.height) / 2}px ${
        a.left - b.left
      }px round 999px)`
    }
    const full = { translate: '0 0', clipPath: 'inset(0 round 999px)' }
    const options = { duration: GROW, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' as const }
    const shown = [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }]
    for (const inside of bar!.children)
      inside.animate(growth === 'grow' ? shown : [...shown].reverse(), { ...options, easing: 'linear' })
    return bar!.animate(growth === 'grow' ? [small, full] : [full, small], options).finished
  }

  // open; out of from (the small field tapped, say): the bar starts as it, where it is, and grows into place
  export function open(from?: Element) {
    origin = from
    if (from && bar) {
      growing = true
      flushSync(() => (search.open = true))
      morph(from, 'grow').finally(() => {
        growing = false
        for (const element of [bar!, ...bar!.children]) element.getAnimations().forEach((done) => done.cancel())
      })
    } else search.open = true
    input?.focus({ preventScroll: true })
  }

  // close; opened out of something, it shrinks back into it first
  function close() {
    if (growing) return // (already on its way)
    input?.blur()
    search.text = ''
    if (!origin || !bar) return void (search.open = false)
    growing = true
    morph(origin, 'shrink').finally(() => {
      flushSync(() => (search.open = false))
      for (const element of [bar!, ...bar!.children]) element.getAnimations().forEach((done) => done.cancel())
      growing = false
    })
  }

  function settle() {
    if (pulled >= HEIGHT * KEEP) open()
    pulled = 0
  }

  // the X: empties the field, or closes the bar when it's empty already
  function clear() {
    if (!search.text) return close()
    search.text = ''
    input?.focus()
  }

  function gestures(bar: HTMLElement) {
    const main = bar.closest<HTMLElement>('[data-scroll], main')
    if (!main) return
    const atTop = () => main.scrollTop <= 0
    let from = 0 // where the pull starts: where the finger was as the list reached its top
    let wheeled = 0
    let timer: ReturnType<typeof setTimeout>
    const quiet = (then: () => void) => {
      clearTimeout(timer)
      timer = setTimeout(then, SETTLE)
    }
    return listen(
      touchDrag(
        main,
        {
          start: (touch) => void (from = touch.clientY),
          move: ({ y, dy }) => {
            if (lifting.id) return void (pulled = 0) // a card or row being moved by hand: not a pull
            if (search.open) {
              if (!search.text && dy < -AWAY) close()
            } else if (!pull) {
              return // (it opens only when tapped open)
            } else if (!atTop()) {
              from = y
              pulled = 0
            } else pulled = Math.max(0, (y - from) * PULL)
          },
          end: settle, // (nothing pulled while moving a card or row: nothing opens)
          cancel: () => (pulled = 0)
        },
        { axis: 'y' }
      ),
      on(
        main,
        'wheel',
        (event) => {
          if (event.target instanceof Element && event.target.closest('dialog')) return // (a popup's own)
          if (!search.open) {
            if (!pull || !atTop() || event.deltaY >= 0) return
            pulled -= event.deltaY // a wheel or trackpad: as it scrolls
            quiet(settle)
          } else if (!search.text && event.deltaY > 0) {
            wheeled += event.deltaY
            if (wheeled > AWAY) close()
            quiet(() => (wheeled = 0))
          }
        },
        { passive: true }
      ),
      () => clearTimeout(timer)
    )
  }
</script>

<svelte:element
  this={tag}
  class="search"
  class:open={search.open}
  class:following={(!search.open && pulled > 0) || growing}
  style:height="{shown}px"
  {@attach gestures}
>
  <div class="row" style:opacity={shown / HEIGHT}>
    {#if before}<div class="side">{@render before()}</div>{/if}
    <div class="bar" bind:this={bar}>
      <Search size={16} strokeWidth={1.75} aria-hidden="true" />
      <input
        bind:this={input}
        bind:value={search.text}
        type="text"
        enterkeyhint="search"
        autocomplete="off"
        placeholder="search"
        aria-label="search"
        onkeydown={(event) => {
          if (event.key === 'Escape') close()
          if (event.key !== 'Enter') return
          if (onenter) onenter()
          else input?.blur() // the keyboard's search key: done typing, it goes away
        }}
      />
      <!-- (pressing it keeps the field focused: the keyboard stays, and nothing shifts under the finger) -->
      <button
        type="button"
        class="clear"
        aria-label={search.text ? 'clear' : 'close search'}
        onmousedown={(event) => event.preventDefault()}
        onclick={clear}
      >
        <X size={16} strokeWidth={1.75} />
      </button>
    </div>
    {#if after}<div class="side">{@render after()}</div>{/if}
  </div>
</svelte:element>

<style>
  /* it opens and closes smoothly; while pulled, it follows the finger as it is */
  .search {
    overflow: clip; /* (never scrolled sideways, as to show a focused field) */
    margin-bottom: calc(-1 * var(--space-1)); /* the list's gap is inside its height */
    transition: height 0.25s ease-out;
  }

  .search.following {
    transition: none;
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: calc(100% - var(--space-2));
  }

  /* what's on its sides: as wide as each other, the field between them in the middle */
  .side {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 4.5rem;
    color: var(--text-muted);
  }

  .bar {
    display: flex;
    flex: 1;
    min-width: 0; /* (it gives way to its sides) */
    align-items: center;
    gap: var(--space-2);
    height: 100%;
    min-height: 0;
    max-height: 2.75rem;
    padding: 0 0.25rem 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--surface);
    color: var(--text-muted);
  }

  input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--text);
    font: inherit;
  }

  .clear {
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .clear:active {
    background: color-mix(in srgb, var(--text-muted) 15%, transparent);
  }
</style>
