<script module lang="ts">
  import { flushSync, untrack } from 'svelte'
  import type { Entry } from '#lib/data.svelte.ts'

  // the entry whose screen is open, if any; on a wide screen, whether it fills it (or sits on the right)
  export const screen = $state<{ entry: Entry | null; full: boolean }>({ entry: null, full: false })

  let titleField: HTMLTextAreaElement | undefined

  // opens an entry's screen with its title focused (in the same tap, so the phone's keyboard opens too)
  export function openEntry(entry: Entry) {
    screen.entry = entry
    flushSync()
    // without scrolling: the screen is still off to the right, and the page would jump to reach the field
    titleField?.focus({ preventScroll: true })
  }
</script>

<script lang="ts">
  import { on } from 'svelte/events'
  import EntryPopups from './EntryPopups.svelte'
  import type { Question } from './EntryRow.svelte'
  import {
    Archive,
    Check,
    ChevronLeft,
    FolderInput,
    Inbox,
    Maximize2,
    Minimize2,
    Square,
    Trash2,
    X
  } from '@lucide/svelte'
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

  // the inbox's or a folder's pill opens the move-to-folder popup
  let asking = $state<{ what: Question; entry?: Entry } | null>(null)
  const movable = $derived(saved !== undefined && (listOf(saved) === 'inbox' || saved.folder !== null))

  // the keyboard's ^ v step through the notes paragraph by paragraph (a paragraph: a line), and from the
  // last (or before the first) on to the title, round and round
  let last: HTMLElement | undefined // the field focused before an invisible one took the focus
  function toNotes(at: number) {
    if (!notes) return
    const caret = Math.min(at, notes.value.length)
    notes.focus({ preventScroll: true })
    notes.setSelectionRange(caret, caret)
    showCaret(notes)
  }

  // where each paragraph ends (a line break, or the end of the text)
  const ends = (text: string) => [...[...text.matchAll(/\n/g)].map((match) => match.index), text.length]

  function step(by: 1 | -1) {
    if (!notes) return
    const all = ends(notes.value)
    const here = all.findIndex((end) => end >= notes!.selectionStart)
    const next = all[here + by]
    if (next === undefined) titleField?.focus({ preventScroll: true })
    else toNotes(next)
  }

  // scrolls the notes so the cursor shows clear of the fades at their ends (a hidden copy of the text, cut at the
  // cursor, tells how far down it is): just enough while typing, or a third of the way down after a jump
  function showCaret(field: HTMLTextAreaElement, jump = true) {
    const style = getComputedStyle(field)
    const copy = document.createElement('div')
    for (const property of [
      'fontFamily',
      'fontSize',
      'fontWeight',
      'fontVariationSettings',
      'lineHeight',
      'letterSpacing',
      'paddingTop',
      'paddingLeft',
      'paddingRight'
    ] as const)
      copy.style[property] = style[property]
    Object.assign(copy.style, {
      position: 'absolute',
      boxSizing: 'border-box',
      visibility: 'hidden',
      width: `${field.clientWidth}px`,
      whiteSpace: 'pre-wrap',
      overflowWrap: 'break-word'
    })
    copy.textContent = field.value.slice(0, field.selectionStart)
    const marker = document.createElement('span')
    marker.textContent = '\u200b'
    copy.append(marker)
    document.body.append(copy)
    const top = marker.offsetTop
    const line = marker.offsetHeight
    copy.remove()
    const above = field.scrollTop + parseFloat(style.paddingTop)
    const below = field.scrollTop + field.clientHeight - parseFloat(style.paddingBottom)
    if (top >= above && top + line <= below) return
    if (jump) field.scrollTop = top - field.clientHeight / 3
    else field.scrollTop += top < above ? top - above : top + line - below
  }

  // open → done → canceled → open
  const NEXT: Record<Status, Status> = { open: 'done', done: 'canceled', canceled: 'open' }

  // the title grows with its lines, up to 5 (then it scrolls)
  function grow(field: HTMLTextAreaElement) {
    titleField = field
    const fit = () => {
      field.style.height = 'auto'
      field.style.height = `${field.scrollHeight}px`
      // past 5 lines it scrolls: the line being typed stays clear of the fades
      requestAnimationFrame(() => showCaret(field, false))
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
      on(element, 'click', (event) => event.target === element && notes?.focus({ preventScroll: true })),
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
  class:full={screen.full}
  class:dragging
  class:leaving
  style:translate={dx ? `${dx}px 0` : undefined}
  ontransitionend={(event) => event.target === event.currentTarget && leaving && (screen.entry = null)}
  {@attach edgeSwipe}
>
  <div class="bar">
    <button type="button" class="back" aria-label="back" onclick={leave}>
      <!-- beside the agenda it closes (x); filling the screen it goes back (chevron) -->
      <ChevronLeft class="chevron" size={24} strokeWidth={1.5} />
      <X class="close" size={22} strokeWidth={1.5} />
    </button>
    <span class="end">
      {#if place && movable}
        <button
          type="button"
          class="place"
          style:--place-color={place.color}
          aria-label="move to a folder"
          onclick={() => (asking = { what: 'folder', entry: saved })}
        >
          {#if place.icon}<place.icon size={16} />{/if}<span class="name">{place.name}</span>
        </button>
      {:else if saved && !place}
        <!-- only on a day, in no folder: an icon to put it in one -->
        <button
          type="button"
          class="icon"
          aria-label="move to a folder"
          onclick={() => (asking = { what: 'folder', entry: saved })}
        >
          <FolderInput size={20} strokeWidth={1.5} />
        </button>
      {:else if place}
        <span class="place" style:--place-color={place.color}>
          {#if place.icon}<place.icon size={16} />{/if}<span class="name">{place.name}</span>
        </span>
      {/if}
      <!-- on a wide screen: fill it, or go back to the right side -->
      <button
        type="button"
        class="icon size"
        aria-label={screen.full ? 'beside the agenda' : 'full screen'}
        onclick={() => (screen.full = !screen.full)}
      >
        {#if screen.full}<Minimize2 size={18} strokeWidth={1.5} />{:else}<Maximize2 size={18} strokeWidth={1.5} />{/if}
      </button>
    </span>
  </div>

  <!-- the keyboard's ^ v: an invisible field between the others takes the focus and hands it on (see below) -->
  <input class="round" aria-label="to the notes" onfocus={() => toNotes(Infinity)} />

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
      onfocus={() => (last = titleField)}
      data-scroll
      enterkeyhint="next"
      bind:value={title}
      oninput={() => later(saveTitle)}
      onkeydown={(event) => {
        // a title is one line: enter goes on to the description
        if (event.key !== 'Enter') return
        event.preventDefault()
        event.currentTarget
          .closest('.screen')
          ?.querySelector<HTMLTextAreaElement>('.description')
          ?.focus({ preventScroll: true })
      }}
      {@attach grow}></textarea>
  </div>

  <input
    class="round middle"
    aria-label="to the previous paragraph"
    onfocus={() => (last === notes ? step(-1) : toNotes(ends(notes?.value ?? '')[0]))}
  />

  <textarea
    class="description"
    data-scroll
    bind:this={notes}
    placeholder="..."
    maxlength={DESCRIPTION}
    aria-label="description"
    onfocus={() => (last = notes)}
    value={description ?? ''}
    oninput={(event) => {
      description = event.currentTarget.value
      later(saveDescription)
      const field = event.currentTarget
      requestAnimationFrame(() => showCaret(field, false))
    }}></textarea>

  <input class="round last" aria-label="to the next paragraph" onfocus={() => step(1)} />
</section>

<EntryPopups bind:asking entries={[]} />

<style>
  /* over everything, sliding in from the right */
  .screen {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: calc(env(safe-area-inset-top) + var(--space-3)) calc(env(safe-area-inset-right) + var(--space-3)) 0
      calc(env(safe-area-inset-left) + var(--space-3));
    overflow: hidden; /* only the notes scroll, inside themselves */
    background: var(--bg);
    box-shadow: -8px 0 24px color-mix(in srgb, var(--text) 8%, transparent);
    /* the shadow falls only to the left (below, it showed behind the keyboard's toolbar) */
    clip-path: inset(0 0 0 -40px);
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

  /* there to be focused, never seen: iOS's ^ v skip fields it finds hidden or tiny, so these sit in
     the flow, in their place between the others, a line wide but one pixel tall, all but transparent */
  .round {
    flex-shrink: 0;
    width: 100%;
    max-width: 40rem;
    height: 1px;
    margin: 0 auto calc(-1 * var(--space-3));
    padding: 0;
    border: none;
    background: none;
    color: transparent;
    caret-color: transparent;
    font-size: 16px; /* smaller, iOS would zoom in on focus */
    opacity: 0.01;
  }

  /* each takes no room: the gap before and after it is taken back (and none of them may sit under
     another element, or outside the screen, or iOS skips it) */
  .round.middle {
    margin-top: calc(-1 * var(--space-3));
  }

  .round.last {
    margin: calc(-1 * var(--space-3)) auto var(--space-1); /* not on the screen's very edge, by the keyboard */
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

  /* only on a wide screen, where the editor sits beside the agenda */
  .icon.size {
    display: none;
  }

  /* a plain round icon button */
  .icon {
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .icon:active {
    background: color-mix(in srgb, var(--text-muted) 14%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    .icon:hover {
      background: color-mix(in srgb, var(--text-muted) 14%, transparent);
    }
  }

  /* wide enough: the editor takes the right side, the agenda stays on the left (the layout makes room) */
  @media (min-width: 900px) {
    .screen:not(.full) {
      left: auto;
      width: var(--editor-width);
      border-left: 1px solid var(--border);
      box-shadow: none;
    }

    .icon.size {
      display: grid;
    }

    .screen:not(.full) .back :global(.chevron) {
      display: none;
    }

    .screen:not(.full) .back :global(.close) {
      display: block;
    }
  }

  /* the list it's in, quietly in its colour */
  .place {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    min-width: 0;
    padding: 0.35rem 0.75rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--place-color) 12%, transparent);
    color: color-mix(in srgb, var(--place-color) var(--ink), black);
    font-size: 0.85rem;
    font-weight: 450;
    white-space: nowrap;
  }

  button.place {
    border: none;
    font-family: inherit;
    cursor: pointer;
  }

  button.place:active {
    background: color-mix(in srgb, var(--place-color) 22%, transparent);
  }

  /* a long folder name ends in … inside its pill */
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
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

  /* the whole left column is the button (however many lines the title has); its icon stays by the first line */
  .status {
    display: grid;
    justify-items: center;
    align-items: start;
    align-self: stretch;
    width: 2.5rem;
    min-height: 2.5rem;
    padding: calc((2.5rem - 18px) / 2) 0 0;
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
    overscroll-behavior: contain;
    /* one line sits in the middle of the status button; five lines at most. it reaches the box's top and
       bottom edges, so a longer title scrolling inside fades out there instead of stopping short and sharp */
    --fade: calc((2.5rem - 1.4em) / 2 + var(--space-1));
    margin: calc(-1 * var(--space-1)) 0;
    padding: var(--fade) var(--space-1);
    max-height: calc(5 * 1.4em + 2 * var(--fade));
    font-size: 1.1rem;
    line-height: 1.4;
    -webkit-mask-image: linear-gradient(transparent, black var(--fade), black calc(100% - var(--fade)), transparent);
    mask-image: linear-gradient(transparent, black var(--fade), black calc(100% - var(--fade)), transparent);
  }

  .description {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    width: 100%;
    max-width: 40rem;
    /* right under the title and down to the screen's edge: the text fades out at both ends instead of
       being cut, and its own padding gives the first and last lines room clear of the fades */
    margin: 0 auto;
    padding: var(--fade) var(--space-2) calc(var(--fade) + env(safe-area-inset-bottom));
    line-height: 1.5;
    --fade: 1.5rem;
    -webkit-mask-image: linear-gradient(transparent, black var(--fade), black calc(100% - var(--fade)), transparent);
    mask-image: linear-gradient(transparent, black var(--fade), black calc(100% - var(--fade)), transparent);
  }

  .description::placeholder {
    color: var(--text-muted);
  }
</style>
