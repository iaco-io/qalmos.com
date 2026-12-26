<script lang="ts">
  import { Archive, Trash2 } from '@lucide/svelte'
  import { fade } from 'svelte/transition'
  import { lifting } from '#lib/reorder.svelte.ts'

  // while an item is moved by hand: two circles at the top, pulsing, to drop it on: the trash, the archive
</script>

{#if lifting.id}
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
    z-index: 20;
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
    background: color-mix(in srgb, var(--color) 12%, transparent);
    color: var(--color);
    transition:
      scale 0.15s,
      background 0.15s;
  }

  /* a droplet's ripples: two rings spreading out and fading, one after the other */
  .drop::before,
  .drop::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 2px solid var(--color);
    animation: ripple 1.6s ease-out infinite;
    pointer-events: none;
  }

  .drop::after {
    animation-delay: 0.8s;
  }

  .trash {
    --color: var(--red);
  }

  .archive {
    --color: var(--purple);
  }

  /* the finger over it: it grows, to say "let go here" */
  .drop.over {
    scale: 1.5;
    background: color-mix(in srgb, var(--color) 45%, transparent);
  }

  @keyframes ripple {
    from {
      scale: 1;
      opacity: 0.7;
    }
    to {
      scale: 1.8;
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .drop::before,
    .drop::after {
      animation: none;
      opacity: 0;
    }
  }
</style>
