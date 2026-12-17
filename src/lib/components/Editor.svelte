<script module lang="ts">
  import { flushSync, untrack } from 'svelte'
  import type { Entry } from '#lib/data.svelte.ts'

  // the entry whose screen is open, if any; on a wide screen, whether it fills it (or sits on the right)
  export const editor = $state<{ entry: Entry | null; full: boolean }>({ entry: null, full: false })

  let titleField: HTMLTextAreaElement | undefined

  // opens an entry's editor with its title focused (in the same tap, so the phone's keyboard opens too)
  export function openEntry(entry: Entry) {
    editor.entry = entry
    flushSync()
    // without scrolling: the screen is still off to the right, and the page would jump to reach the field
    titleField?.focus({ preventScroll: true })
  }
</script>

<script lang="ts">
  import { on } from 'svelte/events'
  import { listen, touchDrag } from '#lib/gestures.ts'
  import { growing } from '#lib/textarea.ts'
  import EntryPopups from './EntryPopups.svelte'
  import EditorToolbar, { ROOM } from './EditorToolbar.svelte'
  import BrowserPicker from './BrowserPicker.svelte'
  import type { Question } from './EntryRow.svelte'
  import {
    Archive,
    CircleFadingPlay,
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
    DESCRIPTION_MAX,
    entryDetails,
    folders,
    listOf,
    notebooks,
    rename,
    setStatus,
    TITLE_MAX,
    type Status
  } from '#lib/data.svelte.ts'

  // an entry's own editor: it slides in from the right, and a swipe from the left edge puts it away.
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
  // the description's editor (CodeMirror, loaded only when an editor opens: it's large)
  const loading = import('./DescriptionEditor.svelte')
  let notes = $state<{ focusEnd: () => void }>()

  // to the end of the notes; asked for before their editor has loaded (it's large), once it has
  let toNotes = false
  function goToNotes() {
    if (notes) notes.focusEnd()
    else toNotes = true
  }
  $effect(() => {
    if (!notes || !toNotes) return
    toNotes = false
    notes.focusEnd()
  })
  const status = $derived<Status>(saved?.status ?? entry.status ?? 'open')

  // a note (in a notebook) is never done or canceled: no status button
  const books = notebooks()
  const isNote = $derived(books.rows.some((book) => book.id === (saved?.folder ?? entry.folder)))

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

  // open → done → canceled → open
  const NEXT: Record<Status, Status> = { open: 'done', done: 'canceled', canceled: 'open' }

  // the title grows with its lines (up to 3, then it scrolls); while open, it's the one focused on opening
  function grow(field: HTMLTextAreaElement) {
    titleField = field
    const off = growing(field)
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
    return listen(
      // a tap on empty space goes to the description
      on(element, 'click', (event) => event.target === element && notes?.focusEnd()),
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

  // a slide down, from the middle to the bottom (near the keyboard), puts the keyboard away
  // (not while selecting text, in the title or in the notes: the system then takes the touch over)
  const DOWN = 80 // px, at least
  const keyboardAway = (element: HTMLElement) =>
    touchDrag(
      element,
      {
        end: ({ y, dy }) => {
          const typing = document.activeElement
          const bottom = visualViewport?.height ?? innerHeight
          const selecting =
            typing instanceof HTMLTextAreaElement
              ? typing.selectionStart !== typing.selectionEnd
              : getSelection()?.isCollapsed === false
          if (typing instanceof HTMLElement && element.contains(typing) && !selecting && dy > DOWN && y > bottom * 0.75)
            typing.blur()
        }
      },
      { axis: 'y', steep: 2 }
    )

  function leave() {
    saveNow()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    leaving = true
  }

  $effect(() => on(document, 'keydown', (event) => event.key === 'Escape' && leave()))
</script>

<section
  class="editor"
  class:full={editor.full}
  class:dragging
  class:leaving
  style:translate={dx ? `${dx}px 0` : undefined}
  ontransitionend={(event) => event.target === event.currentTarget && leaving && (editor.entry = null)}
  {@attach edgeSwipe}
  {@attach keyboardAway}
>
  <!-- the bar, the title and the notes scroll together; the toolbar stays at the bottom -->
  <div class="page" data-scroll>
    <div class="bar">
      <button type="button" class="back" aria-label="back" onclick={leave}>
        <!-- beside the agenda it closes (x); filling the screen it goes back (chevron) -->
        <ChevronLeft class="chevron" size={24} strokeWidth={1.5} />
        <X class="close" size={22} strokeWidth={1.5} />
      </button>
      <span class="end">
        <!-- a timer for this entry (nothing behind it yet) -->
        <button type="button" class="icon timer" aria-label="timer, 00:00">
          <CircleFadingPlay size={20} strokeWidth={1.5} aria-hidden="true" />
          <span class="number">00:00</span>
        </button>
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
          aria-label={editor.full ? 'beside the agenda' : 'full screen'}
          onclick={() => (editor.full = !editor.full)}
        >
          {#if editor.full}<Minimize2 size={18} strokeWidth={1.5} />{:else}<Maximize2
              size={18}
              strokeWidth={1.5}
            />{/if}
        </button>
      </span>
    </div>

    <div class="title" class:note={isNote}>
      {#if !isNote}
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
      {/if}
      <textarea
        rows="1"
        maxlength={TITLE_MAX}
        aria-label="title"
        data-scroll
        enterkeyhint="next"
        bind:value={title}
        oninput={() => later(saveTitle)}
        onkeydown={(event) => {
          // a title is one line: enter goes on to the end of the notes, scrolled into view
          if (event.key !== 'Enter') return
          event.preventDefault()
          goToNotes()
        }}
        {@attach grow}></textarea>
    </div>

    {#if description !== null}
      {#await loading then { default: DescriptionEditor }}
        <DescriptionEditor
          bind:this={notes}
          room={ROOM}
          value={description}
          maxlength={DESCRIPTION_MAX}
          placeholder="..."
          onchange={(text) => {
            description = text
            later(saveDescription)
          }}
        />
      {/await}
    {/if}
  </div>

  {#if saved}<EditorToolbar entry={saved} />{/if}
</section>

<EntryPopups bind:asking entries={[]} />
<BrowserPicker />

<style>
  /* over everything, sliding in from the right */
  /* the home bar's room at the bottom, gone while typing: the keyboard covers it */
  .editor {
    --inset: env(safe-area-inset-bottom);
  }

  .editor:focus-within {
    --inset: 0px;
  }

  .editor {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    overflow: hidden; /* its page scrolls inside it */
    background: var(--bg);
    box-shadow: -8px 0 24px color-mix(in srgb, var(--text) 8%, transparent);
    /* the shadow falls only to the left (below, it showed behind the keyboard's toolbar) */
    clip-path: inset(0 0 0 -40px);
    touch-action: pan-y; /* sideways is the swipe back */
    animation: slide-in 0.3s ease-out;
    transition: translate 0.3s ease-out;
  }

  .editor.dragging {
    transition: none;
  }

  .editor.leaving {
    translate: 100% 0 !important;
  }

  @keyframes slide-in {
    from {
      translate: 100% 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .editor {
      animation: none;
      transition: none;
    }
  }

  .page {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-3);
    min-height: 0;
    padding: calc(env(safe-area-inset-top) + var(--space-3)) calc(env(safe-area-inset-right) + var(--space-3)) 0
      calc(env(safe-area-inset-left) + var(--space-3));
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

  /* the timer: an icon with its time */
  .icon.timer {
    display: flex;
    gap: 0.25rem;
    width: auto;
    padding: 0 var(--space-2);
    border-radius: 999px;
    font: inherit;
    font-size: 0.85rem;
    line-height: 1;
  }

  /* the digits, centered on the icon */
  .timer .number {
    translate: 0 0.05em;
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
    .editor:not(.full) {
      left: auto;
      width: var(--editor-width);
      border-left: 1px solid var(--border);
      box-shadow: none;
    }

    .icon.size {
      display: grid;
    }

    .editor:not(.full) .back :global(.chevron) {
      display: none;
    }

    .editor:not(.full) .back :global(.close) {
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

  .title.note {
    grid-template-columns: minmax(0, 1fr);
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
    /* one line sits in the middle of the status button; three lines at most. it reaches the box's top and
       bottom edges, so a longer title scrolling inside fades out there instead of stopping short and sharp */
    --fade: calc((2.5rem - 1.4em) / 2 + var(--space-1));
    margin: calc(-1 * var(--space-1)) 0;
    padding: var(--fade) var(--space-1);
    max-height: calc(3 * 1.4em + 2 * var(--fade));
    font-size: 1.1rem;
    line-height: 1.4;
    -webkit-mask-image: linear-gradient(transparent, black var(--fade), black calc(100% - var(--fade)), transparent);
    mask-image: linear-gradient(transparent, black var(--fade), black calc(100% - var(--fade)), transparent);
  }
</style>
