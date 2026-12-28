<script module lang="ts">
  // px kept clear under the notes: the corner's three buttons (3rem each, 0.5rem apart) and a gap above
  // them, so the notes scroll up clear of them (and of the editing bar, lower)
  export const ROOM = 3 * 48 + 2 * 8 + 24
</script>

<script lang="ts">
  import type { Component } from 'svelte'
  import type { EditorView } from '@codemirror/view'
  import {
    BellRing,
    Bold,
    CalendarClock,
    CheckCheck,
    Heading,
    Highlighter,
    Italic,
    Link,
    List,
    ListOrdered,
    ListTodo,
    SeparatorHorizontal,
    SquareCode,
    Code,
    Strikethrough,
    Underline,
    EyeOff,
    TextQuote
  } from '@lucide/svelte'
  import { dayOf, reminders, timeOf, type Entry } from '#lib/data.svelte.ts'
  import { dayOfYear, hhmm, monthDay, pad } from '#lib/dates.ts'
  import { reminderDays, reminderLabel, reminderTime } from '#lib/entries.ts'
  import { droplet } from '#lib/droplet.ts'
  import { COLORS } from '#lib/highlight.ts'
  import { code, heading, link, mark, rule, wrap } from '#lib/format.ts'

  // the editor's bottom: while the notes are typed, the editorbar (markdown, a tap away); otherwise, in the
  // corner, done (back), the reminder and the day
  let {
    entry,
    format,
    onback,
    onday,
    onremind
  }: {
    entry: Entry
    format: (run: (view: EditorView) => void) => void // runs a change on the notes, and keeps them focused
    onback: () => void
    onday: () => void // the day button: its popup to pick a day
    onremind: () => void // the reminder button: its popup to pick how long before
  } = $props()

  // its reminders: when the first to ring rings, and the next (or, with more, how many more)
  const reminding = reminders(() => entry.id)
  const befores = $derived(reminding.rows.map((reminder) => reminder.before ?? 0))
  // when a reminder rings: its day (only if not the entry's own), its time and its share of that day; without
  // a day to count back from, how long before
  function ring(before: number) {
    const on = dayOf(entry)
    if (!on) return { day: '', time: reminderLabel(before), share: null }
    let fraction = (timeOf(entry) ?? 0) - reminderTime(before) / 10_000
    let days = reminderDays(before)
    if (fraction < 0) [fraction, days] = [fraction + 1, days + 1]
    const day = new Date(on.getFullYear(), on.getMonth(), on.getDate() - days)
    return {
      day: days ? monthDay(day, day.getFullYear() !== on.getFullYear()) : '',
      time: hhmm(Math.min(Math.round(fraction * 1440), 1439)),
      share: Math.round(fraction * 100)
    }
  }

  // its day and time: jan-30 (2027-030), its year and day of the year, and 16:48 (70.0%), the share of the day
  const when = $derived.by(() => {
    const on = dayOf(entry)
    if (!on) return null // no day yet: the icon alone
    const fraction = timeOf(entry)
    return {
      day: monthDay(on),
      ordinal: `${on.getFullYear()}-${pad(dayOfYear(on), 3)}`, // 001 … 366
      time: fraction === null ? '' : hhmm(Math.round(fraction * 1440)), // all day: one line
      share: fraction === null ? '' : (fraction * 100).toFixed(1)
    }
  })

  // highlight: a tap, a plain highlight; two taps, or a long press, the colours to choose from (or, shown, puts
  // them away)
  // (the red one with its "emoji look" mark, or it shows as a plain outline)
  const HEARTS = Object.keys(COLORS)
    .slice(0, 12)
    .map((heart) => (heart === '❤' ? '❤\uFE0F' : heart))
  let hearts = $state(false)
  let waiting: ReturnType<typeof setTimeout> | undefined
  let held: ReturnType<typeof setTimeout> | undefined
  let longPressed = false
  function press() {
    longPressed = false
    held = setTimeout(() => {
      longPressed = true
      hearts = !hearts
    }, 450)
  }
  const unpress = () => clearTimeout(held)
  function highlight() {
    if (longPressed) return void (longPressed = false) // (the long press already did)
    if (waiting) {
      clearTimeout(waiting)
      waiting = undefined
      hearts = !hearts
      return
    }
    waiting = setTimeout(() => {
      waiting = undefined
      format((view) => wrap(view, '=='))
    }, 300)
  }

  const STYLES: { label: string; icon: Component; run: (view: EditorView) => void }[] = [
    { label: 'bold', icon: Bold, run: (view) => wrap(view, '**') },
    { label: 'italic', icon: Italic, run: (view) => wrap(view, '_') },
    { label: 'strikethrough', icon: Strikethrough, run: (view) => wrap(view, '~~') },
    { label: 'underline', icon: Underline, run: (view) => wrap(view, '++') },
    { label: 'spoiler', icon: EyeOff, run: (view) => wrap(view, '||') }
  ]
  const BLOCKS: { label: string; icon: Component; run: (view: EditorView) => void }[] = [
    { label: 'code', icon: Code, run: (view) => wrap(view, '`') },
    { label: 'line', icon: SeparatorHorizontal, run: rule },
    { label: 'tasks', icon: ListTodo, run: (view) => mark(view, '- [ ] ') },
    { label: 'link', icon: Link, run: link },
    { label: 'code block', icon: SquareCode, run: code },
    { label: 'quote', icon: TextQuote, run: (view) => mark(view, '> ') },
    { label: 'heading', icon: Heading, run: heading },
    { label: 'list', icon: List, run: (view) => mark(view, '- ') },
    { label: 'numbered list', icon: ListOrdered, run: (view) => mark(view, '1. ') }
  ]

  // a tap ripples the button and runs its change
  const tap = (event: MouseEvent & { currentTarget: HTMLElement }, run: (view: EditorView) => void) => {
    droplet(event.currentTarget)
    format(run)
  }
