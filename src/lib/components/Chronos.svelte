<script lang="ts">
  import { CircleFadingPlus, RotateCwFadingClock, Undo2 } from '@lucide/svelte'
  import Popup from './Popup.svelte'
  import { hhmm } from '#lib/dates.ts'
  import { inRows } from '#lib/rows.ts'
  import { TIMERS } from '#lib/placeholders.ts'

  // chronos' popup: its timers, their total, and a new one (nothing behind them yet)
  let { open = $bindable(false) }: { open?: boolean } = $props()

  // chronos' timers (placeholders for now), in even rows, each with its time and share of the day
  const share = (minutes: number) => Math.round((minutes / 1440) * 100) // of the day, in %
  const rows = inRows(TIMERS)
  const total = TIMERS.reduce((sum, timer) => sum + share(timer.minutes), 0)
</script>

<Popup {open} onclose={() => (open = false)}>
  <div class="timers">
    {#each rows as row, index (index)}
      <ul>
        {#each row as timer (timer.name)}
          <li>
            <button type="button">
              <span class="name">{timer.name}</span>
              <span class="number">
                {share(timer.minutes)}<span class="unit">%</span>
                <span class="dot">•</span>
                {hhmm(timer.minutes)}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/each}
  </div>
  <div class="answers">
    <button type="button" class="no" aria-label="back" onclick={() => (open = false)}><Undo2 size={20} /></button>
    <!-- a new timer (nothing behind it yet) -->
    <!-- all the timers together, as a share of the day -->
    <span class="total" aria-label="all together, {total}%">
      <RotateCwFadingClock size={16} strokeWidth={1.5} aria-hidden="true" />
      <span class="number">{total}<span class="unit">%</span></span>
    </span>
    <button type="button" class="new-timer" aria-label="new timer"><CircleFadingPlus size={20} /></button>
  </div>
</Popup>

<style>
  /* chronos' popup: the same narrow margin all around, so its timers get the width */
  :global(dialog:has(.timers)) {
    width: 24rem; /* room for three timers a row */
    max-width: calc(100% - var(--space-3)); /* nearer the screen's edges than the browser's own limit */
    padding: var(--space-2);
  }

  /* a new timer: a light green */
  .answers .new-timer {
    background: color-mix(in srgb, var(--green) 18%, var(--surface));
    color: color-mix(in srgb, var(--green) var(--ink), black);
  }

  /* the timers' total, in the popup's bottom right corner */
  .total {
    position: absolute;
    right: var(--space-3);
    bottom: var(--space-3);
    display: flex;
    align-items: center;
    gap: 0.2rem;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  /* chronos' timers: a name, then its time and share of the day */
  .timers {
    display: grid;
    grid-template-columns: minmax(0, 1fr); /* rows no wider than the popup */
    gap: var(--space-1);
    margin: 0 0 var(--space-2);
  }

  /* a row's timers share its whole width */
  .timers ul {
    display: flex;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .timers li {
    flex: 1 1 0;
    min-width: 0;
  }

  /* a name too long for its timer ends in "…" */
  .timers .name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .timers button {
    display: grid;
    width: 100%;
    justify-items: center;
    padding: var(--space-2) var(--space-3);
    line-height: 1.4;
    border: none;
    border-radius: 1rem;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    white-space: nowrap;
    cursor: pointer;
  }

  .timers button:active {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
  }

  /* a percent sign, smaller than its number */
  .unit {
    font-size: 0.7em;
  }

  /* the second line, its share and time: a bit grey */
  .timers .number {
    color: var(--text-muted);
  }

  .timers .dot {
    color: var(--text-muted);
    font-size: 0.6em;
    vertical-align: 0.15em;
  }
</style>
