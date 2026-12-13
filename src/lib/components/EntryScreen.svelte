<script module lang="ts">
  import { flushSync, untrack } from 'svelte'
  import type { Entry } from '#lib/data.svelte.ts'

  // the entry whose screen is open, if any
  export const screen = $state<{ entry: Entry | null }>({ entry: null })

  let titleField: HTMLTextAreaElement | undefined

  // opens an entry's screen with its title focused (in the same tap, so the phone's keyboard opens too)
  export function openEntry(entry: Entry) {
    screen.entry = entry
    flushSync()
    titleField?.focus()
  }
</script>

<script lang="ts">
  import { on } from 'svelte/events'
  import { Archive, Check, ChevronLeft, Inbox, Square, Trash2, X } from '@lucide/svelte'
  import {
    describe,
    DESCRIPTION,
    entryDetails,
    folders,
    listOf,
    rename,
    setStatus,
    TITLE,
    type Status
  } from '#lib/data.svelte.ts'

  // an entry's own screen: it slides in from the right, and a swipe from the left edge puts it away.
  // every change saves itself
  let { entry }: { entry: Entry } = $props()

  const details = entryDetails(() => entry.id)
  const saved = $derived(details.rows[0])

  // what's typed is the truth while the screen is open (saving trims; the field doesn't)
  let title = $state(untrack(() => entry.title ?? ''))
  let description = $state<string | null>(null) // until it has loaded
  $effect(() => {
    if (description === null && saved) description = saved.description ?? ''
  })
  let notes = $state<HTMLTextAreaElement>()
  const status = $derived<Status>(saved?.status ?? entry.status ?? 'open')

  // typing saves a moment after the last key, and at once when the screen goes away
  const QUIET = 400 // ms
  const waiting = new Map<() => void, ReturnType<typeof setTimeout>>()
  function later(save: () => void) {
    clearTimeout(waiting.get(save))
    waiting.set(save, setTimeout(save, QUIET))
  }
  function saveNow() {
    for (const [save, timer] of waiting) {
      clearTimeout(timer)
      save()
    }
    waiting.clear()
  }
  const saveTitle = () => rename(entry.id, title)
  const saveDescription = () => description !== null && describe(entry.id, description)
  $effect(() => saveNow)

  // where it lives, shown on the right of the top bar: inbox, archive, trash or its folder
  const all = folders()
  const PLACES = {
    inbox: { icon: Inbox, color: 'var(--blue)', name: 'inbox' },
    archive: { icon: Archive, color: 'var(--purple)', name: 'archive' },
    trash: { icon: Trash2, color: 'var(--red)', name: 'trash' }
  }
  const place = $derived.by(() => {
    const list = saved && listOf(saved)
    if (!list) return null
    if (list in PLACES) return PLACES[list as keyof typeof PLACES]
    const folder = all.rows.find((folder) => folder.id === list)
    return folder ? { icon: null, color: 'var(--text-muted)', name: folder.name ?? '' } : null
  })

  // open → done → canceled → open
  const NEXT: Record<Status, Status> = { open: 'done', done: 'canceled', canceled: 'open' }

  // the title grows with its lines, up to 5 (then it scrolls)
  function grow(field: HTMLTextAreaElement) {
    titleField = field
    const fit = () => {
      field.style.height = 'auto'
      field.style.height = `${field.scrollHeight}px`
    }
    fit()
    const off = on(field, 'input', fit)
    return () => {
      off()
      if (titleField === field) titleField = undefined
    }
  }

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
    return [
      // a tap on empty space goes to the description
      on(element, 'click', (event) => event.target === element && notes?.focus()),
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
    ].reduce((all, off) => () => (all(), off()))
  }

  function leave() {
    saveNow()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    leaving = true
  }

  $effect(() => on(document, 'keydown', (event) => event.key === 'Escape' && leave()))
</script>

