<script module lang="ts">
  export const ROOM = 64 // px: the bars' height and their gap to the bottom, kept clear under the notes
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
    Strikethrough,
    TextQuote
  } from '@lucide/svelte'
  import { dayOf, moveTo, timeOf, type Entry } from '#lib/data.svelte.ts'
  import { dayOfYear, hhmm, isoDay, pad } from '#lib/dates.ts'
  import { REMINDER } from '#lib/placeholders.ts'
  import { droplet } from '#lib/droplet.ts'
  import { COLORS } from '#lib/highlight.ts'
  import { code, heading, link, mark, rule, wrap } from '#lib/format.ts'

  // the editor's bottom: while the notes are typed, the editorbar (markdown, a tap away); otherwise, in the
  // corner, done (back), the reminder and the day
  let {
    entry,
    format,
    onback
  }: {
    entry: Entry
    format: (run: (view: EditorView) => void) => void // runs a change on the notes, and keeps them focused
    onback: () => void
  } = $props()

  // its day and time: 2026-12-13 (347), its day of the year, and 14:30 (60.4%), the share of the day
  const when = $derived.by(() => {
    const on = dayOf(entry)
    if (!on) return { day: '?', ordinal: '', time: '', share: '' } // no day yet
    const fraction = timeOf(entry)
    return {
      day: isoDay(on),
      ordinal: pad(dayOfYear(on), 3), // 001 … 366
      time: fraction === null ? '' : hhmm(Math.round(fraction * 1440)), // all day: one line
      share: fraction === null ? '' : (fraction * 100).toFixed(1)
    }
  })

  // the day button opens the system's date picker; a day picked moves the entry there (keeping its time)
  let picker: HTMLInputElement
  function pickDay() {
    try {
      picker.showPicker()
    } catch {
      picker.click() // (no showPicker: an older browser)
    }
  }
  function picked() {
    const [year, month, date] = picker.value.split('-').map(Number)
    if (year) moveTo(entry, new Date(year, month - 1, date))
  }

  // highlight: a tap, a plain highlight; two taps, or a long press, the colours to choose from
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
      hearts = true
    }, 450)
  }
  const unpress = () => clearTimeout(held)
  function highlight() {
    if (longPressed) return void (longPressed = false) // (the long press already opened them)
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
    { label: 'strikethrough', icon: Strikethrough, run: (view) => wrap(view, '~~') }
  ]
  const BLOCKS: { label: string; icon: Component; run: (view: EditorView) => void }[] = [
    { label: 'line', icon: SeparatorHorizontal, run: rule },
    { label: 'tasks', icon: ListTodo, run: (view) => mark(view, '- [ ] ') },
    { label: 'link', icon: Link, run: link },
    { label: 'code', icon: SquareCode, run: code },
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
  <!-- a reminder, so long before: in minutes, and as a share of the day (placeholder numbers for now) -->
  <button type="button" class="pill" aria-label="reminder" onclick={(event) => droplet(event.currentTarget)}>
    <BellRing size={20} strokeWidth={1.5} aria-hidden="true" />
    <span class="when">
      <span>{REMINDER.minutes} min</span>
      <span>{REMINDER.share}<span class="unit">%</span><small>({REMINDER.more}+)</small></span>
    </span>
  </button>
  <button
    type="button"
    class="pill"
    aria-label="day and time"
    onclick={(event) => {
      droplet(event.currentTarget)
      pickDay()
    }}
  >
    <CalendarClock size={20} strokeWidth={1.5} aria-hidden="true" />
    <span class="when">
      <span>
        {when.day}{#if when.ordinal}<small>({when.ordinal})</small>{/if}
      </span>
      {#if when.time}<span>
          {when.time}{#if when.share}<small>({when.share}<span class="unit">%</span>)</small>{/if}
        </span>{/if}
    </span>
    <input
      type="date"
      class="picker"
      tabindex="-1"
      aria-hidden="true"
      value={when.day === '?' ? '' : when.day}
      bind:this={picker}
      onchange={picked}
    />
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
  /* in the corner, a column: done on top, the reminder, then the day at the very bottom */
  .corner {
    position: absolute;
    right: calc(env(safe-area-inset-right) + var(--space-3));
    bottom: calc(var(--keyboard, 0px) + var(--inset));
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--space-2);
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

  /* the date picker the day button opens: there, but unseen */
  .picker {
    position: absolute;
    inset: 0;
    opacity: 0;
    pointer-events: none;
  }

  /* two lines tall always: with no time, the day alone sits in the middle */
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
    color: var(--text-muted);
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
