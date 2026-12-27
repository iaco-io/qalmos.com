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
  import type { EditorView } from '@codemirror/view'
  import { paint } from '#lib/colors.ts'
  import { touchDrag } from '#lib/gestures.ts'
  import { growing } from '#lib/textarea.ts'
  import EntryPopups from './EntryPopups.svelte'
  import Sheet from './Sheet.svelte'
  import EditorToolbar, { ROOM } from './EditorToolbar.svelte'
  import BrowserPicker from './BrowserPicker.svelte'
  import SearchBar from './SearchBar.svelte'
  import type { Question } from './EntryRow.svelte'
  import {
    Archive,
    CircleFadingPlay,
    Check,
    ChevronDown,
    ChevronUp,
    Folder,
    FolderInput,
    Inbox,
    Notebook,
    Maximize2,
    Minimize2,
    Plus,
    Square,
    Trash2,
    Wind,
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
    toggleFocus,
    type Status
  } from '#lib/data.svelte.ts'

  // an entry's own editor, on a sheet (sliding in from the right, swiped away from the left edge).
  // every change saves itself
  let { entry }: { entry: Entry } = $props()

  const details = entryDetails(() => entry.id)
  const saved = $derived(details.rows[0])

  // into focus, or out of it
  let full = $state(false)
  async function focus() {
    if (saved && (await toggleFocus(saved)) === false) {
      full = true
      setTimeout(() => (full = false), 400)
    }
  }

  // what's typed is the truth while the screen is open (saving trims; the field doesn't)
  let title = $state(untrack(() => entry.title ?? ''))
  let description = $state<string | null>(null) // until it has loaded
  $effect(() => {
    if (description === null && saved) description = saved.description ?? ''
  })
  // the description's editor (CodeMirror, loaded only when an editor opens: it's large)
  const loading = import('./DescriptionEditor.svelte')
  type Found = { count: number; current: number }
  let notes = $state<{
    focusEnd: () => void
    format: (run: (view: EditorView) => void) => void
    find: (change: { text: string } | { step: number }) => Found
  }>()

  // finding words in the notes: a bar pulled down at the very top; how many places, and which one is shown
  const finding = $state({ open: false, text: '' })
  let found = $state<Found>({ count: 0, current: 0 })
  $effect(() => {
    const text = finding.text
    if (notes) found = untrack(() => notes!.find({ text }))
  })
  const step = (by: number) => notes && found.count && (found = notes.find({ step: by }))
  let sheet = $state<{ leave: () => void }>()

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
  // a tap on the page's empty space goes on to the end of the notes; the field being typed in keeps the
  // focus until then (left on the press, it'd bring back the toolbar it hides, under the finger)
  const onPage = (event: Event) => event.target instanceof Element && event.target.matches('.page')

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

  // where it lives, shown on the right of the top bar: inbox, archive, trash, its folder or its notebook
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
    // in its own colour, if it has one
    if (folder) return { icon: Folder, color: paint(folder.color) ?? 'var(--text-muted)', name: folder.name ?? '' }
    const book = books.rows.find((book) => book.id === list)
    return book ? { icon: Notebook, color: paint(book.color) ?? 'var(--text-muted)', name: book.name ?? '' } : null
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

  // a slide down, from the middle to the bottom (near the keyboard), puts the keyboard away
  // (not while selecting text, in the title or in the notes: the system then takes the touch over; nor for the
  // find bar, whose pull down opens it, focused)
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
          const finding = typing instanceof Element && typing.closest('.search')
          if (
            typing instanceof HTMLElement &&
            element.contains(typing) &&
            !finding &&
            !selecting &&
            dy > DOWN &&
            y > bottom * 0.75
          )
            typing.blur()
        }
      },
      { axis: 'y', steep: 2 }
    )
</script>

