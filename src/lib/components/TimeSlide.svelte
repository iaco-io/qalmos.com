<script lang="ts" module>
  export const SLOTS = 96; // 15-minute slots in a day
  const FIRST = 16; // 04:00
  const LAST = 95; // 23:45

  // the slot a slide reaches, from 0 (bottom) to 1 (top)
  export const slotAt = (fraction: number) => FIRST + Math.round(fraction * (LAST - FIRST));
</script>

<script lang="ts">
  import { fade } from 'svelte/transition';
  import { X } from '@lucide/svelte';

  let {
    fraction,
    cancel,
    title,
    cancelCircle = $bindable()
  }: { fraction: number; cancel: boolean; title: string; cancelCircle?: HTMLElement } = $props();

  const GRACE = 96;
  const NOON = 48;

  const fill = (at: number) => `calc(${GRACE}px + ${at} * (100% - ${GRACE * 2}px))`;
  const noon = (NOON - FIRST) / (LAST - FIRST);

  const twoDigits = (value: number) => String(value).padStart(2, '0');

  const slot = $derived(slotAt(fraction));
  const time = $derived(`${twoDigits(Math.floor(slot / 4))}:${twoDigits((slot % 4) * 15)}`);
  const percent = $derived(twoDigits(Math.round((slot / SLOTS) * 100)));
</script>

<div class="overlay" transition:fade={{ duration: 150 }}>
  <div class="fill" class:cancelling={cancel} style:height={fill(fraction)}>
    <div class="label">
      <span class="time">{percent}<span class="unit">%</span> — {time}</span>
      <span class="title">{title}</span>
    </div>
  </div>

  <span bind:this={cancelCircle} class="cancel" class:active={cancel} style:bottom={fill(noon)}>
    <X size={22} strokeWidth={1.5} aria-hidden="true" />
  </span>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 10;
    pointer-events: none;
  }

  .fill {
    position: absolute;
    inset: auto 0 0;
    display: flex;
    justify-content: center;
    background: rgb(21 112 94 / 0.82);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    transition: background 0.15s;
  }

  /* over the cancel area, nothing will be saved: the filling turns grey */
  .fill.cancelling {
    background: rgb(112 118 116 / 0.82);
  }

  .label {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    max-width: 80%;
    padding-top: var(--space-3);
    color: #f6f5f1;
    font-weight: var(--weight-light);
    text-align: center;
  }

  .time {
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
  }

  .unit {
    font-size: 0.8em;
  }

  .title {
    font-size: 0.9rem;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .cancel {
    position: absolute;
    left: 15%;
    translate: -50% 50%;
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border: 1px solid var(--accent-border);
    border-radius: 50%;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    color: var(--text-muted);
    transition:
      background 0.2s,
      color 0.2s;
  }

  .cancel.active {
    background: var(--accent);
    color: var(--surface);
  }
</style>