<section
  class="screen"
  class:dragging
  class:leaving
  style:translate={dx ? `${dx}px 0` : undefined}
  ontransitionend={(event) => event.target === event.currentTarget && leaving && (screen.entry = null)}
  data-scroll
  {@attach edgeSwipe}
>
  <div class="bar">
    <button type="button" class="back" aria-label="back" onclick={leave}>
      <ChevronLeft size={24} strokeWidth={1.5} />
    </button>
    {#if place}
      <span class="place" style:--place-color={place.color}>
        {#if place.icon}<place.icon size={16} />{/if}{place.name}
      </span>
    {/if}
  </div>

  <div class="title">
    <button
      type="button"
      class="status {status}"
      aria-label="{status}: tap for {NEXT[status]}"
      onclick={() => setStatus(entry.id, NEXT[status])}
    >
      {#if status === 'done'}<Check size={18} />{:else if status === 'canceled'}<X size={18} />{:else}<Square
          size={18}
        />{/if}
    </button>
    <textarea
      rows="1"
      maxlength={TITLE}
      aria-label="title"
      enterkeyhint="next"
      bind:value={title}
      oninput={() => later(saveTitle)}
      onkeydown={(event) => {
        // a title is one line: enter goes on to the description
        if (event.key !== 'Enter') return
        event.preventDefault()
        event.currentTarget.closest('.screen')?.querySelector<HTMLTextAreaElement>('.description')?.focus()
      }}
      {@attach grow}></textarea>
  </div>

  <textarea
    class="description"
    bind:this={notes}
    placeholder="notes"
    maxlength={DESCRIPTION}
    aria-label="description"
    value={description ?? ''}
    oninput={(event) => {
      description = event.currentTarget.value
      later(saveDescription)
    }}></textarea>
</section>

<style>
  /* over everything, sliding in from the right */
  .screen {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: calc(env(safe-area-inset-top) + var(--space-3)) calc(env(safe-area-inset-right) + var(--space-3))
      var(--space-3) calc(env(safe-area-inset-left) + var(--space-3));
    overflow-y: auto;
    background: var(--bg);
    box-shadow: -8px 0 24px color-mix(in srgb, var(--text) 8%, transparent);
    touch-action: pan-y; /* sideways is the swipe back */
    animation: slide-in 0.3s ease-out;
    transition: translate 0.3s ease-out;
  }

  .screen.dragging {
    transition: none;
  }

  .screen.leaving {
    translate: 100% 0 !important;
  }

  @keyframes slide-in {
    from {
      translate: 100% 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .screen {
      animation: none;
      transition: none;
    }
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

  /* the list it's in, quietly in its colour */
  .place {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    max-width: 60%;
    padding: 0.35rem 0.75rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--place-color) 12%, transparent);
    color: color-mix(in srgb, var(--place-color) var(--ink), black);
    font-size: 0.85rem;
    font-weight: 450;
    white-space: nowrap;
  }

  .place :global(svg) {
    flex-shrink: 0;
  }

  /* the status, then the title: one soft rounded box */
  .title {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
    gap: var(--space-1);
    width: 100%;
    max-width: 40rem;
    margin: 0 auto;
    padding: var(--space-1);
    border: 1px solid var(--border);
    border-radius: 1rem;
    background: var(--surface);
  }

  .status {
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 0.75rem;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .status.done {
    color: var(--accent);
  }

  .status.canceled {
    color: var(--red);
  }

  textarea {
    width: 100%;
    margin: 0;
    padding: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--text);
    font: inherit;
    resize: none;
  }

  .title textarea {
    /* one line sits in the middle of the status button; five lines at most */
    padding: calc((2.5rem - 1.4em) / 2) var(--space-1);
    max-height: calc(5 * 1.4em + 2.5rem - 1.4em);
    font-size: 1.1rem;
    line-height: 1.4;
  }

  .description {
    flex: 1;
    width: 100%;
    max-width: 40rem;
    margin: 0 auto;
    padding: 0 var(--space-2);
    line-height: 1.5;
  }

  .description::placeholder {
    color: var(--text-muted);
  }
</style>
