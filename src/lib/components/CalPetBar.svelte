<script lang="ts">
  import { Carrot, ClockArrowRight, Minus, TriangleAlert } from '@lucide/svelte';
  import Muscle from '#lib/icons/Muscle.svelte';
  import Sleep from '#lib/icons/Sleep.svelte';
  import Calendar from './Calendar.svelte';
  import Pet from './Pet.svelte';
  import Nutrition from './Nutrition.svelte';
  import { droplet } from '#lib/droplet.ts';
  import { day, shiftMonth } from '#lib/selected.svelte.ts';

  // day of the year of the selected day, always 3 digits: 001 … 366
  const ordinal = $derived.by(() => {
    const { selected } = day;
    const first = new Date(selected.getFullYear(), 0, 1);
    const days = Math.round((selected.getTime() - first.getTime()) / 86_400_000) + 1;
    return String(days).padStart(3, '0');
  });

  // placeholders until there is real data
  const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

  // sleep as a share of the day: 29–38% (7–9 hours) is healthy, otherwise a warning (half of the time)
  const sleep = Math.random() < 0.5 ? TriangleAlert : 29 + Math.floor(Math.random() * 10);
  // exercise: none, coming up, done (a share of the day, 1–9%), or a warning
  const exercise = pick([Minus, ClockArrowRight, 1 + Math.floor(Math.random() * 9), TriangleAlert]);

  // nutrition: fiber, carbs, protein, fat, each 0 (none yet), 1 (low), 2 (fair) or 3 (good)
  const nutrients = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4));

  const actions = [
    { label: 'sleep', icon: Sleep, color: 'var(--purple)', value: sleep, unit: '%' },
    { label: 'nutrition', icon: Carrot, color: 'var(--orange)', value: 'pies' as const },
    { label: 'exercise', icon: Muscle, color: 'var(--green)', value: exercise, unit: '%' }
  ];
</script>

<section class="calpetbar">
  <Calendar selected={day.selected} onpick={(date) => (day.selected = date)} onmonth={shiftMonth} />

  <div class="pet-side">
    <div class="pet-area">
      <!-- behind the pet, at the top centre of the area above the line -->
      <p class="ordinal" aria-label="day {Number(ordinal)} of the year">{ordinal}</p>
      <div class="pet"><Pet /></div>
    </div>
    <hr />
    <div class="actions">
      {#each actions as action (action.label)}
        <button
          type="button"
          class="chip"
          style:--chip-color={action.color}
          aria-label={action.label}
          onclick={(event) => droplet(event.currentTarget)}
        >
          <action.icon size={20} strokeWidth={1.5} color={action.color} aria-hidden="true" />
          {#if action.value === 'pies'}
            <Nutrition levels={nutrients} />
          {:else if typeof action.value === 'number'}
            <span class="value">{action.value}{#if action.unit}<small class="unit">{action.unit}</small>{/if}</span>
          {:else}
            <!-- a state shown as an icon; only the warning is red -->
            <action.value class={action.value === TriangleAlert ? 'state warning' : 'state'} size={16} strokeWidth={2} aria-hidden="true" />
          {/if}
        </button>
      {/each}
    </div>
  </div>
</section>

<style>
  /* the same room on both sides (16px from the screen edge, with the header's own padding) */
  .calpetbar {
    display: flex;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
    padding: 0 var(--space-2);
  }

  .pet-side {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .pet-area {
    position: relative;
    isolation: isolate; /* keeps the number just behind the pet, not behind the page */
    flex: 1; /* fills everything above the line, so the number sits at its very top */
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 100%;
  }

  .pet {
    /* the largest square that keeps the bar as short as the calendar */
    width: 130px;
    height: 130px;
  }

  .ordinal {
    position: absolute;
    top: 0.25rem;
    left: 0;
    right: 0;
    z-index: -1;
    margin: 0;
    font-size: 4.75rem;
    font-weight: 100;
    /* thinner than the font's thinnest weight: a background-colored outline trims each stroke */
    -webkit-text-stroke: 0.75px var(--bg);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.1em;
    text-indent: -0.1em; /* balances the space letter-spacing removes after the last digit */
    line-height: 1;
    text-box: trim-both cap alphabetic;
    text-align: center;
    color: color-mix(in srgb, var(--text-muted) 45%, transparent);
  }

  hr {
    width: 100%;
    margin: 0;
    border: none;
    border-top: 1px solid var(--border);
  }

  .actions {
    display: flex;
    width: 100%;
    margin-top: var(--space-2);
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-1);
  }

  .value {
    text-box: trim-both cap alphabetic;
  }

  .unit {
    font-size: 0.7em;
  }

  .chip :global(.state) {
    color: var(--text-muted);
  }

  .chip :global(.warning) {
    color: var(--red);
  }

  .chip {
    flex: 1;
    background: color-mix(in srgb, var(--glass) 25%, transparent); /* same as the tabbar pills */
    gap: 0.2rem;
    height: 2.5rem;
    padding: 0 0.25rem;
    font-size: 0.85rem;
    line-height: 1;
  }

  /* with a mouse, a chip lights up in its own colour */
  @media (hover: hover) and (pointer: fine) {
    .chip:hover {
      background: color-mix(in srgb, var(--chip-color) 20%, transparent);
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  .chip:active {
    background: color-mix(in srgb, var(--chip-color) 20%, transparent);
  }
</style>
