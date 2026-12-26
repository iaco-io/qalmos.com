<script lang="ts">
  import { lifting } from '#lib/reorder.svelte.ts'
  import { on } from 'svelte/events'
  import { Search, X } from '@lucide/svelte'
  import { search as agendaSearch } from '#lib/ui.svelte.ts'
  import { listen, touchDrag } from '#lib/gestures.ts'

  // the search bar above the list: pulled down from the top of the list (a finger, or a trackpad), it
  // follows along and then settles, open or closed; slid back up while empty, it goes away. it searches into
  // the given state (the agenda's by default), and pulls from the list's scroller (marked data-scroll, or main)
  let { search = agendaSearch, tag = 'li' }: { search?: { open: boolean; text: string }; tag?: string } = $props()
  const HEIGHT = 52 // px: the bar, with the room under it
  const KEEP = 0.6 // of it pulled out: it stays open
  const PULL = 0.5 // of a finger's way: a gentle pull
  const AWAY = 30 // px slid up, to put it away
  const SETTLE = 150 // ms of a quiet wheel, before it settles

  let pulled = $state(0)
  let input = $state<HTMLInputElement>()
  const shown = $derived(search.open ? HEIGHT : Math.min(pulled, HEIGHT))

  function open() {
    search.open = true
    input?.focus({ preventScroll: true })
  }

  function close() {
    search.open = false
    search.text = ''
    input?.blur()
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
            if (!atTop() || event.deltaY >= 0) return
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
  class:following={!search.open && pulled > 0}
  style:height="{shown}px"
  {@attach gestures}
>
  <div class="bar" style:opacity={shown / HEIGHT}>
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
        if (event.key === 'Enter') input?.blur() // the keyboard's search key: done typing, it goes away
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
</svelte:element>

<style>
  /* it opens and closes smoothly; while pulled, it follows the finger as it is */
  .search {
    overflow: hidden;
    margin-bottom: calc(-1 * var(--space-1)); /* the list's gap is inside its height */
    transition: height 0.25s ease-out;
  }

  .search.following {
    transition: none;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: calc(100% - var(--space-2));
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
