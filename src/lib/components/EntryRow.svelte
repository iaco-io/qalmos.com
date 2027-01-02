<script module lang="ts">
  import { addDays, hhmm, monthDay, sameDay } from '#lib/dates.ts'
  import { pair } from '#lib/colors.ts'
  import { dayOf, notebooks, type Entry } from '#lib/data.svelte.ts'
  import { day } from '#lib/ui.svelte.ts'

  // a question an entry's buttons ask with a long press, shown in a dialog
  export type Question = 'delete' | 'delete all' | 'shred' | 'shred all' | 'date' | 'folder' | 'remind'

  export const isToday = (entry: Entry) => {
    const on = dayOf(entry)
    return on !== null && sameDay(on, day.today)
  }

  // where the day button sends an entry: to today, or to tomorrow when it's already today
  export const target = (entry: Entry) => (isToday(entry) ? addDays(day.today, 1) : day.today)
</script>

<script lang="ts">
  import { on } from 'svelte/events'
  import { listen } from '#lib/gestures.ts'
  import { hold } from '#lib/hold.ts'
  import {
    Archive,
    ArchiveRestore,
    CalendarDays,
    Check,
    FolderInput,
    Notebook,
    Shredder,
    Sun,
    Trash2,
    TrashOff,
    Undo2,
    Wind,
    X
  } from '@lucide/svelte'
  import Tomorrow from '#lib/icons/Tomorrow.svelte'
  import { openEntry } from './Editor.svelte'
  import { lifting } from '#lib/reorder.svelte.ts'
  import { moveTo, timeOf, toggleArchived, toggleCanceled, toggleDone, toggleFocus, untrash } from '#lib/data.svelte.ts'

  // one entry of a list: swiped right it's done (or open again); swiped left, its buttons show
  let {
    entry,
    opened = $bindable(),
    trash = false,
    withDay = false,
    onask
  }: {
    entry: Entry
    opened: string | null // the entry whose buttons are shown (one at a time)
    trash?: boolean // in the trash: the first button takes it out
    withDay?: boolean // its day shows above its time (the overdue entries, the future)
    onask: (what: Question) => void
  } = $props()

  // its time as hh:mm, or empty for the whole day
  function time() {
    const fraction = timeOf(entry)
    if (fraction === null) return ''
    return hhmm(Math.round(fraction * 1440))
  }

  // into focus, or out of it; focus full (5): the button shakes, nothing else
  let full = $state(false)
  async function focus() {
    if ((await toggleFocus(entry)) === false) {
      full = true
      setTimeout(() => (full = false), 400)
    }
  }

  // a note (an entry in a notebook) with a day: it shows in the agenda, marked as one
  const books = notebooks()
  const book = $derived(entry.start === null ? undefined : books.rows.find((book) => book.id === entry.folder))
  const note = $derived(book !== undefined)
  const inks = $derived(pair(book?.color ?? null)) // its notebook's color: a line and a fill

  // its day, short ("dec-10"; "2025-dec-10" in another year)
  function date() {
    const on = dayOf(entry)
    return on ? monthDay(on, on.getFullYear() !== day.today.getFullYear()) : ''
  }

  const QUIET = 150 // ms without trackpad movement that end a two-finger swipe
  const SLOP = 10 // px before a move counts as a swipe (or a scroll)
  const ENOUGH = 50 // px of swipe to the right that toggle the entry on release
  const TOGGLE = 50 // px of swipe to the left that open the buttons (and to the right that close them)
  const ACTIONS = 3 * 68 // px of the buttons a swipe to the left reveals

  // this entry being swiped, and where it is (right: towards done; left: showing the buttons)
  let swipe = $state<{ dx: number } | null>(null)
  let handled = false // the click that follows a swipe does nothing

  function swipeable() {
    return (element: HTMLElement) => {
      let start: { x: number; y: number; from: number; button: boolean; left?: boolean } | null = null
      let quiet: ReturnType<typeof setTimeout> | undefined
      let spent = false // a trackpad swipe ended, its momentum still arriving

      // the fingers went quiet: the swipe ends; once its momentum is quiet too, a new one can start
      const quieted = () => {
        if (spent) return void (spent = false)
        finish()
        spent = true
        quiet = setTimeout(quieted, QUIET)
      }

      const finish = () => {
        // a swipe, or a tap that closes the buttons, isn't a tap that opens the entry
        handled = swipe !== null || (start !== null && start.from < 0)
        if (swipe) {
          if (swipe.dx >= ENOUGH && !note) toggleDone(entry)
          // 50px towards the other side opens (or closes) the buttons
          opened = swipe.dx < (opened === entry.id ? -ACTIONS + TOGGLE : -TOGGLE) ? entry.id : null
        } else if (start && !start.button && opened === entry.id) opened = null // a tap closes the buttons
        start = null
        swipe = null
      }

      return listen(
        // a plain tap on the entry (not on its buttons) opens its editor
        on(element, 'click', (event) => {
          if (handled) return void (handled = false)
          if ((event.target as Element).closest('button')) return
          openEntry(entry)
        }),
        on(element, 'pointerdown', (event) => {
          const button = !!(event.target as Element).closest('.actions')
          if (button && opened !== entry.id) return
          start = { x: event.clientX, y: event.clientY, from: opened === entry.id ? -ACTIONS : 0, button }
        }),
        on(element, 'pointermove', (event) => {
          if (!start) return
          if (lifting.id) return void (start = null) // being moved by hand, not swiped
          const moved = event.clientX - start.x
          if (!swipe) {
            if (Math.abs(event.clientY - start.y) > SLOP) return void (start = null) // a scroll
            if (Math.abs(moved) < SLOP) return
            element.setPointerCapture(event.pointerId)
          }
          // a swipe keeps the side it started on (from the open buttons: the left) until released
          if (!swipe) start.left = start.from < 0 || moved < 0
          const dx = Math.max(start.from + moved, -ACTIONS) // the buttons stop once fully shown
          swipe = { dx: start.left || note ? Math.min(dx, 0) : Math.max(dx, 0) } // (a note is never done)
        }),
        on(element, 'pointerup', finish),
        on(element, 'pointercancel', () => {
          start = null
          swipe = null
        }),
        // two fingers on a trackpad: the same swipe, ending when the fingers go quiet
        on(
          element,
          'wheel',
          (event) => {
            if (!swipe && !spent && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return // a scroll
            event.preventDefault()
            clearTimeout(quiet)
            quiet = setTimeout(quieted, QUIET)
            if (spent) return // the momentum of a swipe already done
            if (!swipe)
              start = {
                x: 0,
                y: 0,
                from: opened === entry.id ? -ACTIONS : 0,
                button: false,
                left: opened === entry.id || event.deltaX > 0
              }
            const dx = Math.max((swipe?.dx ?? start!.from) - event.deltaX, -ACTIONS)
            swipe = { dx: start!.left || note ? Math.min(dx, 0) : Math.max(dx, 0) }
          },
          { passive: false }
        ),
        () => clearTimeout(quiet)
      )
    }
  }

  // where the entry sits now
  const offset = $derived(swipe ? swipe.dx : opened === entry.id ? -ACTIONS : 0)

  function act(action: () => unknown) {
    opened = null
    action()
  }

  // a long press on a button asks instead (and its click then does nothing)
  const ask = (what: Question) =>
    hold(() => {
      opened = null
      onask(what)
    })
</script>

<li
  class="entry"
  class:done={entry.status === 'done'}
  class:canceled={entry.status === 'canceled'}
  data-id={entry.id}
  {@attach swipeable()}
>
  <span
    class="fill"
    class:moving={swipe !== null}
    style:width="{Math.max(offset, 0)}px"
    style:opacity={Math.min(Math.max(offset, 0) / ENOUGH, 1)}
  >
    <span
      class="mark"
      class:enough={offset >= ENOUGH}
      style:scale={0.3 + 0.7 * Math.min(Math.max(offset, 0) / ENOUGH, 1)}
    >
      {#if entry.status === 'open'}<Check size={16} />{:else}<Undo2 size={16} />{/if}
    </span>
  </span>
  <span class="line" class:moving={swipe !== null} style:translate="{Math.max(offset, 0)}px 0">
    {#if entry.status !== 'open'}
      <button
        type="button"
        class="status"
        aria-label={entry.status === 'canceled' ? 'mark done' : 'cancel'}
        onclick={() => toggleCanceled(entry)}
      >
        {#if entry.status === 'done'}<Check size={16} />{:else}<X size={16} />{/if}
      </button>
    {/if}
    {#if note}<Notebook
        class="note"
        size={14}
        strokeWidth={1.75}
        style={inks ? `--line: ${inks.line}; --fill: ${inks.fill}` : undefined}
        aria-label="note"
      />{/if}
    {#if withDay}
      <span class="time when">
        <span>{date()}</span>{#if time()}<span>{time()}</span>{/if}
      </span>
    {:else if time()}<span class="time">{time()}</span>{/if}
    <span class="title">{entry.title}</span>
  </span>
  <span
    class="actions"
    class:moving={swipe !== null}
    style:translate="{ACTIONS + Math.min(offset, 0)}px 0"
    inert={offset >= 0}
  >
    {#if trash}
      <button
        type="button"
        class="untrash"
        aria-label="out of the trash"
        {@attach ask('shred')}
        onclick={() => act(() => untrash(entry))}
      >
        <TrashOff size={20} />
        <Shredder class="hint" size={11} strokeWidth={2} aria-hidden="true" />
      </button>
    {:else}
      <button
        type="button"
        class="archive"
        {@attach ask('delete')}
        aria-label={entry.archivedSol3 === null ? 'archive' : 'unarchive'}
        onclick={() => act(() => toggleArchived(entry))}
      >
        {#if entry.archivedSol3 === null}<Archive size={20} />{:else}<ArchiveRestore size={20} />{/if}
        <Trash2 class="hint" size={11} strokeWidth={2} aria-hidden="true" />
      </button>
    {/if}
    <!-- into focus (tasks and notes alike), or out of it; held, it moves the entry to a folder or notebook -->
    <button
      type="button"
      class="cancel"
      class:focused={entry.focus !== null}
      class:full
      aria-label={entry.focus === null ? 'into focus' : 'out of focus'}
      aria-pressed={entry.focus !== null}
      {@attach ask('folder')}
      onclick={() => act(focus)}
    >
      <Wind size={20} />
      <FolderInput class="hint" size={11} strokeWidth={2} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="tomorrow"
      aria-label={isToday(entry) ? 'move to tomorrow' : 'move to today'}
      {@attach ask('date')}
      onclick={() => act(() => moveTo(entry, target(entry)))}
    >
      {#if isToday(entry)}<Tomorrow size={20} />{:else}<Sun size={20} />{/if}
      <CalendarDays class="hint" size={11} strokeWidth={2} aria-hidden="true" />
    </button>
  </span>
</li>

<style>
  .entry {
    position: relative;
    box-shadow: 0 1px 6px color-mix(in srgb, var(--text) 4%, transparent); /* a very soft lift */
    isolation: isolate;
    overflow: hidden;
    touch-action: pan-y; /* vertical scrolling stays the browser's, sideways is ours */
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: 0.75rem;
    background: color-mix(in srgb, var(--glass) 25%, transparent);
  }

  /* the swipe's filling: a soft mint that follows the finger, pushing the entry along */
  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: -1;
    display: flex;
    align-items: center;
    padding-left: var(--space-3);
    background: linear-gradient(to right, color-mix(in srgb, var(--accent) 24%, transparent), transparent);
    transition:
      width 0.25s ease-out,
      opacity 0.25s ease-out;
  }

  .line {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    min-width: 0;
    transition: translate 0.25s ease-out;
  }

  .moving {
    transition: none;
  }

  /* a check (or undo) shows in the space left behind, mint once far enough */
  .mark {
    display: grid;
    color: color-mix(in srgb, var(--accent) 45%, transparent);
    transition: color 0.15s; /* grows with the swipe, full size once far enough */
  }

  /* the buttons a swipe to the left brings in from the right */
  .actions {
    position: absolute;
    inset: 0 0 0 auto;
    display: flex;
    width: 204px; /* ACTIONS */
    transition: translate 0.25s ease-out;
  }

  .actions button {
    flex: 1;
    display: grid;
    place-items: center;
    border: none;
    background: color-mix(in srgb, var(--back, var(--color)) var(--tint, 14%), var(--bg));
    color: color-mix(in srgb, var(--color) var(--button-ink, var(--ink)), black);
    cursor: pointer;
  }

  .actions.moving {
    transition: none;
  }

  .untrash {
    --color: var(--red);
    --tint: 18%;
  }

  /* a little icon in the corner hints at what holding the button does */
  .actions button {
    position: relative;
  }

  .actions :global(.hint) {
    position: absolute;
    right: 0.3rem;
    bottom: 0.25rem;
    opacity: 0.75;
  }

  .archive :global(.hint) {
    color: color-mix(in srgb, var(--red) var(--ink), black);
  }

  .archive {
    --color: var(--purple);
    --tint: 24%;
  }

  .cancel {
    --color: var(--blue); /* focus's own color */
    --tint: 24%;
  }

  /* already in focus: the button full */
  .cancel.focused {
    --tint: 60%;
  }

  /* focus is full: a small shake */
  .cancel.full {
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

  .tomorrow {
    --color: var(--orange);
    --back: var(--yellow); /* an orange sun on a yellow sky */
    --tint: 45%;
    --button-ink: max(var(--ink), 85%); /* orange darkens badly: only as much as needed */
  }

  /* on dark, all three are the same quiet tint (and yellow glares: orange instead) */
  @media (prefers-color-scheme: dark) {
    .actions button {
      --tint: 13%;
    }

    .tomorrow {
      --back: var(--orange);
    }
  }

  @media (hover: hover) and (pointer: fine) {
    .actions button:hover {
      background: color-mix(in srgb, var(--back, var(--color)) calc(var(--tint, 14%) + 10%), var(--bg));
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  .actions button:active {
    background: color-mix(in srgb, var(--back, var(--color)) calc(var(--tint, 14%) + 10%), var(--bg));
  }

  /* a done or canceled entry shows its status at the start: tapping it switches between done and canceled */
  .status {
    flex-shrink: 0;
    align-self: stretch;
    display: grid;
    place-items: center;
    width: 2.5rem;
    margin: calc(-1 * var(--space-2)) 0 calc(-1 * var(--space-2)) calc(-1 * var(--space-3));
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    cursor: pointer;
  }

  .canceled .status {
    color: var(--red);
  }

  /* a done entry keeps the green from the side, and its check */
  .entry.done {
    background:
      linear-gradient(to right, color-mix(in srgb, var(--accent) 24%, transparent), transparent 6rem),
      color-mix(in srgb, var(--glass) 25%, transparent);
  }

  .entry.canceled {
    background:
      linear-gradient(to right, color-mix(in srgb, var(--red) 18%, transparent), transparent 6rem),
      color-mix(in srgb, var(--glass) 25%, transparent);
  }

  .mark.enough {
    color: var(--accent);
  }

  .time {
    flex-shrink: 0;
    min-width: 2.75rem;
    color: var(--text-muted);
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }

  /* a note with a day, out in the agenda: its notebook's mark, before all */
  .line :global(.note) {
    flex-shrink: 0;
    align-self: center;
    color: var(--text-muted);
    stroke: var(--line, currentColor); /* its notebook's color, as a line and a softer fill (none: plain) */
    fill: var(--fill, none);
    fill-opacity: 0.6;
  }

  .title {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  /* finished: faded, not struck through */
  .done .title,
  .canceled .title,
  .done .time,
  .canceled .time {
    color: color-mix(in srgb, var(--text-muted) 45%, transparent);
  }

  /* in the overdue entries: the day they were on, above their time */
  /* its day over its time: tight, so a one-line entry's row stays as tall as any other */
  .when {
    display: inline-grid;
    justify-items: center;
    align-self: center; /* (the line aligns by baseline: that pushed it down) */
    line-height: 1;
  }
</style>
