<script lang="ts">
  import { dayEntries, listEntries, ordinal, problem, type Entry } from '#lib/data.svelte.ts';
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
</script>

{#if problem.message}
  <p class="problem" role="alert">{problem.message}</p>
{/if}

<ul class="entries" data-empty-space>
  {#each entries as entry (entry.id)}
    <li class="entry" class:done={entry.status === 'done'} class:canceled={entry.status === 'canceled'}>
      {#if time(entry)}<span class="time">{time(entry)}</span>{/if}
      <span class="title">{entry.title}</span>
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
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: 0.75rem;
    background: color-mix(in srgb, var(--glass) 25%, transparent);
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
