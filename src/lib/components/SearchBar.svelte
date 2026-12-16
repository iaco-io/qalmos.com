<script lang="ts">
  import { on } from 'svelte/events'
  import { Search, X } from '@lucide/svelte'
  import { search } from '#lib/selected.svelte.ts'

  // the search bar above the list: pulled down from the top of the list (a finger, or a trackpad), it
  // follows along and then settles, open or closed; slid back up while empty, it goes away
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
    const main = bar.closest('main')
    if (!main) return
    const atTop = () => main.scrollTop <= 0
    let from: number | null = null
    let wheeled = 0
    let timer: ReturnType<typeof setTimeout>
    const quiet = (then: () => void) => {
      clearTimeout(timer)
      timer = setTimeout(then, SETTLE)
    }
    return [
      on(main, 'touchstart', (event) => (from = event.touches.length === 1 ? event.touches[0].clientY : null), {
        passive: true
      }),
      on(
        main,
        'touchmove',
        (event) => {
          if (from === null) return
          const y = event.touches[0].clientY
          if (search.open) {
            if (!search.text && y - from < -AWAY) {
              close()
              from = null
            }
          } else if (!atTop()) {
            from = y // the pull counts from the moment the list reaches its top
            pulled = 0
          } else pulled = Math.max(0, (y - from) * PULL)
        },
        { passive: true }
      ),
      on(main, 'touchend', () => {
        from = null
        settle()
      }),
      on(main, 'touchcancel', () => {
        from = null
        pulled = 0
      }),
      on(
        main,
        'wheel',
        (event) => {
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
      )
    ].reduce((all, off) => () => (all(), off()))
  }
</script>

<li class="search" class:following={!search.open && pulled > 0} style:height="{shown}px" {@attach gestures}>
  <label class="bar" style:opacity={shown / HEIGHT}>
    <Search size={16} strokeWidth={1.75} aria-hidden="true" />
    <input
      bind:this={input}
      bind:value={search.text}
      type="text"
      enterkeyhint="search"
      autocomplete="off"
      placeholder="search"
      aria-label="search"
      onkeydown={(event) => event.key === 'Escape' && close()}
    />
    <button type="button" class="clear" aria-label={search.text ? 'clear' : 'close search'} onclick={clear}>
      <X size={16} strokeWidth={1.75} />
    </button>
  </label>
</li>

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