</script>

<!-- when a reminder rings: dec-20 16:45 (70%), its day only when not the entry's own -->
{#snippet rings(before: number)}
  {@const at = ring(before)}
  <span>
    {#if at.day}{at.day}{/if}
    {at.time}{#if at.share !== null}<small>({at.share}<span class="unit">%</span>)</small>{/if}
  </span>
{/snippet}

<!-- tapping them leaves the focus and cursor where they are -->
<div class="corner" role="toolbar" aria-label="entry" tabindex="-1" onmousedown={(event) => event.preventDefault()}>
  <button
    type="button"
    class="done"
    aria-label="done"
    onclick={(event) => {
      droplet(event.currentTarget)
      onback()
    }}
  >
    <CheckCheck size={20} strokeWidth={2} aria-hidden="true" />
  </button>
  <!-- its reminder nearest its start: in words (and how many more), and as days and a share of the day
       (none: the icon alone) -->
  <button
    type="button"
    class="pill"
    class:bare={!befores.length}
    aria-label="reminder"
    onclick={(event) => {
      droplet(event.currentTarget)
      onremind()
    }}
  >
    <BellRing size={20} strokeWidth={1.5} aria-hidden="true" />
    {#if befores.length}
      <span class="when">
        {@render rings(befores[0])}
        {#if befores.length === 2}{@render rings(befores[1])}
        {:else if befores.length > 2}<span class="more">+{befores.length - 1}</span>{/if}
      </span>
    {/if}
  </button>
  <button
    type="button"
    class="pill"
    class:bare={!when}
    aria-label="day and time"
    onclick={(event) => {
      droplet(event.currentTarget)
      onday()
    }}
  >
    <CalendarClock size={20} strokeWidth={1.5} aria-hidden="true" />
    {#if when}
      <span class="when">
        <span>
          {when.day}<small>({when.ordinal})</small>
        </span>
        {#if when.time}<span>
            {when.time}{#if when.share}<small>({when.share}<span class="unit">%</span>)</small>{/if}
          </span>{/if}
      </span>
    {/if}
  </button>
</div>

<div
  class="editorbar"
  role="toolbar"
  aria-label="text style"
  tabindex="-1"
  onmousedown={(event) => event.preventDefault()}
>
  {#if hearts}
    <!-- the highlight's colours -->
    <div class="hearts" data-scroll>
      {#each HEARTS as heart (heart)}
        <button
          type="button"
          class="heart"
          aria-label="highlight {heart}"
          onclick={() => {
            hearts = false
            format((view) => wrap(view, `==${heart}`, '=='))
          }}
        >
          <span class="swatch" style:background={COLORS[heart.replace('\uFE0F', '')]}></span>
        </button>
      {/each}
    </div>
  {/if}
  <div class="tools" data-scroll>
    {#each STYLES as style (style.label)}
      <button type="button" class="tool" aria-label={style.label} onclick={(event) => tap(event, style.run)}>
        <style.icon size={20} strokeWidth={1.5} aria-hidden="true" />
      </button>
    {/each}
    <button
      type="button"
      class="tool"
      class:open={hearts}
      aria-label="highlight (twice: its colour)"
      onpointerdown={press}
      onpointerup={unpress}
      onpointerleave={unpress}
      onpointercancel={unpress}
      oncontextmenu={(event) => event.preventDefault()}
      onclick={(event) => {
        droplet(event.currentTarget)
        highlight()
      }}
    >
      <Highlighter size={20} strokeWidth={1.5} aria-hidden="true" />
    </button>
    {#each BLOCKS as block (block.label)}
      <button type="button" class="tool" aria-label={block.label} onclick={(event) => tap(event, block.run)}>
        <block.icon size={20} strokeWidth={1.5} aria-hidden="true" />
      </button>
    {/each}
  </div>
</div>

<style>
  /* how many reminders more than the one shown */
  .more {
    color: var(--text-muted);
  }

  /* in the corner, a column: done on top, the reminder, then the day at the very bottom */
  .corner {
    position: absolute;
    right: calc(env(safe-area-inset-right) + var(--space-3));
    bottom: calc(var(--keyboard, 0px) + var(--inset));
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--space-2);
    pointer-events: none; /* as wide as its widest button: around the others, a tap goes to the notes */
  }

  .corner > :global(*) {
    pointer-events: auto;
  }

  /* done: round, in the accent */
  .done {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border: none;
    border-radius: 50%;
    /* (an image: the droplet's tint, a background color, stays under it) */
    background-image: linear-gradient(
      color-mix(in srgb, var(--accent) var(--ink), black),
      color-mix(in srgb, var(--accent) var(--ink), black)
    );
    color: var(--surface);
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.25);
    cursor: pointer;
  }

  /* the reminder and the day: glass pills */
  .pill {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    height: 3rem; /* as tall as done */
    padding: 0 var(--space-3) 0 0.75rem;
    border: 1px solid var(--field-border);
    border-radius: 1.5rem;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    color: var(--text-muted);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .done:active,
  .pill:active {
    scale: 0.96;
  }

  /* two lines tall always: with no time, the day alone sits in the middle */
  /* no day: a round button, the icon alone */
  .pill.bare {
    width: 3rem;
    padding: 0;
    justify-content: center;
  }

  .when {
    display: grid;
    align-content: center;
    min-height: 2.6em; /* two lines */
    white-space: nowrap; /* each line stays one line */
    color: var(--text);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
    line-height: 1.3;
  }

  /* a percent sign, smaller than its number */
  .unit {
    font-size: 0.7em;
  }

  .when small {
    margin-left: 0.3em;
    color: color-mix(in srgb, var(--text) 50%, var(--text-muted)); /* between muted and full: easier to read */
    font-size: 0.75rem;
  }

  /* the editorbar: on glass over the notes' end, above the keyboard; it scrolls sideways when it's too wide */
  .editorbar {
    position: absolute;
    right: calc(env(safe-area-inset-right) + var(--space-3));
    bottom: calc(var(--keyboard, 0px) + var(--inset));
    left: calc(env(safe-area-inset-left) + var(--space-3));
    display: none;
    max-width: 40rem;
    margin: 0 auto;
    border: 1px solid var(--field-border);
    border-radius: 1.25rem;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
  }

  /* while the notes are typed: the editorbar, not the corner */
  :global(.editor:has(.cm-focused)) .editorbar {
    display: block;
  }

  :global(.editor:has(.cm-focused)) .corner {
    display: none;
  }

  .tools {
    touch-action: pan-x; /* a finger scrolls it sideways (marked data-scroll, so the app lets it) */
    display: flex;
    gap: 2px;
    padding: var(--space-1);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .tools::-webkit-scrollbar {
    display: none;
  }

  .tool {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 1rem;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .tool:active,
  .tool.open {
    background: color-mix(in srgb, var(--text-muted) 14%, transparent);
  }

  /* the hearts, a row over the tools */
  .hearts {
    touch-action: pan-x; /* a finger scrolls it sideways (marked data-scroll, so the app lets it) */
    display: flex;
    gap: 2px;
    padding: var(--space-1) var(--space-1) 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .heart {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    padding: 0;
    border: none;
    border-radius: 0.6rem;
    background: none;
    cursor: pointer;
  }

  /* each colour: a little rounded rectangle (an edge, so black and white show on any background) */
  .swatch {
    width: 1.6rem;
    height: 1.1rem;
    border-radius: 0.3rem;
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--text) 25%, transparent);
  }

  .heart:active {
    background: color-mix(in srgb, var(--text-muted) 14%, transparent);
  }
</style>
