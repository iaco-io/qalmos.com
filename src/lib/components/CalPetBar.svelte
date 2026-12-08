<script lang="ts">
  import { BedDouble, Carrot } from '@lucide/svelte';
  import Muscle from '#lib/icons/Muscle.svelte';
  import Calendar from './Calendar.svelte';
  import { droplet } from '#lib/droplet.ts';

  // placeholder numbers until there is real data
  const random = () => 100 + Math.floor(Math.random() * 900);

  const actions = [
    { label: 'sleep', icon: BedDouble, color: 'var(--purple)', value: random() },
    { label: 'food', icon: Carrot, color: 'var(--orange)', value: random() },
    { label: 'exercise', icon: Muscle, color: 'var(--green)', value: random() }
  ];
</script>

<section class="calpetbar">
  <Calendar />

  <div class="pet-side">
    <div class="pet"></div>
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
          <span class="value">{action.value}</span>
        </button>
      {/each}
    </div>
  </div>
</section>

<style>
  .calpetbar {
    display: flex;
    gap: var(--space-1);
  }

  .pet-side {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .pet {
    width: 100px;
    height: 100px;
    border: 1.5px solid var(--accent);
  }

  hr {
    width: 90%;
    margin: 0;
    border: none;
    border-top: 1px solid var(--border);
  }

  .actions {
    display: flex;
    width: 90%;
    margin-top: var(--space-2);
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-1);
  }

  .value {
    text-box: trim-both cap alphabetic;
  }

  .chip {
    flex: 1;
    gap: 0.2rem;
    height: 2.5rem;
    padding: 0 0.25rem;
    font-size: 0.85rem;
    line-height: 1;
  }
</style>