<Sheet
  bind:this={sheet}
  class="editor"
  side={!editor.full}
  onleave={saveNow}
  onclosed={() => (editor.entry = null)}
  onclick={(event) => onPage(event) && notes?.focusEnd()}
  onmousedown={(event) => onPage(event) && event.preventDefault()}
  {@attach keyboardAway}
>
  {#snippet top()}
    <SearchBar search={finding} tag="div" onenter={() => step(1)}>
      {#snippet before()}<span class="found">{found.current}/{found.count}</span>{/snippet}
      {#snippet after()}
        <!-- (pressing them keeps the field focused: the keyboard stays) -->
        <button
          type="button"
          class="icon"
          aria-label="the one before"
          onmousedown={(event) => event.preventDefault()}
          onclick={() => step(-1)}
        >
          <ChevronUp size={20} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          class="icon"
          aria-label="the next one"
          onmousedown={(event) => event.preventDefault()}
          onclick={() => step(1)}
        >
          <ChevronDown size={20} strokeWidth={1.5} />
        </button>
      {/snippet}
    </SearchBar>
  {/snippet}

  {#snippet end()}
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
    <!-- into focus (wind and a plus), or out of it (in focus: the wind alone, lit blue); the same width either way;
         focus full: a small shake -->
    {#if saved && !saved.isDeleted}
      <button
        type="button"
        class="focus"
        class:focused={saved.focus !== null}
        class:full
        aria-label={saved.focus === null ? 'into focus' : 'out of focus'}
        aria-pressed={saved.focus !== null}
        onclick={focus}
      >
        <Wind size={18} strokeWidth={1.5} />{#if saved.focus === null}<Plus size={12} strokeWidth={2} />{/if}
      </button>
    {/if}
    <!-- on a wide screen: fill it, or go back to the right side -->
    <button
      type="button"
      class="icon size"
      aria-label={editor.full ? 'beside the agenda' : 'full screen'}
      onclick={() => (editor.full = !editor.full)}
    >
      {#if editor.full}<Minimize2 size={18} strokeWidth={1.5} />{:else}<Maximize2 size={18} strokeWidth={1.5} />{/if}
    </button>
  {/snippet}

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

  {#snippet footer()}
    {#if saved}
      <EditorToolbar
        entry={saved}
        format={(run) => notes?.format(run)}
        onback={() => sheet?.leave()}
        onday={() => (asking = { what: 'date', entry: saved })}
        onremind={() => (asking = { what: 'remind', entry: saved })}
      />
    {/if}
  {/snippet}
</Sheet>

<EntryPopups bind:asking entries={[]} />
<BrowserPicker />

<style>
  /* how many places the words are found, and which one is shown: 3/12 */
  .found {
    color: var(--text-muted);
    font-size: 0.9rem;
    font-variant-numeric: tabular-nums;
  }

  /* only on a wide screen, where the editor sits beside the agenda */
  .icon.size {
    display: none;
  }

  /* a plain round icon button */
  /* focus: always as wide, lit blue while the entry is in focus */
  .focus {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1px;
    flex-shrink: 0;
    width: 3rem;
    height: 2.25rem;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .focus.focused {
    background: color-mix(in srgb, var(--blue) 22%, transparent);
    color: var(--blue);
  }

  .focus.full {
    animation: shake 0.4s;
  }

  @keyframes shake {
    25%,
    75% {
      translate: -3px 0;
    }
    50% {
      translate: 3px 0;
    }
  }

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

  @media (min-width: 900px) {
    .icon.size {
      display: grid;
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

  /* one line sits in the middle of the status button; a longer title grows, all of it shown (the page
     scrolls, with the title in it) */
  .title textarea {
    --edge: calc((2.5rem - 1.4em) / 2 + var(--space-1));
    margin: calc(-1 * var(--space-1)) 0;
    padding: var(--edge) var(--space-1);
    overflow: hidden;
    font-size: 1.1rem;
    line-height: 1.4;
  }
</style>
