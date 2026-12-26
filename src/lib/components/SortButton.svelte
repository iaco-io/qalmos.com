<script lang="ts">
  import { ArrowDownAZ, Clock, ListFilter, UserPen } from '@lucide/svelte'
  import Popup from './Popup.svelte'
  import type { Sort } from '#lib/sorting.svelte.ts'
  import { droplet } from '#lib/droplet.ts'

  // under a list or grid: how it's sorted, picked in a popup (custom: as moved by hand, with a long press)
  let { sort: current, onpick }: { sort: Sort; onpick: (sort: Sort) => void } = $props()

  let open = $state(false)
  const SORTS: { sort: Sort; icon: typeof Clock; label: string }[] = [
    { sort: 'custom', icon: UserPen, label: 'custom' },
    { sort: 'time', icon: Clock, label: 'time' },
    { sort: 'title', icon: ArrowDownAZ, label: 'title' }
  ]
</script>

<button
  type="button"
  class="sort"
  aria-label="sort"
  onclick={(event) => {
    droplet(event.currentTarget)
    open = true
  }}
>
  <ListFilter size={20} strokeWidth={1.5} />
</button>

<Popup {open} onclose={() => (open = false)}>
  <p class="icon" aria-label="sort by"><ListFilter size={24} strokeWidth={1.5} /></p>
  <div class="sorts">
    {#each SORTS as { sort, icon: Icon, label } (sort)}
      <button
        type="button"
        class:current={current === sort}
        aria-pressed={current === sort}
        onclick={() => {
          onpick(sort)
          open = false
        }}
      >
        <Icon size={20} strokeWidth={1.5} />{label}
      </button>
    {/each}
  </div>
</Popup>

<style>
  /* no background, till pressed; a quiet gray */
  .sort {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: var(--space-2) auto 0;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .sort:active {
    background: color-mix(in srgb, var(--text-muted) 16%, transparent);
  }

  .icon {
    display: flex;
    justify-content: center;
    margin: 0 0 var(--space-3);
    color: var(--text-muted);
  }

  /* one under the other, each its icon then its name */
  .sorts {
    display: grid;
    gap: var(--space-2);
    min-width: 12rem;
  }

  .sorts button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border: none;
    border-radius: 1rem;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    font-size: 0.95rem;
    cursor: pointer;
  }

  .sorts button.current {
    background: color-mix(in srgb, var(--accent) 18%, var(--surface));
    color: var(--accent);
  }

  .sorts button:active {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
  }
</style>
