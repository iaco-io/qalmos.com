<script lang="ts">
  import { on } from 'svelte/events';
  import { Check, Undo2 } from '@lucide/svelte';
  import { dayEntries, listEntries, ordinal, problem, toggleDone, type Entry } from '#lib/data.svelte.ts';
  import { day, view } from '#lib/selected.svelte.ts';

  const forDay = dayEntries(() => ordinal(day.selected));
  const forList = listEntries(() => view.list ?? 'inbox');
  const entries = $derived(view.list ? forList.rows : forDay.rows);

  // the time inside start (YYYYDDDTTTTPPPP) as hh:mm, or empty for the whole day
  function time(entry: Entry) {
    if (entry.start === null) return '';
    const tttt = Math.floor(entry.start / 10_000) % 10_000;
    if (tttt === 0) return '';
    const minutes = Math.round((tttt / 10_000) * 1440);
    const two = (n: number) => String(n).padStart(2, '0');
    return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
  }

  const SLOP = 10; // px before a move counts as a swipe (or a scroll)
  const ENOUGH = 60; // px of swipe that toggle the entry on release

  // the entry being swiped, and how far
  let swipe = $state<{ entry: Entry; dx: number } | null>(null);

  // swiping an entry to the right fills it; far enough, it toggles done ↔ open on release
  function swipeToToggle(entry: Entry) {
    return (element: HTMLElement) => {
      let start: { x: number; y: number } | null = null;

      const finish = () => {
        if (swipe && swipe.dx >= ENOUGH) toggleDone(entry);
        start = null;
        swipe = null;
      };

      const off = [
        on(element, 'pointerdown', (event) => (start = { x: event.clientX, y: event.clientY })),
        on(element, 'pointermove', (event) => {
          if (!start) return;
          const dx = event.clientX - start.x;
          if (!swipe) {
            if (Math.abs(event.clientY - start.y) > SLOP || dx < -SLOP) return void (start = null); // not a swipe
            if (dx < SLOP) return;
            element.setPointerCapture(event.pointerId);
          }
          swipe = { entry, dx: Math.max(0, dx) };
        }),
        on(element, 'pointerup', finish),
        on(element, 'pointercancel', () => {
          start = null;
          swipe = null;
        })
      ];
      return () => off.forEach((stop) => stop());
    };
  }

  const swiped = (entry: Entry) => (swipe?.entry.id === entry.id ? swipe.dx : 0);
</script>

{#if problem.message}
  <p class="problem" role="alert">{problem.message}</p>
{/if}

<ul class="entries" data-empty-space>
  {#each entries as entry (entry.id)}
    <li
      class="entry"
      class:done={entry.status === 'done'}
      class:canceled={entry.status === 'canceled'}
      {@attach swipeToToggle(entry)}
    >
      <span
        class="fill"
        class:moving={swiped(entry) > 0}
        style:width="{swiped(entry)}px"
        style:opacity={Math.min(swiped(entry) / ENOUGH, 1)}
      >
        <span
          class="mark"
          class:enough={swiped(entry) >= ENOUGH}
          style:scale={0.3 + 0.7 * Math.min(swiped(entry) / ENOUGH, 1)}
        >
          {#if entry.status === 'done'}<Undo2 size={16} />{:else}<Check size={16} />{/if}
        </span>
      </span>
      <span class="content" class:moving={swiped(entry) > 0} style:translate="{swiped(entry)}px 0">
        {#if entry.status === 'done'}<Check class="check" size={16} aria-label="done" />{/if}
        {#if time(entry)}<span class="time">{time(entry)}</span>{/if}
        <span class="title">{entry.title}</span>
      </span>
    </li>
  {:else}
    <li class="empty">nothing here</li>
  {/each}
</ul>

<style>
  .entries {
    align-self: start;
    display: grid;
    gap: var(--space-1);
    width: 100%;
    max-width: 40rem;
    margin: 0;
    padding: 0 var(--space-3);
    list-style: none;
  }

  .entry {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    touch-action: pan-y; /* vertical scrolling stays the browser's, sideways is ours */
    user-select: none;
    -webkit-user-select: none;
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

  .content {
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

  /* a done entry keeps the green from the side, and its check */
  .entry.done {
    background:
      linear-gradient(to right, color-mix(in srgb, var(--accent) 24%, transparent), transparent 6rem),
      color-mix(in srgb, var(--glass) 25%, transparent);
  }

  .content :global(.check) {
    flex-shrink: 0;
    align-self: center;
    color: var(--accent);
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

  .title {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .done .title,
  .canceled .title {
    color: var(--text-muted);
    text-decoration: line-through;
  }

  .problem {
    align-self: start;
    max-width: 40rem;
    margin: 0 var(--space-3) var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: 0.75rem;
    background: color-mix(in srgb, #c0392b 12%, transparent);
    color: var(--text);
    font-size: 0.8rem;
    overflow-wrap: anywhere;
  }

  .empty {
    justify-self: center;
    padding: var(--space-3);
    color: var(--text-muted);
  }
</style>
