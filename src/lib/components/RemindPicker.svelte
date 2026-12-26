<script lang="ts">
  import { reminderOf, reminderParts } from '#lib/entries.ts'
  import { pad } from '#lib/dates.ts'
  import Wheel from './Wheel.svelte'

  // how long before its start a reminder comes: days, hours and minutes (15 by 15), each a wheel
  let { remind = $bindable() }: { remind: number } = $props()

  const DAYS = 22 // 0 to 21
  const parts = $derived(reminderParts(remind))
</script>

<div class="dhm">
  <Wheel
    count={DAYS}
    bind:value={() => parts.days, (days) => (remind = reminderOf(days, parts.hours, parts.minutes))}
    text={pad}
  />
  <span class="unit">d</span>
  <Wheel
    count={24}
    bind:value={() => parts.hours, (hours) => (remind = reminderOf(parts.days, hours, parts.minutes))}
    text={pad}
  />
  <span class="unit">h</span>
  <Wheel
    count={4}
    bind:value={() => parts.minutes / 15, (quarter) => (remind = reminderOf(parts.days, parts.hours, quarter * 15))}
    text={(quarter) => pad(quarter * 15)}
  />
  <span class="unit">min</span>
</div>

<style>
  .dhm {
    --row: 26px;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    font-size: 1.4rem;
    font-variant-numeric: tabular-nums;
    font-feature-settings: 'case';
  }

  /* the middle row: the reminder picked */
  .dhm::before {
    position: absolute;
    inset: calc(var(--row) * 0.75) 50% auto;
    width: calc(100% + 0.8rem);
    translate: -50%;
    height: var(--row);
    border-radius: 0.6rem;
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    content: '';
  }

  .unit {
    position: relative;
    margin-right: 0.5rem;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .unit:last-child {
    margin-right: 0;
  }
</style>
