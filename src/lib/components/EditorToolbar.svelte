<script module lang="ts">
  export const ROOM = 64 // px: the bar's height and its gap to the bottom, kept clear under the notes
</script>

<script lang="ts">
  import { BellRing, CalendarClock, Ellipsis, Italic } from '@lucide/svelte'
  import { dayOf, timeOf, type Entry } from '#lib/data.svelte.ts'
  import { dayOfYear, hhmm, isoDay, pad } from '#lib/dates.ts'
  import { REMINDER } from '#lib/placeholders.ts'
  import { droplet } from '#lib/droplet.ts'

  // the glass bar floating over the bottom of an entry's notes (its buttons do nothing yet)
  let { entry }: { entry: Entry } = $props()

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
</script>

<!-- tapping it leaves the focus and cursor where they are -->
<div class="tools" role="toolbar" tabindex="-1" onmousedown={(event) => event.preventDefault()}>
  <button type="button" class="tool" aria-label="day and time">
    <CalendarClock size={20} strokeWidth={1.5} aria-hidden="true" />
    <span class="when">
      <span>
        {when.day}{#if when.ordinal}<small>({when.ordinal})</small>{/if}
      </span>
      {#if when.time}<span>
          {when.time}{#if when.share}<small>({when.share}<span class="unit">%</span>)</small>{/if}
        </span>{/if}
    </span>
  </button>
  <!-- a reminder, so long before: in minutes, and as a share of the day (placeholder numbers for now) -->
  <button type="button" class="tool" aria-label="reminder">
    <BellRing size={20} strokeWidth={1.5} aria-hidden="true" />
    <span class="when">
      <span>{REMINDER.minutes} min</span>
      <span>{REMINDER.share}<span class="unit">%</span><small>({REMINDER.more}+)</small></span>
    </span>
  </button>
  <!-- placeholders for now: text styles, and more -->
  <button type="button" class="tool icon-only" aria-label="text style">
    <Italic size={20} strokeWidth={1.5} aria-hidden="true" />
  </button>
  <button type="button" class="tool icon-only more" aria-label="more">
    <Ellipsis size={20} strokeWidth={1.5} aria-hidden="true" />
  </button>
</div>

<!-- while typing (the keyboard up), only text styles: a round button in the corner (a placeholder too) -->
<button
  type="button"
  class="styles"
  aria-label="text style"
  onmousedown={(event) => event.preventDefault()}
  onclick={(event) => droplet(event.currentTarget)}
>
  <Italic size={20} strokeWidth={1.75} aria-hidden="true" />
</button>

<style>
  /* floating over the notes' end, on glass */
  .tools {
    position: absolute;
    right: calc(env(safe-area-inset-right) + var(--space-3));
    bottom: calc(var(--keyboard, 0px) + var(--inset));
    left: calc(env(safe-area-inset-left) + var(--space-3));
    display: flex;
    gap: var(--space-1);
    max-width: 40rem;
    margin: 0 auto;
    padding: var(--space-1);
    border: 1px solid var(--field-border);
    border-radius: 1.25rem;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
  }

  .styles {
    position: absolute;
    right: calc(env(safe-area-inset-right) + var(--space-3));
    bottom: calc(var(--keyboard, 0px) + var(--inset) + var(--space-2));
    display: none;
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

  .styles:active {
    scale: 0.94;
  }

  /* on a phone, the keyboard is up while it types: the bar gives way to the round button */
  @media (pointer: coarse) {
    :global(.editor:focus-within) .tools {
      display: none;
    }

    /* (only in the notes: not while the title is typed) */
    :global(.editor:has(.cm-focused)) .styles {
      display: grid;
    }
  }

  .tool {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.4rem;
    padding: var(--space-1) 0.4rem;
    border: none;
    border-radius: 1rem;
    background: none;
    color: var(--text-muted);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .icon-only {
    justify-content: center;
    min-width: 2.5rem;
  }

  /* "more" at the far end */
  .more {
    margin-left: auto;
  }

  .tool:active {
    background: color-mix(in srgb, var(--text-muted) 14%, transparent);
  }

  .when {
    display: grid;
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
</style>
