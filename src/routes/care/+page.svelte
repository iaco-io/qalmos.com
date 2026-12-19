<script lang="ts">
  import { Bubbles, Gift, Icon, Map } from '@lucide/svelte'
  import { strawberry } from '@lucide/lab'
  import PetSide from '#lib/components/PetSide.svelte'
  import { droplet } from '#lib/droplet.ts'

  // on top, the pet as on the agenda (without its chips, the day's number, nor its line: the ground spans
  // the buttons too), centred: gifts, food and a bath on its left, its
  // plan on its right
  // (as in niice; they do nothing yet)
  const LEFT = [
    { label: 'gifts', icon: Gift, tint: '#e0b43a' },
    { label: 'food', icon: strawberry, tint: '#e0565b' },
    { label: 'bath', icon: Bubbles, tint: '#4f9be0' }
  ]
  const tap = (event: MouseEvent & { currentTarget: HTMLElement }) => droplet(event.currentTarget)
</script>

<div class="care">
  <div class="head">
    <div class="left">
      {#each LEFT as button (button.label)}
        <button type="button" class="icon tinted" aria-label={button.label} style:--tint={button.tint} onclick={tap}>
          <!-- lucide's own, or one of its lab's (an icon's shape, drawn by lucide's icon) -->
          {#if Array.isArray(button.icon)}
            <Icon iconNode={button.icon} size={18} strokeWidth={1.75} aria-hidden="true" />
          {:else}
            <button.icon size={18} strokeWidth={1.75} aria-hidden="true" />
          {/if}
        </button>
      {/each}
    </div>
    <div class="pet"><PetSide chips={false} day={false} line={false} /></div>
    <button type="button" class="icon plan" onclick={tap}>
      <Map size={18} strokeWidth={1.75} aria-hidden="true" />
      <span class="label">plan</span>
    </button>
  </div>
</div>

<style>
  /* at the top of the page (pages sit in its middle otherwise) */
  .care {
    align-self: start;
    justify-self: stretch;
  }

  /* the pet in the middle; its buttons on each side, as wide, so it stays centred */
  .head {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: start;
    gap: var(--space-2);
    border-bottom: 1px solid var(--border); /* the ground: under the pet and its buttons */
  }

  /* as wide as there's room for, its three chips in a row */
  .pet {
    --pet: 160px;
    align-self: end; /* on the ground */
    display: flex;
    width: min(15rem, 100vw - 9.5rem);
  }

  .left {
    display: grid;
    align-self: end; /* down by the ground, as the pet */
    justify-self: end;
    gap: 2px;
    padding-bottom: var(--space-1); /* clear of the ground: the buttons go up, the ground stays */
  }

  .icon,
  .plan {
    --chip-color: var(--accent);
    display: grid;
    place-items: center;
    border: none;
    background: none;
    color: var(--text-muted);
    font: inherit;
    cursor: pointer;
  }

  .icon {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 50%;
  }

  /* the plan: its icon over its word, on a soft card */
  /* round as the others, level with the middle one on the left (on a column as tall as theirs, by the
     ground); its word under it */
  .plan {
    position: relative;
    align-self: end;
    justify-self: start;
    margin-bottom: calc(var(--space-1) + (2 * 2.75rem + 4px) / 2);
    background: color-mix(in srgb, var(--glass) 25%, transparent);
  }

  .label {
    position: absolute;
    top: calc(100% + 0.15rem);
    font-size: 0.75rem;
  }
  /* each its own soft colour (its droplet too) */
  .tinted {
    --chip-color: var(--tint);
    background: color-mix(in srgb, var(--tint) 18%, transparent);
    color: color-mix(in srgb, var(--tint) 75%, var(--text));
  }

  .tinted:active {
    background: color-mix(in srgb, var(--tint) 32%, transparent);
  }

  .icon:not(.tinted):active,
  .plan:active {
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    .tinted:hover {
      background: color-mix(in srgb, var(--tint) 26%, transparent);
    }

    .icon:not(.tinted):hover,
    .plan:hover {
      background: color-mix(in srgb, var(--accent) 14%, transparent);
    }
  }
</style>
