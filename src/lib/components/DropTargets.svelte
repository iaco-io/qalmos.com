<script lang="ts">
  import { Archive, Trash2 } from '@lucide/svelte'
  import { fade } from 'svelte/transition'
  import { lifting } from '#lib/reorder.svelte.ts'

  // while an item is moved by hand: two circles at the top, pulsing, to drop it on: the trash, the archive
</script>

{#if lifting.id && lifting.toss}
  <div class="drops" transition:fade={{ duration: 150 }}>
    <span class="drop trash" class:over={lifting.over === 'trash'} data-drop="trash" aria-label="trash">
      <Trash2 size={24} strokeWidth={1.75} />
    </span>
    <span class="drop archive" class:over={lifting.over === 'archive'} data-drop="archive" aria-label="archive">
      <Archive size={24} strokeWidth={1.75} />
    </span>
  </div>
{/if}

<style>
  .drops {
    position: fixed;
    top: calc(env(safe-area-inset-top) + var(--space-4));
    left: 0;
    right: 0;
    z-index: 40; /* over the moved item's copy too */
    display: flex;
    justify-content: center;
    gap: 4rem;
  }

  .drop {
    position: relative;
    display: grid;
    place-items: center;
    width: 4rem;
    height: 4rem;
    border-radius: 50%;
    background: color-mix(in srgb, var(--color) 18%, var(--bg));
    color: var(--color);
    transition:
      scale 0.2s,
      background 0.2s,
      box-shadow 0.2s;
  }

  /* a droplet's ripple: one thin ring, spreading out and fading, now and then */
  .drop::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 1px solid var(--color);
    animation: ripple 2.4s ease-out infinite;
    pointer-events: none;
  }

  /* an unseen ring around it, as big as it grows (1.5×): the finger counts as over it there too */
  .drop::after {
    content: '';
    position: absolute;
    inset: -1rem;
    border-radius: 50%;
  }

  .trash {
    --color: var(--red);
  }

  .archive {
    --color: var(--purple);
  }

  /* the finger over it: it grows and glows, still, to say "let go here" */
  .drop.over {
    scale: 1.5;
    background: color-mix(in srgb, var(--color) 45%, var(--bg));
    box-shadow: 0 0 1.5rem color-mix(in srgb, var(--color) 50%, transparent);
  }

  .drop.over::before {
    animation: none;
    opacity: 0;
  }

  @keyframes ripple {
    from {
      scale: 1;
      opacity: 0.35;
    }
    to {
      scale: 1.9;
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .drop::before {
      animation: none;
      opacity: 0;
    }
  }
</style>
